// src/app/telas2.js
// Telas 3 (Hoje), 4 (Perícias), 5 (Perícia) e 6 (Documento).
'use strict';

// =====================================================================
// Tela 3: Hoje. Todos os números cabem na primeira dobra; cada número abre a lista com as ações.
// =====================================================================
function listasHoje() {
  const A = S.app;
  const prazos = D.prazos.map((p) => ({ ...p, estado: R.estadoPrazo(p.fim, HOJE) }));
  const docs = D.documentos_aprovar.filter((d) => !A.documento.aprovadoTudo || A.documento.aprovadoTudo[d.doc] !== true);
  const revisar = D.revisar.filter((r) => !A.hoje.resolvidos[r.pericia]);
  const semLeitura = A.conexoes.filter((c) => c.situacao === 'sem_leitura');
  return { prazos, intim: D.intimacoes, docs, revisar, semLeitura, tarefas: D.tarefas_assistente };
}
function telaHoje(ctx) {
  const Lh = listasHoje();
  const assist = S.perfil === 'assistente';
  const contaEstados = (lista) => ['vencido', 'vence_breve', 'no_prazo'].map((e) => [e, lista.filter((x) => x.estado === e).length]).filter(([, n]) => n);
  let proxima;
  if (assist) {
    const t = Lh.tarefas[0];
    proxima = { texto: `${t.o_que}, Perícia ${t.pericia}`, sub: `Até ${R.data(t.fim)}`, botao: 'Abrir a perícia', acao: 'abrir-pericia', arg: t.pericia };
  } else if (Lh.docs.find((d) => d.pericia === '037')) {
    proxima = { texto: 'Aprovar a proposta de honorários da Perícia 037', sub: 'O prazo vence em 08/12/2026, em 2 dias.', botao: 'Abrir a proposta', acao: 'abrir-doc', arg: 'proposta' };
  } else {
    proxima = { texto: 'Concluir o laudo da Perícia 024', sub: 'O prazo vence em 09/12/2026.', botao: 'Abrir a perícia', acao: 'abrir-pericia', arg: '024' };
  }
  const cards = [
    assist ? cartaoNumero({ acao: 'hoje-lista', arg: 'tarefas', n: Lh.tarefas.length, rotulo: 'Minhas tarefas', detalhe: 'Até 09/12' }) : '',
    cartaoNumero({ acao: 'hoje-lista', arg: 'prazos', n: Lh.prazos.length, rotulo: 'Prazos até 13/12', detalhe: contaEstados(Lh.prazos).map(([e, n]) => chipEstado(e, `${n} ${estadoNome.get(e).toLowerCase()}`)).join(' ') }),
    cartaoNumero({ acao: 'hoje-lista', arg: 'intimacoes', n: Lh.intim.length, rotulo: 'Intimações que abrem sozinhas', detalhe: 'Nos próximos 5 dias' }),
    cartaoNumero({ acao: 'hoje-lista', arg: 'documentos', n: Lh.docs.length, rotulo: assist ? 'Documentos em rascunho' : 'Documentos para aprovar' }),
    assist ? '' : cartaoNumero({ acao: 'hoje-lista', arg: 'revisar', n: Lh.revisar.length, rotulo: 'Itens para revisar' }),
    cartaoNumero({ acao: 'hoje-lista', arg: 'semleitura', n: Lh.semLeitura.length, rotulo: 'Tribunal sem leitura', detalhe: Lh.semLeitura.length ? chipEstado('sem_leitura', `${Lh.semLeitura[0].tribunal}, desde ${Lh.semLeitura[0].ultima.replace(' às ', ', ')}`) : chipEstado('concluido', 'Todos lidos e conferidos'), estado: Lh.semLeitura.length ? 'sem_leitura' : '' })
  ].join('');
  // Em moldura estreita, os números ficam numa faixa compacta na cabeça fixa: todos à vista na primeira dobra.
  const curtos = [
    assist ? ['tarefas', Lh.tarefas.length, 'Tarefas', ''] : null,
    ['prazos', Lh.prazos.length, 'Prazos', Lh.prazos.some((x) => x.estado === 'vencido') ? 'vencido' : ''],
    ['intimacoes', Lh.intim.length, 'Intimações', ''],
    ['documentos', Lh.docs.length, assist ? 'Rascunhos' : 'Documentos', ''],
    assist ? null : ['revisar', Lh.revisar.length, 'Revisar', ''],
    ['semleitura', Lh.semLeitura.length, 'Sem leitura', Lh.semLeitura.length ? 'sem_leitura' : '']
  ].filter(Boolean).map(([k, n, r, e]) => `<button type="button" class="numero-curto ${e ? 'borda-' + e : ''}" data-acao="hoje-lista" data-arg="${k}" aria-label="${n} ${esc(r)}"><span class="numero tabular">${n}</span><span class="nc-rotulo">${esc(r)}</span></button>`).join('');
  const leitura = S.app.conexoes.map((c) => `<li class="leitura-linha"><span class="forte">${esc(c.tribunal)}</span><span class="suave">${esc(c.sistema)}</span>${situacaoConexao(c)}</li>`).join('');
  return {
    cabeca: `<div class="tela-titulo tela-titulo-linha"><h1>Hoje</h1><p class="suave">Domingo, 06/12/2026</p></div>
      <div class="numeros-curtos" role="group" aria-label="Resumo do dia">${curtos}${botaoAjuda(3, 'numeros')}</div>`,
    miolo: `<section class="proxima" aria-labelledby="${ctx.id('px')}">
      <div class="secao-topo"><h2 id="${ctx.id('px')}" class="rotulo-pequeno">Próxima ação</h2>${botaoAjuda(3, 'proxima')}</div>
      <p class="proxima-texto">${esc(proxima.texto)}</p><p class="suave">${esc(proxima.sub)}</p>
      <button type="button" class="btn btn-primario btn-peq" data-acao="${proxima.acao}" data-arg="${proxima.arg}">${esc(proxima.botao)}</button>
    </section>
    <section class="numeros-cheios" aria-labelledby="${ctx.id('nm')}">${tituloSecao(3, 'numeros').replace('<h2>', `<h2 id="${ctx.id('nm')}">`)}<div class="numeros">${cards}</div></section>
    <section aria-labelledby="${ctx.id('lt')}">${tituloSecao(3, 'leitura').replace('<h2>', `<h2 id="${ctx.id('lt')}">`)}<ul class="lista-leitura">${leitura}</ul></section>`
  };
}
ACOES['abrir-pericia'] = (id) => { fecharTudo(); S.app.pericia.id = id; S.app.pericia.aba = 'resumo'; irTela(5); };
ACOES['abrir-doc'] = (doc) => { fecharTudo(); S.app.documento.doc = doc; irTela(6); };
const TITULOS_HOJE = { prazos: 'Prazos até 13/12/2026', intimacoes: 'Intimações que abrem sozinhas', documentos: 'Documentos', revisar: 'Itens para revisar', semleitura: 'Tribunal sem leitura', tarefas: 'Minhas tarefas' };
ACOES['hoje-lista'] = (chave) => abrirJanela({ titulo: chave === 'documentos' ? (S.perfil === 'assistente' ? 'Documentos em rascunho' : 'Documentos para aprovar') : TITULOS_HOJE[chave], largura: 'larga', view: () => listaHojeView(chave) });
function listaHojeView(chave) {
  const Lh = listasHoje();
  const assist = S.perfil === 'assistente';
  const ctx = criarCtx('jan');
  const linha = (pid, principal, sec, lado) => linhaLista({ titulo: `${pid ? `Perícia ${pid}, ` : ''}${esc(principal)}`, sub: sec, lado });
  let itens = [];
  let barra = '';
  if (chave === 'prazos') {
    const cfg = { chave: 'hoje-prazos', busca: 'Perícia ou o que vence', lista: [{ id: 'estado', rotulo: 'Situação', opcoes: ['vencido', 'vence_breve', 'no_prazo'].map((e) => [e, estadoNome.get(e)]) }, { id: 'pericia', rotulo: 'Perícia', opcoes: [...new Set(Lh.prazos.map((x) => x.pericia))].map((p) => [p, 'Perícia ' + p]) }] };
    const vis = aplicarFiltros(cfg.chave, Lh.prazos, { estado: (x) => x.estado, pericia: (x) => x.pericia }, (x) => `${x.pericia} ${x.o_que}`);
    barra = filtros(ctx, { ...cfg, total: Lh.prazos.length, vistos: vis.length });
    itens = vis.map((x) => { const p = pericia(x.pericia); return linha(x.pericia, x.o_que, `${esc(p.tipo)}, ${esc(p.comarca)}. Vence em ${R.data(x.fim)}.`, chipEstado(x.estado) + (x.acao === 'Aprovar' && !assist ? `<button type="button" class="btn btn-primario btn-peq" data-acao="abrir-doc" data-arg="${x.pericia === '037' ? 'proposta' : 'aceite'}">Aprovar</button>` : `<button type="button" class="btn btn-secundario btn-peq" data-acao="abrir-pericia" data-arg="${x.pericia}">Abrir</button>`)); });
  }
  if (chave === 'intimacoes') itens = Lh.intim.map((x) => { const dias = R.diasAte(x.abre, HOJE); return linha(x.pericia, `Intimação no ${x.tribunal}`, `Enviada em ${R.data(x.enviada)}. Abre sozinha em ${R.data(x.abre)}, em ${plural(dias, 'dia', 'dias')}.`, chipEstado(dias <= 2 ? 'vence_breve' : 'no_prazo') + `<button type="button" class="btn btn-secundario btn-peq" data-acao="abrir-pericia" data-arg="${x.pericia}">Abrir</button>`); });
  if (chave === 'documentos') itens = Lh.docs.map((x) => linha(x.pericia, x.nome, x.doc === 'aceite' ? '1 pendência: hora da vistoria.' : 'Sem pendência. Falta aprovar os trechos.', `<button type="button" class="btn ${assist ? 'btn-secundario' : 'btn-primario'} btn-peq" data-acao="abrir-doc" data-arg="${x.doc}">${assist ? 'Abrir' : 'Aprovar'}</button>`));
  if (chave === 'revisar') itens = Lh.revisar.map((x) => linha(x.pericia, x.motivo, esc(x.sugestao) + '.', `<button type="button" class="btn btn-secundario btn-peq" data-acao="revisar-ok" data-arg="${x.pericia}">Marcar como conferido</button>`));
  if (chave === 'semleitura') itens = Lh.semLeitura.map((c) => linha(null, `${c.tribunal}, ${c.sistema}`, `Sem leitura desde ${esc(c.ultima)}. ${esc(c.motivo || '')}`, chipEstado('sem_leitura') + (assist ? '<span class="suave">A perita recebe o pedido do código.</span>' : `<button type="button" class="btn btn-primario btn-peq" data-acao="digitar-codigo" data-arg="${c.tribunal}">Digitar código</button>`)));
  if (chave === 'tarefas') itens = Lh.tarefas.map((t) => linha(t.pericia, t.o_que, `Até ${R.data(t.fim)}.`, chipEstado(R.estadoPrazo(t.fim, HOJE)) + `<button type="button" class="btn btn-secundario btn-peq" data-acao="abrir-pericia" data-arg="${t.pericia}">Abrir</button>`));
  return `${barra}${itens.length ? `<ul class="lista-linhas">${itens.join('')}</ul>` : semItens('Nada nesta lista agora.')}`;
}
ACOES['revisar-ok'] = (id) => {
  S.app.hoje.resolvidos[id] = true;
  renderTudo();
  avisar(`Perícia ${id} marcada como conferida.`, () => { delete S.app.hoje.resolvidos[id]; renderTudo(); });
};

