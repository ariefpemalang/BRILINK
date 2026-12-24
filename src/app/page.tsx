'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { signOut, useSession } from 'next-auth/react';
import {
  Plus,
  LogOut,
  Wallet as WalletIcon,
  ArrowUpRight,
  ArrowDownLeft,
  Printer,
  Trash2,
  Search,
  TrendingUp,
  Banknote,
  Building2,
  Camera,
} from 'lucide-react';
import {
  AccountData,
  Transaction,
  TransactionType,
  UserSession,
  Wallet,
  WalletCategory,
} from '@/types/brilink';
import {
  formatDateTime,
  formatRupiah,
  getActiveSession,
  setActiveSession,
} from '@/lib/storage';
import LoginScreen from '@/components/LoginScreen';
import ReceiptModal from '@/components/ReceiptModal';
import ScanReceiptModal from '@/components/ScanReceiptModal';

const TRANSACTION_OPTIONS: { value: TransactionType; label: string; desc: string }[] = [
  { value: 'transfer', label: 'Transfer / Kirim Uang', desc: 'Saldo wallet berkurang, kas tunai bertambah' },
  { value: 'ppob', label: 'PPOB / Pulsa / Data', desc: 'Saldo DIGIPOS/MOBO/Wallet berkurang, kas bertambah' },
  { value: 'topup_wallet', label: 'Top Up E-Wallet (DANA, dll)', desc: 'Saldo wallet berkurang, kas tunai bertambah' },
  { value: 'setor_tunai', label: 'Setor Tunai', desc: 'Saldo wallet berkurang, kas tunai bertambah' },
  { value: 'tarik_tunai', label: 'Tarik Tunai', desc: 'Saldo wallet bertambah, kas tunai berkurang' },
  { value: 'isi_saldo', label: 'Isi Saldo Wallet (Mutasi)', desc: 'Tambah saldo ke wallet terpilih' },
  { value: 'transfer_wallet', label: 'Transfer Antar Wallet', desc: 'Pindah saldo dari satu wallet ke wallet lain' },
];

const WALLET_COLORS = ['#00529C', '#118EEA', '#E11D48', '#7C3AED', '#059669', '#D97706', '#0F172A'];

