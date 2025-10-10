# RepoCritic ✨

**RepoCritic** é uma plataforma **SaaS** que automatiza a análise de qualidade de repositórios **GitHub** usando **IA Generativa**.  
Desenvolvido como solução para o **desafio técnico da T2S** no **Hackathon Unisanta 2025**.

---

## 📋 Tabela de Conteúdos
- [Sobre o Projeto](#-sobre-o-projeto)
- [Funcionalidades Principais](#-funcionalidades-principais)
- [Tecnologias Utilizadas](#️-tecnologias-utilizadas)
- [Arquitetura](#-arquitetura)
- [Como Começar](#-como-começar)
- [Como Usar](#-como-usar)
- [Estrutura do Projeto](#-estrutura-do-projeto)

---

## 🎯 Sobre o Projeto

O objetivo do **RepoCritic** é fornecer uma ferramenta poderosa para **jurados de hackathons** e **competições de programação**, agilizando e padronizando o processo de avaliação técnica.  
Ao mesmo tempo, oferece aos **desenvolvedores** um **feedback instantâneo, detalhado e acionável** sobre a qualidade do seu trabalho, com base em critérios de **Engenharia de Software** e aplicação de **Inteligência Artificial**.

---

## ✨ Funcionalidades Principais

- **Análise Assíncrona:** A interface nunca trava. O utilizador submete uma URL e acompanha o progresso da análise em tempo real.  
- **Relatórios Detalhados com IA:** Utiliza o **Google Gemini** para gerar um relatório estruturado em JSON, com notas de 0 a 100 e justificativas para cada critério.  
- **Histórico Persistente:** Todas as análises são salvas localmente num ficheiro `reports.json`, criando um histórico que persiste entre sessões.  
- **Ranking Interativo:** A lista de repositórios analisados funciona como um ranking, permitindo ao utilizador clicar para rever relatórios anteriores.  
- **Leitura de Repositórios em Memória:** Utiliza a **API do GitHub** para descarregar o repositório como um `.zip` e processá-lo em memória, sem necessidade de clonagem — ideal para ambientes *serverless*.

---

## 🛠️ Tecnologias Utilizadas

**Framework Principal:**  
- Next.js (com App Router) / React  

**Linguagem:**  
- TypeScript  

**Estilização:**  
- Tailwind CSS  

**Inteligência Artificial:**  
- Google Gemini (1.5 Flash Latest)  

**Bibliotecas Principais e Ferramentas:**  
- `@google/generative-ai`: Cliente oficial para a API do Gemini  
- `adm-zip`: Para processar ficheiros `.zip` em memória  
- `uuid`: Geração de IDs únicos para cada relatório  
- `lucide-react`: Ícones modernos e leves  
- `react-markdown`: Renderização do conteúdo dos relatórios  
- `geist`: Tipografia da interface

---

## 🏗️ Arquitetura

A aplicação foi construída sobre uma **arquitetura assíncrona baseada em polling**:

1. **Início (`/api/start-analyse`):**  
   O frontend envia a URL para esta rota. O backend cria imediatamente um registo com status `pending`, inicia o processo de análise em segundo plano (sem `await`) e devolve um `reportId` ao frontend.

2. **Verificação (`/api/status/[reportId]`):**  
   O frontend usa o `reportId` para chamar esta rota a cada 3 segundos.  
   A rota lê o ficheiro `reports.json` e devolve o status atual da análise.

3. **Trabalhador (`analysis-worker.ts`):**  
   Função que corre em segundo plano, responsável por:
   - descarregar o repositório,
   - ler os ficheiros,
   - chamar a API do Gemini,
   - atualizar o status do relatório em `reports.json` a cada passo.

4. **Conclusão:**  
   Quando o frontend recebe `status: completed` ou `failed`, ele para o polling e exibe o resultado final.

---

## 🚀 Como Começar

Siga os passos abaixo para executar o projeto localmente.

### 🧩 Pré-requisitos
- Node.js (versão 18 ou superior)  
- npm ou yarn  

### ⚙️ Instalação
Clone o repositório:

```bash
git clone https://github.com/RepoCritic/repocritic.git
```

Navegue para a pasta do projeto e instale todas as dependências:

cd repocritic
npm install

🔐 Configuração do Ambiente

Crie um ficheiro chamado .env.local na raiz do projeto e adicione as suas chaves secretas:

# Sua chave da API do Google Gemini
GEMINI_API_KEY="AIz..."

# Seu Token de Acesso Pessoal do GitHub (com permissão `public_repo`)
GITHUB_PERSONAL_ACCESS_TOKEN="github_pat_..."

💻 Como Usar

Inicie o servidor de desenvolvimento:

npm run dev


Abra http://localhost:3000
 no navegador.
Cole a URL de um repositório público do GitHub e clique em "Analisar".

📁 Estrutura do Projeto
/src
├── app/
│   ├── api/
│   │   ├── get-reports/     # Rota para obter o histórico de relatórios
│   │   │   └── route.ts
│   │   ├── start-analyse/   # Rota para iniciar uma nova análise
│   │   │   └── route.ts
│   │   └── status/
│   │       └── [reportId]/  # Rota dinâmica para verificar o status
│   │           └── route.ts
│   ├── globals.css
│   ├── layout.tsx           # Layout principal da aplicação
│   └── page.tsx             # Página principal (interface do utilizador)
└── lib/
    ├── analysis-worker.ts   # Lógica pesada da análise (corre em segundo plano)
    └── report-manager.ts    # Funções para ler e escrever no reports.json