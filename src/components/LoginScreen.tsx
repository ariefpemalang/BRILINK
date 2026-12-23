'use client';

import React, { useState } from 'react';
import { signIn } from 'next-auth/react';
import { ShieldCheck, Wallet, ArrowRight, UserPlus, LogIn, MailCheck } from 'lucide-react';
import { UserSession } from '@/types/brilink';

interface LoginScreenProps {
  onLogin: (session: UserSession) => void;
}

export default function LoginScreen({ onLogin }: LoginScreenProps) {
  const [mode, setMode] = useState<'login' | 'register' | 'otp' | 'forgot' | 'reset_otp'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [name, setName] = useState('');
  const [storeName, setStoreName] = useState('');
  const [otp, setOtp] = useState('');
  const [otpToken, setOtpToken] = useState('');
  const [devOtpHint, setDevOtpHint] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const sendOtpToEmail = async (
    targetEmail: string,
    targetName: string,
    purpose: 'register' | 'reset' = 'register'
  ) => {
    setLoading(true);
    setError('');
    setSuccessMsg('');
    setDevOtpHint('');
    try {
      const res = await fetch('/api/auth/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: targetEmail, name: targetName, purpose }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Gagal mengirim OTP.');
        setLoading(false);
        return false;
      }
      setOtpToken(data.otpToken);
      if (data.devOtp) {
        setDevOtpHint(`SMTP belum diatur. Kode OTP uji coba Anda: ${data.devOtp}`);
      }
      setOtp('');
      setMode(purpose === 'reset' ? 'reset_otp' : 'otp');
      setLoading(false);
      return true;
    } catch {
      setError('Terjadi kesalahan saat mengirim OTP.');
      setLoading(false);
      return false;
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (mode === 'register') {
      setLoading(true);
      try {
        const res = await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password, name, storeName }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || 'Gagal mendaftar.');
          setLoading(false);
          return;
        }
        await sendOtpToEmail(email, name);
      } catch {
        setError('Gagal terhubung ke server.');
        setLoading(false);
      }
    } else if (mode === 'login') {
      setLoading(true);
      try {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        });
        const data = await res.json();
        setLoading(false);
        if (!res.ok) {
          setError(data.error || 'Gagal masuk.');
          return;
        }
        onLogin(data.session);
      } catch {
        setError('Gagal terhubung ke server.');
        setLoading(false);
      }
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, otp, otpToken }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Kode OTP salah.');
        setLoading(false);
        return;
      }
      setLoading(false);
      if (data.session) {
        onLogin(data.session);
      }
    } catch {
      setError('Gagal memverifikasi OTP.');
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, otp, otpToken, newPassword }),
      });
      const data = await res.json();
      setLoading(false);
      if (!res.ok) {
        setError(data.error || 'Gagal mereset password.');
        return;
      }
      setNewPassword('');
      setOtp('');
      setSuccessMsg('Password berhasil diubah! Silakan masuk dengan password baru.');
      setMode('login');
    } catch {
      setError('Gagal mereset password.');
      setLoading(false);
    }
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

        <div className="p-6 space-y-5">
          <div className="bg-blue-50 border border-blue-100 rounded-xl p-3.5 flex gap-3 items-start">
            <ShieldCheck className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
            <p className="text-xs text-slate-600 leading-relaxed">
              Setiap akun memiliki <strong>database & saldo wallet terisolasi</strong>. Data
              Email A tidak akan pernah tercampur dengan Email B.
            </p>
          </div>

          {mode === 'forgot' ? (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await sendOtpToEmail(email, email.split('@')[0], 'reset');
              }}
              className="space-y-4"
            >
              <div className="text-center space-y-1">
                <h2 className="text-sm font-bold text-slate-800">Lupa Password</h2>
                <p className="text-xs text-slate-500">
                  Masukkan email terdaftar untuk menerima kode OTP reset password
                </p>
              </div>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError('');
                }}
                placeholder="contoh: toko.anda@gmail.com"
                className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              {error && <p className="text-xs text-red-600 text-center">{error}</p>}
              <button
                type="submit"
                disabled={loading}
                className="w-full bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white font-semibold py-2.5 px-4 rounded-xl text-sm transition cursor-pointer"
              >
                {loading ? 'Mengirim OTP...' : 'Kirim OTP Reset Password'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
                className="w-full text-xs text-slate-500 hover:underline cursor-pointer"
              >
                Kembali ke Login
              </button>
            </form>
          ) : mode === 'reset_otp' ? (
            <form onSubmit={handleResetPassword} className="space-y-4">
              <div className="text-center space-y-1">
                <div className="mx-auto w-10 h-10 bg-blue-100 text-blue-700 rounded-full flex items-center justify-center">
                  <MailCheck className="w-5 h-5" />
                </div>
                <h2 className="text-sm font-bold text-slate-800">Reset Password</h2>
                <p className="text-xs text-slate-500">
                  Masukkan 6 digit OTP yang dikirim ke <strong>{email}</strong> dan password baru
                </p>
              </div>
              {devOtpHint && (
                <div className="p-2.5 bg-amber-50 border border-amber-200 text-amber-800 text-xs rounded-xl text-center font-medium">
                  {devOtpHint}
                </div>
              )}
              <input
                type="text"
                maxLength={6}
                required
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                placeholder="6 digit kode OTP"
                className="w-full px-4 py-2.5 border border-slate-300 rounded-xl text-center text-lg font-bold tracking-widest text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Password baru (minimal 6 karakter)"
                className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              {error && <p className="text-xs text-red-600 text-center">{error}</p>}
              <button
                type="submit"
                disabled={loading || otp.length !== 6}
                className="w-full bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white font-semibold py-2.5 px-4 rounded-xl text-sm transition cursor-pointer"
              >
                {loading ? 'Menyimpan...' : 'Simpan Password Baru'}
              </button>
              <div className="flex justify-between text-xs">
                <button
                  type="button"
                  onClick={() => sendOtpToEmail(email, email.split('@')[0], 'reset')}
                  disabled={loading}
                  className="text-blue-700 hover:underline cursor-pointer"
                >
                  Kirim Ulang OTP
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError('');
                  }}
                  className="text-slate-500 hover:underline cursor-pointer"
                >
                  Kembali ke Login
                </button>
              </div>
            </form>
          ) : mode === 'otp' ? (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div className="text-center space-y-1">
                <div className="mx-auto w-10 h-10 bg-blue-100 text-blue-700 rounded-full flex items-center justify-center">
                  <MailCheck className="w-5 h-5" />
                </div>
                <h2 className="text-sm font-bold text-slate-800">Verifikasi OTP Email</h2>
                <p className="text-xs text-slate-500">
                  Masukkan 6 digit kode OTP yang dikirim ke <strong>{email}</strong>
                </p>
              </div>

              {devOtpHint && (
                <div className="p-2.5 bg-amber-50 border border-amber-200 text-amber-800 text-xs rounded-xl text-center font-medium">
                  {devOtpHint}
                </div>
              )}

              <input
                type="text"
                maxLength={6}
                required
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                placeholder="6 digit kode OTP"
                className="w-full px-4 py-2.5 border border-slate-300 rounded-xl text-center text-lg font-bold tracking-widest text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />

              {error && <p className="text-xs text-red-600 text-center">{error}</p>}

              <button
                type="submit"
                disabled={loading || otp.length !== 6}
                className="w-full bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white font-semibold py-2.5 px-4 rounded-xl text-sm transition cursor-pointer"
              >
                {loading ? 'Memverifikasi...' : 'Verifikasi & Aktifkan Akun'}
              </button>

              <div className="flex justify-between text-xs">
                <button
                  type="button"
                  onClick={() => sendOtpToEmail(email, name)}
                  disabled={loading}
                  className="text-blue-700 hover:underline cursor-pointer"
                >
                  Kirim Ulang OTP
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError('');
                  }}
                  className="text-slate-500 hover:underline cursor-pointer"
                >
                  Kembali ke Login
                </button>
              </div>
            </form>
          ) : (
            <>
              <button
                type="button"
                onClick={() => signIn('google')}
                className="w-full flex items-center justify-center gap-3 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 font-semibold py-2.5 px-4 rounded-xl text-sm shadow-sm transition cursor-pointer"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  />
                </svg>
                <span>Daftar / Masuk dengan Google</span>
              </button>

              <div className="flex rounded-xl bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError('');
                  }}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-lg transition cursor-pointer ${
                    mode === 'login' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Masuk Akun</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setError('');
                  }}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-lg transition cursor-pointer ${
                    mode === 'register' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Daftar Akun Baru</span>
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-3">
                {mode === 'register' && (
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Nama Lengkap
                      </label>
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="cth: Budi"
                        className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Nama Toko / Agen
                      </label>
                      <input
                        type="text"
                        required
                        value={storeName}
                        onChange={(e) => setStoreName(e.target.value)}
                        placeholder="cth: Toko Berkah"
                        className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setError('');
                    }}
                    placeholder="contoh: toko.anda@gmail.com"
                    className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-medium text-slate-700">Password</label>
                    {mode === 'login' && (
                      <button
                        type="button"
                        onClick={() => {
                          setMode('forgot');
                          setError('');
                          setSuccessMsg('');
                        }}
                        className="text-xs text-blue-700 hover:underline cursor-pointer"
                      >
                        Lupa Password?
                      </button>
                    )}
                  </div>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setError('');
                    }}
                    placeholder="Minimal 6 karakter"
                    className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>

                {successMsg && (
                  <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 p-2 rounded-xl">
                    {successMsg}
                  </p>
                )}
                {error && <p className="text-xs text-red-600">{error}</p>}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full flex items-center justify-center gap-2 bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white font-semibold py-2.5 px-4 rounded-xl text-sm transition cursor-pointer"
                >
                  <span>
                    {loading
                      ? 'Mengirim OTP...'
                      : mode === 'register'
                        ? 'Daftar & Kirim OTP Email'
                        : 'Masuk'}
                  </span>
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
            </>
          )}
        </div>
      </div>
    </div>
  );
}
