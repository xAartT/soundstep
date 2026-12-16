# Spec — Efeitos visuais por mapa

> Spec efêmera (SDD). Fase atual: **3 — Implementação** (verde), aguardando o gate.

## Objetivo

Dar a cada mapa uma identidade visual própria. O criador monta os efeitos no editor, a partir de um preset ou camada por camada, e eles reagem à música e ao jogo durante a partida. O jogador pode reduzi-los ou desligá-los.

## Escopo

**Entra**

- Campo opcional `visual` no chart v1, com uma lista de camadas.
- Quatro efeitos: gradiente, espectro, partículas e luz.
- Reação a graves, médios, agudos, volume, batida, acerto, erro e combo.
- Quatro presets prontos.
- Área **Visual** no editor, com prévia.
- Preferência do jogador: Completos, Reduzidos ou Desligados.
- Limite de flashes e limite de interferência na leitura da pista.

**Fica de fora**

- Timeline de cenas: o visual vale para a música toda.
- Kaleidoscope, glitch, distorção e WebGL.
- Importar imagens, vídeos ou outros arquivos.
- Cores fora da paleta do jogo.
- Salvar ou compartilhar presets do criador.
- Mudar a preferência do jogador durante a partida.
- Efeitos fora da partida e da prévia (tela inicial, calibração, resultado).

## Critérios de aceite

### Formato

- **CA-1** — O chart aceita `visual` opcional, com `formatVersion` ainda 1:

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

  - `type`: `gradient`, `spectrum`, `particles` ou `light`;
  - `reactTo`: `none`, `bass`, `mid`, `treble`, `volume`, `beat`, `hit`, `miss` ou `combo`;
  - `color`: `amber`, `orange`, `flame`, `crimson` ou `plum`;
  - `intensity`, `speed`, `scale`, `opacity` e `sensitivity`: inteiros de 0 a 100;
  - todos os campos da camada são obrigatórios;
  - de 0 a 6 camadas, que podem repetir o tipo. A primeira fica mais ao fundo.
- **CA-2** — Um chart sem `visual` continua válido e é jogado sem efeitos, com o visual atual.
- **CA-3** — `visual` fora do formato rejeita o chart, com todos os erros listados e o caminho de cada campo (ex.: `visual.layers[1].color`). Mais de 6 camadas é um erro em `visual.layers`.

### Reação

- **CA-4** — Cada fonte produz um nível de 0 a 1:

  | Fonte | Nível |
  |-------|-------|
  | `bass` / `mid` / `treble` | média do espectro em 20–250 Hz / 250–4000 Hz / 4000–16000 Hz |
  | `volume` | `min(1, 3 × RMS)` do áudio que está tocando |
  | `beat` | no tempo 1 do compasso, 1; nos outros tempos, 0,7; cai em linha reta até 0 em 300 ms, ou na duração do tempo se for menor. Sem `tempo` no chart, 0 |
  | `hit` | Perfect, 1; Good, 0,6; cai em linha reta até 0 em 300 ms |
  | `miss` | Miss ou toque perdido, 1; cai em linha reta até 0 em 300 ms |
  | `combo` | `min(1, combo / 50)` |

  O clique do metrônomo não entra na análise do áudio.
- **CA-5** — A energia da camada combina o nível com os controles:
  - `r = min(1, nível × sensitivity / 50)`, então a sensibilidade 50 não altera o nível e a 0 anula a reação;
  - `energia = intensity / 100 × (base + (1 − base) × r)`, com `base` 0 na luz e 0,3 nos outros efeitos;
  - com `reactTo: none`, `energia = intensity / 100`.
  - Exemplo: partículas com intensidade 60, sensibilidade 50 e nível 0,5 têm energia `0,6 × 0,65 = 0,39`.
- **CA-6** — A animação depende só do tempo de jogo: o mesmo instante, com os mesmos níveis, desenha o mesmo quadro. `speed` 50 é a velocidade normal, 100 é o dobro e 0 é parado. Na pausa, os efeitos congelam.

