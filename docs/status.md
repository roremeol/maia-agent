# Status da aplicação

`GET /api/v1/status` verifica o PostgreSQL e responde `200` quando a consulta de
verificação funciona ou `503` quando falha. A resposta não é armazenada em cache.

```json
{
  "status": "ok",
  "database": {
    "status": "up",
    "open_connections": 8,
    "max_connections": 100,
    "pool": {
      "total_connections": 2,
      "active_connections": 1,
      "idle_connections": 1,
      "waiting_requests": 0,
      "max_connections": 5
    },
    "queries": {
      "average_duration_ms": 12.5,
      "sample_size": 4,
      "failed_queries": 1,
      "window_size": 100
    }
  },
  "checked_at": "2026-10-06T12:00:00.000Z"
}
```

`database.open_connections` conta conexões de clientes no servidor inteiro.
`database.pool` e `database.queries` descrevem apenas o processo que respondeu.
A média usa as últimas 100 consultas
concluídas por esse processo, incluindo falhas; é `null` até existir uma amostra.
Consultas dentro de transações entram na média, mas `BEGIN`, `COMMIT`,
`ROLLBACK` e a consulta da própria rota de status ficam de fora. A duração é
medida na aplicação e pode incluir espera pelo pool ou pela rede; não equivale
ao tempo de CPU do PostgreSQL. Reinícios e novas instâncias começam com uma
janela vazia.