// =====================================================================
// Tela 4: Perícias. Filtros fixos em cima; só o quadro rola.
// =====================================================================
function cfgPericias() {
  const tribunais = [...new Set(S.app.pericias.map((p) => p.tribunal))];
  const comarcas = [...new Set(S.app.pericias.map((p) => p.comarca))].sort();
  return { chave: 'pericias', busca: 'Número, processo, parte ou comarca', lista: [
    { id: 'etapa', rotulo: 'Etapa', todos: 'Todas', opcoes: D.etapas.map((e) => [e.id, e.nome]) },
    { id: 'tribunal', rotulo: 'Tribunal', opcoes: tribunais.map((t) => [t, t]) },
    { id: 'comarca', rotulo: 'Comarca', todos: 'Todas', opcoes: comarcas.map((c) => [c, c]) }] };
}
function telaPericias(ctx) {
  const cfg = cfgPericias();
  const lista = aplicarFiltros('pericias', S.app.pericias, { etapa: (p) => p.etapa, tribunal: (p) => p.tribunal, comarca: (p) => p.comarca }, (p) => `${p.id} ${p.processo} ${p.autor} ${p.reu} ${p.comarca} ${p.tipo}`);
  const modo = (S.app.filtros.pericias && S.app.filtros.pericias.modo) || 'quadro';
  const verValor = ehPerito();
  const etapaF = estadoFiltro('pericias').v.etapa;
  const cartao = (p) => `<li class="pericia-cartao"><button type="button" class="pericia-abrir" data-acao="abrir-pericia" data-arg="${p.id}"><span class="forte">Perícia ${p.id}</span><span>${esc(p.tipo)}</span><span class="suave">${esc(p.comarca)}, ${esc(p.tribunal)}</span><span class="suave">${esc(p.nota)}</span>${verValor ? `<span class="valor tabular">${p.valor ? R.moeda(p.valor) : 'A propor'}<span class="suave"> ${p.valor ? esc(p.valor_rotulo || '') : ''}</span></span>` : ''}</button>
    ${ehPerito() ? `<button type="button" class="btn btn-texto btn-peq" data-acao="mudar-etapa" data-arg="${p.id}">Mudar etapa</button>` : ''}</li>`;
  let corpo;
  if (!lista.length) corpo = semItens('Nenhuma perícia com esse filtro.', '<button type="button" class="btn btn-secundario" data-acao="filtro-limpar" data-arg="pericias">Limpar filtros</button>');
  else if (modo === 'quadro') {
    const colunas = D.etapas.filter((e) => !etapaF || e.id === etapaF).map((e) => {
      const itens = lista.filter((p) => p.etapa === e.id);
      const soma = itens.reduce((s, p) => s + p.valor, 0);
      return `<section class="coluna" aria-label="${esc(e.nome)}"><header class="coluna-topo"><h3>${esc(e.nome)}</h3><span class="coluna-qtd tabular">${itens.length}</span>${verValor && itens.length ? `<span class="coluna-soma tabular">${R.moeda(soma)}</span>` : ''}</header>
        ${itens.length ? `<ul class="coluna-lista">${itens.map(cartao).join('')}</ul>` : '<p class="coluna-vazia">Nenhuma perícia</p>'}</section>`;
    }).join('');
    corpo = `<div class="quadro">${colunas}</div>`;
  } else {
    corpo = `<table class="tabela tabela-lista"><thead><tr><th scope="col">Perícia</th><th scope="col">Tipo</th><th scope="col">Comarca</th><th scope="col">Etapa</th>${verValor ? '<th scope="col" class="num">Valor</th>' : ''}<th scope="col"><span class="so-leitor">Ação</span></th></tr></thead>
      <tbody>${lista.map((p) => `<tr><th scope="row"><button type="button" class="btn-link" data-acao="abrir-pericia" data-arg="${p.id}">Perícia ${p.id}</button></th><td data-rotulo="Tipo">${esc(p.tipo)}</td><td data-rotulo="Comarca">${esc(p.comarca)}, ${esc(p.tribunal)}</td><td data-rotulo="Etapa">${esc(etapaNome.get(p.etapa))}</td>${verValor ? `<td data-rotulo="Valor" class="num tabular">${p.valor ? R.moeda(p.valor) : 'A propor'}</td>` : ''}<td>${ehPerito() ? `<button type="button" class="btn btn-texto btn-peq" data-acao="mudar-etapa" data-arg="${p.id}">Mudar etapa</button>` : ''}</td></tr>`).join('')}</tbody></table>`;
  }
  return {
    cabeca: `<div class="tela-titulo tela-titulo-acao"><h1>Perícias</h1><div class="seg" role="group" aria-label="Modo de ver"><button type="button" class="btn btn-seg btn-peq" data-acao="lista-modo" data-arg="quadro" aria-pressed="${modo === 'quadro'}">Quadro</button><button type="button" class="btn btn-seg btn-peq" data-acao="lista-modo" data-arg="lista" aria-pressed="${modo === 'lista'}">Lista</button>${botaoAjuda(4, 'filtro')}</div></div>
      ${filtros(ctx, { ...cfg, total: S.app.pericias.length, vistos: lista.length })}`,
    miolo: `<section aria-label="${modo === 'quadro' ? 'Quadro por etapa' : 'Lista'}"><div class="lista-cabeca"><h2>${modo === 'quadro' ? 'Quadro por etapa' : 'Lista'}</h2>${botaoAjuda(4, 'quadro')}</div>${corpo}</section>`
  };
}
ACOES['lista-modo'] = (m) => { estadoFiltro('pericias').modo = m; renderTudo(); };
ACOES['mudar-etapa'] = (id) => {
  const p = pericia(id);
  abrirJanela({
    titulo: `Mudar etapa da Perícia ${id}`, largura: 'estreita',
    html: `<form data-enviar="etapa-salvar" data-arg="${id}" novalidate><div class="campo"><label for="nova-etapa">Etapa</label><select id="nova-etapa" autofocus>${D.etapas.map((e) => `<option value="${e.id}" ${e.id === p.etapa ? 'selected' : ''}>${esc(e.nome)}</option>`).join('')}</select></div>
      <p class="suave">A plataforma muda a etapa sozinha pela leitura do tribunal. Mude à mão só quando a leitura não mostrar a mudança.</p>
      <div class="janela-acoes"><button type="submit" class="btn btn-primario">Mudar etapa</button></div></form>`
  });
};
ACOES['etapa-salvar'] = (id) => {
  const p = pericia(id);
  const antes = p.etapa;
  p.etapa = $('#nova-etapa').value;
  fecharJanela();
  renderTudo();
  if (antes !== p.etapa) avisar(`Perícia ${id} em ${etapaNome.get(p.etapa)}.`, () => { p.etapa = antes; renderTudo(); });
};

