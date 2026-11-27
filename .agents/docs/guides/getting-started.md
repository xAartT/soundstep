# Como rodar

## Objetivo

Colocar o protótipo para rodar e verificar uma mudança.

## Audiência

- **Devs e agentes de IA** que vão rodar, testar ou mudar o código.

---

## Requisitos

Node com npm. O projeto foi feito com Node 25 e npm 11. Ele carrega as fontes
do Google Fonts: sem internet, a interface usa as fontes de reserva.

## Comandos

| Comando | O que faz |
| --- | --- |
| `npm install` | Instala as dependências |
| `npm run dev` | Sobe o servidor de desenvolvimento do Vite |
| `npm test` | Roda a suíte Vitest (`src/**/*.test.ts`) |
| `npm run test:watch` | Vitest em modo observação |
| `npm run build` | Checa os tipos (`vue-tsc`) e gera o build em `dist/` |

## Testar à mão

1. Calibre a latência uma vez (**Calibrar** na tela inicial).
2. Escolha uma música local. Para jogar, escolha também um chart. Há um
   exemplo de formato em [`examples/chart-exemplo.json`](../../../examples/chart-exemplo.json).
3. Para criar um chart, use **Criar chart** (ver
   [`specs/chart-editor.md`](../specs/chart-editor.md)).

O Vitest roda sem navegador e não cobre desenho na tela, áudio nem eventos de
janela. Mudanças nessas partes precisam ser conferidas no navegador.

---

## Referências

- Scripts: [`package.json`](../../../package.json)
- Configuração do Vite e do Vitest: [`vite.config.ts`](../../../vite.config.ts)
