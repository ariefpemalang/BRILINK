import crypto from 'crypto';
import { NextResponse } from 'next/server';
import nodemailer from 'nodemailer';
import { userExistsServer } from '@/lib/server-db';

const SECRET = process.env.NEXTAUTH_SECRET || 'brilink-otp-fallback-secret';

function signPayload(payload: object): string {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

export async function POST(req: Request) {
  try {
    const { email, name, purpose } = (await req.json()) as {
      email?: string;
      name?: string;
      purpose?: 'register' | 'reset';
    };
    const cleanEmail = (email || '').trim().toLowerCase();

    if (!cleanEmail || !cleanEmail.includes('@')) {
      return NextResponse.json({ error: 'Email tidak valid.' }, { status: 400 });
    }

    if (purpose === 'reset' && !userExistsServer(cleanEmail)) {
      return NextResponse.json({ error: 'Email belum terdaftar.' }, { status: 404 });
    }

    const otp = String(Math.floor(100000 + Math.random() * 900000));
    const exp = Date.now() + 10 * 60 * 1000; // Berlaku 10 menit
    const otpToken = signPayload({ email: cleanEmail, otp, exp });

    const smtpUser = process.env.SMTP_USER;
    const smtpPass = process.env.SMTP_PASS;
    const smtpHost = process.env.SMTP_HOST || 'smtp.gmail.com';
    const smtpPort = Number(process.env.SMTP_PORT || 465);

    if (smtpUser && smtpPass) {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        auth: { user: smtpUser, pass: smtpPass },
      });

      await transporter.sendMail({
        from: `"BRILink Pro SaaS" <${smtpUser}>`,
        to: cleanEmail,
        subject:
          purpose === 'reset'
            ? `Kode OTP Reset Password BRILink: ${otp}`
            : `Kode OTP Pendaftaran BRILink: ${otp}`,
        html: `
          <div style="font-family: sans-serif; max-width: 480px; margin: auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px;">
            <h2 style="color: #1d4ed8; margin-bottom: 8px;">Verifikasi Email BRILink Pro</h2>
            <p>Halo <strong>${name || cleanEmail}</strong>,</p>
            <p>Gunakan kode OTP berikut untuk mengaktifkan akun Anda (berlaku 10 menit):</p>
            <div style="font-size: 28px; font-weight: bold; letter-spacing: 6px; text-align: center; background: #eff6ff; color: #1e40af; padding: 14px; border-radius: 8px; margin: 16px 0;">
              ${otp}
            </div>
            <p style="font-size: 12px; color: #64748b;">Jika Anda tidak merasa mendaftar, abaikan email ini.</p>
          </div>
        `,
      });

      return NextResponse.json({ ok: true, otpToken, sentViaEmail: true });
    }

    // Fallback jika SMTP belum dikonfigurasi di .env.local
    return NextResponse.json({
      ok: true,
      otpToken,
      sentViaEmail: false,
      devOtp: otp,
    });
  } catch (err) {
    console.error('Send OTP error:', err);
    return NextResponse.json(
      { error: 'Gagal mengirim OTP email. Periksa konfigurasi SMTP.' },
      { status: 500 }
    );
  }
}
