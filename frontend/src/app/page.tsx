"use client";

import { useState, useEffect, useRef } from "react";
import ReactMarkdown from 'react-markdown';
import {
  MessageSquareQuote as IconLogo,
  Bot as IconBot,
  LoaderCircle,
  AlertTriangle,
} from "lucide-react";
import type { Report } from "@/lib/report-manager";

// ... (O componente ReportDisplay continua o mesmo)
const ReportDisplay = ({ report }: { report: Report }) => {
    let parsedContent: any = null;
    try {
        if(report.reportContent) parsedContent = JSON.parse(report.reportContent);
    } catch (e) {
        return <pre className="whitespace-pre-wrap text-sm text-red-400">{report.reportContent}</pre>;
    }
    if (!parsedContent) return <p className="text-slate-400">Este relatório ainda não possui conteúdo.</p>;
    return (
        <div className="h-full overflow-auto">
            <h2 className="text-2xl font-bold mb-4">Relatório de Análise: {report.owner}/{report.repo}</h2>
            <pre className="text-sm bg-slate-800 p-4 rounded-lg">
                {JSON.stringify(parsedContent, null, 2)}
            </pre>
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
      const res = await fetch('/api/get-reports');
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
          console.log(`[POLLING] A verificar status para ID: ${currentReportId}`);
          const statusRes = await fetch(`/api/status/${currentReportId}`);
          const statusData = await statusRes.json();
          const report: Report = statusData.report;

          console.log(`[POLLING] Resposta recebida:`, report);

          if (report) {
            setStatusMessage(report.statusMessage);
            console.log(`[POLLING] Status atual: '${report.status}'`);
            
            if (report.status === "completed" || report.status === "failed") {
              console.log(`[POLLING] CONDIÇÃO DE PARADA ATINGIDA! A parar o loop.`);
              stopPolling(); // Para o loop
              setIsLoading(false);
              
              setReviewedRepos(prev => [report, ...prev.filter(r => r.id !== report.id)]);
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
    if (!repoUrl) {
      setError("Por favor, insira a URL de um repositório.");
      return;
    }
    setIsLoading(true);
    setStatusMessage("A iniciar análise...");
    setError("");
    setSelectedReport(null);

    try {
      const startRes = await fetch("/api/start-analyse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ link: repoUrl }),
      });
      const startData = await startRes.json();
      if (!startRes.ok) throw new Error(startData.erro || "Falha ao iniciar a análise");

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
                <LoaderCircle className="text-blue-400 mr-3 animate-spin" size={48} />
                <h3 className="text-xl font-bold mt-4">{statusMessage}</h3>
                <p className="text-slate-400">Don't panic... aguarde, o robô está a trabalhar.</p>
            </div>
        )}
        {!isLoading && error && (
            <div className="flex flex-col items-center justify-center h-full text-center m-auto">
                <AlertTriangle className="text-red-400 mr-3" size={48} />
                <h3 className="text-xl font-bold mt-4 text-red-400">Ocorreu um Erro</h3>
                <p className="text-slate-400 bg-slate-800 p-2 rounded mt-2">{error}</p>
            </div>
        )}
        {!isLoading && !error && selectedReport && (
            <ReportDisplay report={selectedReport} />
        )}
        {!isLoading && !error && !selectedReport && (
            <div>
                <h2 className="text-2xl font-bold mb-4">Bem-vindo ao RepoCritic</h2>
                <p className="text-slate-400">O RepoCritic é uma ferramenta de análise de repositórios GitHub impulsionada por IA. Insira a URL de um repositório para receber uma análise detalhada.</p>
                <div className="mt-6 p-4 bg-slate-800 rounded flex items-center">
                    <IconBot className="text-blue-400 mr-3" size={48} />
                    <div>
                        <h3 className="text-xl font-bold">Como funciona?</h3>
                        <p className="text-slate-400">O nosso agente de IA examina o código do repositório e gera um relatório com uma nota geral. Use essas informações para melhorar a qualidade do seu código!</p>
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
            <p className="text-slate-400">Nenhum repositório analisado ainda.</p>
          )}
          {reviewedRepos.map((report) => {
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
                    selectedReport?.id === report.id ? 'bg-blue-900' : 'bg-slate-800 hover:bg-slate-700'
                }`}
              >
                <span>{report.owner}/{report.repo}</span>
                <span className={`font-bold ${
                    grade > 75 ? "text-green-400" : grade > 40 ? "text-yellow-400" : "text-red-400"
                }`}>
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

