import { NextRequest, NextResponse } from 'next/server';
import { readReports, writeReports, type Report } from '@/lib/report-manager';
// AQUI ESTÁ A CORREÇÃO: o nome da função foi corrigido para 'runAnalysis'
import { runAnalysis } from '@/lib/analysis-worker';
import { v4 as uuidv4 } from 'uuid';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { link } = body;
    if (!link) {
      return NextResponse.json({ erro: 'O link do repositório é obrigatório' }, { status: 400 });
    }

    const urlParts = new URL(link).pathname.split('/').filter(p => p);
    if (urlParts.length < 2) {
        return NextResponse.json({ erro: 'URL do repositório inválida' }, { status: 400 });
    }
    const [owner, repo] = urlParts;

    const newReport: Report = {
      id: uuidv4(),
      owner,
      repo,
      link,
      status: 'pending',
      statusMessage: 'Análise na fila, aguardando início...',
      reportContent: null,
      createdAt: new Date().toISOString(),
      analyzedAt: null,
    };

    const allReports = await readReports();
    allReports.push(newReport);
    await writeReports(allReports);

    // Inicia a análise em segundo plano, sem esperar pela sua conclusão.
    // O 'await' é intencionalmente omitido aqui para que a resposta seja imediata.
    runAnalysis(newReport.id, link);

    // Retorna o ID do relatório imediatamente para o frontend.
    return NextResponse.json({ reportId: newReport.id });

  } catch (error: any) {
    console.error('Erro ao iniciar a análise:', error);
    return NextResponse.json({ erro: `Erro interno do servidor: ${error.message}` }, { status: 500 });
  }
}
