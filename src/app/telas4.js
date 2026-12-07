// src/app/telas4.js
// Telas 10 (Modelos), 12 (Avisos) e 13 (Minha conta).
'use strict';

// =====================================================================
// Tela 10: Modelos. Biblioteca por tipo e estilo do cabeçalho.
// =====================================================================
const nomeTipoModelo = (id) => (D.modelos_tipos.find((t) => t.id === id) || { nome: id }).nome;
const textoModelo = (m) => m.texto.replace(/\{\{tratamento\}\}/g, (S.app.modelos.estilo.tratamento || '').replace(/^./, (c) => c.toUpperCase()));
function telaModelos(ctx) {
  const Mo = S.app.modelos;
  let conteudo;
  if (Mo.aba === 'biblioteca') {
    const cfg = { chave: 'modelos', busca: 'Nome do modelo', lista: [{ id: 'tipo', rotulo: 'Tipo', opcoes: D.modelos_tipos.map((t) => [t.id, t.nome]) }, { id: 'alterado', rotulo: 'Origem', opcoes: [['sim', 'Alterado por você'], ['nao', 'Igual ao padrão']] }] };
    const vis = aplicarFiltros('modelos', Mo.lista, { tipo: (m) => m.tipo, alterado: (m) => (m.alterado ? 'sim' : 'nao') }, (m) => m.nome);
    conteudo = `${tituloSecao(10, 'biblioteca')}${filtros(ctx, { ...cfg, total: Mo.lista.length, vistos: vis.length })}
      ${vis.length ? `<ul class="lista-linhas">${vis.map((m) => linhaLista({ titulo: esc(m.nome), sub: `${esc(nomeTipoModelo(m.tipo))}. Versão ${m.versao}, de ${R.data(m.atualizado)}. ${m.aprovados ? `Usado em ${plural(m.aprovados, 'documento aprovado', 'documentos aprovados')}.` : 'Ainda sem documento aprovado.'}`,
        lado: `${m.alterado ? chip('Alterado por você') : chip('Igual ao padrão')}<button type="button" class="btn btn-secundario btn-peq" data-acao="modelo-abrir" data-arg="${m.id}">Abrir</button>` })).join('')}</ul>` : semItens('Nenhum modelo com esse filtro.')}`;
  } else {
    const e = Mo.estilo;
    conteudo = `${tituloSecao(10, 'estilo')}<form class="grade-form" data-enviar="estilo-salvar" novalidate>
      ${campo(ctx, { nome: 'linha1', rotulo: 'Linha 1 do cabeçalho', valor: e.linha1, attrs: 'data-campo="estilo.linha1"' })}
      ${campo(ctx, { nome: 'linha2', rotulo: 'Linha 2 do cabeçalho', valor: e.linha2, attrs: 'data-campo="estilo.linha2"' })}
      ${campo(ctx, { nome: 'linha3', rotulo: 'Linha 3 do cabeçalho', valor: e.linha3, attrs: 'data-campo="estilo.linha3"' })}
      ${campo(ctx, { nome: 'tratamento', rotulo: 'Como o texto chama você', valor: e.tratamento, opcoes: D.tratamentos.map((t) => [t, t]), attrs: 'data-mudar="estilo-tratamento"' })}
      ${campo(ctx, { nome: 'fecho', rotulo: 'Fecho', valor: e.fecho, attrs: 'data-campo="estilo.fecho"', classe: 'largo' })}
      </form>
      <div class="previa-doc" aria-label="Prévia do cabeçalho"><p class="forte">${esc(e.linha1)}</p><p>${esc(e.linha2)}</p><p class="suave">${esc(e.linha3)}</p><p class="previa-texto">${esc(textoModelo(Mo.lista[0]))}</p><p>${esc(e.fecho)}</p></div>`;
  }
  return {
    cabeca: `<div class="tela-titulo"><h1>Modelos</h1></div>${abas(ctx, 'Partes dos modelos', [['biblioteca', 'Biblioteca'], ['estilo', 'Estilo']], Mo.aba, 'modelos-aba')}`,
    miolo: conteudo,
    pe: Mo.aba === 'estilo' ? '<div class="barra-acoes"><div class="linha-acoes"><button type="button" class="btn btn-primario btn-peq" data-acao="estilo-salvar">Salvar estilo</button></div></div>' : ''
  };
}
ACOES['modelos-aba'] = (k) => { S.app.modelos.aba = k; renderTudo(); };
CAMPOS['estilo.*'] = (el) => { S.app.modelos.estilo[el.dataset.campo.slice(7)] = el.value; };
ACOES['estilo-tratamento'] = (v) => { S.app.modelos.estilo.tratamento = v; renderTudo(); };
ACOES['estilo-salvar'] = () => { renderTudo(); avisar('Estilo salvo. Vale para os próximos documentos.'); };
ACOES['modelo-abrir'] = (id) => { S._modeloEd = null; abrirJanela({ titulo: S.app.modelos.lista.find((m) => m.id === id).nome, largura: 'media', view: () => modeloView(id) }); };
function modeloView(id) {
  const m = S.app.modelos.lista.find((x) => x.id === id);
  const pad = D.modelos_padrao.find((x) => x.id === id);
  const ed = S._modeloEd;
  const corpo = ed != null
    ? `<div class="campo"><label for="modelo-texto">Texto do modelo</label><textarea id="modelo-texto" rows="6" data-campo="modelo.texto">${esc(ed)}</textarea><p class="campo-dica">Use {{tratamento}} onde o texto chama você. A versão nova vale para os próximos documentos.</p></div>
       <div class="janela-acoes"><button type="button" class="btn btn-texto" data-acao="modelo-cancelar">Cancelar</button><button type="button" class="btn btn-primario" data-acao="modelo-salvar" data-arg="${id}">Salvar versão ${m.versao + 1}</button></div>`
    : `<p class="previa-texto">${esc(textoModelo(m))}</p>
       <dl class="resumo"><div><dt>Versão</dt><dd>${m.versao}, de ${R.data(m.atualizado)}</dd></div><div><dt>Padrão da plataforma</dt><dd>${pad ? `Versão ${pad.versao}, de ${R.data(pad.vigencia)}. Fonte: ${esc(pad.fonte)}` : 'Sem padrão'}</dd></div></dl>
       <div class="janela-acoes">${m.alterado ? `<button type="button" class="btn btn-texto" data-acao="modelo-padrao" data-arg="${id}">Voltar ao padrão</button>` : ''}<button type="button" class="btn btn-secundario" data-acao="modelo-duplicar" data-arg="${id}">Duplicar</button><button type="button" class="btn btn-secundario" data-acao="modelo-editar" data-arg="${id}">Alterar</button><button type="button" class="btn btn-primario" data-acao="modelo-usar" data-arg="${id}">Usar numa perícia</button></div>`;
  return corpo;
}
// Duplicar cria um modelo novo, versão 1, a partir deste; o original e os documentos aprovados não mudam.
ACOES['modelo-duplicar'] = (id) => {
  const L2 = S.app.modelos.lista;
  const m = L2.find((x) => x.id === id);
  const n = L2.filter((x) => x.copia_de === id).length + 1;
  const copia = { ...clone(m), id: `${id}-copia-${n}`, nome: `${m.nome}, cópia ${n}`, versao: 1, alterado: true, aprovados: 0, atualizado: HOJE, copia_de: id };
  L2.splice(L2.indexOf(m) + 1, 0, copia);
  fecharTudo();
  renderTudo();
  avisar(`Cópia criada: ${copia.nome}.`, () => { L2.splice(L2.indexOf(copia), 1); renderTudo(); });
};
ACOES['modelo-editar'] = (id) => { S._modeloEd = S.app.modelos.lista.find((m) => m.id === id).texto; atualizarJanela(); };
ACOES['modelo-cancelar'] = () => { S._modeloEd = null; atualizarJanela(); };
CAMPOS['modelo.texto'] = (el) => { S._modeloEd = el.value; };
ACOES['modelo-salvar'] = (id) => {
  const m = S.app.modelos.lista.find((x) => x.id === id);
  const antes = clone(m);
  Object.assign(m, { texto: S._modeloEd, versao: m.versao + 1, alterado: true, atualizado: HOJE });
  S._modeloEd = null;
  renderTudo();
  avisar(`Versão ${m.versao} salva.`, () => { Object.assign(m, antes); renderTudo(); });
};
ACOES['modelo-padrao'] = (id) => {
  const m = S.app.modelos.lista.find((x) => x.id === id);
  const antes = clone(m);
  const pad = D.modelos_padrao.find((x) => x.id === id);
  Object.assign(m, { versao: m.versao + 1, alterado: false, atualizado: HOJE, padrao_versao: pad ? pad.versao : m.padrao_versao });
  renderTudo();
  avisar('Modelo de volta ao padrão.', () => { Object.assign(m, antes); renderTudo(); });
};
ACOES['modelo-usar'] = (id) => {
  const m = S.app.modelos.lista.find((x) => x.id === id);
  abrirJanela({ titulo: `Usar: ${m.nome}`, largura: 'estreita', sobre: true, html: `<p>Escolha a perícia.</p><ul class="lista-simples">${S.app.pericias.map((p) => `<li><button type="button" class="linha-botao" data-acao="modelo-usar-ok" data-arg="${id}|${p.id}">Perícia ${p.id}, ${esc(p.tipo)}</button></li>`).join('')}</ul>` });
};
ACOES['modelo-usar-ok'] = (arg) => {
  const [id, pid] = arg.split('|');
  const m = S.app.modelos.lista.find((x) => x.id === id);
  const doc = Object.entries(D.documentos).find(([, d]) => d.pericia === pid && d.modelo === m.nome);
  fecharTudo();
  if (doc) { ACOES['abrir-doc'](doc[0]); return; }
  avisar(`Rascunho de "${m.nome}" criado na Perícia ${pid}. Na demonstração, abrem só os documentos das Perícias 037 e 038.`);
};

