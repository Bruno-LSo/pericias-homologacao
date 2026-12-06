// src/app/palco.js
// Palco: molduras Web, iOS e Android com o aplicativo que funciona. Uma implementação por tela; a largura da moldura decide o desenho.
// A tela tem cabeça e pé fixos; só o miolo rola, como no aparelho.
'use strict';

function criarCtx(plat, prefixo = '') {
  const chave = prefixo + plat;
  return { plat, chave, id: (nome) => `${chave}-${String(nome).replace(/[^a-z0-9_-]/gi, '-')}` };
}
const alvoPalco = () => (S.expandido === 'palco' && $('#expansao-palco')) || $('#palco');

function renderPalco() {
  const alvo = alvoPalco();
  const expandido = alvo.id === 'expansao-palco';
  // Com a tela expandida, o palco da página mostra só o aviso: a tela existe 1 vez na página.
  if (expandido || S.expandido === 'palco') $('#palco').innerHTML = '<div class="palco-aviso"><p>A tela está aberta em tamanho grande.</p></div>';
  if (!expandido && S.expandido === 'palco') return;
  const guardado = guardarFoco();
  const rolagens = {};
  $$('.tela-miolo', alvo).forEach((el) => { rolagens[el.dataset.chave] = el.scrollTop; });
  $$('[data-rola]', alvo).forEach((el) => { rolagens['r:' + el.closest('[data-chave]')?.dataset.chave + ':' + el.dataset.rola] = el.scrollTop; });
  const passo = S.rota.tipo === 'passo' ? passoPorId.get(S.rota.id) : null;
  const n = telaDaRota();
  S._palcoCartao = !!(passo && !passo.tela);
  if (S._palcoCartao) {
    alvo.innerHTML = cartaoPasso(passo);
    alvo.dataset.modo = 'cartao';
    S._entrando = false;
    restaurarFoco(guardado);
    return;
  }
  alvo.dataset.modo = 'telas';
  const prefixo = expandido ? 'x' : '';
  const molduras = P.plataformas.filter((pl) => S.plataforma === 'lado' || pl.id === S.plataforma).map((pl) => {
    const ctx = criarCtx(pl.id, prefixo);
    return `<figure class="moldura-caixa" data-plat="${pl.id}">
      <figcaption>${esc(pl.nome)}</figcaption>
      <div class="moldura-escala"><div class="moldura moldura-${pl.id}" style="width:${pl.largura}px;height:${pl.altura}px">
        ${barraSistemaTopo(pl.id, n)}
        <div class="tela-app" data-plat="${pl.id}" data-chave="${ctx.chave}">${renderApp(ctx, n)}</div>
        ${pl.id === 'android' ? '<div class="sistema-base android-base" aria-hidden="true"><span class="nav-tri"></span><span class="nav-circ"></span><span class="nav-quad"></span></div>' : ''}
        ${pl.id === 'ios' ? '<div class="sistema-base ios-base" aria-hidden="true"><span class="indicador"></span></div>' : ''}
      </div></div>
    </figure>`;
  }).join('');
  alvo.innerHTML = `<div class="molduras">${molduras}</div>`;
  aplicarEncaixe(alvo, expandido ? S._encExpansao : L.enc);
  $$('.tela-miolo', alvo).forEach((el) => { if (!S._entrando && rolagens[el.dataset.chave] != null) el.scrollTop = rolagens[el.dataset.chave]; });
  $$('[data-rola]', alvo).forEach((el) => { const k = 'r:' + el.closest('[data-chave]')?.dataset.chave + ':' + el.dataset.rola; if (!S._entrando && rolagens[k] != null) el.scrollTop = rolagens[k]; });
  posRender(alvo);
  restaurarFoco(guardado);
}

