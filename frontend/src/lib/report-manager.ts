import fs from 'fs/promises'; // Módulo 'fs' para interagir com arquivos
import path from 'path'; // Módulo 'path' para manipular caminhos

// Define o caminho para o nosso "banco de dados" JSON
const REPORTS_FILE_PATH = path.join(process.cwd(), 'reports.json');

// --- Estrutura de Dados para o Relatório ---
// Usamos 'export' para que outros arquivos possam importar esta interface
export interface Report {
  id: string;
  owner: string;
  repo: string;
  analyzedAt: string; // Data no formato ISO
  reportContent: string;
}

// --- Funções de Serialização e Desserialização ---

/**
 * Lê e desserializa os relatórios do arquivo reports.json.
 * Se o arquivo não existir, retorna um array vazio.
 */
export async function readReports(): Promise<Report[]> {
  try {
    const data = await fs.readFile(REPORTS_FILE_PATH, 'utf-8');
    // Desserializa a string JSON para um objeto JavaScript
    return JSON.parse(data) as Report[];
  } catch (error: any) {
    if (error.code === 'ENOENT') {
      return [];
    }
    throw error;
  }
}

/**
 * Serializa a lista de relatórios para JSON e a salva no arquivo.
 * @param reports - O array completo de relatórios a ser salvo.
 */
export async function writeReports(reports: Report[]): Promise<void> {
  // Serializa o objeto JavaScript para uma string JSON formatada
  const data = JSON.stringify(reports, null, 2);
  await fs.writeFile(REPORTS_FILE_PATH, data, 'utf-8');
}
