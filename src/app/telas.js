// src/app/telas.js
// Palco, molduras e telas. Uma implementação por tela; a largura da moldura decide o desenho.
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
  ok: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  falha: '<path d="M6 6l12 12M18 6L6 18"/>'
};
const icone = (nome, rotulo) => `<svg class="ico" viewBox="0 0 24 24" ${rotulo ? `role="img" aria-label="${esc(rotulo)}"` : 'aria-hidden="true"'}>${ICONE[nome] || ''}</svg>`;
const ICONE_TELA = { 3: 'hoje', 4: 'pericias', 7: 'agenda', 8: 'vistoria', 9: 'dinheiro', 10: 'modelos', 11: 'tribunais', 12: 'avisos', 13: 'conta', 14: 'painel', 15: 'conta', 16: 'leitor', 17: 'modelos', 18: 'trilha' };
const NAV_TELAS = [3, 4, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18];

// ---------- peças comuns
const chipEstado = (id, texto) => `<span class="chip estado-${id}"><span class="ponto" aria-hidden="true"></span>${esc(texto || estadoNome.get(id))}</span>`;
function botaoAjuda(tela, secao) {
  const t = telaPorNumero.get(tela);
  const s = t.secoes.find((x) => x.id === secao);
  return s ? `<button type="button" class="btn-ajuda" data-acao="ajuda" data-arg="${tela}:${secao}" aria-label="Ajuda: ${esc(s.titulo)}">${icone('ajuda')}</button>` : '';
}
function tituloSecao(tela, secao, nivel = 2, extra = '') {
  const s = telaPorNumero.get(tela).secoes.find((x) => x.id === secao);
  return `<div class="secao-topo"><h${nivel}>${esc(s.titulo)}</h${nivel}>${extra}${botaoAjuda(tela, secao)}</div>`;
}
ACOES.ajuda = (arg) => {
  const [n, id] = arg.split(':');
  const s = telaPorNumero.get(Number(n)).secoes.find((x) => x.id === id);
  abrirJanela({
    titulo: s.titulo, largura: 'estreita',
    html: `<dl class="ajuda">
      <dt>O que é</dt><dd>${esc(s.ajuda.o_que_e)}</dd>
      <dt>Como preencher</dt><dd>${esc(s.ajuda.como_preencher)}</dd>
      <dt>Exemplo</dt><dd>${esc(s.ajuda.exemplo)}</dd></dl>`
  });
};