// Barra do palco: escolha da moldura (quando só cabe uma por vez) e "Expandir"
function renderPalcoBarra(enc) {
  const barra = $('#palco-barra');
  const plats = plataformasVisiveis();
  const seletor = enc && enc.carrossel ? `<div class="seg" role="group" aria-label="Escolher a moldura">${plats.map((pl, i) => `<button type="button" class="btn btn-seg btn-peq" data-acao="carrossel" data-arg="${i}" aria-pressed="${i === S.carrossel}">${esc(pl.nome)}</button>`).join('')}</div>` : '';
  const rotulo = S._palcoCartao ? `<p class="palco-rotulo">Explicação do passo</p>` : (!seletor ? `<p class="palco-rotulo">${esc(plats.map((p) => p.nome).join(', '))}</p>` : '');
  barra.innerHTML = `${seletor}${rotulo}<button type="button" class="btn btn-secundario btn-peq btn-expandir" data-acao="palco-expandir" aria-label="Expandir a tela">${icone('expandir')}<span class="rotulo-botao">Expandir</span></button>`;
}
ACOES.carrossel = (i) => { S.carrossel = Number(i); renderTudo(); if (S.expandido === 'palco') expansaoRedimensionar(); };

// ---------- Expandir: a tela (ou as 3 lado a lado) numa janela grande, funcionando
ACOES['palco-expandir'] = () => {
  S.expandido = 'palco';
  const passo = S.rota.tipo === 'passo' ? passoPorId.get(S.rota.id) : null;
  const titulo = passo && !passo.tela ? `Passo ${passo.nome}` : `Tela ${telaDaRota()}, ${telaPorNumero.get(telaDaRota()).nome}`;
  abrirJanela({
    titulo, largura: 'grande', expansao: true,
    html: '<div class="expansao-barra" id="expansao-barra"></div><div class="expansao-palco" id="expansao-palco"></div>',
    aoFechar: () => { S.expandido = null; S._encExpansao = null; renderTudo(); }
  });
  expansaoRedimensionar();
};
function expansaoRedimensionar() {
  if (S.expandido !== 'palco' || !$('#expansao-palco')) return;
  const caixa = $('#expansao-palco');
  const r = caixa.getBoundingClientRect();
  const plats = plataformasVisiveis();
  let enc = encaixar(plats, r.width - 8, r.height - 8);
  let carrossel = false;
  if (!enc) { carrossel = true; enc = encaixar([plats[Math.min(S.carrossel, plats.length - 1)]], r.width - 8, r.height - 8); }
  S._encExpansao = enc;
  $('#expansao-barra').innerHTML = carrossel ? `<div class="seg" role="group" aria-label="Escolher a moldura">${plats.map((pl, i) => `<button type="button" class="btn btn-seg btn-peq" data-acao="carrossel" data-arg="${i}" aria-pressed="${i === S.carrossel}">${esc(pl.nome)}</button>`).join('')}</div>` : '';
  renderPalco();
}

function barraSistemaTopo(plat, n) {
  if (plat === 'web') {
    const t = telaPorNumero.get(n);
    return `<div class="navegador-topo" aria-hidden="true"><span class="bolinhas"><i></i><i></i><i></i></span><span class="endereco">pericias.example/${esc(t.endereco)}</span></div>`;
  }
  const icones = '<svg viewBox="0 0 54 12" class="sis-icones"><rect x="0" y="6" width="3" height="6" rx="1"/><rect x="5" y="4" width="3" height="8" rx="1"/><rect x="10" y="2" width="3" height="10" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/><path d="M24 4a9 9 0 0 1 12 0l-1.6 1.7a6.6 6.6 0 0 0-8.8 0zM27 7.3a4.6 4.6 0 0 1 6 0L30 10.5z"/><rect x="40" y="1" width="12" height="10" rx="2.5" fill="none" stroke="currentColor"/><rect x="41.5" y="2.5" width="8" height="7" rx="1.5"/></svg>';
  return `<div class="sistema-topo ${plat}-topo" aria-hidden="true"><span>9:41</span>${plat === 'ios' ? '<span class="ilha"></span>' : ''}${icones}</div>`;
}

