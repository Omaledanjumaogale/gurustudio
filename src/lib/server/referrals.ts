import type { D1Database } from '$lib/server/env';
import { REFERRAL_RATE, PAYOUT_MINIMUM_KOBO } from '$lib/identity/codes';
import type { AccountRow } from '$lib/server/crypto';

export interface LedgerEntry {
  id: string;
  kind: 'referral' | 'payout' | 'adjustment';
  amountKobo: number;
  detail: string | null;
  from: string | null;
  createdAt: number;
}

export interface DownlineMember {
  id: string;
  name: string;
  email: string;
  ewinId: string;
  plan: string;
  createdAt: number;
  contributedKobo: number;
}

export interface EarningsSummary {
  balanceKobo: number;
  lifetimeKobo: number;
  pendingPayoutKobo: number;
  paidOutKobo: number;
  downlineCount: number;
  referralRate: number;
  payoutMinimumKobo: number;
  ledger: LedgerEntry[];
  downline: DownlineMember[];
  payouts: Array<{ id: string; amountKobo: number; status: string; createdAt: number }>;
}

const BALANCE_SQL = `
  SELECT
    COALESCE(SUM(CASE WHEN kind IN ('referral','adjustment') THEN amount_kobo
                   WHEN kind = 'payout' THEN -amount_kobo ELSE 0 END), 0) AS balance,
    COALESCE(SUM(CASE WHEN kind = 'referral' THEN amount_kobo ELSE 0 END), 0) AS lifetime,
    COALESCE(SUM(CASE WHEN kind = 'payout' THEN amount_kobo ELSE 0 END), 0) AS paid
  FROM earnings_ledger WHERE account_id = ?`;

export async function walletBalance(database: D1Database, accountId: string) {
  const row = await database.prepare(BALANCE_SQL).bind(accountId).first<{ balance: number; lifetime: number; paid: number }>();
  return {
    balanceKobo: Number(row?.balance ?? 0),
    lifetimeKobo: Number(row?.lifetime ?? 0),
    paidOutKobo: Number(row?.paid ?? 0)
  };
}

export interface CheckoutInput {
  accountId: string;
  plan: string;
  amountKobo: number;
  receiptId: string;
  currency?: string;
}

export interface CheckoutResult {
  ok: boolean;
  duplicate: boolean;
  creditedKobo: number;
  referrerId: string | null;
  receiptId: string;
}

/**
 * The single payment entry point. Every successful checkout — including each
 * renewal — credits the sponsor 25% of what the downline paid.
 *
 * Idempotent per receipt id, and bookkeeping failures never fail the payment.
 */
export async function checkoutWithWallet(database: D1Database, input: CheckoutInput): Promise<CheckoutResult> {
  const receiptId = input.receiptId.trim();
  const existing = await database
    .prepare('SELECT id, referral_credit_kobo FROM subscription_events WHERE receipt_id = ?')
    .bind(receiptId)
    .first<{ id: string; referral_credit_kobo: number }>();
  if (existing) {
    return { ok: true, duplicate: true, creditedKobo: Number(existing.referral_credit_kobo), referrerId: null, receiptId };
  }

  const payer = await database.prepare('SELECT * FROM accounts WHERE id = ?').bind(input.accountId).first<AccountRow>();
  if (!payer) return { ok: false, duplicate: false, creditedKobo: 0, referrerId: null, receiptId };

  const amount = Math.max(0, Math.round(input.amountKobo));
  const credit = payer.referred_by ? Math.round(amount * REFERRAL_RATE) : 0;
  const timestamp = Date.now();
  const insertEvent =
    'INSERT INTO subscription_events (id, account_id, receipt_id, plan, amount_kobo, currency, referral_credit_kobo, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)';

  await database
    .prepare(insertEvent)
    .bind(crypto.randomUUID(), payer.id, receiptId, input.plan, amount, input.currency ?? 'NGN', credit, timestamp)
    .run();

  await database.prepare("UPDATE accounts SET plan = ?, updated_at = ? WHERE id = ?").bind(input.plan, timestamp, payer.id).run();

  if (!payer.referred_by || credit <= 0) {
    return { ok: true, duplicate: false, creditedKobo: 0, referrerId: null, receiptId };
  }

  const insertLedger =
    'INSERT INTO earnings_ledger (id, account_id, source_account_id, kind, amount_kobo, detail, receipt_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)';

  try {
    await database
      .prepare(insertLedger)
      .bind(
        crypto.randomUUID(),
        payer.referred_by,
        payer.id,
        'referral',
        credit,
        `25% of ${input.plan} payment from ${payer.name}`,
        receiptId,
        timestamp
      )
      .run();
  } catch {
    // A unique index on receipt_id keeps retries from double-paying.
    return { ok: true, duplicate: true, creditedKobo: 0, referrerId: payer.referred_by, receiptId };
  }

  return { ok: true, duplicate: false, creditedKobo: credit, referrerId: payer.referred_by, receiptId };
}