// =====================================================================
// Tela 5: Perícia. Abas fixas; o conteúdo da aba rola.
// =====================================================================
function telaPericia(ctx) {
  const A = S.app.pericia;
  const p = pericia(A.id) || pericia('037');
  const det = D.pericia_detalhe[p.id];
  const lista = [['resumo', 'Resumo'], ['linha', 'Linha do tempo'], ['quesitos', 'Quesitos e evidências'], ['documentos', 'Documentos']].concat(ehPerito() ? [['dinheiro', 'Dinheiro']] : []);
  if (!lista.some(([k]) => k === A.aba)) A.aba = 'resumo';
  const proxima = det ? det.proxima : `${p.nota}.`;
  let conteudo;
  if (A.aba === 'resumo') {
    const linhas = det ? det.resumo : [['Tribunal e vara', `${p.tribunal}, ${p.vara}, ${p.comarca}`, 'capa do processo'], ['Processo', p.processo, 'capa do processo'], ['Partes', `${p.autor} e ${p.reu}`, 'capa do processo'], ['Etapa', etapaNome.get(p.etapa), 'quadro']];
    conteudo = `<section class="proxima"><p class="rotulo-pequeno">Próxima ação</p><p class="proxima-texto">${esc(proxima)}</p></section>${tituloSecao(5, 'resumo')}<dl class="resumo">${linhas.map(([k, v, f]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}<span class="fonte">Fonte: ${esc(f)}</span></dd></div>`).join('')}</dl>`;
  } else if (A.aba === 'linha') {
    const itens = det ? det.linha : D.etapas.map((e, i) => { const k = D.etapas.findIndex((x) => x.id === p.etapa); return { nome: e.nome, data: '', detalhe: i === k ? 'Etapa atual' : '', feito: i < k, atual: i === k }; });
    const notas = A.anotacoes.filter((a) => a.pericia === p.id).map((a) => ({ data: '06/12/2026', nome: 'Anotação', detalhe: a.texto, feito: true }));
    conteudo = `${tituloSecao(5, 'linha')}<ol class="linha-tempo">${itens.concat(notas).map((x) => `<li class="${x.feito ? 'feito' : ''} ${x.atual ? 'atual' : ''}"><span class="marco" aria-hidden="true"></span><div><p class="forte">${esc(x.nome)}${x.atual ? ' <span class="chip chip-neutro">Etapa atual</span>' : ''}</p><p class="suave">${esc([x.data, x.atual ? '' : x.detalhe].filter(Boolean).join(', '))}</p></div></li>`).join('')}</ol>`;
  } else if (A.aba === 'quesitos') {
    conteudo = `${tituloSecao(5, 'quesitos')}` + (det ? `<p class="suave">${plural(det.quesitos.length, 'quesito', 'quesitos')}. A vistoria ainda não aconteceu: nenhum quesito tem evidência.</p><ul class="lista-linhas">${det.quesitos.map((q) => linhaLista({ titulo: `${esc(q.quem)}, quesito ${q.n}`, sub: esc(q.texto), lado: chip(`${q.evidencias} evidências`) })).join('')}</ul>`
      : semItens('Os quesitos aparecem depois da leitura da nomeação e das petições das partes.'));
  } else if (A.aba === 'documentos') {
    const docs = det ? det.documentos : D.documentos_aprovar.filter((d) => d.pericia === p.id).map((d) => ({ doc: d.doc, nome: d.nome, situacao: 'Rascunho' }));
    conteudo = `${tituloSecao(5, 'documentos')}` + (docs.length ? `<ul class="lista-linhas">${docs.map((d) => linhaLista({ titulo: esc(d.nome), sub: esc(d.situacao), lado: `<button type="button" class="btn btn-secundario btn-peq" data-acao="abrir-doc" data-arg="${d.doc}">Abrir</button>` })).join('')}</ul>`
      : semItens('Nenhum documento nesta perícia ainda.'));
  } else {
    const parcelas = S.app.dinheiro.parcelas.filter((x) => x.pericia === p.id);
    conteudo = `${tituloSecao(5, 'dinheiro')}` + (parcelas.length ? `<ul class="lista-linhas">${parcelas.map((x) => linhaLista({ titulo: esc(x.nome), sub: `${esc(nomeCiclo(x.situacao))}. ${R.moeda(x.bruto)}`, lado: `<button type="button" class="btn btn-secundario btn-peq" data-acao="parcela-abrir" data-arg="${x.id}">Abrir</button>` })).join('')}</ul>`
      : `<dl class="resumo dinheiro">${(det ? det.dinheiro : [['Valor', p.valor]]).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd class="tabular">${v == null ? '<span class="suave">Aguardando</span>' : R.moeda(v)}</dd></div>`).join('')}</dl>`);
  }
  return {
    cabeca: `<button type="button" class="btn btn-texto voltar" data-acao="ir-tela" data-arg="4">${icone('voltar')} Perícias</button>
      <div class="tela-titulo"><h1>Perícia ${p.id}, ${esc(p.tipo)}</h1><p class="suave">${esc(p.processo)}, ${esc(p.comarca)}, ${esc(p.tribunal)}. ${esc(etapaNome.get(p.etapa))}.</p></div>
      ${abas(ctx, 'Partes da perícia', lista, A.aba, 'pericia-aba')}`,
    miolo: `<div class="aba-painel" role="tabpanel" aria-labelledby="${ctx.id('aba-Partes da perícia-' + A.aba)}">${conteudo}</div>`,
    pe: `<div class="barra-acoes">${p.id === '037' ? '<button type="button" class="btn btn-primario btn-peq" data-acao="abrir-doc" data-arg="proposta">Gerar documento</button>' : `<button type="button" class="btn btn-primario btn-peq" data-acao="gerar-doc" data-arg="${p.id}">Gerar documento</button>`}
      <button type="button" class="btn btn-secundario btn-peq" data-acao="marcar-vistoria" data-arg="${p.id}">Marcar vistoria</button>
      <button type="button" class="btn btn-secundario btn-peq" data-acao="registrar" data-arg="${p.id}">Registrar</button></div>`
  };
}
ACOES['pericia-aba'] = (k) => { S.app.pericia.aba = k; renderTudo(); };
ACOES['gerar-doc'] = (id) => {
  const d = D.documentos_aprovar.find((x) => x.pericia === id);
  if (d) { ACOES['abrir-doc'](d.doc); return; }
  const tipo = { laudo: 'laudo', complementar: 'esclarecimentos', nomeacao: 'aceite', honorarios: 'proposta', receber: 'adiantamento' }[pericia(id).etapa] || 'laudo';
  const modelos = S.app.modelos.lista.filter((m) => m.tipo === tipo);
  abrirJanela({ titulo: 'Gerar documento', largura: 'estreita', html: `<p>A Perícia ${esc(id)} está em ${esc(etapaNome.get(pericia(id).etapa))}. Escolha o modelo.</p><ul class="lista-simples">${modelos.map((m) => `<li><button type="button" class="linha-botao" data-acao="modelo-usar-ok" data-arg="${m.id}|${id}">${esc(m.nome)}, versão ${m.versao}</button></li>`).join('')}</ul>` });
};
ACOES.registrar = (id) => abrirJanela({
  titulo: `Registrar na Perícia ${id}`, largura: 'estreita',
  html: `<form data-enviar="registrar-salvar" data-arg="${id}" novalidate><div class="campo"><label for="nota-texto">Anotação</label><textarea id="nota-texto" rows="4" autofocus></textarea><p class="campo-dica">Só o que não está no processo. Exemplo: a parte ligou para remarcar.</p></div>
    <div class="janela-acoes"><button type="submit" class="btn btn-primario">Registrar</button></div></form>`
});
ACOES['registrar-salvar'] = (id) => {
  const texto = $('#nota-texto').value.trim();
  if (!texto) { $('#nota-texto').setAttribute('aria-invalid', 'true'); $('#nota-texto').focus(); return; }
  S.app.pericia.anotacoes.push({ pericia: id, texto });
  S.app.pericia.aba = 'linha';
  fecharJanela(); renderTudo(); avisar('Anotação registrada na linha do tempo.');
};