// ---------- foco e cursor preservados entre redesenhos
function guardarFoco() {
  const a = document.activeElement;
  if (!a || a === document.body) return null;
  const app = a.closest('.tela-app');
  const chave = a.dataset.campo ? `[data-campo="${a.dataset.campo}"]` : a.id ? `#${CSS.escape(a.id)}` : a.dataset.acao ? `[data-acao="${a.dataset.acao}"]${a.dataset.arg != null ? `[data-arg="${CSS.escape(a.dataset.arg)}"]` : ''}` : null;
  if (!chave) return null;
  let ini = null, fim = null;
  try { ini = a.selectionStart; fim = a.selectionEnd; } catch (e) { /* campo sem cursor */ }
  return { app: app ? app.dataset.chave : null, chave, ini, fim, naJanela: !!a.closest('dialog') && !a.closest('#expansao-palco') };
}
function restaurarFoco(g) {
  if (!g || g.naJanela) return;
  const raiz = g.app ? $(`.tela-app[data-chave="${g.app}"]`) || document : document;
  const el = $(g.chave, raiz);
  if (!el || el === document.activeElement) return;
  el.focus({ preventScroll: true });
  if (g.ini != null && el.setSelectionRange) { try { el.setSelectionRange(g.ini, g.fim); } catch (e) { /* tipo sem cursor */ } }
}

// ---------- depois de desenhar: contagem de número
const ultimoNumero = {};
function posRender(raiz) {
  $$('[data-contar]', raiz).forEach((el) => {
    const alvo = Number(el.dataset.contar);
    const chave = el.dataset.chave + ':' + (el.closest('[data-chave]') || { dataset: {} }).dataset.chave;
    const de = S._entrando ? 0 : (ultimoNumero[chave] != null ? ultimoNumero[chave] : alvo);
    ultimoNumero[chave] = alvo;
    if (de === alvo || reduzMovimento()) { el.textContent = alvo; return; }
    const t0 = performance.now();
    const passo = (t) => {
      const k = Math.min(1, (t - t0) / 450);
      el.textContent = Math.round(de + (alvo - de) * (1 - Math.pow(1 - k, 3)));
      if (k < 1) requestAnimationFrame(passo);
    };
    requestAnimationFrame(passo);
  });
  S._entrando = false;
}

// ---------- casca do aplicativo dentro da moldura
function partesTela(ctx, t, n) {
  if (!podeVer(n)) return { miolo: estadoSemPermissao(t) };
  if (S.estadoTela !== 'normal') return { miolo: estadoForcado(t, S.estadoTela) };
  const r = RENDER[n](ctx);
  return typeof r === 'string' ? { miolo: r } : r;
}
function renderApp(ctx, n) {
  const t = telaPorNumero.get(n);
  const perfil = perfilPorId.get(S.perfil);
  const partes = partesTela(ctx, t, n);
  const entrando = S._entrando && !reduzMovimento() ? ' entrando' : '';
  const corpo = `<div class="tela-corpo">
      ${partes.cabeca ? `<div class="tela-cabeca">${partes.cabeca}</div>` : ''}
      <main class="tela-miolo" data-chave="${ctx.chave}"><div class="tela-conteudo${entrando}">${partes.miolo}</div></main>
      ${partes.pe ? `<div class="tela-pe">${partes.pe}</div>` : ''}
    </div>`;
  if (n === 1 || n === 2) return `<div class="app sem-casca">${corpo}</div>`;
  const destinos = NAV_TELAS.filter((x) => podeVer(x));
  const linksTopo = destinos.map((x) => `<a href="#tela-${x}" class="app-link" ${x === n ? 'aria-current="page"' : ''}>${esc(telaPorNumero.get(x).nome)}</a>`).join('');
  const barra = perfil.barra.map((x) => `<a href="#tela-${x}" class="barra-item" ${x === n ? 'aria-current="page"' : ''}>${icone(ICONE_TELA[x])}<span>${esc(telaPorNumero.get(x).nome)}</span></a>`).join('')
    + `<button type="button" class="barra-item" data-acao="app-mais">${icone('mais')}<span>Mais</span></button>`;
  const usuario = S.perfil === 'perito' ? D.perita.nome : perfil.nome;
  return `<div class="app">
    <header class="app-topo">
      <a class="app-marca" href="#tela-${perfil.tela_inicial}" aria-label="${esc(P.nome)}, tela inicial"><span class="marca-simbolo" aria-hidden="true"></span><span class="app-nome">${esc(P.nome)}</span></a>
      <nav class="app-nav" aria-label="Menu principal">${linksTopo}</nav>
      <button type="button" class="app-usuario" data-acao="app-mais" title="${esc(perfil.nome)}">${esc(usuario)}</button>
    </header>
    ${corpo}
    <nav class="app-barra" aria-label="Menu principal">${barra}</nav>
  </div>`;
}
ACOES['app-mais'] = () => {
  const perfil = perfilPorId.get(S.perfil);
  const resto = NAV_TELAS.filter((x) => podeVer(x) && !perfil.barra.includes(x));
  abrirJanela({ titulo: 'Mais', largura: 'estreita', html: `<ul class="lista-simples">${resto.map((x) => `<li><button type="button" class="linha-botao" data-acao="ir-tela" data-arg="${x}">${icone(ICONE_TELA[x])} ${esc(telaPorNumero.get(x).nome)}</button></li>`).join('')}<li><button type="button" class="linha-botao" data-acao="sair">Sair</button></li></ul>` });
};
ACOES.sair = () => { fecharTudo(); irTela(1); };

