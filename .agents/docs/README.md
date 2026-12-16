# Documentação do soundstep

Documentação interna do protótipo do soundstep, um jogo de ritmo para navegador.
Ela descreve o **estado atual** do código: comportamento, contratos e
arquitetura como estão hoje. Quando código e doc divergem, a doc é corrigida
na mesma mudança. A estrutura foi pensada também para consumo por agentes de IA.

## Estrutura

- [`overview.md`](./overview.md): o que é o produto, stack e domínios.
- [`architecture/`](./architecture/): como o código está organizado
  ([`overview.md`](./architecture/overview.md)).
- [`guides/`](./guides/): como rodar e testar
  ([`getting-started.md`](./guides/getting-started.md)).
- [`specs/`](./specs/): comportamento por domínio:
  - [`chart-format.md`](./specs/chart-format.md): o formato do chart, que é o contrato entre jogo e editor;
  - [`gameplay.md`](./specs/gameplay.md): tela inicial, jogo, julgamento, calibração e resultado;
  - [`chart-editor.md`](./specs/chart-editor.md): criação de charts;
  - [`visual-effects.md`](./specs/visual-effects.md): efeitos visuais do mapa, na partida e no editor.

TODO: não há guias de release, CI ou convenção de commit, porque o projeto
ainda não é um repositório git nem tem pipeline.

## Como contribuir

Ao mudar comportamento observável, atualize no lugar a doc do domínio, na mesma
mudança, sem histórico e sem critérios de aceite. A spec de trabalho do SDD
fica em `.agents/specs/` e sai no fim do trabalho.

## Convenções de estilo

- Idioma: pt-BR. Identificadores em inglês quando o código também usa.
- Cada arquivo começa com **Objetivo** e **Audiência** e termina com
  **Referências** para caminhos de código.
- Prosa curta, e tabela quando houver valores a comparar.

## Verificação de integridade

Para checar se algum link relativo em `.agents/docs/**/*.md` está quebrado,
rode na raiz do repositório:

```sh
find .agents/docs -name '*.md' | while read f; do
  dir=$(dirname "$f")
  grep -oE '\]\([^)]+\)' "$f" | sed -E 's/^\]\(([^)]+)\)$/\1/' | \
  while read link; do
    case "$link" in
      http://*|https://*|mailto:*|tel:*|\#*) continue ;;
    esac
    target="${link%#*}"
    target="${target%\?*}"
    [ -z "$target" ] && continue
    [ ! -e "$dir/$target" ] && echo "BROKEN: $f → $link"
  done
done
```

Saída vazia quer dizer que todos os links resolvem.
