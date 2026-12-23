import { NextResponse } from 'next/server';
import { loginUserServer } from '@/lib/server-db';

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { email?: string; password?: string };
    const result = loginUserServer(body.email || '', body.password || '');

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 401 });
    }

    return NextResponse.json({ ok: true, session: result.session });
  } catch {
    return NextResponse.json({ error: 'Gagal masuk akun.' }, { status: 500 });
  }
}