// campo de formulário com rótulo, dica e erro ligados
function campo(ctx, o) {
  const id = ctx.id(o.nome);
  const erro = o.erro ? `<p class="campo-erro" id="${id}-erro">${esc(o.erro)}</p>` : '';
  const dica = o.dica ? `<p class="campo-dica" id="${id}-dica">${esc(o.dica)}</p>` : '';
  const desc = [o.erro ? id + '-erro' : '', o.dica ? id + '-dica' : ''].filter(Boolean).join(' ');
  const comum = `id="${id}" name="${esc(o.nome)}" ${desc ? `aria-describedby="${desc}"` : ''} ${o.erro ? 'aria-invalid="true"' : ''} ${o.attrs || ''}`;
  let controle;
  if (o.opcoes) {
    controle = `<select ${comum}>${o.vazio ? `<option value="">${esc(o.vazio)}</option>` : ''}${o.opcoes.map(([v, t]) => `<option value="${esc(v)}" ${String(v) === String(o.valor) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
  } else {
    controle = `<input ${comum} type="${o.tipo || 'text'}" value="${esc(o.valor)}">`;
  }
  if (o.prefixo) controle = `<div class="com-prefixo"><span class="prefixo" aria-hidden="true">${esc(o.prefixo)}</span>${controle}</div>`;
  return `<div class="campo ${o.classe || ''}"><label for="${id}">${esc(o.rotulo)}</label>${controle}${dica}${erro}</div>`;
}

// ---------- palco
function renderPalco() {
  const palco = $('#palco');
  const guardado = guardarFoco();
  const rolagens = {};
  $$('.tela-rolagem', palco).forEach((el) => { rolagens[el.dataset.plat] = el.scrollTop; });
  const passo = S.rota.tipo === 'passo' ? passoPorId.get(S.rota.id) : null;
  const n = telaDaRota();
  let topo;
  if (passo) {
    const t = passo.tela ? telaPorNumero.get(passo.tela) : null;
    topo = `<p class="palco-rotulo"><span class="rotulo-pequeno">Passo</span> ${esc(passo.nome)}${t ? ` <span class="seta" aria-hidden="true">›</span> Tela ${t.numero} ${esc(t.nome)}` : ''}</p>`;
  } else {
    const t = telaPorNumero.get(n);
    topo = `<p class="palco-rotulo"><span class="rotulo-pequeno">Tela ${t.numero}</span> ${esc(t.nome)}${t.parte === 2 ? ' <span class="chip chip-neutro">Em desenho</span>' : ''}</p>`;
  }
  if (passo && !passo.tela) {
    palco.innerHTML = topo + cartaoPasso(passo);
    palco.dataset.modo = 'cartao';
    S._entrando = false;
    restaurarFoco(guardado);
    return;
  }
  palco.dataset.modo = 'telas';
  const plats = S.plataforma === 'lado' ? P.plataformas : P.plataformas.filter((p) => p.id === S.plataforma);
  const lado = plats.length > 1;
  const molduras = plats.map((pl) => {
    const ctx = criarCtx(pl.id);
    return `<figure class="moldura-caixa" data-plat="${pl.id}" style="flex:${pl.largura} 1 0">
      <figcaption>${esc(pl.nome)}, ${pl.largura.toLocaleString('pt-BR')} px</figcaption>
      <div class="moldura-escala"><div class="moldura moldura-${pl.id}" style="width:${pl.largura}px;height:${pl.altura}px">
        ${barraSistemaTopo(pl.id, n)}
        <div class="tela-app" data-plat="${pl.id}">${renderApp(ctx, n)}</div>
        ${pl.id === 'android' ? '<div class="sistema-base android-base" aria-hidden="true"><span class="nav-tri"></span><span class="nav-circ"></span><span class="nav-quad"></span></div>' : ''}
        ${pl.id === 'ios' ? '<div class="sistema-base ios-base" aria-hidden="true"><span class="indicador"></span></div>' : ''}
      </div></div>
    </figure>`;
  }).join('');
  const nav = lado ? `<div class="carrossel-nav" role="group" aria-label="Escolher moldura">${plats.map((pl, i) => `<button type="button" class="btn btn-seg" data-acao="carrossel" data-arg="${i}" aria-pressed="${i === S.carrossel}">${esc(pl.nome)}</button>`).join('')}</div>` : '';
  palco.innerHTML = topo + `<div class="molduras ${lado ? 'lado' : ''}" data-qtd="${plats.length}">${molduras}</div>` + nav;
  if (lado) ligarCarrossel($('.molduras', palco));
  $$('.tela-rolagem', palco).forEach((el) => { if (!S._entrando && rolagens[el.dataset.plat] != null) el.scrollTop = rolagens[el.dataset.plat]; });
  ajustarEscala();
  posRender();
  restaurarFoco(guardado);
}

ACOES.carrossel = (i) => {
  S.carrossel = Number(i);
  const caixa = $('.molduras.lado');
  const alvo = caixa && caixa.children[S.carrossel];
  if (alvo) caixa.scrollTo({ left: alvo.offsetLeft - caixa.offsetLeft, behavior: reduzMovimento() ? 'auto' : 'smooth' });
  marcarCarrossel(caixa);
};
// No carrossel, a caixa tem a altura da moldura à vista; sem isso sobra espaço vazio embaixo da moldura Web.
function marcarCarrossel(caixa) {
  $$('.carrossel-nav [data-acao="carrossel"]').forEach((b, k) => b.setAttribute('aria-pressed', String(k === S.carrossel)));
  const alvo = caixa && caixa.children[S.carrossel];
  if (alvo && caixa.classList.contains('carrossel')) caixa.style.height = alvo.offsetHeight + 'px';
}
// Quem arrasta o carrossel com o dedo também troca a moldura marcada.
function ligarCarrossel(caixa) {
  let t = null;
  caixa.addEventListener('scroll', () => {
    clearTimeout(t);
    t = setTimeout(() => {
      if (!caixa.classList.contains('carrossel')) return;
      const i = Math.round(caixa.scrollLeft / caixa.clientWidth);
      if (i !== S.carrossel && caixa.children[i]) { S.carrossel = i; marcarCarrossel(caixa); }
    }, 120);
  }, { passive: true });
}

function ajustarEscala() {
  const palco = $('#palco');
  const caixa = $('.molduras', palco);
  if (!caixa) return;
  const lado = caixa.classList.contains('lado');
  const estreito = palco.clientWidth < 960;
  caixa.classList.toggle('carrossel', lado && estreito);
  const altMax = S.visao === 'tela' ? window.innerHeight - 120 : Math.max(360, window.innerHeight * 0.72);
  $$('.moldura-caixa', caixa).forEach((fig) => {
    const pl = P.plataformas.find((p) => p.id === fig.dataset.plat);
    const disp = fig.clientWidth;
    const esc_ = Math.min(1, disp / pl.largura, altMax / pl.altura);
    const mold = $('.moldura', fig);
    mold.style.transform = `scale(${esc_})`;
    const casca = $('.moldura-escala', fig);
    casca.style.width = Math.floor(pl.largura * esc_) + 'px';
    casca.style.height = Math.floor(pl.altura * esc_) + 'px';
  });
  if (lado && estreito) {
    const alvo = caixa.children[S.carrossel];
    if (alvo) caixa.scrollLeft = alvo.offsetLeft - caixa.offsetLeft;
    marcarCarrossel(caixa);
  } else {
    caixa.style.height = '';
  }
}

function barraSistemaTopo(plat, n) {
  if (plat === 'web') {
    const t = telaPorNumero.get(n);
    return `<div class="navegador-topo" aria-hidden="true"><span class="bolinhas"><i></i><i></i><i></i></span><span class="endereco">pericias.example/${esc(t.endereco)}</span></div>`;
  }
  const icones = '<svg viewBox="0 0 54 12" class="sis-icones"><rect x="0" y="6" width="3" height="6" rx="1"/><rect x="5" y="4" width="3" height="8" rx="1"/><rect x="10" y="2" width="3" height="10" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/><path d="M24 4a9 9 0 0 1 12 0l-1.6 1.7a6.6 6.6 0 0 0-8.8 0zM27 7.3a4.6 4.6 0 0 1 6 0L30 10.5z"/><rect x="40" y="1" width="12" height="10" rx="2.5" fill="none" stroke="currentColor"/><rect x="41.5" y="2.5" width="8" height="7" rx="1.5"/></svg>';
  return `<div class="sistema-topo ${plat}-topo" aria-hidden="true"><span>9:41</span>${plat === 'ios' ? '<span class="ilha"></span>' : ''}${icones}</div>`;
}

function criarCtx(plat) {
  return { plat, id: (nome) => `${plat}-${String(nome).replace(/[^a-z0-9_-]/gi, '-')}` };
}

// ---------- foco e cursor preservados entre redesenhos
function guardarFoco() {
  const a = document.activeElement;
  if (!a || a === document.body) return null;
  const fig = a.closest('[data-plat]');
  const chave = a.dataset.campo ? `[data-campo="${a.dataset.campo}"]` : a.id ? `#${CSS.escape(a.id)}` : a.dataset.acao ? `[data-acao="${a.dataset.acao}"]${a.dataset.arg != null ? `[data-arg="${CSS.escape(a.dataset.arg)}"]` : ''}` : null;
  if (!chave) return null;
  let ini = null, fim = null;
  try { ini = a.selectionStart; fim = a.selectionEnd; } catch (e) { /* campo sem cursor */ }
  return { plat: fig ? fig.dataset.plat : null, chave, ini, fim, naJanela: !!a.closest('#janela') };
}
function restaurarFoco(g) {
  if (!g || g.naJanela) return;
  const raiz = g.plat ? $(`.tela-app[data-plat="${g.plat}"]`) || document : document;
  const el = $(g.chave, raiz);
  if (!el || el === document.activeElement) return;
  el.focus({ preventScroll: true });
  if (g.ini != null && el.setSelectionRange) { try { el.setSelectionRange(g.ini, g.fim); } catch (e) { /* tipo sem cursor */ } }
}

// ---------- depois de desenhar: contagem de número e entrada
const ultimoNumero = {};
function posRender() {
  $$('[data-contar]').forEach((el) => {
    const alvo = Number(el.dataset.contar);
    const chave = el.dataset.chave + ':' + (el.closest('[data-plat]') || {}).dataset?.plat;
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
function renderApp(ctx, n) {
  const t = telaPorNumero.get(n);
  const perfil = perfilPorId.get(S.perfil);
  const semCasca = n === 1 || n === 2;
  let corpo;
  if (!podeVer(n)) corpo = estadoSemPermissao(t);
  else if (S.estadoTela !== 'normal') corpo = estadoForcado(t, S.estadoTela);
  else if (t.parte === 2) corpo = telaEmDesenho(t);
  else corpo = RENDER[n](ctx);
  const entrando = S._entrando && !reduzMovimento() ? ' entrando' : '';
  if (semCasca) return `<div class="app sem-casca"><main class="tela-rolagem" data-plat="${ctx.plat}"><div class="tela-conteudo${entrando}">${corpo}</div></main></div>`;
  const destinos = NAV_TELAS.filter((x) => podeVer(x));
  const linksTopo = destinos.filter((x) => ![8].includes(x)).map((x) => `<a href="#tela-${x}" class="app-link" ${x === n ? 'aria-current="page"' : ''}>${esc(telaPorNumero.get(x).nome)}</a>`).join('');
  const barra = perfil.barra.map((x) => `<a href="#tela-${x}" class="barra-item" ${x === n ? 'aria-current="page"' : ''}>${icone(ICONE_TELA[x])}<span>${esc(telaPorNumero.get(x).nome)}</span></a>`).join('')
    + `<button type="button" class="barra-item" data-acao="mais">${icone('mais')}<span>Mais</span></button>`;
  const usuario = S.perfil === 'perito' ? D.perita.nome : perfil.nome;
  return `<div class="app">
    <header class="app-topo">
      <a class="app-marca" href="#tela-${perfil.tela_inicial}" aria-label="${esc(P.nome)}, tela inicial"><span class="marca-simbolo" aria-hidden="true"></span><span class="app-nome">${esc(P.nome)}</span></a>
      <nav class="app-nav" aria-label="Menu principal">${linksTopo}</nav>
      <span class="app-usuario" title="${esc(perfil.nome)}">${esc(usuario)}</span>
    </header>
    <main class="tela-rolagem" data-plat="${ctx.plat}"><div class="tela-conteudo${entrando}">${corpo}</div></main>
    <nav class="app-barra" aria-label="Menu principal">${barra}</nav>
  </div>`;
}
ACOES.mais = () => {
  const perfil = perfilPorId.get(S.perfil);
  const resto = NAV_TELAS.filter((x) => podeVer(x) && !perfil.barra.includes(x));
  abrirJanela({ titulo: 'Mais', largura: 'estreita', html: resto.length ? `<ul class="lista-simples">${resto.map((x) => `<li><button type="button" class="linha-botao" data-acao="ir-tela" data-arg="${x}">${icone(ICONE_TELA[x])} ${esc(telaPorNumero.get(x).nome)}</button></li>`).join('')}<li><button type="button" class="linha-botao" data-acao="sair">Sair</button></li></ul>` : '<p>Nenhuma outra tela neste perfil.</p>' });
};
ACOES.sair = () => { fecharJanela(); irTela(1); };

// ---------- estados: carregando, vazio, erro, sem permissão
function estadoSemPermissao(t) {
  const perfil = perfilPorId.get(S.perfil);
  return `<div class="estado" role="status"><div class="estado-icone estado-sem">${icone('conta')}</div>
    <h1>Sem permissão</h1><p>A tela ${esc(t.nome)} não faz parte do perfil ${esc(perfil.nome)}.</p>
    <p class="suave">Precisa desta tela? Peça o acesso ao dono da conta.</p>
    <button type="button" class="btn btn-primario" data-acao="ir-tela" data-arg="${perfil.tela_inicial}">Ir para a tela inicial</button></div>`;
}
function estadoForcado(t, estado) {
  if (estado === 'sem_permissao') return estadoSemPermissao(t);
  if (estado === 'carregando') {
    return `<div class="esqueleto" role="status" aria-label="Carregando ${esc(t.nome)}"><div class="esq esq-titulo"></div><div class="esq-grade"><div class="esq esq-cartao"></div><div class="esq esq-cartao"></div><div class="esq esq-cartao"></div></div><div class="esq esq-linha"></div><div class="esq esq-linha"></div><div class="esq esq-linha curta"></div></div>`;
  }
  if (estado === 'vazio') {
    const txt = {
      1: 'Nenhuma conta neste aparelho ainda. Crie a sua conta ou entre com o convite recebido.',
      2: 'Nenhum dado profissional salvo ainda. Comece pelo nome e pelo registro no conselho.',
      3: 'Nada para hoje. Os prazos e as intimações aparecem aqui depois da leitura do tribunal.',
      4: 'Nenhuma perícia ainda. As perícias aparecem depois da primeira leitura do tribunal.',
      5: 'Esta perícia ainda não tem dados. Os dados aparecem depois da leitura da nomeação.',
      6: 'Nenhum documento nesta perícia. Gere o primeiro documento na tela Perícia.',
      11: 'Nenhum tribunal conectado. Conecte o tribunal para a plataforma ler as suas intimações.'
    }[t.numero] || `Nada em ${t.nome} ainda.`;
    const acao = { 4: [11, 'Conectar tribunal'], 11: [2, 'Conectar tribunal'], 3: [11, 'Ver tribunais'] }[t.numero];
    return `<div class="estado" role="status"><div class="estado-icone">${icone(ICONE_TELA[t.numero] || 'pericias')}</div><h1>${esc(t.nome)}</h1><p>${esc(txt)}</p>${acao && podeVer(acao[0]) ? `<button type="button" class="btn btn-primario" data-acao="ir-tela" data-arg="${acao[0]}">${esc(acao[1])}</button>` : ''}</div>`;
  }
  return `<div class="estado" role="alert"><div class="estado-icone estado-erro-ico">${icone('falha')}</div><h1>Não foi possível abrir ${esc(t.nome)}</h1>
    <p>A conexão com o servidor caiu. Confira a internet e tente de novo.</p><p class="suave">Nada do que você digitou foi perdido.</p>
    <button type="button" class="btn btn-primario" data-acao="tentar-de-novo">Tentar de novo</button></div>`;
}
ACOES['tentar-de-novo'] = () => { S.estadoTela = 'normal'; renderTudo(); };

function telaEmDesenho(t) {
  return `<div class="em-desenho"><span class="chip chip-neutro">Tela em desenho</span>
    <h1>${esc(t.nome)}</h1><p>${esc(t.descricao)}</p>
    <h2>O que a tela terá</h2><ul class="lista-marcada">${t.funcionalidades.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
    <h2>Ações</h2><p class="acoes-lista">${t.acoes.map((a) => `<span class="chip chip-neutro">${esc(a)}</span>`).join(' ')}</p>
    <p class="suave">Esta tela entra na parte 2 da homologação.</p></div>`;
}

// ---------- cartão de explicação do passo sem tela
function cartaoPasso(p) {
  const faixa = M.fluxo.faixas.find((f) => f.id === p.faixa);
  const vem = M.fluxo.ligacoes.filter(([, b]) => b === p.id).map(([a]) => passoPorId.get(a));
  const vai = M.fluxo.ligacoes.filter(([a]) => a === p.id).map(([, b]) => passoPorId.get(b));
  const ligar = (lista) => lista.length ? lista.map((x) => `<button type="button" class="chip chip-link" data-acao="ir-passo" data-arg="${x.id}">${esc(x.nome)}</button>`).join(' ') : '<span class="suave">Nenhum</span>';
  const tabelas = (lista) => lista.length ? lista.map((t) => `<code>${esc(t)}</code>`).join(' ') : '<span class="suave">Nenhuma</span>';
  const e = p.explicacao;
  return `<article class="cartao-passo ${S._entrando && !reduzMovimento() ? 'entrando' : ''}" aria-labelledby="cp-titulo">
    <p class="rotulo-pequeno">${esc(faixa.nome.toLowerCase() === M.fluxo.tipos[p.tipo].toLowerCase() ? faixa.nome : `${faixa.nome} · ${M.fluxo.tipos[p.tipo]}`)}</p>
    <h2 id="cp-titulo">${esc(p.nome)}</h2>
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

// =====================================================================
// Tela 1: Entrar
// =====================================================================
function telaEntrar(ctx) {
  const L = S.app.login;
  const perfis = P.perfis.map((p) => `<button type="button" class="btn btn-secundario demo-perfil" data-acao="preencher-demo" data-arg="${p.id}">${esc(p.nome)}</button>`).join('');
  return `<div class="entrar">
    <section class="cartao entrar-form" aria-labelledby="${ctx.id('entrar-t')}">
      <div class="entrar-marca"><span class="marca-simbolo grande" aria-hidden="true"></span><div><p class="entrar-produto">${esc(P.nome)}</p><p class="suave">${esc(P.assinatura)}</p></div></div>
      <div class="secao-topo"><h1 id="${ctx.id('entrar-t')}">Acesso à conta</h1>${botaoAjuda(1, 'login')}</div>
      <form data-enviar="login" novalidate>
        ${campo(ctx, { nome: 'email', rotulo: 'E-mail', tipo: 'email', valor: L.email, attrs: 'data-campo="login.email" autocomplete="username" inputmode="email"' })}
        ${campo(ctx, { nome: 'senha', rotulo: 'Senha', tipo: 'password', valor: L.senha, attrs: 'data-campo="login.senha" autocomplete="current-password"' })}
        ${L.erro ? `<p class="alerta alerta-erro" role="alert">${esc(L.erro)}</p>` : ''}
        ${L.aviso ? `<p class="alerta alerta-info" role="status">${esc(L.aviso)}</p>` : ''}
        <button type="submit" class="btn btn-primario btn-largo">Entrar</button>
        <div class="linha-acoes"><button type="button" class="btn btn-texto" data-acao="recuperar">Recuperar senha</button><button type="button" class="btn btn-texto" data-acao="criar-conta">Criar conta</button></div>
      </form>
    </section>
    <section class="cartao demo" aria-labelledby="${ctx.id('demo-t')}">
      <div class="secao-topo"><h2 id="${ctx.id('demo-t')}">Contas de demonstração</h2>${botaoAjuda(1, 'demo')}</div>
      <p class="suave">Escolha um perfil para preencher o formulário.</p>
      <div class="demo-grade">${perfis}</div>
    </section></div>`;
}
CAMPOS['login.*'] = (el) => { S.app.login[el.dataset.campo.split('.')[1]] = el.value; };
ACOES['preencher-demo'] = (id) => {
  const p = perfilPorId.get(id);
  Object.assign(S.app.login, { email: p.email_demo, senha: P.senha_demo, erro: '', aviso: `Formulário preenchido com a conta ${p.nome}. Toque em "Entrar".` });
  renderTudo();
};
ACOES.login = () => {
  const L = S.app.login;
  const em = R.validarEmail(L.email);
  if (!em.ok) { L.erro = em.msg; L.aviso = ''; renderTudo(); return; }
  const perfil = P.perfis.find((p) => p.email_demo === em.valor);
  if (!perfil || L.senha !== P.senha_demo) { L.erro = 'E-mail ou senha não conferem. Confira e tente de novo.'; L.aviso = ''; renderTudo(); return; }
  Object.assign(L, { erro: '', aviso: '', senha: '' });
  S.perfil = perfil.id; guardar();
  log('entrou como ' + perfil.id);
  irTela(perfil.id === 'perito' && !S.app.pp.concluido ? 2 : perfil.tela_inicial);
};
ACOES.recuperar = () => abrirJanela({
  titulo: 'Recuperar senha', largura: 'estreita',
  html: `<form data-enviar="recuperar-enviar" novalidate><div class="campo"><label for="rec-email">E-mail da conta</label><input id="rec-email" type="email" autocomplete="username" autofocus></div>
    <p class="suave">Enviamos um link para você criar uma senha nova. O link vale por 1 hora.</p>
    <div class="janela-acoes"><button type="submit" class="btn btn-primario">Enviar o link</button></div></form>`
});
ACOES['recuperar-enviar'] = () => { fecharJanela(); avisar('Se o e-mail tiver conta, o link chega em alguns minutos.'); };
ACOES['criar-conta'] = () => abrirJanela({
  titulo: 'Criar conta', largura: 'estreita',
  html: `<form data-enviar="criar-enviar" novalidate><div class="campo"><label for="cc-nome">Nome completo</label><input id="cc-nome" autocomplete="name" autofocus></div>
    <div class="campo"><label for="cc-email">E-mail</label><input id="cc-email" type="email" autocomplete="email"></div>
    <p class="suave">Enviamos um código para confirmar o e-mail. Depois você cria a senha.</p>
    <div class="janela-acoes"><button type="submit" class="btn btn-primario">Enviar o código</button></div></form>`
});
ACOES['criar-enviar'] = () => { fecharJanela(); avisar('Código enviado. Na demonstração, nenhuma conta é criada.'); };

// =====================================================================
// Tela 2: Primeiros passos
// =====================================================================
const PP_PASSOS = [['dados', 'Dados profissionais'], ['tribunal', 'Conectar tribunal'], ['modelos', 'Modelos'], ['avisos', 'Avisos']];
function telaPrimeirosPassos(ctx) {
  const pp = S.app.pp;
  const passos = PP_PASSOS.map(([id, nome], i) => `<li><button type="button" class="passo-item ${i < pp.passo ? 'feito' : ''}" data-acao="pp-ir" data-arg="${i}" ${i === pp.passo ? 'aria-current="step"' : ''}><span class="passo-num">${i + 1}</span><span class="passo-nome">${esc(nome)}</span></button></li>`).join('');
  const corpo = [ppDados, ppTribunal, ppModelos, ppAvisos][pp.passo](ctx);
  return `<div class="pp"><div class="pp-cabeca"><span class="marca-simbolo" aria-hidden="true"></span><div><h1>Primeiros passos</h1><p class="suave">Quatro passos para a plataforma trabalhar por você.</p></div></div>
    <ol class="passos" aria-label="Passos">${passos}</ol>${corpo}</div>`;
}
ACOES['pp-ir'] = (i) => { S.app.pp.passo = Number(i); S._entrando = true; renderTudo(); };

function ppDados(ctx) {
  const d = S.app.pp.dados, e = S.app.pp.erros, cep = S.app.pp.cep;
  const br = d.pais === 'BR';
  const nErros = Object.keys(e).length;
  const ufs = D.referencia.ufs.map(([s, n]) => [s, `${s}, ${n}`]);
  const municipiosUF = d.uf ? MUNICIPIOS.filter((m) => m[2] === d.uf) : [];
  const listaMun = `<datalist id="${ctx.id('lista-mun')}">${municipiosUF.map((m) => `<option value="${esc(m[1])}"></option>`).join('')}</datalist>`;
  const rede = D.referencia.redes.find((r) => r.id === d.rede);
  return `<section class="cartao" aria-labelledby="${ctx.id('dados-t')}">
    <div class="secao-topo"><h2 id="${ctx.id('dados-t')}">Dados profissionais</h2>${botaoAjuda(2, 'dados')}</div>
    ${nErros ? `<p class="alerta alerta-erro" role="alert">Corrija ${nErros === 1 ? '1 campo' : nErros + ' campos'} para salvar: ${esc(Object.keys(e).map(rotuloCampo).join(', '))}.</p>` : ''}
    ${S.app.pp.salvo && !nErros ? '<p class="alerta alerta-ok" role="status">Dados salvos.</p>' : ''}
    <form data-enviar="pp-salvar" novalidate>
    <fieldset><legend>Pessoa</legend><div class="grade-campos">
      ${campo(ctx, { nome: 'nome', rotulo: 'Nome completo', valor: d.nome, erro: e.nome, attrs: 'data-campo="pp.nome" autocomplete="name"', classe: 'largo' })}
      ${campo(ctx, { nome: 'cpf', rotulo: 'CPF', valor: d.cpf, erro: e.cpf, dica: 'Só números. A plataforma confere os 2 últimos dígitos.', attrs: 'data-campo="pp.cpf" inputmode="numeric" autocomplete="off" maxlength="14"' })}
    </div></fieldset>
    <fieldset><legend>Registro no conselho</legend><div class="grade-campos">
      ${campo(ctx, { nome: 'conselho', rotulo: 'Conselho', valor: d.conselho, opcoes: D.referencia.conselhos.map((c) => [c.id, c.id]), dica: (D.referencia.conselhos.find((c) => c.id === d.conselho) || { nome: '' }).nome.replace(/^[^,]+, /, ''), attrs: 'data-mudar="pp-campo" data-nome="conselho"' })}
      ${campo(ctx, { nome: 'uf_registro', rotulo: 'UF do registro', valor: d.uf_registro, opcoes: ufs, attrs: 'data-mudar="pp-campo" data-nome="uf_registro"' })}
      ${campo(ctx, { nome: 'registro', rotulo: 'Número do registro', valor: d.registro, erro: e.registro, dica: 'Só números, de 3 a 10 dígitos.', attrs: 'data-campo="pp.registro" inputmode="numeric"' })}
    </div></fieldset>
    <fieldset><legend>Empresa (opcional)</legend><div class="grade-campos">
      ${campo(ctx, { nome: 'cnpj', rotulo: 'CNPJ', valor: d.cnpj, erro: e.cnpj, dica: 'Deixe em branco se você atende como pessoa física.', attrs: 'data-campo="pp.cnpj" inputmode="numeric" maxlength="18"' })}
    </div></fieldset>
    <fieldset><legend>Telefone</legend><div class="grade-campos">
      ${campo(ctx, { nome: 'pais', rotulo: 'País', valor: d.pais, opcoes: D.referencia.paises.map((p) => [p.id, `${p.nome} (${p.codigo})`]), attrs: 'data-mudar="pp-campo" data-nome="pais"' })}
      ${br ? campo(ctx, { nome: 'tipo_tel', rotulo: 'Tipo', valor: d.tipo_tel, opcoes: [['celular', 'Celular'], ['fixo', 'Fixo']], attrs: 'data-mudar="pp-campo" data-nome="tipo_tel"' }) : ''}
      ${br ? campo(ctx, { nome: 'ddd', rotulo: 'DDD', valor: d.ddd, erro: e.ddd, vazio: 'Escolha', opcoes: D.referencia.ddd.map((x) => [x.ddd, `${x.ddd} (${x.uf})`]), attrs: 'data-mudar="pp-campo" data-nome="ddd"' }) : ''}
      ${campo(ctx, { nome: 'telefone', rotulo: 'Número', valor: d.telefone, erro: e.telefone, dica: br ? (d.tipo_tel === 'fixo' ? '8 dígitos. Exemplo: 3333-0000.' : '9 dígitos. Exemplo: 99999-0000.') : 'Sem o código do país.', attrs: 'data-campo="pp.telefone" inputmode="tel" autocomplete="tel-national"' })}
    </div></fieldset>
    <fieldset><legend>Endereço</legend><div class="grade-campos">
      ${campo(ctx, { nome: 'cep', rotulo: 'CEP', valor: d.cep, erro: e.cep, dica: 'O CEP preenche UF, município, bairro e logradouro.', attrs: 'data-campo="pp.cep" inputmode="numeric" autocomplete="postal-code" maxlength="9"' })}
      <div class="cep-situacao" role="status">${cep.situacao === 'buscando' ? '<span class="girando" aria-hidden="true"></span> Buscando o CEP.' : cep.msg ? esc(cep.msg) : ''}</div>
      ${campo(ctx, { nome: 'uf', rotulo: 'UF', valor: d.uf, erro: e.uf, vazio: 'Escolha', opcoes: ufs, attrs: 'data-mudar="pp-campo" data-nome="uf"' })}
      ${campo(ctx, { nome: 'municipio', rotulo: 'Município', valor: d.municipio, erro: e.municipio, dica: d.uf ? `Digite para buscar entre ${municipiosUF.length.toLocaleString('pt-BR')} municípios de ${d.uf}.` : 'Escolha a UF primeiro.', attrs: `data-campo="pp.municipio" list="${ctx.id('lista-mun')}" autocomplete="off" ${d.uf ? '' : 'disabled'}` })}
      ${listaMun}
      ${campo(ctx, { nome: 'bairro', rotulo: 'Bairro', valor: d.bairro, attrs: 'data-campo="pp.bairro"' })}
      ${campo(ctx, { nome: 'logradouro', rotulo: 'Logradouro', valor: d.logradouro, erro: e.logradouro, attrs: 'data-campo="pp.logradouro" autocomplete="address-line1"', classe: 'largo' })}
      ${campo(ctx, { nome: 'numero', rotulo: 'Número', valor: d.numero, attrs: 'data-campo="pp.numero"' })}
      ${campo(ctx, { nome: 'complemento', rotulo: 'Complemento', valor: d.complemento, attrs: 'data-campo="pp.complemento"' })}
    </div>
    <div class="demo-faixa"><span class="rotulo-pequeno">Demonstração</span><label class="check"><input type="checkbox" data-mudar="pp-falha-cep" ${S.app.pp.simularFalhaCep ? 'checked' : ''}> Simular falha da consulta de CEP</label></div>
    </fieldset>
    <fieldset><legend>Rede social (opcional)</legend><div class="grade-campos">
      ${campo(ctx, { nome: 'rede', rotulo: 'Rede', valor: d.rede, opcoes: D.referencia.redes.map((r) => [r.id, r.nome]), attrs: 'data-mudar="pp-campo" data-nome="rede"' })}
      ${campo(ctx, { nome: 'rede_id', rotulo: 'Identificador', valor: d.rede_id, erro: e.rede_id, prefixo: rede.prefixo, dica: `Só o identificador. Exemplo: ${rede.exemplo}.`, attrs: 'data-campo="pp.rede_id" autocomplete="off" autocapitalize="none"', classe: 'largo' })}
    </div></fieldset>
    <div class="rodape-acoes"><button type="submit" class="btn btn-primario">Salvar e seguir</button></div>
    </form></section>`;
}
const ROTULOS = { nome: 'Nome completo', cpf: 'CPF', registro: 'Número do registro', cnpj: 'CNPJ', ddd: 'DDD', telefone: 'Número do telefone', cep: 'CEP', uf: 'UF', municipio: 'Município', logradouro: 'Logradouro', rede_id: 'Identificador da rede' };
const rotuloCampo = (k) => ROTULOS[k] || k;

CAMPOS['pp.*'] = (el) => {
  const k = el.dataset.campo.split('.')[1];
  const d = S.app.pp.dados;
  let v = el.value;
  if (k === 'cpf') v = R.mascaraCPF(v);
  if (k === 'cnpj') v = R.mascaraCNPJ(v);
  if (k === 'cep') v = R.mascaraCEP(v);
  if (k === 'telefone' && d.pais === 'BR') v = R.mascaraTelefone(v);
  if (k === 'registro') v = R.soDigitos(v).slice(0, 10);
  if (v !== el.value) {
    const fimAntes = el.value.length - (el.selectionEnd || 0);
    el.value = v;
    const pos = Math.max(0, v.length - fimAntes);
    try { el.setSelectionRange(pos, pos); } catch (e) { /* sem cursor */ }
  }
  d[k] = v;
  S.app.pp.salvo = false;
  if (k === 'cep' && R.soDigitos(v).length === 8) consultarCEP(R.soDigitos(v));
};
ACOES['pp-campo'] = (valor, el) => {
  const k = el.dataset.nome;
  const d = S.app.pp.dados;
  d[k] = valor;
  if (k === 'pais' && valor !== 'BR') { d.ddd = ''; }
  if (k === 'uf') d.municipio = '';
  delete S.app.pp.erros[k];
  renderTudo();
};
ACOES['pp-falha-cep'] = (v, el) => { S.app.pp.simularFalhaCep = el.checked; };

// CEP: consulta ao ViaCEP com limite de 4 segundos; se falhar, UF e município em lista com busca.
let cepPedido = 0;
async function consultarCEP(cep) {
  const meu = ++cepPedido;
  const pp = S.app.pp;
  pp.cep = { situacao: 'buscando', msg: '' };
  delete pp.erros.cep;
  renderTudo();
  const ctrl = new AbortController();
  const limite = setTimeout(() => ctrl.abort(), 4000);
  try {
    if (pp.simularFalhaCep) throw new Error('falha simulada');
    const r = await fetch(`https://viacep.com.br/ws/${cep}/json/`, { signal: ctrl.signal });
    if (!r.ok) throw new Error('resposta ' + r.status);
    const j = await r.json();
    if (meu !== cepPedido) return;
    if (j.erro) {
      pp.cep = { situacao: 'nao_encontrado', msg: 'CEP não encontrado. Escolha a UF e o município na lista.' };
    } else {
      const mun = MUNICIPIOS.find((m) => m[0] === String(j.ibge)) || MUNICIPIOS.find((m) => m[2] === j.uf && m[1] === j.localidade);
      Object.assign(pp.dados, { uf: j.uf || '', municipio: mun ? mun[1] : (j.localidade || ''), bairro: j.bairro || '', logradouro: j.logradouro || '' });
      pp.cep = { situacao: 'ok', msg: 'Endereço preenchido pelo CEP. Confira e complete o número.' };
      ['uf', 'municipio', 'logradouro'].forEach((k) => delete pp.erros[k]);
    }
  } catch (err) {
    if (meu !== cepPedido) return;
    log('consulta de CEP falhou', String(err && err.message));
    pp.cep = { situacao: 'falha', msg: 'A consulta do CEP não respondeu. Escolha a UF e o município na lista.' };
  } finally {
    clearTimeout(limite);
  }
  if (meu === cepPedido) renderTudo();
}

ACOES['pp-salvar'] = () => {
  const pp = S.app.pp, d = pp.dados, e = {};
  if (d.nome.trim().split(/\s+/).length < 2) e.nome = 'Digite o nome e o sobrenome.';
  const cpf = R.validarCPF(d.cpf); if (!cpf.ok) e.cpf = cpf.msg;
  const reg = R.soDigitos(d.registro); if (reg.length < 3 || reg.length > 10) e.registro = 'Digite o número do registro, de 3 a 10 dígitos.';
  if (d.cnpj.trim()) { const c = R.validarCNPJ(d.cnpj); if (!c.ok) e.cnpj = c.msg; }
  const tel = R.validarTelefone({ pais: d.pais, tipo: d.tipo_tel, ddd: d.ddd, numero: d.telefone }, { ddd: D.referencia.ddd });
  if (!tel.ok) e[tel.campo === 'numero' ? 'telefone' : tel.campo] = tel.msg;
  const cep = R.validarCEP(d.cep); if (!cep.ok) e.cep = cep.msg;
  if (!d.uf) e.uf = 'Escolha a UF na lista.';
  if (!d.municipio) e.municipio = 'Escolha o município na lista.';
  else if (!MUNICIPIOS.some((m) => m[2] === d.uf && m[1] === d.municipio)) e.municipio = `O município não está na lista de ${d.uf || 'municípios'}. Escolha um nome da lista.`;
  if (!d.logradouro.trim()) e.logradouro = 'Digite o logradouro.';
  if (d.rede_id.trim()) {
    const rd = R.normalizarRede(d.rede, d.rede_id, D.referencia.redes);
    if (!rd.ok) e.rede_id = rd.msg; else d.rede_id = rd.valor;
  }
  pp.erros = e;
  if (Object.keys(e).length) {
    log('cadastro recusado', Object.keys(e));
    renderTudo();
    const primeiro = Object.keys(e)[0];
    const el = $(`.tela-app #${CSS.escape(criarCtx(S.plataforma === 'lado' ? 'web' : S.plataforma).id(primeiro))}`);
    el && el.focus();
    return;
  }
  pp.salvo = true;
  avisar('Dados profissionais salvos.');
  pp.passo = 1; S._entrando = true;
  renderTudo();
};

function ppTribunal(ctx) {
  return `<section class="cartao" aria-labelledby="${ctx.id('trib-t')}">
    <div class="secao-topo"><h2 id="${ctx.id('trib-t')}">Conectar tribunal</h2>${botaoAjuda(2, 'tribunal')}</div>
    ${conectarView(ctx, 'pp')}</section>`;
}

// ---------- componente: conectar tribunal (Primeiros passos e Tribunais)
function conectarView(ctx, origem) {
  const c = S.app.conectar;
  const trib = D.referencia.tribunais.find((t) => t.sigla === c.tribunal);
  const nomeT = trib ? `${trib.sigla}, ${trib.sistema}` : '';
  if (c.fase === 'escolher') {
    const q = c.busca.trim().toLowerCase();
    const lista = D.referencia.tribunais.filter((t) => !q || `${t.sigla} ${t.nome} ${t.sistema}`.toLowerCase().includes(q));
    return `<div class="conectar">
      ${campo(ctx, { nome: `busca-${origem}`, rotulo: 'Buscar tribunal', tipo: 'search', valor: c.busca, dica: 'Digite a sigla, o nome ou o sistema. Exemplo: TJSC.', attrs: `data-campo="conectar.busca" autocomplete="off"` })}
      <ul class="lista-opcoes" role="listbox" aria-label="Tribunais">${lista.map((t) => `<li role="option" aria-selected="false"><button type="button" class="opcao" data-acao="escolher-tribunal" data-arg="${t.sigla}"><b>${esc(t.sigla)}</b><span>${esc(t.nome)}</span><span class="chip ${t.leitor === 'ativo' ? 'chip-neutro' : 'chip-aviso'}">${esc(t.sistema)}${t.leitor === 'ativo' ? '' : ', leitura em implantação'}</span></button></li>`).join('') || '<li class="suave">Nenhum tribunal com esse nome. Confira a sigla.</li>'}</ul>
    </div>`;
  }
  const trocar = `<button type="button" class="btn btn-texto" data-acao="conectar-trocar">Trocar tribunal</button>`;
  const cab = `<div class="conectar-cab"><div><p class="rotulo-pequeno">Tribunal escolhido</p><p class="forte">${esc(trib.nome)}</p><p class="suave">Sistema ${esc(trib.sistema)}. Segundo fator: ${esc(trib.segundo_fator)}.</p></div>${['credenciais', 'recusado', 'implantacao_aviso'].includes(c.fase) ? trocar : ''}</div>`;
  if (c.fase === 'credenciais' || c.fase === 'implantacao_aviso') {
    const impl = trib.leitor !== 'ativo';
    return `<form class="conectar" data-enviar="conectar-testar" novalidate>${cab}
      ${impl ? `<div class="alerta alerta-aviso" role="status"><b>Leitura em implantação.</b> O leitor do ${esc(trib.sistema)} ainda não está pronto. Enquanto isso, a plataforma confere o DJEN todo dia e aceita a planilha exportada do tribunal.</div>` : ''}
      <div class="grade-campos">
      ${campo(ctx, { nome: `usuario-${origem}`, rotulo: `Usuário no ${trib.sigla}`, valor: c.usuario, attrs: 'data-campo="conectar.usuario" autocomplete="off"' })}
      ${campo(ctx, { nome: `senha-${origem}`, rotulo: `Senha do ${trib.sigla}`, tipo: 'password', valor: c.senha, dica: 'A senha vai para o cofre. Ninguém vê a senha, nem a HoldUp.', attrs: 'data-campo="conectar.senha" autocomplete="new-password"' })}
      ${campo(ctx, { nome: `janela-${origem}`, rotulo: 'Horário para pedir o código', valor: '7-21', opcoes: [['7-21', 'Das 7h às 21h, todos os dias'], ['8-18', 'Das 8h às 18h, dias úteis'], ['6-22', 'Das 6h às 22h, todos os dias']] })}
      </div>
      <label class="check"><input type="checkbox" data-campo="conectar.autorizo" ${c.autorizo ? 'checked' : ''}> Autorizo a plataforma a guardar a senha no cofre e a usar a senha só para ler os meus processos.</label>
      ${c.erro ? `<p class="alerta alerta-erro" role="alert">${esc(c.erro)}</p>` : ''}
      <div class="rodape-acoes">${impl ? '<button type="submit" class="btn btn-primario">Salvar conexão</button>' : '<button type="submit" class="btn btn-primario">Testar acesso</button>'}</div></form>`;
  }
  if (c.fase === 'entrando') {
    return `<div class="conectar">${cab}<p class="andamento" role="status"><span class="girando" aria-hidden="true"></span> Entrando no ${esc(trib.sigla)}.</p></div>`;
  }
  if (c.fase === 'codigo' || c.fase === 'recusado') {
    return `<form class="conectar" data-enviar="conectar-codigo" novalidate>${cab}
      ${c.fase === 'recusado' ? '<p class="alerta alerta-erro" role="alert">O tribunal recusou o código. O código do aplicativo muda a cada 30 segundos. A plataforma entrou de novo: digite o código novo assim que abrir o aplicativo.</p>' : ''}
      <p>O ${esc(nomeT)} pediu o código de segurança. Abra o ${esc(trib.segundo_fator)} e digite o código de 6 dígitos.</p>
      ${campo(ctx, { nome: `codigo-${origem}`, rotulo: 'Código de segurança', valor: c.codigo, erro: c.erro, attrs: 'data-campo="conectar.codigo" inputmode="numeric" autocomplete="one-time-code" maxlength="6"', classe: 'campo-codigo' })}
      <div class="demo-faixa"><span class="rotulo-pequeno">Demonstração</span><button type="button" class="btn btn-texto" data-acao="demo-codigo" data-arg="482913">Usar um código aceito</button><button type="button" class="btn btn-texto" data-acao="demo-codigo" data-arg="111111">Usar um código recusado</button></div>
      <div class="rodape-acoes"><button type="submit" class="btn btn-primario">Enviar código</button></div>
      <p class="suave">O código nunca é guardado. A plataforma guarda só a hora do pedido e o resultado.</p></form>`;
  }
  if (c.fase === 'lendo') {
    const pct = Math.round(c.progresso);
    return `<div class="conectar">${cab}<p class="forte">Código aceito. Primeira leitura em andamento.</p>
      <div class="barra-andamento" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="Primeira leitura"><span data-progresso style="width:${pct}%"></span></div>
      <p class="suave" data-progresso-texto>${progressoTexto(c)}</p></div>`;
  }
  if (c.fase === 'pronto') {
    return `<div class="conectar">${cab}<div class="alerta alerta-ok" role="status">${chipEstado('concluido', 'Lida e conferida')} <span>Em 06/12/2026 às 10h42: ${c.processos} processos e ${c.documentos} documentos.</span></div>
      <div class="rodape-acoes">${origem === 'pp' ? '<button type="button" class="btn btn-secundario" data-acao="conectar-outro">Conectar outro tribunal</button><button type="button" class="btn btn-primario" data-acao="pp-ir" data-arg="2">Seguir para Modelos</button>' : '<button type="button" class="btn btn-primario" data-acao="fechar">Fechar</button>'}</div></div>`;
  }
  if (c.fase === 'implantacao') {
    return `<div class="conectar">${cab}<div class="alerta alerta-aviso" role="status"><b>Conexão salva. Leitura em implantação.</b> Você recebe um aviso quando a leitura do ${esc(trib.sistema)} começar. Até lá, a plataforma confere o DJEN todo dia.</div>
      <div class="rodape-acoes">${origem === 'pp' ? '<button type="button" class="btn btn-secundario" data-acao="conectar-outro">Conectar outro tribunal</button><button type="button" class="btn btn-primario" data-acao="pp-ir" data-arg="2">Seguir para Modelos</button>' : '<button type="button" class="btn btn-primario" data-acao="fechar">Fechar</button>'}</div></div>`;
  }
  return '';
}
const PRIMEIRA = { processos: 12, documentos: 148 };
function progressoTexto(c) {
  const k = c.progresso / 100;
  return `Processos lidos: ${Math.round(PRIMEIRA.processos * k)} de ${PRIMEIRA.processos}. Documentos: ${Math.round(PRIMEIRA.documentos * k)} de ${PRIMEIRA.documentos}.`;
}
CAMPOS['conectar.*'] = (el) => {
  const k = el.dataset.campo.split('.')[1];
  const c = S.app.conectar;
  if (k === 'autorizo') { c.autorizo = el.checked; return; }
  if (k === 'codigo') { el.value = R.soDigitos(el.value).slice(0, 6); }
  c[k] = el.value;
  if (k === 'busca') renderTudo();
};
ACOES['escolher-tribunal'] = (sigla) => { Object.assign(S.app.conectar, { tribunal: sigla, fase: 'credenciais', erro: '' }); renderTudo(); };
ACOES['conectar-trocar'] = () => { S.app.conectar = novoConectar(); renderTudo(); };
ACOES['conectar-outro'] = ACOES['conectar-trocar'];
let simTimer = null;
function pararSimulacao() { if (simTimer) { clearInterval(simTimer); clearTimeout(simTimer); simTimer = null; } }
ACOES['conectar-testar'] = () => {
  const c = S.app.conectar;
  const trib = D.referencia.tribunais.find((t) => t.sigla === c.tribunal);
  if (!c.usuario.trim() || !c.senha) { c.erro = 'Digite o usuário e a senha do tribunal.'; renderTudo(); return; }
  if (!c.autorizo) { c.erro = 'Marque a autorização para a plataforma guardar a senha no cofre.'; renderTudo(); return; }
  c.erro = '';
  if (trib.leitor !== 'ativo') { c.fase = 'implantacao'; c.senha = ''; registrarConexao(trib, 'implantacao'); renderTudo(); return; }
  c.fase = 'entrando'; c.senha = ''; renderTudo();
  pararSimulacao();
  simTimer = setTimeout(() => { c.fase = 'codigo'; c.codigo = ''; renderTudo(); }, 1200);
};
ACOES['demo-codigo'] = (cod) => { S.app.conectar.codigo = cod; renderTudo(); };
ACOES['conectar-codigo'] = () => {
  const c = S.app.conectar;
  if (!/^\d{6}$/.test(c.codigo)) { c.erro = 'Digite os 6 dígitos do código.'; renderTudo(); return; }
  c.erro = '';
  if (c.codigo === '111111') { c.recusas++; c.fase = 'recusado'; c.codigo = ''; log('código recusado na simulação'); renderTudo(); return; }
  c.fase = 'lendo'; c.progresso = 0; c.codigo = ''; renderTudo();
  pararSimulacao();
  simTimer = setInterval(() => {
    c.progresso = Math.min(100, c.progresso + (reduzMovimento() ? 25 : 4));
    $$('[data-progresso]').forEach((b) => { b.style.width = c.progresso + '%'; b.parentElement.setAttribute('aria-valuenow', String(Math.round(c.progresso))); });
    $$('[data-progresso-texto]').forEach((t) => { t.textContent = progressoTexto(c); });
    if (c.progresso >= 100) {
      pararSimulacao();
      Object.assign(c, { fase: 'pronto', processos: PRIMEIRA.processos, documentos: PRIMEIRA.documentos });
      registrarConexao(D.referencia.tribunais.find((t) => t.sigla === c.tribunal), 'conferida');
      renderTudo();
    }
  }, 120);
};
function registrarConexao(trib, situacao) {
  const lista = S.app.conexoes;
  const atual = lista.find((x) => x.tribunal === trib.sigla);
  const nova = { tribunal: trib.sigla, sistema: trib.sistema, situacao, ultima: '06/12/2026 às 10h42', processos: situacao === 'conferida' ? PRIMEIRA.processos : 0,
    motivo: situacao === 'implantacao' ? `O leitor do ${trib.sistema} está em implantação. O DJEN é conferido todo dia.` : '' };
  if (atual) Object.assign(atual, nova); else lista.push(nova);
  (S.app.historico[trib.sigla] = S.app.historico[trib.sigla] || []).unshift(['06/12/2026 10h41', 'Testar acesso', situacao === 'conferida' ? 'Código pedido e aceito' : 'Acesso salvo; leitura em implantação']);
}

function ppModelos(ctx) {
  const m = S.app.pp.modelos;
  const itens = [['m01', 'Aceite com designação de data', 'Modelo 01'], ['m02', 'Aceite com proposta de honorários', 'Modelo 02'], ['m05', 'Pedido de adiantamento de 50%', 'Modelo 05'], ['m10', 'Laudo de avaliação', 'Modelo 10']];
  return `<section class="cartao" aria-labelledby="${ctx.id('mod-t')}">
    <div class="secao-topo"><h2 id="${ctx.id('mod-t')}">Modelos</h2>${botaoAjuda(2, 'modelos')}</div>
    <p class="suave">Os modelos marcados entram prontos nas suas perícias.</p>
    <ul class="lista-check">${itens.map(([k, n, ref]) => `<li><label class="check"><input type="checkbox" data-mudar="pp-modelo" data-nome="${k}" ${m[k] ? 'checked' : ''}> ${esc(n)} <span class="suave">${esc(ref)}</span></label></li>`).join('')}</ul>
    <div class="rodape-acoes"><button type="button" class="btn btn-secundario" data-acao="pp-ir" data-arg="1">Voltar</button><button type="button" class="btn btn-primario" data-acao="pp-ir" data-arg="3">Salvar e seguir</button></div></section>`;
}
ACOES['pp-modelo'] = (v, el) => { S.app.pp.modelos[el.dataset.nome] = el.checked; };

function ppAvisos(ctx) {
  const a = S.app.pp.avisos;
  const tipos = [['prazo', 'Prazo perto do fim'], ['intimacao', 'Intimação que abre sozinha'], ['codigo', 'Pedido de código do tribunal']];
  const linhas = tipos.map(([k, n]) => `<tr><th scope="row">${esc(n)}</th>${['celular', 'email'].map((c) => `<td><label class="check"><input type="checkbox" data-mudar="pp-aviso" data-nome="${k}:${c}" ${a[k].includes(c) ? 'checked' : ''}><span class="so-leitor">${esc(n)}, ${c === 'celular' ? 'notificação no celular' : 'e-mail'}</span></label></td>`).join('')}</tr>`).join('');
  return `<section class="cartao" aria-labelledby="${ctx.id('av-t')}">
    <div class="secao-topo"><h2 id="${ctx.id('av-t')}">Avisos</h2>${botaoAjuda(2, 'avisos')}</div>
    <table class="tabela tabela-check"><thead><tr><th scope="col">Aviso</th><th scope="col">Celular</th><th scope="col">E-mail</th></tr></thead><tbody>${linhas}</tbody></table>
    ${campo(ctx, { nome: 'resumo', rotulo: 'Resumo diário', valor: a.resumo, opcoes: [['6h', 'Às 6h'], ['7h', 'Às 7h'], ['8h', 'Às 8h']], attrs: 'data-mudar="pp-resumo"' })}
    <div class="rodape-acoes"><button type="button" class="btn btn-secundario" data-acao="pp-ir" data-arg="2">Voltar</button><button type="button" class="btn btn-primario" data-acao="pp-concluir">Concluir</button></div></section>`;
}
ACOES['pp-aviso'] = (v, el) => {
  const [k, c] = el.dataset.nome.split(':');
  const lista = S.app.pp.avisos[k];
  if (el.checked && !lista.includes(c)) lista.push(c);
  if (!el.checked) S.app.pp.avisos[k] = lista.filter((x) => x !== c);
};
ACOES['pp-resumo'] = (v) => { S.app.pp.avisos.resumo = v; };
ACOES['pp-concluir'] = () => { S.app.pp.concluido = true; avisar('Primeiros passos concluídos.'); irTela(3); };

// =====================================================================
// Tela 3: Hoje
// =====================================================================
function listasHoje() {
  const A = S.app;
  const prazos = D.prazos.map((p) => ({ ...p, estado: R.estadoPrazo(p.fim, HOJE) }));
  const intim = D.intimacoes;
  const docs = D.documentos_aprovar.filter((d) => !A.documento.aprovadoTudo || A.documento.aprovadoTudo[d.doc] !== true);
  const revisar = D.revisar.filter((r) => !A.hoje.resolvidos[r.pericia]);
  const semLeitura = A.conexoes.filter((c) => c.situacao === 'sem_leitura');
  return { prazos, intim, docs, revisar, semLeitura, tarefas: D.tarefas_assistente };
}
function telaHoje(ctx) {
  const L = listasHoje();
  const assist = S.perfil === 'assistente';
  const contaEstados = (lista) => ['vencido', 'vence_breve', 'no_prazo'].map((e) => [e, lista.filter((x) => x.estado === e).length]).filter(([, n]) => n);
  const card = (chave, n, rotulo, detalhe, estado) => `<button type="button" class="numero-cartao ${estado ? 'borda-' + estado : ''}" data-acao="hoje-lista" data-arg="${chave}">
      <span class="numero tabular" data-contar="${n}" data-chave="${chave}">${n}</span><span class="numero-rotulo">${esc(rotulo)}</span>${detalhe ? `<span class="numero-detalhe">${detalhe}</span>` : ''}</button>`;
  let proxima;
  if (assist) {
    const t = L.tarefas[0];
    proxima = { texto: `${t.o_que}, Perícia ${t.pericia}`, sub: `Até ${R.data(t.fim)}`, botao: 'Abrir a perícia', acao: 'abrir-pericia', arg: t.pericia };
  } else if (L.docs.find((d) => d.pericia === '037')) {
    proxima = { texto: 'Aprovar a proposta de honorários da Perícia 037', sub: 'O prazo vence em 08/12/2026, em 2 dias.', botao: 'Abrir a proposta', acao: 'abrir-doc', arg: 'proposta' };
  } else {
    proxima = { texto: 'Concluir o laudo da Perícia 024', sub: 'O prazo vence em 09/12/2026.', botao: 'Abrir a perícia', acao: 'abrir-pericia', arg: '024' };
  }
  const cards = [
    assist ? card('tarefas', L.tarefas.length, 'Minhas tarefas', 'Até 09/12') : '',
    card('prazos', L.prazos.length, 'Prazos até 13/12', contaEstados(L.prazos).map(([e, n]) => chipEstado(e, `${n} ${estadoNome.get(e).toLowerCase()}`)).join(' ')),
    card('intimacoes', L.intim.length, 'Intimações que abrem sozinhas', 'Nos próximos 5 dias'),
    card('documentos', L.docs.length, assist ? 'Documentos em rascunho' : 'Documentos para aprovar', ''),
    assist ? '' : card('revisar', L.revisar.length, 'Itens para revisar', ''),
    card('semleitura', L.semLeitura.length, 'Tribunal sem leitura', L.semLeitura.length ? chipEstado('sem_leitura', `${L.semLeitura[0].tribunal}, desde ${L.semLeitura[0].ultima.replace(' às ', ', ')}`) : chipEstado('concluido', 'Todos lidos e conferidos'), L.semLeitura.length ? 'sem_leitura' : '')
  ].join('');
  const leitura = S.app.conexoes.map((c) => `<li class="leitura-linha"><span class="forte">${esc(c.tribunal)}</span><span class="suave">${esc(c.sistema)}</span>${situacaoConexao(c)}</li>`).join('');
  return `<div class="hoje">
    <div class="hoje-cabeca"><h1>Hoje</h1><p class="suave">Domingo, 06/12/2026</p></div>
    <section class="proxima" aria-labelledby="${ctx.id('px')}">
      <div class="secao-topo"><h2 id="${ctx.id('px')}" class="rotulo-pequeno">Próxima ação</h2>${botaoAjuda(3, 'proxima')}</div>
      <p class="proxima-texto">${esc(proxima.texto)}</p><p class="suave">${esc(proxima.sub)}</p>
      <button type="button" class="btn btn-primario" data-acao="${proxima.acao}" data-arg="${proxima.arg}">${esc(proxima.botao)}</button>
    </section>
    <section aria-labelledby="${ctx.id('nm')}">${tituloSecao(3, 'numeros').replace('<h2>', `<h2 id="${ctx.id('nm')}">`)}<div class="numeros">${cards}</div></section>
    <section aria-labelledby="${ctx.id('lt')}">${tituloSecao(3, 'leitura').replace('<h2>', `<h2 id="${ctx.id('lt')}">`)}<ul class="lista-leitura">${leitura}</ul></section>
  </div>`;
}
function situacaoConexao(c) {
  if (c.situacao === 'conferida') return chipEstado('concluido', `Lida e conferida em ${c.ultima}`);
  if (c.situacao === 'sem_leitura') return chipEstado('sem_leitura', `Sem leitura desde ${c.ultima}`);
  return `<span class="chip chip-neutro">Leitura em implantação; DJEN conferido em ${esc(c.ultima)}</span>`;
}
ACOES['abrir-pericia'] = (id) => { fecharJanela(); S.app.pericia.id = id; S.app.pericia.aba = 'resumo'; irTela(5); };
ACOES['abrir-doc'] = (doc) => { fecharJanela(); S.app.documento.doc = doc; irTela(6); };
ACOES['hoje-lista'] = (chave) => {
  const titulos = { prazos: 'Prazos até 13/12/2026', intimacoes: 'Intimações que abrem sozinhas', documentos: S.perfil === 'assistente' ? 'Documentos em rascunho' : 'Documentos para aprovar', revisar: 'Itens para revisar', semleitura: 'Tribunal sem leitura', tarefas: 'Minhas tarefas' };
  abrirJanela({ titulo: titulos[chave], largura: 'larga', view: () => listaHojeView(chave) });
};
function listaHojeView(chave) {
  const L = listasHoje();
  const assist = S.perfil === 'assistente';
  const linha = (pericia, principal, secundario, direita, acao) => {
    const p = pericia ? S.app.pericias.find((x) => x.id === pericia) : null;
    return `<li class="linha-lista"><div class="linha-texto"><p class="forte">${p ? `Perícia ${p.id}, ` : ''}${esc(principal)}</p><p class="suave">${secundario}</p></div><div class="linha-lado">${direita || ''}${acao || ''}</div></li>`;
  };
  let itens = [];
  if (chave === 'prazos') itens = L.prazos.map((x) => { const p = pericia(x.pericia); return linha(x.pericia, x.o_que, `${esc(p.tipo)}, ${esc(p.comarca)}. Vence em ${R.data(x.fim)}.`, chipEstado(x.estado), x.acao === 'Aprovar' && !assist ? `<button type="button" class="btn btn-primario btn-peq" data-acao="abrir-doc" data-arg="${x.pericia === '037' ? 'proposta' : 'aceite'}">Aprovar</button>` : `<button type="button" class="btn btn-secundario btn-peq" data-acao="abrir-pericia" data-arg="${x.pericia}">Abrir</button>`); });
  if (chave === 'intimacoes') itens = L.intim.map((x) => { const dias = R.diasAte(x.abre, HOJE); return linha(x.pericia, `Intimação no ${x.tribunal}`, `Enviada em ${R.data(x.enviada)}. Abre sozinha em ${R.data(x.abre)}, em ${dias} ${dias === 1 ? 'dia' : 'dias'}.`, chipEstado(dias <= 2 ? 'vence_breve' : 'no_prazo'), `<button type="button" class="btn btn-secundario btn-peq" data-acao="abrir-pericia" data-arg="${x.pericia}">Abrir</button>`); });
  if (chave === 'documentos') itens = L.docs.map((x) => linha(x.pericia, x.nome, x.doc === 'aceite' ? '1 pendência: hora da vistoria.' : 'Sem pendência. Falta aprovar os trechos.', '', `<button type="button" class="btn ${assist ? 'btn-secundario' : 'btn-primario'} btn-peq" data-acao="abrir-doc" data-arg="${x.doc}">${assist ? 'Abrir' : 'Aprovar'}</button>`));
  if (chave === 'revisar') itens = L.revisar.map((x) => linha(x.pericia, x.motivo, esc(x.sugestao) + '.', '', `<button type="button" class="btn btn-secundario btn-peq" data-acao="revisar-ok" data-arg="${x.pericia}">Marcar como conferido</button>`));
  if (chave === 'semleitura') itens = L.semLeitura.map((c) => linha(null, `${c.tribunal}, ${c.sistema}`, `Sem leitura desde ${esc(c.ultima)}. ${esc(c.motivo || '')}`, chipEstado('sem_leitura'), assist ? '<span class="suave">A perita recebe o pedido do código.</span>' : `<button type="button" class="btn btn-primario btn-peq" data-acao="digitar-codigo" data-arg="${c.tribunal}">Digitar código</button>`));
  if (chave === 'tarefas') itens = L.tarefas.map((t) => linha(t.pericia, t.o_que, `Até ${R.data(t.fim)}.`, chipEstado(R.estadoPrazo(t.fim, HOJE)), `<button type="button" class="btn btn-secundario btn-peq" data-acao="abrir-pericia" data-arg="${t.pericia}">Abrir</button>`));
  return itens.length ? `<ul class="lista-linhas">${itens.join('')}</ul>` : '<div class="estado estado-peq"><p>Nada nesta lista agora.</p></div>';
}
ACOES['revisar-ok'] = (id) => {
  S.app.hoje.resolvidos[id] = true;
  renderTudo();
  avisar(`Perícia ${id} marcada como conferida.`, () => { delete S.app.hoje.resolvidos[id]; renderTudo(); });
};

// janela do código de um tribunal já conectado
ACOES['digitar-codigo'] = (sigla) => {
  S.app.teste = { tribunal: sigla, fase: 'codigo', codigo: '', erro: '' };
  abrirJanela({ titulo: `Código do ${sigla}`, largura: 'estreita', view: codigoView });
};
function codigoView() {
  const t = S.app.teste;
  const trib = D.referencia.tribunais.find((x) => x.sigla === t.tribunal);
  if (t.fase === 'pronto') return `<div class="alerta alerta-ok" role="status">${chipEstado('concluido', 'Lida e conferida')} <span>${esc(t.tribunal)} lido e conferido em 06/12/2026 às 10h45.</span></div><div class="janela-acoes"><button type="button" class="btn btn-primario" data-acao="fechar">Fechar</button></div>`;
  return `<form data-enviar="codigo-enviar" novalidate>
    ${t.fase === 'recusado' ? '<p class="alerta alerta-erro" role="alert">O tribunal recusou o código. A plataforma entrou de novo: digite o código novo assim que abrir o aplicativo.</p>' : ''}
    <p>O ${esc(trib.sigla)} pediu o código de segurança. Abra o ${esc(trib.segundo_fator)} e digite o código de 6 dígitos.</p>
    <div class="campo campo-codigo"><label for="jan-codigo">Código de segurança</label><input id="jan-codigo" data-campo="teste.codigo" inputmode="numeric" autocomplete="one-time-code" maxlength="6" value="${esc(t.codigo)}" autofocus ${t.erro ? 'aria-invalid="true" aria-describedby="jan-codigo-erro"' : ''}>${t.erro ? `<p class="campo-erro" id="jan-codigo-erro">${esc(t.erro)}</p>` : ''}</div>
    <div class="demo-faixa"><span class="rotulo-pequeno">Demonstração</span><button type="button" class="btn btn-texto" data-acao="demo-codigo-jan" data-arg="482913">Usar um código aceito</button><button type="button" class="btn btn-texto" data-acao="demo-codigo-jan" data-arg="111111">Usar um código recusado</button></div>
    <div class="janela-acoes"><button type="submit" class="btn btn-primario">Enviar código</button></div></form>`;
}
CAMPOS['teste.codigo'] = (el) => { el.value = R.soDigitos(el.value).slice(0, 6); S.app.teste.codigo = el.value; };
ACOES['demo-codigo-jan'] = (c) => { S.app.teste.codigo = c; atualizarJanela(); };
ACOES['codigo-enviar'] = () => {
  const t = S.app.teste;
  if (!/^\d{6}$/.test(t.codigo)) { t.erro = 'Digite os 6 dígitos do código.'; atualizarJanela(); return; }
  t.erro = '';
  if (t.codigo === '111111') { t.fase = 'recusado'; t.codigo = ''; atualizarJanela(); return; }
  t.fase = 'pronto';
  const c = S.app.conexoes.find((x) => x.tribunal === t.tribunal);
  Object.assign(c, { situacao: 'conferida', ultima: '06/12/2026 às 10h45', motivo: '' });
  (S.app.historico[t.tribunal] = S.app.historico[t.tribunal] || []).unshift(['06/12/2026 10h44', 'Código digitado', 'Código aceito; leitura conferida']);
  renderTudo();
};

// =====================================================================
// Tela 4: Perícias
// =====================================================================
function filtrarPericias() {
  const f = S.app.lista;
  const q = f.busca.trim().toLowerCase();
  return S.app.pericias.filter((p) => (!f.etapa || p.etapa === f.etapa) && (!f.tribunal || p.tribunal === f.tribunal)
    && (!q || `${p.id} ${p.processo} ${p.autor} ${p.reu} ${p.comarca} ${p.tipo}`.toLowerCase().includes(q)));
}
function telaPericias(ctx) {
  const f = S.app.lista;
  const lista = filtrarPericias();
  const ativo = !!(f.busca.trim() || f.etapa || f.tribunal);
  const verValor = ehPerito();
  const tribunais = [...new Set(S.app.pericias.map((p) => p.tribunal))];
  const filtros = `<div class="filtros" role="search">
    ${campo(ctx, { nome: 'busca-pericias', rotulo: 'Buscar', tipo: 'search', valor: f.busca, attrs: 'data-campo="lista.busca" autocomplete="off" placeholder="Número, processo, parte ou comarca"', classe: 'filtro-busca' })}
    ${campo(ctx, { nome: 'f-etapa', rotulo: 'Etapa', valor: f.etapa, vazio: 'Todas', opcoes: D.etapas.map((e) => [e.id, e.nome]), attrs: 'data-mudar="lista-filtro" data-nome="etapa"' })}
    ${campo(ctx, { nome: 'f-trib', rotulo: 'Tribunal', valor: f.tribunal, vazio: 'Todos', opcoes: tribunais.map((t) => [t, t]), attrs: 'data-mudar="lista-filtro" data-nome="tribunal"' })}
    <div class="seg" role="group" aria-label="Modo de ver"><button type="button" class="btn btn-seg" data-acao="lista-modo" data-arg="quadro" aria-pressed="${f.modo === 'quadro'}">Quadro</button><button type="button" class="btn btn-seg" data-acao="lista-modo" data-arg="lista" aria-pressed="${f.modo === 'lista'}">Lista</button></div>
  </div>
  ${ativo ? `<p class="contagem" role="status"><b class="tabular">${lista.length} de ${S.app.pericias.length}</b> perícias <button type="button" class="btn btn-texto" data-acao="lista-limpar">Limpar filtro</button></p>` : ''}`;
  const cartao = (p) => `<li class="pericia-cartao"><button type="button" class="pericia-abrir" data-acao="abrir-pericia" data-arg="${p.id}"><span class="forte">Perícia ${p.id}</span><span>${esc(p.tipo)}</span><span class="suave">${esc(p.comarca)}, ${esc(p.tribunal)}</span><span class="suave">${esc(p.nota)}</span>${verValor ? `<span class="valor tabular">${p.valor ? R.moeda(p.valor) : 'A propor'}<span class="suave"> ${p.valor ? esc(p.valor_rotulo) : ''}</span></span>` : ''}</button>
    ${ehPerito() ? `<button type="button" class="btn btn-texto btn-peq" data-acao="mudar-etapa" data-arg="${p.id}">Mudar etapa</button>` : ''}</li>`;
  let corpo;
  if (!lista.length) corpo = '<div class="estado estado-peq" role="status"><p>Nenhuma perícia com esse filtro.</p><button type="button" class="btn btn-secundario" data-acao="lista-limpar">Limpar filtro</button></div>';
  else if (f.modo === 'quadro') {
    const colunas = D.etapas.filter((e) => !f.etapa || e.id === f.etapa).map((e) => {
      const itens = lista.filter((p) => p.etapa === e.id);
      const soma = itens.reduce((s, p) => s + p.valor, 0);
      return `<section class="coluna" aria-label="${esc(e.nome)}"><header class="coluna-topo"><h3>${esc(e.nome)}</h3><span class="coluna-qtd tabular">${itens.length}</span>${verValor ? `<span class="coluna-soma tabular">${R.moeda(soma)}</span>` : ''}</header>
        ${itens.length ? `<ul class="coluna-lista">${itens.map(cartao).join('')}</ul>` : '<p class="coluna-vazia">Nenhuma perícia</p>'}</section>`;
    }).join('');
    corpo = `<div class="quadro">${colunas}</div>`;
  } else {
    corpo = `<table class="tabela tabela-pericias"><thead><tr><th scope="col">Perícia</th><th scope="col">Tipo</th><th scope="col">Comarca</th><th scope="col">Etapa</th>${verValor ? '<th scope="col" class="num">Valor</th>' : ''}<th scope="col"><span class="so-leitor">Ação</span></th></tr></thead>
      <tbody>${lista.map((p) => `<tr><th scope="row"><button type="button" class="btn-link" data-acao="abrir-pericia" data-arg="${p.id}">Perícia ${p.id}</button></th><td data-rotulo="Tipo">${esc(p.tipo)}</td><td data-rotulo="Comarca">${esc(p.comarca)}, ${esc(p.tribunal)}</td><td data-rotulo="Etapa">${esc(etapaNome.get(p.etapa))}</td>${verValor ? `<td data-rotulo="Valor" class="num tabular">${p.valor ? R.moeda(p.valor) : 'A propor'}</td>` : ''}<td>${ehPerito() ? `<button type="button" class="btn btn-texto btn-peq" data-acao="mudar-etapa" data-arg="${p.id}">Mudar etapa</button>` : ''}</td></tr>`).join('')}</tbody></table>`;
  }
  return `<div class="pericias"><div class="tela-titulo"><h1>Perícias</h1></div>
    <section aria-label="Busca e filtro">${tituloSecao(4, 'filtro', 2)}${filtros}</section>
    <section aria-label="Quadro">${tituloSecao(4, 'quadro', 2).replace('Quadro por etapa', f.modo === 'quadro' ? 'Quadro por etapa' : 'Lista')}${corpo}</section></div>`;
}
CAMPOS['lista.busca'] = (el) => { S.app.lista.busca = el.value; renderTudo(); };
ACOES['lista-filtro'] = (v, el) => { S.app.lista[el.dataset.nome] = v; renderTudo(); };
ACOES['lista-modo'] = (m) => { S.app.lista.modo = m; renderTudo(); };
ACOES['lista-limpar'] = () => { Object.assign(S.app.lista, { busca: '', etapa: '', tribunal: '' }); renderTudo(); };
ACOES['mudar-etapa'] = (id) => {
  const p = pericia(id);
  abrirJanela({
    titulo: `Mudar etapa da Perícia ${id}`, largura: 'estreita',
    html: `<form data-enviar="etapa-salvar" data-arg="${id}" novalidate><div class="campo"><label for="nova-etapa">Etapa</label><select id="nova-etapa" autofocus>${D.etapas.map((e) => `<option value="${e.id}" ${e.id === p.etapa ? 'selected' : ''}>${esc(e.nome)}</option>`).join('')}</select></div>
      <p class="suave">A plataforma muda a etapa sozinha pela leitura do tribunal. Mude à mão só quando a leitura não mostrar a mudança.</p>
      <div class="janela-acoes"><button type="submit" class="btn btn-primario">Mudar etapa</button></div></form>`
  });
};
ACOES['etapa-salvar'] = (a, form) => {
  const id = form.dataset.arg;
  const p = pericia(id);
  const antes = p.etapa;
  p.etapa = $('#nova-etapa').value;
  fecharJanela();
  renderTudo();
  if (antes !== p.etapa) avisar(`Perícia ${id} em ${etapaNome.get(p.etapa)}.`, () => { p.etapa = antes; renderTudo(); });
};

// =====================================================================
// Tela 5: Perícia
// =====================================================================
function telaPericia(ctx) {
  const A = S.app.pericia;
  const p = pericia(A.id) || pericia('037');
  const det = D.pericia_detalhe[p.id];
  const abas = [['resumo', 'Resumo'], ['linha', 'Linha do tempo'], ['quesitos', 'Quesitos e evidências'], ['documentos', 'Documentos']].concat(ehPerito() ? [['dinheiro', 'Dinheiro']] : []);
  if (!abas.some(([k]) => k === A.aba)) A.aba = 'resumo';
  const tabs = `<div class="abas" role="tablist" aria-label="Partes da perícia">${abas.map(([k, n]) => `<button type="button" role="tab" class="aba" id="${ctx.id('aba-' + k)}" aria-selected="${A.aba === k}" aria-controls="${ctx.id('painel')}" data-acao="pericia-aba" data-arg="${k}">${esc(n)}</button>`).join('')}</div>`;
  const proxima = det ? det.proxima : `${p.nota}.`;
  let conteudo;
  if (A.aba === 'resumo') {
    const linhas = det ? det.resumo : [['Tribunal e vara', `${p.tribunal}, ${p.vara}, ${p.comarca}`, 'capa do processo'], ['Processo', p.processo, 'capa do processo'], ['Partes', `${p.autor} e ${p.reu}`, 'capa do processo'], ['Etapa', etapaNome.get(p.etapa), 'quadro']];
    conteudo = `${tituloSecao(5, 'resumo', 2)}<dl class="resumo">${linhas.map(([k, v, f]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}<span class="fonte">Fonte: ${esc(f)}</span></dd></div>`).join('')}</dl>`;
  } else if (A.aba === 'linha') {
    const itens = det ? det.linha : D.etapas.map((e, i) => { const k = D.etapas.findIndex((x) => x.id === p.etapa); return { nome: e.nome, data: '', detalhe: i === k ? 'Etapa atual' : '', feito: i < k, atual: i === k }; });
    const notas = A.anotacoes.filter((a) => a.pericia === p.id).map((a) => ({ data: '06/12/2026', nome: 'Anotação', detalhe: a.texto, feito: true }));
    conteudo = `${tituloSecao(5, 'linha', 2)}<ol class="linha-tempo">${itens.concat(notas).map((x) => `<li class="${x.feito ? 'feito' : ''} ${x.atual ? 'atual' : ''}"><span class="marco" aria-hidden="true"></span><div><p class="forte">${esc(x.nome)}${x.atual ? ' <span class="chip chip-neutro">Etapa atual</span>' : ''}</p><p class="suave">${esc([x.data, x.atual ? '' : x.detalhe].filter(Boolean).join(', '))}</p></div></li>`).join('')}</ol>`;
  } else if (A.aba === 'quesitos') {
    conteudo = `${tituloSecao(5, 'quesitos', 2)}` + (det ? `<p class="suave">${det.quesitos.length} quesitos. A vistoria ainda não aconteceu: nenhum quesito tem evidência.</p><ul class="lista-linhas">${det.quesitos.map((q) => `<li class="linha-lista"><div class="linha-texto"><p class="forte">${esc(q.quem)}, quesito ${q.n}</p><p>${esc(q.texto)}</p></div><div class="linha-lado"><span class="chip chip-neutro">${q.evidencias} evidências</span></div></li>`).join('')}</ul>`
      : '<div class="estado estado-peq" role="status"><p>Os quesitos aparecem depois da leitura da nomeação e das petições das partes.</p></div>');
  } else if (A.aba === 'documentos') {
    const docs = det ? det.documentos : D.documentos_aprovar.filter((d) => d.pericia === p.id).map((d) => ({ doc: d.doc, nome: d.nome, situacao: 'Rascunho' }));
    conteudo = `${tituloSecao(5, 'documentos', 2)}` + (docs.length ? `<ul class="lista-linhas">${docs.map((d) => `<li class="linha-lista"><div class="linha-texto"><p class="forte">${esc(d.nome)}</p><p class="suave">${esc(d.situacao)}</p></div><div class="linha-lado"><button type="button" class="btn btn-secundario btn-peq" data-acao="abrir-doc" data-arg="${d.doc}">Abrir</button></div></li>`).join('')}</ul>`
      : '<div class="estado estado-peq" role="status"><p>Nenhum documento nesta perícia ainda.</p></div>');
  } else {
    const linhas = det ? det.dinheiro : [['Valor', p.valor]];
    conteudo = `${tituloSecao(5, 'dinheiro', 2)}<dl class="resumo dinheiro">${linhas.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd class="tabular">${v == null ? '<span class="suave">Aguardando</span>' : R.moeda(v)}</dd></div>`).join('')}</dl>`;
  }
  return `<div class="pericia">
    <button type="button" class="btn btn-texto voltar" data-acao="ir-tela" data-arg="4">${icone('voltar')} Perícias</button>
    <div class="tela-titulo"><h1>Perícia ${p.id}, ${esc(p.tipo)}</h1><p class="suave">${esc(p.processo)}, ${esc(p.comarca)}, ${esc(p.tribunal)}</p><span class="chip chip-neutro">${esc(etapaNome.get(p.etapa))}</span></div>
    <section class="proxima"><p class="rotulo-pequeno">Próxima ação</p><p class="proxima-texto">${esc(proxima)}</p>
      <div class="linha-acoes">${p.id === '037' ? '<button type="button" class="btn btn-primario" data-acao="abrir-doc" data-arg="proposta">Gerar documento</button>' : `<button type="button" class="btn btn-primario" data-acao="gerar-doc" data-arg="${p.id}">Gerar documento</button>`}
      <button type="button" class="btn btn-secundario" data-acao="ir-tela" data-arg="7">Marcar vistoria</button>
      <button type="button" class="btn btn-secundario" data-acao="registrar" data-arg="${p.id}">Registrar</button></div></section>
    ${tabs}<div class="aba-painel" role="tabpanel" id="${ctx.id('painel')}" aria-labelledby="${ctx.id('aba-' + A.aba)}">${conteudo}</div></div>`;
}
ACOES['pericia-aba'] = (k) => { S.app.pericia.aba = k; renderTudo(); };
ACOES['gerar-doc'] = (id) => {
  const d = D.documentos_aprovar.find((x) => x.pericia === id);
  if (d) { ACOES['abrir-doc'](d.doc); return; }
  abrirJanela({ titulo: 'Gerar documento', largura: 'estreita', html: `<p>A Perícia ${esc(id)} está em ${esc(etapaNome.get(pericia(id).etapa))}. O documento desta etapa entra na parte 2 da homologação.</p><div class="janela-acoes"><button type="button" class="btn btn-primario" data-acao="fechar">Fechar</button></div>` });
};
ACOES.registrar = (id) => abrirJanela({
  titulo: `Registrar na Perícia ${id}`, largura: 'estreita',
  html: `<form data-enviar="registrar-salvar" data-arg="${id}" novalidate><div class="campo"><label for="nota-texto">Anotação</label><textarea id="nota-texto" rows="4" autofocus></textarea><p class="campo-dica">Só o que não está no processo. Exemplo: a parte ligou para remarcar.</p></div>
    <div class="janela-acoes"><button type="submit" class="btn btn-primario">Registrar</button></div></form>`
});
ACOES['registrar-salvar'] = (a, form) => {
  const texto = $('#nota-texto').value.trim();
  if (!texto) { $('#nota-texto').setAttribute('aria-invalid', 'true'); $('#nota-texto').focus(); return; }
  S.app.pericia.anotacoes.push({ pericia: form.dataset.arg, texto });
  S.app.pericia.aba = 'linha';
  fecharJanela(); renderTudo(); avisar('Anotação registrada na linha do tempo.');
};

// =====================================================================
// Tela 6: Documento
// =====================================================================
function trechoHTML(texto, docId, i) {
  const st = S.app.documento;
  return esc(texto).replace(/\{\{([vcf])\|([^}]+)\}\}/g, (m, tipo, valor) => {
    if (tipo === 'f') {
      const chave = `${docId}:${i}`;
      const v = st.preenchidos[chave];
      if (v) return `<mark class="marca-variavel">${esc(v)}</mark>`;
      return `<button type="button" class="falta" data-acao="preencher-falta" data-arg="${chave}">[FALTA: ${valor}]</button>`;
    }
    return `<mark class="marca-${tipo === 'v' ? 'variavel' : 'calculado'}">${valor}</mark>`;
  }).replace(/\n/g, '<br>');
}
function tabelaCalculo() {
  const c = D.calculo_037;
  return `<table class="tabela tabela-calculo"><thead><tr><th scope="col">Atividade</th><th scope="col" class="num">Horas</th><th scope="col" class="num">Valor</th></tr></thead><tbody>
    ${c.atividades.map(([n, h]) => `<tr><td>${esc(n)}</td><td class="num tabular">${h}</td><td class="num tabular"><mark class="marca-calculado">${R.moeda(h * c.hora_tecnica)}</mark></td></tr>`).join('')}
    <tr><td>Deslocamento: ${c.km} km × ${c.fator_km} × ${R.moeda(c.gasolina)}</td><td class="num"></td><td class="num tabular"><mark class="marca-calculado">${R.moeda(c.deslocamento)}</mark></td></tr>
    <tr><td>Desgaste de equipamentos (${c.desgaste_pct})</td><td class="num"></td><td class="num tabular"><mark class="marca-calculado">${R.moeda(c.desgaste)}</mark></td></tr></tbody>
    <tfoot><tr><th scope="row">Total</th><td class="num tabular">${c.horas_total}</td><td class="num tabular"><mark class="marca-calculado">${R.moeda(c.total)}</mark></td></tr></tfoot></table>`;
}
function pendenciasDoc(docId) {
  const doc = D.documentos[docId];
  const st = S.app.documento;
  return doc.trechos.map((t, i) => ({ t, i })).filter(({ t, i }) => /\{\{f\|/.test(st.editados[`${docId}:${i}`] || t.texto || '') && !st.preenchidos[`${docId}:${i}`]);
}
function telaDocumento(ctx) {
  const st = S.app.documento;
  const docId = st.doc;
  const doc = D.documentos[docId];
  const p = pericia(doc.pericia);
  const perito = ehPerito();
  const pend = pendenciasDoc(docId);
  const aprov = st.aprovados[docId] || {};
  const nAprov = doc.trechos.filter((t, i) => aprov[i]).length;
  const todos = nAprov === doc.trechos.length;
  const req = M.ecossistema.requisitos_arquivo.find((r) => r.tribunal === doc.tribunal);
  const legenda = `<ul class="legenda-classes" aria-label="Classes de trecho">${D.classes_trecho.map((c) => `<li><span class="amostra classe-${c.id}" aria-hidden="true"></span>${esc(c.nome)}</li>`).join('')}</ul>`;
  const trechos = doc.trechos.map((t, i) => {
    const chave = `${docId}:${i}`;
    const classe = D.classes_trecho.find((c) => c.id === t.classe);
    const editando = st.editando === chave;
    const texto = st.editados[chave] || t.texto;
    const temFalta = pend.some((x) => x.i === i);
    let corpoT;
    if (t.tabela) corpoT = tabelaCalculo();
    else if (editando) corpoT = `<div class="campo"><label for="${ctx.id('ed-' + i)}">Texto do trecho</label><textarea id="${ctx.id('ed-' + i)}" rows="5" data-campo="doc.edicao">${esc(texto.replace(/\{\{[vcf]\|([^}]+)\}\}/g, '$1'))}</textarea></div><div class="linha-acoes"><button type="button" class="btn btn-primario btn-peq" data-acao="doc-salvar-edicao" data-arg="${i}">Salvar trecho</button><button type="button" class="btn btn-texto btn-peq" data-acao="doc-cancelar-edicao">Cancelar</button></div>`;
    else corpoT = `<p class="trecho-texto">${trechoHTML(texto, docId, i)}</p>`;
    return `<li class="trecho classe-${t.classe} ${aprov[i] ? 'aprovado' : ''}">
      <div class="trecho-topo"><span class="rotulo-pequeno">${esc(t.rotulo)}</span><span class="chip chip-classe classe-${t.classe}">${esc(classe.nome)}</span>${aprov[i] ? chipEstado('concluido', 'Aprovado') : ''}</div>
      ${corpoT}
      ${t.fonte ? `<p class="fonte">Fonte: ${esc(t.fonte)}</p>` : ''}
      ${editando ? '' : `<div class="trecho-acoes">${perito && !aprov[i] ? `<button type="button" class="btn btn-secundario btn-peq" data-acao="doc-aprovar-trecho" data-arg="${i}" ${temFalta ? 'disabled aria-describedby="' + ctx.id('falta-' + i) + '"' : ''}>Aprovar trecho</button>` : ''}
        ${!t.tabela && !aprov[i] ? `<button type="button" class="btn btn-texto btn-peq" data-acao="doc-editar" data-arg="${i}">Editar</button>` : ''}
        ${temFalta ? `<span class="suave" id="${ctx.id('falta-' + i)}">Complete a pendência para aprovar.</span>` : ''}</div>`}
    </li>`;
  }).join('');
  const confs = [
    ['Partes, processo e vara iguais à capa do processo', true],
    ['Valores do texto iguais aos do cálculo', true],
    [pend.length ? `Pendências [FALTA]: ${pend.length}` : 'Nenhuma pendência [FALTA]', !pend.length],
    [`Trechos aprovados: ${nAprov} de ${doc.trechos.length}`, todos],
    ['Nenhum resto de outro caso', true]
  ];
  const conferencias = `<ul class="conferencias">${confs.map(([t, ok]) => `<li class="${ok ? 'ok' : 'pendente'}">${icone(ok ? 'ok' : 'falha', ok ? 'Conferido' : 'Pendente')}<span>${esc(t)}</span></li>`).join('')}</ul>`;
  const bloqueio = pend.length ? `Complete ${pend.length === 1 ? '1 pendência' : pend.length + ' pendências'} para aprovar tudo.` : '';
  const acoes = perito
    ? `<div class="doc-acoes"><button type="button" class="btn btn-secundario" data-acao="doc-aprovar-tudo" ${pend.length || todos ? 'disabled' : ''} ${bloqueio ? `aria-describedby="${ctx.id('bloq')}"` : ''}>Aprovar tudo</button>
       <button type="button" class="btn btn-primario" data-acao="doc-baixar" ${todos ? '' : 'disabled'} aria-describedby="${ctx.id('baixar-dica')}">Baixar</button>
       <span class="suave" id="${ctx.id('baixar-dica')}">${todos ? `Formato aceito pelo ${esc(doc.tribunal)}: ${esc(req.formatos.join(', '))}.` : (bloqueio ? '' : (doc.trechos.length - nAprov === 1 ? 'Falta aprovar 1 trecho para baixar.' : `Falta aprovar ${doc.trechos.length - nAprov} trechos para baixar.`))}</span>
       ${bloqueio ? `<span class="alerta-inline" id="${ctx.id('bloq')}">${esc(bloqueio)}</span>` : ''}</div>`
    : '<div class="doc-acoes"><p class="alerta alerta-info">Só a perita aprova e baixa o documento. Você pode editar o rascunho.</p></div>';
  return `<div class="documento">
    <button type="button" class="btn btn-texto voltar" data-acao="abrir-pericia" data-arg="${p.id}">${icone('voltar')} Perícia ${p.id}</button>
    <div class="tela-titulo"><h1>${esc(doc.nome)}</h1><p class="suave">Perícia ${p.id}, ${esc(p.processo)}. ${esc(doc.modelo)}.</p></div>
    <div class="doc-escolha">${campo(ctx, { nome: 'doc-sel', rotulo: 'Documento', valor: docId, opcoes: Object.entries(D.documentos).map(([k, d]) => [k, `Perícia ${d.pericia}, ${d.modelo}`]), attrs: 'data-mudar="doc-escolher"' })}</div>
    <section aria-label="Trechos">${tituloSecao(6, 'trechos', 2)}${legenda}<ol class="trechos">${trechos}</ol></section>
    <section aria-label="Conferências">${tituloSecao(6, 'conferencias', 2)}${conferencias}</section>
    <section aria-label="Formato do tribunal">${tituloSecao(6, 'formato', 2)}<p>${esc(doc.tribunal)}, ${esc(req.sistema)}: ${esc(req.formatos.join(', '))}, ${esc(req.tamanho)}, ${esc(req.pagina)}. <span class="chip chip-aviso">${esc(req.conferido)}</span></p></section>
    ${acoes}</div>`;
}
ACOES['doc-escolher'] = (v) => { S.app.documento.doc = v; S.app.documento.editando = null; renderTudo(); };
ACOES['doc-aprovar-trecho'] = (i) => {
  const st = S.app.documento;
  (st.aprovados[st.doc] = st.aprovados[st.doc] || {})[i] = true;
  renderTudo();
  avisar('Trecho aprovado.', () => { delete st.aprovados[st.doc][i]; renderTudo(); });
};
ACOES['doc-aprovar-tudo'] = () => {
  const st = S.app.documento;
  const doc = D.documentos[st.doc];
  const antes = { ...(st.aprovados[st.doc] || {}) };
  st.aprovados[st.doc] = Object.fromEntries(doc.trechos.map((t, i) => [i, true]));
  st.aprovadoTudo = st.aprovadoTudo || {};
  st.aprovadoTudo[st.doc] = true;
  renderTudo();
  avisar('Todos os trechos aprovados.', () => { st.aprovados[st.doc] = antes; st.aprovadoTudo[st.doc] = false; renderTudo(); });
};
ACOES['preencher-falta'] = (chave) => abrirJanela({
  titulo: 'Hora da vistoria', largura: 'estreita',
  html: `<form data-enviar="falta-salvar" data-arg="${chave}" novalidate><div class="campo"><label for="falta-hora">Hora da vistoria</label><select id="falta-hora" autofocus>${['8', '9', '10', '13', '14', '15', '16'].map((h) => `<option value="${h}">${h}h</option>`).join('')}</select><p class="campo-dica">O horário sai no documento como "às 9 horas".</p></div>
    <div class="janela-acoes"><button type="submit" class="btn btn-primario">Preencher</button></div></form>`
});
ACOES['falta-salvar'] = (a, form) => {
  S.app.documento.preenchidos[form.dataset.arg] = $('#falta-hora').value;
  fecharJanela(); renderTudo(); avisar('Pendência preenchida.');
};
ACOES['doc-editar'] = (i) => {
  const st = S.app.documento;
  const t = D.documentos[st.doc].trechos[Number(i)];
  if (t.classe !== 'fixo') { st.editando = `${st.doc}:${i}`; renderTudo(); return; }
  abrirJanela({
    titulo: 'Editar trecho fixo', largura: 'estreita',
    html: `<p>"${esc(t.rotulo)}" é um trecho fixo do modelo. A edição vale só para este documento e fica registrada na trilha.</p>
      <div class="janela-acoes"><button type="button" class="btn btn-secundario" data-acao="fechar">Cancelar</button><button type="button" class="btn btn-primario" data-acao="doc-editar-fixo" data-arg="${i}">Editar trecho fixo</button></div>`
  });
};
ACOES['doc-editar-fixo'] = (i) => { const st = S.app.documento; st.editando = `${st.doc}:${i}`; fecharJanela(); renderTudo(); };
CAMPOS['doc.edicao'] = (el) => { S.app.documento.rascunho = el.value; };
ACOES['doc-salvar-edicao'] = (i) => {
  const st = S.app.documento;
  if (st.rascunho != null) st.editados[`${st.doc}:${i}`] = st.rascunho;
  st.editando = null; st.rascunho = null;
  renderTudo(); avisar('Trecho salvo. A mudança fica registrada na trilha.');
};
ACOES['doc-cancelar-edicao'] = () => { S.app.documento.editando = null; S.app.documento.rascunho = null; renderTudo(); };
ACOES['doc-baixar'] = () => {
  const st = S.app.documento;
  const doc = D.documentos[st.doc];
  const req = M.ecossistema.requisitos_arquivo.find((r) => r.tribunal === doc.tribunal);
  abrirJanela({
    titulo: 'Baixar documento', largura: 'estreita',
    html: `<p>O ${esc(doc.tribunal)} aceita: ${esc(req.formatos.join(', '))}. A plataforma oferece só esse formato.</p>
      <div class="janela-acoes">${req.formatos.map((f) => `<button type="button" class="btn btn-primario" data-acao="doc-gerar" data-arg="${f}">Baixar ${esc(f)}</button>`).join('')}</div>`
  });
};
ACOES['doc-gerar'] = (f) => {
  const st = S.app.documento;
  const doc = D.documentos[st.doc];
  const req = M.ecossistema.requisitos_arquivo.find((r) => r.tribunal === doc.tribunal);
  abrirJanela({
    titulo: 'Arquivo conferido', largura: 'estreita',
    html: `<ul class="conferencias">${[`Formato ${f}`, `Tamanho abaixo de ${req.tamanho}`, 'Páginas numeradas', 'Texto pesquisável'].map((t) => `<li class="ok">${icone('ok', 'Conferido')}<span>${esc(t)}</span></li>`).join('')}</ul>
      <p class="suave">Demonstração: o arquivo não é baixado.</p><div class="janela-acoes"><button type="button" class="btn btn-primario" data-acao="fechar">Fechar</button></div>`
  });
};

// =====================================================================
// Tela 11: Tribunais
// =====================================================================
function telaTribunais(ctx) {
  const lista = S.app.conexoes.map((c) => {
    const t = S.app.teste.cartao === c.tribunal ? S.app.teste : null;
    return `<li class="conexao ${c.situacao === 'sem_leitura' ? 'borda-sem_leitura' : ''}">
      <div class="conexao-topo"><div><h3>${esc(c.tribunal)}</h3><p class="suave">${esc(D.referencia.tribunais.find((x) => x.sigla === c.tribunal).nome)}, ${esc(c.sistema)}</p></div>${situacaoConexao(c)}</div>
      <p>${c.processos ? `${c.processos} ${c.processos === 1 ? 'processo acompanhado' : 'processos acompanhados'}.` : ''} ${esc(c.motivo || '')}</p>
      ${t && t.fase === 'entrando' ? `<p class="andamento" role="status"><span class="girando" aria-hidden="true"></span> Testando o acesso ao ${esc(c.tribunal)}.</p>` : ''}
      ${t && t.fase === 'ok' ? `<p class="alerta alerta-ok" role="status">Acesso aceito. ${esc(c.tribunal)} lido e conferido às 10h46.</p>` : ''}
      <div class="linha-acoes">
        ${c.situacao === 'sem_leitura' ? `<button type="button" class="btn btn-primario btn-peq" data-acao="digitar-codigo" data-arg="${c.tribunal}">Digitar código</button>` : ''}
        <button type="button" class="btn btn-secundario btn-peq" data-acao="testar-acesso" data-arg="${c.tribunal}">Testar acesso</button>
        <button type="button" class="btn btn-secundario btn-peq" data-acao="trocar-senha" data-arg="${c.tribunal}">Trocar senha</button>
        <button type="button" class="btn btn-texto btn-peq" data-acao="historico-senha" data-arg="${c.tribunal}">Uso da senha</button>
      </div></li>`;
  }).join('');
  return `<div class="tribunais"><div class="tela-titulo tela-titulo-acao"><h1>Tribunais</h1><button type="button" class="btn btn-primario" data-acao="conectar-novo">Conectar tribunal</button></div>
    <section aria-label="Conexões">${tituloSecao(11, 'conexoes', 2)}<ul class="conexoes">${lista}</ul></section>
    <section aria-label="Uso da senha">${tituloSecao(11, 'historico', 2)}<p class="suave">Toque em "Uso da senha" no tribunal para ver cada uso, com a data e o resultado.</p></section></div>`;
}
ACOES['conectar-novo'] = () => {
  if (!['credenciais', 'codigo', 'recusado', 'lendo'].includes(S.app.conectar.fase)) S.app.conectar = novoConectar();
  abrirJanela({ titulo: 'Conectar tribunal', largura: 'media', view: () => conectarView(criarCtx('jan'), 'janela') });
};
ACOES['testar-acesso'] = (sigla) => {
  const c = S.app.conexoes.find((x) => x.tribunal === sigla);
  if (c.situacao === 'sem_leitura') { ACOES['digitar-codigo'](sigla); return; }
  S.app.teste = { cartao: sigla, fase: 'entrando' };
  renderTudo();
  pararSimulacao();
  simTimer = setTimeout(() => {
    S.app.teste.fase = 'ok';
    if (c.situacao === 'conferida') c.ultima = '06/12/2026 às 10h46';
    (S.app.historico[sigla] = S.app.historico[sigla] || []).unshift(['06/12/2026 10h46', 'Testar acesso', 'Acesso aceito']);
    renderTudo();
  }, 1400);
};
ACOES['trocar-senha'] = (sigla) => abrirJanela({
  titulo: `Trocar a senha do ${sigla}`, largura: 'estreita',
  html: `<form data-enviar="senha-salvar" data-arg="${sigla}" novalidate>
    <p>Troque a senha primeiro no ${esc(sigla)}. Depois digite a senha nova aqui.</p>
    <div class="campo"><label for="nova-senha">Senha nova</label><input id="nova-senha" type="password" autocomplete="new-password" autofocus></div>
    <div class="campo"><label for="nova-senha2">Repita a senha nova</label><input id="nova-senha2" type="password" autocomplete="new-password"></div>
    <p class="campo-erro" id="senha-erro" hidden></p>
    <p class="suave">A senha vai para o cofre. Ninguém vê a senha, nem a HoldUp.</p>
    <div class="janela-acoes"><button type="submit" class="btn btn-primario">Salvar senha</button></div></form>`
});
ACOES['senha-salvar'] = (a, form) => {
  const s1 = $('#nova-senha').value, s2 = $('#nova-senha2').value;
  const erro = !s1 ? 'Digite a senha nova.' : s1 !== s2 ? 'As 2 senhas não são iguais. Digite de novo.' : '';
  if (erro) { const e = $('#senha-erro'); e.textContent = erro; e.hidden = false; $('#nova-senha').setAttribute('aria-invalid', 'true'); $('#nova-senha').focus(); return; }
  const sigla = form.dataset.arg;
  (S.app.historico[sigla] = S.app.historico[sigla] || []).unshift(['06/12/2026 10h47', 'Senha trocada', 'Senha nova no cofre']);
  fecharJanela(); renderTudo(); avisar(`Senha do ${sigla} trocada. A próxima leitura usa a senha nova.`);
};
ACOES['historico-senha'] = (sigla) => abrirJanela({
  titulo: `Uso da senha do ${sigla}`, largura: 'media',
  view: () => `<table class="tabela"><thead><tr><th scope="col">Data</th><th scope="col">Uso</th><th scope="col">Resultado</th></tr></thead><tbody>${(S.app.historico[sigla] || []).map(([d, u, r]) => `<tr><td data-rotulo="Data" class="tabular">${esc(d)}</td><td data-rotulo="Uso">${esc(u)}</td><td data-rotulo="Resultado">${esc(r)}</td></tr>`).join('')}</tbody></table><p class="suave">A senha nunca aparece. O código de segurança nunca é guardado.</p>`
});

const RENDER = { 1: telaEntrar, 2: telaPrimeirosPassos, 3: telaHoje, 4: telaPericias, 5: telaPericia, 6: telaDocumento, 11: telaTribunais };
