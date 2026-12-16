# Formato do chart (v1)

## Objetivo

Definir o JSON que o jogo lê e o editor exporta, e as regras de validação.

## Audiência

- **Devs** que mexem no jogo, no editor ou escrevem charts à mão.
- **Agentes de IA** que geram ou validam charts.

---

## Estrutura

```json
{
  "formatVersion": 1,
  "meta": { "title": "…", "artist": "…", "creator": "…" },
  "tempo": { "bpm": 128, "firstBeatMs": 350, "beatsPerBar": 4, "beatUnit": 4 },
  "visual": { "layers": [] },
  "lines": [
    {
      "startMs": 0,
      "words": [
        { "text": "Oh,", "input": true, "timeMs": 1200 },
        { "text": "the", "input": false }
      ]
    }
  ],
  "notes": [{ "lane": 1, "timeMs": 2000 }]
}
```

- **Tempos** em ms a partir do início do áudio, com número ≥ 0.
- **`lines[].startMs`**: início da linha. É obrigatório no formato e calculado
  pelo editor. A partida não o usa; o Modo Treino o usa para delimitar o trecho
  ([`gameplay.md`](./gameplay.md#modo-treino)).
- **`words[].input`**:
  - `true` faz a palavra gerar um input vocal em `timeMs`, que nesse caso é obrigatório;
  - `false` só mostra a palavra, e `timeMs` é ignorado.
- **`notes[].lane`**: inteiro de 1 a 7, que é a tecla da nota.
- **`meta`** é opcional, e cada campo dele também.
- **`tempo`** é opcional. Com ele, o andamento é constante:
  - `bpm` em semínimas por minuto, de 20 a 400, aceitando decimais;
  - `firstBeatMs` (≥ 0) é onde cai o tempo 1 do compasso 1;
  - a fórmula é `beatsPerBar/beatUnit` (inteiro de 1 a 16 / 2, 4, 8 ou 16).

  O jogo usa o tempo para desenhar a grade, e o editor, para encaixar
  ([`chart-editor.md`](./chart-editor.md)).
- **`visual`** é opcional e traz as camadas de efeitos visuais do mapa
  ([`visual-effects.md`](./visual-effects.md#camadas)). Sem ele, ou sem camadas,
  o mapa não tem efeitos.

## Tecla vocal

A tecla de uma palavra de input é a primeira letra `a`–`z` do `text`, depois de
remover diacríticos e sempre em minúscula. Exemplos: `"Oh,"` → `o`, `"'cause"`
→ `c`, `"Ção"` → `c`. O chart não declara a tecla.

## Validação

O chart é rejeitado, com **todos** os erros listados de uma vez e cada um com o
caminho do campo (ex.: `lines[2].words[0].timeMs`), quando:

- não é JSON válido (erro único "JSON inválido");
- `formatVersion` ≠ 1;
- `lines` ou `notes` estão ausentes ou não são listas;
- `startMs` ou um `timeMs` obrigatório está ausente, não é numérico ou é negativo;
- `lane` não é inteiro de 1 a 7;
- `tempo` existe mas não é objeto, ou algum campo dele está fora da faixa
  (caminhos `tempo.bpm`, `tempo.firstBeatMs`, `tempo.beatsPerBar`, `tempo.beatUnit`);
- `visual` existe mas está fora do formato, tem mais de 16 camadas ou mais de 6
  ativas ao mesmo tempo (caminhos `visual`, `visual.layers`,
  `visual.layers[1].color`, `visual.layers[0].clips[1].endMs`…). Um trecho fora
  de ordem ou sobreposto ao anterior é apontado pelo próprio trecho
  (`visual.layers[0].clips[1]`);
- `input` não é booleano;
- uma palavra de input não tem nenhuma letra;
- há dois inputs de mesma tecla no mesmo `timeMs` (acordes em colunas
  diferentes e letra + número no mesmo instante são válidos);
- não há nenhum input.

Com o áudio carregado, há mais uma checagem: um input com `timeMs` maior que a
duração do áudio é erro, apontado pelo caminho do campo.

---

## Referências

- Parser e validação: [`src/core/chart.ts`](../../../src/core/chart.ts)
- Validação de `visual`: [`src/core/visual/format.ts`](../../../src/core/visual/format.ts)
- Tecla vocal: [`src/core/vocalKey.ts`](../../../src/core/vocalKey.ts)
- Tipos: [`src/core/types.ts`](../../../src/core/types.ts)
- Exemplo: [`examples/chart-exemplo.json`](../../../examples/chart-exemplo.json)
