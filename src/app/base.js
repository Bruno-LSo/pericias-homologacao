// src/app/base.js
// Estado da página, utilidades, janelas no centro, rotas e ações. Lê só o modelo embutido.
'use strict';

const M = JSON.parse(document.getElementById('modelo').textContent);
const MUNICIPIOS = JSON.parse(document.getElementById('municipios').textContent);
const R = window.Regras;
const IMP = window.Imposto;
const P = M.produto;
const D = M.dados;
const HOJE = P.hoje;
const CHAVE = 'pericias-homologacao-v1';
const reduzMovimento = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const telaPorNumero = new Map(M.telas.map((t) => [t.numero, t]));
const passoPorId = new Map(M.fluxo.passos.map((p) => [p.id, p]));
const faixaIndice = new Map(M.fluxo.faixas.map((f, i) => [f.id, i]));
const ORDEM_PASSOS = [...M.fluxo.passos].sort((a, b) => a.col - b.col || faixaIndice.get(a.faixa) - faixaIndice.get(b.faixa)).map((p) => p.id);
const perfilPorId = new Map(P.perfis.map((p) => [p.id, p]));
const etapaNome = new Map(D.etapas.map((e) => [e.id, e.nome]));
const estadoNome = new Map(P.estados.map((e) => [e.id, e.nome]));
const regimeNome = new Map(D.regimes.map((r) => [r.id, r.nome]));

// ---------- utilidades
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (sel, raiz = document) => raiz.querySelector(sel);
const $$ = (sel, raiz = document) => [...raiz.querySelectorAll(sel)];
const clone = (x) => JSON.parse(JSON.stringify(x));
const pericia = (id) => S.app.pericias.find((p) => p.id === id);
const podeVer = (numero, perfil = S.perfil) => telaPorNumero.get(numero).perfis.includes(perfil);
const ehPerito = () => S.perfil === 'perito';
const num = (n) => Number(n).toLocaleString('pt-BR');
const plural = (n, um, varios) => `${num(n)} ${n === 1 ? um : varios}`;
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const nomeMes = (aaaamm) => { const [a, m] = aaaamm.split('-'); return `${MESES[Number(m) - 1]} de ${a}`; };
const dataHora = (s) => { const [d, h] = s.split(' '); return `${R.data(d)}${h ? ' às ' + h.replace(/^0/, '').replace(':', 'h') : ''}`; };

function log(msg, extra) { console.info('[homologacao] ' + msg, extra || ''); }

// ---------- estado
function estadoInicialApp() {
  const fiscal = estadoFiscalInicial();
  return {
    login: { email: '', senha: '', erro: '', aviso: '' },
    pp: {
      passo: 0, erros: {}, concluido: false,
      dados: { nome: '', cpf: '', conselho: 'CREA', uf_registro: 'SC', registro: '', cnpj: '', regime: '', municipio_iss: 'criciuma', inss_outra_fonte: '',
        rbt12: '', folha12: '', caixa: '', pais: 'BR', tipo_tel: 'celular', ddd: '', telefone: '', email: '',
        cep: '', uf: '', municipio: '', bairro: '', logradouro: '', numero: '', complemento: '', rede: 'instagram', rede_id: '' },
      cep: { situacao: '', msg: '' }, simularFalhaCep: false,
      modelos: { m01: true, m02: true, m05: true, m10: true },
      avisos: { prazo: ['celular', 'email'], intimacao: ['celular'], codigo: ['celular', 'email'], resumo: '7h' }
    },
    conectar: novoConectar(),
    hoje: { resolvidos: {} },
    pericias: clone(D.pericias),
    pericia: { id: '037', aba: 'resumo', anotacoes: [] },
    documento: { doc: 'proposta', aprovados: {}, preenchidos: {}, editados: {}, editando: null },
    conexoes: clone(D.conexoes).map((c) => ({ ...c, codigo: D.conexoes_codigo[c.tribunal] || 'perito' })),
    historico: clone(D.historico_senha),
    teste: {},
    filtros: {},
    agenda: { modo: 'mes', mes: '2026-12', semana: '2026-12-07', dia: '2026-12-10', itens: clone(D.agenda) },
    vistoria: { ...clone(D.vistoria), semInternet: false, fila: [], enviados: 0, concluida: false, aba: 'formulario', passo: 0 },
    dinheiro: { aba: 'parcelas', parcelas: clone(D.parcelas), despesas: clone(D.despesas), fechamentos: clone(D.fechamentos), regime: clone(D.regime_conta), lanc: null },
    fiscal,
    modelos: { lista: clone(D.modelos), versoes: {}, estilo: clone(D.estilo), aba: 'biblioteca' },
    avisos: { lista: clone(D.avisos), pref: clone(D.avisos_pref), aba: 'caixa' },
    conta: { aba: 'dados', equipe: clone(D.equipe), convites: [], autorizacoes: clone(D.autorizacoes), sessoes: clone(D.sessoes) },
    admin: { contas: clone(D.contas), trilha: clone(D.trilha), aba17: 'parametros' }
  };
}
function novoConectar() {
  return { busca: '', tribunal: '', usuario: '', senha: '', forma: '', aceiteChave: false, chave: '', fase: 'escolher', progresso: 0, processos: 0, documentos: 0, codigo: '', erro: '', recusas: 0 };
}
// Antes de "Conferir e aplicar", a regra atingida pela mudança nova ainda não tem data de fim.
function estadoFiscalInicial() {
  const params = clone(M.parametros);
  const mudancas = clone(D.mudancas_fiscais);
  mudancas.filter((m) => m.situacao === 'nova' && m.aplicar).forEach((m) => {
    params.filter((p) => p.chave === m.aplicar.chave).forEach((p) => { p.fim = ''; });
  });
  return { params, mudancas, versao: 3, aplicadas: [] };
}

