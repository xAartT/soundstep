# Spec — Efeitos visuais na timeline

> Spec efêmera (SDD). Fase atual: **3 — Implementação** (verde), aguardando o gate.

## Objetivo

Deixar o criador escolher em que momentos da música cada efeito aparece. Hoje uma camada vale para a música inteira; com trechos na timeline, o refrão pode ter uma luz que a estrofe não tem.

## Escopo

**Entra**

- Trechos por camada, com início, fim, entrada e saída suaves.
- Faixas de efeitos na timeline do editor, para criar, mover, esticar e apagar trechos.
- Encaixe dos trechos na grade.
- Limite de camadas contado pelas que estão ativas ao mesmo tempo.
- Trechos na partida, no Testar do cursor e no Modo Treino.

**Fica de fora**

- Controles que mudam de valor ao longo do tempo (automação).
- Controles diferentes para cada trecho da mesma camada; para isso, usa-se outra camada.
- Aplicar um preset só num trecho da música.
- Copiar e colar trechos, ou selecionar vários de uma vez.
- Encaixar de uma vez todos os trechos já criados (o "Encaixar na grade" continua só para notas e voz).
- Detectar refrão ou seções automaticamente.

## Critérios de aceite

### Formato

- **CA-1** — Cada camada aceita `clips` opcional:

  ```json
  { "type": "light", "reactTo": "beat", "…": "…",
    "clips": [{ "startMs": 32000, "endMs": 48000, "fadeInMs": 300, "fadeOutMs": 0 }] }
  ```

  - `startMs` é um número ≥ 0, e `endMs` é ao menos 100 ms maior que ele;
  - `fadeInMs` e `fadeOutMs` são números de 0 a 5000, e 0 é corte seco;
  - os quatro campos são obrigatórios;
  - os trechos de uma camada ficam em ordem de tempo e não se sobrepõem, mas podem encostar (`endMs` igual ao `startMs` seguinte).
- **CA-2** — Uma camada sem `clips`, ou com a lista vazia, vale para a música toda. Os mapas que já têm efeitos continuam iguais.
- **CA-3** — O mapa tem até 16 camadas, com no máximo 6 ativas ao mesmo tempo. Uma camada sem trechos conta o tempo todo, e trechos que só encostam não contam juntos.
- **CA-4** — Trecho fora do formato rejeita o chart, com todos os erros e o caminho do campo:
  - campo inválido: `visual.layers[0].clips[1].endMs`;
  - fora de ordem ou sobreposto ao anterior: `visual.layers[0].clips[1]`;
  - mais de 16 camadas, ou mais de 6 ao mesmo tempo: `visual.layers`, e o segundo caso diz em que ms acontece.

### Reação

- **CA-5** — A energia da camada é multiplicada pela presença dela no instante `t`:
  - fora de todos os trechos, 0; dentro de `[startMs, endMs)`, o menor valor entre `1`, `(t − startMs) / fadeInMs` e `(endMs − t) / fadeOutMs`, ignorando o que tiver duração 0;
  - sem trechos, 1.
  - Exemplo: num trecho de 1000 a 3000 com entrada de 500 e saída de 1000, a presença é 0,5 em 1250, 1 em 1800 e 0,25 em 2750.
- **CA-6** — A presença entra antes do limite de flashes. Um corte seco de gradiente ou luz também obedece às janelas de 334 ms.
- **CA-7** — A presença depende só de `t`. Começar no meio de um trecho (Testar do cursor, Modo Treino) já mostra a camada como ela estaria ali.
- **CA-8** — No Modo Treino, os trechos seguem a música desacelerada: início, fim, entrada e saída são divididos pela velocidade. Uma camada cujos trechos ficam todos fora da parte treinada não aparece; ela não passa a valer para a música toda.
- **CA-9** — O modo Reduzidos respeita os trechos.

### Editor

- **CA-10** — Com a área **Visual** aberta, a timeline mostra, abaixo das notas, uma faixa por camada, na ordem da lista e com o número e o nome dela:
  - cada trecho é um bloco na cor da camada, com a entrada e a saída desenhadas;
  - uma camada sem trechos mostra uma barra contínua com o texto "música toda".
