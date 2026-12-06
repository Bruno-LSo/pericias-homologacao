// src/app/layout.js
// Página inteira numa tela só: o arranjo dos blocos (topo, palco, painel do passo, fluxo) é recalculado pela medida da janela.
// Nada rola na página; só o miolo da tela no palco, as listas e as janelas.
'use strict';

const ESCALA_MIN = 11 / 12; // texto do aplicativo tem no mínimo 12 px; na moldura, nenhum texto fica abaixo de 11 px
const ESCALA_MAX = 2;
const FOLGA_FONE = 10; // aro do celular desenhado fora da moldura
const L = { modo: '', fluxoModo: 'cheio', molduras: [], agendado: 0 };

// ---------- topo: o que não cabe vai para "Mais"
function renderCasca() {
  document.documentElement.dataset.tema = S.tema;
  document.documentElement.style.colorScheme = S.tema === 'escuro' ? 'dark' : 'light';
  $('meta[name="theme-color"]').setAttribute('content', S.tema === 'escuro' ? '#10202B' : '#F7F5F0');
  $('#sel-perfil').value = S.perfil;
  $('#sel-plataforma').value = S.plataforma;
  $('#btn-tema').textContent = S.tema === 'escuro' ? 'Tema claro' : 'Tema escuro';
  const vistas = M.telas.filter((t) => S.vistas['tela-' + t.numero]).length;
  $('#contador-vistas').textContent = `${vistas} de ${M.telas.length}`;
  $('#contador-comentarios').textContent = String(C.lista.length);
}
function ajustarTopo() {
  const topo = $('#topo');
  const itens = $$('.topo-item', topo).sort((a, b) => Number(a.dataset.prioridade) - Number(b.dataset.prioridade));
  const mais = $('#topo-mais');
  itens.forEach((el) => { el.hidden = false; });
  mais.hidden = true;
  topo.classList.remove('estreito');
  const cabe = () => topo.scrollWidth <= topo.clientWidth + 1;
  if (!cabe()) topo.classList.add('estreito');
  if (!cabe()) {
    mais.hidden = false;
    for (const el of itens) { el.hidden = true; if (cabe()) break; }
  }
  S._topoEscondidos = itens.filter((el) => el.hidden).map((el) => el.dataset.item);
  return topo.offsetHeight;
}
ACOES['topo-mais'] = () => abrirJanela({ titulo: 'Mais', largura: 'estreita', view: topoMaisView });
function topoMaisView() {
  const esc_ = S._topoEscondidos || [];
  const linhas = [];
  if (esc_.includes('perfil')) linhas.push(`<div class="campo"><label for="mais-perfil">Perfil</label><select id="mais-perfil" data-mudar="topo-perfil">${P.perfis.map((p) => `<option value="${p.id}" ${p.id === S.perfil ? 'selected' : ''}>${esc(p.nome)}</option>`).join('')}</select></div>`);
  if (esc_.includes('plataforma')) linhas.push(`<div class="campo"><label for="mais-plat">Plataforma</label><select id="mais-plat" data-mudar="topo-plataforma">${P.plataformas.concat([{ id: 'lado', nome: 'Lado a lado' }]).map((p) => `<option value="${p.id}" ${p.id === S.plataforma ? 'selected' : ''}>${esc(p.nome)}</option>`).join('')}</select></div>`);
  const botoes = [['comentarios', 'meus-comentarios', `Meus comentários (${C.lista.length})`], ['telas', 'lista-telas', 'Telas'], ['tecnica', 'tecnica', 'Parte técnica'], ['guia', 'guia', 'Guia'], ['tema', 'tema', S.tema === 'escuro' ? 'Tema claro' : 'Tema escuro']];
  const lista = botoes.filter(([k]) => esc_.includes(k)).map(([, a, t]) => `<li><button type="button" class="linha-botao" data-acao="${a}">${esc(t)}</button></li>`).join('');
  return `${linhas.join('')}${lista ? `<ul class="lista-simples">${lista}</ul>` : ''}<p class="suave">${esc(P.aviso_ficticio)}</p>`;
}
ACOES['topo-perfil'] = (v) => { S.perfil = v; guardar(); log('perfil: ' + v); renderTudo(); };
ACOES['topo-plataforma'] = (v) => { S.plataforma = v; S.carrossel = 0; guardar(); renderTudo(); };
ACOES.tema = () => { S.tema = S.tema === 'escuro' ? 'claro' : 'escuro'; guardar(); renderTudo(); };