const salvo = (() => { try { return JSON.parse(localStorage.getItem(CHAVE)) || {}; } catch (e) { return {}; } })();
const S = {
  perfil: salvo.perfil || 'perito',
  plataforma: salvo.plataforma || 'web',
  tema: salvo.tema || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'escuro' : 'claro'),
  rota: { tipo: 'tela', id: 1 },
  passoAtual: 'entrar',
  estadoTela: 'normal',
  vistas: salvo.vistas || {},
  guiaVisto: !!salvo.guiaVisto,
  carrossel: 0,
  expandido: null,
  app: estadoInicialApp()
};
function guardar() {
  try {
    localStorage.setItem(CHAVE, JSON.stringify({ perfil: S.perfil, plataforma: S.plataforma, tema: S.tema, vistas: S.vistas, guiaVisto: S.guiaVisto }));
  } catch (e) { log('não foi possível guardar no navegador', e); }
}

// ---------- aviso curto (toast)
let avisoTimer = null;
function avisar(texto, desfazer) {
  const caixa = $('#aviso');
  caixa.innerHTML = `<span>${esc(texto)}</span>` + (desfazer ? '<button type="button" class="btn btn-texto" data-acao="desfazer">Desfazer</button>' : '');
  caixa.classList.add('visivel');
  avisoTimer && clearTimeout(avisoTimer);
  S._desfazer = desfazer || null;
  avisoTimer = setTimeout(() => { caixa.classList.remove('visivel'); S._desfazer = null; }, desfazer ? 6000 : 3500);
}