export async function earningsFor(database: D1Database, account: AccountRow): Promise<EarningsSummary> {
  const [totals, ledger, downlineRows, payouts] = await Promise.all([
    walletBalance(database, account.id),
    database
      .prepare('SELECT * FROM earnings_ledger WHERE account_id = ? ORDER BY created_at DESC LIMIT 25')
      .bind(account.id)
      .all<{ id: string; kind: LedgerEntry['kind']; amount_kobo: number; detail: string | null; source_account_id: string | null; created_at: number }>(),
    database
      .prepare(
        `SELECT a.id, a.name, a.email, a.ewin_id, a.plan, a.created_at,
           COALESCE((SELECT SUM(s.amount_kobo) FROM subscription_events s WHERE s.account_id = a.id), 0) AS contributed
         FROM accounts a WHERE a.referred_by = ? ORDER BY a.created_at DESC LIMIT 100`
      )
      .bind(account.id)
      .all<{ id: string; name: string; email: string; ewin_id: string; plan: string; created_at: number; contributed: number }>(),
    database
      .prepare('SELECT id, amount_kobo, status, created_at FROM payout_requests WHERE account_id = ? ORDER BY created_at DESC LIMIT 10')
      .bind(account.id)
      .all<{ id: string; amount_kobo: number; status: string; created_at: number }>()
  ]);

  const pending = payouts.results
    .filter((row) => row.status === 'pending')
    .reduce((sum, row) => sum + Number(row.amount_kobo), 0);

  return {
    balanceKobo: totals.balanceKobo,
    lifetimeKobo: totals.lifetimeKobo,
    pendingPayoutKobo: pending,
    paidOutKobo: totals.paidOutKobo,
    downlineCount: downlineRows.results.length,
    referralRate: REFERRAL_RATE,
    payoutMinimumKobo: PAYOUT_MINIMUM_KOBO,
    ledger: ledger.results.map((row) => ({
      id: row.id,
      kind: row.kind,
      amountKobo: Number(row.amount_kobo),
      detail: row.detail,
      from: row.source_account_id,
      createdAt: Number(row.created_at)
    })),
    downline: downlineRows.results.map((row) => ({
      id: row.id,
      name: row.name,
      email: row.email,
      ewinId: row.ewin_id,
      plan: row.plan,
      createdAt: Number(row.created_at),
      contributedKobo: Number(row.contributed)
    })),
    payouts: payouts.results.map((row) => ({
      id: row.id,
      amountKobo: Number(row.amount_kobo),
      status: row.status,
      createdAt: Number(row.created_at)
    }))
  };
}

export async function requestPayout(
  database: D1Database,
  accountId: string,
  amountKobo: number,
  ewinWallet: string | null
): Promise<{ ok: boolean; error?: string; id?: string }> {
  const { balanceKobo } = await walletBalance(database, accountId);
  const amount = Math.round(amountKobo);
  if (amount < PAYOUT_MINIMUM_KOBO) return { ok: false, error: `The minimum payout is ₦${PAYOUT_MINIMUM_KOBO / 100}.` };
  if (amount > balanceKobo) return { ok: false, error: 'That is more than your available balance.' };
  const id = crypto.randomUUID();
  await database
    .prepare('INSERT INTO payout_requests (id, account_id, amount_kobo, status, ewin_wallet, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(id, accountId, amount, 'pending', ewinWallet, Date.now())
    .run();
  await database
    .prepare('INSERT INTO earnings_ledger (id, account_id, source_account_id, kind, amount_kobo, detail, receipt_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(crypto.randomUUID(), accountId, null, 'payout', amount, 'Payout requested to E-WIN central wallet', null, Date.now())
    .run();
  return { ok: true, id };
}
