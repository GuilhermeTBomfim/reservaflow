# Consumo de tokens do Codex CLI

Contadores observados nos registros sanitizados. Cache e raciocínio são detalhamentos do uso
e permanecem nos totais informados pelo Codex. Um modelo ou contador ausente aparece como
`n/d`. Os somatórios mostram o uso conhecido, com `*` quando há campos ausentes ou execuções parciais.

| Agrupamento | Entrada | Entrada em cache | Saída | Raciocínio | Total |
| --- | ---: | ---: | ---: | ---: | ---: |
| Total geral | 47984858* | 47612288* | 163485* | 44787* | 48148343* |
| Etapa correction | 10918840* | 10891392* | 13244* | 4190* | 10932084* |
| Etapa implementation | 24981727 | 24769152 | 85026 | 24252 | 25066753 |
| Etapa planning | 512642 | 479616 | 13314 | 1415 | 525956 |
| Etapa preparation | 11571649 | 11472128 | 51901 | 14930 | 11623550 |
| Modelo gpt-6.2-sol | 47984858* | 47612288* | 163485* | 44787* | 48148343* |
| Sprint 00 | 12084291 | 11951744 | 65215 | 16345 | 12149506 |
| Sprint 01 | 35900567* | 35660544* | 98270* | 28442* | 35998837* |

## Execuções

- `01a256d0-1294-7b63-ac2b-24f9f1782c5e` · planning · gpt-6.2-sol · completed · início 2026-12-08T18:00:06.557000+00:00 · duração 460099 ms.
- `01a256e0-ac19-78f2-beb2-9dd69402a16d` · preparation · gpt-6.2-sol · completed · início 2026-12-08T18:18:14.433000+00:00 · duração 1204804 ms.
- `01a25707-c147-7911-8e59-8aeab5624180` · implementation · gpt-6.2-sol · completed · início 2026-12-08T19:00:55.761000+00:00 · duração 546927 ms.
- `01a25718-9ec6-76b1-bdc4-7b9ceddbdd28` · implementation · gpt-6.2-sol · completed · início 2026-12-08T19:19:21.042000+00:00 · duração 499664 ms.
- `01a25724-5995-7f52-9353-f9f01a7c04a5` · implementation · gpt-6.2-sol · completed · início 2026-12-08T19:32:09.757000+00:00 · duração 399969 ms.
- `01a2572e-0093-7eb2-aa16-68de1191c2d4` · implementation · gpt-6.2-sol · completed · início 2026-12-08T19:42:42.331000+00:00 · duração 731882 ms.
- `01a2573c-a1ee-7eb0-b74f-7d6049c64d7d` · correction · gpt-6.2-sol · completed · início 2026-12-08T19:58:41.144000+00:00 · duração 260078 ms.
- `01a25742-8728-75d1-b6bb-3c93e963cbf0` · correction · gpt-6.2-sol · in_progress · início 2026-12-08T20:05:07.504000+00:00 · duração n/d ms. Medição parcial, disponível antes do encerramento do turno. Metadados indisponíveis: ended_at, duration_ms.