// =====================================================================
// Tela 6: Documento. A barra "Aprovar tudo" e "Baixar" fica no pé da tela, fora do texto.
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
  const pe = perito
    ? `<div class="barra-acoes doc-acoes"><p class="suave doc-dica" id="${ctx.id('baixar-dica')}">${todos ? `Formato aceito pelo ${esc(doc.tribunal)}: ${esc(req.formatos.join(', '))}.` : bloqueio || (doc.trechos.length - nAprov === 1 ? 'Falta aprovar 1 trecho para baixar.' : `Falta aprovar ${doc.trechos.length - nAprov} trechos para baixar.`)}</p>
       <div class="linha-acoes"><button type="button" class="btn btn-secundario btn-peq" data-acao="doc-aprovar-tudo" ${pend.length || todos ? 'disabled' : ''}>Aprovar tudo</button>
       <button type="button" class="btn btn-primario btn-peq" data-acao="doc-baixar" ${todos ? '' : 'disabled'} aria-describedby="${ctx.id('baixar-dica')}">Baixar</button></div></div>`
    : '<div class="barra-acoes"><p class="suave">Só a perita aprova e baixa o documento. Você pode editar o rascunho.</p></div>';
  return {
    cabeca: `<button type="button" class="btn btn-texto voltar" data-acao="abrir-pericia" data-arg="${p.id}">${icone('voltar')} Perícia ${p.id}</button>
      <div class="tela-titulo"><h1>${esc(doc.nome)}</h1><p class="suave">Perícia ${p.id}, ${esc(p.processo)}. ${esc(doc.modelo)}.</p></div>
      <div class="doc-escolha">${campo(ctx, { nome: 'doc-sel', rotulo: 'Documento', valor: docId, opcoes: Object.entries(D.documentos).map(([k, d]) => [k, `Perícia ${d.pericia}, ${d.modelo}`]), attrs: 'data-mudar="doc-escolher"' })}</div>`,
    miolo: `<section aria-label="Trechos">${tituloSecao(6, 'trechos')}${legenda}<ol class="trechos">${trechos}</ol></section>
      <section aria-label="Conferências">${tituloSecao(6, 'conferencias')}${conferencias}</section>
      <section aria-label="Formato do tribunal">${tituloSecao(6, 'formato')}<p>${esc(doc.tribunal)}, ${esc(req.sistema)}: ${esc(req.formatos.join(', '))}, ${esc(req.tamanho)}, ${esc(req.pagina)}. <span class="chip chip-aviso">${esc(req.conferido)}</span></p></section>`,
    pe
  };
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
ACOES['falta-salvar'] = (chave) => {
  S.app.documento.preenchidos[chave] = $('#falta-hora').value;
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
  const doc = D.documentos[S.app.documento.doc];
  const req = M.ecossistema.requisitos_arquivo.find((r) => r.tribunal === doc.tribunal);
  abrirJanela({
    titulo: 'Baixar documento', largura: 'estreita',
    html: `<p>O ${esc(doc.tribunal)} aceita: ${esc(req.formatos.join(', '))}. A plataforma oferece só esse formato.</p>
      <div class="janela-acoes">${req.formatos.map((f) => `<button type="button" class="btn btn-primario" data-acao="doc-gerar" data-arg="${f}">Baixar ${esc(f)}</button>`).join('')}</div>`
  });
};
ACOES['doc-gerar'] = (f) => {
  const doc = D.documentos[S.app.documento.doc];
  const req = M.ecossistema.requisitos_arquivo.find((r) => r.tribunal === doc.tribunal);
  abrirJanela({
    titulo: 'Arquivo conferido', largura: 'estreita',
    html: `<ul class="conferencias">${[`Formato ${f}`, `Tamanho abaixo de ${req.tamanho}`, 'Páginas numeradas', 'Texto pesquisável'].map((t) => `<li class="ok">${icone('ok', 'Conferido')}<span>${esc(t)}</span></li>`).join('')}</ul>
      <p class="suave">Demonstração: o arquivo não é baixado.</p><div class="janela-acoes"><button type="button" class="btn btn-primario" data-acao="fechar">Fechar</button></div>`
  });
};
