export type WalletCategory = 'bank' | 'ewallet' | 'ppob' | 'cash' | 'other';

export interface Wallet {
  id: string;
  name: string;
  category: WalletCategory;
  balance: number;
  color: string;
}

export type TransactionType =
  | 'transfer'
  | 'ppob'
  | 'topup_wallet'
  | 'tarik_tunai'
  | 'setor_tunai'
  | 'isi_saldo'
  | 'transfer_wallet';

export interface Transaction {
  id: string;
  createdAt: string;
  type: TransactionType;
  walletId: string;
  walletName: string;
  targetWalletId?: string;
  targetWalletName?: string;
  amount: number;
  adminFee: number;
  customerName: string;
  reference: string;
  note: string;
  /** Positive = wallet balance increased, Negative = wallet balance decreased */
  walletImpact: number;
  /** Positive = cash drawer increased, Negative = cash drawer decreased */
  cashImpact: number;
}

export interface AccountData {
  wallets: Wallet[];
  transactions: Transaction[];
  storeName: string;
}

export interface UserSession {
  email: string;
  name: string;
}
