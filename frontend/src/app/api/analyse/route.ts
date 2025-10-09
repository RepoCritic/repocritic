import { NextResponse, NextRequest } from "next/server";
import { Octokit } from "octokit";

const octokit = new Octokit({
  auth: process.env.GITHUB_PERSONAL_ACCESS_TOKEN,
});

// Função que cria JSON com a arvore de diretórios e arquivos
export async function GET(
  request: NextRequest,
  { params }: { params: { user: string; repo: string } }
) {
  const { user, repo } = params;
  try {
    // Pega a referência do branch principal (geralmente "main" ou "master")
    const refData = await octokit
      .request("GET /repos/{owner}/{repo}/git/refs/heads/main", {
        owner: user,
        repo: repo,
      })
      .catch(async () => {
        return await octokit.request(
          "GET /repos/{owner}/{repo}/git/refs/heads/master",
          {
            owner: user,
            repo: repo,
          }
        );
      });
    const commitSha = refData.data.object.sha;

    // Pega o commit para obter a árvore
    const commitData = await octokit.request(
      "GET /repos/{owner}/{repo}/git/commits/{commit_sha}",
      {
        owner: user,
        repo: repo,
        commit_sha: commitSha,
      }
    );
    const treeSha = commitData.data.tree.sha;
    // Pega a árvore recursivamente
    const treeData = await octokit.request(
      "GET /repos/{owner}/{repo}/git/trees/{tree_sha}?recursive=1",
      {
        owner: user,
        repo: repo,
        tree_sha: treeSha,
      }
    );
    // Constrói a estrutura de diretórios
    const buildTree = (items: any[], path = "") => {
      const tree: any = {};
      items.forEach((item) => {
        const itemPath = path ? `${path}/${item.path}` : item.path;
        if (item.type === "tree") {
          tree[item.path] = buildTree(
            items.filter((i) => i.path.startsWith(itemPath + "/")),
            itemPath
          );
        } else if (item.type === "blob") {
          tree[item.path] = "file";
        }
      });
      return tree;
    };
    const directoryTree = buildTree(treeData.data.tree);
    return NextResponse.json({ tree: directoryTree });
  } catch (error) {
    console.error("Erro ao buscar árvore de diretórios:", error);
    return NextResponse.json(
      { error: "Falha ao buscar árvore de diretórios" },
      { status: 500 }
    );
  }
}