// =====================================================================
// Tela 12: Avisos. Cada aviso leva ao item; preferências por tipo e canal.
// =====================================================================
const tiposDoPerfil = () => D.avisos_tipos.filter((t) => t.perfis.includes(S.perfil));
const avisosDoPerfil = () => S.app.avisos.lista.filter((a) => tiposDoPerfil().some((t) => t.id === a.tipo));
const CANAIS = [['celular', 'Celular'], ['navegador', 'Navegador'], ['email', 'E-mail']];
function telaAvisos(ctx) {
  const Av = S.app.avisos;
  const todos = avisosDoPerfil();
  const naoLidos = todos.filter((a) => !a.lido).length;
  let conteudo;
  if (Av.aba === 'caixa') {
    const cfg = { chave: 'avisos', busca: null, lista: [{ id: 'tipo', rotulo: 'Tipo', opcoes: tiposDoPerfil().map((t) => [t.id, t.nome]) }, { id: 'lido', rotulo: 'Leitura', opcoes: [['nao', 'Não lidos'], ['sim', 'Lidos']] }] };
    const vis = aplicarFiltros('avisos', todos, { tipo: (a) => a.tipo, lido: (a) => (a.lido ? 'sim' : 'nao') }).sort((a, b) => b.quando.localeCompare(a.quando));
    conteudo = `${tituloSecao(12, 'caixa', naoLidos ? `<button type="button" class="btn btn-texto btn-peq" data-acao="avisos-todos-lidos">Marcar todos como lidos</button>` : '')}${filtros(ctx, { ...cfg, total: todos.length, vistos: vis.length })}
      ${vis.length ? `<ul class="lista-linhas">${vis.map((a) => linhaLista({ classe: a.lido ? '' : 'nao-lido', titulo: `${a.lido ? '' : '<span class="ponto-novo" aria-label="Não lido"></span>'}${esc(a.titulo)}`, sub: `${esc((D.avisos_tipos.find((t) => t.id === a.tipo) || {}).nome)}. ${dataHora(a.quando)}.`, lado: `<button type="button" class="btn btn-secundario btn-peq" data-acao="aviso-abrir" data-arg="${a.id}">Abrir</button>` })).join('')}</ul>` : semItens('Nenhum aviso com esse filtro.')}`;
  } else {
    const pref = Av.pref;
    conteudo = `${tituloSecao(12, 'preferencias')}<table class="tabela tabela-pref"><thead><tr><th scope="col">Aviso</th>${CANAIS.map(([, n]) => `<th scope="col" class="centro">${n}</th>`).join('')}</tr></thead><tbody>
      ${tiposDoPerfil().map((t) => `<tr><th scope="row">${esc(t.nome)}</th>${CANAIS.map(([c, n]) => `<td class="centro"><input type="checkbox" aria-label="${esc(t.nome)} por ${n}" ${(pref[t.id] || []).includes(c) ? 'checked' : ''} data-mudar="aviso-pref" data-arg="${t.id}|${c}"></td>`).join('')}</tr>`).join('')}</tbody></table>
      ${campo(ctx, { nome: 'horario', rotulo: 'Horário dos avisos', valor: pref.horario, opcoes: [['7-21', 'Das 7h às 21h'], ['8-18', 'Das 8h às 18h'], ['0-24', 'A qualquer hora']], dica: 'Pedido de código do tribunal chega a qualquer hora: sem ele a leitura para.', attrs: 'data-mudar="aviso-horario"' })}`;
  }
  return {
    cabeca: `<div class="tela-titulo"><h1>Avisos</h1>${naoLidos ? `<p class="suave">${plural(naoLidos, 'aviso não lido', 'avisos não lidos')}</p>` : ''}</div>${abas(ctx, 'Partes dos avisos', [['caixa', 'Caixa de avisos'], ['preferencias', 'Preferências']], Av.aba, 'avisos-aba')}`,
    miolo: conteudo
  };
}
ACOES['avisos-aba'] = (k) => { S.app.avisos.aba = k; renderTudo(); };
ACOES['avisos-todos-lidos'] = () => {
  const lista = avisosDoPerfil().filter((a) => !a.lido);
  lista.forEach((a) => { a.lido = true; });
  renderTudo();
  avisar(`${plural(lista.length, 'aviso marcado', 'avisos marcados')} como lido.`, () => { lista.forEach((a) => { a.lido = false; }); renderTudo(); });
};
ACOES['aviso-abrir'] = (id) => {
  const a = S.app.avisos.lista.find((x) => x.id === id);
  a.lido = true;
  const d = a.destino;
  if (d.doc) { ACOES['abrir-doc'](d.doc); return; }
  if (d.pericia) { ACOES['abrir-pericia'](d.pericia); return; }
  if (d.dia) { S.app.agenda.mes = d.dia.slice(0, 7); irTela(7); return; }
  if (d.parcela && podeVer(9)) { S.app.dinheiro.aba = 'parcelas'; irTela(9); setTimeout(() => ACOES['parcela-abrir'](d.parcela), 0); return; }
  if (podeVer(d.tela)) irTela(d.tela); else renderTudo();
};
ACOES['aviso-pref'] = (v, el) => {
  const [tipo, canal] = el.dataset.arg.split('|');
  const pref = S.app.avisos.pref;
  const lista = new Set(pref[tipo] || []);
  if (v) lista.add(canal); else lista.delete(canal);
  if (!lista.size) { el.checked = true; avisar('Cada aviso precisa de pelo menos 1 canal.'); return; }
  pref[tipo] = [...lista];
};
ACOES['aviso-horario'] = (v) => { S.app.avisos.pref.horario = v; avisar('Horário salvo.'); };