### Efeitos

- **CA-7** — Cada efeito usa a cor e a opacidade da camada, e os outros controles assim:

  | Efeito | Desenho | Energia | Velocidade | Escala |
  |--------|---------|---------|------------|--------|
  | Gradiente | cor que sobe da base da tela e some | força da cor | ondulação da altura | altura alcançada |
  | Espectro | 48 barras na base, do grave ao agudo, que sempre seguem o áudio | altura das barras | não usa | largura das barras |
  | Partículas | pontos que sobem, no máximo 120 por camada | quantidade e brilho | velocidade da subida | tamanho |
  | Luz | brilho radial | força do brilho | movimento do centro | raio |

### Legibilidade e segurança

- **CA-8** — Os efeitos ocupam a tela inteira do jogo, atrás de tudo. A pista, o HUD e o progresso ficam sobre um fundo que deixa passar no máximo 30% dos efeitos. No pior caso (âmbar a 100% atrás), o contraste com esse fundo é de ao menos:
  - 4,5:1 no texto branco e na letra âmbar da tecla;
  - 3:1 nas notas laranja.
- **CA-9** — Gradiente e luz, que cobrem áreas grandes, compartilham um limite de flashes:
  - a energia deles só sobe rápido em janelas de 100 ms, com ao menos 334 ms entre o início de uma janela e o da próxima, o que dá no máximo 3 flashes por segundo;
  - fora da janela, a energia sobe no máximo 0,3 por segundo. Cair é sempre livre.
  - O limite vale para todas as camadas juntas, na partida e na prévia, e não pode ser desligado.

### Jogador

- **CA-10** — A tela inicial tem **Efeitos visuais**, salvo em `localStorage` (`soundstep.effects`):
  - **Completos** (`full`): como o criador montou;
  - **Reduzidos** (`reduced`): só gradiente e partículas, sem reação (como `reactTo: none`), com metade da velocidade e metade da opacidade;
  - **Desligados** (`off`): nenhum efeito, com o visual atual.
  - Com valor ausente ou inválido, vale Reduzidos se o sistema pede menos movimento (`prefers-reduced-motion`); senão, Completos.
  - Vale na partida, no Modo Treino e no Testar do cursor.
- **CA-11** — No Modo Treino, os efeitos acompanham a música desacelerada: a batida segue o tempo da volta, e acerto, erro e combo recomeçam a cada volta.

### Editor

- **CA-12** — O rascunho guarda as camadas:
  - abrir um chart com `visual` traz as camadas dele, e sem `visual` começa sem nenhuma;
  - a exportação e o Testar do cursor levam as camadas; sem camadas, o JSON sai sem `visual`;
  - um rascunho salvo sem `visual`, ou com `visual` inválido, abre sem camadas e mantém todo o resto.
- **CA-13** — A área **Visual** permite:
  - aplicar um preset, que substitui todas as camadas;
  - adicionar uma camada, que entra na frente com `reactTo` volume, cor âmbar, opacidade 80 e os outros controles em 50; com 6 camadas, **Adicionar** fica desabilitado;
  - remover uma camada, mudar a ordem e ajustar cada controle.
  - Cada uma dessas ações é um passo de desfazer. Arrastar um controle atualiza a prévia na hora e conta como um passo só, ao soltar.
  - Durante a gravação, a área fica desabilitada.
- **CA-14** — Presets, do fundo para a frente (I = intensidade, V = velocidade, E = escala, O = opacidade, S = sensibilidade):

  | Preset | Camadas |
  |--------|---------|
  | Brasa | gradiente `flame`, volume, I60 V30 E60 O70 S50 · partículas `amber`, graves, I60 V50 E40 O80 S60 |
  | Pulso | gradiente `plum`, nenhuma, I50 V20 E80 O70 S50 · luz `crimson`, batida, I70 V20 E60 O80 S50 |
  | Espectro | gradiente `plum`, volume, I50 V30 E50 O60 S50 · espectro `orange`, nenhuma, I80 V50 E60 O90 S50 |
  | Palco | gradiente `crimson`, combo, I70 V30 E70 O70 S50 · partículas `orange`, agudos, I50 V60 E30 O80 S60 · luz `amber`, acerto, I60 V0 E50 O70 S50 |

