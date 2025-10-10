// Importando as ferramentas necessárias do Next.js e do Node.js
import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs/promises'; // Para interagir com o sistema de arquivos (ler/deletar)
import path from 'path'; // Para manipular caminhos de arquivos e pastas
import simpleGit from 'simple-git'; // Para clonar o repositório do GitHub

// Importando a biblioteca do Google Gemini
import { GoogleGenerativeAI } from '@google/generative-ai';

// --- Configuração da API do Gemini ---
// Pega a chave da API do arquivo .env.local para mais segurança
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';
if (!GEMINI_API_KEY) {
  throw new Error('A chave da API do Gemini não foi encontrada. Verifique o arquivo .env.local');
}
const genAI = new GoogleGenerativeAI(GEMINI_API_KEY);

// --- Função Auxiliar para Ler Arquivos ---
// Esta é a versão TypeScript da sua função 'ler_arquivos_repositorio'
async function lerArquivosRepositorio(diretorioBase: string): Promise<string> {
  let conteudoAgregado = '';
  const extensoesPermitidas = ['.py', '.js', '.ts', '.tsx', '.java', '.cs', '.go', '.md', 'Dockerfile', 'package.json', 'pom.xml'];

  // Função recursiva para "caminhar" pelos diretórios
  async function caminhar(diretorioAtual: string) {
    const arquivos = await fs.readdir(diretorioAtual, { withFileTypes: true });

    for (const arquivo of arquivos) {
      const caminhoCompleto = path.join(diretorioAtual, arquivo.name);

      // Ignora pastas desnecessárias
      if (arquivo.isDirectory() && arquivo.name !== '.git' && arquivo.name !== 'node_modules') {
        await caminhar(caminhoCompleto);
      } 
      // Verifica se a extensão do arquivo é permitida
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
// Esta função é executada quando uma requisição POST chega em /api/analisar
export async function POST(request: NextRequest) {
  try {
    // 1. Receber o link do corpo da requisição
    const body = await request.json();
    const { link } = body;

    if (!link) {
      return NextResponse.json({ erro: 'O link do repositório é obrigatório' }, { status: 400 });
    }

    const repoPath = path.join(process.cwd(), 'repo_temp'); // Cria um caminho seguro para a pasta temporária

    // 2. Limpar o diretório temporário se ele já existir
    await fs.rm(repoPath, { recursive: true, force: true });
    console.log(`Clonando repositório de: ${link}`);

    // 3. Clonar o repositório
    const git = simpleGit();
    await git.clone(link, repoPath, { '--depth': '1' });

    // 4. Ler o conteúdo dos arquivos
    console.log('Lendo arquivos do repositório...');
    const conteudoCodigo = await lerArquivosRepositorio(repoPath);

    // 5. Montar o prompt para o Gemini
    const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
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

    // 6. Chamar a API do Gemini
    console.log('Gerando relatório com o Gemini...');
    const result = await model.generateContent(prompt);
    const response = result.response;
    const text = response.text();

    // 7. Limpar o repositório clonado
    await fs.rm(repoPath, { recursive: true, force: true });

    // 8. Retornar o relatório
    return NextResponse.json({ relatorio: text });

  } catch (error: any) {
    console.error('Ocorreu um erro:', error);
    // Limpa a pasta temporária em caso de erro também
    const repoPath = path.join(process.cwd(), 'repo_temp');
    await fs.rm(repoPath, { recursive: true, force: true });
    return NextResponse.json({ erro: `Não foi possível analisar o repositório. Detalhes: ${error.message}` }, { status: 500 });
  }
}