// =====================================================================
// Tela 13: Minha conta. Dados, regime com data de início, equipe, assinatura, segurança e privacidade.
// =====================================================================
function abasConta() {
  const l = [['dados', 'Dados']];
  if (ehPerito()) l.push(['receber', 'Dados para receber']);
  if (S.perfil !== 'assistente') l.push(['regime', 'Empresa e regime']);
  if (ehPerito()) l.push(['equipe', 'Equipe'], ['assinatura', 'Assinatura']);
  l.push(['seguranca', 'Segurança'], ['privacidade', 'Privacidade'], ['sobre', 'Sobre']);
  return l;
}
function telaConta(ctx) {
  const Co = S.app.conta;
  const lista = abasConta();
  if (!lista.some(([k]) => k === Co.aba)) Co.aba = 'dados';
  const f = { dados: contaDados, receber: contaReceber, sobre: contaSobre, regime: contaRegime, equipe: contaEquipe, assinatura: contaAssinatura, seguranca: contaSeguranca, privacidade: contaPrivacidade }[Co.aba];
  return { cabeca: `<div class="tela-titulo"><h1>Minha conta</h1></div>${abas(ctx, 'Partes da conta', lista, Co.aba, 'conta-aba')}`, miolo: f(ctx) };
}
ACOES['conta-aba'] = (k) => { S.app.conta.aba = k; renderTudo(); };
function contaDados() {
  const pessoa = S.perfil === 'perito' ? D.equipe[0] : S.perfil === 'assistente' ? D.equipe[1] : D.equipe[2];
  const linhas = [['Nome', pessoa.nome], ['E-mail', pessoa.email], ['Papel', pessoa.papel], ['Na conta desde', R.data(pessoa.desde)]];
  if (ehPerito()) linhas.push(['Registro', D.perita.registro], ['Empresa', D.perita.empresa]);
  return `${tituloSecao(13, 'dados')}<dl class="resumo">${linhas.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
    ${ehPerito() ? '<div class="linha-acoes"><button type="button" class="btn btn-secundario btn-peq" data-acao="ir-tela" data-arg="2">Editar os dados profissionais</button></div>' : ''}`;
}
// ---------- Dados para receber: banco em lista com busca, agência, conta, tipo e chave Pix validada pelo tipo.
// Depois de salvo, aparece mascarado; "Mostrar" abre o número. Só o número é campo aberto.
const TIPOS_CONTA = [['corrente', 'Conta corrente'], ['poupanca', 'Conta poupança']];
const TIPOS_PIX = [['cpf', 'CPF'], ['cnpj', 'CNPJ'], ['email', 'E-mail'], ['telefone', 'Telefone celular'], ['aleatoria', 'Chave aleatória']];
const EXEMPLO_PIX = { cpf: '000.000.000-00', cnpj: '00.000.000/0000-00', email: 'nome@dominio.com.br', telefone: '(48) 99999-0000', aleatoria: 'Copie a chave do aplicativo do banco' };
const rotuloBanco = (c) => { const b = D.bancos.find((x) => x.codigo === c); return b ? `${b.codigo} ${b.nome}` : ''; };
const nomeDe = (lista, v) => (lista.find(([k]) => k === v) || ['', ''])[1];
function estadoReceber() {
  const Co = S.app.conta;
  return (Co.receber = Co.receber || { salvo: clone(D.conta_receber), ed: null, erros: {}, mostrar: false });
}
function contaReceber(ctx) {
  const Rc = estadoReceber();
  if (!Rc.ed) {
    const s = Rc.salvo;
    const ver = (x) => (Rc.mostrar ? x : R.mascarar(x));
    const linhas = [['Banco', rotuloBanco(s.banco)], ['Agência', ver(s.agencia)], ['Conta', `${ver(s.conta)}, ${nomeDe(TIPOS_CONTA, s.tipo).toLowerCase()}`],
      ['Chave Pix', `${nomeDe(TIPOS_PIX, s.pix_tipo)}: ${ver(s.pix)}`]];
    return `${tituloSecao(13, 'receber')}<dl class="resumo">${linhas.map(([k, x]) => `<div><dt>${esc(k)}</dt><dd class="tabular">${esc(x)}</dd></div>`).join('')}</dl>
      <div class="linha-acoes"><button type="button" class="btn btn-secundario btn-peq" data-acao="receber-mostrar" aria-pressed="${Rc.mostrar}">${Rc.mostrar ? 'Ocultar' : 'Mostrar'}</button>
      <button type="button" class="btn btn-secundario btn-peq" data-acao="receber-alterar">Alterar</button></div>`;
  }
  const d = Rc.ed, e = Rc.erros;
  const lista = `<datalist id="${ctx.id('bancos')}">${D.bancos.map((b) => `<option value="${esc(b.codigo + ' ' + b.nome)}"></option>`).join('')}</datalist>`;
  return `${tituloSecao(13, 'receber')}<form class="grade-form" data-enviar="receber-salvar" novalidate>
    ${campo(ctx, { nome: 'banco', rotulo: 'Banco', valor: d.banco_texto, erro: e.banco, dica: `Digite o código ou o nome para buscar entre ${num(D.bancos.length)} bancos.`, attrs: `data-campo="rc.banco_texto" list="${ctx.id('bancos')}" autocomplete="off"`, classe: 'largo' })}${lista}
    ${campo(ctx, { nome: 'agencia', rotulo: 'Agência', valor: d.agencia, erro: e.agencia, dica: '4 dígitos, sem o dígito.', attrs: 'data-campo="rc.agencia" inputmode="numeric" maxlength="4" autocomplete="off"' })}
    ${campo(ctx, { nome: 'conta', rotulo: 'Conta com dígito', valor: d.conta, erro: e.conta, dica: 'Exemplo: 56789-0.', attrs: 'data-campo="rc.conta" autocomplete="off"' })}
    ${campo(ctx, { nome: 'tipo', rotulo: 'Tipo de conta', valor: d.tipo, opcoes: TIPOS_CONTA, attrs: 'data-mudar="rc-campo" data-nome="tipo"' })}
    ${campo(ctx, { nome: 'pix_tipo', rotulo: 'Tipo da chave Pix', valor: d.pix_tipo, vazio: 'Escolha', opcoes: TIPOS_PIX, erro: e.pix_tipo, attrs: 'data-mudar="rc-campo" data-nome="pix_tipo"' })}
    ${campo(ctx, { nome: 'pix', rotulo: 'Chave Pix', valor: d.pix, erro: e.pix, dica: d.pix_tipo ? `Exemplo: ${EXEMPLO_PIX[d.pix_tipo]}.` : 'Escolha o tipo da chave primeiro.', attrs: `data-campo="rc.pix" autocomplete="off" ${d.pix_tipo ? '' : 'disabled'}`, classe: 'largo' })}
    <div class="linha-acoes largo"><button type="button" class="btn btn-texto btn-peq" data-acao="receber-cancelar">Cancelar</button><button type="submit" class="btn btn-primario btn-peq">Salvar</button></div>
  </form>`;
}
ACOES['receber-mostrar'] = () => { const Rc = estadoReceber(); Rc.mostrar = !Rc.mostrar; renderTudo(); };
ACOES['receber-alterar'] = () => { const Rc = estadoReceber(); Rc.ed = { ...clone(Rc.salvo), banco_texto: rotuloBanco(Rc.salvo.banco) }; Rc.erros = {}; renderTudo(); };
ACOES['receber-cancelar'] = () => { const Rc = estadoReceber(); Rc.ed = null; Rc.erros = {}; renderTudo(); };
CAMPOS['rc.*'] = (el) => { estadoReceber().ed[el.dataset.campo.slice(3)] = el.value; };
ACOES['rc-campo'] = (v, el) => { const Rc = estadoReceber(); Rc.ed[el.dataset.nome] = v; if (el.dataset.nome === 'pix_tipo') { Rc.ed.pix = ''; delete Rc.erros.pix; } renderTudo(); };
ACOES['receber-salvar'] = () => {
  const Rc = estadoReceber();
  const d = Rc.ed;
  const erros = {};
  const txt = String(d.banco_texto || '').trim().toLowerCase();
  const banco = D.bancos.find((b) => `${b.codigo} ${b.nome}`.toLowerCase() === txt || b.codigo === txt || b.nome.toLowerCase() === txt);
  if (!banco) erros.banco = 'Escolha o banco na lista.';
  const ag = R.validarAgencia(d.agencia); if (!ag.ok) erros.agencia = ag.msg;
  const ct = R.validarConta(d.conta); if (!ct.ok) erros.conta = ct.msg;
  const px = R.validarPix(d.pix_tipo, d.pix); if (!d.pix_tipo) erros.pix_tipo = 'Escolha o tipo da chave Pix na lista.'; else if (!px.ok) erros.pix = px.msg;
  Rc.erros = erros;
  if (Object.keys(erros).length) { renderTudo(); return; }
  Rc.salvo = { banco: banco.codigo, agencia: ag.valor, conta: ct.valor, tipo: d.tipo, pix_tipo: d.pix_tipo, pix: px.valor };
  Rc.ed = null; Rc.mostrar = false;
  renderTudo();
  avisar('Dados para receber salvos.');
};
// Sobre: versão do aplicativo e a única menção a quem desenvolveu, discreta.
function contaSobre() {
  return `${tituloSecao(13, 'sobre')}<dl class="resumo"><div><dt>Aplicativo</dt><dd>${esc(P.nome)}</dd></div><div><dt>Versão</dt><dd class="tabular">${esc(P.versao)}, de ${esc(P.data)}</dd></div></dl>
    <p class="rodape-autoria">${esc(P.assinatura)}</p>`;
}
function contaRegime() {
  const lista = [...S.app.dinheiro.regime].reverse();
  return `${tituloSecao(13, 'regime', ehPerito() ? '<button type="button" class="btn btn-primario btn-peq" data-acao="regime-trocar">Trocar regime</button>' : '')}
    <p class="suave">O imposto de cada parcela usa o regime em vigor na data do recebimento.</p>
    <ol class="linha-tempo">${lista.map((r, i) => {
      const d = r.dados || {};
      const det = [`Município: ${(D.municipios_iss.find((m) => m.id === d.municipio) || { nome: '-' }).nome}`];
      if (r.regime === 'simples') det.push(`receita de 12 meses ${R.moeda(d.rbt12)}`, `folha de 12 meses ${R.moeda(d.folha12)}`, d.caixa === 'caixa' ? 'regime de caixa' : 'competência');
      if (r.regime === 'pessoa_fisica') det.push(`INSS por outra fonte ${R.moeda(d.inss_outra_fonte || 0)}`);
      return `<li class="${i === 0 ? 'atual' : 'feito'}"><span class="marco" aria-hidden="true"></span><div><p class="forte">${esc(regimeNome.get(r.regime))}</p><p class="suave">De ${R.data(r.inicio)} ${r.fim ? `a ${R.data(r.fim)}` : 'em diante'}. ${esc(det.join(', '))}.</p></div></li>`;
    }).join('')}</ol>`;
}
ACOES['regime-trocar'] = () => {
  const atual = regimeNaData(HOJE);
  S._mc = { regime: atual ? atual.regime : '', desde: somarDias(HOJE, 26), dados: { municipio_iss: (atual && atual.dados.municipio) || 'criciuma', inss_outra_fonte: '0,00', rbt12: '', folha12: '', caixa: '' }, erros: {} };
  abrirJanela({ titulo: 'Trocar regime', largura: 'media', view: regimeTrocarView });
};
function regimeTrocarView() {
  const f = S._mc;
  const ctx = criarCtx('mc');
  const afetadas = S.app.dinheiro.parcelas.filter((p) => dataFato(p) >= f.desde);
  const recebidas = afetadas.filter((p) => ['recebido', 'conciliado'].includes(p.situacao));
  return `<form data-enviar="regime-salvar" novalidate class="grade-form">
    ${campo(ctx, { nome: 'regime', rotulo: 'Regime novo', valor: f.regime, vazio: 'Escolha', opcoes: D.regimes.map((r) => [r.id, r.nome]), erro: f.erros.regime, attrs: 'data-mudar="mc-campo" data-nome="regime"' })}
    ${campo(ctx, { nome: 'desde', rotulo: 'Vale a partir de', tipo: 'date', valor: f.desde, erro: f.erros.desde, dica: 'O imposto das parcelas a partir desta data usa o regime novo.', attrs: 'data-mudar="mc-campo" data-nome="desde"' })}
    ${perguntasRegime(ctx, f.regime, f.dados, f.erros, 'mc-', 'mc-regime')}
    <p class="largo alerta alerta-info" aria-live="polite">${plural(afetadas.length, 'parcela', 'parcelas')} a partir de ${f.desde ? R.data(f.desde) : '-'} ${afetadas.length === 1 ? 'passa' : 'passam'} a usar o regime novo${recebidas.length ? `; ${plural(recebidas.length, 'já recebida é recalculada', 'já recebidas são recalculadas')}, com a diferença à vista` : ''}.</p>
    <div class="janela-acoes largo"><button type="submit" class="btn btn-primario">Trocar regime</button></div></form>`;
}
ACOES['mc-campo'] = (v, el) => { S._mc[el.dataset.nome] = v; delete S._mc.erros[el.dataset.nome]; atualizarJanela(); };
ACOES['mc-regime'] = (v, el) => { S._mc.dados[el.dataset.nome] = v; delete S._mc.erros[el.dataset.nome]; atualizarJanela(); };
CAMPOS['mc-regime.*'] = (el) => { S._mc.dados[el.dataset.campo.split('.')[1]] = el.value; };
ACOES['regime-salvar'] = () => {
  const f = S._mc;
  const e = errosRegime(f.regime, f.dados);
  if (!f.desde) e.desde = 'Escolha a data de início.';
  f.erros = e;
  if (Object.keys(e).length) { atualizarJanela(); return; }
  const recAntes = S.app.dinheiro.parcelas.map((p) => [p, p.recalculoRegime]);
  const r = mudarRegime(f.regime, dadosDoRegime(f.regime, { ...f.dados, municipio_iss: f.dados.municipio_iss }), f.desde);
  fecharJanela();
  renderTudo();
  avisar(`Regime trocado a partir de ${R.data(f.desde)}. ${plural(r.afetadas, 'parcela recalculada', 'parcelas recalculadas')}.`, () => {
    S.app.dinheiro.regime = r.antes;
    recAntes.forEach(([p, v]) => { if (v) p.recalculoRegime = v; else delete p.recalculoRegime; });
    renderTudo();
  });
};
function contaEquipe() {
  const Co = S.app.conta;
  return `${tituloSecao(13, 'equipe', '<button type="button" class="btn btn-primario btn-peq" data-acao="convidar">Convidar</button>')}
    <ul class="lista-linhas">${Co.equipe.map((x, i) => linhaLista({ titulo: esc(x.nome), sub: `${esc(x.papel)}. ${esc(x.email)}. Desde ${R.data(x.desde)}.`, lado: i ? `<button type="button" class="btn btn-texto btn-peq" data-acao="membro-tirar" data-arg="${i}">Tirar da equipe</button>` : chip('Você') })).join('')}
    ${Co.convites.map((x) => linhaLista({ titulo: esc(x.email), sub: `${esc(x.papel)}. Convite enviado em ${R.data(x.em)}.`, lado: chipEstado('vence_breve', 'Aguardando aceite') })).join('')}</ul>`;
}
ACOES.convidar = () => {
  S._convite = { email: '', papel: 'Assistente', erro: '' };
  abrirJanela({ titulo: 'Convidar para a equipe', largura: 'estreita', view: () => {
    const c = S._convite; const ctx = criarCtx('cv');
    const papel = P.perfis.find((p) => p.nome === c.papel);
    return `<form data-enviar="convite-enviar" novalidate>${campo(ctx, { nome: 'email', rotulo: 'E-mail', tipo: 'email', valor: c.email, erro: c.erro, attrs: 'data-campo="convite.email" autocomplete="off"' })}
      ${campo(ctx, { nome: 'papel', rotulo: 'Papel', valor: c.papel, opcoes: [['Assistente', 'Assistente'], ['Financeiro', 'Financeiro']], attrs: 'data-mudar="convite-papel"' })}
      <p class="suave">Vê: ${esc(papel.ve)}. Não vê: ${esc(papel.nao_ve)}.</p>
      <div class="janela-acoes"><button type="submit" class="btn btn-primario">Enviar convite</button></div></form>`;
  } });
};
CAMPOS['convite.email'] = (el) => { S._convite.email = el.value; };
ACOES['convite-papel'] = (v) => { S._convite.papel = v; atualizarJanela(); };
ACOES['convite-enviar'] = () => {
  const c = S._convite;
  if (!R.validarEmail(c.email.trim())) { c.erro = 'Digite um e-mail válido. Exemplo: nome@empresa.com.br'; atualizarJanela(); return; }
  S.app.conta.convites.push({ email: c.email.trim().toLowerCase(), papel: c.papel, em: HOJE });
  fecharJanela(); renderTudo(); avisar('Convite enviado. Vale por 7 dias.');
};
ACOES['membro-tirar'] = (i) => {
  const eq = S.app.conta.equipe;
  const [x] = eq.splice(Number(i), 1);
  renderTudo();
  avisar(`${x.nome} saiu da equipe. O acesso acaba na hora.`, () => { eq.splice(Number(i), 0, x); renderTudo(); });
};
function contaAssinatura() {
  const p = D.plano_demo;
  return `${tituloSecao(13, 'assinatura')}<dl class="resumo"><div><dt>Plano</dt><dd>${esc(p.nome)}</dd></div><div><dt>Situação</dt><dd>${esc(p.situacao)}</dd></div></dl><ul class="lista-marcada">${p.inclui.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
}
function contaSeguranca() {
  const Co = S.app.conta;
  return `${tituloSecao(13, 'seguranca', '<button type="button" class="btn btn-secundario btn-peq" data-acao="senha-plataforma">Trocar a senha da plataforma</button>')}
    <h3>Aparelhos conectados</h3><ul class="lista-linhas">${Co.sessoes.map((s, i) => linhaLista({ titulo: esc(s.aparelho), sub: `${esc(s.local)}. Último uso: ${esc(s.ultima)}.`, lado: i ? `<button type="button" class="btn btn-texto btn-peq" data-acao="sessao-encerrar" data-arg="${s.id}">Encerrar</button>` : chip('Este aparelho') })).join('')}</ul>`;
}
ACOES['sessao-encerrar'] = (id) => {
  const l = S.app.conta.sessoes;
  const i = l.findIndex((s) => s.id === id);
  const [s] = l.splice(i, 1);
  renderTudo();
  avisar(`${s.aparelho}: sessão encerrada.`, () => { l.splice(i, 0, s); renderTudo(); });
};
ACOES['senha-plataforma'] = () => abrirJanela({ titulo: 'Trocar a senha da plataforma', largura: 'estreita', html: `<form data-enviar="senha-plataforma-ok" novalidate>
  <div class="campo"><label for="sp-atual">Senha atual</label><input id="sp-atual" type="password" autocomplete="current-password" autofocus></div>
  <div class="campo"><label for="sp-nova">Senha nova</label><input id="sp-nova" type="password" autocomplete="new-password" aria-describedby="sp-dica"><p class="campo-dica" id="sp-dica">No mínimo 12 caracteres.</p></div>
  <div class="janela-acoes"><button type="submit" class="btn btn-primario">Trocar a senha</button></div></form>` });
ACOES['senha-plataforma-ok'] = () => {
  if ($('#sp-nova').value.length < 12) { $('#sp-nova').setAttribute('aria-invalid', 'true'); $('#sp-nova').focus(); avisar('A senha nova precisa de 12 caracteres ou mais.'); return; }
  fecharJanela(); avisar('Senha trocada. Os outros aparelhos pedem a senha nova.');
};
function contaPrivacidade() {
  const Co = S.app.conta;
  return `${tituloSecao(13, 'privacidade')}<h3>Autorizações</h3>${Co.autorizacoes.length ? `<ul class="lista-linhas">${Co.autorizacoes.map((a) => linhaLista({ titulo: esc(a.nome), sub: `Desde ${R.data(a.desde)}.`, lado: `<button type="button" class="btn btn-secundario btn-peq" data-acao="autorizacao-retirar" data-arg="${a.id}">Retirar</button>` })).join('')}</ul>` : semItens('Nenhuma autorização ativa.')}
    <div class="linha-acoes"><button type="button" class="btn btn-secundario btn-peq" data-acao="baixar-dados">Baixar meus dados</button></div>`;
}
ACOES['autorizacao-retirar'] = (id) => {
  const a = S.app.conta.autorizacoes.find((x) => x.id === id);
  abrirJanela({ titulo: `Retirar: ${a.nome}`, largura: 'estreita', html: `<p>${esc(a.efeito)}</p><div class="janela-acoes"><button type="button" class="btn btn-secundario" data-acao="fechar">Cancelar</button><button type="button" class="btn btn-primario" data-acao="autorizacao-retirar-ok" data-arg="${id}">Retirar</button></div>` });
};
ACOES['autorizacao-retirar-ok'] = (id) => {
  const l = S.app.conta.autorizacoes;
  const i = l.findIndex((x) => x.id === id);
  const [a] = l.splice(i, 1);
  const m = a.nome.match(/^Código do (\S+) gerado pela plataforma$/);
  const con = m && S.app.conexoes.find((c) => c.tribunal === m[1]);
  if (con) con.codigo = 'perito';
  S.app.admin.trilha.unshift({ id: 't' + Date.now().toString(36), quando: `${HOJE} 11:00`, conta: 'C-001', quem: 'Perita', acao: 'Autorização retirada', objeto: a.nome, resultado: 'Apagada na hora' });
  fecharJanela(); renderTudo();
  avisar('Autorização retirada.', () => { l.splice(i, 0, a); if (con) con.codigo = 'plataforma'; S.app.admin.trilha.shift(); renderTudo(); });
};
ACOES['baixar-dados'] = () => abrirJanela({ titulo: 'Baixar meus dados', largura: 'estreita', html: '<p>O arquivo reúne os dados da conta, as perícias, os documentos e a trilha. Fica pronto em até 1 hora e o link chega por e-mail.</p><p class="suave">Demonstração: nenhum arquivo é gerado.</p><div class="janela-acoes"><button type="button" class="btn btn-primario" data-acao="fechar">Fechar</button></div>' });
