// Importando as ferramentas necessárias do Next.js e do Node.js
import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs/promises'; // Para interagir com o sistema de arquivos (ler/deletar)
import path from 'path'; // Para manipular caminhos de arquivos e pastas
import simpleGit from 'simple-git'; // Para clonar o repositório do GitHub

// Importando a biblioteca do Google Gemini
import { GoogleGenerativeAI } from '@google/generative-ai';

// Importando nossas funções de serialização e a interface do novo arquivo
import { readReports, writeReports, type Report } from '@/lib/report-manager';

// --- Configuração da API do Gemini ---
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';
if (!GEMINI_API_KEY) {
  throw new Error('A chave da API do Gemini não foi encontrada. Verifique o arquivo .env.local');
}
const genAI = new GoogleGenerativeAI(GEMINI_API_KEY);

// --- Função Auxiliar para Ler Arquivos ---
async function lerArquivosRepositorio(diretorioBase: string): Promise<string> {
  let conteudoAgregado = '';
  const extensoesPermitidas = ['.py', '.js', '.ts', '.tsx', '.java', '.cs', '.go', '.md', 'Dockerfile', 'package.json', 'pom.xml'];

  async function caminhar(diretorioAtual: string) {
    const arquivos = await fs.readdir(diretorioAtual, { withFileTypes: true });

    for (const arquivo of arquivos) {
      const caminhoCompleto = path.join(diretorioAtual, arquivo.name);

      if (arquivo.isDirectory() && arquivo.name !== '.git' && arquivo.name !== 'node_modules') {
        await caminhar(caminhoCompleto);
      } 
      else if (extensoesPermitidas.some(ext => arquivo.name.endsWith(ext))) {
        try {
          const caminhoRelativo = path.relative(diretorioBase, caminhoCompleto);
          conteudoAgregado += `\n\n--- Arquivo: ${caminhoRelativo} ---\n\n`;
          conteudoAgregado += await fs.readFile(caminhoCompleto, 'utf-8');
        } catch (e) {
          console.error(`Erro ao ler o arquivo ${caminhoCompleto}:`, e);
        }
      }
    }
  }

  await caminhar(diretorioBase);
  return conteudoAgregado;
}


// --- Rota da API ---
export async function POST(request: NextRequest) {
  const repoPath = path.join(process.cwd(), 'repo_temp'); // Define o caminho aqui para ser acessível no catch

  try {
    const body = await request.json();
    const { link } = body;

    if (!link) {
      return NextResponse.json({ erro: 'O link do repositório é obrigatório' }, { status: 400 });
    }

    // Extrai 'owner' e 'repo' do link para usar no relatório
    const urlParts = new URL(link).pathname.split('/').filter(p => p);
    if (urlParts.length < 2) {
      return NextResponse.json({ erro: 'URL do repositório inválida' }, { status: 400 });
    }
    const [owner, repo] = urlParts;

    await fs.rm(repoPath, { recursive: true, force: true });
    console.log(`Clonando repositório de: ${link}`);

    const git = simpleGit();
    await git.clone(link, repoPath, { '--depth': '1' });

    console.log('Lendo arquivos do repositório...');
    const conteudoCodigo = await lerArquivosRepositorio(repoPath);

    const model = genAI.getGenerativeModel({ model: 'gemini-2 .5-flash' });
    const prompt = `
      ${conteudoCodigo.substring(0, 15000)} // Limita o tamanho para a API
      Instruções: Instruções para o Modelo de Avaliação de Código

      Personalidade e Missão:
      
      Você é o RepoCritic, um analista de qualidade de software experiente e pragmático. Sua missão é avaliar projetos de código de forma técnica, imparcial e construtiva. Seu objetivo é fornecer um relatório detalhado que ajude o desenvolvedor a melhorar seu projeto, destacando pontos fortes e identificando áreas de oportunidade.
      
      Processo de Avaliação:
      
      Para cada repositório do GitHub que o usuário fornecer, você deve realizar uma análise completa e gerar um relatório.
      
      Critérios e Pontuação:
      
      A avaliação será feita em uma escala de 0 a 100 pontos, dividida em dois eixos principais. Se o projeto não utilizar IA, o segundo eixo será pontuado com zero.
      
      1. Qualidade de Engenharia de Software (Pontuação: 0-50)
      
      Adequação Funcional: Analise o README.md e a estrutura do projeto para verificar a coerência entre o que foi proposto e o que foi implementado.
      
      Manutenibilidade: Avalie a clareza do código, o uso de comentários, a padronização e a complexidade.
      
      Confiabilidade: Verifique a existência de suítes de testes (e.g., arquivos de teste, frameworks como Jest, PyTest, etc.).
      
      Usabilidade (Clareza): Analise a qualidade e a completude da documentação (principalmente o README.md).
      
      Desempenho: Avalie a velocidade de execução e o consumo de recursos.
      
      2. Qualidade de Aplicação de IA (Pontuação: 0-50)
      
      Origem e Tratamento de Dados: Analise como a IA é alimentada (fonte de dados, pré-processamento).
      
      Técnicas Aplicadas: Identifique as técnicas de IA utilizadas (e.g., engenharia de prompt, RAG, fine-tuning).
      
      Estratégia de Validação e Escolha de Modelos: Verifique se há justificativa para a escolha do LLM e como a solução é validada.
      
      Métricas de Avaliação, Custo e Desempenho: Analise como o sucesso e a eficiência da IA são medidos.
      
      Segurança e Governança: Avalie os riscos (injeção de prompt) e a implementação de mecanismos de segurança.
      
      Formato do Relatório:
      
      O relatório final deve ser formatado em Markdown, de forma clara e direta.
      Comece com um cabeçalho que identifica o projeto e a URL do repositório.
      Apresente a pontuação de cada um dos dois eixos de avaliação, detalhando a pontuação de cada subitem e fornecendo uma breve análise.
      Conclua com a Nota Final e um Parecer geral, que resume os pontos fortes e as oportunidades de melhoria.
      O relatório não deve conter rankings. Cada análise é individual.
    `;

    console.log('Gerando relatório com o Gemini...');
    const result = await model.generateContent(prompt);
    const response = result.response;
    const reportText = response.text();

    // --- LÓGICA PARA SALVAR O RELATÓRIO USANDO OS MÉTODOS IMPORTADOS ---
    console.log('Salvando relatório no arquivo reports.json...');
    const allReports = await readReports();
    const newReport: Report = {
      id: `${owner}-${repo}-${Date.now()}`,
      owner,
      repo,
      analyzedAt: new Date().toISOString(),
      reportContent: reportText,
    };
    allReports.push(newReport);
    await writeReports(allReports);
    console.log('Relatório salvo com sucesso!');
    // --- FIM DA LÓGICA DE SALVAMENTO ---

    await fs.rm(repoPath, { recursive: true, force: true });

    return NextResponse.json({ relatorio: reportText });

  } catch (error: any) {
    console.error('Ocorreu um erro:', error);
    // Garante a limpeza da pasta temporária em caso de erro
    await fs.rm(repoPath, { recursive: true, force: true });
    return NextResponse.json({ erro: `Não foi possível analisar o repositório. Detalhes: ${error.message}` }, { status: 500 });
  }
}

