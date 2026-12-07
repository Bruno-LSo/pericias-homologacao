// src/app/comentarios.js
// Homologação (Aprovo, Pedir ajuste, Comentar) e o envio dos comentários para a equipe do projeto.
// Sem conexão, o comentário fica guardado neste aparelho e é reenviado com espera crescente.
'use strict';

const CC = P.comentarios;
const CHAVE_COM = 'pericias-homologacao-comentarios-v1';
const C = (() => {
  let salvo = {};
  try { salvo = JSON.parse(localStorage.getItem(CHAVE_COM)) || {}; } catch (e) { salvo = {}; }
  const lista = salvo.lista || [];
  // item antigo, sem o campo revisor, fica com o revisor guardado neste navegador
  let migrou = false;
  lista.forEach((c) => { if (c.revisor == null) { c.revisor = salvo.revisor || ''; migrou = true; } });
  return { lista, revisor: salvo.revisor || '', migrou, ultimoEnvio: 0, espera: CC.reenvio_ms, timer: null, enviando: false, rascunho: null };
})();
function guardarComentarios() {
  try { localStorage.setItem(CHAVE_COM, JSON.stringify({ lista: C.lista, revisor: C.revisor })); } catch (e) { log('não foi possível guardar os comentários', e); }
}
if (C.migrou) guardarComentarios();
// Nome de exibição: código conhecido mostra o nome; código desconhecido ou nome digitado mostra o próprio texto.
const nomeRevisor = (r) => (CC.revisores && CC.revisores[r]) || r;
// Só os registros do revisor atual: 2 pessoas no mesmo navegador não veem os registros uma da outra como seus.
const meusItens = () => C.lista.filter((c) => c.revisor === C.revisor);
const quemHtml = (arg) => (C.revisor ? `Registrando como <b>${esc(nomeRevisor(C.revisor))}</b>. <button type="button" class="btn-link" data-acao="nao-sou-eu"${arg ? ` data-arg="${arg}"` : ' aria-haspopup="dialog"'}>Não sou eu</button>` : '');
// Revisor pelo endereço (?r=codigo), guardado neste navegador. Sem código, a janela pede o nome 1 vez.
(function lerRevisor() {
  const r = new URLSearchParams(location.search).get('r');
  if (r) { const limpo = r.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, 60); if (limpo) { C.revisor = limpo; guardarComentarios(); } }
})();

// ---------- alvo do comentário: a tela ou o passo à vista
function alvoAtual() {
  if (S.rota.tipo === 'passo') {
    const p = passoPorId.get(S.rota.id);
    if (!p.tela) return { tipo: 'passo', id: p.id, nome: `Passo ${p.nome}` };
  }
  const n = telaDaRota();
  return { tipo: 'tela', id: String(n), nome: `Tela ${n}, ${telaPorNumero.get(n).nome}` };
}
const NOME_TIPO = { comentario: 'Comentário', aprovo: 'Aprovo', ajuste: 'Pedir ajuste' };
const NOME_PLAT = { todas: 'As 3 versões', web: 'Web', ios: 'iOS', android: 'Android' };
const decisaoDe = (alvo) => {
  const l = meusItens().filter((c) => c.alvo_tipo === alvo.tipo && c.alvo_id === alvo.id && c.tipo !== 'comentario');
  return l.length ? l[l.length - 1] : null;
};

