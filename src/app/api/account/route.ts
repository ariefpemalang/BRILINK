import { NextResponse } from 'next/server';
import { getAccountDataServer, saveAccountDataServer } from '@/lib/server-db';
import { AccountData } from '@/types/brilink';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const email = searchParams.get('email');
  if (!email) {
    return NextResponse.json({ error: 'Email diperlukan.' }, { status: 400 });
  }
  const data = getAccountDataServer(email);
  return NextResponse.json(data);
}

export async function PUT(req: Request) {
  try {
    const body = (await req.json()) as { email?: string; data?: AccountData };
    if (!body.email || !body.data) {
      return NextResponse.json({ error: 'Email dan data diperlukan.' }, { status: 400 });
    }
    saveAccountDataServer(body.email, body.data);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'Gagal menyimpan data ke server.' }, { status: 500 });
  }
}
