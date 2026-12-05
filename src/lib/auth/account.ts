export type AccountRole = 'member' | 'admin' | 'superadmin';

export type PlanId = 'trial' | 'basic' | 'enterprise';

export interface Account {
  id: string;
  ewinId: string;
  email: string;
  name: string;
  handle: string | null;
  role: AccountRole;
  plan: PlanId;
  avatarUrl: string | null;
  referralCode: string;
  referredBy: string | null;
  theme: string;
  createdAt: number;
  onboardingSeen: boolean;
  hasPassword: boolean;
  providers: string[];
  /** Studio credits in the wallet — never expire, recharge only on purchase. */
  credits?: number;
  /** Feature flags persisted on the account (admin console controls). */
  flags?: Record<string, boolean>;
}

export interface ReferralVerification {
  ok: boolean;
  valid: boolean;
  code?: string;
  sponsorName?: string;
  rate?: number;
  message?: string;
  error?: string;
}

export interface LedgerEntryView {
  id: string;
  kind: 'referral' | 'payout' | 'adjustment';
  amountKobo: number;
  detail: string | null;
  from: string | null;
  createdAt: number;
}

export interface DownlineView {
  id: string;
  name: string;
  email: string;
  ewinId: string;
  plan: string;
  createdAt: number;
  contributedKobo: number;
}

export interface WalletSummary {
  ok: boolean;
  code: string;
  ewinId: string;
  balanceKobo: number;
  lifetimeKobo: number;
  pendingPayoutKobo: number;
  paidOutKobo: number;
  downlineCount: number;
  referralRate: number;
  payoutMinimumKobo: number;
  ledger: LedgerEntryView[];
  downline: DownlineView[];
  payouts: Array<{ id: string; amountKobo: number; status: string; createdAt: number }>;
}
