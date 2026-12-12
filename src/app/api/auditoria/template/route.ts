import { NextResponse } from 'next/server';
import { gerarPlanilhaModeloBuffer } from '@/lib/excel';

export const runtime = 'nodejs';

export async function GET() {
  try {
    const buffer = await gerarPlanilhaModeloBuffer();

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        'Content-Type':
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition':
          'attachment; filename="modelo-auditoria-licitacoes.xlsx"',
        'Cache-Control': 'no-store',
      },
    });
  } catch {
    return NextResponse.json(
      { error: 'Erro interno ao gerar planilha modelo.' },
      { status: 500 }
    );
  }
}
