# Plataforma de Perícias: página de homologação

Página estática para o cliente ver, testar e homologar a Plataforma de Perícias, da HoldUp. As 18 telas funcionam, cada uma com os 4 estados (carregando, vazio, erro, sem permissão), os perfis e um "?" em cada seção.

Todo dado da página é fictício. A perita do exemplo é Ana Beatriz Moreira, CREA-SC 999999-9. As contas de demonstração usam o domínio `pericias.example`.

## O que a página mostra

A página inteira cabe numa tela só, de 280 a 3.840 px, nas 2 orientações. Ela não rola. Só rola o miolo de uma tela ou de uma janela. Ela tem 3 áreas, cada uma com um rótulo fixo.

- Topo: "Homologação da Plataforma de Perícias", a versão, o perfil e "Mais" (parte técnica, lista de telas, meus comentários, guia e tema). O fim do menu "Mais" tem a linha de autoria. A marca do produto aparece só dentro da moldura.
- CAMINHO: o uso do produto em 12 capítulos. Só o capítulo atual fica aberto. Cada passo mostra se tem tela ou se acontece sozinho, e a marca de aprovado, ajuste pedido ou comentado. "Anterior", "Próximo" e as setas do teclado andam na ordem do uso. Se o capítulo não cabe, ele aparece em partes. "Mapa completo" abre o fluxograma inteiro numa janela.
- Mapa completo: em qualquer zoom (botão, roda com Ctrl, pinça e janela redimensionada), todo cartão mostra o conteúdo inteiro, com o nome e o detalhe. O texto nunca some nem é cortado: ele encolhe junto com o cartão. O rótulo de cada faixa também encolhe junto com ela, inteiro. A marca "Você está aqui" encolhe com o mapa afastado, para não cobrir o cartão de cima. O zoom mínimo põe o mapa inteiro na área, com piso de 12%; o máximo é 200%. O mapa abre com as 6 faixas na altura da área e com o nome do passo em 11 px ou mais. No limite, "Afastar" ou "Aproximar" fica desabilitado, com o percentual à vista. O mapa maior que a janela anda por arrasto.
- TELA DO PRODUTO: a linha do passo (nome, 1 frase e "O dia, passo 1 de 3") e a mesa com a moldura. A borda da mesa tem 1 seletor de aparelho (Web, iOS, Android e, só quando as 3 cabem com leitura boa, "Lado a lado"), "Ampliar a tela" e, separado à direita, "Homologar". "Ampliar a tela" abre a tela grande numa janela; ali o seletor sempre tem "Lado a lado". Passo sem tela mostra um cartão: o que acontece, quando e o que a pessoa percebe, com link para a tela.
- POR TRÁS DESTA TELA: 5 caixas, sempre na mesma ordem e cor (Tribunal, Regras e cálculos, Banco, Avisos, Tela). A camada que não participa do passo fica apagada. Cada caixa abre uma janela com a explicação, as tabelas e os passos vizinhos.
- "Homologar", no canto da mesa, mostra a situação da tela. No modo largo abre uma faixa na mesa, com "Aprovo", "Pedir ajuste", "Comentar" e os registros da tela; no celular abre numa janela. A escolha aberta ou recolhida fica guardada.
- Celular em pé: barra do Caminho em 1 linha ("Capítulo, passo 3 de 9", setas e "Caminho"), a tela e a linha do Por trás. Celular deitado: Caminho estreito à esquerda, a tela no meio e o Por trás à direita.
- Janela única: nunca abre uma janela sobre outra. O conteúdo troca dentro dela, com "Voltar" e o nome da origem, em até 2 níveis. Ela fecha por "Fechar e voltar", pela tecla Esc, pelo clique fora e pelo botão Voltar do navegador, e o foco volta ao botão que a abriu. Clicar dentro e arrastar para fora não fecha.
- Listas com filtros fixos: cada filtro ativo vira uma etiqueta com o valor e um "x", "Limpar filtros" e a contagem "4 de 11". No celular, "Filtros (2)" abre uma janela.
- Imposto da parcela calculado pelas regras de `modelo/imposto/parametros.csv`, com memória de cálculo, fonte, versão da regra, "regra em revisão" e recálculo com a diferença.
- Guia de 3 passos na primeira visita: as 3 áreas, o Caminho e o Homologar.

