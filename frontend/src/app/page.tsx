"use client";
import { useState, useEffect, EffectCallback } from "react";
import {
  Link as IconLink,
  MessageSquareQuote as IconLogo,
  Bot as IconBot,
} from "lucide-react";
import { readReports, type Report } from "@/lib/report-manager";

export default function Home() {
  const [repoUrl, setRepoUrl] = useState("");
  type ReviewedRepo = { owner: string; repo: string; grade: number };
  const [reviewedRepos, setReviewedRepos] = useState<ReviewedRepo[]>([]);
  const [result, setResult] = useState<any>(null);

  useEffect(() => {
    async function fetchReports() {
      const reports = await readReports();
      const repos = reports.map((r) => ({
        id: r.id,
        owner: r.owner,
        repo: r.repo,
        grade: Math.floor(Math.random() * 101), // Nota aleatória entre 0 e 100
      }));
      setReviewedRepos(repos);
    }
    fetchReports();
  }, [] as unknown as EffectCallback);

  const handleAnalyze = async () => {
    const urlPattern =
      /^https:\/\/github\.com\/([\w-]+)\/([\w.-]+)(?:\.git)?(?:\/.*)?$/;
    const match = repoUrl.match(urlPattern);
    if (match) {
      const owner = match[1];
      let repo = match[2];

      if (repo.endsWith(".git")) {
        repo = repo.slice(0, -4);
      }

      const normalizedOwner = owner.toLowerCase();
      const normalizedRepo = repo.toLowerCase();
      const id = `${normalizedOwner}-${normalizedRepo}`;

      const exists = reviewedRepos.some(
        (r) =>
          r.owner.toLowerCase() === normalizedOwner &&
          r.repo.toLowerCase() === normalizedRepo
      );

      if (exists) {
        alert("Esse repositório já foi analisado.");
        return;
      }

      const grade = Math.floor(Math.random() * 101);
      console.log(repoUrl);
      const res = await fetch("/api/analyse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ link: repoUrl }),
      });
      const data = await res.json();
      setResult(data);
      console.log(data);
      setReviewedRepos((prev) => [...prev, { id, owner, repo, grade }]);
      setRepoUrl("");
    } else {
      alert("URL inválida. Certifique-se de que é um repositório GitHub.");
    }
  };

  return (
    <div className="grid md:[grid-template-areas:'new_content'_'rank_content'] md:grid-cols-[auto_1fr] md:grid-rows-[auto_1fr] min-h-screen gap-3 p-4 bg-slate-950 text-slate-50">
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
          name="inputRepo"
          id="inputRepo"
          placeholder="https://github.com/usuario/repositorio"
          value={repoUrl}
          onChange={(e) => setRepoUrl(e.target.value)}
          className="w-full bg-transparent text-slate-200 placeholder-slate-500 focus:outline-none border border-slate-700 rounded px-2 py-1 mt-1 mb-4"
        />
        <button
          className="rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700"
          onClick={handleAnalyze}
        >
          Analisar
        </button>
      </div>
      <div className="bg-slate-900 rounded-lg md:[grid-area:content] p-4">
        <h2 className="text-2xl font-bold mb-4">Bem-vindo ao RepoCritic</h2>
        <p className="text-slate-400">
          O RepoCritic é uma ferramenta de análise de repositórios GitHub
          impulsionada por IA. Insira a URL de um repositório para receber uma
          análise detalhada do código, incluindo qualidade, segurança e melhores
          práticas.
        </p>
        <div className="mt-6 p-4 bg-slate-800 rounded flex items-center">
          <IconBot className="text-blue-400 mr-3" size={48} />
          <div>
            <h3 className="text-xl font-bold">Como funciona?</h3>
            <p className="text-slate-400">
              Nosso agente de IA examina o código do repositório, avalia
              diversos aspectos e gera um relatório com uma nota geral. Use
              essas informações para melhorar a qualidade do seu código!
            </p>
          </div>
          {result && (
            <div className="mt-4 p-4 bg-slate-700 rounded w-full">
              <h3 className="text-lg font-bold mb-2">Resultado da Análise:</h3>
              <pre className="max-h-64 overflow-auto text-sm">
                {JSON.stringify(result, null, 2)}
              </pre>
            </div>
          )}
        </div>
      </div>
      <div className="flex flex-col md:row-span-2 md:min-w-sm bg-slate-900 p-4 rounded-lg mt-4 md:mt-0 md:[grid-area:rank]">
        <h2 className="text-xl font-bold mb-2">Ranking de Repositórios</h2>
        {reviewedRepos.length === 0 && (
          <p className="text-slate-400">Nenhum repositório analisado ainda.</p>
        )}
        {reviewedRepos.map(({ id, owner, repo, grade }) => (
          <div
            key={id}
            className="flex justify-between items-center bg-slate-800 p-3 rounded hover:bg-slate-700"
          >
            <span>
              {owner}/{repo}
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
        ))}
      </div>
    </div>
  );
}