// ---------- molduras: escala entre 11/12 e 2; se a escala mínima não cabe, a moldura fica menor por dentro (como um aparelho menor)
function plataformasVisiveis() {
  if (S._palcoCartao) return [];
  return S.plataforma === 'lado' ? P.plataformas : P.plataformas.filter((p) => p.id === S.plataforma);
}
const folga = (pl) => (pl.id === 'web' ? 0 : FOLGA_FONE * 2);
// Devolve o encaixe das molduras na caixa ou null quando não cabem lado a lado.
function encaixar(plats, boxW, boxH, gap = 12) {
  if (!plats.length) return { itens: [], w: boxW, h: boxH, rolagem: false, cartao: true };
  const legenda = plats.length > 1 ? 22 : 0;
  const altUtil = boxH - legenda;
  const gaps = gap * (plats.length - 1) + plats.reduce((s, p) => s + folga(p), 0);
  const maxH = Math.max(...plats.map((p) => p.altura));
  let s = Math.min(ESCALA_MAX, (altUtil - Math.max(...plats.map(folga))) / maxH);
  const somaW = plats.reduce((t, p) => t + p.largura, 0);
  s = Math.min(s, (boxW - gaps) / somaW);
  s = Math.max(ESCALA_MIN, s);
  const ws = plats.map((p) => p.largura);
  const alvo = (boxW - gaps) / s;
  let falta = ws.reduce((a, b) => a + b, 0) - alvo;
  if (falta > 0) {
    // reduz por dentro, a maior primeiro, até a largura mínima de cada plataforma
    [...plats.keys()].sort((a, b) => ws[b] - ws[a]).forEach((i) => {
      const corte = Math.min(falta, ws[i] - plats[i].minima);
      if (corte > 0) { ws[i] -= corte; falta -= corte; }
    });
  }
  const rolagem = falta > 0.5;
  if (rolagem && plats.length > 1) return null;
  const itens = plats.map((p, i) => {
    const h = Math.max(120, Math.min(p.altura, (altUtil - folga(p)) / s));
    return { id: p.id, s, w: Math.round(ws[i]), h: Math.round(h), ow: Math.round(ws[i] * s) + folga(p), oh: Math.round(h * s) + folga(p) };
  });
  const w = itens.reduce((t, it) => t + it.ow, 0) + gap * (plats.length - 1);
  const h = Math.max(...itens.map((it) => it.oh)) + legenda;
  return { itens, w, h, rolagem, cartao: false };
}
// Palco: lado a lado quando cabe; senão, uma moldura por vez com o seletor
function encaixarPalco(boxW, boxH) {
  const plats = plataformasVisiveis();
  if (plats.length > 1) {
    const todas = encaixar(plats, boxW, boxH);
    if (todas) return { ...todas, carrossel: false };
    const uma = encaixar([plats[Math.min(S.carrossel, plats.length - 1)]], boxW, boxH);
    return { ...uma, carrossel: true };
  }
  return { ...encaixar(plats, boxW, boxH), carrossel: false };
}

