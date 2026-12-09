# Finance.com

App de finanças pessoais em português: lança receitas e despesas, acompanha contas e cartões,
define metas e orçamentos, vê relatórios e conversa com um assistente de IA que analisa os seus
próprios dados.

Projeto de portfólio, feito com **FastAPI + MongoDB** no backend e **React + TypeScript** no front.

## O que tem

- Login com Clerk (e-mail/senha, Google etc.) e dados separados por usuário
- Painel com saldo, receitas e despesas do mês, evolução de 6 meses, gastos por categoria, cartões e metas
- Transações com filtros e busca; o saldo da conta só muda quando a transação está **paga**
- Contas bancárias e cartões de crédito (fatura, limite usado, dias pro vencimento)
- Metas de economia (com aportes) e orçamentos mensais por categoria
- Relatórios mensal e anual
- Notificações: fatura perto do vencimento, orçamento estourando, meta concluída
- Assistente de IA (Claude) que usa os dados reais do usuário como contexto, com limite diário por usuário (`AI_DAILY_LIMIT`, padrão 20)
- Dados de demonstração carregados no primeiro login (dá pra recarregar ou apagar no perfil)
- Painel admin: estatísticas da plataforma e gestão de papéis (admin / member)

## Stack

| Parte | Tecnologias |
| --- | --- |
| Backend | FastAPI, Motor (MongoDB async), Pydantic, PyJWT |
| Auth | Clerk (token de sessão validado no backend via JWKS) |
| IA | Anthropic API (modelo configurável) |
| Front | React 19, TypeScript, Vite, Tailwind v4, shadcn/ui, React Query, Recharts |
| Testes | pytest + banco em memória (mongomock) |

## Como rodar na sua máquina

Você precisa de Python 3.11+, Node 20+ e um MongoDB.

### 1. Banco

Com Docker: `docker compose up -d`. Ou use um cluster gratuito do MongoDB Atlas e copie a string de conexão.

### 2. Chaves

1. **Clerk**: crie um app em <https://dashboard.clerk.com>, ative login por e-mail e copie a *publishable key* e a *secret key*.
2. **IA** (opcional): crie uma chave em <https://console.anthropic.com>. Sem ela o app funciona normalmente e só o chat da IA responde que não está configurado.

### 3. Backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env             # preencha as chaves; ADMIN_EMAIL vira admin no primeiro login
uvicorn server:app --reload --port 8001
```

### 4. Front

```bash
cd frontend
npm install
npm run dev
```

Abra <http://localhost:3000>, crie sua conta e pronto: os dados de demonstração já vêm carregados.

### Abrir no celular (mesma rede Wi-Fi)

O servidor de desenvolvimento já fica exposto na rede. Descubra o IP do computador (por exemplo
`192.168.0.15`) e abra `http://192.168.0.15:3000` no celular. Se o Clerk não aceitar o endereço,
use um túnel (`cloudflared tunnel --url http://localhost:3000` ou ngrok).
No navegador do celular dá pra usar "Adicionar à tela inicial" pra instalar como app.

## Testes

```bash
cd backend
pytest
```

Os testes sobem a API inteira com um banco em memória e login simulado: primeiro login com seed,
painel, relatórios, regras de saldo, validações, assistente de IA (com cliente falso), admin e reset de dados.

```bash
cd frontend
npm run typecheck && npm run build
```

## Colocar no ar (pra usar no celular fora de casa)

Uma combinação gratuita que funciona bem: banco no **MongoDB Atlas**, backend no **Render** ou **Railway**
(`uvicorn server:app --host 0.0.0.0 --port $PORT`), front no **Vercel** ou **Netlify**
(`npm run build`, pasta `dist`). O front chama sempre `/api/...`, então configure um redirecionamento
(rewrite) de `/api/*` pro endereço do backend, ou sirva os dois no mesmo domínio.
Em produção troque as chaves do Clerk pelas de produção (`pk_live_...`), ajuste `CORS_ORIGINS`
e defina `APP_PUBLIC_URL` como a URL HTTPS pública do app para o proxy Clerk.

## Publicar no GitHub

```bash
git init -b main
git add .
git commit -m "Finance.com: primeira versão"
git remote add origin https://github.com/SEU_USUARIO/finance-com.git
git push -u origin main
```

O workflow em `.github/workflows/ci.yml` roda os testes do backend e o typecheck e build do front a cada push.

## Estrutura

```
backend/
  server.py            # app FastAPI e registro dos routers
  clerk_auth.py        # validação do token do Clerk
  lib/                 # db (índices), auth (papéis), demo_seed
  models/finance.py    # modelos Pydantic
  routers/             # finance, reports, ai, admin, profile
  tests/
frontend/src/
  pages/               # Landing, Login, Dashboard, Transacoes, ContasCartoes, ...
  components/          # Layout, TransactionDialog, ui/ (shadcn)
  lib/                 # api, types, format, queryClient
```