// ---------- janelas no centro: até 2 empilhadas
// Fecha pelo botão "Fechar", pela tecla Esc e pelo clique que desce e sobe fora da janela.
// Clicar dentro e arrastar para fora não fecha. O foco fica preso na janela e volta para a origem.
const JANELAS = ['janela', 'janela2'].map((id) => ({ id, view: null, aoFechar: null, origem: null, apertouFora: false }));
const janelaAberta = () => JANELAS.filter((j) => $('#' + j.id).open);
function abrirJanela({ titulo, view, html, largura, aoFechar, sobre, expansao }) {
  const abertas = janelaAberta();
  // Com a tela expandida aberta, toda janela nova abre por cima dela.
  const J = (sobre && abertas.length) || ($('#janela').open && JANELAS[0].expansao) ? JANELAS[1] : JANELAS[0];
  if (J === JANELAS[0]) J.expansao = !!expansao;
  const dlg = $('#' + J.id);
  if (J === JANELAS[0] && JANELAS[1] && $('#janela2').open) fecharJanela(JANELAS[1]);
  const trocando = dlg.open && J.aoFechar;
  if (trocando) { const cb = J.aoFechar; J.aoFechar = null; cb(); }
  J.view = view || (() => html);
  J.aoFechar = aoFechar || null;
  if (!dlg.open) {
    J.origem = document.activeElement;
    // se a origem for redesenhada com a janela aberta, o foco volta ao botão equivalente
    const o = J.origem;
    J.origemSel = o && o.dataset && o.dataset.acao ? `[data-acao="${o.dataset.acao}"]${o.dataset.arg != null ? `[data-arg="${CSS.escape(o.dataset.arg)}"]` : ''}` : (o && o.id ? '#' + CSS.escape(o.id) : '');
  }
  dlg.dataset.largura = largura || 'media';
  $(`#${J.id}-titulo`).textContent = titulo;
  $(`#${J.id}-corpo`).innerHTML = J.view();
  if (!dlg.open) dlg.showModal();
  $(`#${J.id}-corpo`).scrollTop = 0;
  const foco = $(`#${J.id}-corpo [autofocus]`) || $(`#${J.id}-corpo input:not([type=hidden]), #${J.id}-corpo select, #${J.id}-corpo textarea`);
  foco ? foco.focus() : $(`#${J.id}-fechar`).focus();
  return J;
}
function fecharJanela(J) {
  if (!J || typeof J === 'string') J = janelaAberta().pop();
  if (!J) return;
  const dlg = $('#' + J.id);
  if (!dlg.open) return;
  if (J === JANELAS[0] && $('#janela2').open) fecharJanela(JANELAS[1]);
  dlg.close();
  const cb = J.aoFechar; J.view = null; J.aoFechar = null; J.expansao = false;
  $(`#${J.id}-corpo`).innerHTML = '';
  cb && cb();
  devolverFoco(J.origem, J.origemSel);
  // o arranjo redesenha a barra no quadro seguinte; confere de novo depois dele
  requestAnimationFrame(() => requestAnimationFrame(() => { if (!janelaAberta().length) devolverFoco(J.origem, J.origemSel); }));
}
function devolverFoco(origem, sel) {
  const ativo = document.activeElement;
  if (ativo && ativo !== document.body && document.contains(ativo) && !ativo.closest('dialog')) return;
  let volta = origem && document.contains(origem) ? origem : null;
  if (!volta && sel) volta = $$(sel).find((el) => el.checkVisibility()) || null;
  if (volta) volta.focus({ preventScroll: true });
}
function atualizarJanela() {
  JANELAS.forEach((J) => {
    const dlg = $('#' + J.id);
    if (!dlg.open || !J.view) return;
    const corpo = $(`#${J.id}-corpo`);
    const ativo = document.activeElement;
    const chave = ativo && ativo.closest('#' + J.id) ? (ativo.dataset.campo ? `[data-campo="${ativo.dataset.campo}"]` : ativo.id ? `#${CSS.escape(ativo.id)}` : null) : null;
    let ini = null, fim = null;
    try { ini = ativo.selectionStart; fim = ativo.selectionEnd; } catch (e) { /* campo sem cursor */ }
    const rolagens = $$('[data-rola]', corpo).map((el) => [el.dataset.rola, el.scrollTop]);
    const topo = corpo.scrollTop;
    corpo.innerHTML = J.view();
    corpo.scrollTop = topo;
    rolagens.forEach(([k, v]) => { const el = $(`[data-rola="${k}"]`, corpo); if (el) el.scrollTop = v; });
    const novo = chave && $(chave, corpo);
    if (novo) { novo.focus({ preventScroll: true }); if (ini != null && novo.setSelectionRange) { try { novo.setSelectionRange(ini, fim); } catch (e) { /* sem cursor */ } } }
  });
}
function ligarJanela() {
  JANELAS.forEach((J) => {
    const dlg = $('#' + J.id);
    $(`#${J.id}-fechar`).addEventListener('click', () => fecharJanela(J));
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); fecharJanela(J); });
    dlg.addEventListener('pointerdown', (e) => { J.apertouFora = e.target === dlg; });
    dlg.addEventListener('pointerup', (e) => {
      if (J.apertouFora && e.target === dlg) fecharJanela(J);
      J.apertouFora = false;
    });
    // Tab e Shift+Tab giram dentro da janela; o foco não sai para a página nem para o navegador
    dlg.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab') return;
      const focaveis = $$('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])', dlg).filter((el) => !el.disabled && el.checkVisibility());
      if (!focaveis.length) return;
      const i = focaveis.indexOf(document.activeElement);
      const prox = e.shiftKey ? (i <= 0 ? focaveis.length - 1 : i - 1) : (i === -1 || i === focaveis.length - 1 ? 0 : i + 1);
      e.preventDefault();
      focaveis[prox].focus();
    });
  });
}

