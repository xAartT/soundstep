# Spec — Modo Treino

> Spec efêmera (SDD). Fase atual: **3 — Implementação**, aguardando o gate.

## Objetivo

Permitir que o jogador aprenda uma música por partes: escolher um trecho pelas linhas da letra, tocá-lo mais devagar e repeti-lo em loop até acertar, sem sair da partida.

## Escopo

**Entra**

- Botão **Treinar** na tela inicial e uma tela de treino para escolher o trecho e a velocidade.
- Trecho definido por linha inicial e linha final da letra.
- Velocidades 50%, 70%, 85% e 100%.
- Loop automático do trecho, com contagem de entrada a cada volta e o resultado de cada volta.

**Fica de fora**

- Manter o tom da música mais devagar (o áudio fica mais grave).
- Trecho por tempo (loop A-B) ou por compasso.
- Trocar a velocidade sem sair da partida de treino.
- Salvar trecho, velocidade ou resultados entre visitas.
- Aumentar a velocidade sozinho conforme o jogador acerta.

## Critérios de aceite

- **CA-1** — A tela inicial tem o botão **Treinar**:
  - habilita nas mesmas condições de **Jogar** e se o chart tiver ao menos uma linha de letra;
  - com Jogar habilitado e um chart sem linhas, fica desabilitado com o aviso "O treino escolhe trechos pelas linhas da letra".
- **CA-2** — A tela de treino lista as linhas da letra, cada uma com o número (a partir de 1), o texto das palavras e o `startMs` em `m:ss`. O jogador escolhe:
  - **Da linha** e **Até a linha**, que começam ambas na linha 1;
  - a velocidade entre 50%, 70%, 85% e 100%, que começa em 70%.
  - Escolher uma linha inicial depois da final leva a final para a mesma linha; escolher uma final antes da inicial leva a inicial para a mesma linha.
- **CA-3** — O trecho das linhas `i` a `j` vai de `A` = `startMs` da linha `i` até `B` = `startMs` da linha `j + 1`, ou a duração do áudio quando `j` é a última linha.
  - Contam os inputs, de palavra e de nota, com `timeMs` em `[A, B)`, inclusive quando uma palavra de linha escolhida cai fora dele (ela não conta).
  - Com `B ≤ A` (linhas fora de ordem), o trecho não tem duração: **Começar** fica desabilitado com o aviso "Este trecho não tem duração".
  - Exemplo: linhas com `startMs` 0, 3600 e 8000, áudio de 12000 ms. Da linha 2 até a 2 dá `[3600, 8000)`; da 2 até a 3 dá `[3600, 12000)`.
- **CA-4** — Velocidade `v` (0,5; 0,7; 0,85 ou 1):
  - o áudio toca a `v` da velocidade normal, e o tom cai junto;
  - todo o jogo corre em tempo real sobre a música desacelerada: um input em `T` na música chega à linha de acerto `(T − A) / v` ms depois que `A` toca (o fim da contagem);
  - as janelas de julgamento continuam em tempo real (Perfect ±50 ms, Good ±100 ms do relógio), assim como o offset de latência;
  - a pista anda na velocidade de sempre (1500 ms reais da borda à linha), então os inputs ficam mais espaçados;
  - o metrônomo, se ligado num chart com `tempo`, clica nos tempos da música desacelerada.
  - Exemplo: a 50%, um input em `A + 1000` chega à linha 2000 ms depois que `A` toca, e um toque 80 ms depois disso é Good.
- **CA-5** — Volta:
  - cada volta começa com a contagem de 1500 ms reais e toca o áudio a partir de `A`;
  - a volta termina 100 ms reais depois de `B` (ou no fim do áudio, o que vier primeiro); os inputs ainda não julgados viram Miss;
  - em seguida começa a próxima volta, do zero (combo e contagens zerados), sem passar pela tela de resultado.
- **CA-6** — Resultado das voltas:
  - durante a contagem de uma volta, aparece o resultado da anterior: número da volta, acurácia e as contagens de Perfect, Good e Miss;
  - o HUD mostra a velocidade, o número da volta atual e a melhor acurácia entre as voltas terminadas.
- **CA-7** — Pausa (Esc ou perder o foco) no treino tem:
  - **Continuar**;
  - **Recomeçar volta**: descarta a volta atual e começa de novo, com contagem;
  - **Trocar trecho**: volta à tela de treino com o trecho e a velocidade escolhidos;
  - **Sair**: volta à tela inicial.
  - Nenhum desses caminhos passa pela tela de resultado.

