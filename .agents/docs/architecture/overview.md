# Arquitetura

## Objetivo

Mostrar como o código está organizado, onde mora cada regra e quais invariantes
mantêm o jogo sincronizado com o áudio.

## Audiência

- **Devs**: onde mexer para mudar uma regra ou uma tela.
- **Agentes de IA**: a fronteira entre lógica testável e interface.

---

## Camadas

```
src/
├── core/                 lógica pura, sem DOM nem áudio: toda regra de negócio
│   ├── *.ts              formato do chart, julgamento, relógio, offset, metrônomo, treino, calibração, tema
│   ├── visual/           efeitos visuais: formato, trechos, reação, geometria, limite de flashes, presets
│   └── editor/           rascunho, passadas de gravação, edição, histórico, exportação
├── components/
│   ├── ui/               peças visuais reutilizáveis, sem regra de jogo
│   ├── game/             pista horizontal, efeitos visuais, progresso, feedback de julgamento
│   ├── editor/           timeline, lista de palavras e área Visual do editor
│   └── screens/          telas: ligam core/ aos componentes e ao áudio
├── platform.ts           AudioContext único, analisador de áudio, localStorage, clique de metrônomo, download
└── App.vue               navegação entre telas e estado compartilhado
```

- **A regra fica em `core/`.** As telas só traduzem eventos (teclado, mouse,
  áudio) em chamadas a `core/` e desenham o resultado. Tudo em `core/` tem
  teste em Vitest. Tela e áudio são verificados à mão.
- **Funções puras e imutáveis no editor.** Toda operação sobre o rascunho
  devolve um rascunho novo. É isso que permite desfazer guardando os estados
  num `History`.

## Tempo e sincronização

- O relógio é `AudioContext.currentTime`. `GameClock`
  ([`clock.ts`](../../../src/core/clock.ts)) converte esse relógio em tempo de
  jogo, com 1500 ms de contagem antes da posição inicial do áudio.
- O áudio toca por `AudioBufferSourceNode`, agendado para `t0 + 1,5 s`. Assim
  o tempo de jogo e o áudio partem do mesmo instante do `AudioContext`.
- A pausa suspende o `AudioContext` e congela o `GameClock`. Como
  `currentTime` não avança suspenso, áudio e relógio continuam juntos.
- Todo toque é julgado em `tempo de jogo − offset` (`judgedTime`). O desenho
  da pista usa esse mesmo tempo: palavras e notas cruzam a linha de acerto no
  instante em que o jogador deve apertar.
- O editor usa `Transport` ([`editor/transport.ts`](../../../src/core/editor/transport.ts))
  para tocar e buscar, e `GameClock` durante as passadas de gravação.
- Os efeitos visuais usam o mesmo tempo da pista. O `AnalyserNode` é um desvio da
  música: o caminho dela até a saída não passa por ele.

## Navegação

`App.vue` guarda os arquivos carregados, as preferências do jogador e a sessão do editor, e troca
de tela:

```
setup ──► game ──► results
  │  └──► calibration
  └──► (editor-start) ──► editor ──► game (teste do cursor) ──► results ──► editor
```

A sessão do editor (histórico, cursor, zoom) sobrevive à ida e volta do
teste do cursor.

---

## Referências

- Navegação: [`src/App.vue`](../../../src/App.vue)
- Relógio: [`src/core/clock.ts`](../../../src/core/clock.ts)
- Offset: [`src/core/offset.ts`](../../../src/core/offset.ts)
- Plataforma: [`src/platform.ts`](../../../src/platform.ts)
- Tela de jogo: [`src/components/screens/GameScreen.vue`](../../../src/components/screens/GameScreen.vue)
- Tela do editor: [`src/components/screens/EditorScreen.vue`](../../../src/components/screens/EditorScreen.vue)
