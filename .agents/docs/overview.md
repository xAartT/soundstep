# soundstep: visão geral

## Objetivo

Apresentar o produto, a stack e os domínios num só arquivo, para quem chega
entender o escopo antes de ler `architecture/`, `guides/` e `specs/`.

## Audiência

- **Devs**: manutenção e evolução do protótipo.
- **Agentes de IA**: cada arquivo tem Objetivo e Audiência no topo e Referências
  para o código no fim.

## O que é o soundstep

É um protótipo local de jogo de ritmo para navegador, feito para validar se a
mecânica central é divertida. O jogador acompanha uma música em duas camadas:

- **vocal**: aperta a inicial de cada palavra cantada. As palavras correm da
  direita para a esquerda numa pista horizontal, em branco, com só a letra da
  tecla destacada;
- **instrumental**: aperta as teclas `1`–`7`, rotuladas como as notas C a B,
  cujas notas correm em sete linhas abaixo da letra.

Tudo chega à mesma linha de acerto, no extremo esquerdo da pista.

A música é um arquivo de áudio local do jogador, e o jogo julga o timing de cada toque.
Um editor embutido cria charts: o jogador cola a letra, grava as camadas
tocando por cima da música, ajusta tudo numa timeline e exporta o JSON. Cada
mapa pode ter efeitos visuais próprios, que reagem à música e ao jogo.

Não há backend, contas nem catálogo: o áudio e o chart são arquivos locais. A
visão completa do produto, que vai além do protótipo, está em
[`material/concept.md`](../../material/concept.md).

## Stack

- **UI**: Vue 3 + TypeScript, com build pelo Vite ([`src/`](../../src/)).
- **Desenho do jogo, dos efeitos e da timeline**: Canvas 2D.
- **Áudio e relógio**: Web Audio API. `AudioContext.currentTime` é o relógio do jogo.
- **Persistência**: `localStorage` (offset de latência, metrônomo do jogo, efeitos visuais e rascunho do editor).
- **Testes**: Vitest, só sobre a lógica pura em [`src/core/`](../../src/core/).
- **Fontes**: Shrikhand e Atkinson Hyperlegible, pelo Google Fonts
  ([`index.html`](../../index.html)).

## Domínios

| Domínio | Foco | Doc |
| --- | --- | --- |
| Formato do chart | JSON v1, validação, regras da tecla vocal | [`specs/chart-format.md`](./specs/chart-format.md) |
| Gameplay | Carregar arquivos, jogar, julgar, calibrar, resultado, Modo Treino | [`specs/gameplay.md`](./specs/gameplay.md) |
| Editor de charts | Letra, gravação por camada, timeline, exportação, teste | [`specs/chart-editor.md`](./specs/chart-editor.md) |
| Efeitos visuais | Camadas do mapa, trechos, reação, limites, preferência do jogador, área Visual | [`specs/visual-effects.md`](./specs/visual-effects.md) |

## Glossário

| Termo | Significado |
| --- | --- |
| Chart | Interpretação jogável de uma música: palavras com tempo e notas com tempo |
| Input | Um momento que o jogador precisa acertar: uma palavra vocal ou uma nota |
| Tecla vocal | Letra `a`–`z` derivada do texto da palavra |
| Coluna (lane) | Tecla `1`–`7` de uma nota |
| Offset | Latência do jogador em ms, descontada de cada toque |
| Toque perdido | Tecla de jogo apertada sem input correspondente na janela |
| Rascunho | Versão editável do chart no editor, que admite palavras sem tempo |
| Passada | Uma gravação de uma camada (vocal ou notas) a partir do cursor |
| Tempo | Andamento opcional do chart: BPM, início do compasso 1 e fórmula de compasso |
| Trecho / volta | No Modo Treino, as linhas escolhidas da letra e cada repetição delas em loop |
| Camada (visual) | Um efeito visual do mapa, com a fonte a que reage, a cor e os controles |
| Trecho (visual) | Parte da música em que uma camada visual aparece; sem nenhum, ela vale para a música toda |
| Grade / encaixe | Subdivisão do compasso (1/4, 1/8, 1/16, 1/8T) para a qual o editor leva os tempos quando há BPM |

## Paleta

O tema usa só cinco cores (`#FFAB03`, `#FC7F03`, `#FC3903`, `#D1024E`,
`#A6026C`) e dois neutros (fundo `#1A0D16`, texto `#F5EDE6`). Todas são
definidas em [`src/core/theme.ts`](../../src/core/theme.ts) e chegam aos
componentes como variáveis CSS. Um teste reprova cor declarada fora desse
arquivo.

## Referências

- Lógica pura: [`src/core/`](../../src/core/)
- Componentes: [`src/components/`](../../src/components/)
- Conceito do produto: [`material/concept.md`](../../material/concept.md)
