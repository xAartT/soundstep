# Efeitos visuais

## Objetivo

Descrever os efeitos visuais de cada mapa: o campo `visual` do chart, como as
camadas reagem e em que trechos da música aparecem, os limites de leitura e de
flashes, a preferência do jogador e a área Visual do editor.

## Audiência

- **Devs** que mudam efeitos, a partida ou o editor.
- **Agentes de IA** que geram charts com `visual`.

---

## Camadas

O criador monta o visual, que vai no chart:

```json
"visual": {
  "layers": [
    {
      "type": "particles", "reactTo": "bass", "color": "amber",
      "intensity": 60, "speed": 50, "scale": 40, "opacity": 80, "sensitivity": 50,
      "clips": [{ "startMs": 32000, "endMs": 48000, "fadeInMs": 300, "fadeOutMs": 0 }]
    }
  ]
}
```

- De 0 a 16 camadas, com no máximo 6 ativas ao mesmo tempo. Podem repetir o
  tipo, e a primeira fica mais ao fundo.
- Só `clips` é opcional ([Trechos](#trechos)). Os controles numéricos são
  inteiros de 0 a 100.
- **`color`**: `amber`, `orange`, `flame`, `crimson` ou `plum`, as cinco cores
  da paleta do jogo.
- **`type`** define o desenho e o que cada controle faz:

| `type` | Desenho | Energia | `speed` | `scale` |
| --- | --- | --- | --- | --- |
| `gradient` | cor que sobe da base da tela e some | força da cor | ondulação da altura | altura |
| `spectrum` | 48 barras na base, do grave ao agudo, que sempre seguem o áudio | altura das barras | não usa | largura das barras |
| `particles` | pontos que sobem, no máximo 120 por camada | quantidade e brilho | velocidade da subida | tamanho |
| `light` | brilho radial | força do brilho | movimento do centro | raio |

## Trechos

`clips` diz em que partes da música a camada aparece. Sem ele, ou com a lista
vazia, ela vale para a música toda. Os controles são da camada, iguais em todos
os trechos dela.

- `startMs` é um número ≥ 0, e `endMs` é ao menos 100 ms maior.
- `fadeInMs` e `fadeOutMs` são a entrada e a saída suaves, de 0 a 5000 ms; 0 é
  corte seco.
- Os quatro campos são obrigatórios. Os trechos ficam em ordem de tempo e não se
  sobrepõem, mas podem encostar.
- No limite de 6 ativas, uma camada sem trechos conta o tempo todo, e trechos
  que só encostam não contam juntos.
- Um trecho pode passar do fim do áudio.

A **presença** da camada no instante `t` é 0 fora dos trechos. Dentro de
`[startMs, endMs)`, é o menor valor entre 1, `(t − startMs) / fadeInMs` e
`(endMs − t) / fadeOutMs`, ignorando o que tiver duração 0. Como depende só de
`t`, começar no meio de um trecho já mostra a camada como ela estaria ali.

No Modo Treino, os tempos do trecho são divididos pela velocidade. Os trechos
fora da volta continuam na camada, porque sem nenhum ela valeria para a música
toda.

## Reação

**`reactTo`** escolhe a fonte, que produz um nível de 0 a 1:

| Fonte | Nível |
| --- | --- |
| `none` | sem reação |
| `bass` / `mid` / `treble` | média do espectro em 20–250 / 250–4000 / 4000–16000 Hz |
| `volume` | `min(1, 3 × RMS)` |
| `beat` | 1 no tempo 1 do compasso e 0,7 nos outros; cai até 0 em 300 ms, ou na duração do tempo se for menor. Sem `tempo` no chart, 0 |
| `hit` | 1 no Perfect e 0,6 no Good; cai até 0 em 300 ms |
| `miss` | 1 no Miss ou toque perdido; cai até 0 em 300 ms |
| `combo` | `min(1, combo / 50)` |

Pulsos próximos não somam: vale o maior.

A energia da camada é `intensity/100 × (base + (1 − base) × r)`, com
`r = min(1, nível × sensitivity / 50)` e `base` 0 na luz e 0,3 nos outros
efeitos. Com `none`, é `intensity / 100`. O resultado é multiplicado pela
[presença](#trechos) da camada.

- **Animação:** as posições dependem só do tempo de jogo, sem estado nem
  aleatoriedade entre quadros. `speed` 50 é a velocidade normal, 100 o dobro e 0
  parado. Na pausa, os efeitos congelam.
- **Áudio analisado:** só a música passa pelo `AnalyserNode`. Os cliques do
  metrônomo vão direto para a saída.

## Limites

- **Leitura da pista:** os efeitos ocupam a tela inteira, atrás de tudo. Pista,
  HUD e progresso ficam sobre um fundo que deixa passar 30% deles
  (`EFFECTS_BEHIND_LANE`). Acima disso, as notas laranja perdem o contraste de
  3:1 sobre uma camada âmbar.
- **Flashes:** gradiente e luz, que cobrem áreas grandes, dividem um
  `FlashLimiter`. A energia deles só sobe rápido em janelas de 100 ms, com ao
  menos 334 ms entre inícios (no máximo 3 por segundo). Fora delas, sobe até 0,3
  por segundo. Cair é livre. A presença entra antes do limite, então um corte
  seco também obedece a ele. Vale na partida e na prévia e não pode ser
  desligado. Um efeito novo que cubra a tela precisa passar por ele.
- **Falha:** um erro ao desenhar desliga os efeitos até o fim da partida, e o
  jogo continua.

## Preferência do jogador

O seletor **Efeitos visuais** da tela inicial fica salvo em `localStorage`
(`soundstep.effects`) e vale na partida, no Modo Treino e no Testar do cursor:

- **Completos** (`full`): como o criador montou;
- **Reduzidos** (`reduced`): só gradiente e partículas, nos mesmos trechos, sem
  reação e com metade da velocidade e da opacidade;
- **Desligados** (`off`): nenhum efeito.

Sem valor salvo válido, vale Reduzidos se o sistema pede menos movimento
(`prefers-reduced-motion`); senão, Completos.

## Área Visual do editor

- **Presets:** Brasa, Pulso, Espectro e Palco. Aplicar um troca todas as
  camadas, com os trechos delas, sem confirmação.
- **Camadas:** adicionar (entra na frente), remover, mudar a ordem e ajustar.
  Cada ação é um passo de desfazer, e arrastar um controle conta como um só, ao
  soltar. Com 16 camadas, **Adicionar** fica desabilitado.
- **Camada nova:** vale para a música toda. Se isso passar de 6 ao mesmo tempo,
  nasce com um trecho no cursor; se ainda passar, é recusada.
- **Trechos:** **Criar trecho no cursor**, ou direto na timeline
  ([`chart-editor.md`](./chart-editor.md#trechos-de-efeitos)). Com um trecho
  selecionado, a camada mostra início, fim e os controles **Entrada** e
  **Saída** (0 a 5000 ms, de 50 em 50).
- **Prévia:** mostra os efeitos na posição do cursor, sempre no modo Completos,
  e simula um jogador que faz Perfect em tudo. O erro só aparece no Testar do
  cursor.
- **Fora de trecho:** uma camada sem presença na posição do cursor mostra "Não
  aparece neste ponto da música".
- **Sem BPM:** uma camada que reage à batida mostra "Sem BPM, esta camada não
  reage à batida".
- Durante a gravação, a área fica desabilitada.

---

## Referências

- Formato e validação: [`src/core/visual/format.ts`](../../../src/core/visual/format.ts)
- Edição dos trechos: [`src/core/visual/clips.ts`](../../../src/core/visual/clips.ts)
- Limites das camadas e dos trechos: [`src/core/visual/limits.ts`](../../../src/core/visual/limits.ts)
- Níveis, presença e energia: [`src/core/visual/reaction.ts`](../../../src/core/visual/reaction.ts)
- Geometria de cada efeito: [`src/core/visual/scene.ts`](../../../src/core/visual/scene.ts)
- Limite de flashes: [`src/core/visual/flash.ts`](../../../src/core/visual/flash.ts)
- Fundo da pista: [`src/core/visual/backdrop.ts`](../../../src/core/visual/backdrop.ts)
- Preferência: [`src/core/visual/preference.ts`](../../../src/core/visual/preference.ts)
- Presets: [`src/core/visual/presets.ts`](../../../src/core/visual/presets.ts)
- Edição e prévia: [`src/core/visual/edit.ts`](../../../src/core/visual/edit.ts), [`src/core/visual/preview.ts`](../../../src/core/visual/preview.ts)
- Desenho: [`src/components/game/EffectsCanvas.vue`](../../../src/components/game/EffectsCanvas.vue)
- Área Visual: [`src/components/editor/VisualPanel.vue`](../../../src/components/editor/VisualPanel.vue)
