import { NextResponse } from 'next/server';
import { registerUserServer } from '@/lib/server-db';

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      email?: string;
      password?: string;
      name?: string;
      storeName?: string;
    };

    const result = registerUserServer({
      email: body.email || '',
      password: body.password || '',
      name: body.name || '',
      storeName: body.storeName || '',
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'Gagal mendaftarkan akun.' }, { status: 500 });
  }
}
