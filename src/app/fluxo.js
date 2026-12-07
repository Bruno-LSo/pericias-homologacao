// src/app/fluxo.js
// Mapa completo: o fluxograma de raias (SVG pronto do montar.py) abre só na janela "Mapa completo",
// com aproximar, afastar e arrastar. As raias aparecem inteiras na altura; o passo atual fica marcado e à vista.
// A borda esquerda do desenho sempre começa numa coluna: nenhum passo fica cortado junto da coluna dos rótulos.
'use strict';

const F = { vb: null, escala: 1, cont: null, ponteiros: new Map(), arrasto: null, pinca: null, anim: null, iniciado: false };
const FONTE_NOME = 13; // px do nome do passo na escala 1
const FONTE_TIPO = 11; // px do tipo e da etiqueta da tela na escala 1
const LEGIVEL = 11;
const areaFluxo = () => $('#fluxo-desenho').getBoundingClientRect();
// tamanho sem a escala da abertura da janela: a conta do zoom não pode medir a caixa no meio da animação
const tamFluxo = () => { const el = $('#fluxo-desenho'); return { width: el.clientWidth, height: el.clientHeight }; };

function ligarFluxo() {
  const caixa = $('#fluxo-desenho');
  const svg = $('#fluxo-svg');
  F.cont = { w: Number(svg.dataset.largura), h: Number(svg.dataset.altura), faixa: Number(svg.dataset.faixa), col: Number(svg.dataset.col), esq: Number(svg.dataset.esq) };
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
    else if (g && g.moveu) { encaixarColuna(true); }
    if (F.ponteiros.size === 0) F.arrasto = null;
  };
  caixa.addEventListener('pointerup', soltar);
  caixa.addEventListener('pointercancel', soltar);
  caixa.addEventListener('wheel', (e) => {
    const r = areaFluxo();
    e.preventDefault();
    if (e.ctrlKey || e.metaKey) { zoomEm(F.escala * Math.exp(-e.deltaY * 0.0025), e.clientX - r.left, e.clientY - r.top); return; }
    if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) F.vb.x += (e.deltaX || e.deltaY) / F.escala;
    else F.vb.y += e.deltaY / F.escala;
    limitarVB(); aplicarVB();
    clearTimeout(F.rodaT); F.rodaT = setTimeout(() => encaixarColuna(true), 160);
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
    $(`.passo[data-id="${prox}"]`, svg).focus({ preventScroll: true });
    centralizarPasso(prox, true);
  });
  F.iniciado = true;
}

// Escolher um passo no mapa fecha a janela e leva até ele.
function escolherPasso(id) {
  fecharTudoMesmo();
  ir({ tipo: 'passo', id });
}

