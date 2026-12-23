import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { AccountData, Wallet } from '@/types/brilink';

const DATA_DIR = path.join(process.cwd(), 'data');
const ACCOUNTS_DIR = path.join(DATA_DIR, 'accounts');
const USERS_FILE = path.join(DATA_DIR, 'users.json');

export const DEFAULT_WALLETS: Wallet[] = [
  { id: 'w-bri', name: 'BRI', category: 'bank', balance: 10000000, color: '#00529C' },
  { id: 'w-dana', name: 'DANA', category: 'ewallet', balance: 2500000, color: '#118EEA' },
  { id: 'w-digipos', name: 'DIGIPOS', category: 'ppob', balance: 1500000, color: '#E11D48' },
  { id: 'w-mobo', name: 'MOBO', category: 'ppob', balance: 1000000, color: '#7C3AED' },
  { id: 'w-cash', name: 'Kas Tunai (Laci)', category: 'cash', balance: 5000000, color: '#059669' },
];

export interface ServerUser {
  email: string;
  name: string;
  storeName: string;
  passwordHash: string;
  verified: boolean;
  createdAt: string;
}

function ensureDirs() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(ACCOUNTS_DIR)) fs.mkdirSync(ACCOUNTS_DIR, { recursive: true });
}

function hashPassword(password: string): string {
  return crypto.createHash('sha256').update(password).digest('hex');
}

function readUsers(): Record<string, ServerUser> {
  ensureDirs();
  if (!fs.existsSync(USERS_FILE)) return {};
  try {
    return JSON.parse(fs.readFileSync(USERS_FILE, 'utf8')) as Record<string, ServerUser>;
  } catch {
    return {};
  }
}

function writeUsers(users: Record<string, ServerUser>) {
  ensureDirs();
  fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2), 'utf8');
}

function getAccountFilePath(email: string): string {
  const safe = Buffer.from(email.trim().toLowerCase()).toString('base64url');
  return path.join(ACCOUNTS_DIR, `${safe}.json`);
}

export function getAccountDataServer(emailInput: string): AccountData {
  ensureDirs();
  const email = emailInput.trim().toLowerCase();
  const filePath = getAccountFilePath(email);

  if (!fs.existsSync(filePath)) {
    const users = readUsers();
    const storeName = users[email]?.storeName || `Agen BRILink (${email.split('@')[0]})`;
    const initial: AccountData = {
      wallets: DEFAULT_WALLETS.map((w) => ({ ...w })),
      transactions: [],
      storeName,
    };
    fs.writeFileSync(filePath, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }

  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8')) as AccountData;
  } catch {
    return {
      wallets: DEFAULT_WALLETS.map((w) => ({ ...w })),
      transactions: [],
      storeName: `Agen BRILink (${email.split('@')[0]})`,
    };
  }
}

export function saveAccountDataServer(emailInput: string, data: AccountData): void {
  ensureDirs();
  const email = emailInput.trim().toLowerCase();
  const filePath = getAccountFilePath(email);
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

export function registerUserServer(params: {
  email: string;
  password: string;
  name: string;
  storeName: string;
}): { ok: true } | { ok: false; error: string } {
  const email = params.email.trim().toLowerCase();
  if (!email || !email.includes('@')) {
    return { ok: false, error: 'Masukkan alamat email yang valid.' };
  }
  if (!params.password || params.password.length < 6) {
    return { ok: false, error: 'Password minimal 6 karakter.' };
  }

  const users = readUsers();
  if (users[email]) {
    return { ok: false, error: 'Email sudah terdaftar. Silakan masuk.' };
  }

  const name = params.name.trim() || email.split('@')[0];
  const storeName = params.storeName.trim() || `Agen BRILink (${name})`;

  users[email] = {
    email,
    name,
    storeName,
    passwordHash: hashPassword(params.password),
    verified: false,
    createdAt: new Date().toISOString(),
  };
  writeUsers(users);

  // Buat database awal terisolasi untuk akun ini
  saveAccountDataServer(email, {
    wallets: DEFAULT_WALLETS.map((w) => ({ ...w })),
    transactions: [],
    storeName,
  });

  return { ok: true };
}

export function markUserVerifiedServer(emailInput: string): { email: string; name: string } | null {
  const email = emailInput.trim().toLowerCase();
  const users = readUsers();
  const user = users[email];
  if (!user) return null;
  user.verified = true;
  users[email] = user;
  writeUsers(users);
  return { email: user.email, name: user.name };
}

export function loginUserServer(
  emailInput: string,
  password: string
): { ok: true; session: { email: string; name: string } } | { ok: false; error: string } {
  const email = emailInput.trim().toLowerCase();
  const users = readUsers();
  const user = users[email];
  if (!user) {
    return { ok: false, error: 'Email belum terdaftar. Silakan daftar akun terlebih dahulu.' };
  }
  if (user.passwordHash !== hashPassword(password)) {
    return { ok: false, error: 'Password salah.' };
  }
  if (!user.verified) {
    return {
      ok: false,
      error: 'Akun belum diverifikasi OTP email. Silakan verifikasi terlebih dahulu.',
    };
  }
  return { ok: true, session: { email: user.email, name: user.name } };
}

export function userExistsServer(emailInput: string): boolean {
  const email = emailInput.trim().toLowerCase();
  const users = readUsers();
  return Boolean(users[email]);
}

export function resetPasswordServer(
  emailInput: string,
  newPassword: string
): { ok: true } | { ok: false; error: string } {
  const email = emailInput.trim().toLowerCase();
  if (!newPassword || newPassword.length < 6) {
    return { ok: false, error: 'Password baru minimal 6 karakter.' };
  }
  const users = readUsers();
  const user = users[email];
  if (!user) {
    return { ok: false, error: 'Email tidak terdaftar.' };
  }
  user.passwordHash = hashPassword(newPassword);
  user.verified = true;
  users[email] = user;
  writeUsers(users);
  return { ok: true };
}
