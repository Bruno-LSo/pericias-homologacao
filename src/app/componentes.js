// src/app/componentes.js
// Peças usadas por todas as telas: ícones, etiquetas de estado, ajuda "?", campo, filtros com etiqueta, cartão de número e estados.
'use strict';

// ---------- ícones (traço, currentColor)
const ICONE = {
  hoje: '<path d="M4 11l8-6 8 6v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>',
  pericias: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 9h8M8 13h8M8 17h5"/>',
  agenda: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  avisos: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  mais: '<circle cx="6" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="18" cy="12" r="1.5"/>',
  dinheiro: '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/>',
  conta: '<circle cx="12" cy="9" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/>',
  painel: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  leitor: '<path d="M4 6h16M4 12h16M4 18h10"/>',
  trilha: '<path d="M5 4v16M5 8h10l-2 3 2 3H5"/>',
  tribunais: '<path d="M3 9l9-5 9 5M5 9v9M19 9v9M9 9v9M15 9v9M3 20h18"/>',
  modelos: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5"/>',
  vistoria: '<rect x="3" y="7" width="18" height="13" rx="2"/><circle cx="12" cy="13.5" r="3.5"/><path d="M9 7l1.5-3h3L15 7"/>',
  ajuda: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5V14M12 17.5v.01"/>',
  voltar: '<path d="M15 5l-7 7 7 7"/>',
  avancar: '<path d="M9 5l7 7-7 7"/>',
  ok: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  falha: '<path d="M6 6l12 12M18 6L6 18"/>',
  fechar: '<path d="M7 7l10 10M17 7L7 17"/>',
  comentar: '<path d="M4 5h16v11H9l-5 4z"/>',
  expandir: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  cadeado: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  nuvem: '<path d="M7 18a4 4 0 0 1-.6-8A6 6 0 0 1 18 9.5 4 4 0 0 1 17 18z"/>',
  filtro: '<path d="M4 6h16M7 12h10M10 18h4"/>',
  foto: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-8 8"/>',
  seta: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  tela: '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>',
  sozinho: '<circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/>',
  alerta: '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17v.01"/>',
  acima: '<path d="M6 15l6-6 6 6"/>',
  abaixo: '<path d="M6 9l6 6 6-6"/>',
  lado: '<rect x="3" y="5" width="8" height="14" rx="1.5"/><rect x="13" y="5" width="8" height="14" rx="1.5"/>'
};
const icone = (nome, rotulo) => `<svg class="ico" viewBox="0 0 24 24" ${rotulo ? `role="img" aria-label="${esc(rotulo)}"` : 'aria-hidden="true"'}>${ICONE[nome] || ''}</svg>`;
const ICONE_TELA = { 3: 'hoje', 4: 'pericias', 5: 'pericias', 6: 'modelos', 7: 'agenda', 8: 'vistoria', 9: 'dinheiro', 10: 'modelos', 11: 'tribunais', 12: 'avisos', 13: 'conta', 14: 'painel', 15: 'conta', 16: 'leitor', 17: 'modelos', 18: 'trilha' };
const NAV_TELAS = [3, 4, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18];

// ---------- etiquetas
const chipEstado = (id, texto) => `<span class="chip estado-${id}"><span class="ponto" aria-hidden="true"></span>${esc(texto || estadoNome.get(id))}</span>`;
const chip = (texto, classe = 'chip-neutro') => `<span class="chip ${classe}">${esc(texto)}</span>`;

