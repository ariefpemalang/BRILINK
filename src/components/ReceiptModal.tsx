'use client';

import React from 'react';
import { Printer, X } from 'lucide-react';
import { Transaction } from '@/types/brilink';
import { formatDateTime, formatRupiah } from '@/lib/storage';

interface ReceiptModalProps {
  transaction: Transaction | null;
  storeName: string;
  agentEmail: string;
  onClose: () => void;
}

const TYPE_LABELS: Record<Transaction['type'], string> = {
  transfer: 'Transfer / Kirim Uang',
  ppob: 'PPOB / Pulsa / Data',
  topup_wallet: 'Top Up E-Wallet',
  tarik_tunai: 'Tarik Tunai',
  setor_tunai: 'Setor Tunai',
  isi_saldo: 'Isi Saldo Wallet',
  transfer_wallet: 'Transfer Antar Wallet',
};

export default function ReceiptModal({
  transaction,
  storeName,
  agentEmail,
  onClose,
}: ReceiptModalProps) {
  if (!transaction) return null;

  const totalBayar = transaction.amount + transaction.adminFee;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 print:hidden">
          <h3 className="font-semibold text-slate-800 text-sm">Struk Transaksi</h3>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 font-mono text-xs text-slate-800 space-y-3" id="receipt-area">
          <div className="text-center border-b border-dashed border-slate-300 pb-3">
            <div className="font-bold text-sm uppercase">{storeName}</div>
            <div className="text-[11px] text-slate-500">{agentEmail}</div>
            <div className="text-[11px] text-slate-500 mt-1">
              {formatDateTime(transaction.createdAt)}
            </div>
          </div>

          <div className="space-y-1.5 border-b border-dashed border-slate-300 pb-3">
            <div className="flex justify-between">
              <span className="text-slate-500">Jenis</span>
              <span className="font-semibold">{TYPE_LABELS[transaction.type]}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Wallet</span>
              <span className="font-semibold">{transaction.walletName}</span>
            </div>
            {transaction.customerName && (
              <div className="flex justify-between">
                <span className="text-slate-500">Pelanggan</span>
                <span>{transaction.customerName}</span>
              </div>
            )}
            {transaction.reference && (
              <div className="flex justify-between">
                <span className="text-slate-500">Tujuan / Ref</span>
                <span>{transaction.reference}</span>
              </div>
            )}
          </div>

          <div className="space-y-1.5 border-b border-dashed border-slate-300 pb-3">
            <div className="flex justify-between">
              <span>Nominal</span>
              <span>{formatRupiah(transaction.amount)}</span>
            </div>
            <div className="flex justify-between">
              <span>Biaya Admin</span>
              <span>{formatRupiah(transaction.adminFee)}</span>
            </div>
            <div className="flex justify-between font-bold text-sm pt-1">
              <span>TOTAL</span>
              <span>{formatRupiah(totalBayar)}</span>
            </div>
          </div>

          {transaction.note && (
            <div className="text-[11px] text-slate-500">Catatan: {transaction.note}</div>
          )}

          <div className="text-center text-[11px] text-slate-400 pt-2">
            Terima kasih telah bertransaksi!
          </div>
        </div>

        <div className="p-4 bg-slate-50 border-t border-slate-100 flex gap-2 print:hidden">
          <button
            onClick={() => window.print()}
            className="flex-1 flex items-center justify-center gap-2 bg-blue-700 hover:bg-blue-800 text-white py-2 px-4 rounded-xl text-sm font-semibold transition cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Cetak Struk</span>
          </button>
          <button
            onClick={onClose}
            className="px-4 py-2 border border-slate-300 hover:bg-slate-100 text-slate-700 rounded-xl text-sm font-medium transition cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