- **CA-15** — A prévia mostra os efeitos na posição do cursor e anima enquanto a música toca:
  - usa sempre o modo Completos, com o limite de flashes;
  - simula um jogador que faz Perfect em todos os inputs, para mostrar acerto e combo; o erro só aparece no Testar do cursor;
  - uma camada que reage à batida num rascunho sem BPM mostra "Sem BPM, esta camada não reage à batida".

## Casos-limite

| Caso | Comportamento |
|------|---------------|
| `visual` com `layers` vazio | Válido; igual a não ter `visual` |
| Contagem de entrada | Efeitos já aparecem; o áudio está em silêncio e a batida segue a grade estendida para trás, como o metrônomo |
| Dois acertos em menos de 300 ms | O nível é o maior entre os dois, sem somar |
| Janela redimensionada durante a partida | O desenho se adapta ao tamanho novo |
| Chart com `visual` aberto numa versão antiga do jogo | Joga sem efeitos, porque o campo é ignorado |
| Reduzidos num mapa só com espectro e luz | Nenhum efeito aparece |

## Comportamento de erro

- `visual` inválido no arquivo: o chart é rejeitado com a lista de erros (CA-3).
- `visual` inválido no rascunho salvo: só o visual é descartado (CA-12).
- Falha ao desenhar ou ao analisar o áudio: os efeitos se desligam até o fim da partida, e o jogo continua sem interrupção.
- Preferência que não pode ser salva: vale só na sessão.

## Permissões

**Não se aplica.** Não há contas: quem tem o arquivo do chart pode editá-lo.

## Decisões

| Decisão | Origem |
|---------|--------|
| O criador personaliza, o visual vai no JSON do mapa, e o jogador só reduz ou desliga | dev |
| v1 com presets e camadas ajustáveis para a música toda, sem timeline de cenas | dev |
| Efeitos: gradiente, espectro, partículas e luz | dev |
| Fontes: graves, médios, agudos, volume, batida, acerto, erro e combo | dev |
| Canvas 2D, sem dependência nova | dev |
| Controles: intensidade, velocidade, escala, cor, opacidade e sensibilidade | dev |
| Só as cinco cores da paleta | dev |
| Limite de flashes desde a v1 | dev |
| `visual` opcional, com os charts atuais ainda válidos | dev |
| D1 — `visual` inválido rejeita o chart inteiro, como os outros campos | dev |
| D2 — Até 6 camadas, podendo repetir o tipo | dev |
| D3 — Fórmulas, faixas de frequência e durações da reação (CA-4 e CA-5) | dev |
| D4 — Efeitos na tela inteira, com no máximo 30% passando atrás da pista | dev |
| D5 — Regra do limite de flashes: janelas de 100 ms a cada 334 ms, só em gradiente e luz | dev |
| D6 — O que o modo Reduzidos faz, e ele ser o padrão com `prefers-reduced-motion` | dev |
| D7 — Preferência só na tela inicial, sem controle na pausa | dev |
| D8 — Nomes e composição dos quatro presets | dev |
| D9 — Preset substitui as camadas sem pedir confirmação, porque dá para desfazer | dev |
| D10 — A prévia simula acertos perfeitos e ignora a preferência do jogador | dev |
| D11 — Falha nos efeitos os desliga até o fim da partida, sem aviso | dev |
| D12 — Reduzidos também corta a opacidade pela metade, para não ficar mais forte que Completos | dev |

## Tabela CA → teste(s)

Testes novos em `src/core/visual/`.

