import { NextResponse } from 'next/server';
import { readReports } from '@/lib/report-manager';

// Define a estrutura esperada para os parâmetros da rota dinâmica
interface RouteParams {
  params: {
    reportId: string;
  }
}

/**
 * Esta rota lida com requisições GET para /api/status/[reportId].
 * Ela encontra e retorna o relatório específico para o ID fornecido.
 */
export async function GET(request: Request, { params }: RouteParams) {
  try {
    const { reportId } = params;
    
    // Verifica se um ID foi realmente fornecido na URL
    if (!reportId) {
      return NextResponse.json({ error: "ID do relatório não fornecido." }, { status: 400 });
    }

    // Lê todos os relatórios do nosso "banco de dados" JSON
    const allReports = await readReports();
    
    // Encontra o relatório específico que corresponde ao ID
    const report = allReports.find(r => r.id === reportId);

    // Se nenhum relatório for encontrado, retorna um erro 404
    if (!report) {
      return NextResponse.json({ error: `Relatório com ID ${reportId} não encontrado.` }, { status: 404 });
    }

    // Retorna o objeto completo do relatório, envolvido por uma chave "report".
    // Este é o "contrato" que o nosso frontend espera.
    return NextResponse.json({ report });

  } catch (error: any) {
    console.error("Erro ao obter o status do relatório:", error);
    return NextResponse.json({ error: "Falha ao obter o status do relatório." }, { status: 500 });
  }
}
