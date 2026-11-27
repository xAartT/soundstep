# Browser Rhythm Game --- Documento de concepção e protótipo

> **Status:** consolidação das decisões e ideias discutidas até agora.\
> **Objetivo imediato:** construir um protótipo local para validar a
> mecânica central antes de investir em comunidade, publicação, editor
> audiovisual completo ou infraestrutura online.

Este documento separa: - **Decisões confirmadas:** escolhas
explicitamente aprovadas ou descritas pelo criador. - **Ideias em
exploração:** propostas que ainda precisam ser avaliadas. - **Pontos de
atenção:** riscos, dúvidas e aspectos que precisam ser testados.

------------------------------------------------------------------------

## 1. Visão geral do projeto

Um jogo de ritmo musical para navegador em que o jogador acompanha uma
música por meio de dois sistemas de inputs:

1.  **Vocal:** pressionar letras correspondentes às iniciais das
    palavras cantadas.
2.  **Instrumental:** pressionar teclas numéricas que representam notas
    musicais em um padrão universal.

Os mapas são interpretações interativas de uma música. Diferentes
criadores podem criar mapas distintos para a mesma faixa, com
sequências, dificuldades e propostas audiovisuais próprias.

A experiência pretendida combina: - ritmo e precisão; - reconhecimento e
antecipação das palavras cantadas; - acompanhamento de sequências
numéricas no instrumental; - aprendizado da música por repetição; -
expressão criativa por meio de mapas e visuais personalizados.

A proposta não deve ser reduzida a um jogo de digitação. A intenção é
que o jogador aprenda e execute uma interpretação interativa da música.

## 2. Mecânica central

### 2.1. Inputs vocais --- letras

Cada palavra cantada gera um input correspondente à sua primeira letra.

Exemplo:

> "Oh, I'm blinded by the lights"

Sequência de inputs:

`O I B B T L`

O jogador deve pressionar a letra correspondente no momento definido
pelo mapa, acompanhando o início das palavras.

**Decisões confirmadas** - A inicial da palavra é o input vocal. - O
criador do mapa define os momentos em que os inputs devem acontecer. -
As letras são apresentadas em uma área semelhante a um karaokê. - As
letras que precisam ser pressionadas recebem destaque visual, com cor
diferente e negrito.

**Questões para testar** - Se o jogador deve ver a palavra inteira com a
inicial destacada ou apenas a inicial. - Como apresentar palavras muito
próximas sem prejudicar a leitura. - Como lidar com palavras repetidas,
pronúncias, ad-libs, backing vocals e trechos com várias vozes. - Se o
jogador consegue identificar e pressionar as letras com precisão sem
transformar a experiência em digitação pura.

### 2.2. Inputs instrumentais --- números

As teclas numéricas representam notas em um padrão fixo e universal.

Mapeamento ilustrativo:

  Tecla   Nota
  ------- ------
  1       C
  2       D
  3       E
  4       F
  5       G
  6       A
  7       B

O criador escolhe livremente a sequência numérica e os tempos dos
inputs. Não é obrigatório que a sequência reproduza fielmente as notas
reais da gravação.

Por exemplo, o criador pode escolher `1, 2, 3`, mesmo que a melodia real
seja C, D, F --- que corresponderia a `1, 2, 4` no mapeamento
ilustrativo.

**Decisões confirmadas** - O significado de cada tecla numérica é
universal e não muda de mapa para mapa. - A liberdade do criador está em
escolher quais inputs aparecem e quando aparecem. - O jogo verifica se o
jogador executou o mapa criado, não se o mapa reproduz musicalmente a
gravação original. - O sistema numérico representa a parte
instrumental/ritmo/melodia da interpretação interativa.

### 2.3. Combinação entre vocal e instrumental

Os dois sistemas podem aparecer alternadamente ou ao mesmo tempo.

