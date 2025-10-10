"use client";

import { useState, useEffect, useRef } from "react";
import ReactMarkdown from "react-markdown";
import {
  MessageSquareQuote as IconLogo,
  Bot as IconBot,
  LoaderCircle,
  AlertTriangle,
  Copy as IconCopy,
} from "lucide-react";
import type { Report } from "@/lib/report-manager";

function jsonToMarkdown(data: any): string {
  if (!data) return "";

  const markdown = [];

  // Seção de Resumo Geral
  markdown.push(`# Relatório de Análise`);
  markdown.push(`## Pontuação Geral: ${data.overall_score}`);
  markdown.push(`**Status:** ${data.pass ? "✅ Aprovado" : "❌ Reprovado"}`);

  // Conclusão
  markdown.push(`### 📄 Conclusão`);
  markdown.push(data.conclusao);
  markdown.push(`\n`);

  // Destaques (Highlights)
  if (data.highlights && data.highlights.length > 0) {
    markdown.push(`### ✨ Destaques`);
    data.highlights.forEach((highlight: string) => {
      markdown.push(`- ${highlight}`);
    });
    markdown.push(`\n`);
  }

  // Pontos de Melhoria (Issues)
  if (data.issues && data.issues.length > 0) {
    markdown.push(`### ⚠️ Pontos de Melhoria`);
    data.issues.forEach((issue: string) => {
      markdown.push(`- ${issue}`);
    });
    markdown.push(`\n`);
  }

  // Função auxiliar para processar seções detalhadas (Engenharia e IA)
  const processSection = (title: string, sectionData: any) => {
    markdown.push(`## ${title}`);
    for (const key in sectionData) {
      const item = sectionData[key];
      // Transforma "adequacao_funcional" em "Adequação Funcional"
      const formattedKey = key
        .replace(/_/g, " ")
        .replace(/\b\w/g, (l) => l.toUpperCase());

      markdown.push(`### ${formattedKey}`);
      markdown.push(`**Nota:** ${item.nota}/10`);
      markdown.push(`**Explicação:** ${item.explicacao}`);
      markdown.push(`\n`);
    }
  };

  // Processa as seções de Engenharia e IA
  if (data.engineering) {
    processSection("Análise de Engenharia de Software", data.engineering);
  }
  if (data.ia) {
    processSection("Análise de Inteligência Artificial", data.ia);
  }

  return markdown.join("\n");
}