// ---------- estados: carregando, vazio, erro, sem permissão (iguais em toda tela)
function estadoSemPermissao(t) {
  const perfil = perfilPorId.get(S.perfil);
  return `<div class="estado" role="status"><div class="estado-icone estado-sem">${icone('cadeado')}</div>
    <h1>Sem permissão</h1><p>A tela ${esc(t.nome)} não faz parte do perfil ${esc(perfil.nome)}.</p>
    <p class="suave">Precisa desta tela? Peça o acesso ao dono da conta.</p>
    <button type="button" class="btn btn-primario" data-acao="ir-tela" data-arg="${perfil.tela_inicial}">Ir para a tela inicial</button></div>`;
}
const TEXTO_VAZIO = {
  1: 'Nenhuma conta neste aparelho ainda. Crie a sua conta ou entre com o convite recebido.',
  2: 'Nenhum dado profissional salvo ainda. Comece pelo nome e pelo CPF.',
  3: 'Nada para hoje. Os prazos e as intimações aparecem aqui depois da leitura do tribunal.',
  4: 'Nenhuma perícia ainda. As perícias aparecem depois da primeira leitura do tribunal.',
  5: 'Esta perícia ainda não tem dados. Os dados aparecem depois da leitura da nomeação.',
  6: 'Nenhum documento nesta perícia. Gere o primeiro documento na tela Perícia.',
  7: 'Nenhuma vistoria nem prazo neste mês. Marque a vistoria pela perícia.',
  8: 'Nenhuma vistoria marcada para hoje. Marque a vistoria na Agenda.',
  9: 'Nenhuma parcela ainda. A parcela aparece quando o juiz arbitra os honorários.',
  10: 'Nenhum modelo na sua biblioteca. Use os modelos padrão da plataforma.',
  11: 'Nenhum tribunal conectado. Conecte o tribunal para a plataforma ler as suas intimações.',
  12: 'Nenhum aviso. Os avisos aparecem quando um prazo, uma intimação ou um recebimento pede ação.',
  13: 'Os dados da conta ainda não foram preenchidos. Comece pelos dados profissionais.',
  14: 'Nenhuma conta na plataforma ainda.',
  15: 'Nenhuma conta com esse filtro.',
  16: 'Nenhum tribunal conectado em nenhuma conta.',
  17: 'Nenhum modelo padrão nem parâmetro carregado.',
  18: 'Nenhum registro na trilha neste período.'
};
function estadoForcado(t, estado) {
  if (estado === 'sem_permissao') return estadoSemPermissao(t);
  if (estado === 'carregando') {
    return `<div class="esqueleto" role="status" aria-label="Carregando ${esc(t.nome)}"><div class="esq esq-titulo"></div><div class="esq-grade"><div class="esq esq-cartao"></div><div class="esq esq-cartao"></div><div class="esq esq-cartao"></div></div><div class="esq esq-linha"></div><div class="esq esq-linha"></div><div class="esq esq-linha curta"></div></div>`;
  }
  if (estado === 'vazio') {
    const acao = { 4: [11, 'Conectar tribunal'], 3: [11, 'Ver tribunais'], 8: [7, 'Abrir a agenda'], 9: [4, 'Ver as perícias'] }[t.numero];
    return `<div class="estado" role="status"><div class="estado-icone">${icone(ICONE_TELA[t.numero] || 'pericias')}</div><h1>${esc(t.nome)}</h1><p>${esc(TEXTO_VAZIO[t.numero] || `Nada em ${t.nome} ainda.`)}</p>${acao && podeVer(acao[0]) ? `<button type="button" class="btn btn-primario" data-acao="ir-tela" data-arg="${acao[0]}">${esc(acao[1])}</button>` : ''}</div>`;
  }
  return `<div class="estado" role="alert"><div class="estado-icone estado-erro-ico">${icone('falha')}</div><h1>Não foi possível abrir ${esc(t.nome)}</h1>
    <p>A conexão com o servidor caiu. Confira a internet e tente de novo.</p><p class="suave">Nada do que você digitou foi perdido.</p>
    <button type="button" class="btn btn-primario" data-acao="tentar-de-novo">Tentar de novo</button></div>`;
}
ACOES['tentar-de-novo'] = () => { S.estadoTela = 'normal'; renderTudo(); };

