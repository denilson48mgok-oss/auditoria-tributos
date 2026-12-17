import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  CnpjErro,
  consultarCnpj,
  limparCnpj,
  validarCnpj,
} from '@/lib/cnpj/consulta-cnpj';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const ParamCnpjSchema = z
  .string()
  .transform((val) => limparCnpj(val))
  .refine((val) => validarCnpj(val), {
    message: 'CNPJ com número inválido — confira os 14 dígitos.',
  });

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ cnpj: string }> }
) {
  const { cnpj } = await context.params;
  const parsed = ParamCnpjSchema.safeParse(cnpj ?? '');

  if (!parsed.success) {
    return NextResponse.json(
      {
        erro:
          parsed.error.issues[0]?.message ??
          'CNPJ com número inválido — confira os 14 dígitos.',
      },
      { status: 400 }
    );
  }

  try {
    const resultado = await consultarCnpj(parsed.data);
    return NextResponse.json(resultado, { status: 200 });
  } catch (err) {
    if (err instanceof CnpjErro) {
      return NextResponse.json({ erro: err.message }, { status: err.status });
    }

    return NextResponse.json(
      {
        erro: 'Não foi possível consultar o CNPJ online agora (rede indisponível ou bloqueada). Selecione o regime manualmente abaixo.',
      },
      { status: 503 }
    );
  }
}
