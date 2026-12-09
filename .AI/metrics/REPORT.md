# Consumo de tokens do Codex CLI

Contadores observados nos registros sanitizados. Cache e raciocínio são detalhamentos do uso
e permanecem nos totais informados pelo Codex. Um modelo ou contador ausente aparece como
`n/d`. Os somatórios mostram o uso conhecido, com `*` quando há campos ausentes ou execuções parciais.

| Agrupamento | Entrada | Entrada em cache | Saída | Raciocínio | Total |
| --- | ---: | ---: | ---: | ---: | ---: |
| Total geral | 233368664* | 230902656* | 592400* | 171594* | 233961064* |
| Etapa correction | 66845271* | 66017792* | 105074* | 36616* | 66950345* |
| Etapa implementation | 132075974* | 130988032* | 390212* | 108550* | 132466186* |
| Etapa planning | 512642 | 479616 | 13314 | 1415 | 525956 |
| Etapa preparation | 11571649 | 11472128 | 51901 | 14930 | 11623550 |
| Etapa review | 22363128* | 21945088* | 31899* | 10083* | 22395027* |
| Modelo gpt-6.2-sol | 233368664* | 230902656* | 592400* | 171594* | 233961064* |
| Sprint 00 | 12084291 | 11951744 | 65215 | 16345 | 12149506 |
| Sprint 01 | 45390865* | 44851072* | 106424* | 31190* | 45497289* |
| Sprint 02 | 72645725* | 71906304* | 192029* | 60511* | 72837754* |
| Sprint 03 | 40830363* | 40531328* | 88485* | 20661* | 40918848* |
| Sprint 04 | 7099196 | 6999424 | 22481 | 6158 | 7121677 |
| Sprint 05 | 13417244* | 13338112* | 32235* | 12871* | 13449479* |
| Sprint 06 | 41900980* | 41324672* | 85531* | 23858* | 41986511* |

## Execuções

