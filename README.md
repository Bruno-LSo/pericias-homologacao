# Plataforma de Perícias: página de homologação

Página estática para o cliente ver, testar e homologar a Plataforma de Perícias, da HoldUp. Esta é a parte 1: as telas 1, 2, 3, 4, 5, 6 e 11 funcionam; as telas 7 a 10 e 12 a 18 aparecem como "Tela em desenho".

Todo dado da página é fictício. A perita do exemplo é Ana Beatriz Moreira, CREA-SC 999999-9. As contas de demonstração usam o domínio `pericias.example`.

## O que a página mostra

- Palco com a tela que funciona, em 3 molduras: Web (1.366 px), iOS (390 px) e Android (412 px), ou as 3 lado a lado. Em tela estreita, "Lado a lado" vira carrossel.
- Seletor de perfil: perito, assistente, financeiro e administrador. Cada perfil vê só as telas dele.
- Fluxograma do sistema em 6 faixas, do tribunal até o aviso. O passo atual fica marcado com "Você está aqui". O fluxograma aproxima, afasta e anda com mouse, teclado e toque.
- Passo sem tela mostra um cartão: o que faz, quando roda, o que lê, o que grava e o que acontece se falhar.
- Homologação: em cada tela e em cada passo, "Aprovo" ou "Pedir ajuste" e uma observação. As observações ficam guardadas no navegador. "Copiar minhas observações" copia tudo, pronto para enviar.
- Parte técnica: tabelas do banco, ecossistema, integração com o tribunal, perfis e telas, lista de telas e o que falta decidir.

Cada tela tem endereço próprio (`#tela-3`) e cada passo também (`#passo-e5`). As setas do teclado andam entre os passos.

## Como montar

```
python montar.py
```

O `montar.py` lê o modelo, confere a coerência (telas, passos, ligações, tabelas, perfis, cálculo da perícia 037) e grava o `index.html`. As fontes Sora entram no arquivo em base64; a página abre direto do disco, sem servidor e sem rede. Erro no modelo para a montagem com a lista dos problemas.

Para atualizar a lista de municípios do IBGE (usada no cadastro):

```
python ferramentas/baixar_municipios.py
```

## Como testar

Os testes usam o Python 3.12 com pytest e o Node.js para rodar o mesmo `src/regras.js` da página.

```
py -3.12 -m pytest -q
```

- `testes/test_modelo.py`: coerência do modelo e contagens (18 telas, 50 passos, 54 ligações, 76 tabelas).
- `testes/test_regras.py`: CPF, CNPJ, telefone, DDD, CEP, rede social e estado do prazo. CPF e CNPJ válidos vêm de um gerador independente em Python.

Provas no navegador (Chromium do Playwright, 1 navegador por vez):

```
powershell -File ferramentas/na_vez.ps1 py -3.12 ferramentas/conferir.py
```

- `navegacao`: cada tela em cada perfil, cada passo, setas, 4 plataformas, 3 visões, 2 temas, 6 endereços diretos, as 3 formas de fechar a janela e o arrasto que não fecha, login, código do tribunal e cópia das observações.
- `capturas`: 104 imagens em `capturas/finais` (2 temas, larguras de 280 a 2.560 px).
- `desempenho`: peso do `index.html` e tempo até a página ficar usável.

O resultado fica em `capturas/conferencia.json`. A pasta `capturas/` não vai para o repositório. O `na_vez.ps1` só roda o comando quando não há outro navegador de teste aberto e há 3 GB de memória livres.

## Estrutura do modelo

Um modelo só alimenta o palco, o fluxograma e a parte técnica.

| Arquivo | Conteúdo |
|---|---|
| `modelo/produto.json` | Nome, versão, perfis com a tela inicial e a barra de cada um, estados com a cor, plataformas e visões |
| `modelo/telas.json` | 18 telas: nome, parte, endereço, perfis, funcionalidades, ações e seções com a ajuda do "?" |
| `modelo/fluxo.json` | 6 faixas, 7 tipos, 50 passos (com a explicação dos passos sem tela) e 54 ligações |
| `modelo/banco.json` | Regras gerais e 76 tabelas em 9 grupos: para que serve, campos, quem lê e quem grava |
| `modelo/ecossistema.json` | Serviços com situação e custo, integrações, camadas de leitura, matriz de avisos, requisitos de arquivo e o que falta decidir |
| `modelo/dados.json` | Dados fictícios: referência (países, UFs, DDDs, redes, conselhos, tribunais), perícias, prazos, conexões, documentos e cálculo |
| `modelo/referencia/municipios.json` | 5.571 municípios do IBGE |

Código da página:

| Arquivo | Papel |
|---|---|
| `src/pagina.html` | Esqueleto da página com os marcadores que o `montar.py` preenche |
| `src/estilo.css` | Cores dos 2 temas, cor fixa de cada estado, molduras, telas, fluxograma e janela |
| `src/regras.js` | Regras do cadastro e do prazo; a página e os testes usam o mesmo arquivo |
| `src/app/base.js` | Estado, janela no centro, rotas e topo |
| `src/app/telas.js` | Palco, molduras e as telas 1, 2, 3, 4, 5, 6 e 11 |
| `src/app/fluxo.js` | Fluxograma: passo atual, aproximar, afastar e arrastar |
| `src/app/homologacao.js` | Aprovo, Pedir ajuste, observações, lista de telas e cópia |
| `src/app/inicio.js` | Liga as partes e abre o endereço pedido |

## Histórico de versões

| Versão | Data | Mudança | Autor |
|---|---|---|---|
| 0.1 | 06/12/2026 | Primeira versão da página de homologação, parte 1: telas 1 a 6 e 11, fluxograma, homologação e parte técnica | Bruno-LSO |
