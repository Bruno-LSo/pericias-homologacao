// src/app/fluxo.js
// Fluxograma: o SVG vem pronto do montar.py. Aqui ficam seleção, "Você está aqui", aproximar, afastar e arrastar.
'use strict';

const F = { vb: null, escala: 1, cont: null, ponteiros: new Map(), arrasto: null, pinca: null, anim: null };
// Área útil do desenho: a caixa menos a coluna dos rótulos das faixas.
const areaFluxo = () => $('#fluxo-svg').getBoundingClientRect();

function ligarFluxo() {
  const caixa = $('#fluxo-caixa');
  const svg = $('#fluxo-svg');
  F.cont = { w: Number(svg.dataset.largura), h: Number(svg.dataset.altura) };
  const a = areaFluxo();
  F.escala = escalaInicial(a);
  F.vb = { x: 0, y: 0, w: a.width / F.escala, h: a.height / F.escala };
  aplicarVB();

  caixa.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    F.ponteiros.set(e.pointerId, { x: e.clientX, y: e.clientY });
    caixa.setPointerCapture(e.pointerId);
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
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const r = areaFluxo();
      zoomEm(F.pinca.escala * (d / F.pinca.d), (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top);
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
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const r = areaFluxo();
      zoomEm(F.escala * Math.exp(-e.deltaY * 0.0025), e.clientX - r.left, e.clientY - r.top);
    } else if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
      e.preventDefault();
      F.vb.x += (e.deltaX || e.deltaY) / F.escala; limitarVB(); aplicarVB();
    }
  }, { passive: false });
  svg.addEventListener('keydown', (e) => {
    const g = e.target.closest('.passo');
    if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); escolherPasso(g.dataset.id); }
  });
  ACOES['fluxo-mais'] = () => zoomEm(F.escala * 1.25);
  ACOES['fluxo-menos'] = () => zoomEm(F.escala / 1.25);
  ACOES['fluxo-tudo'] = () => {
    const c = areaFluxo();
    F.escala = Math.min(c.width / F.cont.w, c.height / F.cont.h);
    F.vb = { x: 0, y: 0, w: c.width / F.escala, h: c.height / F.escala };
    aplicarVB();
  };
  ACOES['fluxo-atual'] = () => centralizarPasso(S.passoAtual, true);
  ACOES['ajuda-fluxo'] = () => abrirJanela({
    titulo: 'Fluxo do sistema', largura: 'estreita',
    html: `<dl class="ajuda"><dt>O que é</dt><dd>O caminho do dado, do tribunal até a tela e o aviso. Cada caixa é um passo. A borda escura marca passo com tela.</dd>
      <dt>Como usar</dt><dd>Toque num passo para ver a tela ou a explicação. Arraste para andar. Use "Aproximar" e "Afastar", Ctrl com a roda do mouse ou 2 dedos. As setas do teclado andam entre os passos.</dd>
      <dt>Exemplo</dt><dd>Toque em "Pedido de código" para ver o que acontece quando o tribunal pede o código de segurança.</dd></dl>`
  });
}

function escolherPasso(id) {
  if (S.visao === 'fluxo') {
    ir({ tipo: 'passo', id });
    const p = passoPorId.get(id);
    if (p.tela) {
      const t = telaPorNumero.get(p.tela);
      abrirJanela({ titulo: p.nome, largura: 'media', html: `<p>Este passo acontece na tela ${t.numero}, ${esc(t.nome)}.</p><p class="suave">${esc(t.descricao)}</p><div class="janela-acoes"><button type="button" class="btn btn-primario" data-acao="ver-tela-do-passo" data-arg="${id}">Ver a tela</button></div>` });
    } else {
      abrirJanela({ titulo: p.nome, largura: 'larga', html: cartaoPasso(p) });
    }
    return;
  }
  ir({ tipo: 'passo', id });
  if (S.visao === 'ambos' && window.innerWidth < 900) $('#palco-area').scrollIntoView({ behavior: reduzMovimento() ? 'auto' : 'smooth', block: 'start' });
}
ACOES['ver-tela-do-passo'] = (id) => { fecharJanela(); S.visao = 'ambos'; guardar(); ir({ tipo: 'passo', id }); renderTudo(); requestAnimationFrame(() => { ajustarFluxo(); $('#palco-area').scrollIntoView({ block: 'start' }); }); };

