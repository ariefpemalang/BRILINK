import { AccountData, UserSession, Wallet } from '@/types/brilink';

const SESSION_KEY = 'brilink_active_session';
const DATA_PREFIX = 'brilink_account_data_';

export const DEFAULT_WALLETS: Wallet[] = [
  { id: 'w-bri', name: 'BRI', category: 'bank', balance: 10000000, color: '#00529C' },
  { id: 'w-dana', name: 'DANA', category: 'ewallet', balance: 2500000, color: '#118EEA' },
  { id: 'w-digipos', name: 'DIGIPOS', category: 'ppob', balance: 1500000, color: '#E11D48' },
  { id: 'w-mobo', name: 'MOBO', category: 'ppob', balance: 1000000, color: '#7C3AED' },
  { id: 'w-cash', name: 'Kas Tunai (Laci)', category: 'cash', balance: 5000000, color: '#059669' },
];

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));
}

export function getActiveSession(): UserSession | null {
  if (typeof window === 'undefined') return null;
  const raw = localStorage.getItem(SESSION_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as UserSession;
  } catch {
    return null;
  }
}

export function setActiveSession(session: UserSession | null): void {
  if (typeof window === 'undefined') return;
  if (!session) {
    localStorage.removeItem(SESSION_KEY);
  } else {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  }
}

export function loadAccountData(email: string): AccountData {
  const key = `${DATA_PREFIX}${email.trim().toLowerCase()}`;
  if (typeof window === 'undefined') {
    return { wallets: DEFAULT_WALLETS, transactions: [], storeName: 'Agen BRILink' };
  }
  const raw = localStorage.getItem(key);
  if (!raw) {
    const initial: AccountData = {
      wallets: DEFAULT_WALLETS.map((w) => ({ ...w })),
      transactions: [],
      storeName: `Agen BRILink (${email.split('@')[0]})`,
    };
    localStorage.setItem(key, JSON.stringify(initial));
    return initial;
  }
  try {
    return JSON.parse(raw) as AccountData;
  } catch {
    return { wallets: DEFAULT_WALLETS, transactions: [], storeName: 'Agen BRILink' };
  }
}

export function saveAccountData(email: string, data: AccountData): void {
  if (typeof window === 'undefined') return;
  const key = `${DATA_PREFIX}${email.trim().toLowerCase()}`;
  localStorage.setItem(key, JSON.stringify(data));
}
