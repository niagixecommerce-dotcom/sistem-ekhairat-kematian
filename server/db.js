import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = process.env.DB_PATH || path.join(__dirname, '..', 'khairat.db');

export const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS organizations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'Badan Khairat Kematian',
    reg_no TEXT DEFAULT '',
    phone TEXT DEFAULT '',
    address TEXT DEFAULT '',
    deposit_amount REAL NOT NULL DEFAULT 50,
    death_fee_amount REAL NOT NULL DEFAULT 10,
    benefit_amount REAL NOT NULL DEFAULT 1500,
    collection_mode TEXT NOT NULL DEFAULT 'manual_or_deposit',
    chairman_name TEXT DEFAULT '',
    treasurer_name TEXT DEFAULT '',
    auditor_name TEXT DEFAULT '',
    logo_data TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
  );

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    org_id INTEGER NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    phone TEXT DEFAULT '',
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'Admin',
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
  );

  CREATE TABLE IF NOT EXISTS members (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    org_id INTEGER NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    member_no TEXT NOT NULL,
    full_name TEXT NOT NULL,
    ic_number TEXT NOT NULL,
    phone TEXT NOT NULL,
    address TEXT DEFAULT '',
    deposit_balance REAL NOT NULL DEFAULT 50,
    initial_deposit REAL NOT NULL DEFAULT 50,
    status TEXT NOT NULL DEFAULT 'Aktif',
    registered_at TEXT NOT NULL DEFAULT (date('now', 'localtime')),
    notes TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
  );

  CREATE TABLE IF NOT EXISTS dependents (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    org_id INTEGER NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    member_id INTEGER NOT NULL REFERENCES members(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL,
    ic_number TEXT DEFAULT '',
    phone TEXT DEFAULT '',
    relationship TEXT NOT NULL DEFAULT 'Pasangan',
    is_primary_heir INTEGER NOT NULL DEFAULT 0,
    is_deceased INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
  );

  CREATE TABLE IF NOT EXISTS deaths (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    org_id INTEGER NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    case_no TEXT NOT NULL,
    deceased_name TEXT NOT NULL,
    deceased_ic TEXT DEFAULT '',
    member_id INTEGER REFERENCES members(id) ON DELETE SET NULL,
    dependent_id INTEGER REFERENCES dependents(id) ON DELETE SET NULL,
    death_date TEXT NOT NULL,
    burial_date TEXT DEFAULT '',
    heir_name TEXT DEFAULT '',
    heir_phone TEXT DEFAULT '',
    fee_per_member REAL NOT NULL DEFAULT 10,
    benefit_amount REAL NOT NULL DEFAULT 1500,
    benefit_paid INTEGER NOT NULL DEFAULT 0,
    benefit_paid_date TEXT DEFAULT '',
    payment_method TEXT DEFAULT '',
    voucher_no TEXT DEFAULT '',
    notes TEXT DEFAULT '',
    created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
  );

  CREATE TABLE IF NOT EXISTS death_contributions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    org_id INTEGER NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    death_id INTEGER NOT NULL REFERENCES deaths(id) ON DELETE CASCADE,
    member_id INTEGER NOT NULL REFERENCES members(id) ON DELETE CASCADE,
    amount REAL NOT NULL DEFAULT 10,
    status TEXT NOT NULL DEFAULT 'Belum Bayar',
    payment_method TEXT DEFAULT '',
    paid_at TEXT DEFAULT '',
    receipt_no TEXT DEFAULT '',
    recorded_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    UNIQUE(death_id, member_id)
  );

  CREATE TABLE IF NOT EXISTS annual_fees (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    org_id INTEGER NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    member_id INTEGER NOT NULL REFERENCES members(id) ON DELETE CASCADE,
    fee_year INTEGER NOT NULL,
    amount REAL NOT NULL DEFAULT 50,
    status TEXT NOT NULL DEFAULT 'Belum Bayar',
    payment_method TEXT DEFAULT '',
    paid_at TEXT DEFAULT '',
    receipt_no TEXT DEFAULT '',
    recorded_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    UNIQUE(org_id, member_id, fee_year)
  );

  CREATE TABLE IF NOT EXISTS transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    org_id INTEGER NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    type TEXT NOT NULL CHECK(type IN ('Masuk', 'Keluar')),
    category TEXT NOT NULL,
    amount REAL NOT NULL,
    tx_date TEXT NOT NULL DEFAULT (date('now', 'localtime')),
    reference_no TEXT DEFAULT '',
    party_name TEXT DEFAULT '',
    member_id INTEGER REFERENCES members(id) ON DELETE SET NULL,
    death_id INTEGER REFERENCES deaths(id) ON DELETE SET NULL,
    notes TEXT DEFAULT '',
    created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
  );
`);

export function getNextCode(table, column, prefix, orgId) {
  const row = db
    .prepare(`SELECT COUNT(*) AS cnt FROM ${table} WHERE org_id = ?`)
    .get(orgId);
  const num = (row?.cnt || 0) + 1;
  return `${prefix}-${String(num).padStart(4, '0')}`;
}
