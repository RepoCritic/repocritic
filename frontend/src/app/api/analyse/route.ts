// Importando as ferramentas necessárias do Next.js e do Node.js
import { NextRequest, NextResponse } from "next/server";
import fs from "fs/promises"; // Para interagir com o sistema de arquivos (ler/deletar)
import path from "path"; // Para manipular caminhos de arquivos e pastas
import simpleGit from "simple-git"; // Para clonar o repositório do GitHub
import os from "os";

// Importando a biblioteca do Google Gemini
import { GoogleGenerativeAI } from "@google/generative-ai";

// Importando nossas funções de serialização e a interface do novo arquivo
import { readReports, writeReports, type Report } from "@/lib/report-manager";

// --- Configuração da API do Gemini ---
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || "";
if (!GEMINI_API_KEY) {
  throw new Error(
    "A chave da API do Gemini não foi encontrada. Verifique o arquivo .env.local"
  );
}
const genAI = new GoogleGenerativeAI(GEMINI_API_KEY);

// --- Função Auxiliar para Ler Arquivos ---
async function lerArquivosRepositorio(
  diretorioBase: string
): Promise<[string, string]> {
  let conteudoAgregado = "";
  let packageJsonContent = "";
  const extensoesPermitidas = [
    ".py",
    ".js",
    ".ts",
    ".tsx",
    ".java",
    ".cs",
    ".go",
    ".md",
    "Dockerfile",
    "pom.xml",
  ];

  async function caminhar(diretorioAtual: string) {
    const arquivos = await fs.readdir(diretorioAtual, { withFileTypes: true });
    const packageJsonPath = path.join(diretorioBase, "package.json");
    try {
      packageJsonContent = await fs.readFile(packageJsonPath, "utf-8");
    } catch (e) {}

    for (const arquivo of arquivos) {
      const caminhoCompleto = path.join(diretorioAtual, arquivo.name);

      if (
        arquivo.isDirectory() &&
        arquivo.name !== ".git" &&
        arquivo.name !== "node_modules"
      ) {
        await caminhar(caminhoCompleto);
      } else if (
        extensoesPermitidas.some((ext) => arquivo.name.endsWith(ext))
      ) {
        try {
          const caminhoRelativo = path.relative(diretorioBase, caminhoCompleto);
          conteudoAgregado += `\n\n--- Arquivo: ${caminhoRelativo} ---\n\n`;
          conteudoAgregado += await fs.readFile(caminhoCompleto, "utf-8");
        } catch (e) {
          console.error(`Erro ao ler o arquivo ${caminhoCompleto}:`, e);
        }
      }
    }
  }

  await caminhar(diretorioBase);
  return [conteudoAgregado, packageJsonContent];
}

// --- Rota da API ---
export async function POST(request: NextRequest) {
  const repoPath = path.join(os.tmpdir(), "repo_temp");

  try {
    const body = await request.json();
    const { link } = body;

    if (!link) {
      return NextResponse.json(
        { erro: "O link do repositório é obrigatório" },
        { status: 400 }
      );
    }

    // Extrai 'owner' e 'repo' do link para usar no relatório
    const urlParts = new URL(link).pathname.split("/").filter((p) => p);
    if (urlParts.length < 2) {
      return NextResponse.json(
        { erro: "URL do repositório inválida" },
        { status: 400 }
      );
    }
    const [owner, repo] = urlParts;

    await fs.rm(repoPath, { recursive: true, force: true });
    console.log(`Clonando repositório de: ${link}`);

    const git = simpleGit();
    await git.clone(link, repoPath, { "--depth": "1" });

    console.log("Lendo arquivos do repositório...");
    const { 0: conteudoCodigo, 1: packageJsonContent } =
      await lerArquivosRepositorio(repoPath);

    const model = genAI.getGenerativeModel({ model: "gemini-2.5-pro" });
    const prompt = `
      ${conteudoCodigo.substring(0, 8000)}
      ${
        packageJsonContent
          ? `\n\n--- package.json ---\n\n${packageJsonContent}`
          : ""
      }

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

    console.log("Gerando relatório com o Gemini...");
    const result = await model.generateContent(prompt);
    const response = result.response;
    const reportText = response.text();
    let analysisResult;
    try {
      const cleanedText = reportText
        .replace(/^```json\s*/, "")
        .replace(/\s*```$/, "");
      analysisResult = JSON.parse(cleanedText);
    } catch (e) {
      console.error(
        "Erro ao fazer parse do JSON da IA:",
        e,
        "Texto recebido:",
        reportText
      );
      throw new Error("A resposta da IA não estava em JSON válido.");
    }

    // --- LÓGICA PARA SALVAR O RELATÓRIO USANDO OS MÉTODOS IMPORTADOS ---
    console.log("Salvando relatório no arquivo reports.json...");
    const allReports = await readReports();
    const newReport: Report = {
      id: `${owner}-${repo}`,
      owner,
      repo,
      analyzedAt: new Date().toISOString(),
      reportContent: reportText,
    };
    allReports.push(newReport);
    await writeReports(allReports);
    console.log("Relatório salvo com sucesso!");
    // --- FIM DA LÓGICA DE SALVAMENTO ---

    await fs.rm(repoPath, { recursive: true, force: true });

    return NextResponse.json({ relatorio: reportText });
  } catch (error: any) {
    console.error("Ocorreu um erro:", error);
    // Garante a limpeza da pasta temporária em caso de erro
    await fs.rm(repoPath, { recursive: true, force: true });
    return NextResponse.json(
      {
        erro: `Não foi possível analisar o repositório. Detalhes: ${error.message}`,
      },
      { status: 500 }
    );
  }
}