// ---------- explicação do passo sem tela (o nome do passo fica no painel)
function cartaoPasso(p) {
  const vem = M.fluxo.ligacoes.filter(([, b]) => b === p.id).map(([a]) => passoPorId.get(a));
  const vai = M.fluxo.ligacoes.filter(([a]) => a === p.id).map(([, b]) => passoPorId.get(b));
  const ligar = (lista) => lista.length ? lista.map((x) => `<button type="button" class="chip chip-link" data-acao="ir-passo" data-arg="${x.id}">${esc(x.nome)}</button>`).join(' ') : '<span class="suave">Nenhum</span>';
  const tabelas = (lista) => lista.length ? lista.map((t) => `<button type="button" class="chip chip-link" data-acao="tabela-abrir" data-arg="${esc(t)}"><code>${esc(t)}</code></button>`).join(' ') : '<span class="suave">Nenhuma</span>';
  const e = p.explicacao;
  return `<article class="cartao-passo ${S._entrando && !reduzMovimento() ? 'entrando' : ''}" aria-label="Explicação do passo ${esc(p.nome)}">
    <dl class="explicacao">
      <div><dt>O que faz</dt><dd>${esc(e.o_que_faz)}</dd></div>
      <div><dt>Quando roda</dt><dd>${esc(e.quando_roda)}</dd></div>
      <div><dt>O que lê</dt><dd>${esc(e.o_que_le)}</dd></div>
      <div><dt>O que grava</dt><dd>${esc(e.o_que_grava)}</dd></div>
      <div class="falha"><dt>Se falhar</dt><dd>${esc(e.se_falhar)}</dd></div>
    </dl>
    <div class="cartao-rodape">
      <p><span class="rotulo-pequeno">Tabelas que lê</span> ${tabelas(p.le)}</p>
      <p><span class="rotulo-pequeno">Tabelas que grava</span> ${tabelas(p.grava)}</p>
      <p><span class="rotulo-pequeno">Vem de</span> ${ligar(vem)}</p>
      <p><span class="rotulo-pequeno">Segue para</span> ${ligar(vai)}</p>
    </div></article>`;
}