- Nome de passo e de capítulo em linguagem do cliente, sem código de etapa e sem nome de fornecedor. O código da etapa (E0 a E13) aparece no "?" do passo, na linha "Etapa do processo". Fornecedor nosso (consulta de CEP, banco, avisos) só aparece pelo nome na Parte técnica, aba Ecossistema; nome de sistema do tribunal (eproc, PJe, DJEN) aparece onde o perito o usa.
- Minha conta, "Dados para receber" (perito): banco com busca, agência, conta com dígito, tipo e Pix por tipo, com conferência; depois de salvar, os dados ficam mascarados, com "Mostrar". "Sobre" mostra nome, versão e a linha de autoria.

Cada tela tem endereço próprio (`#tela-3`) e cada passo também (`#passo-e5`).

## Identidade visual

Caráter: instrumento de precisão. Limpo, frio, exato, com muito espaço.

- Um lugar só: `modelo/identidade.json` e o bloco "Identidade" no começo de `src/estilo.css`. O `montar.py` para se o bloco e o json diferem ou se há cor escrita fora do bloco. A Parte técnica tem a aba "Identidade visual", lida do json.
- Cores em 50 papéis, nos 2 temas. Texto e estado com contraste de 4,5:1 ou mais; borda de controle e ícone com 3:1 ou mais.
- Fonte IBM Plex Sans 400, 500 e 600 (licença OFL, em `fonts/`). Raio de 10 px em cartão e janela e de 6 px em campo, botão e etiqueta.
- Símbolo: quadrado cheio com o visto vazado, sobre uma linha de base (`marca/`). Os 3 estudos ficam em `marca/estudos/`.
- Efeitos de 120 a 240 ms, só com `transform` e `opacity`: troca de passo na direção do avanço, Por trás que acende na ordem, janela com escala e fundo desfocado, marcador do Caminho, números que contam, esqueleto, foco e tema. Com movimento reduzido no aparelho, tudo vira troca imediata.
- A HoldUp aparece só na linha "Desenvolvido pela HoldUp", no fim do menu "Mais" e em "Minha conta, Sobre".

## Comentários do revisor

"Aprovo", "Pedir ajuste" e "Comentar" usam o mesmo caminho. A janela pergunta "Sobre o quê": as 3 versões, Web, iOS ou Android.

- O revisor vem do endereço (`?r=codigo`) e fica guardado. Sem ele, a página pede o nome 1 vez.
- Cada revisora tem o próprio link: Rafa Fabris com `?r=rafa` e Elaine com `?r=elaine`. A lista de revisores conhecidos fica em `modelo/produto.json`, em `comentarios.revisores`.
- O painel "Homologar" e a janela de comentário mostram "Registrando como" com o nome, antes do 1º registro. Código conhecido mostra o nome; código desconhecido ou nome digitado mostra o próprio texto. Ao banco vai o código (`rafa`, `elaine`) ou o nome digitado, no campo `p_revisor`.
- "Não sou eu", ao lado do nome, pede "Seu nome" na janela única. Os registros seguintes saem com esse nome.
- Cada registro guarda o revisor. No mesmo navegador, "registros seus", a situação da tela, a marca no Caminho, "Meus comentários", a contagem e "Copiar meus comentários" mostram só os registros do revisor atual. Registro antigo sem revisor recebe o revisor guardado no navegador.
- A fila reenvia cada registro com o revisor do próprio registro.
- O envio vai para a função `homologacao_registrar_comentario` do Supabase, com a chave pública do projeto. A resposta mostra o número do comentário.
- Sem conexão, o comentário fica guardado no aparelho e é reenviado ao abrir a página e a cada 60 segundos, com espera crescente.
- Limite de 2.000 caracteres e de 1 envio por segundo.
- "Meus comentários" mostra a contagem, a lista por tela, plataforma e situação, e "Copiar meus comentários".

## Como montar

```
python montar.py
```

O `montar.py` lê o modelo, confere a coerência (telas, passos, ligações, tabelas, perfis, parâmetros fiscais, cálculo da perícia 037) e grava o `index.html`. A fonte IBM Plex Sans e o símbolo entram no arquivo em base64; a página abre direto do disco. Erro no modelo para a montagem com a lista dos problemas.

