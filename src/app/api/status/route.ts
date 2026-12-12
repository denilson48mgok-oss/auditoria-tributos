import { NextResponse } from 'next/server';
import { getParametrosFiscais } from '@/lib/config/parametros';
import { getReceitaDbMetadata } from '@/lib/receita-db';

export const runtime = 'nodejs';

export async function GET() {
  try {
    const metadata = getReceitaDbMetadata();
    const config = getParametrosFiscais();

    return NextResponse.json({ metadata, config }, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: 'Erro interno ao consultar status e parâmetros fiscais.' },
      { status: 500 }
    );
  }
}
