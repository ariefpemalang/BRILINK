'use client';

import React, { useRef, useState } from 'react';
import { Camera, Check, Loader2, Upload, X, Trash2 } from 'lucide-react';
import Tesseract from 'tesseract.js';
import { Transaction, TransactionType, Wallet } from '@/types/brilink';
import { formatRupiah } from '@/lib/storage';

interface ScannedItem {
  id: string;
  selected: boolean;
  customerName: string;
  amount: number;
  adminFee: number;
  type: TransactionType;
  note: string;
  createdAt: string;
  isIncoming: boolean;
}

interface ScanReceiptModalProps {
  wallets: Wallet[];
  onClose: () => void;
  onImport: (transactions: Transaction[], updateBalance: boolean) => void;
}

function parseRupiahValue(raw: string): number {
  const digits = raw.replace(/[^\d]/g, '');
  return digits ? Number(digits) : 0;
}

function parseOcrText(text: string): ScannedItem[] {
  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 1);

  const items: ScannedItem[] = [];
  const amountRegex = /(-|\+)?\s*R[pP]\.?\s*([\d.,]+)/;
  const dateRegex = /(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4})(?:[^\d]+(\d{1,2})[:.](\d{2}))?/;

  const monthMap: Record<string, number> = {
    jan: 0,
    feb: 1,
    mar: 2,
    apr: 3,
    mei: 4,
    may: 4,
    jun: 5,
    jul: 6,
    agu: 7,
    aug: 7,
    sep: 8,
    okt: 9,
    oct: 9,
    nov: 10,
    des: 11,
    dec: 11,
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const amtMatch = line.match(amountRegex);
    if (!amtMatch) continue;

    // Skip summary header like "Bulan Ini -Rp38.386.360"
    if (/bulan\s*ini|total|saldo/i.test(line)) continue;

    const sign = amtMatch[1] || '';
    const amount = parseRupiahValue(amtMatch[2]);
    if (amount < 500 || amount > 100000000) continue;

    // Extract title from the same line (before Rp) or previous line
    let title = line.slice(0, amtMatch.index).trim().replace(/[-+|•]+$/g, '').trim();
    if (!title && i > 0) {
      const prev = lines[i - 1];
      if (!amountRegex.test(prev) && !dateRegex.test(prev)) {
        title = prev;
      }
    }
    if (!title) title = sign === '-' ? 'Kirim Uang' : 'Terima Uang';

    // Look for date in the next 1-2 lines or current line
    let createdAt = new Date().toISOString();
    let dateText = '';
    for (let j = i; j <= Math.min(i + 2, lines.length - 1); j++) {
      const dMatch = lines[j].match(dateRegex);
      if (dMatch) {
        const day = Number(dMatch[1]);
        const monthStr = dMatch[2].toLowerCase();
        const year = Number(dMatch[3]);
        const hour = dMatch[4] ? Number(dMatch[4]) : 12;
        const minute = dMatch[5] ? Number(dMatch[5]) : 0;
        const month = monthMap[monthStr] ?? new Date().getMonth();
        const dt = new Date(year, month, day, hour, minute);
        if (!isNaN(dt.getTime())) {
          createdAt = dt.toISOString();
          dateText = dMatch[0];
        }
        break;
      }
    }

    const isIncoming = sign !== '-' && !/kirim|bayar|beli|keluar|service/i.test(title);
    const type: TransactionType = isIncoming ? 'tarik_tunai' : 'transfer';

    items.push({
      id: `scan-${Date.now()}-${i}`,
      selected: true,
      customerName: title.replace(/^kirim\s+ke\s+/i, '').trim() || title,
      amount,
      adminFee: 0,
      type,
      note: `Scan foto: ${title}${dateText ? ` (${dateText})` : ''}`,
      createdAt,
      isIncoming,
    });
  }

  return items;
}

