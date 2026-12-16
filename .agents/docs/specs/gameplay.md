# Gameplay

## Objetivo

Descrever como o jogo carrega os arquivos, julga os toques, calibra a latência
e mostra o resultado.

## Audiência

- **Devs** que mudam regras de jogo ou telas.
- **Agentes de IA** que precisam dos valores exatos de cada regra.

---

## Tela inicial

- O jogador escolhe um arquivo de áudio (qualquer formato que o navegador
  decodifique) e um chart.
- **Jogar** só habilita com o áudio decodificado e o chart válido, inclusive
  dentro da duração do áudio ([`chart-format.md`](./chart-format.md)).
- Erros aparecem em lista. Um áudio ilegível mostra "Não foi possível ler este áudio".
- **Criar chart** habilita quando o áudio está pronto, com ou sem chart
  ([`chart-editor.md`](./chart-editor.md)).
- **Treinar** habilita nas mesmas condições de Jogar e com ao menos uma linha de
  letra no chart. Sem linhas, fica desabilitado com o aviso "O treino escolhe
  trechos pelas linhas da letra" ([Modo Treino](#modo-treino)).
- O disco de vinil gira quando dá para jogar.
- O interruptor **Metrônomo** começa desligado e fica salvo em `localStorage`
  (`soundstep.metronome`; valor ausente ou diferente de `true` vale desligado).
  Com um chart sem `tempo` carregado, mostra "Este chart não tem BPM".
