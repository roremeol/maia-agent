# MAIA Agent

Produto independente de atendimento e vendas assistidas para lojas. O plano de construção está no [ROADMAP.md](ROADMAP.md); decisões e contratos iniciais estão nos documentos `HANDOFF*.md`.

Este repositório começou como um derivado de [`base_web_app`](https://github.com/roremeol/base_web_app). O código abaixo ainda é a base técnica e não representa capacidades do MAIA já implementadas. Siga os gates do roadmap antes de expor dados reais ou atendimento público.

## Base Web App (documentação original)

Boilerplate para iniciar aplicações web e APIs com Next.js (App Router), React, Chakra UI e PostgreSQL. Inclui cadastro de usuários, sessões, migrações, consultas parametrizadas, observabilidade e testes com Jest. É um ponto de partida: regras de negócio, permissões e integrações precisam ser adaptadas para cada produto.

## Começar um projeto a partir deste repositório

1. Faça o fork e ajuste nome, descrição, licença e metadados em `package.json`. Substitua textos, imagens, emails transacionais e referências ao Griô. Há conteúdo de exemplo em `models/transactional/` e uma regra específica de Cloudflare em `middleware.public.js`; adapte essa regra à hospedagem escolhida.
2. Instale Node.js na versão de [.nvmrc](.nvmrc), Docker com Compose e as dependências:

   ```sh
   nvm use
   npm ci
   ```

3. Em um fork recém-criado, copie [.env.example](.env.example) para `.env.development` e preencha as configurações locais. Preserve um `.env.development` já existente; o arquivo é ignorado pelo Git.

   ```sh
   cp .env.example .env.development
   ```

4. Configure `DATABASE_URL`, `APP_DOMAIN`, `NEXT_PUBLIC_WEBSERVER_HOST`, `NEXT_PUBLIC_WEBSERVER_PORT` e as credenciais dos serviços Docker que pretende iniciar. Para desenvolvimento local, use `APP_DOMAIN=localhost`, host `localhost` e porta `3000`. O Compose lê `.env.development`.
5. Inicie a aplicação com `npm run dev`. O comando sobe os serviços Docker, aguarda o PostgreSQL, aplica as migrações e inicia o Next.js. Confira `http://localhost:3000/api/v1/status` e a [explicação da rota de status](docs/status.md).
6. Rode `npm run lint:eslint:check`, `npm run lint:prettier:check` e, com um **banco local descartável**, `npm run test`. Os testes de integração executam `DROP SCHEMA public CASCADE` no banco apontado por `DATABASE_URL` e recriam o schema. Nunca aponte `.env.development` para um banco com dados que deseja manter.

Antes de começar o produto, considere duas tarefas opcionais:

- `npm run geolocationdb:update` baixa a base GeoLite2 para `infra/data/GeoLite2-City.mmdb`. Requer Docker e credenciais válidas `GEOIPUPDATE_*` da MaxMind. Sem ela, pode-se usar `IPINFO_TOKEN` como alternativa quando configurado; a ausência da base não impede a API de funcionar.
- `npm run update:dependencies` abre uma atualização **interativa** de versões via `npx npm-check-updates`. Revise as mudanças, execute `npm install`, rode lint, testes e build, e confira `npm audit` antes de aceitar as atualizações. Pode exigir ajustes de código; não é pré-requisito para a primeira execução.

## Configuração de ambiente

Use [.env.example](.env.example) como inventário inicial. `DATABASE_URL` é a fonte de conexão da aplicação e das migrações; no desenvolvimento, pode ser composta a partir de `POSTGRES_*`. Os arquivos `.env.development`, `.env.homologation` e `.env.production` não devem entrar no controle de versão.

| Grupo | Variáveis | Uso |
| --- | --- | --- |
| Aplicação | `APP_NAME`, `APP_EMAIL_ACCOUNT`, `APP_DOMAIN` | Nome, remetente dos emails e origem pública. `APP_DOMAIN` recebe só o hostname, sem protocolo, porta ou caminho. Veja [sessões](docs/session.md). |
| Banco | `DATABASE_URL`, `POSTGRES_HOST`, `POSTGRES_PORT`, `POSTGRES_USER`, `POSTGRES_DB`, `POSTGRES_PASSWORD` | A URL é obrigatória para app e migrações; `POSTGRES_*` configura o contêiner local e pode compor a URL no `.env.development`. |
| Pool e timeouts | `DATABASE_POOL_MAX`, `DATABASE_CONNECT_TIMEOUT_MS`, `DATABASE_IDLE_TIMEOUT_MS`, `DATABASE_MAX_LIFETIME_SECONDS`, `DATABASE_STATEMENT_TIMEOUT_MS`, `DATABASE_LOCK_TIMEOUT_MS`, `DATABASE_TRANSACTION_IDLE_TIMEOUT_MS`, `DATABASE_QUERY_TIMEOUT_MS` | Ajustes opcionais com padrões em `infra/database/config.js`. Em produção, a conexão exige TLS. |
| Servidor | `NEXT_PUBLIC_WEBSERVER_HOST`, `NEXT_PUBLIC_WEBSERVER_PORT` | Endereço local e fallback de origem quando `APP_DOMAIN` não está definido. Variáveis `NEXT_PUBLIC_*` são públicas: nunca coloque segredos nelas. |
| Email | `EMAIL_SMTP_HOST`, `EMAIL_SMTP_PORT`, `EMAIL_USER`, `EMAIL_PASSWORD`, `EMAIL_HTTP_HOST`, `EMAIL_HTTP_PORT` | SMTP e interface HTTP do Mailcatcher local. Configure um provedor real em ambientes publicados. |
| Proteção da API | `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `RATE_LIMITS`, `UNDER_MAINTENANCE` | Rate limit e manutenção. Em produção, Upstash é necessário para o rate limit; sem suas credenciais, as rotas protegidas retornam erro. |
| Observabilidade | `AXIOM_DATASET`, `AXIOM_TOKEN`, `LOG_LEVEL` | Envio opcional de logs e nível local. Revise a política de dados antes de conectar um serviço externo. |
| Geolocalização e túnel | `GEOIPUPDATE_*`, `IPINFO_TOKEN`, `NGROK_AUTHTOKEN` | Download MaxMind, fallback de geolocalização e túnel local para webhooks. Os valores de exemplo não são credenciais funcionais. |

Integrações herdadas, como `FEED_USER`/`FEED_PASS`, Umami e variáveis de pagamento ou frete, aparecem em módulos ou arquivos locais do projeto de origem. Habilite e documente somente as integrações usadas pelo novo serviço.

## Serviços locais e comandos

O [Compose](infra/compose.yaml) inicia PostgreSQL 16 (`5432`), Mailcatcher (SMTP `1025`, interface HTTP `1080`) e ngrok (interface local `4040`, túnel para a porta `3000`). Ajuste portas e credenciais caso conflitem com serviços da máquina. `npm run services:stop` para os contêineres; `npm run services:down` os remove. O Compose não declara volume persistente nomeado para o PostgreSQL: trate o banco local como descartável.

| Comando | Finalidade |
| --- | --- |
| `npm run dev` | Serviços Docker, espera pelo banco, migrações locais e Next.js em desenvolvimento. |
| `npm run test` | Serviços Docker, servidor Next.js e Jest; **apaga o schema público do banco configurado**. |
| `npm run test:watch` | Jest em modo watch, para usar quando servidor e serviços já estão em execução. |
| `npm run migrations:create -- nome-da-migracao` | Cria uma migração em `infra/migrations/`. |
| `npm run migrations:up` | Aplica migrações usando `.env.development`. |
| `npm run email` | Abre a prévia local dos templates de email na porta `3001`. |
| `npm run build` | Compila a aplicação para produção. |

Há comandos de migração para `.env.homologation` e `.env.production`. Configure esses arquivos e confira o destino antes de executar `migrations:up:hmg` ou `migrations:up:prd`. Os comandos `migrations:check*` usam `--fake`, que pode registrar migrações sem executá-las; não os use como verificação de leitura.

## O que a base oferece

- **API e usuários:** `POST /api/v1/users`, `POST /api/v1/session` e `GET /api/v1/status` em `app/api/v1/`. O cadastro usa validação e hash de senha; a sessão usa cookie `HttpOnly`. Revise ativação, capacidades e emails para o seu produto. Veja [sessões](docs/session.md) e [status](docs/status.md).
- **PostgreSQL:** pool, timeouts, consultas parametrizadas e transações em `infra/database.js`; migrações em `infra/migrations/`.
- **Busca declarativa:** `buildSearch` monta consultas de leitura com campos, filtros, ordenação, paginação e escopo definidos pelo servidor. O cliente não escolhe tabelas ou colunas diretamente. Veja [busca](docs/search.md) e o [tutorial de CRUD](docs/customer-crud.md). As tabelas do tutorial são exemplos, não rotas instaladas.
- **Proteção e observabilidade:** middleware de rate limit, logs estruturados, tratamento de erros e rota de status. Ajuste limites, logs e controles de acesso conforme o produto.
- **Interface:** Next.js App Router, React e Chakra UI, além dos modelos de email em `models/transactional/`.

Para produção, configure HTTPS no host público, PostgreSQL com TLS, rate limit externo, SMTP real e segredos próprios. Revise o conteúdo herdado do Griô e valide rotas e permissões antes de expô-las. `APP_DOMAIN` configura a origem, mas não instala TLS nem substitui proteção contra CSRF; veja [docs/session.md](docs/session.md).