## Casos-limite

| Caso | Comportamento |
|------|---------------|
| Trecho sem nenhum input | Toca em loop do mesmo jeito; a acurácia de cada volta é 0, como na partida |
| Instrumental entre a última linha escolhida e a próxima | Faz parte do trecho, até o `startMs` da próxima linha |
| Palavra de uma linha escolhida com `timeMs` fora de `[A, B)` (chart feito à mão) | Não conta no trecho |
| Linhas com `startMs` fora de ordem (chart feito à mão) | `B` menor ou igual a `A` deixa o trecho vazio; o botão Começar fica desabilitado com o aviso "Este trecho não tem duração" |
| Velocidade 100% | Igual à partida normal, só que em loop |
| Contagem de entrada antes de 0 ms (trecho começando em 0) | Silêncio, como na partida normal; os cliques do metrônomo seguem a regra do jogo |

## Comportamento de erro

- Chart sem linhas: Treinar desabilitado com aviso (CA-1).
- Trecho sem duração: Começar desabilitado com aviso (casos-limite).
- Nada é salvo, então não há falha de gravação.

## Permissões

**Não se aplica.**

## Decisões

| Decisão | Origem |
|---------|--------|
| Trecho escolhido por linhas da letra | dev |
| Loop automático, com o resultado de cada volta | dev |
| O tom cai junto com a velocidade | dev |
| Janelas de julgamento em tempo real | dev |
| Velocidades 50%, 70%, 85% e 100% (as do conceito) | dev |
| Botão Treinar na tela inicial, com tela própria de escolha | dev |
| O trecho vai do `startMs` da linha inicial ao `startMs` da linha seguinte à final, incluindo o instrumental entre elas | dev |
| Velocidade começa em 70%; linhas começam em 1 até 1 | dev |
| A pista mantém a velocidade de leitura (inputs mais espaçados), em vez de mesma distância andando mais devagar | dev |
| A volta termina 100 ms reais depois de `B`, para o último input poder ser julgado | dev |
| Combo zera a cada volta | dev |
| Resultado da volta anterior aparece durante a contagem; HUD mostra velocidade, volta e melhor acurácia | dev |
| Trocar velocidade só pela tela de treino (Pausa → Trocar trecho) | dev |
| Nada do treino fica salvo | dev |
| Metrônomo do jogo vale no treino, desacelerado junto | dev |

## Tabela CA → teste(s)

Testes em `src/core/training.test.ts`.

| CA | Teste(s) |
|----|----------|
| CA-1 | `botão Treinar` › `habilita com Jogar habilitado e um chart com linhas`; `não habilita quando Jogar não habilita`; `fica desabilitado com aviso num chart sem linhas de letra` |
| CA-2 | `tela de treino` › `lista as linhas com número, texto e início em m:ss`; `começa da linha 1 até a linha 1, a 70%, entre as velocidades 50, 70, 85 e 100%`; `ajusta as linhas escolhidas: %s` (4 casos) |
| CA-3 | `trecho` › `vai do início da linha inicial ao início da seguinte à final: %s` (3 casos); `conta só as palavras e notas com tempo dentro do trecho`; `não conta a palavra de uma linha escolhida que cai fora do trecho`; `não tem duração quando as linhas estão fora de ordem` |
| CA-4 | `velocidade` › `leva um input em A + 1000 à linha de acerto 2000 ms depois de A tocar, a 50%`; `julga em tempo real: a 50%, 80 ms depois do input é Good e 40 ms é Perfect`; `desacelera o metrônomo junto com a música` |
| CA-5 | `volta` › `termina 100 ms reais depois do fim do trecho, a 100%`; `… a 50%`; `termina no fim do áudio quando o trecho vai até ele` |
| CA-6 | `resultado das voltas` › `mostra a melhor acurácia entre as voltas terminadas`; `não tem melhor acurácia antes da primeira volta terminar` |
| CA-7 | *sem teste automatizado* (ver abaixo) |

**Sem teste automatizado (verificação manual no navegador):**
- CA-7 (menu de pausa do treino): é fluxo de tela.
- CA-4, o áudio tocando a `v` da velocidade e com o tom mais grave: depende do áudio do navegador. A lógica de tempos está testada.
- CA-5, encadear a próxima volta do zero, sem a tela de resultado: fluxo de tela. O fim da volta está testado.
- CA-6, a exibição do resultado da volta anterior na contagem e do HUD: tela. A melhor acurácia está testada.
- CA-1 e CA-2, os botões, a lista e os seletores na tela: a lógica deles está testada.
