# Tutorial: buscar, criar e atualizar clientes

Este exemplo mostra como conectar o compilador de buscas ao `database.query`.
`buildSearch` é exclusivo para SELECT. Para INSERT e UPDATE, use SQL fixo com
valores parametrizados e uma lista explícita de campos graváveis.

Os arquivos abaixo são exemplos para copiar e adaptar, não endpoints já instalados.
O boilerplate ainda não implementa autenticação: antes de expor essas rotas,
adicione seu middleware de sessão. Ele deve validar a sessão e preencher
`request.context.user` no servidor; jamais copie o body para esse contexto.

## 1. Preparar a tabela

Crie uma migration com `npm run migrations:create customers` e use, por exemplo:

```js
exports.up = (pgm) => {
  pgm.createTable("customers", {
    id: {
      type: "uuid",
      primaryKey: true,
      default: pgm.func("gen_random_uuid()"),
    },
    tenant_id: { type: "uuid", notNull: true },
    name: { type: "varchar(120)", notNull: true },
    active: { type: "boolean", notNull: true, default: true },
    created_at: {
      type: "timestamptz",
      notNull: true,
      default: pgm.func("now()"),
    },
    updated_at: {
      type: "timestamptz",
      notNull: true,
      default: pgm.func("now()"),
    },
  });
  pgm.createIndex("customers", "tenant_id");
};

exports.down = false;
```

Execute `npm run migrations:up` no ambiente local configurado. A migration de
`unaccent` também deve estar aplicada para buscas textuais sem acento. Em um
produto com tabela de organizações, adicione a foreign key de `tenant_id`.

## 2. Validar entrada e autorização

Exemplo de `validations/customer.js`. O Joi já está declarado no projeto.
O adaptador concentra a dependência da biblioteca e retorna os erros públicos
usados pelo boilerplate.

```js
import Joi from "joi";
import {
  ValidationError,
  UnauthorizedError,
  ForbiddenError,
} from "infra/errors.js";

const writeSchema = Joi.object({
  name: Joi.string().trim().min(1).max(120).required(),
  active: Joi.boolean().required(),
})
  .unknown(false)
  .required();

const uuidSchema = Joi.string().guid().required();

export function validateCustomerWrite(input) {
  const { value, error } = writeSchema.validate(input, { convert: false });
  if (error)
    throw new ValidationError({
      message:
        "Envie somente name (texto de 1 a 120 caracteres, sem espaços nas bordas) e active (booleano).",
    });
  return value;
}

export function validateCustomerId(input) {
  const { error } = uuidSchema.validate(input, { convert: false });
  if (error)
    throw new ValidationError({
      message: "O identificador deve ser um UUID válido.",
    });
  return input;
}

export function authorizeCustomerAccess(context, permission) {
  const user = context?.user;
  const { error } = uuidSchema.validate(user?.tenantId, { convert: false });
  if (error)
    throw new UnauthorizedError({
      message: "Sessão válida com organização necessária.",
    });
  if (
    !Array.isArray(user.permissions) ||
    !user.permissions.includes(permission)
  ) {
    throw new ForbiddenError({
      message: "Permissão insuficiente para esta operação.",
    });
  }
  return user.tenantId;
}
```

O exemplo espera permissões `customers:read` e `customers:write`, fornecidas pela
sua autenticação/autorização. Ajuste ao modelo do produto. Validar o formato do
UUID não autentica o usuário: é o middleware de sessão que estabelece confiança.

Campos extras como `tenant_id`, `id`, `created_at` ou `is_admin` são rejeitados no
body de escrita. `convert: false` evita transformar `"false"` em um booleano ou
coagir entradas inesperadas. As mensagens não incluem valores potencialmente secretos.

## 3. Implementar o model

Exemplo de `models/customer.js`. A dependência de banco é recebida por parâmetro;
você pode injetar uma implementação falsa nomeada nos testes.

```js
import { buildSearch } from "infra/query-parameters.js";
import { NotFoundError } from "infra/errors.js";
import {
  authorizeCustomerAccess,
  validateCustomerId,
  validateCustomerWrite,
} from "validations/customer.js";

export async function searchCustomers(input, context, database) {
  const tenantId = authorizeCustomerAccess(context, "customers:read");
  const query = buildSearch({
    table: "public.customers",
    fields: { id: "uuid", name: "string", active: "boolean" },
    scope: { tenant_id: tenantId },
    input,
  });
  const result = await database.query(query);
  return result.rows;
}

export async function createCustomer(input, context, database) {
  const tenantId = authorizeCustomerAccess(context, "customers:write");
  const customer = validateCustomerWrite(input);
  const result = await database.query({
    text: `INSERT INTO public.customers (tenant_id, name, active)
           VALUES ($1, $2, $3)
           RETURNING id, name, active, created_at, updated_at`,
    values: [tenantId, customer.name, customer.active],
  });
  return result.rows[0];
}

export async function updateCustomer(id, input, context, database) {
  const tenantId = authorizeCustomerAccess(context, "customers:write");
  const customerId = validateCustomerId(id);
  const customer = validateCustomerWrite(input);
  const result = await database.query({
    text: `UPDATE public.customers
           SET name = $1, active = $2, updated_at = now()
           WHERE id = $3 AND tenant_id = $4
           RETURNING id, name, active, created_at, updated_at`,
    values: [customer.name, customer.active, customerId, tenantId],
  });
  if (!result.rows.length)
    throw new NotFoundError({ message: "Cliente não encontrado." });
  return result.rows[0];
}
```