**Decisões confirmadas** - Mapas mais simples podem alternar entre
trechos vocais e instrumentais. - Mapas mais difíceis podem exigir que o
jogador acompanhe letras e números simultaneamente. - A simultaneidade é
uma ferramenta intencional para aumentar a dificuldade. - Não é
necessário eliminar essa complexidade: ela faz parte da proposta do
jogo.

**Pontos de atenção** - A leitura simultânea pode gerar sobrecarga
cognitiva, especialmente em músicas desconhecidas. - É necessário testar
a ergonomia de pressionar letras e números em paralelo. - A dificuldade
deve continuar sendo legível e justa, mesmo quando os dois sistemas
estão ativos.

## 3. Familiaridade com a música e aprendizado

A familiaridade do jogador com a música influencia a experiência, mas
não é a mesma coisa que a dificuldade técnica do mapa.

**Observações e direção conceitual** - Uma pessoa que conhece a música
pode antecipar vocal e instrumental com mais facilidade. - Uma pessoa
que nunca ouviu a música pode precisar de várias tentativas para
aprender a sequência. - A repetição permite desenvolver memória,
antecipação e domínio da música. - Um mapa tecnicamente difícil pode
parecer mais fácil para alguém que conhece muito bem a faixa. - Um mapa
simples pode exigir atenção de alguém que nunca ouviu a música.

Essa diferença é considerada uma característica interessante da
experiência, e não necessariamente um problema a ser removido.

**Decisão de escopo para o protótipo** - Não tentar medir ou estimar
automaticamente a familiaridade do jogador. - Observar durante os testes
se aprender a música por repetição é divertido e motivador.

## 4. Layout de gameplay

### 4.1. Organização da tela

O layout conceitual definido até agora tem três regiões:

1.  **Parte superior --- karaokê**
    -   Letra da música fornecida pelo criador.
    -   As letras que correspondem aos inputs vocais ficam destacadas em
        outra cor e em negrito.
    -   Funciona como referência para acompanhar o vocal.
2.  **Área principal --- piano roll**
    -   Uma representação semelhante a um piano roll.
    -   As teclas numéricas aparecem em colunas correspondentes aos
        números.
    -   Os inputs descem em direção a uma linha de timing.
    -   O jogador pressiona a tecla numérica quando o input chega à
        linha.
3.  **Parte inferior --- progresso**
    -   Timeline simples mostrando o avanço do jogador pelo mapa, em
        porcentagem.

### 4.2. Hierarquia visual

**Ideia em exploração** - Dar destaque visual ao karaokê quando a parte
vocal exigir mais atenção. - Dar destaque ao piano roll quando o
instrumental estiver mais intenso. - Manter os dois sistemas visíveis
quando forem necessários simultaneamente.

Isso pode ajudar a orientar a atenção sem esconder informações
importantes.

### 4.3. Questões de UX para o protótipo

-   Testar se as sete colunas numéricas são intuitivas.
-   Testar a legibilidade das notas que descem.
-   Testar o espaço ocupado pelo karaokê em diferentes resoluções.
-   Verificar se letras e números podem ser pressionados
    confortavelmente ao mesmo tempo.
-   Observar se o jogador consegue antecipar os inputs sem perder a
    referência da música.

## 5. Chart Editor --- criação de mapas

O editor de mapas deve permitir que o criador monte uma interpretação
jogável da música.

### 5.1. Modo de gravação

**Decisão confirmada**

O criador pode gravar o mapa jogando:

1.  A música toca.
2.  O criador joga normalmente, pressionando as letras e números
    desejados.
3.  O sistema registra cada tecla e seu timestamp.
4.  Ao terminar, os inputs aparecem em uma timeline.
5.  O criador pode revisar e ajustar o resultado.

A gravação não precisa gerar um mapa perfeito de primeira. Ela é uma
forma rápida de criar uma primeira versão.

### 5.2. Edição manual

**Decisão confirmada** - O criador pode adicionar inputs manualmente na
timeline. - Pode mover, remover, substituir ou adicionar inputs depois
da gravação. - O modo manual permite construir sequências que não
precisariam ser executadas em tempo real durante a criação. - A gravação
e a edição manual devem trabalhar sobre a mesma estrutura de
inputs/timeline usada pelo gameplay.

