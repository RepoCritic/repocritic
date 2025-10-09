import { NextRequest, NextResponse } from "next/server";
import AdmZip from "adm-zip";
import fetch from "node-fetch";

export async function POST(request: NextRequest) {
  try {
    const { owner, repo } = await request.json();
    if (!owner || !repo) {
      return NextResponse.json(
        { error: "Owner and repo são obrigatórios" },
        { status: 400 }
      );
    }

    const GITHUB_TOKEN = process.env.GITHUB_PERSONAL_ACCESS_TOKEN;
    const headers: Record<string, string> = {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${GITHUB_TOKEN}`,
    };

    const zipURL = `https://api.github.com/repos/${owner}/${repo}/zipball`;
    const zipResponse = await fetch(zipURL, { headers });
    if (!zipResponse.ok) {
      return NextResponse.json(
        { error: "Erro ao baixar o repositório" },
        { status: 500 }
      );
    }

    const buffer = Buffer.from(await zipResponse.arrayBuffer());
    const zip = new AdmZip(buffer);
    const entries = zip.getEntries();
    const files: Record<string, string> = {};

    for (const entry of entries) {
      if (
        !entry.isDirectory &&
        entry.entryName.match(/\.(js|ts|tsx|py|md|json|html|css)$/)
      ) {
        const content = entry.getData().toString("utf-8");
        const cleanName = entry.entryName.split("/").slice(1).join("/");
        files[cleanName] = content;
      }
    }

    return NextResponse.json({ files });
  } catch (error) {
    console.error("Erro ao processar a requisição:", error);
    return NextResponse.json(
      { error: "Erro interno do servidor" },
      { status: 500 }
    );
  }
}