// ---------- ajuda "?" de cada seção
function botaoAjuda(tela, secao) {
  const s = telaPorNumero.get(tela).secoes.find((x) => x.id === secao);
  return s ? `<button type="button" class="btn-ajuda" data-acao="ajuda" data-arg="${tela}:${secao}" aria-label="Ajuda: ${esc(s.titulo)}">${icone('ajuda')}</button>` : '';
}
function tituloSecao(tela, secao, extra = '', nivel = 2) {
  const s = telaPorNumero.get(tela).secoes.find((x) => x.id === secao);
  return `<div class="secao-topo"><h${nivel}>${esc(s.titulo)}</h${nivel}>${extra}${botaoAjuda(tela, secao)}</div>`;
}
ACOES.ajuda = (arg) => {
  const [n, id] = arg.split(':');
  const s = telaPorNumero.get(Number(n)).secoes.find((x) => x.id === id);
  abrirJanela({
    titulo: s.titulo, largura: 'estreita', sobre: true,
    html: `<dl class="ajuda">${s.ajuda.para_que ? `
      <dt>Para que a plataforma usa</dt><dd>${esc(s.ajuda.para_que)}</dd>` : ''}
      <dt>O que é</dt><dd>${esc(s.ajuda.o_que_e)}</dd>
      <dt>Como preencher</dt><dd>${esc(s.ajuda.como_preencher)}</dd>
      <dt>Exemplo</dt><dd>${esc(s.ajuda.exemplo)}</dd></dl>`
  });
};

