# Spec — Metrônomo no jogo

> Spec efêmera (SDD). Fase atual: **1 — Especificação**, aguardando o gate.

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
| A escolha fica salva no navegador | LLM ⚠ |
| O acento do tempo 1 é o mesmo do editor (mais agudo) | LLM ⚠ |
| Os cliques seguem o áudio, sem o desconto do offset | LLM ⚠ |
| Aviso "Este chart não tem BPM" junto ao interruptor | LLM ⚠ |
| Na contagem, a grade se estende para antes de 0 ms | LLM ⚠ |
| O metrônomo do editor não muda (nele, a contagem não clica antes de 0 ms) | LLM ⚠ |

## Tabela CA → teste(s)

*Preenchida na Fase 2.*