// ---------- escala e janela de visão
// Zoom mínimo: o mapa inteiro na área, sem passar de 1x nem ficar abaixo de 0,12. Máximo: 2x.
// O texto do cartão nunca some: em qualquer escala ele encolhe junto com o cartão.
const ZOOM_MAX = 2;
const escalaMin = () => { const a = tamFluxo(); return Math.min(1, Math.max(0.12, Math.min(a.width / F.cont.w, a.height / F.cont.h))); };
// Escala inicial: as 6 raias inteiras na altura da janela, sem passar de 2x.
// abre com as faixas na altura da área, mas nunca abaixo da escala em que o nome do passo fica legível
function escalaInicial() { const a = tamFluxo(); return Math.min(ZOOM_MAX, Math.max(a.height / F.cont.h, (LEGIVEL + 0.05) / FONTE_NOME)); }
function zoomEm(nova, px, py) {
  const c = tamFluxo();
  if (!c.width) return;
  nova = Math.min(ZOOM_MAX, Math.max(escalaMin(), nova));
  if (px == null) { px = c.width / 2; py = c.height / 2; }
  const sx = F.vb.x + px / F.escala, sy = F.vb.y + py / F.escala;
  F.escala = nova;
  F.vb.w = c.width / nova; F.vb.h = c.height / nova;
  F.vb.x = sx - px / nova; F.vb.y = sy - py / nova;
  limitarVB(); aplicarVB();
}
// O desenho nunca sai da caixa: maior que a caixa, anda até a borda; menor, fica no centro.
function limitarVB() {
  const lim = (v, tam, cont) => (tam >= cont ? (cont - tam) / 2 : Math.min(Math.max(v, 0), cont - tam));
  F.vb.x = lim(F.vb.x, F.vb.w, F.cont.w);
  F.vb.y = lim(F.vb.y, F.vb.h, F.cont.h);
}
// A borda esquerda vai para o começo da coluna mais próxima: o primeiro passo à vista aparece inteiro.
function encaixarColuna(animar) {
  if (!F.vb || F.vb.w >= F.cont.w) return;
  const k = Math.max(0, Math.round(F.vb.x / F.cont.col));
  const alvo = { ...F.vb, x: k ? F.cont.esq + k * F.cont.col - F.cont.esq : 0 };
  const salvo = F.vb; F.vb = alvo; limitarVB(); const x = F.vb.x; F.vb = salvo;
  animarPara(x, F.vb.y, animar);
}
function aplicarVB() {
  const svg = $('#fluxo-svg');
  if (!F.vb) return;
  svg.setAttribute('viewBox', `${F.vb.x.toFixed(1)} ${F.vb.y.toFixed(1)} ${F.vb.w.toFixed(1)} ${F.vb.h.toFixed(1)}`);
  const marca = $('#voce-esta-aqui', svg);
  // a marca fica do mesmo tamanho na tela; com o mapa afastado, encolhe junto para não cobrir o cartão de cima (1,1x no máximo)
  if (marca && marca.dataset.x) marca.setAttribute('transform', `translate(${marca.dataset.x} ${marca.dataset.y}) scale(${Math.min(1.1, 1 / F.escala).toFixed(3)})`);
  const caixa = $('#fluxo-faixas');
  const topoDesenho = areaFluxo().top - caixa.getBoundingClientRect().top;
  $$('.faixa-rotulo', caixa).forEach((el, i) => {
    el.style.top = (topoDesenho + (i * F.cont.faixa - F.vb.y) * F.escala) + 'px';
    el.style.height = (F.cont.faixa * F.escala) + 'px';
    el.classList.toggle('baixa', F.cont.faixa * F.escala < 40);
  });
  // o rótulo da faixa encolhe junto com ela: nunca fica cortado (só mede de novo quando a escala ou a caixa muda)
  const chave = F.escala.toFixed(4) + ':' + caixa.clientWidth;
  if (F.rotulosChave !== chave) {
    F.rotulosChave = chave;
    $$('.faixa-rotulo', caixa).forEach((el) => {
      const spans = $$('span', el);
      spans.forEach((s) => { s.style.zoom = ''; });
      const s = spans.find((x) => x.offsetHeight);
      if (!s) return;
      const k = Math.min(1, (F.cont.faixa * F.escala - 8) / s.offsetHeight, (el.clientWidth - 4) / s.offsetWidth);
      if (k < 1) s.style.zoom = Math.max(0.05, k).toFixed(3);
    });
  }
  const z = $('#fluxo-zoom');
  if (z) z.textContent = Math.round(F.escala * 100) + '%';
  // no limite, o botão daquele lado fica desabilitado
  const menos = $('[data-acao="fluxo-menos"]'), mais = $('[data-acao="fluxo-mais"]');
  if (menos) menos.disabled = F.escala <= escalaMin() + 0.001;
  if (mais) mais.disabled = F.escala >= ZOOM_MAX - 0.001;
}
function ajustarFluxo(recentrar) {
  if (!F.iniciado) return;
  const c = tamFluxo();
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
  limitarVB(); aplicarVB(); encaixarColuna(false);
}
ACOES['fluxo-mais'] = () => { zoomEm(F.escala * 1.25); encaixarColuna(true); };
ACOES['fluxo-menos'] = () => { zoomEm(F.escala / 1.25); encaixarColuna(true); };