// ---------- campo de formulário com rótulo, dica e erro ligados
function campo(ctx, o) {
  const id = ctx.id(o.nome);
  const erro = o.erro ? `<p class="campo-erro" id="${id}-erro">${esc(o.erro)}</p>` : '';
  const dica = o.dica ? `<p class="campo-dica" id="${id}-dica">${esc(o.dica)}</p>` : '';
  const desc = [o.erro ? id + '-erro' : '', o.dica ? id + '-dica' : ''].filter(Boolean).join(' ');
  const comum = `id="${id}" name="${esc(o.nome)}" ${desc ? `aria-describedby="${desc}"` : ''} ${o.erro ? 'aria-invalid="true"' : ''} ${o.attrs || ''}`;
  let controle;
  if (o.opcoes) {
    controle = `<select ${comum}>${o.vazio != null ? `<option value="">${esc(o.vazio)}</option>` : ''}${o.opcoes.map(([v, t]) => `<option value="${esc(v)}" ${String(v) === String(o.valor) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
  } else if (o.tipo === 'textarea') {
    controle = `<textarea ${comum} rows="${o.linhas || 3}">${esc(o.valor)}</textarea>`;
  } else {
    controle = `<input ${comum} type="${o.tipo || 'text'}" value="${esc(o.valor)}">`;
  }
  if (o.prefixo) controle = `<div class="com-prefixo"><span class="prefixo" aria-hidden="true">${esc(o.prefixo)}</span>${controle}</div>`;
  return `<div class="campo ${o.classe || ''}"><label for="${id}">${esc(o.rotulo)}</label>${controle}${dica}${erro}</div>`;
}
// Valor em reais digitado ("1.234,56") para centavos; vazio ou inválido devolve null.
function lerReais(txt) {
  const t = String(txt || '').trim().replace(/^R\$\s*/, '');
  if (!/^\d{1,3}(\.\d{3})*(,\d{1,2})?$|^\d+(,\d{1,2})?$/.test(t)) return null;
  const [int, dec = ''] = t.replace(/\./g, '').split(',');
  return Number(int) * 100 + Number((dec + '00').slice(0, 2));
}
const reaisCampo = (c) => (c == null ? '' : (c / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));

// ---------- abas e passos
function abas(ctx, chave, lista, atual, acao) {
  return `<div class="abas" role="tablist" aria-label="${esc(chave)}">${lista.map(([k, n]) => `<button type="button" role="tab" class="aba" id="${ctx.id('aba-' + chave + '-' + k)}" aria-selected="${atual === k}" data-acao="${acao}" data-arg="${k}">${esc(n)}</button>`).join('')}</div>`;
}
function passosBarra(lista, atual, acao) {
  const pct = Math.round(((atual + 1) / lista.length) * 100);
  return `<div class="passos-barra"><p class="passos-texto"><span class="forte">Passo ${atual + 1} de ${lista.length}:</span> ${esc(lista[atual][1])}</p>
    <div class="passos-pontos" role="group" aria-label="Passos">${lista.map(([, n], i) => `<button type="button" class="passo-ponto ${i < atual ? 'feito' : ''}" data-acao="${acao}" data-arg="${i}" ${i === atual ? 'aria-current="step"' : ''} aria-label="Passo ${i + 1}: ${esc(n)}"></button>`).join('')}</div>
    <span class="so-leitor">${pct}% dos passos</span></div>`;
}

// ---------- cartão de número: cada número abre a própria lista
function cartaoNumero({ acao, arg, n, rotulo, detalhe = '', estado = '', moeda = false, chave }) {
  const valor = moeda ? `<span class="numero numero-moeda tabular">${R.moeda(n)}</span>` : `<span class="numero tabular" data-contar="${n}" data-chave="${chave || arg}">${n}</span>`;
  return `<button type="button" class="numero-cartao ${estado ? 'borda-' + estado : ''}" data-acao="${acao}" data-arg="${esc(arg)}">${valor}<span class="numero-rotulo">${esc(rotulo)}</span>${detalhe ? `<span class="numero-detalhe">${detalhe}</span>` : ''}</button>`;
}

// ---------- filtros: barra fixa, etiqueta por filtro ativo com "x", "Limpar filtros" e a contagem "4 de 11"
// cfg: { chave, busca: 'texto do placeholder' | null, lista: [{ id, rotulo, opcoes: [[v, t]] }], total, vistos }
function estadoFiltro(chave) {
  return (S.app.filtros[chave] = S.app.filtros[chave] || { busca: '', v: {} });
}
function filtrosAtivos(cfg) {
  const f = estadoFiltro(cfg.chave);
  return cfg.lista.filter((x) => f.v[x.id] != null && f.v[x.id] !== '');
}
function filtros(ctx, cfg) {
  const f = estadoFiltro(cfg.chave);
  const ativos = filtrosAtivos(cfg);
  const nAtivos = ativos.length + (f.busca.trim() ? 1 : 0);
  const sel = (x, extraAttrs = '') => {
    const opc = x.opcoes.map(([v, t]) => `<option value="${esc(v)}" ${String(f.v[x.id] ?? '') === String(v) ? 'selected' : ''}>${esc(t)}</option>`).join('');
    return `<select ${extraAttrs} data-mudar="filtro-set" data-arg="${cfg.chave}|${x.id}"><option value="">${esc(x.todos || 'Todos')}</option>${opc}</select>`;
  };
  const inline = cfg.lista.map((x) => `<label class="filtro-sel"><span>${esc(x.rotulo)}</span>${sel(x, `id="${ctx.id('f-' + cfg.chave + '-' + x.id)}"`)}</label>`).join('');
  const busca = cfg.busca != null ? `<label class="filtro-busca"><span class="so-leitor">Buscar</span><input type="search" id="${ctx.id('fb-' + cfg.chave)}" value="${esc(f.busca)}" placeholder="${esc(cfg.busca)}" autocomplete="off" data-campo="filtro-busca.${cfg.chave}"></label>` : '';
  const chips = ativos.map((x) => {
    const t = (x.opcoes.find(([v]) => String(v) === String(f.v[x.id])) || ['', f.v[x.id]])[1];
    return `<span class="chip-filtro"><span class="chip-filtro-texto">${esc(x.rotulo)}: <b>${esc(t)}</b></span>${sel(x, `class="chip-filtro-sel" aria-label="Trocar ${esc(x.rotulo)}"`)}<button type="button" class="chip-filtro-x" data-acao="filtro-tirar" data-arg="${cfg.chave}|${x.id}" aria-label="Tirar o filtro ${esc(x.rotulo)}">${icone('fechar')}</button></span>`;
  }).join('');
  const contagem = nAtivos ? `<span class="filtros-contagem tabular" role="status"><b>${num(cfg.vistos)} de ${num(cfg.total)}</b></span>` : '';
  const limpar = nAtivos ? `<button type="button" class="btn btn-texto btn-peq" data-acao="filtro-limpar" data-arg="${cfg.chave}">Limpar filtros</button>` : '';
  const botao = cfg.lista.length ? `<button type="button" class="btn btn-secundario btn-peq btn-filtros" data-acao="filtro-janela" data-arg="${cfg.chave}">${icone('filtro')}Filtros${ativos.length ? ` (${ativos.length})` : ''}</button>` : '';
  S._cfgFiltros = S._cfgFiltros || {};
  S._cfgFiltros[cfg.chave] = cfg;
  return `<div class="filtros-barra" role="search" aria-label="Filtros">
    <div class="filtros-linha">${busca}${inline}${botao}${contagem}</div>
    ${chips || limpar ? `<div class="chips-linha">${chips}${limpar}</div>` : ''}</div>`;
}
// Filtra a lista com os filtros ativos. campos: { id: (item) => valor }; texto: (item) => texto da busca
function aplicarFiltros(chave, itens, campos, texto) {
  const f = estadoFiltro(chave);
  const q = f.busca.trim().toLowerCase();
  return itens.filter((it) => Object.entries(f.v).every(([k, v]) => v === '' || v == null || !campos[k] || String(campos[k](it)) === String(v))
    && (!q || !texto || texto(it).toLowerCase().includes(q)));
}
CAMPOS['filtro-busca.*'] = (el) => { estadoFiltro(el.dataset.campo.split('.')[1]).busca = el.value; renderTudo(); };
ACOES['filtro-set'] = (v, el) => {
  const [chave, id] = el.dataset.arg.split('|');
  estadoFiltro(chave).v[id] = v;
  renderTudo();
};
ACOES['filtro-tirar'] = (arg) => {
  const [chave, id] = arg.split('|');
  delete estadoFiltro(chave).v[id];
  renderTudo();
};
ACOES['filtro-limpar'] = (chave) => { S.app.filtros[chave] = { busca: '', v: {} }; renderTudo(); };
ACOES['filtro-janela'] = (chave) => {
  abrirJanela({
    titulo: 'Filtros', largura: 'estreita', sobre: true,
    view: () => {
      const cfg = S._cfgFiltros[chave];
      const f = estadoFiltro(chave);
      return `<div class="filtros-janela">${cfg.lista.map((x) => `<div class="campo"><label for="fj-${chave}-${x.id}">${esc(x.rotulo)}</label><select id="fj-${chave}-${x.id}" data-mudar="filtro-set" data-arg="${chave}|${x.id}"><option value="">${esc(x.todos || 'Todos')}</option>${x.opcoes.map(([v, t]) => `<option value="${esc(v)}" ${String(f.v[x.id] ?? '') === String(v) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></div>`).join('')}
        <p class="contagem tabular"><b>${num(cfg.vistos)} de ${num(cfg.total)}</b> na lista</p>
        <div class="janela-acoes"><button type="button" class="btn btn-texto" data-acao="filtro-limpar" data-arg="${chave}">Limpar filtros</button><button type="button" class="btn btn-primario" data-acao="fechar">Ver a lista</button></div></div>`;
    }
  });
};

// ---------- lista com cabeçalho fixo e contagem
function listaCaixa(titulo, qtd, corpo, unidade = ['item', 'itens']) {
  return `<section class="lista-caixa"><div class="lista-cabeca"><h2>${esc(titulo)}</h2><span class="suave tabular">${plural(qtd, unidade[0], unidade[1])}</span></div>${corpo}</section>`;
}
const linhaLista = ({ titulo, sub = '', lado = '', classe = '' }) => `<li class="linha-lista ${classe}"><div class="linha-texto"><p class="forte">${titulo}</p>${sub ? `<p class="suave">${sub}</p>` : ''}</div>${lado ? `<div class="linha-lado">${lado}</div>` : ''}</li>`;
const semItens = (txt, acao = '') => `<div class="estado estado-peq" role="status"><p>${esc(txt)}</p>${acao}</div>`;
