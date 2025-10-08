"use client";
import { useState } from "react";
import { Link as IconLink } from "lucide-react";

export default function Home() {
  const [repoUrl, setRepoUrl] = useState("");

  const handleAnalyze = () => {
    const urlPattern =
      /^https:\/\/github\.com\/([\w-]+)\/([\w.-]+)(?:\.git)?(?:\/.*)?$/;
    const match = repoUrl.match(urlPattern);
    if (match) {
      const user = match[1];
      const repo = match[2];
      window.location.href = `/analysis?user=${user}&repo=${repo}`;
    } else {
      alert("Por favor, insira uma URL de repositório GitHub válida.");
    }
  };

  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-4 bg-slate-900">
      <h1 className="text-4xl font-bold text-slate-100">RepoCritic</h1>
      <p className="mt-4 text-lg text-slate-300">
        Seu assistente de análise de código impulsionado por IA
      </p>
      <div className="mt-6 flex items-center space-x-2 rounded border border-slate-700 bg-slate-800 px-3 py-2 w-full max-w-md">
        <IconLink className="text-slate-300" />
        <input
          type="text"
          placeholder="https://github.com/usuario/repositorio"
          value={repoUrl}
          onChange={(e) => setRepoUrl(e.target.value)}
          className="flex-grow bg-transparent text-slate-200 placeholder-slate-500 focus:outline-none"
        />
      </div>
      <button
        className="mt-4 rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700"
        onClick={handleAnalyze}
      >
        Analisar Repositório
      </button>
    </main>
  );
}
