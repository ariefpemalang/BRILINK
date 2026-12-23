import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { markUserVerifiedServer } from '@/lib/server-db';

const SECRET = process.env.NEXTAUTH_SECRET || 'brilink-otp-fallback-secret';

function verifyToken(token: string): { email: string; otp: string; exp: number } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SECRET).update(data).digest('base64url');
  if (sig !== expectedSig) return null;
  try {
    return JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
}

export async function POST(req: Request) {
  try {
    const { email, otp, otpToken } = (await req.json()) as {
      email?: string;
      otp?: string;
      otpToken?: string;
    };

    if (!email || !otp || !otpToken) {
      return NextResponse.json({ error: 'Data verifikasi tidak lengkap.' }, { status: 400 });
    }

    const payload = verifyToken(otpToken);
    if (!payload) {
      return NextResponse.json({ error: 'Token OTP tidak valid.' }, { status: 400 });
    }

    if (Date.now() > payload.exp) {
      return NextResponse.json({ error: 'Kode OTP sudah kedaluwarsa. Silakan kirim ulang.' }, { status: 400 });
    }

    if (payload.email !== email.trim().toLowerCase() || payload.otp !== otp.trim()) {
      return NextResponse.json({ error: 'Kode OTP salah.' }, { status: 400 });
    }

    const session = markUserVerifiedServer(email);
    return NextResponse.json({ ok: true, session });
  } catch {
    return NextResponse.json({ error: 'Gagal memverifikasi OTP.' }, { status: 500 });
  }
}
