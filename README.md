# Plataforma de Perícias: página de homologação

Página estática para o cliente ver, testar e homologar a Plataforma de Perícias, da HoldUp. As 18 telas funcionam, cada uma com os 4 estados (carregando, vazio, erro, sem permissão), os perfis e um "?" em cada seção.

Todo dado da página é fictício. A perita do exemplo é Ana Beatriz Moreira, CREA-SC 999999-9. As contas de demonstração usam o domínio `pericias.example`.

## O que a página mostra

A página inteira cabe numa tela só, de 280 a 3.840 px, nas 2 orientações. Ela não rola. Só rola o miolo de uma tela ou de uma janela.

- Topo numa linha: perfil, plataforma, tema, parte técnica, lista de telas, guia e "Meus comentários". O que não cabe vai para "Mais", que abre numa janela.
- Palco com a tela que funciona, em 3 molduras: Web, iOS e Android, ou as 3 lado a lado. Em tela pequena, o palco mostra uma moldura por vez, com um seletor.
- Painel da tela: nome, descrição curta, "Aprovo", "Pedir ajuste" e "Comentar".
- Fluxograma do sistema em 6 faixas, do tribunal até o aviso. O passo atual fica marcado com "Você está aqui". Em área baixa, o fluxograma vira uma faixa com o passo anterior, o atual e o próximo.
- "Expandir" abre o palco ou o fluxograma numa janela grande. No fluxograma, a janela aproxima, afasta e anda com o mouse, o teclado e o toque.
- Passo sem tela mostra um cartão: o que faz, quando roda, o que lê, o que grava e o que acontece se falhar.
- Toda janela abre no centro e fecha pelo botão "Fechar", pela tecla Esc e pelo clique fora. Clicar dentro e arrastar para fora não fecha.
- Listas com filtros fixos: cada filtro ativo vira uma etiqueta com o valor e um "x", "Limpar filtros" e a contagem "4 de 11". No celular, "Filtros (2)" abre uma janela.
- Imposto da parcela calculado pelas regras de `modelo/imposto/parametros.csv`, com memória de cálculo, fonte, versão da regra, "regra em revisão" e recálculo com a diferença.
- Tela 17, Regras fiscais: fontes, mudanças, agenda de 01/01/2027 e "Conferir e aplicar".
- Parte técnica numa janela: tabelas por grupo com busca, ecossistema, integração, perfis e telas, lista de telas e o que falta decidir.
- Guia de 4 passos na primeira visita e pelo "?".

Cada tela tem endereço próprio (`#tela-3`) e cada passo também (`#passo-e5`). As setas do teclado andam entre os passos.

## Comentários do revisor

"Aprovo", "Pedir ajuste" e "Comentar" usam o mesmo caminho. A janela pergunta "Sobre o quê": as 3 versões, Web, iOS ou Android.

- O revisor vem do endereço (`?r=codigo`) e fica guardado. Sem ele, a página pede o nome 1 vez.
- O envio vai para a função `homologacao_registrar_comentario` do Supabase, com a chave pública do projeto. A resposta mostra o número do comentário.
- Sem conexão, o comentário fica guardado no aparelho e é reenviado ao abrir a página e a cada 60 segundos, com espera crescente.
- Limite de 2.000 caracteres e de 1 envio por segundo.
- "Meus comentários" mostra a contagem, a lista por tela, plataforma e situação, e "Copiar meus comentários".

## Como montar

```
python montar.py
```

O `montar.py` lê o modelo, confere a coerência (telas, passos, ligações, tabelas, perfis, parâmetros fiscais, cálculo da perícia 037) e grava o `index.html`. As fontes Sora entram no arquivo em base64; a página abre direto do disco. Erro no modelo para a montagem com a lista dos problemas.

Para atualizar a lista de municípios do IBGE (usada no cadastro):

```
python ferramentas/baixar_municipios.py
```

## Como testar

Os testes usam o Python 3.12 com pytest e o Node.js para rodar o mesmo `src/regras.js` e o mesmo `src/imposto.js` da página.

```
py -3.12 -m pytest -q
```

- `testes/test_modelo.py`: coerência do modelo e contagens (18 telas, 65 passos, 73 ligações, 80 tabelas); toda tela tem passo e ajuda em cada seção; os 72 parâmetros fiscais têm ato, link e vigência.
- `testes/test_regras.py`: CPF, CNPJ, telefone, DDD, CEP, rede social e estado do prazo.
- `testes/test_imposto.py`: exemplos A, B1, B2 e C, conferidos com `modelo/imposto/conferir_exemplos.py`; memória e fonte em cada item; mudar a vigência muda o resultado; nenhum número fiscal no código.
- `testes/test_pagina.py`: nenhuma tela "em desenho", nenhuma menção ao fornecedor do modelo de linguagem, nenhum segredo, peso sem fontes até 2 MB e 18 telas.

Provas no navegador (Chromium do Playwright, 1 navegador por vez):

```
powershell -File ferramentas/na_vez.ps1 py -3.12 ferramentas/conferir.py
```

