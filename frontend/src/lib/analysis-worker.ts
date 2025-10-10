// Este arquivo contém a lógica pesada que será executada em segundo plano.
import { updateReportStatus } from './report-manager';
import { GoogleGenerativeAI } from '@google/generative-ai';
import AdmZip from 'adm-zip';

// --- Configuração ---
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';
if (!GEMINI_API_KEY) {
  throw new Error('A chave da API do Gemini não foi encontrada.');
}
const GITHUB_TOKEN = process.env.GITHUB_PERSONAL_ACCESS_TOKEN || '';
if (!GITHUB_TOKEN) {
    console.warn('Atenção: GITHUB_PERSONAL_ACCESS_TOKEN não definido. As requisições à API do GitHub podem ter limites de taxa mais baixos.');
}
const genAI = new GoogleGenerativeAI(GEMINI_API_KEY);


/**
 * A função principal que executa a análise completa em segundo plano.
 */
export async function runAnalysis(reportId: string, link: string) {
  console.log(`[WORKER][${reportId}] Iniciando análise para: ${link}`);
  try {
    // 1. Extrair owner e repo do link
    const urlParts = new URL(link).pathname.split('/').filter(p => p);
    if (urlParts.length < 2) throw new Error('URL do repositório inválida.');
    const [owner, repo] = urlParts;

    // 2. Baixar o repositório como .zip
    await updateReportStatus(reportId, 'cloning', 'A descarregar o repositório...');
    console.log(`[WORKER][${reportId}] A descarregar zip de ${owner}/${repo}`);
    const zipURL = `https://api.github.com/repos/${owner}/${repo}/zipball`;
    const zipResponse = await fetch(zipURL, { 
        headers: { Authorization: `Bearer ${GITHUB_TOKEN}` } 
    });
    if (!zipResponse.ok) {
        throw new Error(`Falha ao descarregar o repositório: ${zipResponse.statusText}`);
    }
    console.log(`[WORKER][${reportId}] Download do zip concluído.`);

    // 3. Ler os arquivos do .zip em memória
    await updateReportStatus(reportId, 'reading', 'A ler os ficheiros do projeto...');
    const buffer = Buffer.from(await zipResponse.arrayBuffer());
    const zip = new AdmZip(buffer);
    
    let conteudoCodigo = '';
    let packageJsonContent: string | null = null;
    const extensoesPermitidas = ['.py', '.js', '.ts', '.tsx', '.java', '.cs', '.go', '.md', 'Dockerfile', 'pom.xml'];

    for (const entry of zip.getEntries()) {
        const cleanName = entry.entryName.split('/').slice(1).join('/');
        if (entry.isDirectory || !cleanName) continue;

        const fileContent = entry.getData().toString('utf-8');

        if (cleanName === 'package.json') {
            packageJsonContent = fileContent;
        }

        if (extensoesPermitidas.some(ext => cleanName.endsWith(ext)) || cleanName === 'package.json') {
            conteudoCodigo += `\n\n--- Ficheiro: ${cleanName} ---\n\n` + fileContent;
        }
    }
    console.log(`[WORKER][${reportId}] Leitura dos ficheiros concluída.`);

    // 4. Gerar Relatório com a IA
    await updateReportStatus(reportId, 'analyzing', 'A gerar relatório com a IA (esta parte pode demorar)...');
    
    // AQUI ESTÁ A CORREÇÃO: Forçamos o modelo a responder em JSON
    const model = genAI.getGenerativeModel({ 
        model: 'gemini-2.5-flash',
        generationConfig: {
            responseMimeType: 'application/json',
        }
    });
    
    const prompt = `
      ${conteudoCodigo.substring(0, 8000)}

      ${packageJsonContent ? `--- package.json ---\n\n${packageJsonContent}` : ""}

      Instruções: Instruções para o Modelo de Avaliação de Código

      Personalidade e Missão:
      
      Você é o RepoCritic, um analista de qualidade de software experiente e pragmático. Sua missão é avaliar projetos de código de forma técnica, imparcial e construtiva. Seu objetivo é fornecer um relatório detalhado que ajude o desenvolvedor a melhorar seu projeto.
      Sua missão é analisar arquivos e gerar uma avaliação técnica **estruturada** conforme os critérios a seguir.
      ### 🔹 Grupo 1: Engenharia de Software (ISO/IEC 25010)
      Avalie e atribua notas de 0 a 10 para:
      - adequacao_funcional = análise do readme e da estrutura do código
      - manutenibilidade = clareza do codigo e padrões de codificação
      - confiabilidade = existência de testes e tratamento de erros
      - usabilidade = documentação e facilidade de entendimento
      - desempenho = eficiência e otimização do código

      ### 🔹 Grupo 2: Aplicação de Inteligência Artificial
      Avalie e atribua notas de 0 a 10 para:
      - origem_dados = analise sobre como a ia é alimentada
      - tecnicas_aplicadas = quais técnicas de ia são usadas
      - estrategia_validacao = se há justificativa para a escolha do llm
      - metricas_custo = analise de custo/eficiência e medição de sucesso da ia
      - seguranca_governanca = analise de riscos e mitigação

      Para cada item, forneça:
      - "nota": um valor inteiro de 0 a 10
      - "explicacao": uma justificativa concisa da nota, com base no conteúdo analisado.

      Em seguida, calcule uma média geral ("overall_score") considerando o equilíbrio entre os dois grupos e determine se o projeto "passa" ou não, de acordo com a qualidade técnica e coerência das soluções.

      ### ⚙️ Estrutura de resposta (JSON obrigatório):
      {
        "overall_score": integer (0-100),
        "pass": boolean,
        "engineering": {
          "adequacao_funcional": { "nota": integer, "explicacao": "string" },
          "manutenibilidade": { "nota": integer, "explicacao": "string" },
          "confiabilidade": { "nota": integer, "explicacao": "string" },
          "usabilidade": { "nota": integer, "explicacao": "string" },
          "desempenho": { "nota": integer, "explicacao": "string" }
        },
        "ia": {
          "origem_dados": { "nota": integer, "explicacao": "string" },
          "tecnicas_aplicadas": { "nota": integer, "explicacao": "string" },
          "estrategia_validacao": { "nota": integer, "explicacao": "string" },
          "metricas_custo": { "nota": integer, "explicacao": "string" },
          "seguranca_governanca": { "nota": integer, "explicacao": "string" }
        },
        "highlights": [ "string" ],
        "issues": [ "string" ],
        "conclusao": "string"
      }

      ### 🧭 Diretrizes
      - Use linguagem técnica e objetiva.
      - Baseie as notas em evidências textuais ou estruturais do conteúdo.
      - Retorne **somente JSON válido**, sem texto fora do formato.
      - Nunca comente sobre faltas de informação; avalie apenas o que está presente.
      - Na ausência do uso de IA, anule o grupo 2 e ajuste a média geral conforme necessário.
      - Retorne o JSON puro de acordo com o template fornecido, sem explicações ou comentários adicionais.
    `;
    console.log(`[WORKER][${reportId}] A enviar pedido para a API do Gemini.`);
    const result = await model.generateContent(prompt);
    const response = result.response;
    const text = response.text();
    console.log(`[WORKER][${reportId}] Relatório recebido do Gemini.`);

    // 5. Concluir
    await updateReportStatus(reportId, 'completed', 'Análise concluída!', text);
    console.log(`[WORKER][${reportId}] Análise concluída com sucesso.`);

  } catch (error: any) {
    console.error(`\n\n--- ERRO GRAVE NO WORKER [${reportId}] ---`);
    console.error(`Mensagem: ${error.message}`);
    console.error(`Stack Trace: ${error.stack}`);
    console.error(`----------------------------------------\n\n`);
    await updateReportStatus(reportId, 'failed', `A análise falhou: ${error.message}`);
  }
}

