# Editor de charts

## Objetivo

Descrever como o editor cria um chart a partir de uma música local: letra,
gravação por camada, edição na timeline, rascunho, teste e exportação.

## Audiência

- **Devs** que mudam o editor.
- **Agentes de IA** que precisam das regras de gravação e edição.

---

## Rascunho

O editor trabalha sobre um rascunho, igual ao chart mas com palavras que podem
estar **sem tempo** (`timeMs: null`) e sem `startMs` nas linhas. Os tempos são
inteiros em ms. O rascunho também guarda as camadas de efeitos (`visual`,
ausente sem efeitos), o `tempo` (ou `null`, sem BPM) e as
preferências da grade (`grid`: subdivisão e encaixe por camada). A grade fica
no rascunho, mas não vai para o chart.

- **Ao abrir:**
  - com um chart válido carregado, o rascunho começa dele, e os `startMs` são descartados;
  - sem chart, começa vazio.
- **Rascunho salvo:**
  - toda alteração salva o rascunho em `localStorage` (`soundstep.draft`), num único espaço;
  - se já houver um rascunho salvo, o editor pergunta antes se continua ou
    começa de novo, e começar de novo substitui o salvo;
  - se não der para salvar, aparece um aviso e a edição continua;
  - um rascunho salvo ilegível é ignorado;
  - um rascunho salvo sem `tempo` ou `grid` recebe os padrões (sem BPM; grade
    1/16, encaixe de notas e visual ligado, de voz desligado);
  - um `visual` salvo inválido é descartado, e o resto do rascunho é mantido.
- **Desfazer e refazer:** `Ctrl+Z` desfaz; `Ctrl+Shift+Z` ou `Ctrl+Y` refazem.
  Guarda 100 passos. Uma passada de gravação inteira conta como um passo só, e
  cada mudança de tempo, grade ou interruptor também. Uma alteração nova
  descarta o que poderia ser refeito.

## Letra

- **Aplicar letra:**
  - cada linha não vazia vira uma linha, e cada trecho separado por espaço vira uma palavra;
  - a palavra nasce como input se tiver letra;
  - todas as palavras nascem sem tempo;
  - se alguma palavra já tinha tempo, o editor pede confirmação, porque todos
    os tempos vocais são apagados (as notas não mudam).
- **Alternar input:** uma palavra sem letra não pode virar input. Uma palavra
  que deixa de ser input guarda o tempo no rascunho, mas sai sem `timeMs` na
  exportação.

## Gravação

Cada passada grava **uma** camada, vocal ou notas, a partir do cursor `P`:

- **Contagem e parada:** há uma contagem de 1500 ms e o áudio começa em `P`.
  A passada para com Esc, com Parar ou no fim do áudio, num instante `S`.
  Depois de parar, o cursor volta para `P`.