export default function ScanReceiptModal({ wallets, onClose, onImport }: ScanReceiptModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const defaultWallet =
    wallets.find((w) => w.name.toLowerCase().includes('dana')) || wallets[0];

  const [selectedWalletId, setSelectedWalletId] = useState<string>(defaultWallet?.id || '');
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [rawText, setRawText] = useState('');
  const [items, setItems] = useState<ScannedItem[]>([]);
  const [updateBalance, setUpdateBalance] = useState(false);
  const [error, setError] = useState('');

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setError('');
    setItems([]);
    setRawText('');
    setProgress(0);

    const previewUrl = URL.createObjectURL(file);
    setImagePreview(previewUrl);
    setScanning(true);

    try {
      const result = await Tesseract.recognize(file, 'eng', {
        logger: (m) => {
          if (m.status === 'recognizing text') {
            setProgress(Math.round(m.progress * 100));
          }
        },
      });
      const text = result.data.text || '';
      setRawText(text);
      const parsed = parseOcrText(text);
      setItems(parsed);
      if (parsed.length === 0) {
        setError('Tidak ditemukan nominal Rupiah pada foto. Pastikan foto jelas dan tidak buram.');
      }
    } catch {
      setError('Gagal memindai gambar. Silakan coba lagi dengan foto yang lebih jelas.');
    } finally {
      setScanning(false);
    }
  };

  const updateItem = (id: string, patch: Partial<ScannedItem>) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };

  const removeItem = (id: string) => {
    setItems((prev) => prev.filter((it) => it.id !== id));
  };

  const handleImport = () => {
    const wallet = wallets.find((w) => w.id === selectedWalletId) || wallets[0];
    if (!wallet) return;

    const chosen = items.filter((it) => it.selected && it.amount > 0);
    if (chosen.length === 0) {
      setError('Pilih minimal 1 transaksi untuk dimasukkan ke riwayat.');
      return;
    }

    const txs: Transaction[] = chosen.map((it, idx) => {
      const walletImpact = it.isIncoming ? it.amount : -it.amount;
      const cashImpact = it.isIncoming ? -it.amount + it.adminFee : it.amount + it.adminFee;
      return {
        id: `tx-scan-${Date.now()}-${idx}`,
        createdAt: it.createdAt,
        type: it.type,
        walletId: wallet.id,
        walletName: wallet.name,
        amount: it.amount,
        adminFee: it.adminFee,
        customerName: it.customerName,
        reference: 'SCAN-FOTO',
        note: it.note,
        walletImpact,
        cashImpact,
      };
    });

    onImport(txs, updateBalance);
    onClose();
  };

  const selectedCount = items.filter((it) => it.selected).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <Camera className="w-5 h-5 text-blue-700" />
            <h3 className="font-bold text-slate-900 text-base">Scan Foto / Screenshot Transaksi</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            <div className="flex-1">
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Masukkan ke Wallet
              </label>
              <select
                value={selectedWalletId}
                onChange={(e) => setSelectedWalletId(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white"
              >
                {wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name} ({formatRupiah(w.balance)})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-end">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={scanning}
                className="w-full sm:w-auto flex items-center justify-center gap-2 bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white font-semibold px-4 py-2 rounded-xl text-sm cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                {imagePreview ? 'Ganti Foto' : 'Pilih Foto / Screenshot'}
              </button>
            </div>
          </div>

          {imagePreview && (
            <div className="rounded-xl border border-slate-200 overflow-hidden bg-slate-50 max-h-48 flex items-center justify-center">
              <img
                src={imagePreview}
                alt="Preview scan"
                className="max-h-48 w-auto object-contain"
              />
            </div>
          )}

          {scanning && (
            <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 flex items-center gap-3">
              <Loader2 className="w-5 h-5 text-blue-700 animate-spin shrink-0" />
              <div className="flex-1">
                <p className="text-sm font-medium text-blue-900">
                  Sedang membaca teks dari foto... {progress}%
                </p>
                <div className="w-full bg-blue-200 rounded-full h-1.5 mt-1.5">
                  <div
                    className="bg-blue-700 h-1.5 rounded-full transition-all"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
              {error}
            </div>
          )}

          {items.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-700">
                  Ditemukan {items.length} transaksi (periksa & edit bila perlu):
                </p>
                <label className="flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={updateBalance}
                    onChange={(e) => setUpdateBalance(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  Ikut ubah saldo wallet
                </label>
              </div>

              <div className="space-y-2">
                {items.map((it) => (
                  <div
                    key={it.id}
                    className={`p-3 rounded-xl border transition ${
                      it.selected
                        ? 'border-blue-300 bg-blue-50/40'
                        : 'border-slate-200 bg-slate-50 opacity-60'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <input
                        type="checkbox"
                        checked={it.selected}
                        onChange={(e) => updateItem(it.id, { selected: e.target.checked })}
                        className="mt-1 rounded border-slate-300"
                      />
                      <div className="flex-1 grid grid-cols-1 sm:grid-cols-12 gap-2">
                        <input
                          type="text"
                          value={it.customerName}
                          onChange={(e) => updateItem(it.id, { customerName: e.target.value })}
                          placeholder="Nama / keterangan"
                          className="sm:col-span-5 px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs bg-white"
                        />
                        <input
                          type="number"
                          value={it.amount}
                          onChange={(e) =>
                            updateItem(it.id, { amount: Number(e.target.value) || 0 })
                          }
                          placeholder="Nominal"
                          className="sm:col-span-3 px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs bg-white"
                        />
                        <select
                          value={it.isIncoming ? 'in' : 'out'}
                          onChange={(e) => {
                            const inc = e.target.value === 'in';
                            updateItem(it.id, {
                              isIncoming: inc,
                              type: inc ? 'tarik_tunai' : 'transfer',
                            });
                          }}
                          className="sm:col-span-4 px-2 py-1.5 border border-slate-300 rounded-lg text-xs bg-white"
                        >
                          <option value="out">Keluar / Kirim</option>
                          <option value="in">Masuk / Terima</option>
                        </select>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeItem(it.id)}
                        className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                        title="Hapus"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {rawText && (
            <details className="text-xs text-slate-500">
              <summary className="cursor-pointer hover:text-slate-700">
                Lihat teks mentah hasil scan
              </summary>
              <pre className="mt-2 p-2.5 bg-slate-100 rounded-lg overflow-x-auto whitespace-pre-wrap text-[11px]">
                {rawText}
              </pre>
            </details>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-slate-200 bg-slate-50">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-sm font-medium hover:bg-white cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleImport}
            disabled={selectedCount === 0 || scanning}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
          >
            <Check className="w-4 h-4" />
            Masukkan ({selectedCount}) ke Riwayat
          </button>
        </div>
      </div>
    </div>
  );
}