function centroPasso(id) {
  const g = $(`#fluxo-svg .passo[data-id="${id}"]`);
  return g ? { x: Number(g.dataset.cx), y: Number(g.dataset.cy), topo: Number(g.dataset.topo) } : null;
}
// Põe o passo no meio, com a borda esquerda no começo de uma coluna.
function centralizarPasso(id, animar) {
  if (!F.vb || !areaFluxo().width) return;
  const c = centroPasso(id);
  if (!c) return;
  const salvo = F.vb;
  F.vb = { ...salvo, x: c.x - salvo.w / 2, y: c.y - salvo.h / 2 };
  limitarVB();
  if (F.vb.w < F.cont.w) {
    const k = Math.max(0, Math.floor(F.vb.x / F.cont.col));
    F.vb.x = k * F.cont.col;
    // o passo atual continua inteiro à vista
    // se a borda direita não cabe, a borda esquerda vai para a coluna do próprio cartão
    // (meio cartão: a coluna menos a margem dos 2 lados, dividida por 2)
    const meio = (F.cont.col - 2 * F.cont.esq) / 2;
    if (c.x + meio > F.vb.x + F.vb.w) F.vb.x = Math.floor((c.x - meio) / F.cont.col) * F.cont.col;
    limitarVB();
  }
  const alvo = { x: F.vb.x, y: F.vb.y };
  F.vb = salvo;
  animarPara(alvo.x, alvo.y, animar);
}
function animarPara(x, y, animar) {
  cancelAnimationFrame(F.anim);
  if (!animar || reduzMovimento()) { F.vb.x = x; F.vb.y = y; aplicarVB(); return; }
  const de = { x: F.vb.x, y: F.vb.y }, t0 = performance.now();
  const passo = (t) => {
    const k = Math.min(1, (t - t0) / 320), e = 1 - Math.pow(1 - k, 3);
    F.vb.x = de.x + (x - de.x) * e; F.vb.y = de.y + (y - de.y) * e;
    aplicarVB();
    if (k < 1) F.anim = requestAnimationFrame(passo);
  };
  F.anim = requestAnimationFrame(passo);
}

function marcarPassoAtual() {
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
}

// ---------- Mapa completo: a caixa do mapa vai para a janela e volta ao fechar
ACOES.mapa = () => {
  const caixa = $('#fluxo-caixa');
  abrirJanela({
    titulo: `Mapa completo, passo atual: ${passoPorId.get(S.passoAtual).nome}`, largura: 'grande', fixa: true,
    html: `<div class="expansao-barra"><div class="fluxo-zoom" role="group" aria-label="Zoom do mapa"><button type="button" class="btn-pagina btn-icone" data-acao="fluxo-menos" aria-label="Afastar">-</button><span class="zoom tabular" id="fluxo-zoom" aria-live="polite"></span><button type="button" class="btn-pagina btn-icone" data-acao="fluxo-mais" aria-label="Aproximar">+</button></div>
      <p class="suave mapa-dica">Toque num passo para ir até ele. Arraste para andar. A cor da raia é a camada.</p>
      <ul class="legenda-camadas" aria-label="Camadas">${M.fluxo.camadas.map((c) => `<li class="camada-${c.id}"><span class="amostra-camada" aria-hidden="true"></span>${esc(c.nome)}</li>`).join('')}</ul></div>
      <div class="expansao-fluxo" id="expansao-fluxo"></div>`,
    aoMostrar: () => {
      S.expandido = 'mapa';
      $('#expansao-fluxo').appendChild(caixa);
      marcarPassoAtual();
      requestAnimationFrame(() => ajustarFluxo(true));
    },
    aoFechar: () => { S.expandido = null; $('#mapa-guardado').appendChild(caixa); }
  });
};