- `parte0`: 9 tamanhos, 2 temas e 3 telas, sem rolagem da página, blocos dentro da janela e sem cruzamento, nenhum texto abaixo de 11 px, área vazia abaixo de 15%; as formas de fechar a janela e o foco.
- `filtros`: 2 filtros, tirar 1, trocar 1, limpar, e a barra fixa ao rolar, em 390 e 1.366 px.
- `comentarios`: servidor simulado (200, 54000, outro 400, sem conexão), 1 envio por segundo, limite de caracteres e "Meus comentários".
- `defeitos`: os 5 defeitos da parte 1.
- `navegacao`: 18 telas em cada perfil, os 4 estados, cada número, cada aba, cada passo.
- `capturas`: imagens em `capturas/finais` (2 temas; 390, 768, 1.366 e 1.920 px; Dinheiro também em 280 e 2.560 px).
- `desempenho`: peso do `index.html` e tempo até a página ficar usável.
- `envio-real`: só roda quando pedido pelo nome; manda 1 comentário de verdade.

O resultado fica em `capturas/conferencia.json`. A pasta `capturas/` não vai para o repositório. O `na_vez.ps1` só roda o comando quando não há outro navegador de teste aberto e há 3 GB de memória livres.

## Estrutura do modelo

Um modelo só alimenta o palco, o fluxograma e a parte técnica.

| Arquivo | Conteúdo |
|---|---|
| `modelo/produto.json` | Nome, versão, perfis com a tela inicial e a barra de cada um, estados com a cor, plataformas e visões |
| `modelo/telas.json` | 18 telas: nome, parte, endereço, perfis, funcionalidades, ações e seções com a ajuda do "?" |
| `modelo/fluxo.json` | 6 faixas, 7 tipos, 65 passos (com a explicação dos passos sem tela) e 73 ligações |
| `modelo/banco.json` | Regras gerais e 80 tabelas em 9 grupos: para que serve, campos, quem lê e quem grava |
| `modelo/ecossistema.json` | Serviços com situação e custo, integrações, camadas de leitura, matriz de avisos, requisitos de arquivo e o que falta decidir |
| `modelo/dados.json` | Dados fictícios da parte 1: referência, perícias, prazos, conexões, documentos e cálculo |
| `modelo/dados2.json` | Dados fictícios da parte 2: agenda, vistoria, parcelas, modelos, avisos, contas, regras fiscais e exemplos de imposto |
| `modelo/imposto/parametros.csv` | 72 regras fiscais com valor, vigência, ato e link da fonte |
| `modelo/imposto/conferir_exemplos.py` | Segundo caminho dos exemplos de imposto, em Python |
| `modelo/referencia/municipios.json` | 5.571 municípios do IBGE |
| `modelo/referencia/formulario-vistoria.json` | Campos do formulário de vistoria |

Código da página:

| Arquivo | Papel |
|---|---|
| `src/pagina.html` | Esqueleto da página com os marcadores que o `montar.py` preenche |
| `src/estilo.css` | Cores dos 2 temas, cor fixa de cada estado, blocos, molduras, telas, filtros, fluxograma e janela |
| `src/regras.js` | Regras do cadastro e do prazo; a página e os testes usam o mesmo arquivo |
| `src/imposto.js` | Cálculo do imposto da parcela pelas regras vigentes na data; a página e os testes usam o mesmo arquivo |
| `src/app/base.js` | Estado, janela no centro, rotas e topo |
| `src/app/componentes.js` | Campo, abas, passos, cartão de número, filtros, lista e estados |
| `src/app/layout.js` | Arranjo dos blocos pela medida da janela e escala das molduras |
| `src/app/palco.js` | Palco, molduras, carrossel e expandir |
| `src/app/telas1.js` | Telas 1, 2 e 11 |
| `src/app/telas2.js` | Telas 3 a 6 |
| `src/app/telas3.js` | Telas 7 e 8: agenda e vistoria |
| `src/app/dinheiro.js` | Tela 9: parcelas, imposto, recebimentos e fechamento |
| `src/app/telas4.js` | Telas 10, 12 e 13: modelos, avisos e minha conta |
| `src/app/admin.js` | Telas 14 a 18 do administrador |
| `src/app/fluxo.js` | Fluxograma: passo atual, aproximar, afastar, arrastar e faixa compacta |
| `src/app/comentarios.js` | Painel, comentários, fila no aparelho e "Meus comentários" |
| `src/app/tecnica.js` | Parte técnica, lista de telas e guia |
| `src/app/inicio.js` | Liga as partes e abre o endereço pedido |

## Histórico de versões

| Versão | Data | Mudança | Autor |
|---|---|---|---|
| 0.1 | 06/12/2026 | Primeira versão da página de homologação, parte 1: telas 1 a 6 e 11, fluxograma, homologação e parte técnica | Bruno-LSO |
| 0.2 | 06/12/2026 | Parte 2: página numa tela só, telas 7 a 18, imposto por regra vigente, regras fiscais, comentários enviados ao servidor, filtros fixos e correção dos 5 defeitos da parte 1 | Bruno-LSO |
