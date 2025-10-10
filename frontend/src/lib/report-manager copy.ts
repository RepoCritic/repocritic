import fs from 'fs/promises';
import path from 'path';

// --- Estrutura de Dados ---
// Esta é a "planta" final de um objeto de relatório, com todos os campos necessários
export interface Report {
  id: string;
  owner: string;
  repo: string;
  link: string;
  status: 'pending' | 'cloning' | 'reading' | 'analyzing' | 'completed' | 'failed';
  statusMessage: string;
  reportContent: string | null; // Pode ser nulo enquanto a análise está em progresso
  createdAt: string;
  analyzedAt: string | null; // Pode ser nulo até a análise terminar
}

const REPORTS_FILE_PATH = path.join(process.cwd(), 'reports.json');

// --- Funções Exportadas ---

/**
 * Lê e desserializa o arquivo reports.json.
 * Retorna uma lista vazia se o arquivo não existir.
 */
export async function readReports(): Promise<Report[]> {
  try {
    const fileContent = await fs.readFile(REPORTS_FILE_PATH, 'utf-8');
    return JSON.parse(fileContent);
  } catch (error: any) {
    if (error.code === 'ENOENT') {
      return []; // Arquivo não existe, o que é normal na primeira vez
    }
    throw error; // Outros erros de leitura
  }
}

/**
 * Serializa e salva a lista completa de relatórios no arquivo reports.json.
 */
export async function writeReports(reports: Report[]): Promise<void> {
  await fs.writeFile(REPORTS_FILE_PATH, JSON.stringify(reports, null, 2));
}

/**
 * Atualiza o status de um relatório específico no arquivo JSON.
 */
export async function updateReportStatus(
  reportId: string,
  status: Report['status'],
  statusMessage: string,
  reportContent: string | null = null
) {
  const allReports = await readReports();
  const reportIndex = allReports.findIndex(r => r.id === reportId);
  
  if (reportIndex !== -1) {
    allReports[reportIndex].status = status;
    allReports[reportIndex].statusMessage = statusMessage;
    
    if (status === 'completed' && reportContent) {
      allReports[reportIndex].reportContent = reportContent;
      allReports[reportIndex].analyzedAt = new Date().toISOString();
    } else if (status === 'failed') {
        allReports[reportIndex].reportContent = `{"error": "${statusMessage}"}`;
    }

    await writeReports(allReports);
  }
}