| CA | Teste(s) |
|----|----------|
| CA-1 | `format.test.ts` › `visual no chart` › `lê as camadas na ordem do arquivo, podendo repetir o tipo` |
| CA-2 | `preference.test.ts` › `camadas da partida` › `um mapa sem visual não tem efeitos`; os charts sem `visual` de `src/core/chart.test.ts` (já existentes) |
| CA-3 | `format.test.ts` › `visual no chart` › `rejeita o chart e aponta o campo: %s` (12 casos) |
| CA-4 | `reaction.test.ts` › `níveis das fontes` (6 testes, 24 casos) |
| CA-5 | `reaction.test.ts` › `energia da camada` › `%s` (9 casos) |
| CA-6 | `scene.test.ts` › `animação: %s` › `repete o mesmo quadro no mesmo instante e muda com o tempo`; `anda no dobro da velocidade em 100 e para em 0` (gradiente, partículas e luz) |
| CA-7 | `scene.test.ts` › `efeitos` › `partículas sobem, crescem com a escala, aumentam com a energia e não passam de 120`; `gradiente e luz crescem com a escala e ganham força com a energia`; `espectro tem 48 barras do grave ao agudo, que seguem o áudio e a energia`; `a cor %s é a da paleta do jogo` (5 casos) |
| CA-8 | `scene.test.ts` › `leitura da pista sobre os efeitos` › `%s mantém o contraste com âmbar cheio atrás do fundo` (3 casos) |
| CA-9 | `flash.test.ts` › `limite de flashes` › `abre no máximo uma janela de subida rápida a cada 334 ms, somando todas as camadas`; `sobe na hora quando há janela, cai livremente e fora dela sobe no máximo 0,3 por segundo` |
| CA-10 | `preference.test.ts` › `preferência de efeitos` › `valor salvo %s com menos movimento %s vale %s` (7 casos); `salva a escolha, e uma falha ao salvar não interrompe`; `camadas da partida` › `completos usa todas as camadas e desligados, nenhuma`; `reduzidos mantém só gradiente e partículas, sem reação e com metade da velocidade e da opacidade` |
| CA-11 | `reaction.test.ts` › `efeitos no Modo Treino` › `mantém as camadas do mapa e segue a batida da música desacelerada` |
| CA-12 | `format.test.ts` › `visual no rascunho` › `traz as camadas do chart aberto`; `leva as camadas para o JSON exportado e para o teste do cursor, e omite visual sem camadas`; `descarta só o visual inválido de um rascunho salvo e mantém o resto` |
| CA-13 | `edit.test.ts` › `edição das camadas` › `adiciona na frente com os valores padrão, também num rascunho sem visual`; `para de adicionar com 6 camadas`; `%s sem alterar o rascunho anterior nem as notas` (5 casos) |
| CA-14 | `edit.test.ts` › `presets` › `traz Brasa, Pulso, Espectro e Palco com as camadas definidas` |
| CA-15 | `edit.test.ts` › `prévia` › `simula Perfect em todos os inputs até o cursor`; `avisa que a camada não reage à batida só quando falta o BPM` |

**Sem teste automatizado (verificação manual no navegador):**
- CA-4, o clique do metrônomo fora da análise: ligação do áudio na tela.
- CA-6, congelar na pausa: laço de desenho da tela.
- CA-7, o desenho no canvas e o efeito da escala na largura das barras do espectro. A geometria dos outros efeitos está testada.
- CA-8, os efeitos atrás de tudo e o fundo da pista, do HUD e do progresso: tela. A conta do contraste está testada.
- CA-9, o limite ligado na partida e na prévia, e só em gradiente e luz: ligação na tela.
- CA-10, o controle na tela inicial e a leitura de `prefers-reduced-motion`.
- CA-11, acerto, erro e combo recomeçando a cada volta: a partida é recriada por volta.
- CA-13, um passo de desfazer por ação, arraste ao vivo e bloqueio na gravação: tela.
- CA-15, a prévia animada, no modo Completos: tela.
- Falha nos efeitos sem interromper o jogo: depende do canvas e do áudio do navegador.