function zoomEm(nova, px, py) {
  const c = areaFluxo();
  nova = Math.min(2, Math.max(0.15, nova));
  if (px == null) { px = c.width / 2; py = c.height / 2; }
  const sx = F.vb.x + px / F.escala, sy = F.vb.y + py / F.escala;
  F.escala = nova;
  F.vb.w = c.width / nova; F.vb.h = c.height / nova;
  F.vb.x = sx - px / nova; F.vb.y = sy - py / nova;
  limitarVB(); aplicarVB();
}
function limitarVB() {
  const folga = 200;
  F.vb.x = Math.min(Math.max(F.vb.x, -folga - F.vb.w / 2), F.cont.w + folga - F.vb.w / 2);
  F.vb.y = Math.min(Math.max(F.vb.y, -folga - F.vb.h / 2), F.cont.h + folga - F.vb.h / 2);
}
function aplicarVB() {
  const svg = $('#fluxo-svg');
  svg.setAttribute('viewBox', `${F.vb.x.toFixed(1)} ${F.vb.y.toFixed(1)} ${F.vb.w.toFixed(1)} ${F.vb.h.toFixed(1)}`);
  const altura = Number(svg.dataset.faixa);
  $$('#fluxo-faixas .faixa-rotulo').forEach((el, i) => {
    el.style.top = ((i * altura - F.vb.y) * F.escala) + 'px';
    el.style.height = (altura * F.escala) + 'px';
  });
  $('#fluxo-zoom').textContent = Math.round(F.escala * 100) + '%';
}
function ajustarFluxo() {
  if (!$('#fluxo-svg') || !F.vb) return;
  const c = areaFluxo();
  if (!c.width) return;
  const cx = F.vb.x + F.vb.w / 2, cy = F.vb.y + F.vb.h / 2;
  F.vb.w = c.width / F.escala; F.vb.h = c.height / F.escala;
  F.vb.x = cx - F.vb.w / 2; F.vb.y = cy - F.vb.h / 2;
  aplicarVB();
}

// Ajusta o desenho à caixa e centraliza o passo atual. Em "Só o fluxo", a caixa ocupa a tela.
// As 6 faixas cabem na altura da caixa, entre 35% e 150%.
function escalaInicial(a) { return Math.min(1.5, Math.max(0.35, a.height / F.cont.h)); }
function mostrarFluxo() {
  const a = areaFluxo();
  if (a.height) F.escala = escalaInicial(a);
  ajustarFluxo();
  centralizarPasso(S.passoAtual, false);
  if (S.visao === 'fluxo') $('#fluxo-area').scrollIntoView({ block: 'start' });
}

function centroPasso(id) {
  const g = $(`#fluxo-svg .passo[data-id="${id}"]`);
  return { x: Number(g.dataset.cx), y: Number(g.dataset.cy) };
}
function centralizarPasso(id, animar) {
  if (!F.vb || !areaFluxo().width) return;
  const c = centroPasso(id);
  // O passo fica no centro, sem mostrar área vazia além das bordas do desenho.
  const alvo = { x: Math.max(-20, Math.min(c.x - F.vb.w / 2, F.cont.w - F.vb.w + 20)), y: Math.max(-40, Math.min(c.y - F.vb.h / 2, F.cont.h - F.vb.h + 40)) };
  if (F.vb.w >= F.cont.w) alvo.x = (F.cont.w - F.vb.w) / 2;
  if (F.vb.h >= F.cont.h) alvo.y = (F.cont.h - F.vb.h) / 2;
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
  marca.setAttribute('transform', `translate(${c.x} ${Number(g.dataset.topo) - 14})`);
  marca.classList.remove('aparece');
  void marca.getBoundingClientRect();
  marca.classList.add('aparece');
  $('#fluxo-atual-nome').textContent = passoPorId.get(id).nome;
  if (rolar) centralizarPasso(id, true);
}