Para atualizar a lista de municípios do IBGE (usada no cadastro):

```
python ferramentas/baixar_municipios.py
```

## Como testar

Os testes usam o Python 3.12 com pytest e o Node.js para rodar o mesmo `src/regras.js` e o mesmo `src/imposto.js` da página.

```
py -3.12 -m pytest -q
```

- `testes/test_modelo.py`: coerência do modelo e contagens (18 telas, 65 passos, 73 ligações, 78 tabelas); nome de passo e de capítulo sem código de etapa e sem fornecedor; nenhum fornecedor nosso no modelo fora do Ecossistema; as 14 etapas E0 a E13 no campo `etapa`; toda tela tem passo e ajuda em cada seção; os 72 parâmetros fiscais têm ato, link e vigência; todo passo está em 1 dos 12 capítulos; todo passo com tela tem 1 camada além da Tela; nenhum texto de camada passa de 60 caracteres.
- `testes/test_regras.py`: CPF, CNPJ, telefone, DDD, CEP, agência, conta, Pix por tipo, máscara e estado do prazo.
- `testes/test_imposto.py`: exemplos A, B1, B2 e C, conferidos com `modelo/imposto/conferir_exemplos.py`; memória e fonte em cada item; mudar a vigência muda o resultado; nenhum número fiscal no código.
- `testes/test_pagina.py`: nenhuma tela "em desenho", nenhuma menção ao fornecedor do modelo de linguagem, nenhum segredo, peso sem fontes até 2 MB e 18 telas.
- `testes/test_revisores.py` (Chromium do Playwright, envio simulado): nome de exibição de `rafa` e `elaine`; registros separados por revisor no mesmo navegador; fila reenviada com o revisor do registro; "Não sou eu" no painel e na janela; migração do registro antigo sem revisor; sem revisor, o nome é pedido 1 vez.
- `testes/test_mapa_zoom.py` (Chromium do Playwright): Mapa completo em 1.366x768, 390x844 e 280x480; afasta até o limite e aproxima até o limite pelo botão; em cada nível, todo cartão à vista tem nome e detalhe visíveis, dentro do cartão e sem sobrepor; o rótulo de cada faixa inteiro; "Você está aqui" sem cobrir outro cartão; o nome com 11 px ou mais na escala inicial; no mínimo, o mapa inteiro cabe na área (ou a escala está no piso de 12%); botões desabilitados no limite; passo atual e "Você está aqui" à vista ao abrir; roda com Ctrl e janela redimensionada não passam do mínimo; arrastar anda pelo mapa.
- `testes/test_identidade.py`: bloco do CSS igual ao json e nenhuma cor fora dele nem no JavaScript; contraste de 41 pares nos 2 temas; fonte única; nenhum arquivo da HoldUp; o nome só na linha de autoria; moldura neutra.

Provas no navegador (Chromium do Playwright, 1 navegador por vez):

```
powershell -File ferramentas/na_vez.ps1 py -3.12 ferramentas/conferir.py
```