export default function HomePage() {
  const { data: googleSession } = useSession();
  const [session, setSession] = useState<UserSession | null>(null);
  const [mounted, setMounted] = useState(false);
  const [data, setData] = useState<AccountData>({
    wallets: [],
    transactions: [],
    storeName: 'Agen BRILink',
  });

  // Form transaksi
  const [txType, setTxType] = useState<TransactionType>('transfer');
  const [selectedWalletId, setSelectedWalletId] = useState<string>('');
  const [targetWalletId, setTargetWalletId] = useState<string>('');
  const [amount, setAmount] = useState<string>('');
  const [adminFee, setAdminFee] = useState<string>('5000');
  const [sellPrice, setSellPrice] = useState<string>('');
  const [customerName, setCustomerName] = useState<string>('');
  const [reference, setReference] = useState<string>('');
  const [note, setNote] = useState<string>('');
  const [formError, setFormError] = useState<string>('');

  // Tambah wallet baru
  const [showAddWallet, setShowAddWallet] = useState(false);
  const [newWalletName, setNewWalletName] = useState('');
  const [newWalletCategory, setNewWalletCategory] = useState<WalletCategory>('ewallet');
  const [newWalletBalance, setNewWalletBalance] = useState('0');
  const [newWalletColor, setNewWalletColor] = useState(WALLET_COLORS[0]);

  // Filter & struk
  const [filterWalletId, setFilterWalletId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [receiptTx, setReceiptTx] = useState<Transaction | null>(null);
  const [showScanModal, setShowScanModal] = useState<boolean>(false);

  const fetchAccountFromServer = async (email: string) => {
    try {
      const res = await fetch(`/api/account?email=${encodeURIComponent(email)}`);
      if (res.ok) {
        const loaded = (await res.json()) as AccountData;
        setData(loaded);
        if (loaded.wallets.length > 0) {
          setSelectedWalletId(loaded.wallets[0].id);
        }
      }
    } catch (err) {
      console.error('Gagal memuat data dari server:', err);
    }
  };

  useEffect(() => {
    if (googleSession?.user?.email) {
      const gSession: UserSession = {
        email: googleSession.user.email.toLowerCase(),
        name: googleSession.user.name || googleSession.user.email.split('@')[0],
      };
      setActiveSession(gSession);
      setSession(gSession);
      fetchAccountFromServer(gSession.email);
      setMounted(true);
      return;
    }

    const active = getActiveSession();
    if (active) {
      setSession(active);
      fetchAccountFromServer(active.email);
    }
    setMounted(true);
  }, [googleSession]);

  const handleLogin = (newSession: UserSession) => {
    setActiveSession(newSession);
    setSession(newSession);
    fetchAccountFromServer(newSession.email);
  };

  const handleLogout = () => {
    setActiveSession(null);
    setSession(null);
    if (googleSession) {
      signOut({ redirect: false });
    }
  };

  const persistData = (next: AccountData) => {
    setData(next);
    if (session) {
      fetch('/api/account', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: session.email, data: next }),
      }).catch((err) => console.error('Gagal menyimpan data ke server:', err));
    }
  };

  const handleImportScannedTransactions = (
    scannedTxs: Transaction[],
    updateBalance: boolean
  ) => {
    let nextWallets = data.wallets;
    if (updateBalance) {
      nextWallets = data.wallets.map((w) => {
        let balance = w.balance;
        for (const tx of scannedTxs) {
          if (tx.walletId === w.id) {
            balance += tx.walletImpact;
          }
          if (w.category === 'cash' && tx.walletId !== w.id) {
            balance += tx.cashImpact;
          }
        }
        return { ...w, balance };
      });
    }

    const nextTransactions = [...scannedTxs, ...data.transactions].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    persistData({
      ...data,
      wallets: nextWallets,
      transactions: nextTransactions,
    });
  };

  const totalAssets = useMemo(
    () => data.wallets.reduce((sum, w) => sum + w.balance, 0),
    [data.wallets]
  );

  const totalProfit = useMemo(
    () => data.transactions.reduce((sum, t) => sum + t.adminFee, 0),
    [data.transactions]
  );

  const cashWallet = useMemo(
    () => data.wallets.find((w) => w.category === 'cash'),
    [data.wallets]
  );

  const handleAddTransaction = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const numAmount = Number(amount);
    const numSellPrice = Number(sellPrice);
    const numAdmin =
      txType === 'isi_saldo' || txType === 'transfer_wallet'
        ? 0
        : txType === 'ppob'
          ? numSellPrice - numAmount
          : Number(adminFee || 0);

    if (!selectedWalletId) {
      setFormError('Pilih wallet terlebih dahulu.');
      return;
    }
    if (!numAmount || numAmount <= 0) {
      setFormError(
        txType === 'ppob'
          ? 'Masukkan harga modal yang valid.'
          : 'Masukkan nominal transaksi yang valid.'
      );
      return;
    }
    if (txType === 'ppob' && (!numSellPrice || numSellPrice < numAmount)) {
      setFormError('Harga jual harus lebih besar atau sama dengan harga modal.');
      return;
    }

    const targetWallet = data.wallets.find((w) => w.id === selectedWalletId);
    if (!targetWallet) {
      setFormError('Wallet tidak ditemukan.');
      return;
    }

    let destWallet: Wallet | undefined;
    if (txType === 'transfer_wallet') {
      destWallet = data.wallets.find((w) => w.id === targetWalletId);
      if (!destWallet) {
        setFormError('Pilih wallet tujuan terlebih dahulu.');
        return;
      }
      if (destWallet.id === targetWallet.id) {
        setFormError('Wallet asal dan wallet tujuan tidak boleh sama.');
        return;
      }
    }

    // Hitung dampak saldo ke wallet terpilih dan kas tunai
    let walletImpact = 0;
    let cashImpact = 0;

    if (txType === 'tarik_tunai') {
      // Pelanggan transfer ke wallet agen -> wallet bertambah, kas tunai berkurang
      walletImpact = numAmount;
      cashImpact = -(numAmount - numAdmin);
    } else if (txType === 'isi_saldo') {
      // Tambah saldo ke wallet terpilih
      walletImpact = numAmount;
      cashImpact = 0;
    } else if (txType === 'transfer_wallet') {
      // Pindah saldo dari wallet asal ke wallet tujuan
      walletImpact = -numAmount;
      cashImpact = 0;
    } else {
      // Transfer, PPOB, Top Up E-Wallet, Setor Tunai -> wallet berkurang, kas tunai bertambah
      walletImpact = -numAmount;
      cashImpact = numAmount + numAdmin;
    }

    // Validasi saldo cukup jika memotong wallet
    if (walletImpact < 0 && targetWallet.balance + walletImpact < 0) {
      setFormError(
        `Saldo ${targetWallet.name} tidak cukup (${formatRupiah(targetWallet.balance)}).`
      );
      return;
    }

    const newTx: Transaction = {
      id: `tx-${Date.now()}`,
      createdAt: new Date().toISOString(),
      type: txType,
      walletId: targetWallet.id,
      walletName: targetWallet.name,
      ...(destWallet ? { targetWalletId: destWallet.id, targetWalletName: destWallet.name } : {}),
      amount: numAmount,
      adminFee: numAdmin,
      customerName: customerName.trim(),
      reference: reference.trim(),
      note: note.trim(),
      walletImpact,
      cashImpact,
    };

    const updatedWallets = data.wallets.map((w) => {
      let nextBalance = w.balance;
      if (w.id === targetWallet.id) {
        nextBalance += walletImpact;
      }
      if (txType === 'transfer_wallet' && destWallet && w.id === destWallet.id) {
        nextBalance += numAmount;
      }
      if (
        txType !== 'transfer_wallet' &&
        cashWallet &&
        w.id === cashWallet.id &&
        w.id !== targetWallet.id
      ) {
        nextBalance += cashImpact;
      }
      return { ...w, balance: nextBalance };
    });

    persistData({
      ...data,
      wallets: updatedWallets,
      transactions: [newTx, ...data.transactions],
    });

    setAmount('');
    setSellPrice('');
    setCustomerName('');
    setReference('');
    setNote('');
  };

  const handleDeleteTransaction = (tx: Transaction) => {
    const updatedWallets = data.wallets.map((w) => {
      let nextBalance = w.balance;
      if (w.id === tx.walletId) {
        nextBalance -= tx.walletImpact;
      }
      if (tx.type === 'transfer_wallet' && tx.targetWalletId && w.id === tx.targetWalletId) {
        nextBalance -= tx.amount;
      }
      if (
        tx.type !== 'transfer_wallet' &&
        cashWallet &&
        w.id === cashWallet.id &&
        w.id !== tx.walletId
      ) {
        nextBalance -= tx.cashImpact;
      }
      return { ...w, balance: nextBalance };
    });

    persistData({
      ...data,
      wallets: updatedWallets,
      transactions: data.transactions.filter((item) => item.id !== tx.id),
    });
  };

  const handleAddWallet = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWalletName.trim()) return;
    const newW: Wallet = {
      id: `w-${Date.now()}`,
      name: newWalletName.trim().toUpperCase(),
      category: newWalletCategory,
      balance: Number(newWalletBalance || 0),
      color: newWalletColor,
    };
    const updatedWallets = [...data.wallets, newW];
    persistData({ ...data, wallets: updatedWallets });
    setSelectedWalletId(newW.id);
    setNewWalletName('');
    setNewWalletBalance('0');
    setShowAddWallet(false);
  };

  const handleDeleteWallet = (walletId: string) => {
    if (data.wallets.length <= 1) return;
    const updatedWallets = data.wallets.filter((w) => w.id !== walletId);
    persistData({ ...data, wallets: updatedWallets });
    if (selectedWalletId === walletId && updatedWallets.length > 0) {
      setSelectedWalletId(updatedWallets[0].id);
    }
    if (filterWalletId === walletId) {
      setFilterWalletId('all');
    }
  };

  const filteredTransactions = useMemo(() => {
    return data.transactions.filter((t) => {
      const matchWallet = filterWalletId === 'all' || t.walletId === filterWalletId;
      const q = searchQuery.toLowerCase();
      const matchSearch =
        !q ||
        t.walletName.toLowerCase().includes(q) ||
        t.customerName.toLowerCase().includes(q) ||
        t.reference.toLowerCase().includes(q) ||
        t.note.toLowerCase().includes(q);
      return matchWallet && matchSearch;
    });
  }, [data.transactions, filterWalletId, searchQuery]);

  if (!mounted) return null;
  if (!session) return <LoginScreen onLogin={handleLogin} />;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Navbar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-700 text-white rounded-xl">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-bold text-base sm:text-lg text-slate-900 leading-tight">
                {data.storeName}
              </h1>
              <p className="text-xs text-slate-500">
                Akun: <span className="font-medium text-blue-700">{session.email}</span>
              </p>
            </div>
          </div>

          <button
            onClick={handleLogout}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-red-600 hover:bg-red-50 border border-slate-200 rounded-xl transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Ganti Akun</span>
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Ringkasan Aset & Laba */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-gradient-to-br from-blue-700 to-blue-900 text-white p-5 rounded-2xl shadow-sm">
            <div className="flex items-center justify-between text-blue-100 text-xs mb-1">
              <span>Total Semua Saldo & Kas</span>
              <WalletIcon className="w-4 h-4" />
            </div>
            <div className="text-2xl font-bold">{formatRupiah(totalAssets)}</div>
            <div className="text-[11px] text-blue-200 mt-1">
              {data.wallets.length} wallet aktif
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between text-slate-500 text-xs mb-1">
              <span>Total Laba Admin</span>
              <TrendingUp className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-2xl font-bold text-emerald-600">{formatRupiah(totalProfit)}</div>
            <div className="text-[11px] text-slate-400 mt-1">
              Dari {data.transactions.length} transaksi tercatat
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between text-slate-500 text-xs mb-1">
              <span>Kas Tunai (Laci)</span>
              <Banknote className="w-4 h-4 text-amber-600" />
            </div>
            <div className="text-2xl font-bold text-slate-900">
              {formatRupiah(cashWallet?.balance ?? 0)}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">Otomatis update tiap transaksi</div>
          </div>
        </div>

        {/* Daftar Wallet */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wider">
              Saldo Masing-Masing Wallet
            </h2>
            <button
              onClick={() => setShowAddWallet(!showAddWallet)}
              className="flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50 px-3 py-1.5 rounded-xl border border-blue-200 transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{showAddWallet ? 'Tutup Kelola Wallet' : 'Kelola Wallet'}</span>
            </button>
          </div>

          {showAddWallet && (
            <form
              onSubmit={handleAddWallet}
              className="bg-white p-4 rounded-2xl border border-blue-200 shadow-sm grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
            >
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Nama Wallet</label>
                <input
                  type="text"
                  required
                  value={newWalletName}
                  onChange={(e) => setNewWalletName(e.target.value)}
                  placeholder="cth: OVO / BCA / GOPAY"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Kategori</label>
                <select
                  value={newWalletCategory}
                  onChange={(e) => setNewWalletCategory(e.target.value as WalletCategory)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white"
                >
                  <option value="bank">Bank (BRI, BCA, dll)</option>
                  <option value="ewallet">E-Wallet (DANA, OVO, dll)</option>
                  <option value="ppob">PPOB (DIGIPOS, MOBO, dll)</option>
                  <option value="other">Lainnya</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Saldo Awal</label>
                <input
                  type="number"
                  min="0"
                  value={newWalletBalance}
                  onChange={(e) => setNewWalletBalance(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Warna Kartu</label>
                <div className="flex gap-1.5 py-1.5">
                  {WALLET_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setNewWalletColor(c)}
                      className={`w-6 h-6 rounded-full cursor-pointer ${
                        newWalletColor === c ? 'ring-2 ring-offset-2 ring-slate-800' : ''
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
              <button
                type="submit"
                className="bg-blue-700 hover:bg-blue-800 text-white font-semibold py-2 px-4 rounded-xl text-sm cursor-pointer"
              >
                Simpan Wallet
              </button>
            </form>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {data.wallets.map((w) => (
              <div
                key={w.id}
                onClick={() => setSelectedWalletId(w.id)}
                className={`p-4 rounded-2xl border transition cursor-pointer bg-white ${
                  selectedWalletId === w.id
                    ? 'border-blue-600 ring-2 ring-blue-100'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span
                    className="text-[11px] font-bold px-2 py-0.5 rounded-md text-white"
                    style={{ backgroundColor: w.color }}
                  >
                    {w.name}
                  </span>
                  <div className="flex items-center gap-1">
                    <span className="text-[10px] uppercase text-slate-400">{w.category}</span>
                    {showAddWallet && data.wallets.length > 1 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteWallet(w.id);
                        }}
                        title={`Hapus wallet ${w.name}`}
                        className="p-1 text-red-500 hover:bg-red-50 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                <div className="text-base sm:text-lg font-bold text-slate-900">
                  {formatRupiah(w.balance)}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Form Transaksi & Riwayat */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Form Catat Transaksi */}
          <div className="lg:col-span-5 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm h-fit">
            <h2 className="text-base font-bold text-slate-900 mb-4">Catat Transaksi Baru</h2>
            <form onSubmit={handleAddTransaction} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Jenis Transaksi
                </label>
                <select
                  value={txType}
                  onChange={(e) => setTxType(e.target.value as TransactionType)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white"
                >
                  {TRANSACTION_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-400 mt-1">
                  {TRANSACTION_OPTIONS.find((o) => o.value === txType)?.desc}
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {txType === 'transfer_wallet'
                    ? 'Wallet Asal (Sumber Saldo)'
                    : 'Pilih Wallet (BRI / DANA / DIGIPOS / MOBO / dll)'}
                </label>
                <select
                  value={selectedWalletId}
                  onChange={(e) => setSelectedWalletId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white font-medium"
                >
                  {data.wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name} — Saldo: {formatRupiah(w.balance)}
                    </option>
                  ))}
                </select>
              </div>

              {txType === 'transfer_wallet' && (
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Wallet Tujuan (Penerima Saldo)
                  </label>
                  <select
                    value={targetWalletId}
                    onChange={(e) => setTargetWalletId(e.target.value)}
                    required
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white font-medium"
                  >
                    <option value="">-- Pilih Wallet Tujuan --</option>
                    {data.wallets
                      .filter((w) => w.id !== selectedWalletId)
                      .map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name} — Saldo: {formatRupiah(w.balance)}
                        </option>
                      ))}
                  </select>
                </div>
              )}

              {txType === 'ppob' ? (
                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Harga Modal (Potong Saldo)
                      </label>
                      <input
                        type="number"
                        min="1"
                        required
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                        placeholder="11250"
                        className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Harga Jual (Ke Pelanggan)
                      </label>
                      <input
                        type="number"
                        min="1"
                        required
                        value={sellPrice}
                        onChange={(e) => setSellPrice(e.target.value)}
                        placeholder="13000"
                        className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                      />
                    </div>
                  </div>
                  {Number(amount) > 0 && Number(sellPrice) >= Number(amount) && (
                    <div className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-xl font-medium">
                      Laba otomatis: {formatRupiah(Number(sellPrice) - Number(amount))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Nominal (Rp)
                    </label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      placeholder="100000"
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Biaya Admin (Rp)
                    </label>
                    <input
                      type="number"
                      min="0"
                      disabled={txType === 'isi_saldo'}
                      value={txType === 'isi_saldo' ? '0' : adminFee}
                      onChange={(e) => setAdminFee(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm disabled:bg-slate-100"
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Nama Pelanggan
                  </label>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Opsional"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    No. Tujuan / Ref
                  </label>
                  <input
                    type="text"
                    value={reference}
                    onChange={(e) => setReference(e.target.value)}
                    placeholder="No. Rek / HP"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Catatan</label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="cth: Pulsa Telkomsel 50rb / Transfer BCA"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                />
              </div>

              {formError && (
                <div className="p-2.5 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl">
                  {formError}
                </div>
              )}

              <button
                type="submit"
                className="w-full bg-blue-700 hover:bg-blue-800 text-white font-semibold py-2.5 px-4 rounded-xl text-sm transition cursor-pointer"
              >
                Simpan & Potong Saldo Otomatis
              </button>
            </form>
          </div>

          {/* Riwayat Transaksi */}
          <div className="lg:col-span-7 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-900">Riwayat Transaksi</h2>
                <button
                  type="button"
                  onClick={() => setShowScanModal(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-semibold transition cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  Scan Foto
                </button>
              </div>
              <div className="flex gap-2">
                <div className="relative flex-1 sm:w-48">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari nama / ref..."
                    className="w-full pl-9 pr-3 py-1.5 border border-slate-300 rounded-xl text-xs"
                  />
                </div>
                <select
                  value={filterWalletId}
                  onChange={(e) => setFilterWalletId(e.target.value)}
                  className="px-3 py-1.5 border border-slate-300 rounded-xl text-xs bg-white"
                >
                  <option value="all">Semua Wallet</option>
                  {data.wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {filteredTransactions.length === 0 ? (
              <div className="text-center py-12 text-slate-400 text-sm">
                Belum ada transaksi. Catat transaksi pertama Anda di sebelah kiri.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto pr-1">
                {filteredTransactions.map((tx) => {
                  const isPositiveWallet = tx.walletImpact >= 0;
                  return (
                    <div
                      key={tx.id}
                      className="py-3 flex items-center justify-between gap-3 hover:bg-slate-50/70 px-2 rounded-xl transition"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <div
                          className={`p-2 rounded-xl shrink-0 ${
                            isPositiveWallet
                              ? 'bg-emerald-50 text-emerald-600'
                              : 'bg-rose-50 text-rose-600'
                          }`}
                        >
                          {isPositiveWallet ? (
                            <ArrowDownLeft className="w-4 h-4" />
                          ) : (
                            <ArrowUpRight className="w-4 h-4" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-semibold text-slate-800">
                              {TRANSACTION_OPTIONS.find((o) => o.value === tx.type)?.label}
                            </span>
                            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                              {tx.targetWalletName
                                ? `${tx.walletName} → ${tx.targetWalletName}`
                                : tx.walletName}
                            </span>
                          </div>
                          <div className="text-xs text-slate-500 truncate mt-0.5">
                            {tx.customerName || 'Pelanggan Umum'}
                            {tx.reference ? ` • ${tx.reference}` : ''}
                            {tx.note ? ` • ${tx.note}` : ''}
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            {formatDateTime(tx.createdAt)}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <div className="text-right">
                          <div
                            className={`text-sm font-bold ${
                              isPositiveWallet ? 'text-emerald-600' : 'text-rose-600'
                            }`}
                          >
                            {isPositiveWallet ? '+' : ''}
                            {formatRupiah(tx.walletImpact)}
                          </div>
                          {tx.adminFee > 0 && (
                            <div className="text-[11px] text-emerald-600 font-medium">
                              Admin: +{formatRupiah(tx.adminFee)}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => setReceiptTx(tx)}
                            title="Cetak Struk"
                            className="p-1.5 text-slate-400 hover:text-blue-700 hover:bg-blue-50 rounded-lg cursor-pointer"
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteTransaction(tx)}
                            title="Hapus & Kembalikan Saldo"
                            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </main>

      <ReceiptModal
        transaction={receiptTx}
        storeName={data.storeName}
        agentEmail={session.email}
        onClose={() => setReceiptTx(null)}
      />

      {showScanModal && (
        <ScanReceiptModal
          wallets={data.wallets}
          onClose={() => setShowScanModal(false)}
          onImport={handleImportScannedTransactions}
        />
      )}
    </div>
  );
}
