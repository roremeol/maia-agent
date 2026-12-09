# Busca declarativa em PostgreSQL

O módulo `infra/query-parameters.js` oferece seleção de campos, filtros compostos,
ordenação e paginação, com um schema de leitura definido pelo servidor. É inspirado
na seleção declarativa do GraphQL, mas não implementa o protocolo GraphQL.

## Começar com uma busca direta

```js
import { buildSearch } from "infra/query-parameters.js";
import database from "infra/database.js";

// Execute depois de autenticar e autorizar o usuário no servidor.
const query = buildSearch({
  table: "public.customers",
  fields: { id: "uuid", name: "string", active: "boolean" },
  scope: { tenant_id: request.context.user.tenantId },
  input: request.body,
});
const result = await database.query(query);
response.status(200).json(result.rows);
```

`tenant_id` é apenas um exemplo de escopo para tabelas de aplicações multi-tenant;
a tabela `users` deste starter não possui essa coluna. Use o escopo adequado à
tabela consultada, ou `scope: {}` quando a busca for intencionalmente sem escopo.

`tenant_id` é apenas um exemplo de escopo para tabelas de aplicações multi-tenant;
a tabela `users` deste starter não possui essa coluna. Use o escopo adequado à
tabela consultada, ou `scope: {}` quando a busca for intencionalmente sem escopo.

Somente `input` vem do cliente. `table`, `fields`, `scope`, `primaryKey` e
`defaultSelect` são decisões do servidor. Nunca use `buildSearch(request.body)`
nem espalhe `...request.body` no objeto de configuração.

Você não precisa instanciar `createSearch`. `buildSearch` devolve `{ text, values }`
pronto para `database.query`, sem executar a consulta sozinho.

Padrões da interface direta:

- Os campos declarados são selecionáveis, ordenáveis e filtráveis pelos operadores
  do respectivo tipo. Eles também formam a seleção padrão (máximo 30).
- `primaryKey` é `"id"`; declare outra chave se necessário.
- `scope` é um objeto obrigatório de igualdades combinadas com AND. Os nomes são
  colunas reais; elas não precisam aparecer em `fields` e não são expostas por isso.
- Valores do escopo devem ser strings, números finitos ou booleanos. Ausência,
  `undefined`, `null`, arrays e objetos como valores são rejeitados. `false` e `0`
  são preservados. Para recurso intencionalmente público, declare `scope: {}`.
- A busca combina `(escopo do servidor) AND (filtros do cliente)`. `or`/`not`
  do cliente não removem essa restrição.

Para aprender o fluxo completo, siga o [tutorial de busca, create e update](customer-crud.md).
Ele inclui validação, respostas HTTP e exemplos enviados pelo cliente.

## Restringir um campo ou mapear outra coluna

```js
const query = buildSearch({
  table: "public.customers",
  fields: {
    id: "uuid",
    name: {
      type: "string",
      column: "full_name",
      operators: ["eq", "contains"],
    },
    active: { type: "boolean", sortable: false },
    internalCode: {
      type: "string",
      column: "internal_code",
      selectable: false,
      sortable: false,
      operators: [],
    },
  },
  defaultSelect: ["id", "name"],
  scope: { tenant_id: request.context.user.tenantId },
  input: request.body,
});
```

O objeto detalhado mantém os mesmos padrões do atalho, mas permite sobrescrevê-los.
Não registre campos confidenciais se a tela não precisa deles. Ocultar apenas a
seleção não impede inferências por filtros/ordenação. A declaração interna de
escopo não libera esses campos ao cliente.

## Requisição do cliente

```json
{
  "select": ["id", "name", "active"],
  "filters": {
    "and": [
      { "field": "active", "op": "eq", "value": false },
      {
        "or": [
          { "field": "name", "op": "contains", "value": "Maria" },
          { "field": "name", "op": "startsWith", "value": "João" }
        ]
      }
    ]
  },
  "sort": [{ "field": "name", "direction": "asc" }],
  "page": 1,
  "limit": 25
}
```

Para GET, use um único parâmetro JSON:

```js
const params = new URLSearchParams({ search: JSON.stringify(searchInput) });
// No servidor, o framework já decodificou o parâmetro da URL.
const query = buildSearch({
  table: "public.customers",
  fields: { id: "uuid", name: "string", active: "boolean" },
  scope: { tenant_id: request.context.user.tenantId },
  input: request.query.search ?? {},
});
```

O módulo aceita objeto ou string JSON. Parâmetros repetidos que chegam como array
são rejeitados. Para buscas com valores sensíveis, prefira body a URLs registradas
em histórico e logs. Limite o body no endpoint (por exemplo, 16 KiB), antes do parser.

## Permissões e tipos

Em `buildSearch`, declarar um campo já autoriza os operadores abaixo conforme seu
tipo. Para restringir, informe `operators`, `selectable` e `sortable` no objeto
expandido do campo. As opções não podem ser enviadas dentro de `input`.

| Tipo                                    | Operadores disponíveis para autorização                                  |
| --------------------------------------- | ------------------------------------------------------------------------ |
| `string`                                | `eq`, `neq`, `in`, `nin`, `isNull`, `contains`, `startsWith`, `endsWith` |
| `integer`, `number`, `date`, `datetime` | `eq`, `neq`, `in`, `nin`, `isNull`, `gt`, `gte`, `lt`, `lte`, `between`  |
| `boolean`                               | `eq`, `neq`, `isNull`                                                    |
| `uuid`                                  | `eq`, `neq`, `in`, `nin`, `isNull`                                       |

- `and` e `or` recebem listas não vazias de filtros; `not` recebe um filtro.
- `in`/`nin` recebem arrays tipados; `between` recebe exatamente dois limites inclusivos.
- `isNull: true` significa `IS NULL`; `false` significa `IS NOT NULL`.
- `null` não é aceito como valor de comparação. `neq`, `nin` e `not` preservam a
  semântica SQL de três valores e não incluem automaticamente linhas com NULL.