- `pagina`: 9 tamanhos, 2 temas e 4 alvos (3 telas e 1 passo sem tela): sem rolagem da página, blocos dentro da janela e sem cruzamento, nenhum texto abaixo de 11 px, nenhum texto cortado por um ancestral com `overflow` diferente de `visible`, controles do topo dentro da janela, moldura com 70% ou mais da altura do palco, Caminho sem rolar, os 3 rótulos de área com 11 px ou mais e a diferença de luminosidade entre a mesa e a página.
- `caminho`: primeiro e último passo de cada um dos 12 capítulos, nos 9 tamanhos; setas do teclado; Caminho em janela no celular.
- `janelas`: cada tipo de janela em 390 e 1.366 px; clica em tudo o que é clicável dentro dela e confere que nunca há 2 janelas, nem mais de 2 níveis, nem "Ampliar a tela" dentro; as 4 formas de fechar voltam ao mesmo passo, com a mesma moldura e o foco na origem; "Voltar" com o nome da origem.
- `homologar`: recolhida e aberta em 390, 1.366 e 1.920 px, nos 2 temas; a faixa não cobre a tela; a escolha fica guardada.
- `parte1`: números de Hoje na primeira dobra nas 3 molduras e nos 9 tamanhos; Web estreita em 390 e 280 px; barra da mesa e lado a lado em 1.366, 1.920 e 2.560 px; mapa completo com faixas inteiras e o passo atual à vista.
- `filtros`: 2 filtros, tirar 1, trocar 1, limpar, e a barra fixa ao rolar, em 390 e 1.366 px.
- `comentarios`: servidor simulado (200, 54000, outro 400, sem conexão), 1 envio por segundo, limite de caracteres, situação no "Homologar" e marca no Caminho.
- `defeitos`: barra fixa da tela 6 nas 3 molduras, nenhum nome de fornecedor e o código do autenticador.
- `navegacao`: 18 telas em cada perfil, os 4 estados, cada número, cada aba, cada passo com o Caminho e as 5 caixas; o nome da HoldUp em nenhuma tela.
- `capturas`: telas 7 a 10 e 12 a 18 em 390 e 1.366 px, no topo e no fim do miolo; parte técnica e guia em 390 e 1.366 px.
- `identidade`: seção "Identidade visual", símbolo em 16, 32 e 64 px nos 2 temas, estudos do símbolo e a linha de autoria só em "Mais" e em "Sobre".
- `sequencias`: 6 quadros da troca de passo e da abertura da janela.
- `desempenho`: peso do `index.html`, tempo até usável comparado com a página da B2 (branch `onda-b2`), quadros por segundo na troca de passo e as 2 páginas lado a lado.

Cada medida e cada captura esperam o fim das animações.
- `revisores`: com `?r=elaine` e com `?r=rafa`, aprova 1 tela e pede ajuste em outra, e confere o `p_revisor` enviado; capturas do painel e da janela com "Registrando como Elaine" em 280, 390 e 1.366 px, claro e escuro em 1.366 px, em `capturas/b5/`.
- `mapa-zoom`: Mapa completo no zoom mínimo, no inicial e no máximo, em 1.366, 390 e 280 px, com captura em `capturas/b5/`.
- `envio-real`: só roda quando pedido pelo nome; manda 1 comentário de verdade.

O resultado fica em `capturas/conferencia.json`. A pasta `capturas/` não vai para o repositório. O `na_vez.ps1` só roda o comando quando não há outro navegador de teste aberto e há 3 GB de memória livres.

## Estrutura do modelo

Um modelo só alimenta a tela, o Caminho, o Por trás, o mapa completo e a parte técnica.

| Arquivo | Conteúdo |
|---|---|
| `modelo/produto.json` | Nome, nome curto, linha de autoria, versão, perfis com a tela inicial e a barra de cada um, estados com a cor, plataformas e visões |
| `modelo/identidade.json` | Caráter, cores dos 2 temas, valores comuns, fonte, tamanhos, forma, símbolo e efeitos |
| `modelo/telas.json` | 18 telas: nome, parte, endereço, perfis, funcionalidades, ações e seções com a ajuda do "?" |
| `modelo/fluxo.json` | 6 faixas, 7 tipos, 5 camadas, 12 capítulos, 65 passos (cada um com capítulo, etapa quando houver e o texto de cada camada; os sem tela com a explicação e a tela em que a pessoa percebe) e 73 ligações |
| `modelo/banco.json` | Regras gerais e 78 tabelas em 9 grupos: para que serve, campos, quem lê e quem grava |
| `modelo/ecossistema.json` | Serviços com situação e custo, integrações, camadas de leitura, matriz de avisos, requisitos de arquivo e o que falta decidir |
| `modelo/dados.json` | Dados fictícios da parte 1: referência, perícias, prazos, conexões, documentos e cálculo |
| `modelo/dados2.json` | Dados fictícios da parte 2: agenda, vistoria, parcelas, modelos, avisos, contas, regras fiscais, exemplos de imposto, 20 bancos e os dados para receber |
| `modelo/imposto/parametros.csv` | 72 regras fiscais com valor, vigência, ato e link da fonte |
| `modelo/imposto/conferir_exemplos.py` | Segundo caminho dos exemplos de imposto, em Python |
| `modelo/referencia/municipios.json` | 5.571 municípios do IBGE |
| `modelo/referencia/formulario-vistoria.json` | Campos do formulário de vistoria |