// ---------- arranjo dos blocos
function agendarLayout() {
  cancelAnimationFrame(L.agendado);
  L.agendado = requestAnimationFrame(fazerLayout);
}
function medirPainel(largura, classe) {
  const el = $('#painel-bloco');
  el.className = `bloco painel-bloco ${classe}`;
  el.style.width = largura + 'px';
  el.style.height = 'auto';
  $$('.painel-extra li', el).forEach((li) => { li.hidden = false; });
  return Math.ceil(el.scrollHeight);
}
function candidato(nome, W, A, m, g) {
  const areaW = W - 2 * m;
  const barra = 34;
  const r = { nome, palco: null, painel: null, fluxo: null, enc: null, classePainel: 'painel-coluna', score: -Infinity };
  if (nome === 'compacto') {
    const pH = medirPainel(areaW, `painel-linha painel-curto${W < 400 ? ' painel-minimo' : ''}`);
    const sH = 72;
    const boxH = A - pH - sH - 2 * g - barra;
    const enc = encaixarPalco(areaW, boxH);
    const pw = enc.cartao ? areaW : Math.min(areaW, enc.w);
    const ph = enc.cartao ? boxH + barra : enc.h + barra;
    const extra = boxH + barra - ph;
    r.palco = { x: m + (areaW - pw) / 2, y: 0, w: pw, h: ph };
    r.painel = { x: m, y: ph + g, w: areaW, h: pH };
    r.fluxo = { x: m, y: ph + pH + 2 * g, w: areaW, h: sH + Math.max(0, extra) };
    r.enc = enc; r.classePainel = 'painel-linha painel-curto'; r.fluxoModo = 'faixa';
    r.score = 0;
    return r;
  }
  if (nome === 'pilha') {
    const fH = Math.round(Math.min(520, Math.max(240, A * 0.34)));
    const topH = A - fH - g;
    const painelMin = 300;
    let enc = encaixarPalco(areaW - painelMin - g, topH - barra);
    let painelAoLado = !enc.rolagem && (enc.cartao || enc.w <= areaW - painelMin - g);
    if (enc.cartao) enc = encaixarPalco(Math.min(areaW - painelMin - g, 980), topH - barra);
    if (painelAoLado) {
      const pw = enc.cartao ? enc.w : enc.w;
      const ph = enc.cartao ? topH : enc.h + barra;
      r.palco = { x: m, y: 0, w: pw, h: ph };
      r.painel = { x: m + pw + g, y: 0, w: areaW - pw - g, h: ph };
      const sobra = topH - ph;
      r.fluxo = { x: m, y: ph + g, w: areaW, h: fH + sobra };
    } else {
      const pH = medirPainel(areaW, 'painel-linha');
      enc = encaixarPalco(areaW, topH - pH - g - barra);
      const pw = enc.cartao ? areaW : Math.min(areaW, enc.w);
      const ph = enc.cartao ? topH - pH - g : enc.h + barra;
      r.palco = { x: m + (areaW - pw) / 2, y: 0, w: pw, h: ph };
      r.painel = { x: m, y: ph + g, w: areaW, h: pH };
      const sobra = topH - pH - g - ph;
      r.fluxo = { x: m, y: ph + pH + 2 * g, w: areaW, h: fH + sobra };
      r.classePainel = 'painel-linha';
    }
    r.enc = enc;
  } else {
    // coluna: palco à esquerda na altura toda; painel e fluxo à direita
    const dirMin = 380;
    let enc = encaixarPalco(areaW - dirMin - g, A - barra);
    if (enc.cartao) enc = encaixarPalco(Math.min(areaW - dirMin - g, 900), A - barra);
    if (enc.rolagem) return r;
    const pw = enc.w;
    const ph = enc.cartao ? A : enc.h + barra;
    const dw = areaW - pw - g;
    const pH = Math.min(Math.round(A * 0.45), medirPainel(dw, 'painel-coluna'));
    r.palco = { x: m, y: (A - ph) / 2, w: pw, h: ph };
    r.painel = { x: m + pw + g, y: 0, w: dw, h: pH };
    r.fluxo = { x: m + pw + g, y: pH + g, w: dw, h: A - pH - g };
    r.enc = enc;
  }
  r.fluxoModo = r.fluxo.h < 200 || r.fluxo.w < 420 ? 'faixa' : 'cheio';
  if (r.fluxo.h < 64) return r;
  // nota: escala e área interna da moldura, área do fluxo e área sem uso
  const enc = r.enc;
  const total = areaW * A;
  const usado = [r.palco, r.painel, r.fluxo].reduce((t, b) => t + b.w * b.h, 0);
  let notaMoldura = 0.6;
  if (!enc.cartao) {
    const it = enc.itens[0];
    const pl = P.plataformas.find((p) => p.id === it.id);
    notaMoldura = (Math.min(it.s, 1.2) / 1.2) * ((it.w * it.h) / (pl.largura * pl.altura));
  }
  const notaFluxo = r.fluxoModo === 'faixa' ? 0.05 : Math.min(1, r.fluxo.w / 900) * Math.min(1, r.fluxo.h / 380);
  r.score = notaMoldura + 0.8 * notaFluxo - 1.5 * Math.max(0, 1 - usado / total) - (enc.rolagem ? 0.4 : 0) - (enc.carrossel ? 0.1 : 0);
  return r;
}

