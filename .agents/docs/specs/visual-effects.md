# Efeitos visuais

## Objetivo

Descrever os efeitos visuais de cada mapa: o campo `visual` do chart, como as
camadas reagem, os limites de leitura e de flashes, a preferência do jogador e
a área Visual do editor.

## Audiência

- **Devs** que mudam efeitos, a partida ou o editor.
- **Agentes de IA** que geram charts com `visual`.

---

## Camadas

O criador monta o visual, que vai no chart e vale para a música toda:

```json
"visual": {
  "layers": [
    {
      "type": "particles", "reactTo": "bass", "color": "amber",
      "intensity": 60, "speed": 50, "scale": 40, "opacity": 80, "sensitivity": 50
    }
  ]
}
```

- De 0 a 6 camadas, que podem repetir o tipo. A primeira fica mais ao fundo.
- Todos os campos da camada são obrigatórios. Os controles numéricos são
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
efeitos. Com `none`, é `intensity / 100`.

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
  por segundo. Cair é livre. Vale na partida e na prévia e não pode ser
  desligado. Um efeito novo que cubra a tela precisa passar por ele.
- **Falha:** um erro ao desenhar desliga os efeitos até o fim da partida, e o
  jogo continua.

## Preferência do jogador

O seletor **Efeitos visuais** da tela inicial fica salvo em `localStorage`
(`soundstep.effects`) e vale na partida, no Modo Treino e no Testar do cursor:

- **Completos** (`full`): como o criador montou;
- **Reduzidos** (`reduced`): só gradiente e partículas, sem reação e com metade
  da velocidade e da opacidade;
- **Desligados** (`off`): nenhum efeito.

Sem valor salvo válido, vale Reduzidos se o sistema pede menos movimento
(`prefers-reduced-motion`); senão, Completos.

## Área Visual do editor

- **Presets:** Brasa, Pulso, Espectro e Palco. Aplicar um troca todas as
  camadas, sem confirmação.
- **Camadas:** adicionar (entra na frente), remover, mudar a ordem e ajustar.
  Cada ação é um passo de desfazer, e arrastar um controle conta como um só, ao
  soltar.
- **Prévia:** mostra os efeitos na posição do cursor, sempre no modo Completos,
  e simula um jogador que faz Perfect em tudo. O erro só aparece no Testar do
  cursor.
- **Sem BPM:** uma camada que reage à batida mostra "Sem BPM, esta camada não
  reage à batida".
- Durante a gravação, a área fica desabilitada.

---

## Referências

- Formato e validação: [`src/core/visual/format.ts`](../../../src/core/visual/format.ts)
- Níveis e energia: [`src/core/visual/reaction.ts`](../../../src/core/visual/reaction.ts)
- Geometria de cada efeito: [`src/core/visual/scene.ts`](../../../src/core/visual/scene.ts)
- Limite de flashes: [`src/core/visual/flash.ts`](../../../src/core/visual/flash.ts)
- Fundo da pista: [`src/core/visual/backdrop.ts`](../../../src/core/visual/backdrop.ts)
- Preferência: [`src/core/visual/preference.ts`](../../../src/core/visual/preference.ts)
- Presets: [`src/core/visual/presets.ts`](../../../src/core/visual/presets.ts)
- Edição e prévia: [`src/core/visual/edit.ts`](../../../src/core/visual/edit.ts), [`src/core/visual/preview.ts`](../../../src/core/visual/preview.ts)
- Desenho: [`src/components/game/EffectsCanvas.vue`](../../../src/components/game/EffectsCanvas.vue)
- Área Visual: [`src/components/editor/VisualPanel.vue`](../../../src/components/editor/VisualPanel.vue)