### 5.3. Regravar trechos

**Decisão confirmada** - O criador pode pausar, voltar e repetir um
trecho. - Pode gravar novamente apenas uma parte do mapa. - A nova
gravação substitui ou atualiza os inputs daquele trecho, sem exigir que
o mapa inteiro seja refeito.

Esse mesmo princípio será usado no Modo Treino para os jogadores
aprenderem mapas publicados.

## 6. Modo Treino

**Decisões confirmadas** - O jogador pode voltar e repetir trechos
específicos de um mapa. - O jogador pode praticar uma parte antes de
tentar executar o mapa inteiro. - Deve existir controle de velocidade,
com exemplos de opções como: - 50% - 70% - 85% - 100% - O jogador pode
aumentar a velocidade gradualmente conforme aprende o trecho. - A
sincronização entre áudio e inputs precisa ser mantida.

**Requisito desejável** - Reduzir a velocidade sem alterar o pitch/tom
da música (time-stretching).

**Ponto técnico** - Preservar o pitch ao alterar a velocidade pode
exigir processamento de áudio específico. Para o primeiro protótipo, a
prioridade é validar a experiência de treino e a sincronização; a
técnica final pode ser definida depois.

## 7. Editor audiovisual

### 7.1. Objetivo

Cada mapa poderá ter uma identidade visual própria. A intenção é que o
jogador acompanhe uma experiência audiovisual enquanto tenta vencer o
mapa.

O editor deve existir dentro do próprio jogo. Não se trata apenas de
escolher uma imagem de fundo ou importar um vídeo pronto.

### 7.2. Referência de experiência

A principal referência é o **ZGameEditor Visualizer**, do FL Studio.

A experiência desejada: - permitir resultados visuais interessantes sem
exigir conhecimento profissional de edição de vídeo; - oferecer presets
simples para quem só quer escolher algo pronto; - permitir que criadores
avançados combinem módulos e construam composições complexas; - tornar a
criação visual acessível, mas sem limitar a criatividade.

### 7.3. Decisões confirmadas

-   O editor audiovisual será integrado ao jogo.
-   A biblioteca inicial será composta por recursos fornecidos pelo
    próprio jogo.
-   Não haverá importação de arquivos externos na primeira versão
    planejada.
-   A ferramenta deve atender tanto iniciantes quanto criadores
    avançados.
-   Os mapas poderão ser compartilhados com a comunidade, incluindo sua
    proposta audiovisual.

### 7.4. Módulos e recursos em exploração

Exemplos discutidos, ainda não fechados como lista definitiva: -
partículas; - espectro de áudio; - kaleidoscope; - glitch; - fundos e
texturas; - imagens e elementos gráficos fornecidos pelo jogo; - formas
e animações; - efeitos de luz; - distorções.

Possíveis parâmetros simples: - intensidade; - velocidade; - escala; -
cor; - opacidade; - frequência ou sensibilidade de reação.

Possíveis fontes de reatividade: - graves, médios e agudos; - volume; -
BPM; - batidas; - eventos específicos da timeline.

### 7.5. Recursos avançados em exploração

-   Timeline audiovisual para ativar cenas e efeitos em momentos
    específicos da música.
-   Reações visuais a acertos, erros e combos.
-   Presets visuais compartilháveis separadamente dos mapas.

Essas ideias ainda precisam ser avaliadas; não fazem parte do escopo
mínimo do protótipo.

### 7.6. Acessibilidade visual

É importante considerar a legibilidade dos inputs. Uma opção para
reduzir ou simplificar efeitos visuais pode ser necessária caso os
efeitos prejudiquem a leitura ou causem desconforto.

## 8. Comunidade e compartilhamento de mapas

### 8.1. Conceito

Os usuários poderão publicar mapas para que outras pessoas encontrem e
joguem.

