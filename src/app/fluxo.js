// src/app/fluxo.js
// Fluxograma: o SVG vem pronto do montar.py. Aqui ficam o passo atual, aproximar, afastar, arrastar e expandir.
// Os nomes das faixas ficam numa coluna fora do desenho; o arraste para nas bordas do desenho, e nada fica cortado.
// Zoom por nível de leitura: texto que ficaria abaixo de 11 px some, e a caixa do passo continua com o nome no "title".
'use strict';

const F = { vb: null, escala: 1, cont: null, ponteiros: new Map(), arrasto: null, pinca: null, anim: null, modo: 'cheio', iniciado: false };
const FONTE_NOME = 13; // px do nome do passo na escala 1
const FONTE_TIPO = 11; // px do tipo e da etiqueta da tela na escala 1
const LEGIVEL = 11;
const areaFluxo = () => $('#fluxo-desenho').getBoundingClientRect();

function ligarFluxo() {
  const caixa = $('#fluxo-desenho');
  const svg = $('#fluxo-svg');
  F.cont = { w: Number(svg.dataset.largura), h: Number(svg.dataset.altura), faixa: Number(svg.dataset.faixa) };
  caixa.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    F.ponteiros.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try { caixa.setPointerCapture(e.pointerId); } catch (err) { /* ponteiro já solto */ }
    if (F.ponteiros.size === 1) F.arrasto = { x: e.clientX, y: e.clientY, vb: { ...F.vb }, moveu: false, alvo: e.target.closest('.passo') };
    if (F.ponteiros.size === 2) {
      const [a, b] = [...F.ponteiros.values()];
      F.pinca = { d: Math.hypot(a.x - b.x, a.y - b.y), escala: F.escala };
      F.arrasto = null;
    }
  });
  caixa.addEventListener('pointermove', (e) => {
    if (!F.ponteiros.has(e.pointerId)) return;
    F.ponteiros.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (F.pinca && F.ponteiros.size === 2) {
      const [a, b] = [...F.ponteiros.values()];
      const r = areaFluxo();
      zoomEm(F.pinca.escala * (Math.hypot(a.x - b.x, a.y - b.y) / F.pinca.d), (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top);
      return;
    }
    const g = F.arrasto;
    if (!g) return;
    const dx = e.clientX - g.x, dy = e.clientY - g.y;
    if (!g.moveu && Math.hypot(dx, dy) < 5) return;
    g.moveu = true;
    caixa.classList.add('arrastando');
    F.vb.x = g.vb.x - dx / F.escala;
    F.vb.y = g.vb.y - dy / F.escala;
    limitarVB(); aplicarVB();
  });
  const soltar = (e) => {
    const g = F.arrasto;
    F.ponteiros.delete(e.pointerId);
    if (F.ponteiros.size < 2) F.pinca = null;
    caixa.classList.remove('arrastando');
    if (g && !g.moveu && g.alvo && e.type === 'pointerup') escolherPasso(g.alvo.dataset.id);
    if (F.ponteiros.size === 0) F.arrasto = null;
  };
  caixa.addEventListener('pointerup', soltar);
  caixa.addEventListener('pointercancel', soltar);
  caixa.addEventListener('wheel', (e) => {
    const r = areaFluxo();
    if (e.ctrlKey || e.metaKey) { e.preventDefault(); zoomEm(F.escala * Math.exp(-e.deltaY * 0.0025), e.clientX - r.left, e.clientY - r.top); return; }
    e.preventDefault();
    if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) F.vb.x += (e.deltaX || e.deltaY) / F.escala;
    else F.vb.y += e.deltaY / F.escala;
    limitarVB(); aplicarVB();
  }, { passive: false });
  svg.addEventListener('keydown', (e) => {
    const g = e.target.closest('.passo');
    if (!g) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); escolherPasso(g.dataset.id); return; }
    const i = ORDEM_PASSOS.indexOf(g.dataset.id);
    const k = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!k) return;
    e.preventDefault();
    const prox = ORDEM_PASSOS[Math.min(ORDEM_PASSOS.length - 1, Math.max(0, i + k))];
    const el = $(`.passo[data-id="${prox}"]`, svg);
    el.focus({ preventScroll: true });
    centralizarPasso(prox, true);
  });
  F.iniciado = true;
}

function escolherPasso(id) {
  // com o fluxo expandido, escolher um passo fecha a janela e mostra o passo no palco
  if (S.expandido === 'fluxo') fecharTudoMesmo();
  ir({ tipo: 'passo', id });
}
function fecharTudoMesmo() { let j; while ((j = janelaAberta().pop())) fecharJanela(j); }