// ---------- homologação recolhida: 1 botão "Homologar" na borda da mesa, com o estado da tela.
// No modo largo abre uma faixa na própria mesa (a mesa reduz e a moldura se ajusta); no celular abre em janela.
// A escolha aberta ou recolhida fica guardada; o padrão é recolhida.
function homologarHtml(naPagina) {
  const alvo = alvoAtual();
  const dec = decisaoDe(alvo);
  const m = marcaAlvo(alvo);
  const meus = meusItens().filter((c) => c.alvo_tipo === alvo.tipo && c.alvo_id === alvo.id);
  const ultimos = meus.slice(-3).reverse();
  return `<div class="hom-cab"><p class="hom-alvo"><span class="area-rotulo">Homologar</span> ${esc(alvo.nome)}</p>
      ${C.revisor ? `<p class="hom-situacao hom-quem">${quemHtml('')}</p>` : ''}
      <p class="hom-situacao">Situação: <b>${esc(m ? m.texto : 'sem resposta')}</b></p></div>
    <div class="hom-acoes">
      <button type="button" class="btn-pagina decisao-aprovo" data-acao="comentar" data-arg="aprovo" aria-pressed="${!!dec && dec.tipo === 'aprovo'}" aria-haspopup="dialog">${icone('ok')}<span>Aprovo</span></button>
      <button type="button" class="btn-pagina decisao-ajuste" data-acao="comentar" data-arg="ajuste" aria-pressed="${!!dec && dec.tipo === 'ajuste'}" aria-haspopup="dialog">${icone('alerta')}<span>Pedir ajuste</span></button>
      <button type="button" class="btn-pagina" data-acao="comentar" data-arg="comentario" aria-haspopup="dialog">${icone('comentar')}<span>Comentar</span></button>
    </div>
    <div class="hom-lista">${meus.length ? `<p class="suave tabular">${plural(meus.length, 'registro seu', 'registros seus')} ${alvo.tipo === 'tela' ? 'nesta tela' : 'neste passo'}${meus.length > 3 ? ', os 3 últimos' : ''}:</p>
      <ul class="lista-simples">${ultimos.map((c) => `<li class="hom-item"><span class="forte">${esc(NOME_TIPO[c.tipo])}, ${esc(NOME_PLAT[c.plataforma])}.</span> ${esc(c.texto)} ${situacaoCom(c)}</li>`).join('')}</ul>
      ${meus.length > 3 ? `<button type="button" class="btn-link" data-acao="meus-comentarios" aria-haspopup="dialog">Ver todos (${meus.length})</button>` : ''}` : `<p class="suave">Nenhum registro seu ${alvo.tipo === 'tela' ? 'nesta tela' : 'neste passo'}.</p>`}</div>
    ${naPagina ? `<div class="hom-pe"><button type="button" class="btn-pagina" data-acao="homologar" aria-controls="homologar" aria-expanded="true">${icone('acima')}<span>Recolher</span></button></div>` : ''}`;
}
function renderHomologar() {
  const el = $('#homologar');
  el.innerHTML = L.modo === 'largo' && S.homologarAberto ? homologarHtml(true) : '';
}
ACOES.homologar = () => {
  if (L.modo === 'largo') {
    const mesa = $('#mesa');
    if (!reduzMovimento()) { mesa.classList.add('hom-animando'); clearTimeout(S._homT); S._homT = setTimeout(() => mesa.classList.remove('hom-animando'), 320); }
    S.homologarAberto = !S.homologarAberto; guardar(); renderTudo(); return;
  }
  abrirJanela({ titulo: `Homologar: ${alvoAtual().nome}`, largura: 'media', view: () => homologarHtml(false) });
};