- `contains`, `startsWith` e `endsWith` ignoram acentos e caixa usando
  `public.unaccent` + `ILIKE` nos dois lados. Por exemplo, `joao` encontra `João`
  e `griô` encontra `Grio`. A normalização Unicode NFC também trata acentos
  representados como caracteres combinantes.
- O escape de `%`, `_` e `!` ocorre **depois** da remoção de acentos no banco,
  impedindo que traduções do dicionário introduzam curingas. `\` é literal.
- `eq`, `neq`, `in`, `nin`, seleção e ordenação mantêm a semântica original.
- Datas são datas civis válidas no formato `YYYY-MM-DD`, sem horário.
- `datetime` aceita instantes UTC `YYYY-MM-DDTHH:mm:ssZ` ou com três dígitos
  de milissegundos (`.sssZ`), adequados para colunas `timestamptz`.
- Não há coerção: `false`, `0` e `""` são preservados; `"10"` não é um número.
- Inteiros precisam ser seguros em JavaScript; decimais usam números finitos de
  ponto flutuante. Não use `number` para cálculos monetários de precisão arbitrária.

## Limites de custo

| Recurso                          | Limite                                              |
| -------------------------------- | --------------------------------------------------- |
| JSON de entrada e JSON do escopo | 16 KiB cada                                         |
| Página                           | 25 resultados por padrão; máximo 100                |
| Offset                           | Máximo 10.000                                       |
| Seleção / ordenação              | 30 / 5 campos                                       |
| Árvore de filtros                | 50 nós somando escopo e cliente; profundidade até 5 |
| Lista `in`/`nin`                 | 100 elementos                                       |
| Valor textual                    | 1.000 caracteres, sem NUL                           |
| Parâmetros SQL                   | 1.000, incluindo paginação                          |

A chave `primaryKey` precisa identificar uma coluna única e não nula na tabela ou
view. Ela é adicionada à ordenação quando ausente, garantindo desempate. Essas
propriedades devem existir no banco: o compilador não consulta o catálogo.
Paginação por offset pode mudar entre requisições se registros forem inseridos ou
removidos. Para feeds grandes, considere futuramente paginação por cursor.

Os limites evitam requisições arbitrariamente grandes, mas não garantem consultas
baratas. Configure `statement_timeout`, índices, rate limiting e um papel de banco
com privilégios mínimos. Avalie planos reais; `contains` pode exigir índice adequado.

### Preparar buscas sem acentos

Aplique `infra/migrations/1790251200000_search-unaccent.js` pelo comando de
migrations do ambiente antes de publicar a alteração. Ela instala a extensão
`unaccent` no schema `public` usando `pgm.createExtension`. `exports.down = false`
bloqueia o rollback desta migration, pois a extensão pode ser compartilhada.
Se a extensão já existir em outro schema, ajuste a instalação e as chamadas SQL
de forma consistente; `IF NOT EXISTS` não move uma extensão existente.
O banco deve usar UTF-8 para `normalize(..., NFC)`.

Os dados armazenados e retornados não são alterados. O papel de migrations precisa
ter permissão para instalar a extensão; o papel da aplicação precisa poder usar
`public.unaccent`. A busca falha se a extensão não estiver disponível.

Aplicar funções na coluna pode impedir o uso de índices simples. Para tabelas
grandes, planeje uma coluna de busca normalizada e índices apropriados; não declare
`unaccent` como `IMMUTABLE` apenas para forçar um índice. Veja a
[documentação de unaccent](https://www.postgresql.org/docs/current/unaccent.html).

## Fronteira SQL e migração

`buildSearch` retorna `{ text, values }`, compatível com `database.query` e `pg`. Passe o
objeto inteiro ao driver, sem interpolar os valores posteriormente. Valores,
inclusive LIMIT e OFFSET, recebem placeholders sequenciais. Identificadores são
restritos a nomes ASCII de até 63 caracteres e sempre recebem aspas duplas.

A API antiga `parse`/`hydrateQuery` foi removida: não havia consumidores no projeto.
Não há compatibilidade com SQL base arbitrário, `allowed_fields: "*"`, callbacks
de edição de SQL, regex, operadores SQL customizados ou `group`/`sort` textuais.
Migre cada recurso para uma lista `fields` e cada restrição de acesso para `scope`.
`createSearch(schema).build(input, context)` continua disponível para compatibilidade
ou escopos internos compostos. Essa interface avançada conserva as permissões
explícitas originais (negadas por padrão) e o callback de escopo; a interface direta
é a recomendada para novos consumidores.

Para telas com relações, exponha uma view revisada pelo servidor com uma chave
única, ou implemente um endpoint específico. Não são aceitos joins, agregações,
subqueries ou nomes de tabelas enviados pelo cliente. Relações aninhadas e count
total exigem desenho adicional de permissões e orçamento de consultas.

Erros de entrada usam `ValidationError` (400), identificando o local e o formato
esperado. Valores recebidos são descritos pelo tipo para não vazar segredos nos logs.

## Verificação

```sh
npm run test:search
```

Testes usam o runner nativo do Node e não precisam de Docker, credenciais ou
dependências instaladas. Exercitam o compilador real, sem simular PostgreSQL.
Há um job independente no CI. Os testes verificam parametrização, isolamento de
escopo, validação e limites; a integração com banco e planos reais deve ser testada
quando uma tabela/view consumidora for adicionada.

Referências: [consultas parametrizadas do node-postgres](https://node-postgres.com/features/queries)
e [paginação no PostgreSQL](https://www.postgresql.org/docs/current/queries-limit.html).
