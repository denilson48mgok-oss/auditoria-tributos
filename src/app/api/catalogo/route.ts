import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  buscarCatalogoNcmNbs,
  consultarRegraFiscalPorCodigo,
} from '@/lib/receita-db';

export const runtime = 'nodejs';

const TipoOperacaoSchema = z.enum(['BEM', 'SERVICO']);

const QueryCatalogoSchema = z.object({
  codigo: z.string().trim().min(1).optional(),
  q: z.string().trim().min(1).optional(),
  tipo: TipoOperacaoSchema.optional(),
  limite: z.coerce.number().int().min(1).max(100).default(20),
  incluirRegra: z.enum(['true', 'false']).optional(),
  dataReferencia: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'dataReferencia deve estar no formato YYYY-MM-DD')
    .default('2027-01-01'),
});

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const rawParams = {
      codigo: searchParams.get('codigo') ?? undefined,
      q: searchParams.get('q') ?? undefined,
      tipo: searchParams.get('tipo') ?? undefined,
      limite: searchParams.get('limite') ?? undefined,
      incluirRegra: searchParams.get('incluirRegra') ?? undefined,
      dataReferencia: searchParams.get('dataReferencia') ?? undefined,
    };

    const parsed = QueryCatalogoSchema.safeParse(rawParams);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: 'Parâmetros de consulta inválidos.',
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { codigo, q, tipo, limite, incluirRegra, dataReferencia } = parsed.data;

    if (codigo) {
      if (!tipo) {
        return NextResponse.json(
          {
            error: 'Parâmetro "tipo" (BEM ou SERVICO) é obrigatório ao consultar por "codigo".',
          },
          { status: 400 }
        );
      }
      const regra = consultarRegraFiscalPorCodigo(codigo, tipo, dataReferencia);
      return NextResponse.json(regra, { status: 200 });
    }

    if (q) {
      const limiteEfetivo = incluirRegra === 'true' ? Math.min(limite, 10) : limite;
      const itens = buscarCatalogoNcmNbs(q, tipo, limiteEfetivo);
      if (incluirRegra === 'true') {
        const enriquecidos = itens.map((item) => ({
          ...item,
          regra: consultarRegraFiscalPorCodigo(item.codigo, item.tipo, dataReferencia),
        }));
        return NextResponse.json(enriquecidos, { status: 200 });
      }
      return NextResponse.json(itens, { status: 200 });
    }

    return NextResponse.json(
      {
        error: 'Informe o parâmetro "codigo" (com "tipo") ou "q" para buscar no catálogo.',
      },
      { status: 400 }
    );
  } catch {
    return NextResponse.json(
      { error: 'Erro interno ao consultar o catálogo da Receita Federal.' },
      { status: 500 }
    );
  }
}
