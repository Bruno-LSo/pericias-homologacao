// src/app/base.js
// Estado da página, utilidades, janela no centro, rotas e casca. Lê só o modelo embutido.
'use strict';

const M = JSON.parse(document.getElementById('modelo').textContent);
const MUNICIPIOS = JSON.parse(document.getElementById('municipios').textContent);
const R = window.Regras;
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

// ---------- utilidades
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (sel, raiz = document) => raiz.querySelector(sel);
const $$ = (sel, raiz = document) => [...raiz.querySelectorAll(sel)];
const clone = (x) => JSON.parse(JSON.stringify(x));
const pericia = (id) => S.app.pericias.find((p) => p.id === id);
const podeVer = (numero, perfil = S.perfil) => telaPorNumero.get(numero).perfis.includes(perfil);
const ehPerito = () => S.perfil === 'perito';

function log(msg, extra) { console.info('[homologacao] ' + msg, extra || ''); }

// ---------- estado
function estadoInicialApp() {
  return {
    login: { email: '', senha: '', erro: '', aviso: '' },
    pp: {
      passo: 0, erros: {}, salvo: false, concluido: false,
      dados: { nome: '', cpf: '', conselho: 'CREA', uf_registro: 'SC', registro: '', cnpj: '', pais: 'BR', tipo_tel: 'celular', ddd: '', telefone: '',
        cep: '', uf: '', municipio: '', bairro: '', logradouro: '', numero: '', complemento: '', rede: 'instagram', rede_id: '' },
      cep: { situacao: '', msg: '' }, simularFalhaCep: false,
      modelos: { m01: true, m02: true, m05: true, m10: true },
      avisos: { prazo: ['celular', 'email'], intimacao: ['celular'], codigo: ['celular', 'email'], resumo: '7h' }
    },
    conectar: novoConectar(),
    hoje: { resolvidos: {}, codigoTRF4: false },
    pericias: clone(D.pericias),
    lista: { modo: 'quadro', busca: '', etapa: '', tribunal: '' },
    pericia: { id: '037', aba: 'resumo', anotacoes: [] },
    documento: { doc: 'proposta', aprovados: {}, preenchidos: {}, editados: {}, editando: null },
    conexoes: clone(D.conexoes),
    historico: clone(D.historico_senha),
    teste: {}
  };
}
function novoConectar() {
  return { busca: '', tribunal: '', usuario: '', senha: '', fase: 'escolher', progresso: 0, processos: 0, documentos: 0, codigo: '', erro: '', recusas: 0 };
}

