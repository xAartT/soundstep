# Spec — Metrônomo no jogo

> Spec efêmera (SDD). Fase atual: **3 — Implementação**, aguardando o gate.

## Objetivo

Permitir que o jogador ouça um metrônomo durante a partida, quando o chart tem BPM, inclusive como contagem de entrada antes da música começar.

## Escopo

**Entra**

- Interruptor **Metrônomo** na tela inicial, salvo no navegador.
- Cliques sintetizados em cada tempo durante a partida (e no Testar do cursor), com acento no tempo 1 do compasso.
- Contagem de entrada: os tempos que caem nos 1500 ms antes do início também clicam.

**Fica de fora**

- Som a partir de arquivo e controle de volume.
- Ligar e desligar durante a partida (menu de pausa).
- Mudanças no metrônomo do editor.

## Critérios de aceite

- **CA-1** — A tela inicial tem o interruptor **Metrônomo**:
  - começa **desligado**;
  - a escolha fica salva no navegador (`soundstep.metronome`) e volta ao recarregar;
  - um valor salvo ausente ou inválido vale desligado.
- **CA-2** — Com o interruptor ligado e um chart **com `tempo`**:
  - a partida toca um clique em cada tempo do compasso, no instante do áudio em que o tempo cai;
  - o clique do tempo 1 de cada compasso é acentuado (mais agudo);
  - os cliques são os mesmos do metrônomo do editor;
  - o offset de latência **não** desloca os cliques, que acompanham o áudio.
- **CA-3** — Com um chart **sem `tempo`**, o metrônomo não toca, mesmo ligado. Na tela inicial, com um chart sem BPM carregado, o interruptor mostra o aviso "Este chart não tem BPM".
- **CA-4** — Contagem de entrada: durante os 1500 ms antes da posição inicial `P` (0 numa partida normal, o cursor no Testar do cursor), também clicam os tempos da grade que caem em `[P − 1500, P)`.
  - A grade se estende para trás a partir de `firstBeatMs`, inclusive antes de 0 ms.
  - O acento segue a mesma regra (tempo 1 do compasso).
  - Exemplo: 120 BPM, 4/4, `firstBeatMs` = 0 e `P` = 0 dá cliques em −1500, −1000 e −500 ms, sem acento.
  - Exemplo: com `firstBeatMs` = 250 e `P` = 0, os cliques caem em −1250, −750 e −250 ms.
- **CA-5** — Pausa e saída:
  - na pausa, os cliques param junto com a música e retomam alinhados;
  - ao reiniciar ou sair da partida, nenhum clique já agendado chega a tocar.

## Casos-limite

| Caso | Comportamento |
|------|---------------|
| Chart com `firstBeatMs` > 0 (anacruse) | Os cliques seguem a grade, que se estende para trás do compasso 1 |
| Testar do cursor no meio da música | A contagem de entrada usa os tempos antes do cursor, dentro da própria música |
| Interruptor mudado com a partida em andamento | Não se aplica: só existe na tela inicial e vale para a próxima partida |
| Offset de latência alto | O clique continua no tempo do áudio; o julgamento continua descontando o offset |

## Comportamento de erro

- O valor salvo no navegador ausente ou inválido vale desligado (CA-1).
- Se não der para salvar a escolha, ela vale só nesta sessão, sem aviso (mesmo comportamento do offset).

## Permissões

**Não se aplica.**

## Decisões

| Decisão | Origem |
|---------|--------|
| Clique sintetizado, sem arquivo | dev |
| Interruptor na tela inicial, desligado por padrão | dev |
| Toca também na contagem de entrada | dev |
| A escolha fica salva no navegador | dev |
| O acento do tempo 1 é o mesmo do editor (mais agudo) | dev |
| Os cliques seguem o áudio, sem o desconto do offset | dev |
| Aviso "Este chart não tem BPM" junto ao interruptor | dev |
| Na contagem, a grade se estende para antes de 0 ms | dev |
| O metrônomo do editor não muda (nele, a contagem não clica antes de 0 ms) | dev |

## Tabela CA → teste(s)

Testes em `src/core/metronome.test.ts`.

| CA | Teste(s) |
|----|----------|
| CA-1 | `preferência do metrônomo` › `começa desligado quando não há nada salvo`; `salva e recarrega a escolha: true/false`; `salva na chave soundstep.metronome`; `vale desligado quando o valor salvo é inválido: "%s"` (6 casos) |
| CA-2 | `cliques do jogo` › `são os mesmos do metrônomo do editor dentro da música`; `tocam um clique por tempo, com acento no tempo 1 do compasso`; `agendamento dos cliques` › `agenda cada clique no instante do áudio em que o tempo cai, desde a contagem de entrada`; `não agenda o mesmo clique duas vezes` |
| CA-3 | `aviso do interruptor` › `avisa quando o chart carregado não tem BPM`; `não avisa com um chart com BPM nem sem chart`; `cliques do jogo` › `não existem num chart sem BPM`; `agendamento dos cliques` › `não agenda nada num chart sem BPM` |
| CA-4 | `cliques do jogo` › `contam a entrada nos 1500 ms antes do início: %s` (4 casos); `agendamento dos cliques` › `agenda a partir da posição inicial no Testar do cursor` |
| CA-5 | `agendamento dos cliques` › `ao parar, cancela os cliques agendados e não agenda mais nenhum` |

**Sem teste automatizado (verificação manual no navegador):**
- O interruptor na tela inicial (CA-1) e o aviso na tela (CA-3): a lógica está testada; a tela, não (o projeto só testa lógica).
- A pausa (CA-5): os cliques já agendados param e retomam porque o `AudioContext` inteiro é suspenso; depende do áudio do navegador.
- O offset não deslocar os cliques (CA-2): o agendador não recebe o offset, então isso vale por construção.
