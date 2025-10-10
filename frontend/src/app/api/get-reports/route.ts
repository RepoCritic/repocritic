import { NextResponse } from 'next/server';
import { readReports } from '@/lib/report-manager';

/**
 * Esta rota de API lida com requisições GET para /api/get-reports.
 * Ela lê o ficheiro reports.json e retorna a lista de relatórios salvos.
 */
export async function GET() {
  try {
    const reports = await readReports();
    // Invertemos a ordem para que os mais recentes apareçam primeiro
    const sortedReports = reports.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    return NextResponse.json({ reports: sortedReports });
  } catch (error: any) {
    console.error("Erro ao ler os relatórios:", error);
    return NextResponse.json({ error: "Falha ao obter os relatórios salvos." }, { status: 500 });
  }
}
