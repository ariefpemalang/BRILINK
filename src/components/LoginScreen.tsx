'use client';

import React, { useState } from 'react';
import { ShieldCheck, Wallet, ArrowRight } from 'lucide-react';
import { UserSession } from '@/types/brilink';

interface LoginScreenProps {
  onLogin: (session: UserSession) => void;
}

export default function LoginScreen({ onLogin }: LoginScreenProps) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');

  const handleCustomLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim().toLowerCase();
    if (!trimmed || !trimmed.includes('@')) {
      setError('Masukkan alamat email Gmail yang valid.');
      return;
    }
    const namePart = trimmed.split('@')[0];
    onLogin({
      email: trimmed,
      name: namePart.charAt(0).toUpperCase() + namePart.slice(1),
    });
  };

  const quickAccounts: UserSession[] = [
    { email: 'agen.budi@gmail.com', name: 'Budi (Agen A)' },
    { email: 'agen.siti@gmail.com', name: 'Siti (Agen B)' },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden">
        <div className="bg-blue-700 p-6 text-white">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2.5 bg-white/15 rounded-xl">
              <Wallet className="w-7 h-7 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight">BRILink Pro SaaS</h1>
              <p className="text-blue-100 text-xs">Multi-Wallet & Pembukuan Agen</p>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-6">
          <div className="bg-blue-50 border border-blue-100 rounded-xl p-3.5 flex gap-3 items-start">
            <ShieldCheck className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
            <p className="text-xs text-slate-600 leading-relaxed">
              Setiap akun Gmail memiliki <strong>database & saldo wallet terisolasi</strong>. Data
              Email A tidak akan pernah tercampur dengan Email B.
            </p>
          </div>

          <form onSubmit={handleCustomLogin} className="space-y-3">
            <label className="block text-sm font-medium text-slate-700">
              Masuk dengan Akun Gmail
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setError('');
              }}
              placeholder="contoh: toko.anda@gmail.com"
              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            {error && <p className="text-xs text-red-600">{error}</p>}
            <button
              type="submit"
              className="w-full flex items-center justify-center gap-2 bg-blue-700 hover:bg-blue-800 text-white font-semibold py-2.5 px-4 rounded-xl text-sm transition cursor-pointer"
            >
              <span>Masuk dengan Gmail</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-200" />
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="bg-white px-2 text-slate-400">atau coba demo akun terpisah</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {quickAccounts.map((acc) => (
              <button
                key={acc.email}
                type="button"
                onClick={() => onLogin(acc)}
                className="p-2.5 border border-slate-200 hover:border-blue-500 hover:bg-blue-50/50 rounded-xl text-left transition cursor-pointer"
              >
                <div className="text-xs font-semibold text-slate-800">{acc.name}</div>
                <div className="text-[11px] text-slate-500 truncate">{acc.email}</div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
