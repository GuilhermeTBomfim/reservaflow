# Consumo de tokens do Codex CLI

Contadores observados nos registros sanitizados. Cache e raciocínio são detalhamentos do uso
e permanecem nos totais informados pelo Codex. Um modelo ou contador ausente aparece como
`n/d`. Os somatórios mostram o uso conhecido, com `*` quando há campos ausentes ou execuções parciais.

| Agrupamento | Entrada | Entrada em cache | Saída | Raciocínio | Total |
| --- | ---: | ---: | ---: | ---: | ---: |
| Total geral | 19352875* | 19094272* | 105466* | 26984* | 19458341* |
| Etapa implementation | 7268584* | 7142528* | 40251* | 10639* | 7308835* |
| Etapa planning | 512642 | 479616 | 13314 | 1415 | 525956 |
| Etapa preparation | 11571649 | 11472128 | 51901 | 14930 | 11623550 |
| Modelo gpt-6.2-sol | 19352875* | 19094272* | 105466* | 26984* | 19458341* |
| Sprint 00 | 12084291 | 11951744 | 65215 | 16345 | 12149506 |
| Sprint 01 | 7268584* | 7142528* | 40251* | 10639* | 7308835* |

## Execuções

- `01a256d0-1294-7b63-ac2b-24f9f1782c5e` · planning · gpt-6.2-sol · completed · início 2026-12-08T18:00:06.557000+00:00 · duração 460099 ms.
- `01a256e0-ac19-78f2-beb2-9dd69402a16d` · preparation · gpt-6.2-sol · completed · início 2026-12-08T18:18:14.433000+00:00 · duração 1204804 ms.
- `01a25707-c147-7911-8e59-8aeab5624180` · implementation · gpt-6.2-sol · completed · início 2026-12-08T19:00:55.761000+00:00 · duração 546927 ms.
- `01a25718-9ec6-76b1-bdc4-7b9ceddbdd28` · implementation · gpt-6.2-sol · in_progress · início 2026-12-08T19:19:21.042000+00:00 · duração n/d ms. Medição parcial, disponível antes do encerramento do turno. Metadados indisponíveis: ended_at, duration_ms.