// ---------- rotas: #tela-3 ou #passo-e9
function lerRota() {
  const h = decodeURIComponent(location.hash.replace(/^#/, ''));
  let m = h.match(/^tela-(\d+)$/);
  if (m && telaPorNumero.has(Number(m[1]))) return { tipo: 'tela', id: Number(m[1]) };
  m = h.match(/^passo-([a-z0-9-]+)$/);
  if (m && passoPorId.has(m[1])) return { tipo: 'passo', id: m[1] };
  return null;
}
function ir(destino, opcoes = {}) {
  const hash = destino.tipo === 'tela' ? `#tela-${destino.id}` : `#passo-${destino.id}`;
  if (location.hash === hash) aplicarRota(destino, opcoes);
  else { S._opcoesRota = opcoes; location.hash = hash; }
}
const irTela = (n, opcoes) => ir({ tipo: 'tela', id: n }, opcoes);

function aplicarRota(rota, opcoes = {}) {
  const anterior = S.rota;
  S.rota = rota;
  if (rota.tipo === 'passo') S.passoAtual = rota.id;
  else {
    const doPasso = passoPorId.get(S.passoAtual);
    if (!opcoes.manterPasso && (!doPasso || doPasso.tela !== rota.id)) {
      const p = M.fluxo.passos.find((x) => x.tela === rota.id);
      if (p) S.passoAtual = p.id;
    }
  }
  const n = telaDaRota();
  if (n) S.vistas['tela-' + n] = true;
  if (rota.tipo === 'passo') S.vistas['passo-' + rota.id] = true;
  guardar();
  const mudou = !anterior || anterior.tipo !== rota.tipo || anterior.id !== rota.id;
  S._entrando = mudou;
  renderTudo();
  marcarPassoAtual(mudou);
  document.title = `${tituloRota()} | ${P.nome}`;
}
function telaDaRota() {
  if (S.rota.tipo === 'tela') return S.rota.id;
  return passoPorId.get(S.rota.id).tela || null;
}
function tituloRota() {
  if (S.rota.tipo === 'tela') return `Tela ${S.rota.id} ${telaPorNumero.get(S.rota.id).nome}`;
  return `Passo ${passoPorId.get(S.rota.id).nome}`;
}

function renderTudo() {
  renderCasca();
  renderPalco();
  renderPainel();
  renderFaixaFluxo();
  atualizarJanela();
  agendarLayout();
}

// ---------- ações por delegação: data-acao no clique, data-campo na digitação, data-mudar na troca
const ACOES = {};
const CAMPOS = {};
function ligarDelegacao() {
  document.addEventListener('click', (e) => {
    const alvo = e.target.closest('[data-acao]');
    if (!alvo || alvo.disabled) return;
    const fn = ACOES[alvo.dataset.acao];
    if (!fn) { log('ação sem tratador: ' + alvo.dataset.acao); return; }
    e.preventDefault();
    try { fn(alvo.dataset.arg, alvo, e); } catch (err) { console.error('[homologacao] falha na ação ' + alvo.dataset.acao, err); avisar('Algo falhou nesta ação. Recarregue a página.'); }
  });
  document.addEventListener('input', (e) => {
    const alvo = e.target.closest('[data-campo]');
    if (!alvo) return;
    const fn = CAMPOS[alvo.dataset.campo] || CAMPOS[alvo.dataset.campo.split('.')[0] + '.*'];
    fn && fn(alvo, e);
  });
  document.addEventListener('change', (e) => {
    const alvo = e.target.closest('[data-mudar]');
    if (!alvo) return;
    const fn = ACOES[alvo.dataset.mudar];
    try { fn && fn(alvo.type === 'checkbox' ? alvo.checked : alvo.value, alvo, e); } catch (err) { console.error('[homologacao] falha na troca ' + alvo.dataset.mudar, err); avisar('Algo falhou nesta ação. Recarregue a página.'); }
  });
  document.addEventListener('submit', (e) => {
    const f = e.target.closest('form[data-enviar]');
    if (!f) return;
    e.preventDefault();
    const fn = ACOES[f.dataset.enviar];
    try { fn && fn(f.dataset.arg, f, e); } catch (err) { console.error('[homologacao] falha no envio ' + f.dataset.enviar, err); avisar('Algo falhou nesta ação. Recarregue a página.'); }
  });
}

ACOES.desfazer = () => { const fn = S._desfazer; S._desfazer = null; $('#aviso').classList.remove('visivel'); fn && fn(); };
ACOES['ir-tela'] = (n) => { fecharTudo(); irTela(Number(n)); };
ACOES['ir-passo'] = (id) => { fecharTudo(); ir({ tipo: 'passo', id }); };
ACOES.fechar = () => fecharJanela();
// Fecha as janelas de cima; a tela expandida continua aberta para o uso seguir dentro dela.
function fecharTudo() { let j; while ((j = janelaAberta().pop()) && !j.expansao) fecharJanela(j); }