- O seletor **Efeitos visuais** escolhe entre Completos, Reduzidos e Desligados
  ([`visual-effects.md`](./visual-effects.md#preferência-do-jogador)).

## Teclas

O jogo classifica pelo `KeyboardEvent.key`:
- `a`–`z` (maiúscula ou minúscula) são vocal;
- `1`–`7` (fileira ou teclado numérico) são notas;
- qualquer outra tecla é ignorada, e também a repetição automática e as teclas
  com Ctrl, Alt ou Meta.

Vale a letra que o teclado produz, não a posição física, então funciona em
ABNT2 e AZERTY.

## Julgamento

| Regra | Valor |
| --- | --- |
| Perfect | `\|Δ\| ≤ 50 ms` |
| Good | `50 < \|Δ\| ≤ 100 ms` |
| Miss | input não julgado quando o tempo passa de `timeMs + 100 ms` |
| Toque perdido | tecla válida sem input de mesma tecla na janela de ±100 ms |

- **Qual input um toque julga:** o input **não julgado** de mesma tecla, com
  menor `timeMs`, dentro de ±100 ms. Letra e número no mesmo instante são
  julgados de forma independente.
- **Tempo usado:** `tempo de jogo − offset`.
- **Combo:** soma 1 em Perfect ou Good e zera em Miss ou toque perdido.
- **Acurácia:** `(Perfect + 0,5 × Good) / julgados × 100`, com uma casa
  decimal. Vale 0 sem julgados. O toque perdido não entra na acurácia.

## Partida

- Há uma contagem de 1500 ms antes do áudio. O tempo de jogo vai de `início − 1500` até o início.
- **Metrônomo:** com o interruptor ligado e um chart com `tempo`, um clique
  sintetizado toca em cada tempo do compasso, mais agudo no tempo 1 (o mesmo
  clique do editor).
  - Os cliques seguem o áudio: a posição `T` da música clica quando ela é
    ouvida, e o offset de latência não os desloca.
  - Na contagem também clicam os tempos em `[início − 1500, início)`, com a
    grade estendida para trás de `firstBeatMs`, inclusive antes de 0 ms.
  - São agendados 250 ms à frente. Na pausa param com a música; ao terminar,
    reiniciar ou sair, os já agendados são cancelados.
  - Sem `tempo` no chart, não toca.
- **Pista horizontal:** tudo corre da direita para a esquerda até uma linha de
  acerto vertical, no extremo esquerdo da pista.
  - **Layout**, da esquerda para a direita: a coluna de teclas, a linha de
    acerto e a pista. De cima para baixo, a pista tem a faixa da letra (duas
    alturas) e as linhas de nota, com o agudo em cima
    como num piano roll (7/B logo abaixo da letra, 1/C embaixo). O que passa da linha de
    acerto é cortado.
  - **Posição:** um input de tempo `T` fica em
    `x = xAcerto + (T − t) / 1500 × (xDireita − xAcerto)`. Ele entra pela borda
    direita 1500 ms antes e cruza a linha de acerto em `T`.
  - **Palavras:** as de input aparecem inteiras, em branco, e só a letra da tecla
    fica em âmbar. A letra da tecla é a primeira letra `a`–`z` do texto original,
    depois de remover acentos (o `c` de `'cause`, o `É` de `Ébrio`), e o centro
    dela é o ponto que cruza a linha. As palavras sem input andam coladas na
    palavra de input anterior, em branco esmaecido. As que vêm antes da primeira
    palavra de input da música andam com ela.
  - **Zigue-zague:** cada grupo de palavras vai para a altura de cima, a menos
    que fique a menos de 12 px do último grupo dela; aí vai para a de baixo. Se
    não couber em nenhuma, vai para a altura cujo último grupo termina antes, e
    pode sobrepor.
  - **Notas:** pílulas laranja de largura fixa, centradas no tempo, na linha da tecla.
  - **Julgamento na pista:**
    - notas acertadas somem; notas com Miss ficam esmaecidas;
    - numa palavra acertada, a letra assume a cor do julgamento e a palavra esmaece;
    - numa palavra com Miss, ela fica inteira na cor de Miss.
  - **Grade:** linhas verticais correm junto. Num chart com `tempo`, caem nas
    batidas (fortes no início de cada compasso). Sem `tempo`, caem a cada
    500 ms, fortes a cada 2000 ms.
  - **Coluna de teclas:** a célula da letra mostra `A–Z` e, enquanto uma letra
    está apertada, acende e mostra essa letra. As células 1–7 mostram o número e
    a nota (C a B). Toda célula pisca na cor do julgamento ao ser apertada.
  - `lines[].startMs` não é usado na partida, só para definir o trecho no
    [Modo Treino](#modo-treino).
- **Efeitos visuais:** se o mapa tiver camadas, elas são desenhadas atrás da
  pista, do HUD e do progresso ([`visual-effects.md`](./visual-effects.md)).
- **Feedback:** numa barra acima da pista, o julgamento aparece por ~400 ms,
  alinhado à linha de acerto, e o combo fica visível a partir de 2, ao lado da acurácia.
- **Progresso:** `t / duração`, entre 0 e 100%.
- **Pausa:**
  - Esc pausa e retoma;
  - perder o foco da janela pausa;
  - na pausa as teclas de jogo são ignoradas;
  - o menu tem Continuar, Reiniciar e Sair.
- **Fim:** quando o áudio termina, os inputs restantes viram Miss e a tela de
  resultado mostra as contagens, a acurácia (num VU meter) e o combo máximo.
  Não há tolerância depois do fim: com offset positivo, um input nos últimos
  `offset + 100 ms` pode não ser alcançável.

## Offset e calibração

- **Offset:** global, inteiro de −300 a +300 ms, salvo em `localStorage`
  (`soundstep.offsetMs`). Se o valor salvo estiver ausente ou inválido, vale 0.
  Valores fora da faixa são limitados ao salvar.
- **Calibração:**
  - toca 16 cliques a cada 500 ms, e os 4 primeiros (mais agudos) são aquecimento;
  - cada toque de espaço é pareado com o clique mais próximo, e são descartados
    os toques a mais de 250 ms de qualquer clique e os pareados com o aquecimento;
  - o offset proposto é a mediana dos desvios, arredondada;
  - com menos de 8 toques válidos, mostra "Poucos toques válidos, tente de novo";
  - o jogador confirma ou descarta o valor proposto.

## Testar do cursor

O jogo também pode começar numa posição `P`, quando chamado pelo editor:
- o áudio começa em `P`;
- inputs anteriores a `P` não contam;
- palavras ainda sem tempo no rascunho aparecem como palavras sem input (sem
  destaque, coladas na anterior) e não contam;
- o resultado oferece **Voltar ao editor**;
- Pausa → Sair leva ao resultado com as contagens até ali.

## Modo Treino

Repete um trecho da música em loop, opcionalmente mais devagar.

- **Escolha:** a tela de treino lista as linhas da letra (número, texto e
  `startMs` em `m:ss`). O jogador escolhe **Da linha** e **Até a linha**
  (começam na linha 1) e a velocidade: 50%, 70% (padrão), 85% ou 100%. Mudar
  uma das linhas para além da outra leva a outra junto. Nada disso é salvo.
- **Trecho** das linhas `i` a `j`: de `A` = `startMs` da linha `i` até
  `B` = `startMs` da linha `j + 1`, ou a duração do áudio se `j` for a última.
  - Contam as palavras e notas com `timeMs` em `[A, B)`, inclusive o
    instrumental até a próxima linha. Palavras das linhas escolhidas fora disso
    aparecem sem input.
  - Com `B ≤ A`, **Começar** fica desabilitado com "Este trecho não tem duração".
- **Velocidade `v`:** só o áudio desacelera (com o tom mais grave). O jogo corre
  em tempo real sobre a música desacelerada: um input em `T` cruza a linha de
  acerto `(T − A) / v` ms depois que `A` toca.
  - As janelas de julgamento e o offset continuam em ms reais.
  - A pista anda na velocidade de sempre, então os inputs ficam mais espaçados.
  - O metrônomo, se ligado, clica nos tempos da música desacelerada, e os
    efeitos visuais seguem a mesma batida.
- **Voltas:**
  - cada volta tem a contagem de 1500 ms e toca a partir de `A`;
  - termina 100 ms reais depois de `B`, ou no fim do áudio, e os inputs não
    julgados viram Miss;
  - a próxima começa sozinha, com combo e contagens zerados, sem tela de
    resultado.
- **Resultado:** na contagem aparece o resultado da volta anterior (acurácia,
  Perfect, Good e Miss). O HUD mostra a velocidade, a volta atual e a melhor
  acurácia entre as voltas terminadas.
- **Pausa:** Continuar, **Recomeçar volta** (descarta a volta atual), **Trocar
  trecho** (volta à escolha, mantendo linhas e velocidade) e Sair (tela inicial).

---

## Referências

- Julgamento: [`src/core/judge.ts`](../../../src/core/judge.ts)
- Teclas: [`src/core/keys.ts`](../../../src/core/keys.ts)
- Relógio: [`src/core/clock.ts`](../../../src/core/clock.ts)
- Offset: [`src/core/offset.ts`](../../../src/core/offset.ts)
- Calibração: [`src/core/calibration.ts`](../../../src/core/calibration.ts)
- Metrônomo do jogo (preferência, grade com contagem, agendamento): [`src/core/metronome.ts`](../../../src/core/metronome.ts)
- Clique sintetizado: [`src/platform.ts`](../../../src/platform.ts)
- Estado da tela inicial: [`src/core/setup.ts`](../../../src/core/setup.ts)
- Tela de jogo: [`src/components/screens/GameScreen.vue`](../../../src/components/screens/GameScreen.vue)
- Modo Treino (trecho, chart da volta em tempo real, fim da volta): [`src/core/training.ts`](../../../src/core/training.ts)
- Tela de escolha do treino: [`src/components/screens/TrainingScreen.vue`](../../../src/components/screens/TrainingScreen.vue)
- Posição na pista, grupos de palavras e zigue-zague: [`src/core/lane.ts`](../../../src/core/lane.ts)
- Linha de cada input e letra destacada: [`src/core/roll.ts`](../../../src/core/roll.ts)
- Pista: [`src/components/game/Lane.vue`](../../../src/components/game/Lane.vue)