**Decisões confirmadas** - Criadores podem disponibilizar seus mapas
para a comunidade. - Diferentes criadores podem publicar mapas
diferentes para a mesma música. - Cada mapa pode ter sua própria
sequência, dificuldade e interpretação. - Não existe necessariamente uma
dificuldade oficial da música: a dificuldade pertence ao mapa. - O
jogador poderá procurar pelo nome da música ou do artista e encontrar
diferentes mapas relacionados.

Exemplo conceitual: ao buscar "Blinding Lights", o jogador poderia
encontrar vários mapas criados por pessoas diferentes, cada um com uma
proposta e dificuldade próprias --- desde que o uso da música esteja
devidamente autorizado.

### 8.2. Recursos comunitários em exploração

-   Busca e filtros por música, artista, popularidade e data.
-   Listas de mapas recentes ou populares.
-   Avaliações dos mapas.
-   Rankings e competição por pontuação.
-   Avaliação separada da jogabilidade e do audiovisual.
-   Dificuldade declarada pelo criador e/ou estimativa automática.

Esses recursos não foram definidos como obrigatórios para a primeira
versão.

## 9. Áudio, sincronização e direitos musicais

### 9.1. Requisito central

O meio de reprodução do áudio não é, por si só, a prioridade do projeto.
O requisito mais importante é que o mapa fique corretamente sincronizado
com a gravação que o jogador utiliza.

### 9.2. Sincronizador automático --- direção aprovada

Foi proposta e aprovada como direção a ideia de um sincronizador que
compare a gravação usada como referência na criação do mapa com a
gravação usada pelo jogador.

Fluxo conceitual:

**Na criação/publicação** 1. O criador fornece uma gravação de
referência. 2. O sistema analisa características acústicas e gera uma
assinatura/representação de referência. 3. Essa assinatura pode ser
armazenada junto ao mapa, sem necessariamente armazenar o áudio
original.

**Na partida** 1. O jogador fornece ou seleciona sua própria gravação.
2. O sistema analisa o áudio. 3. Compara a gravação com a assinatura de
referência. 4. Encontra correspondências e calcula o alinhamento
temporal. 5. Ajusta os timestamps dos inputs para que o mapa acompanhe a
gravação do jogador. 6. Verifica se a confiança do alinhamento é
suficiente antes de iniciar a partida.

O alinhamento pode precisar corrigir mais do que um deslocamento fixo.
Pequenas diferenças de velocidade ou de duração podem exigir uma
transformação temporal mais complexa.

### 9.3. Questões técnicas em aberto

-   Quais diferenças entre gravações serão aceitas inicialmente?
-   O primeiro protótipo deve funcionar apenas com a mesma gravação,
    admitindo diferenças de silêncio inicial, volume, compressão e
    qualidade?
-   Versões diferentes, remasters, versões ao vivo ou edições distintas
    devem ser aceitas em uma etapa posterior?
-   Qual nível de confiança será exigido para liberar a partida?
-   Como o sistema se comportará quando não encontrar correspondência
    suficiente?

Uma primeira versão pode limitar-se a gravações muito próximas da
referência e ampliar a compatibilidade depois.

### 9.4. Direitos autorais --- direção inicial adotada

O projeto não deve presumir que é permitido hospedar ou distribuir
gravações comerciais sem licença.

Também foi discutido que não hospedar o áudio não elimina
automaticamente todos os riscos: mapas sincronizados com músicas
protegidas, letras, metadados e outros elementos podem envolver direitos
próprios. Links para fontes oficiais não tornam automaticamente
autorizado o uso da música em um jogo.

