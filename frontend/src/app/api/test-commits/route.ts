import { NextResponse } from "next/server";
import { Octokit } from "octokit";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const owner = searchParams.get("owner");
  const repo = searchParams.get("repo");
  if (!owner || !repo) {
    return NextResponse.json(
      { error: "Falta o parâmetro owner ou repo" },
      { status: 400 }
    );
  }
  try {
    const octokit = new Octokit({
      auth: process.env.GITHUB_PERSONAL_ACCESS_TOKEN,
    });

    const { data } = await octokit.request(
      "GET /repos/{owner}/{repo}/commits",
      {
        owner: owner,
        repo: repo,
      }
    );

    // retorna como JSON
    return NextResponse.json({
      commits: data.map((commit) => ({
        message: commit.commit.message,
        author: commit.commit.author.name,
      })),
    });
  } catch (error) {
    console.error("Erro ao buscar commits:", error);
    return NextResponse.json(
      { error: "Falha ao buscar commits" },
      { status: 500 }
    );
  }
}