- **CA-11** — Criar um trecho:
  - com duplo clique numa área vazia da faixa, ou com **Criar trecho no cursor** na camada;
  - começa nesse ponto e dura 4 compassos, ou 4 s sem BPM, encurtado pelo próximo trecho ou pelo fim da música; nasce com entrada e saída de 300 ms;
  - numa camada que valia para a música toda, ela passa a aparecer só nesse trecho;
  - sem espaço para 100 ms, é recusado com "Não cabe um trecho aqui".
- **CA-12** — Ajustar um trecho:
  - arrastar o bloco o move sem mudar a duração; arrastar uma borda muda só aquele lado;
  - ele nunca passa dos trechos vizinhos, de 0 ou do fim da música, nem fica com menos de 100 ms;
  - `←`/`→` movem o selecionado 10 ms (Shift: 100 ms), ou um passo da grade com encaixe (Shift: um compasso);
  - com o trecho selecionado, a camada mostra início, fim e os controles **Entrada** e **Saída** (0 a 5000 ms, de 50 em 50);
  - Delete o apaga. Apagar o último devolve a camada à música toda.
- **CA-13** — **Encaixar visual**, na barra de tempo, começa ligado e fica salvo no rascunho. Com BPM, encaixa na grade a criação, o arrasto e as bordas. Um rascunho salvo sem essa opção abre com ela ligada.
- **CA-14** — O editor não deixa passar de 6 camadas ao mesmo tempo:
  - criar, mover, esticar ou apagar um trecho que passaria do limite não acontece, com o aviso "No máximo 6 camadas ao mesmo tempo";
  - uma camada nova vale para a música toda; se isso passar do limite, ela nasce com um trecho no cursor, pelas regras do CA-11; se ainda assim passar, é recusada com o mesmo aviso;
  - com 16 camadas, **Adicionar** fica desabilitado.
- **CA-15** — Cada ação do CA-11 e do CA-12 é um passo de desfazer. Um arraste atualiza a timeline e a prévia na hora e conta como um passo só, ao soltar. Durante a gravação, nada disso responde.
- **CA-16** — A prévia respeita os trechos. Uma camada sem presença na posição do cursor mostra "Não aparece neste ponto da música".
- **CA-17** — Abrir, exportar e testar um mapa mantêm os trechos. Uma camada sem trechos sai sem `clips`.

## Casos-limite

| Caso | Comportamento |
|------|---------------|
| Entrada e saída somam mais que o trecho | A camada não chega à força total; vale o menor dos dois valores (CA-5) |
| Trecho que passa do fim do áudio (chart feito à mão) | Válido; toca até o fim da música |
| Contagem de entrada com um trecho começando em 0 | A camada só entra em 0; as camadas sem trechos já aparecem na contagem |
| Dois trechos encostados com corte seco | A camada continua sem interrupção |
| Mudar BPM, início ou fórmula | Nenhum trecho se move |
| Aplicar um preset | Troca todas as camadas, e os trechos somem junto; dá para desfazer |
| Mover a ordem das camadas | Os trechos vão junto com a camada |

## Comportamento de erro

- Trecho inválido no arquivo: o chart é rejeitado com a lista de erros (CA-4).
- Trecho inválido no rascunho salvo: só o visual é descartado, como hoje.
- Edição recusada: o rascunho não muda, e o aviso aparece na linha de avisos do editor.

## Permissões

**Não se aplica.**

## Decisões