**Direção inicial escolhida** - O catálogo inicial deve se limitar a
músicas com direitos liberados, em domínio público ou devidamente
autorizadas/licenciadas. - Não hospedar nem distribuir gravações
comerciais sem as autorizações necessárias. - Mapas podem conter
metadados e links para fontes oficiais, desde que isso esteja de acordo
com a política jurídica aplicável. - Criadores podem publicar mapas para
músicas próprias se tiverem os direitos e autorizações necessários. - O
uso de músicas famosas de terceiros dependerá de avaliação jurídica,
licenças e uma política de denúncia/remoção apropriada. - A plataforma
não deve afirmar que timestamps e links oficiais, por si só, resolvem a
questão jurídica.

### 9.5. Comunicação com os jogadores

Foi discutida a ideia de explicar na abertura que o catálogo inicial
será limitado, mas que a equipe pretende expandi-lo de maneira legal.

Texto conceitual sugerido:

> **Your music. Your rhythm. Our mission.**\
> Atualmente, nosso catálogo está limitado a músicas com direitos
> liberados ou devidamente autorizadas. Sabemos que você quer jogar suas
> músicas favoritas. E nós também queremos tornar isso possível! Estamos
> trabalhando para expandir nosso catálogo e encontrar maneiras de
> trazer cada vez mais músicas para o jogo, respeitando os direitos dos
> artistas. Ajude-nos a tornar isso realidade.

O texto é uma proposta de comunicação, não uma decisão final de
branding.

### 9.6. Possibilidades futuras

-   Negociar licenças diretamente com artistas independentes.
-   Construir um catálogo autorizado e ampliar gradualmente as
    parcerias.
-   Avaliar futuramente um marketplace musical ou um sistema de acesso
    pago a faixas licenciadas.

Um marketplace não foi aprovado como funcionalidade. O pagamento por uma
faixa dentro do jogo não compra os direitos autorais: seria necessário
estruturar as licenças e os contratos adequados, considerando composição
e gravação (fonograma), entre outros aspectos.

### 9.7. Integrações com serviços de streaming

Não assumir que Spotify, YouTube ou outros serviços permitem sincronizar
suas gravações com elementos visuais interativos ou utilizá-las dentro
de um jogo. As políticas de APIs e os contratos desses serviços podem
impor restrições importantes.

A implementação deve ser baseada em permissões e contratos efetivamente
disponíveis, sem recorrer a captura de áudio ou contornos de restrições.

## 10. Plataforma e arquitetura técnica

### 10.1. Direção discutida

A recomendação inicial foi começar pelo navegador, mantendo a
arquitetura aberta para uma versão desktop futura.

Vantagens do navegador: - facilita compartilhar mapas e links; - reduz a
barreira de entrada; - combina bem com busca, publicação e comunidade; -
permite testar a mecânica sem exigir instalação.

Pontos de atenção: - jogos rítmicos exigem precisão temporal; -
navegadores têm limitações de áudio e de acesso ao áudio de outros
aplicativos; - a captura de áudio externo pode ser mais difícil do que
reproduzir um arquivo local.

### 10.2. Stack sugerida, ainda não decidida

Considerando a experiência técnica do criador, foi sugerida esta
possibilidade:

-   **Interface:** Vue + TypeScript.
-   **Renderização visual:** WebGL, Three.js e shaders.
-   **Áudio e sincronização:** Web Audio API.
-   **Backend futuro:** Express + PostgreSQL.
-   **Aplicativo desktop futuro:** Tauri ou Electron, reaproveitando
    parte da aplicação web.

Essa é uma sugestão de arquitetura, não uma decisão definitiva.

### 10.3. Captura de áudio

Para o protótipo, a opção mais simples é carregar um arquivo de áudio
local e reproduzi-lo dentro do próprio jogo.

Capturar áudio de outros aplicativos ou serviços pode ser investigado
futuramente, considerando: - compatibilidade de navegador e sistema
operacional; - precisão de sincronização; - permissões; - políticas dos
serviços envolvidos; - direitos autorais.

Processar o áudio localmente não elimina, por si só, questões de
direitos autorais.

## 11. Escopo do primeiro protótipo local

A conclusão da conversa foi que já há informação suficiente para começar
um protótipo experimental.

