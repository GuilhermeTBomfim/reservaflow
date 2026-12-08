# Consumo de tokens do Codex CLI

Contadores observados nos registros sanitizados. Cache e raciocínio são detalhamentos do uso
e permanecem nos totais informados pelo Codex. Um modelo ou contador ausente aparece como
`n/d`. Os somatórios mostram o uso conhecido, com `*` quando há campos ausentes ou execuções parciais.

| Agrupamento | Entrada | Entrada em cache | Saída | Raciocínio | Total |
| --- | ---: | ---: | ---: | ---: | ---: |
| Total geral | 11251459* | 11120768* | 63786* | 15842* | 11315245* |
| Etapa planning | 512642 | 479616 | 13314 | 1415 | 525956 |
| Etapa preparation | 10738817* | 10641152* | 50472* | 14427* | 10789289* |
| Modelo gpt-6.2-sol | 11251459* | 11120768* | 63786* | 15842* | 11315245* |
| Sprint 00 | 11251459* | 11120768* | 63786* | 15842* | 11315245* |

## Execuções

- `01a256d0-1294-7b63-ac2b-24f9f1782c5e` · planning · gpt-6.2-sol · completed · início 2026-12-08T18:00:06.557000+00:00 · duração 460099 ms.
- `01a256e0-ac19-78f2-beb2-9dd69402a16d` · preparation · gpt-6.2-sol · in_progress · início 2026-12-08T18:18:14.433000+00:00 · duração n/d ms. Medição parcial, disponível antes do encerramento do turno. Metadados indisponíveis: ended_at, duration_ms.
