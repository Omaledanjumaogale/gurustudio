-- GuruStudio production schema (D1)
CREATE TABLE IF NOT EXISTS accounts (
  id TEXT PRIMARY KEY,
  ewin_id TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  handle TEXT,
  role TEXT NOT NULL DEFAULT 'member',
  plan TEXT NOT NULL DEFAULT 'trial',
  avatar_url TEXT,
  password_hash TEXT,
  google_id TEXT,
  github_id TEXT,
  referral_code TEXT NOT NULL UNIQUE,
  referred_by TEXT,
  credits INTEGER NOT NULL DEFAULT 0,
  flags TEXT,
  onboarding_seen INTEGER NOT NULL DEFAULT 0,
  theme TEXT NOT NULL DEFAULT 'dark',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  last_seen_at INTEGER
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_accounts_google ON accounts(google_id) WHERE google_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_accounts_github ON accounts(github_id) WHERE github_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_accounts_referrer ON accounts(referred_by);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  user_agent TEXT,
  ip TEXT,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  revoked_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_sessions_account ON sessions(account_id);

CREATE TABLE IF NOT EXISTS oauth_states (
  state TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  redirect_to TEXT,
  referral_code TEXT,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS subscription_events (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL,
  receipt_id TEXT NOT NULL UNIQUE,
  plan TEXT NOT NULL,
  amount_kobo INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'NGN',
  referral_credit_kobo INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_subscription_account ON subscription_events(account_id);

CREATE TABLE IF NOT EXISTS earnings_ledger (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL,
  source_account_id TEXT,
  kind TEXT NOT NULL,
  amount_kobo INTEGER NOT NULL,
  detail TEXT,
  receipt_id TEXT UNIQUE,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_ledger_account ON earnings_ledger(account_id, created_at);

CREATE TABLE IF NOT EXISTS payout_requests (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL,
  amount_kobo INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  ewin_wallet TEXT,
  note TEXT,
  created_at INTEGER NOT NULL,
  processed_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_payouts_account ON payout_requests(account_id);

CREATE TABLE IF NOT EXISTS usage_daily (
  account_id TEXT NOT NULL,
  day TEXT NOT NULL,
  outputs INTEGER NOT NULL DEFAULT 0,
  credits INTEGER NOT NULL DEFAULT 0,
  neurons INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (account_id, day)
);

CREATE TABLE IF NOT EXISTS media_items (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL,
  studio TEXT NOT NULL,
  prompt TEXT NOT NULL,
  title TEXT NOT NULL,
  model TEXT NOT NULL,
  engine TEXT NOT NULL,
  content_type TEXT NOT NULL,
  bytes INTEGER NOT NULL,
  aspect TEXT NOT NULL,
  seed INTEGER NOT NULL,
  r2_key TEXT,
  favorite INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_media_account ON media_items(account_id, created_at DESC);

CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL,
  payload TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_projects_account ON projects(account_id);

CREATE TABLE IF NOT EXISTS push_subscriptions (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  user_agent TEXT,
  created_at INTEGER NOT NULL,
  last_used_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_push_account ON push_subscriptions(account_id);

CREATE TABLE IF NOT EXISTS audiences (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  value TEXT NOT NULL,
  source TEXT,
  created_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_audiences_value ON audiences(kind, value);

CREATE TABLE IF NOT EXISTS audit_log (
  id TEXT PRIMARY KEY,
  actor_id TEXT,
  action TEXT NOT NULL,
  target TEXT,
  detail TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_log(created_at DESC);

CREATE TABLE IF NOT EXISTS cron_runs (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  status TEXT NOT NULL,
  detail TEXT,
  ran_at INTEGER NOT NULL
);