O objetivo não é construir uma versão reduzida de toda a plataforma. É
validar se a mecânica central é divertida, compreensível e tecnicamente
precisa.

### 11.1. O que implementar

**Escopo recomendado** 1. Uma tela de gameplay com o layout básico: -
karaokê na parte superior; - piano roll com notas numéricas
descendentes; - linha de timing; - barra de progresso. 2. Carregamento
de um arquivo de áudio local. 3. Reprodução do áudio dentro do
navegador. 4. Um chart simples contendo: - inputs vocais; - inputs
instrumentais; - timestamps; - possibilidade de inputs alternados e
simultâneos. 5. Detecção das teclas pressionadas. 6. Medição básica de
precisão temporal. 7. Registro dos acertos e erros. 8. Um editor mínimo
para visualizar e ajustar inputs na timeline. 9. Gravação de inputs
durante a reprodução da música. 10. Possibilidade de pausar, voltar e
repetir um trecho. 11. Um modo treino simples, com repetição de trecho e
controle de velocidade se viável.

### 11.2. O que deixar fora por enquanto

Não implementar no primeiro protótipo: - contas de usuário; - backend; -
banco de dados; - publicação e compartilhamento de mapas; - busca
comunitária; - rankings; - avaliações; - catálogo musical licenciado; -
sincronizador acústico entre gravações diferentes; - editor audiovisual
modular completo; - marketplace musical; - integrações com serviços de
streaming; - captura de áudio de outros aplicativos.

Esses recursos fazem parte da visão futura, mas não são necessários para
validar a mecânica central.

### 11.3. Cenários de teste

Testar pelo menos três tipos de música:

1.  **Música simples:** para entender se os inputs são fáceis de ler e
    executar.
2.  **Música com vocal intenso:** para avaliar o sistema de iniciais e a
    atenção necessária.
3.  **Música instrumental:** para avaliar o piano roll e os inputs
    numéricos sem o karaokê.

Também vale testar: - vocal e instrumental alternados; - vocal e
instrumental simultâneos; - música conhecida pelo jogador; - música
desconhecida pelo jogador; - trechos lentos e trechos densos; -
repetição de trechos para observar o aprendizado.

### 11.4. Perguntas que o protótipo precisa responder

-   É divertido pressionar as iniciais das palavras cantadas?
-   O sistema numérico é intuitivo?
-   O jogador consegue acompanhar os dois sistemas simultaneamente?
-   A combinação parece musical e rítmica ou apenas uma tarefa de
    digitação?
-   A familiaridade com a música torna a experiência mais satisfatória?
-   Repetir trechos ajuda o jogador a aprender sem se tornar tedioso?
-   O layout funciona em diferentes tamanhos de tela?
-   A medição de timing parece justa e consistente?
-   Gravar um mapa jogando é mais rápido e natural do que posicionar
    todos os inputs manualmente?

## 12. Riscos e pontos de atenção

### 12.1. Risco de a mecânica virar digitação

O sistema vocal depende de iniciais de palavras. É importante verificar
se isso gera uma experiência rítmica interessante ou se o jogador sente
que está apenas digitando letras em sequência.

### 12.2. Sobrecarga cognitiva

A sobreposição de karaokê e piano roll pode ser uma característica de
mapas difíceis, mas precisa ser legível e justa. O jogador deve entender
o que precisa fazer e ter tempo razoável para reagir.

### 12.3. Precisão de áudio

A experiência depende de inputs sincronizados com a música. Latência de
áudio, latência do teclado e diferenças entre dispositivos podem afetar
a sensação de justiça. Será necessário medir e ajustar a sincronização.

### 12.4. Criação de mapas

O editor precisa tornar a criação viável. A gravação durante a
reprodução é uma boa forma de acelerar o processo, mas a edição manual e
a correção de trechos serão importantes.

### 12.5. Direitos autorais e licenciamento

A proposta comunitária depende de uma política clara para músicas e
gravações. A disponibilidade de músicas famosas pode ser uma das maiores
limitações comerciais e operacionais do projeto.