O `tenant_id` do INSERT vem da sessão. No UPDATE, o ID e a organização aparecem
juntos no WHERE: conhecer o UUID de outro cliente não autoriza alterá-lo. Retornar
404 para ID inexistente ou pertencente a outra organização evita confirmar sua existência.

O exemplo usa atualização completa de `name` e `active` (PUT): ambos são
obrigatórios. Para PATCH parcial, crie validação própria e uma lista fixa de
colunas atualizáveis. Não concatene chaves enviadas pelo cliente em `SET`.
O exemplo usa a última gravação recebida; concorrência com controle de versão
exige uma coluna de versão e condição adicional no WHERE.

## 4. Conectar às rotas autenticadas

Dentro dos handlers, **depois** do middleware que autentica a sessão, importe:

```js
import database from "infra/database.js";
import {
  searchCustomers,
  createCustomer,
  updateCustomer,
} from "models/customer.js";
```

Use os seguintes trechos no handler de cada método. São rotas separadas, não três
respostas enviadas pelo mesmo handler:

```js
// POST /api/v1/customers/search
const customers = await searchCustomers(
  request.body,
  request.context,
  database,
);
return response.status(200).json(customers);
```

```js
// POST /api/v1/customers
const customer = await createCustomer(request.body, request.context, database);
return response.status(201).json(customer);
```

```js
// PUT /api/v1/customers/[id]
const customer = await updateCustomer(
  request.query.id,
  request.body,
  request.context,
  database,
);
return response.status(200).json(customer);
```

Para GET de busca, use `request.query.search ?? {}` em vez de `request.body`.
Respeite a configuração atual `pageExtensions` do projeto ao criar arquivos de
rotas (por exemplo, `pages/api/v1/customers/index.public.js`). Limite o body a 16 KiB:

```js
export const config = { api: { bodyParser: { sizeLimit: "16kb" } } };
```

O tratamento de erros do endpoint deve converter `ValidationError` em 400,
`UnauthorizedError` em 401, `ForbiddenError` em 403 e `NotFoundError` em 404.
Erros inesperados retornam 500 com mensagem genérica; detalhes ficam nos logs
sanitizados. Rejeite métodos não suportados com 405. Em autenticação por cookies,
integre a proteção CSRF/validação de origem da aplicação às rotas de escrita.

## 5. Enviar dados pelo cliente

Os exemplos presumem aplicação e API na mesma origem e sessão já autenticada.
Confira `response.ok` e apresente os erros ao usuário.

```js
// Busca: encontra João e Joao, sem expor tenant_id ao navegador.
const response = await fetch("/api/v1/customers/search", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    select: ["id", "name"],
    filters: { field: "name", op: "contains", value: "joao" },
    sort: [{ field: "name", direction: "asc" }],
    page: 1,
    limit: 25,
  }),
});
if (!response.ok) throw new Error("Não foi possível buscar os clientes.");
const customers = await response.json();
```

```js
// Criação: apenas os campos graváveis, sem buildSearch ou schema no cliente.
const response = await fetch("/api/v1/customers", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ name: "João", active: true }),
});
if (!response.ok) throw new Error("Não foi possível criar o cliente.");
const customer = await response.json();
```

```js
// Atualização: use o UUID retornado pela criação/busca.
const response = await fetch(
  `/api/v1/customers/${encodeURIComponent(customer.id)}`,
  {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "João da Silva", active: false }),
  },
);
if (!response.ok) throw new Error("Não foi possível atualizar o cliente.");
const updatedCustomer = await response.json();
```

Cada bloco representa uma ação distinta da tela. Se a aplicação usa token CSRF,
adicione seu header conforme o middleware configurado.

## 6. Testar a integração do seu recurso

Execute `npm run test:search` para verificar o compilador. Quando implementar
os models e endpoints acima, acrescente testes de integração que comprovem:

- Criação aceita `active: false` e rejeita campos extras.
- Requisições não autenticadas ou sem permissão não consultam nem alteram dados.
- Uma organização não lê nem atualiza clientes de outra, mesmo conhecendo o ID.
- Busca encontra nomes com e sem acentos no PostgreSQL real.
- Texto com aspas e aparência de SQL é armazenado/pesquisado como valor literal.
- Atualização de ID inexistente retorna 404 e não modifica outras linhas.

Não use banco de produção nesses testes. O teste unitário do compilador não
substitui a validação do comportamento das rotas e da autenticação.