// ---------- escala e janela de visão
const escalaMin = () => { const a = areaFluxo(); return Math.min(1, Math.max(0.12, Math.min(a.width / F.cont.w, a.height / F.cont.h))); };
// Escala inicial: o desenho cobre a caixa (sem área vazia) e o nome do passo continua legível (13 px x 0,85 = 11 px).
function escalaInicial() { const a = areaFluxo(); return Math.min(2, Math.max(LEGIVEL / FONTE_NOME, a.height / F.cont.h, a.width / F.cont.w)); }
function zoomEm(nova, px, py) {
  const c = areaFluxo();
  if (!c.width) return;
  nova = Math.min(2, Math.max(escalaMin(), nova));
  if (px == null) { px = c.width / 2; py = c.height / 2; }
  const sx = F.vb.x + px / F.escala, sy = F.vb.y + py / F.escala;
  F.escala = nova;
  F.vb.w = c.width / nova; F.vb.h = c.height / nova;
  F.vb.x = sx - px / nova; F.vb.y = sy - py / nova;
  limitarVB(); aplicarVB();
}
// O desenho nunca sai da caixa: maior que a caixa, anda até a borda; menor, fica no centro.
function limitarVB() {
  const m = 8 / F.escala;
  const lim = (v, tam, cont) => (tam >= cont + 2 * m ? (cont - tam) / 2 : Math.min(Math.max(v, -m), cont - tam + m));
  F.vb.x = lim(F.vb.x, F.vb.w, F.cont.w);
  F.vb.y = lim(F.vb.y, F.vb.h, F.cont.h);
}
function aplicarVB() {
  const svg = $('#fluxo-svg');
  if (!F.vb) return;
  svg.setAttribute('viewBox', `${F.vb.x.toFixed(1)} ${F.vb.y.toFixed(1)} ${F.vb.w.toFixed(1)} ${F.vb.h.toFixed(1)}`);
  svg.classList.toggle('sem-detalhe', FONTE_TIPO * F.escala < LEGIVEL);
  svg.classList.toggle('sem-nome', FONTE_NOME * F.escala < LEGIVEL);
  const marca = $('#voce-esta-aqui', svg);
  if (marca && marca.dataset.x) marca.setAttribute('transform', `translate(${marca.dataset.x} ${marca.dataset.y}) scale(${(1 / F.escala).toFixed(3)})`);
  const caixa = $('#fluxo-faixas');
  const topoDesenho = areaFluxo().top - caixa.getBoundingClientRect().top;
  $$('.faixa-rotulo', caixa).forEach((el, i) => {
    el.style.top = (topoDesenho + (i * F.cont.faixa - F.vb.y) * F.escala) + 'px';
    el.style.height = (F.cont.faixa * F.escala) + 'px';
    el.classList.toggle('baixa', F.cont.faixa * F.escala < 40);
  });
  $('#fluxo-zoom').textContent = Math.round(F.escala * 100) + '%';
}
function ajustarFluxo(recentrar) {
  if (!F.iniciado || F.modo !== 'cheio' && S.expandido !== 'fluxo') return;
  const c = areaFluxo();
  if (!c.width || !c.height) return;
  if (!F.vb || recentrar) {
    F.escala = escalaInicial();
    F.vb = { x: 0, y: 0, w: c.width / F.escala, h: c.height / F.escala };
    centralizarPasso(S.passoAtual, false);
    return;
  }
  F.escala = Math.max(F.escala, escalaMin());
  const cx = F.vb.x + F.vb.w / 2, cy = F.vb.y + F.vb.h / 2;
  F.vb.w = c.width / F.escala; F.vb.h = c.height / F.escala;
  F.vb.x = cx - F.vb.w / 2; F.vb.y = cy - F.vb.h / 2;
  limitarVB(); aplicarVB();
}
ACOES['fluxo-mais'] = () => zoomEm(F.escala * 1.25);
ACOES['fluxo-menos'] = () => zoomEm(F.escala / 1.25);
ACOES['ajuda-fluxo'] = () => abrirJanela({
  titulo: 'Fluxo do sistema', largura: 'media', sobre: true,
  html: `<dl class="ajuda"><dt>O que é</dt><dd>O caminho do dado, do tribunal até a tela e o aviso. Cada caixa é um passo. A cor diz o tipo do passo.</dd>
    <dt>Como usar</dt><dd>Toque num passo para ver a tela ou a explicação. Arraste para andar. Use + e -, Ctrl com a roda do mouse ou 2 dedos. As setas do teclado andam entre os passos. Afastado, o nome do passo some para não ficar pequeno demais: aproxime para ler.</dd>
    <dt>Exemplo</dt><dd>Toque em "Pedido de código" para ver o que acontece quando o tribunal pede o código de segurança.</dd></dl>
    <h3>Tipos de passo</h3>${$('#legenda-tipos').innerHTML}`
});

function centroPasso(id) {
  const g = $(`#fluxo-svg .passo[data-id="${id}"]`);
  return g ? { x: Number(g.dataset.cx), y: Number(g.dataset.cy), topo: Number(g.dataset.topo) } : null;
}
function centralizarPasso(id, animar) {
  if (!F.vb || !areaFluxo().width) return;
  const c = centroPasso(id);
  if (!c) return;
  const alvo = { x: c.x - F.vb.w / 2, y: c.y - F.vb.h / 2, w: F.vb.w, h: F.vb.h };
  const salvo = F.vb; F.vb = alvo; limitarVB(); F.vb = salvo;
  cancelAnimationFrame(F.anim);
  if (!animar || reduzMovimento()) { F.vb.x = alvo.x; F.vb.y = alvo.y; aplicarVB(); return; }
  const de = { x: F.vb.x, y: F.vb.y }, t0 = performance.now();
  const passo = (t) => {
    const k = Math.min(1, (t - t0) / 380), e = 1 - Math.pow(1 - k, 3);
    F.vb.x = de.x + (alvo.x - de.x) * e; F.vb.y = de.y + (alvo.y - de.y) * e;
    aplicarVB();
    if (k < 1) F.anim = requestAnimationFrame(passo);
  };
  F.anim = requestAnimationFrame(passo);
}