### 12.6. Escopo

O projeto tem potencial para crescer bastante: gameplay, editor de
charts, editor audiovisual, sincronizador, comunidade e licenciamento. É
importante não tentar desenvolver todas essas partes ao mesmo tempo.

## 13. Registro consolidado de decisões

  -----------------------------------------------------------------------
  Área                    Decisão ou direção      Status
  ----------------------- ----------------------- -----------------------
  Vocal                   Cada palavra cantada    Confirmado
                          gera input pela inicial 

  Instrumental            Teclas numéricas        Confirmado
                          representam notas em    
                          padrão universal fixo   

  Chart                   Criador escolhe         Confirmado
                          sequência e timestamps; 
                          não precisa reproduzir  
                          notas reais             

  Combinação              Vocal e instrumental    Confirmado
                          podem alternar ou       
                          ocorrer simultaneamente 

  Dificuldade             Simultaneidade pode     Confirmado
                          aumentar a dificuldade  

  Familiaridade           Conhecer a música       Confirmado como
                          facilita antecipação;   conceito
                          não equivale à          
                          dificuldade do mapa     

  Layout                  Karaokê em cima, piano  Confirmado como direção
                          roll no centro,         
                          progresso embaixo       

  Chart Editor            Gravar jogando e        Confirmado
                          registrar               
                          teclas/timestamps       

  Edição                  Adicionar, mover,       Confirmado
                          remover e substituir    
                          inputs manualmente      

  Regravação              Voltar e regravar       Confirmado
                          trechos específicos     

  Modo Treino             Repetir trechos e       Confirmado
                          reduzir velocidade      

  Pitch                   Preservar o tom ao      Requisito desejável
                          reduzir velocidade é    
                          desejável               

  Editor audiovisual      Editor integrado        Confirmado como direção
                          inspirado no            
                          ZGameEditor Visualizer  

  Recursos visuais        Biblioteca inicial      Confirmado
                          fornecida pelo jogo,    
                          sem importação externa  

  Perfis de criador       Presets para iniciantes Confirmado
                          e módulos avançados     
                          para criadores          
                          experientes             

  Comunidade              Usuários podem publicar Confirmado
                          e jogar mapas de outros 
                          criadores               

  Mesma música            Pode haver vários mapas Confirmado
                          independentes para a    
                          mesma música            

  Sincronização           Comparar assinatura da  Direção aprovada
                          gravação de referência  
                          com áudio do jogador    

  Direitos musicais       Catálogo inicial com    Direção inicial adotada
                          direitos liberados ou   
                          autorizações adequadas  

  Plataforma              Começar no navegador e  Recomendação, não
                          manter possibilidade de decisão final
                          desktop                 

  Stack                   Vue/TS, WebGL/Three.js, Sugestão, não decisão
                          Web Audio API,          final
                          Express/PostgreSQL      

  Marketplace             Possível modelo futuro  Em exploração
                          de faixas licenciadas   
  -----------------------------------------------------------------------

## 14. Próxima etapa

Construir um protótipo local pequeno e funcional, priorizando a mecânica
de gameplay.

**Ordem sugerida de implementação** 1. Criar a tela e o piano roll com
inputs de teste. 2. Reproduzir um arquivo de áudio local. 3. Sincronizar
inputs com timestamps. 4. Adicionar o sistema de letras vocais. 5.
Detectar teclas e medir precisão. 6. Criar gravação básica de inputs. 7.
Permitir editar os inputs na timeline. 8. Implementar repetição de
trechos e, se viável, controle de velocidade.

Depois dos testes, revisar a mecânica com base no que realmente
funcionar --- não apenas no que parece interessante no papel.

------------------------------------------------------------------------

*Documento de trabalho. Ideias marcadas como "em exploração" não devem
ser tratadas como requisitos aprovados. O escopo pode mudar conforme os
testes do protótipo revelarem o que é divertido, claro e tecnicamente
viável.*