- `01a256d0-1294-7b63-ac2b-24f9f1782c5e` · planning · gpt-6.2-sol · completed · início 2026-12-08T18:00:06.557000+00:00 · duração 460099 ms.
- `01a256e0-ac19-78f2-beb2-9dd69402a16d` · preparation · gpt-6.2-sol · completed · início 2026-12-08T18:18:14.433000+00:00 · duração 1204804 ms.
- `01a25707-c147-7911-8e59-8aeab5624180` · implementation · gpt-6.2-sol · completed · início 2026-12-08T19:00:55.761000+00:00 · duração 546927 ms.
- `01a25718-9ec6-76b1-bdc4-7b9ceddbdd28` · implementation · gpt-6.2-sol · completed · início 2026-12-08T19:19:21.042000+00:00 · duração 499664 ms.
- `01a25724-5995-7f52-9353-f9f01a7c04a5` · implementation · gpt-6.2-sol · completed · início 2026-12-08T19:32:09.757000+00:00 · duração 399969 ms.
- `01a2572e-0093-7eb2-aa16-68de1191c2d4` · implementation · gpt-6.2-sol · completed · início 2026-12-08T19:42:42.331000+00:00 · duração 731882 ms.
- `01a2573c-a1ee-7eb0-b74f-7d6049c64d7d` · correction · gpt-6.2-sol · completed · início 2026-12-08T19:58:41.144000+00:00 · duração 260078 ms.
- `01a25742-8728-75d1-b6bb-3c93e963cbf0` · correction · gpt-6.2-sol · completed · início 2026-12-08T20:05:07.504000+00:00 · duração 185611 ms.
- `01a25747-6cce-72d0-9fa1-e272ccd43576` · review · gpt-6.2-sol · completed · início 2026-12-08T20:10:28.439000+00:00 · duração 43708 ms.
- `01a2574b-ae36-7292-b3a3-661d454c7ccc` · review · gpt-6.2-sol · completed · início 2026-12-08T20:15:07.331000+00:00 · duração 25857 ms.
- `01a25823-60f2-73c1-8bde-249f32450c9f` · review · gpt-6.2-sol · completed · início 2026-12-09T00:10:43.335000+00:00 · duração 28497 ms.
- `01a25825-b5c4-79c3-b265-5156cdfd9d77` · review · gpt-6.2-sol · in_progress · início 2026-12-09T00:13:16.114000+00:00 · duração n/d ms. Medição parcial, disponível antes do encerramento do turno. Metadados indisponíveis: ended_at, duration_ms.
- `01a2582c-b46e-7083-9e9f-24135a5cbb55` · implementation · gpt-6.2-sol · in_progress · início 2026-12-09T00:20:54.528000+00:00 · duração n/d ms. Medição parcial, disponível antes do encerramento do turno. Metadados indisponíveis: ended_at, duration_ms.
- `01a25833-3ed1-7ec3-9649-5c1f84761718` · implementation · gpt-6.2-sol · completed · início 2026-12-09T00:28:03.160000+00:00 · duração 581487 ms.
- `01a25844-1e00-7051-a3c9-4e2dbbce8a08` · implementation · gpt-6.2-sol · completed · início 2026-12-09T00:46:28.874000+00:00 · duração 602289 ms.
- `01a25852-edee-71f1-b6bb-644ac61764d3` · correction · gpt-6.2-sol · completed · início 2026-12-09T01:02:39.607000+00:00 · duração 391199 ms.
- `01a2585f-8fe5-7a63-b2e6-e670d8495f4f` · implementation · gpt-6.2-sol · completed · início 2026-12-09T01:16:27.503000+00:00 · duração 756366 ms.
- `01a2586e-890c-7092-a37c-d3599592a617` · correction · gpt-6.2-sol · completed · início 2026-12-09T01:32:48.788000+00:00 · duração 123487 ms.
- `01a2593b-c10d-7990-9ac2-8b997a26ee17` · correction · gpt-6.2-sol · completed · início 2026-12-09T05:16:58.024000+00:00 · duração 360171 ms.
- `01a25945-82d8-72d1-810d-beda9d39b8d3` · implementation · gpt-6.2-sol · completed · início 2026-12-09T05:27:37.440000+00:00 · duração 702399 ms.
- `01a25aa8-64b6-7f00-89cf-3de515965f30` · implementation · gpt-6.2-sol · completed · início 2026-12-09T11:55:15.005000+00:00 · duração 1209171 ms.
- `01a25b52-0966-73c0-9b1a-52e16951d6cd` · review · gpt-6.2-sol · in_progress · início 2026-12-09T15:00:32.763000+00:00 · duração n/d ms. Medição parcial, disponível antes do encerramento do turno. Metadados indisponíveis: ended_at, duration_ms.
- `01a25b57-2d3e-7310-85d7-695a9daf6aa3` · implementation · gpt-6.2-sol · completed · início 2026-12-09T15:06:09.610000+00:00 · duração 691016 ms.
- `01a25b6b-0cfa-7ca2-b1f1-2928dbbf47e7` · implementation · gpt-6.2-sol · completed · início 2026-12-09T15:27:52.069000+00:00 · duração 556647 ms.
- `01a25b77-c507-71e2-9761-1197f4ae70bb` · implementation · gpt-6.2-sol · completed · início 2026-12-09T15:41:45.616000+00:00 · duração 353942 ms.
- `01a25b85-05bf-7180-86e8-689722e639e1` · correction · gpt-6.2-sol · completed · início 2026-12-09T15:56:14.151000+00:00 · duração 582291 ms.
- `01a25b92-f743-7421-9fbb-0f3158502506` · correction · gpt-6.2-sol · completed · início 2026-12-09T16:11:27.966000+00:00 · duração 52482 ms.
- `01a25bb9-9b97-72e0-a268-5b4865f41099` · correction · gpt-6.2-sol · completed · início 2026-12-09T16:53:40.397000+00:00 · duração 318094 ms.
- `01a25bc2-f851-7761-9539-a35e925470f7` · review · gpt-6.2-sol · in_progress · início 2026-12-09T17:03:53.945000+00:00 · duração n/d ms. Medição parcial, disponível antes do encerramento do turno. Metadados indisponíveis: ended_at, duration_ms.
- `01a25bc8-f5eb-7b60-a054-039497a3ff8a` · review · gpt-6.2-sol · completed · início 2026-12-09T17:10:26.550000+00:00 · duração 105345 ms.
- `01a25bce-c4d4-7910-9b97-aecab3753934` · implementation · gpt-6.2-sol · completed · início 2026-12-09T17:16:47.218000+00:00 · duração 503636 ms.
- `01a25bda-7168-7a41-9907-96224977f0b5` · review · gpt-6.2-sol · completed · início 2026-12-09T17:29:32.272000+00:00 · duração 202158 ms.
- `01a25be3-d95d-7f53-8bf4-079e13113947` · implementation · gpt-6.2-sol · completed · início 2026-12-09T17:39:48.708000+00:00 · duração 475090 ms.
- `01a25c03-4ccf-72f1-b621-5edb7e0f05ef` · implementation · gpt-6.2-sol · completed · início 2026-12-09T18:14:09.883000+00:00 · duração 399889 ms.
- `01a25c0a-55cc-7f41-824b-673a6210a68f` · review · gpt-6.2-sol · in_progress · início 2026-12-09T18:21:50.938000+00:00 · duração n/d ms. Medição parcial, disponível antes do encerramento do turno. Metadados indisponíveis: ended_at, duration_ms.
- `01a25c0e-c723-7a20-ae65-6d05c686d8e4` · implementation · gpt-6.2-sol · completed · início 2026-12-09T18:26:42.099000+00:00 · duração 1528000 ms.
- `01a25c50-4240-7e70-903b-594509a84267` · correction · gpt-6.2-sol · in_progress · início 2026-12-09T19:38:13.449000+00:00 · duração n/d ms. Medição parcial, disponível antes do encerramento do turno. Metadados indisponíveis: ended_at, duration_ms.
- `01a25c59-67ce-7c10-b74b-b969bf982c3a` · correction · gpt-6.2-sol · in_progress · início 2026-12-09T19:48:12.886000+00:00 · duração n/d ms. Medição parcial, disponível antes do encerramento do turno. Metadados indisponíveis: ended_at, duration_ms.
- `01a25c5f-610a-7d52-b4d9-15c26d9cc497` · correction · gpt-6.2-sol · in_progress · início 2026-12-09T19:54:44.369000+00:00 · duração n/d ms. Medição parcial, disponível antes do encerramento do turno. Metadados indisponíveis: ended_at, duration_ms.
- `01a25c64-e0e3-76d1-a110-3a24c0795d71` · correction · gpt-6.2-sol · in_progress · início 2026-12-09T20:00:44.780000+00:00 · duração n/d ms. Medição parcial, disponível antes do encerramento do turno. Metadados indisponíveis: ended_at, duration_ms.
- `01a25c67-eae5-7872-a8f7-678d3275fe1a` · review · gpt-6.2-sol · in_progress · início 2026-12-09T20:04:03.949000+00:00 · duração n/d ms. Medição parcial, disponível antes do encerramento do turno. Metadados indisponíveis: ended_at, duration_ms.