Código da página:

| Arquivo | Papel |
|---|---|
| `src/pagina.html` | Esqueleto da página com os marcadores que o `montar.py` preenche |
| `src/estilo.css` | Bloco "Identidade" (cores dos 2 temas e valores comuns), as 3 áreas, molduras, telas, filtros, mapa, janela e efeitos |
| `fonts/` | IBM Plex Sans 400, 500 e 600, latin e latin-ext, e a licença OFL |
| `marca/` | Símbolo claro e escuro, ícone da aba e os 3 estudos |
| `src/regras.js` | Regras do cadastro, dos dados para receber e do prazo; a página e os testes usam o mesmo arquivo |
| `src/imposto.js` | Cálculo do imposto da parcela pelas regras vigentes na data; a página e os testes usam o mesmo arquivo |
| `src/app/base.js` | Estado, janela única com níveis e histórico, rotas |
| `src/app/componentes.js` | Campo, abas, passos, cartão de número, filtros, lista e estados |
| `src/app/layout.js` | Topo, modo (largo, deitado, estreito) pela medida da janela e escala das molduras |
| `src/app/palco.js` | Mesa, molduras, seletor, lado a lado e tela ampliada |
| `src/app/telas1.js` | Telas 1, 2 e 11 |
| `src/app/telas2.js` | Telas 3 a 6 |
| `src/app/telas3.js` | Telas 7 e 8: agenda e vistoria |
| `src/app/dinheiro.js` | Tela 9: parcelas, imposto, recebimentos e fechamento |
| `src/app/telas4.js` | Telas 10, 12 e 13: modelos, avisos e minha conta (com dados para receber e sobre) |
| `src/app/admin.js` | Telas 14 a 18 do administrador |
| `src/app/caminho.js` | Caminho, barra do celular, Anterior e Próximo, setas e linha do passo |
| `src/app/portras.js` | Por trás desta tela: 5 caixas, janela de cada camada e cartão do passo sem tela |
| `src/app/fluxo.js` | Mapa completo: passo atual, aproximar, afastar e arrastar |
| `src/app/comentarios.js` | Homologar, comentários, fila no aparelho e "Meus comentários" |
| `src/app/tecnica.js` | Parte técnica (com identidade visual), lista de telas e guia |
| `src/app/inicio.js` | Liga as partes e abre o endereço pedido |

## Histórico de versões

| Versão | Data | Mudança | Autor |
|---|---|---|---|
| 0.1 | 06/12/2026 | Primeira versão da página de homologação, parte 1: telas 1 a 6 e 11, fluxograma, homologação e parte técnica | Bruno-LSO |
| 0.2 | 06/12/2026 | Parte 2: página numa tela só, telas 7 a 18, imposto por regra vigente, regras fiscais, comentários enviados ao servidor, filtros fixos e correção dos 5 defeitos da parte 1 | Bruno-LSO |
| 0.3 | 06/12/2026 | Desenho novo em 3 áreas (Caminho, Tela do produto, Por trás desta tela), Homologar recolhida, janela única com níveis e histórico, mapa completo em janela, capítulos e camadas no modelo, rede social retirada do cadastro | Bruno-LSO |
| 0.4 | 07/12/2026 | Identidade própria (cores, IBM Plex Sans, raio, símbolo) num lugar só, efeitos discretos, nomes de passo em linguagem do cliente, janela opaca, cartão do passo sem tela na mesa inteira, barra da mesa com 1 seletor e "Ampliar a tela", Duplicar em Modelos, dados para receber e Sobre em Minha conta, HoldUp só na linha de autoria; tela ampliada e legenda do celular sem corte, mapa abre com nome legível | Bruno-LSO |
| 0.5 | 07/12/2026 | 2ª revisora (Elaine, `?r=elaine`): "Registrando como" com o nome e "Não sou eu" no Homologar e na janela de comentário; nomes dos revisores no modelo; registros, situação, contagem e cópia separados por revisor no mesmo navegador; fila reenviada com o revisor de cada registro. Mapa completo: o texto do cartão nunca some com o zoom (encolhe junto com o cartão, do mínimo com o mapa inteiro até 200%), botões desabilitados no limite e passo atual à vista na abertura em tela estreita | Bruno-LSO |