const ReportDisplay = ({ report }: { report: Report }) => {
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied">("idle");

  let parsedContent: any = null;
  try {
    if (report.reportContent) parsedContent = JSON.parse(report.reportContent);
  } catch (e) {
    return (
      <pre className="whitespace-pre-wrap text-sm text-red-400">
        {report.reportContent}
      </pre>
    );
  }

  if (!parsedContent) {
    return (
      <p className="text-slate-400">
        Este relatório ainda não possui conteúdo.
      </p>
    );
  }

  // Gera o markdown que você já usa (opcional) para copiar
  const markdownContent = jsonToMarkdown(parsedContent);

  const handleCopyMarkdown = () => {
    navigator.clipboard
      .writeText(markdownContent)
      .then(() => {
        setCopyStatus("copied");
        setTimeout(() => setCopyStatus("idle"), 2000);
      })
      .catch((err) => {
        console.error("Falha ao copiar Markdown: ", err);
      });
  };

  const getGradeColor = (grade: number | null | undefined) => {
    if (grade == null || isNaN(grade)) return "text-slate-400";
    const normalized = grade / (grade > 10 ? 100 : 10); // adapta 0–10 ou 0–100
    if (normalized > 0.75) return "text-green-400";
    if (normalized > 0.4) return "text-yellow-400";
    return "text-red-400";
  };

  // Helper para formatar chaves (adequacao_funcional -> Adequação Funcional)
  const formatKey = (key: string) =>
    key.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase());

  return (
    <div className="h-full overflow-auto">
      <h2 className="text-2xl font-bold mb-4">
        Relatório de Análise: {report.owner}/{report.repo}
      </h2>

      <div className="relative mb-4">
        <button
          onClick={handleCopyMarkdown}
          className="absolute top-2 right-2 flex items-center gap-2 bg-slate-700 hover:bg-slate-600 text-slate-200 text-xs font-semibold px-3 py-1.5 rounded-md transition-colors z-10"
        >
          <IconCopy size={14} />
          {copyStatus === "idle" ? "Copiar Markdown" : "Copiado!"}
        </button>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-slate-800 p-4 rounded-lg shadow-sm">
            <h3 className="text-xl font-semibold mb-2">Relatório de Análise</h3>

            <p className="text-sm text-slate-300 mb-1">
              <strong>Pontuação Geral:</strong>{" "}
              <span
                className={`font-bold ${getGradeColor(
                  parsedContent.overall_score
                )}`}
              >
                {parsedContent.overall_score ?? "—"}
              </span>
            </p>

            <p className="text-sm text-slate-300 mb-3">
              <strong>Status:</strong>{" "}
              <span className="font-medium">
                {parsedContent.pass ? "✅ Aprovado" : "❌ Reprovado"}
              </span>
            </p>

            <h4 className="text-md font-semibold mt-2 mb-1">📄 Conclusão</h4>
            <p className="text-slate-300 leading-6 break-words">
              {parsedContent.conclusao ?? "—"}
            </p>
          </div>

          <div className="bg-slate-800 p-4 rounded-lg shadow-sm">
            {Array.isArray(parsedContent.highlights) &&
            parsedContent.highlights.length > 0 ? (
              <>
                <h3 className="text-lg font-semibold mb-2">✨ Destaques</h3>
                <ul className="list-disc pl-5 text-slate-300">
                  {parsedContent.highlights.map((h: string, i: number) => (
                    <li key={i} className="mb-1 leading-6">
                      {h}
                    </li>
                  ))}
                </ul>
              </>
            ) : Array.isArray(parsedContent.issues) &&
              parsedContent.issues.length > 0 ? (
              <>
                <h3 className="text-lg font-semibold mb-2">
                  ⚠️ Pontos de Melhoria
                </h3>
                <ul className="list-disc pl-5 text-slate-300">
                  {parsedContent.issues.map((it: string, i: number) => (
                    <li key={i} className="mb-1 leading-6">
                      {it}
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="text-slate-400">
                Sem destaques ou pontos de melhoria listados.
              </p>
            )}
          </div>

          <div className="bg-slate-800 p-4 rounded-lg shadow-sm">
            <h3 className="text-lg font-semibold mb-3">
              Análise de Engenharia de Software
            </h3>
            {parsedContent.engineering &&
            Object.keys(parsedContent.engineering).length > 0 ? (
              <div className="flex flex-col gap-3">
                {Object.entries(parsedContent.engineering).map(
                  ([key, item]: any) => (
                    <div key={key} className="bg-slate-900 p-3 rounded">
                      <div className="flex items-baseline justify-between">
                        <h4 className="font-semibold text-slate-100">
                          {formatKey(key)}
                        </h4>
                        <span className="text-sm text-slate-300">
                          Nota:{" "}
                          <strong className={getGradeColor(item?.nota)}>
                            {item?.nota ?? "—"}/10
                          </strong>
                        </span>
                      </div>
                      <p className="text-slate-300 mt-2 leading-6">
                        {item?.explicacao ?? "Sem explicação."}
                      </p>
                    </div>
                  )
                )}
              </div>
            ) : (
              <p className="text-slate-400">
                Nenhuma análise de engenharia disponível.
              </p>
            )}
          </div>

          <div className="bg-slate-800 p-4 rounded-lg shadow-sm">
            <h3 className="text-lg font-semibold mb-3">
              Análise de Inteligência Artificial
            </h3>
            {parsedContent.ia && Object.keys(parsedContent.ia).length > 0 ? (
              <div className="flex flex-col gap-3">
                {Object.entries(parsedContent.ia).map(([key, item]: any) => (
                  <div key={key} className="bg-slate-900 p-3 rounded">
                    <div className="flex items-baseline justify-between">
                      <h4 className="font-semibold text-slate-100">
                        {formatKey(key)}
                      </h4>
                      <span className="text-sm text-slate-300">
                        Nota:{" "}
                        <strong className={getGradeColor(item?.nota)}>
                          {item?.nota ?? "—"}/10
                        </strong>
                      </span>
                    </div>
                    <p className="text-slate-300 mt-2 leading-6">
                      {item?.explicacao ?? "Sem explicação."}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-slate-400">
                Nenhuma análise de IA disponível.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default function Home() {
  const [repoUrl, setRepoUrl] = useState("");
  const [reviewedRepos, setReviewedRepos] = useState<Report[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [error, setError] = useState("");
  const [selectedReport, setSelectedReport] = useState<Report | null>(null);

  // Estado para guardar o ID da análise em andamento
  const [currentReportId, setCurrentReportId] = useState<string | null>(null);

  // Usamos uma ref para guardar o ID do intervalo, evitando problemas com o estado do React
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  const fetchInitialReports = async () => {
    try {
      const res = await fetch("/api/get-reports");
      if (!res.ok) throw new Error("Não foi possível carregar o histórico.");
      const data = await res.json();
      setReviewedRepos(data.reports || []);
    } catch (e: any) {
      console.error(e.message);
    }
  };

  useEffect(() => {
    fetchInitialReports();
  }, []);

  // Hook de Polling, agora mais robusto
  useEffect(() => {
    // Função para parar o polling
    const stopPolling = () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };

    if (currentReportId) {
      intervalRef.current = setInterval(async () => {
        try {
          console.log(
            `[POLLING] A verificar status para ID: ${currentReportId}`
          );
          const statusRes = await fetch(`/api/status/${currentReportId}`);
          const statusData = await statusRes.json();
          const report: Report = statusData.report;

          console.log(`[POLLING] Resposta recebida:`, report);

          if (report) {
            setStatusMessage(report.statusMessage);
            console.log(`[POLLING] Status atual: '${report.status}'`);

            if (report.status === "completed" || report.status === "failed") {
              console.log(
                `[POLLING] CONDIÇÃO DE PARADA ATINGIDA! A parar o loop.`
              );
              stopPolling(); // Para o loop
              setIsLoading(false);

              setReviewedRepos((prev) => [
                report,
                ...prev.filter((r) => r.id !== report.id),
              ]);
              setSelectedReport(report);
              setCurrentReportId(null); // Limpa o ID da análise atual

              if (report.status === "failed") {
                setError(`A análise falhou: ${report.statusMessage}`);
              }
            }
          }
        } catch (e: any) {
          console.error("[POLLING] Erro ao verificar status:", e);
          setError(`Erro de comunicação: ${e.message}`);
          stopPolling();
          setIsLoading(false);
          setCurrentReportId(null);
        }
      }, 3000);
    }

    // Função de limpeza: executada quando o componente desmonta ou o ID muda
    return () => stopPolling();
  }, [currentReportId]);

  const handleSelectReport = (report: Report) => {
    setIsLoading(false);
    setStatusMessage("");
    setError("");
    setSelectedReport(report);
  };

  const handleAnalyze = async () => {
    setError("");
    if (!repoUrl) {
      setError("Por favor, insira a URL de um repositório.");
      return;
    }

    const urlPattern =
      /^https:\/\/github\.com\/([\w-]+)\/([\w.-]+)(?:\.git)?(?:\/.*)?$/;
    const match = repoUrl.match(urlPattern);

    if (!match) {
      setError("URL inválida. Por favor, insira uma URL válida do GitHub.");
      return;
    }

    const owner = match[1];
    const repo = match[2].replace(/\.git$/, ""); // Remove .git do nome do repositório

    const cleanRepoUrl = `https://github.com/${owner}/${repo}`;

    const normalizedOwner = owner.toLowerCase();
    const normalizedRepo = repo.toLowerCase();
    const exists = reviewedRepos.some((r) => {
      const existingRepo = r.repo.toLowerCase().endsWith(".git")
        ? r.repo.toLowerCase().slice(0, -4)
        : r.repo.toLowerCase();
      return (
        r.owner.toLowerCase() === normalizedOwner &&
        existingRepo === normalizedRepo
      );
    });

    if (exists) {
      setError("Esse repositório já foi analisado.");
      return;
    }

    setIsLoading(true);
    setStatusMessage("A iniciar análise...");
    setSelectedReport(null);
    setError("");

    try {
      const startRes = await fetch("/api/start-analyse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ link: cleanRepoUrl }),
      });
      const startData = await startRes.json();
      if (!startRes.ok)
        throw new Error(startData.erro || "Falha ao iniciar a análise");

      // Ativa o useEffect de polling
      setCurrentReportId(startData.reportId);
    } catch (e: any) {
      setError(`Erro: ${e.message}`);
      setIsLoading(false);
    }
    setRepoUrl("");
  };

  // ... O resto do seu JSX (return) continua exatamente o mesmo
  return (
    <div className="grid md:[grid-template-areas:'new_content'_'rank_content'] md:grid-cols-[auto_1fr] md:grid-rows-[auto_1fr] min-h-screen gap-3 p-4 bg-slate-950 text-slate-50">
      {/* PAINEL DE INPUT */}
      <div className="text-center md:text-left grid bg-slate-900 p-4 rounded-lg md:[grid-area:new]">
        <div className="flex items-center justify-center md:justify-start mb-4">
          <IconLogo className="text-blue-500 mr-2" size={32} />
          <h1 className="text-3xl font-bold">RepoCritic</h1>
        </div>
        <label htmlFor="inputRepo" className="mb-2 font-medium text-slate-200">
          Adicione a URL do repositório
        </label>
        <input
          type="text"
          id="inputRepo"
          placeholder="https://github.com/usuario/repositorio"
          value={repoUrl}
          onChange={(e) => setRepoUrl(e.target.value)}
          className="w-full bg-transparent text-slate-200 placeholder-slate-500 focus:outline-none border border-slate-700 rounded px-2 py-1 mt-1 mb-4"
          disabled={isLoading}
        />
        <button
          className="rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700 disabled:bg-slate-500"
          onClick={handleAnalyze}
          disabled={isLoading}
        >
          {isLoading ? "Analisando..." : "Analisar"}
        </button>
      </div>

      {/* PAINEL DE CONTEÚDO */}
      <div className="bg-slate-900 rounded-lg md:[grid-area:content] p-4 flex flex-col">
        {isLoading && (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <LoaderCircle
              className="text-blue-400 mr-3 animate-spin"
              size={48}
            />
            <h3 className="text-xl font-bold mt-4">{statusMessage}</h3>
            <p className="text-slate-400">
              Don't panic... aguarde, o robô está a trabalhar.
            </p>
          </div>
        )}
        {!isLoading && error && (
          <div className="flex flex-col items-center justify-center h-full text-center m-auto">
            <AlertTriangle className="text-red-400 mr-3" size={48} />
            <h3 className="text-xl font-bold mt-4 text-red-400">
              Ocorreu um Erro
            </h3>
            <p className="text-slate-400 bg-slate-800 p-2 rounded mt-2">
              {error}
            </p>
          </div>
        )}
        {!isLoading && !error && selectedReport && (
          <ReportDisplay report={selectedReport} />
        )}
        {!isLoading && !error && !selectedReport && (
          <div>
            <h2 className="text-2xl font-bold mb-4">Bem-vindo ao RepoCritic</h2>
            <p className="text-slate-400">
              O RepoCritic é uma ferramenta de análise de repositórios GitHub
              impulsionada por IA. Insira a URL de um repositório para receber
              uma análise detalhada.
            </p>
            <div className="mt-6 p-4 bg-slate-800 rounded flex items-center">
              <IconBot className="text-blue-400 mr-3" size={48} />
              <div>
                <h3 className="text-xl font-bold">Como funciona?</h3>
                <p className="text-slate-400">
                  O nosso agente de IA examina o código do repositório e gera um
                  relatório com uma nota geral. Use essas informações para
                  melhorar a qualidade do seu código!
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* PAINEL DE RANKING */}
      <div className="flex flex-col md:row-span-2 md:min-w-sm bg-slate-900 p-4 rounded-lg mt-4 md:mt-0 md:[grid-area:rank]">
        <h2 className="text-xl font-bold mb-2">Ranking de Repositórios</h2>
        <div className="flex flex-col gap-2 overflow-y-auto">
          {reviewedRepos.length === 0 && (
            <p className="text-slate-400">
              Nenhum repositório analisado ainda.
            </p>
          )}
          {[...reviewedRepos]
            .sort((a, b) => {
              // Extrai as notas dos relatórios
              const getScore = (r: Report) => {
                try {
                  const content = JSON.parse(r.reportContent || "{}");
                  return content.overall_score || 0;
                } catch {
                  return 0;
                }
              };
              // Ordena do maior para o menor
              return getScore(b) - getScore(a);
            })
            .map((report) => {
              let grade = 0;
              if (report.reportContent) {
                try {
                  const content = JSON.parse(report.reportContent);
                  grade = content.overall_score || 0;
                } catch {}
              }
              return (
                <div
                  key={report.id}
                  onClick={() => handleSelectReport(report)}
                  className={`flex justify-between items-center p-3 rounded transition-colors cursor-pointer ${
                    selectedReport?.id === report.id
                      ? "bg-blue-900"
                      : "bg-slate-800 hover:bg-slate-700"
                  }`}
                >
                  <span>
                    {report.owner}/{report.repo}
                  </span>
                  <span
                    className={`font-bold ${
                      grade > 75
                        ? "text-green-400"
                        : grade > 40
                        ? "text-yellow-400"
                        : "text-red-400"
                    }`}
                  >
                    {grade}
                  </span>
                </div>
              );
            })}
        </div>
      </div>
    </div>
  );
}