function fazerLayout() {
  const W = document.documentElement.clientWidth;
  const H = window.innerHeight;
  const topoH = ajustarTopo();
  const m = W < 600 ? 6 : 12;
  const g = W < 600 ? 6 : 10;
  const A = H - topoH - m;
  const area = $('#area');
  area.style.top = topoH + 'px';
  area.style.height = A + 'px';
  let melhor;
  if (W < 600 || A < 420) melhor = candidato('compacto', W, A, m, g);
  else {
    const cs = ['pilha', 'coluna'].map((n) => candidato(n, W, A, m, g)).filter((c) => c.palco && c.score > -Infinity);
    melhor = cs.sort((a, b) => b.score - a.score)[0] || candidato('compacto', W, A, m, g);
  }
  L.modo = melhor.nome;
  L.enc = melhor.enc;
  const pos = (el, b) => Object.assign(el.style, { left: Math.round(b.x) + 'px', top: Math.round(b.y) + 'px', width: Math.round(b.w) + 'px', height: Math.round(b.h) + 'px' });
  pos($('#palco-bloco'), melhor.palco);
  const painel = $('#painel-bloco');
  painel.className = `bloco painel-bloco ${melhor.classePainel}${W < 400 ? ' painel-minimo' : ''}`;
  pos(painel, melhor.painel);
  pos($('#fluxo-bloco'), melhor.fluxo);
  document.body.dataset.modo = melhor.nome;
  aplicarEncaixe($('#palco'), melhor.enc);
  renderPalcoBarra(melhor.enc);
  ajustarPainelExtra();
  definirModoFluxo(melhor.fluxoModo);
}

// Esconde os itens extras do painel que não cabem; nada fica cortado.
function ajustarPainelExtra() {
  const el = $('#painel-bloco');
  const itens = $$('.painel-extra li', el);
  itens.forEach((li) => { li.hidden = false; });
  const extra = $('.painel-extra', el);
  if (extra) extra.hidden = false;
  for (let i = itens.length - 1; i >= 0 && el.scrollHeight > el.clientHeight + 1; i--) itens[i].hidden = true;
  if (extra && el.scrollHeight > el.clientHeight + 1) extra.hidden = true;
  el.classList.toggle('extra-escondido', !!extra && (extra.hidden || itens.some((li) => li.hidden)));
}

// Aplica a escala e o tamanho interno de cada moldura.
function aplicarEncaixe(raiz, enc) {
  if (!enc || enc.cartao) return;
  const caixa = $('.molduras', raiz);
  if (!caixa) return;
  caixa.classList.toggle('rolagem', !!enc.rolagem);
  $$('.moldura-caixa', caixa).forEach((f) => { f.hidden = !enc.itens.some((it) => it.id === f.dataset.plat); });
  caixa.classList.toggle('com-legenda', enc.itens.length > 1);
  enc.itens.forEach((it) => {
    const fig = $(`.moldura-caixa[data-plat="${it.id}"]`, caixa);
    if (!fig) return;
    const mold = $('.moldura', fig);
    mold.style.width = it.w + 'px';
    mold.style.height = it.h + 'px';
    mold.style.transform = `scale(${it.s})`;
    mold.classList.toggle('compacta', it.h < 600);
    const casca = $('.moldura-escala', fig);
    casca.style.width = Math.round(it.w * it.s) + 'px';
    casca.style.height = Math.round(it.h * it.s) + 'px';
  });
}

function ligarLayout() {
  let t = null;
  window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => { fazerLayout(); expansaoRedimensionar(); }, 60); });
}