| Decisão | Origem |
|---------|--------|
| Trechos por camada; sem nenhum, vale para a música toda | dev |
| Blocos na timeline para criar, arrastar e esticar, com encaixe quando houver BPM | dev |
| Entrada e saída suaves ajustáveis por trecho, com corte seco como opção | dev |
| O limite de flashes continua valendo | dev |
| O limite de 6 conta as camadas ativas ao mesmo tempo | dev |
| Automação de controles fica para depois | dev |
| D1 — Uma faixa por camada, visível só com a área Visual aberta, em vez de uma faixa única | dev |
| D2 — Até 16 camadas no total | dev |
| D3 — Trecho novo com 4 compassos (ou 4 s), entrada e saída de 300 ms | dev |
| D4 — Trecho de no mínimo 100 ms; entrada e saída de até 5 s | dev |
| D5 — Trechos da mesma camada não se sobrepõem; arrastar para no vizinho | dev |
| D6 — Apagar o último trecho devolve a camada à música toda | dev |
| D7 — Encaixar visual separado de notas e voz, ligado por padrão | dev |
| D8 — Passar de 6 ao mesmo tempo recusa a edição; a camada nova tenta antes nascer só num trecho no cursor | dev |
| D9 — Os controles (intensidade, cor etc.) são da camada, iguais em todos os trechos dela | dev |
| D10 — Aplicar preset continua trocando tudo, inclusive os trechos | dev |

## Tabela CA → teste(s)

Testes em `src/core/visual/clips.test.ts`, salvo indicação.

| CA | Teste(s) |
|----|----------|
| CA-1 | `trechos no chart` › `lê os trechos da camada, inclusive encostados e com corte seco` |
| CA-2 | `trechos no chart` › `trata a lista vazia como música toda`; `presença da camada` › `sem trechos` |
| CA-3 | `limite de camadas ao mesmo tempo` › `%s` (5 casos); `trechos no chart` › `aceita até 16 camadas quando no máximo 6 ficam ativas ao mesmo tempo` |
| CA-4 | `trechos no chart` › `rejeita e aponta o campo: %s` (10 casos); `aceita até 16 camadas quando no máximo 6 ficam ativas ao mesmo tempo` |
| CA-5 | `presença da camada` › `%s` (12 casos) |
| CA-6 | *sem teste automatizado* (ver abaixo) |
| CA-7 | `presença da camada` › `%s` (casos no meio do trecho, sem estado anterior) |
| CA-8 | `presença da camada` › `no Modo Treino segue a música desacelerada, e trechos de fora não viram música toda` |
| CA-9 | `presença da camada` › `o modo Reduzidos respeita os trechos` |
| CA-10 | *sem teste automatizado* (ver abaixo) |
| CA-11 | `criar trecho` › `%s` (9 casos); `aponta o trecho criado` |
| CA-12 | `ajustar trecho` › `move sem mudar a duração: %s` (3 casos); `não sai da música ao mover`; `estica só um lado: %s` (6 casos); `ajusta entrada e saída sem mexer no resto`; `apaga o trecho, e sem nenhum a camada volta à música toda` |
| CA-13 | `ajustar trecho` › `encaixa na grade com BPM, e não encaixa com a opção desligada`; `guarda a opção de encaixe no rascunho salvo` |
| CA-14 | `edições que passariam de 6 camadas ao mesmo tempo` › `recusa %s` (4 casos); `a camada nova nasce num trecho no cursor quando não cabe na música toda`; `edit.test.ts` › `edição das camadas` › `para de adicionar com 16 camadas`; `adiciona na frente com os valores padrão, também num rascunho sem visual` |
| CA-15 | *sem teste automatizado* (ver abaixo) |
| CA-16 | `presença da camada` › `avisa quando a camada não aparece na posição do cursor` |
| CA-17 | `trechos no chart` › `mantém os trechos ao abrir, exportar, testar e recarregar, e omite clips sem trechos` |

Em `edit.test.ts`, dois testes mudaram porque a regra mudou: o limite total passou de 6 para 16 camadas, e adicionar passou a depender do cursor.

**Sem teste automatizado (verificação no navegador):**
- CA-6, a presença antes do limite de flashes: ligação no canvas. O limite e a presença estão testados separadamente.
- CA-10, as faixas e os blocos na timeline: desenho.
- CA-11 e CA-12, duplo clique, arraste, bordas, setas, Delete e controles de Entrada e Saída: a lógica está testada.
- CA-13, o interruptor na barra de tempo.
- CA-15, um passo de desfazer por ação e bloqueio na gravação.
- CA-16, a prévia acompanhando os trechos.