// ---------- janela "Comentar", também usada por Aprovo e Pedir ajuste
ACOES.comentar = (tipo) => {
  const alvo = alvoAtual();
  const plats = plataformasVisiveis();
  C.rascunho = { tipo, alvo, plataforma: plats.length === 1 ? plats[0].id : 'todas', texto: '', nome: '', erro: '', situacao: '', trocar: false };
  abrirJanela({ titulo: NOME_TIPO[tipo], largura: 'media', view: comentarView, aoFechar: () => { C.rascunho = null; } });
};
function comentarView() {
  const r = C.rascunho;
  if (!r) return '';
  if (r.situacao === 'recebido') return `<p class="alerta alerta-ok" role="status">Comentário recebido. Número ${esc(r.numero)}.</p><div class="janela-acoes"><button type="button" class="btn btn-primario" data-acao="fechar">Fechar</button></div>`;
  if (r.situacao === 'fila') return `<p class="alerta alerta-aviso" role="status">Guardado neste aparelho; será enviado quando houver conexão.</p><div class="janela-acoes"><button type="button" class="btn btn-primario" data-acao="fechar">Fechar</button></div>`;
  const obrig = r.tipo !== 'aprovo';
  const pedeNome = !C.revisor || r.trocar;
  return `<form data-enviar="comentar-enviar" novalidate>
    <p class="suave">${esc(r.alvo.nome)}</p>
    ${pedeNome ? '' : `<p class="suave com-quem">${quemHtml('janela')}</p>`}
    <div class="campo"><label for="com-sobre">Sobre o quê</label><select id="com-sobre" data-mudar="comentar-sobre">${Object.entries(NOME_PLAT).map(([v, t]) => `<option value="${v}" ${r.plataforma === v ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
    ${pedeNome ? campoNome(r.nome, 'com.nome') : ''}
    <div class="campo"><label for="com-texto">${r.tipo === 'ajuste' ? 'O que ajustar' : r.tipo === 'aprovo' ? 'Observação (opcional)' : 'Comentário'}</label><textarea id="com-texto" rows="5" maxlength="${CC.limite_caracteres}" data-campo="com.texto" aria-describedby="com-conta" ${obrig ? 'required' : ''} autofocus>${esc(r.texto)}</textarea>
      <p class="campo-dica tabular" id="com-conta">${num(r.texto.length)} de ${num(CC.limite_caracteres)} caracteres</p></div>
    ${r.erro ? `<p class="alerta alerta-erro" role="alert">${esc(r.erro)}</p>` : ''}
    <div class="janela-acoes"><button type="submit" class="btn btn-primario" ${r.situacao === 'enviando' ? 'disabled' : ''}>${r.situacao === 'enviando' ? 'Enviando' : 'Enviar'}</button></div></form>`;
}
function campoNome(valor, campo) {
  return `<div class="campo"><label for="com-nome">Seu nome</label><input id="com-nome" autocomplete="name" value="${esc(valor)}" data-campo="${campo}" aria-describedby="com-nome-dica"><p class="campo-dica" id="com-nome-dica">Pedido só 1 vez. Fica guardado neste navegador.</p></div>`;
}
const limparNome = (v) => v.trim().replace(/\s+/g, ' ').slice(0, 60);
// "Não sou eu": na janela de comentário, troca a linha pelo campo "Seu nome"; no painel Homologar, pede o nome na janela única.
ACOES['nao-sou-eu'] = (arg) => {
  if (arg === 'janela' && C.rascunho) { C.rascunho.trocar = true; C.rascunho.erro = ''; atualizarJanela(); const n = $('#com-nome'); n && n.focus(); return; }
  C.trocaNome = { nome: '', erro: '' };
  abrirJanela({ titulo: 'Quem está registrando', largura: 'media', view: trocaNomeView, aoFechar: () => { C.trocaNome = null; } });
};
function trocaNomeView() {
  const t = C.trocaNome;
  if (!t) return '';
  return `<form data-enviar="revisor-salvar" novalidate>
    <p class="suave">Os próximos registros saem com o nome digitado.</p>
    ${campoNome(t.nome, 'troca.nome')}
    ${t.erro ? `<p class="alerta alerta-erro" role="alert">${esc(t.erro)}</p>` : ''}
    <div class="janela-acoes"><button type="submit" class="btn btn-primario">Salvar</button></div></form>`;
}
CAMPOS['troca.nome'] = (el) => { if (C.trocaNome) C.trocaNome.nome = el.value; };
ACOES['revisor-salvar'] = () => {
  const t = C.trocaNome;
  if (!t) return;
  const nome = limparNome(t.nome);
  if (nome.length < 2) { t.erro = 'Digite o seu nome.'; atualizarJanela(); $('#com-nome') && $('#com-nome').focus(); return; }
  C.revisor = nome; guardarComentarios();
  fecharJanela();
  renderTudo();
  avisar(`Registrando como ${nomeRevisor(nome)}.`);
};
ACOES['comentar-sobre'] = (v) => { C.rascunho.plataforma = v; };
CAMPOS['com.texto'] = (el) => { C.rascunho.texto = el.value.slice(0, CC.limite_caracteres); const c = $('#com-conta'); if (c) c.textContent = `${num(C.rascunho.texto.length)} de ${num(CC.limite_caracteres)} caracteres`; };
CAMPOS['com.nome'] = (el) => { C.rascunho.nome = el.value; };
ACOES['comentar-enviar'] = async () => {
  const r = C.rascunho;
  if (!r || r.situacao === 'enviando') return;
  const texto = r.texto.trim();
  if (!C.revisor || r.trocar) {
    const nome = limparNome(r.nome);
    if (nome.length < 2) { r.erro = 'Digite o seu nome.'; atualizarJanela(); $('#com-nome') && $('#com-nome').focus(); return; }
    C.revisor = nome; r.trocar = false; guardarComentarios();
  }
  if (r.tipo !== 'aprovo' && !texto) { r.erro = r.tipo === 'ajuste' ? 'Diga o que ajustar.' : 'Digite o comentário.'; atualizarJanela(); $('#com-texto').focus(); return; }
  const item = { id: 'c' + Date.now().toString(36), revisor: C.revisor, alvo_tipo: r.alvo.tipo, alvo_id: r.alvo.id, alvo_nome: r.alvo.nome, plataforma: r.plataforma, tipo: r.tipo, texto: texto || (r.tipo === 'aprovo' ? 'Aprovo.' : ''), versao: P.versao, quando: new Date().toISOString(), situacao: 'enviando', numero: null };
  C.lista.push(item); guardarComentarios();
  r.situacao = 'enviando'; r.erro = ''; atualizarJanela();
  const res = await enviarComentario(item);
  if (res === 'recebido') { r.situacao = 'recebido'; r.numero = item.numero; }
  else if (res === 'fila') r.situacao = 'fila';
  else { C.lista.splice(C.lista.indexOf(item), 1); guardarComentarios(); r.situacao = ''; r.erro = 'Não foi possível enviar. O texto continua aqui: tente de novo em instantes.'; }
  renderTudo();
};

// ---------- envio: 1 por segundo; código 54000 (muitos pedidos) reenvia em 2 s; sem conexão vai para a fila
const dormir = (ms) => new Promise((ok) => setTimeout(ok, ms));
async function enviarComentario(item, tentativa = 0) {
  // reserva a vez antes de esperar: 2 envios juntos saem com 1 s entre eles
  const agora = Date.now();
  const vez = Math.max(agora, C.ultimoEnvio + CC.intervalo_envio_ms);
  C.ultimoEnvio = vez;
  if (vez > agora) await dormir(vez - agora);
  let resp;
  try {
    resp = await fetch(CC.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: CC.chave_publica },
      body: JSON.stringify({ p_projeto: CC.projeto, p_revisor: item.revisor || C.revisor,p_alvo_tipo: item.alvo_tipo === 'tela' || item.alvo_tipo === 'passo' ? item.alvo_tipo : 'geral', p_alvo_id: item.alvo_id, p_plataforma: item.plataforma, p_tipo: item.tipo, p_texto: item.texto, p_versao: item.versao })
    });
  } catch (err) {
    log('comentário sem conexão: guardado no aparelho', String(err && err.message));
    item.situacao = 'fila'; guardarComentarios(); agendarReenvio();
    return 'fila';
  }
  let corpo = null;
  try { corpo = await resp.json(); } catch (e) { corpo = null; }
  if (resp.ok) {
    item.numero = corpo == null ? '-' : String(typeof corpo === 'object' ? (corpo.id || corpo.numero || JSON.stringify(corpo)) : corpo);
    item.situacao = 'recebido'; guardarComentarios();
    return 'recebido';
  }
  if (corpo && String(corpo.code) === '54000' && tentativa < 3) { await dormir(CC.espera_frequencia_ms); return enviarComentario(item, tentativa + 1); }
  if (resp.status >= 500 || resp.status === 0) { item.situacao = 'fila'; guardarComentarios(); agendarReenvio(); return 'fila'; }
  console.error('[homologacao] comentário recusado', resp.status, corpo);
  return 'erro';
}
// Reenvio da fila: ao abrir a página e a cada 60 s, com espera crescente até 15 minutos.
function agendarReenvio() {
  clearTimeout(C.timer);
  C.timer = setTimeout(reenviarFila, C.espera);
}
async function reenviarFila() {
  if (C.enviando) return;
  const fila = C.lista.filter((c) => c.situacao === 'fila');
  if (!fila.length) { C.espera = CC.reenvio_ms; return; }
  C.enviando = true;
  let ok = 0;
  for (const item of fila) {
    const r = await enviarComentario(item);
    if (r === 'recebido') ok += 1;
    else if (r === 'fila') break;
    else { item.situacao = 'erro'; guardarComentarios(); }
  }
  C.enviando = false;
  const restam = C.lista.filter((c) => c.situacao === 'fila').length;
  if (ok) { avisar(`${plural(ok, 'comentário enviado', 'comentários enviados')} da fila.`); renderTudo(); }
  if (restam) { C.espera = Math.min(CC.reenvio_max_ms, ok ? CC.reenvio_ms : C.espera * 2); agendarReenvio(); } else C.espera = CC.reenvio_ms;
}
window.addEventListener('online', () => { C.espera = CC.reenvio_ms; reenviarFila(); });

// ---------- Meus comentários: contagem, lista por tela, plataforma e situação; copiar tudo
ACOES['meus-comentarios'] = () => abrirJanela({ titulo: 'Meus comentários', largura: 'larga', view: meusView });
const situacaoCom = (c) => (c.situacao === 'recebido' ? chipEstado('concluido', `Recebido, nº ${c.numero}`) : c.situacao === 'fila' ? chipEstado('vence_breve', 'Guardado no aparelho') : c.situacao === 'erro' ? chipEstado('vencido', 'Não enviado') : chipEstado('no_prazo', 'Enviando'));
function meusView() {
  const meus = meusItens();
  if (!meus.length) return `${semItens('Nenhum comentário ainda. Use "Comentar", "Aprovo" ou "Pedir ajuste" em cada tela e em cada passo.')}`;
  const grupos = new Map();
  meus.forEach((c) => { if (!grupos.has(c.alvo_nome)) grupos.set(c.alvo_nome, []); grupos.get(c.alvo_nome).push(c); });
  const fila = meus.filter((c) => c.situacao === 'fila').length;
  return `<p class="tabular"><b>${plural(meus.length, 'comentário', 'comentários')}</b>${C.revisor ? `, como ${esc(nomeRevisor(C.revisor))}` : ''}.${fila ? ` ${plural(fila, 'guardado', 'guardados')} neste aparelho.` : ''}</p>
    ${[...grupos.entries()].map(([nome, l]) => `<section class="grupo-com"><h3>${esc(nome)}</h3><ul class="lista-linhas">${l.map((c) => linhaLista({ titulo: `${esc(NOME_TIPO[c.tipo])}, ${esc(NOME_PLAT[c.plataforma])}`, sub: esc(c.texto), lado: situacaoCom(c) })).join('')}</ul></section>`).join('')}
    <div class="janela-acoes">${fila ? '<button type="button" class="btn btn-secundario" data-acao="reenviar-agora">Enviar a fila agora</button>' : ''}<button type="button" class="btn btn-primario" data-acao="copiar-comentarios">Copiar meus comentários</button></div>`;
}
ACOES['reenviar-agora'] = () => { C.espera = CC.reenvio_ms; reenviarFila(); };
function textoComentarios() {
  const linhas = meusItens().map((c) => `${c.alvo_nome} (${NOME_PLAT[c.plataforma]}): ${NOME_TIPO[c.tipo]}. ${c.texto}${c.numero ? ` [nº ${c.numero}]` : ''}`);
  return [`Homologação da ${P.nome}, versão ${P.versao} de ${P.data}.`, `Revisor: ${C.revisor ? nomeRevisor(C.revisor) : 'sem nome'}.`, ''].concat(linhas).join('\n');
}
ACOES['copiar-comentarios'] = async () => {
  const texto = textoComentarios();
  let ok = false;
  try { await navigator.clipboard.writeText(texto); ok = true; } catch (e) {
    const t = document.createElement('textarea');
    t.value = texto; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.opacity = '0';
    document.body.appendChild(t); t.select();
    try { ok = document.execCommand('copy'); } catch (e2) { ok = false; }
    t.remove();
  }
  if (ok) avisar('Comentários copiados. Cole na mensagem.');
  else abrirJanela({ titulo: 'Meus comentários em texto', largura: 'media', sobre: true, html: `<p>Selecione o texto e copie.</p><textarea class="texto-copiar" rows="10" readonly autofocus>${esc(texto)}</textarea>` });
};