const salvo = (() => { try { return JSON.parse(localStorage.getItem(CHAVE)) || {}; } catch (e) { return {}; } })();
const S = {
  perfil: salvo.perfil || 'perito',
  plataforma: salvo.plataforma || 'web',
  visao: salvo.visao || 'ambos',
  tema: salvo.tema || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'escuro' : 'claro'),
  rota: { tipo: 'tela', id: 1 },
  passoAtual: 'entrar',
  estadoTela: 'normal',
  homolog: salvo.homolog || {},
  vistas: salvo.vistas || {},
  carrossel: 0,
  app: estadoInicialApp()
};
function guardar() {
  try {
    localStorage.setItem(CHAVE, JSON.stringify({ perfil: S.perfil, plataforma: S.plataforma, visao: S.visao, tema: S.tema, homolog: S.homolog, vistas: S.vistas }));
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

// ---------- janela no centro
// Fecha pelo botão "Fechar", pela tecla Esc e pelo clique que desce e sobe fora da janela.
const J = { el: null, view: null, aoFechar: null, origem: null, apertouFora: false };
function abrirJanela({ titulo, view, html, largura, aoFechar }) {
  const dlg = $('#janela');
  J.view = view || (() => html);
  J.aoFechar = aoFechar || null;
  J.origem = document.activeElement;
  dlg.dataset.largura = largura || 'media';
  $('#janela-titulo').textContent = titulo;
  $('#janela-corpo').innerHTML = J.view();
  if (!dlg.open) dlg.showModal();
  const foco = $('#janela-corpo [autofocus]') || $('#janela-corpo input, #janela-corpo button, #janela-corpo select');
  foco ? foco.focus() : $('#janela-fechar').focus();
}
function fecharJanela() {
  const dlg = $('#janela');
  if (!dlg.open) return;
  dlg.close();
  const cb = J.aoFechar; J.view = null; J.aoFechar = null;
  cb && cb();
  if (J.origem && document.contains(J.origem)) J.origem.focus();
}
function atualizarJanela() {
  const dlg = $('#janela');
  if (dlg.open && J.view) {
    const ativo = document.activeElement;
    const chave = ativo && ativo.closest('#janela') ? (ativo.dataset.campo ? `[data-campo="${ativo.dataset.campo}"]` : ativo.id ? `#${CSS.escape(ativo.id)}` : null) : null;
    let ini = null, fim = null;
    try { ini = ativo.selectionStart; fim = ativo.selectionEnd; } catch (e) { /* campo sem cursor */ }
    $('#janela-corpo').innerHTML = J.view();
    const novo = chave && $('#janela-corpo ' + chave);
    if (novo) { novo.focus(); if (ini != null && novo.setSelectionRange) { try { novo.setSelectionRange(ini, fim); } catch (e) { /* sem cursor */ } } }
  }
}
function ligarJanela() {
  const dlg = $('#janela');
  $('#janela-fechar').addEventListener('click', fecharJanela);
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); fecharJanela(); });
  dlg.addEventListener('pointerdown', (e) => { J.apertouFora = e.target === dlg; });
  dlg.addEventListener('pointerup', (e) => {
    if (J.apertouFora && e.target === dlg) fecharJanela();
    J.apertouFora = false;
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
  if (n) { S.vistas['tela-' + n] = true; }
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

// ---------- casca: seletores do topo
function renderCasca() {
  document.documentElement.dataset.tema = S.tema;
  document.documentElement.style.colorScheme = S.tema === 'escuro' ? 'dark' : 'light';
  $('meta[name="theme-color"]').setAttribute('content', S.tema === 'escuro' ? '#10202B' : '#F7F5F0');
  $('#sel-perfil').value = S.perfil;
  $$('.topo button[data-plataforma]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.plataforma === S.plataforma)));
  $$('.topo button[data-visao]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.visao === S.visao)));
  $('#btn-tema').textContent = S.tema === 'escuro' ? 'Tema claro' : 'Tema escuro';
  document.body.dataset.visao = S.visao;
  const vistas = M.telas.filter((t) => S.vistas['tela-' + t.numero]).length;
  $('#contador-vistas').textContent = `${vistas} de ${M.telas.length} telas vistas`;
}

function renderTudo() {
  renderCasca();
  renderPalco();
  renderHomologacao();
  atualizarJanela();
}

function ligarCasca() {
  $('#sel-perfil').addEventListener('change', (e) => { S.perfil = e.target.value; guardar(); log('perfil: ' + S.perfil); renderTudo(); });
  $$('.topo button[data-plataforma]').forEach((b) => b.addEventListener('click', () => { S.plataforma = b.dataset.plataforma; S.carrossel = 0; guardar(); renderTudo(); }));
  $$('.topo button[data-visao]').forEach((b) => b.addEventListener('click', () => {
    S.visao = b.dataset.visao; guardar(); renderTudo();
    if (S.visao !== 'tela') requestAnimationFrame(mostrarFluxo);
  }));
  $('#btn-tema').addEventListener('click', () => { S.tema = S.tema === 'escuro' ? 'claro' : 'escuro'; guardar(); renderTudo(); });
  $('#btn-lista').addEventListener('click', abrirListaTelas);
  $('#btn-copiar').addEventListener('click', copiarObservacoes);
  window.addEventListener('hashchange', () => {
    const r = lerRota();
    if (r) { const o = S._opcoesRota || {}; S._opcoesRota = null; aplicarRota(r, o); }
  });
  let t = null;
  window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => { ajustarEscala(); ajustarFluxo(); }, 80); });
  document.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || $('#janela').open) return;
    const alvo = e.target;
    if (alvo.closest('input, textarea, select, [contenteditable]')) return;
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    if (alvo.closest('.carrossel')) return;
    const i = ORDEM_PASSOS.indexOf(S.passoAtual);
    const j = e.key === 'ArrowRight' ? Math.min(ORDEM_PASSOS.length - 1, i + 1) : Math.max(0, i - 1);
    if (j !== i) { e.preventDefault(); ir({ tipo: 'passo', id: ORDEM_PASSOS[j] }); }
  });
}

// ---------- ações por delegação: data-acao no clique, data-campo na digitação
const ACOES = {};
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
    fn && fn(alvo.value, alvo, e);
  });
  document.addEventListener('submit', (e) => {
    const f = e.target.closest('form[data-enviar]');
    if (!f) return;
    e.preventDefault();
    const fn = ACOES[f.dataset.enviar];
    fn && fn(null, f, e);
  });
}
const CAMPOS = {};

ACOES.desfazer = () => { const fn = S._desfazer; S._desfazer = null; $('#aviso').classList.remove('visivel'); fn && fn(); };
ACOES['ir-tela'] = (n) => { fecharJanela(); irTela(Number(n)); };
ACOES['ir-passo'] = (id) => { fecharJanela(); ir({ tipo: 'passo', id }); };
ACOES.fechar = () => fecharJanela();