- **Tempo gravado:** `round(tempo bruto − offset)`. Toques antes de `P` são
  ignorados. As teclas seguem a classificação do jogo. Com BPM e o encaixe da
  camada ligado, cada toque vai para o ponto mais próximo da grade
  ([Tempo e grade](#tempo-e-grade)).
- **Passada vocal:**
  - exige ao menos uma palavra de input;
  - o ponteiro começa na primeira palavra de input sem tempo ou com tempo `≥ P`;
  - **qualquer** letra dá o tempo atual à palavra do ponteiro e avança para a
    próxima palavra de input, que aparece marcada na lista;
  - com encaixe, uma palavra nunca recebe tempo menor que a anterior, então a
    ordem se mantém;
  - sem mais palavras, os toques são ignorados com aviso;
  - ao parar, as palavras não alcançadas com tempo entre `P` e `S` ficam sem tempo.
- **Passada de notas:**
  - `1`–`7` criam notas, e uma nota repetida na passada (mesma coluna, mesmo
    ms, já depois do encaixe) é ignorada;
  - ao parar, as notas antigas com tempo entre `P` e `S` são removidas.

## Tempo e grade

Tudo nesta seção só vale com BPM informado. Sem BPM, não há grade, encaixe nem
metrônomo, e o editor funciona como descrito no resto do documento.

- **Barra de tempo:**
  - **BPM** (20 a 400, aceita vírgula decimal; vazio = sem BPM);
  - **Tap**: 4 toques ou mais preenchem o BPM com `60000 / mediana dos
    intervalos`, arredondado a 1 casa; um intervalo maior que 2 s recomeça a contagem;
  - **Compasso 1 em** (ms; vazio vale 0), com **Usar cursor**;
  - **Fórmula** `N/D` (N de 1 a 16, D = 2, 4, 8 ou 16; padrão 4/4).

  Um valor inválido não é aplicado, e o motivo aparece abaixo da barra.
- **Convenções:**
  - o BPM conta semínimas em qualquer fórmula (como nas DAWs): semínima = `60000 / BPM`;
  - o tempo do compasso dura `semínima × 4 / D` e o compasso, `N` tempos;
  - a grade é `1/4`, `1/8`, `1/16` (padrão) ou `1/8T`, com passo de
    `semínima × 4 / n`, ou `semínima / 3` na tercina;
  - a grade parte de `firstBeatMs`, o tempo 1 do compasso 1, e se estende
    antes dele (anacruse) até 0 ms.
- **Encaixe:**
  - leva ao ponto da grade mais próximo; num empate, ao mais tardio;
  - o resultado é arredondado a ms e nunca fica abaixo de 0;
  - liga e desliga por camada: **Encaixar notas** (padrão ligado), **Encaixar
    voz** (padrão desligado) e **Encaixar visual** (padrão ligado), que vale
    para os trechos de efeitos;
  - com o encaixe da camada ligado, encaixam a gravação, o arrasto, a nota
    criada por duplo clique, os trechos e o **Marcar no cursor**, e as setas andam um
    passo da grade (Shift: um compasso).
- **Encaixar na grade: Notas / Voz** encaixa de uma vez todos os inputs com
  tempo da camada, como um passo de desfazer. Notas que coincidem viram uma, e
  palavras mantêm a ordem. Mudar BPM, início ou fórmula **não** move nada
  sozinho.
- **Metrônomo:** clica em cada tempo, com acento no tempo 1 do compasso,
  enquanto toca ou grava. Na gravação, também toca durante a contagem.

## Visual

Abaixo da timeline, o editor alterna entre **Letra e seleção** e **Visual**, a
área que monta os efeitos do mapa
([`visual-effects.md`](./visual-effects.md#área-visual-do-editor)). Com a área
**Visual** aberta, a timeline também mostra as faixas de efeitos.

## Timeline e edição

- **Faixas:** régua, forma de onda (picos a cada 10 ms), trilha vocal (palavras
  com tempo) e 7 faixas de notas, com o agudo em cima como na pista do jogo
  (7 em cima, 1 embaixo). Zoom de 50, 100 ou 200 px/s.
- **Régua:** sem BPM, marca segundos. Com BPM, mostra os compassos numerados
  (linhas fortes), os tempos (médias) e as subdivisões da grade (fracas, só
  quando ficam a 6 px ou mais umas das outras).
- **Mouse:**
  - clicar em área vazia move o cursor;
  - durante a reprodução, a timeline acompanha o cursor;
  - clicar seleciona uma palavra ou nota; arrastar muda o tempo;
  - duplo clique numa faixa de notas cria uma nota.
- **Teclado:** `←`/`→` movem o selecionado ±10 ms (Shift: ±100 ms), ou um passo
  da grade com encaixe; sem seleção,
  movem o cursor ±1 s (Shift: ±5 s). `↑`/`↓` ou `1`–`7` mudam a coluna da nota.
  Delete apaga a nota ou tira o tempo da palavra. Espaço toca e pausa. Home volta a 0.
- **Limites e recusas:**
  - todo tempo fica entre 0 e a duração do áudio;
  - uma palavra não passa das vizinhas de input com tempo;
  - uma mudança que criaria duas notas na mesma coluna e no mesmo ms não acontece;
  - **Marcar no cursor** dá o tempo do cursor à palavra selecionada, e fora de
    ordem é recusada com "Fora de ordem: precisa ficar entre X ms e Y ms".

### Trechos de efeitos

Com a área **Visual** aberta, há uma faixa por camada abaixo das notas, na ordem
da lista. Cada trecho é um bloco na cor da camada, com a entrada e a saída
desenhadas; uma camada sem trechos mostra uma barra com "música toda".

- **Criar:** duplo clique numa área vazia da faixa, ou **Criar trecho no
  cursor**. O trecho dura 4 compassos, ou 4 s sem BPM, encurtado pelo próximo
  trecho ou pelo fim da música, e nasce com entrada e saída de 300 ms. Uma camada
  que valia para a música toda passa a aparecer só nele.
- **Ajustar:** arrastar o bloco move sem mudar a duração, e arrastar uma borda
  muda só aquele lado. `←`/`→` movem como nas notas. O trecho para nos vizinhos,
  em 0 e no fim da música, e nunca fica com menos de 100 ms.
- **Apagar:** Delete. Sem o último trecho, a camada volta a valer para a música
  toda.
- **Recusas:** "Não cabe um trecho aqui", sem espaço para 100 ms, e "No máximo 6
  camadas ao mesmo tempo", para qualquer edição que passe do limite, inclusive
  apagar.
- Cada ação é um passo de desfazer. Um arraste atualiza a timeline e a prévia na
  hora e conta como um passo só, ao soltar. Durante a gravação, nada disso
  responde.

## Início das linhas

O `startMs` de cada linha é calculado na exportação, porque o formato o exige
(e o Modo Treino delimita trechos por ele). `F` é o primeiro tempo de
input da linha e `Lant` é o último tempo de input de qualquer linha anterior:

- linha com tempo: `max(0, F − 1500, min(Lant + 200, F))`;
- linha sem tempo: `Lant + 200`, ou 0 se não houver `Lant`.

## Teste e exportação

- **Validação:** o rascunho passa pela mesma validação do jogo, incluindo a
  duração ([`chart-format.md`](./chart-format.md)). Os erros aparecem em lista,
  com o caminho do campo.
- **Palavras sem tempo:**
  - na exportação, não geram um erro por palavra, e sim uma única mensagem, a
    primeira da lista: `Falta o tempo de 1 palavra: "x" (linha n).` ou
    `Faltam tempos em N palavras, a partir de "x" (linha n).`, citando a
    primeira na ordem da letra; os outros erros vêm depois;
  - junto da mensagem aparece **Ir para a primeira palavra sem tempo**, que
    seleciona a palavra, escolhe a camada Vocal e põe o cursor 1 ms depois da
    palavra de input anterior com tempo (ou em 0), para que uma passada vocal
    comece exatamente nela.
- **Clique bloqueado:** um clique em Exportar ou Testar que é bloqueado mostra
  `Não dá para exportar ainda: veja o que falta abaixo.` (ou "testar") e rola
  até a lista de erros.
- **Exportar JSON:** baixa o chart v1 com indentação de 2 espaços em
  `<slug>.json`. O slug é o título sem acentos e em minúsculas, com o que não
  for `a-z0-9` trocado por `-` e sem `-` repetido nem nas pontas. Sem título,
  é `chart`. Sem camadas de efeitos, sai sem `visual`.
- **Testar do cursor:** joga o rascunho a partir do cursor
  ([`gameplay.md`](./gameplay.md)) e volta ao editor com o mesmo cursor e
  histórico. As palavras sem tempo ficam de fora do teste (como `input: false`),
  e só os outros erros bloqueiam. Ao voltar, o editor avisa
  `N palavras sem tempo ficaram de fora do teste.`

---

## Referências

- Rascunho e letra: [`src/core/editor/draft.ts`](../../../src/core/editor/draft.ts)
- Passadas: [`src/core/editor/recording.ts`](../../../src/core/editor/recording.ts)
- Edição: [`src/core/editor/edit.ts`](../../../src/core/editor/edit.ts)
- Histórico: [`src/core/editor/history.ts`](../../../src/core/editor/history.ts)
- Início das linhas: [`src/core/editor/lines.ts`](../../../src/core/editor/lines.ts)
- Exportação e chart do teste: [`src/core/editor/exporter.ts`](../../../src/core/editor/exporter.ts)
- Palavras sem tempo: [`src/core/editor/untimed.ts`](../../../src/core/editor/untimed.ts)
- Rascunho salvo: [`src/core/editor/storage.ts`](../../../src/core/editor/storage.ts)
- Transporte: [`src/core/editor/transport.ts`](../../../src/core/editor/transport.ts)
- Trechos de efeitos: [`src/core/visual/clips.ts`](../../../src/core/visual/clips.ts)
- Encaixe por camada: [`src/core/editor/grid.ts`](../../../src/core/editor/grid.ts)
- Cálculo da grade, tap tempo e metrônomo: [`src/core/tempo.ts`](../../../src/core/tempo.ts)
- Barra de tempo: [`src/components/editor/TempoPanel.vue`](../../../src/components/editor/TempoPanel.vue)
- Tela: [`src/components/screens/EditorScreen.vue`](../../../src/components/screens/EditorScreen.vue)
- Área Visual: [`src/components/editor/VisualPanel.vue`](../../../src/components/editor/VisualPanel.vue)
- Timeline: [`src/components/editor/Timeline.vue`](../../../src/components/editor/Timeline.vue)