function marcarPassoAtual(rolar) {
  const svg = $('#fluxo-svg');
  if (!svg) return;
  const id = S.passoAtual;
  $$('.passo.atual', svg).forEach((g) => { g.classList.remove('atual'); g.removeAttribute('aria-current'); });
  $$('.ligacao.ativa', svg).forEach((l) => l.classList.remove('ativa'));
  const g = $(`.passo[data-id="${id}"]`, svg);
  if (!g) return;
  g.classList.add('atual');
  g.setAttribute('aria-current', 'step');
  $$(`.ligacao[data-de="${id}"], .ligacao[data-para="${id}"]`, svg).forEach((l) => l.classList.add('ativa'));
  const marca = $('#voce-esta-aqui', svg);
  const c = centroPasso(id);
  marca.dataset.x = c.x; marca.dataset.y = c.topo - 2;
  marca.classList.remove('aparece');
  void marca.getBoundingClientRect();
  marca.classList.add('aparece');
  $('#fluxo-atual-nome').textContent = passoPorId.get(id).nome;
  renderFaixaFluxo();
  if (rolar) centralizarPasso(id, true); else aplicarVB();
}

// ---------- faixa compacta: passo anterior, atual e próximo, pelas ligações do fluxo
function vizinhos(id) {
  const vem = M.fluxo.ligacoes.filter(([, b]) => b === id).map(([a]) => a);
  const vai = M.fluxo.ligacoes.filter(([a]) => a === id).map(([, b]) => b);
  const i = ORDEM_PASSOS.indexOf(id);
  return { antes: vem[0] || ORDEM_PASSOS[i - 1], depois: vai[0] || ORDEM_PASSOS[i + 1] };
}
function renderFaixaFluxo() {
  const el = $('#fluxo-faixa');
  if (!el) return;
  const id = S.passoAtual;
  const v = vizinhos(id);
  const botao = (pid, rotulo, classe) => pid ? `<button type="button" class="faixa-passo ${classe}" data-acao="ir-passo" data-arg="${pid}"><span class="rotulo-pequeno">${rotulo}</span><span class="faixa-nome">${esc(passoPorId.get(pid).nome)}</span></button>` : `<span class="faixa-passo ${classe} vazio"></span>`;
  el.innerHTML = `${botao(v.antes, 'Anterior', 'antes')}<div class="faixa-passo atual" aria-current="step"><span class="rotulo-pequeno">Você está aqui</span><span class="faixa-nome">${esc(passoPorId.get(id).nome)}</span></div>${botao(v.depois, 'Próximo', 'depois')}`;
}
function definirModoFluxo(modo) {
  const mudou = F.modo !== modo;
  F.modo = modo;
  const bloco = $('#fluxo-bloco');
  bloco.dataset.modo = S.expandido === 'fluxo' ? 'faixa' : modo;
  $('#fluxo-faixa').hidden = bloco.dataset.modo !== 'faixa';
  if (S.expandido !== 'fluxo') $('#fluxo-caixa').hidden = modo !== 'cheio';
  if (modo === 'cheio' || S.expandido === 'fluxo') ajustarFluxo(mudou || !F.vb);
}

// ---------- Expandir: a mesma caixa do fluxo vai para a janela grande e volta ao fechar
ACOES['fluxo-expandir'] = () => {
  const caixa = $('#fluxo-caixa');
  S.expandido = 'fluxo';
  abrirJanela({
    titulo: 'Fluxo do sistema', largura: 'grande', expansao: true,
    html: `<div class="expansao-barra"><div class="fluxo-zoom" role="group" aria-label="Zoom do fluxo"><button type="button" class="btn btn-seg btn-icone" data-acao="fluxo-menos" aria-label="Afastar">-</button><button type="button" class="btn btn-seg btn-icone" data-acao="fluxo-mais" aria-label="Aproximar">+</button></div><p class="suave">Toque num passo para ver a tela ou a explicação.</p></div><div class="expansao-fluxo" id="expansao-fluxo"></div>`,
    aoFechar: () => {
      S.expandido = null;
      $('#fluxo-bloco').appendChild(caixa);
      caixa.hidden = F.modo !== 'cheio';
      definirModoFluxo(F.modo);
      ajustarFluxo(true);
    }
  });
  $('#expansao-fluxo').appendChild(caixa);
  caixa.hidden = false;
  definirModoFluxo(F.modo);
  requestAnimationFrame(() => ajustarFluxo(true));
};
