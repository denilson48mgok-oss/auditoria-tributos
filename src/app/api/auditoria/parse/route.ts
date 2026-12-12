import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { inspecionarPlanilha } from '@/lib/excel';

export const runtime = 'nodejs';

const ArquivoUploadSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Nome do arquivo é obrigatório.')
    .refine(
      (nome) => /\.(xlsx|csv)$/i.test(nome),
      'Formato inválido. Envie uma planilha .xlsx ou .csv.'
    ),
  size: z.number().positive('O arquivo enviado está vazio.'),
});

export async function POST(request: NextRequest) {
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: 'Requisição deve ser multipart/form-data com o campo "file".' },
      { status: 400 }
    );
  }

  const fileEntry = formData.get('file');
  if (!fileEntry || typeof fileEntry !== 'object' || !('arrayBuffer' in fileEntry) || !('name' in fileEntry)) {
    return NextResponse.json(
      { error: 'Campo "file" obrigatório e deve conter um arquivo válido.' },
      { status: 400 }
    );
  }

  const validacaoArquivo = ArquivoUploadSchema.safeParse({
    name: fileEntry.name,
    size: fileEntry.size,
  });

  if (!validacaoArquivo.success) {
    return NextResponse.json(
      {
        error: 'Arquivo inválido para inspeção.',
        details: validacaoArquivo.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  try {
    const arrayBuffer = await fileEntry.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const resultado = await inspecionarPlanilha(buffer, validacaoArquivo.data.name);

    return NextResponse.json(resultado, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: 'Erro interno ao inspecionar planilha enviada.' },
      { status: 500 }
    );
  }
}
