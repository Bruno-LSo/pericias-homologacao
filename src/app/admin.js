// src/app/admin.js
// Telas 14 a 18, do administrador da plataforma. O administrador não vê conteúdo de processo, documento nem senha.
'use strict';

const LIMITE_ADMIN = 'Você vê contas, saúde das conexões e a trilha. Não vê conteúdo de processo, documento, senha nem chave de nenhuma conta.';
const faixaLimite = () => `<p class="alerta alerta-info faixa-limite">${icone('cadeado')} ${esc(LIMITE_ADMIN)}</p>`;
const nomeSituacaoConta = (id) => (D.situacoes_conta.find((s) => s.id === id) || { nome: id }).nome;

// =====================================================================
// Tela 14: Painel da plataforma. Cada número abre a lista.
// =====================================================================
function telaPainel() {
  const A = S.app.admin;
  const ativas = A.contas.filter((c) => c.situacao === 'ativa').length;
  const teste = A.contas.filter((c) => c.situacao === 'em_teste').length;
  const cards = [
    cartaoNumero({ acao: 'admin-lista', arg: 'contas', n: A.contas.length, rotulo: 'Contas', detalhe: `${ativas} ativas, ${teste} em teste` }),
    cartaoNumero({ acao: 'admin-lista', arg: 'semleitura', n: D.conexoes_sem_leitura.length, rotulo: 'Conexões sem leitura', estado: D.conexoes_sem_leitura.length ? 'sem_leitura' : '' }),
    cartaoNumero({ acao: 'admin-lista', arg: 'falhas', n: D.falhas_leitor.length, rotulo: 'Falhas do leitor nas últimas 24 horas' }),
    cartaoNumero({ acao: 'admin-lista', arg: 'naoentregues', n: D.avisos_nao_entregues.length, rotulo: 'Avisos não entregues hoje' }),
    cartaoNumero({ acao: 'admin-lista', arg: 'mudancas', n: S.app.fiscal.mudancas.filter((m) => m.situacao !== 'aplicada').length, rotulo: 'Mudanças fiscais para conferir', estado: S.app.fiscal.mudancas.some((m) => m.situacao === 'nova') ? 'vence_breve' : '' })
  ].join('');
  return {
    cabeca: '<div class="tela-titulo"><h1>Painel da plataforma</h1><p class="suave">Domingo, 06/12/2026</p></div>',
    miolo: `<section aria-label="Saúde da plataforma">${tituloSecao(14, 'numeros')}<div class="numeros">${cards}</div></section>
      <section aria-label="O que o administrador não vê">${tituloSecao(14, 'limite')}${faixaLimite()}</section>`
  };
}
const TITULO_ADMIN = { contas: 'Contas', semleitura: 'Conexões sem leitura', falhas: 'Falhas do leitor nas últimas 24 horas', naoentregues: 'Avisos não entregues hoje', mudancas: 'Mudanças fiscais para conferir' };
ACOES['admin-lista'] = (k) => abrirJanela({ titulo: TITULO_ADMIN[k], largura: 'larga', view: () => {
  const A = S.app.admin;
  let itens = [];
  if (k === 'contas') itens = A.contas.map((c) => linhaLista({ titulo: `${c.id}, ${esc(c.titular)}`, sub: `${esc(c.cidade)}. ${plural(c.membros, 'pessoa', 'pessoas')}, ${plural(c.tribunais, 'tribunal', 'tribunais')}.`, lado: `${chip(nomeSituacaoConta(c.situacao))}<button type="button" class="btn btn-secundario btn-peq" data-acao="conta-abrir" data-arg="${c.id}">Abrir</button>` }));
  if (k === 'semleitura') itens = D.conexoes_sem_leitura.map((x) => linhaLista({ titulo: `${x.conta}, ${esc(x.tribunal)}`, sub: `Sem leitura desde ${esc(x.desde)}. ${esc(x.motivo)}.`, lado: `${chipEstado('sem_leitura')}<button type="button" class="btn btn-secundario btn-peq" data-acao="lembrete-conta" data-arg="${x.conta}|${x.tribunal}">Enviar lembrete</button>` }));
  if (k === 'falhas') itens = D.falhas_leitor.map((x) => linhaLista({ titulo: `${esc(x.sistema)}, ${esc(x.tribunal)}`, sub: `${esc(x.quando)}. ${esc(x.erro)}.`, lado: chip(x.situacao) }));
  if (k === 'naoentregues') itens = D.avisos_nao_entregues.map((x) => linhaLista({ titulo: `${x.conta}, ${esc(x.tipo)}`, sub: `${esc(x.canal)}, ${esc(x.quando)}: ${esc(x.motivo)}. ${esc(x.segundo)}.` }));
  if (k === 'mudancas') itens = S.app.fiscal.mudancas.filter((m) => m.situacao !== 'aplicada').map(linhaMudanca);
  return itens.length ? `<ul class="lista-linhas">${itens.join('')}</ul>` : semItens('Nada nesta lista agora.');
} });
ACOES['lembrete-conta'] = (arg) => { const [c, t] = arg.split('|'); avisar(`Lembrete enviado à conta ${c} sobre o ${t}.`); };

// =====================================================================
// Tela 15: Contas e assinaturas
// =====================================================================
function telaContas(ctx) {
  const A = S.app.admin;
  const cfg = { chave: 'contas', busca: 'Conta, titular ou cidade', lista: [{ id: 'situacao', rotulo: 'Situação', todos: 'Todas', opcoes: D.situacoes_conta.map((s) => [s.id, s.nome]) }] };
  const vis = aplicarFiltros('contas', A.contas, { situacao: (c) => c.situacao }, (c) => `${c.id} ${c.titular} ${c.cidade}`);
  return {
    cabeca: `<div class="tela-titulo"><h1>Contas e assinaturas</h1></div>${filtros(ctx, { ...cfg, total: A.contas.length, vistos: vis.length })}`,
    miolo: `<section aria-label="Contas">${tituloSecao(15, 'contas')}${vis.length ? `<table class="tabela tabela-lista"><thead><tr><th scope="col">Conta</th><th scope="col">Cidade</th><th scope="col">Situação</th><th scope="col" class="num">Pessoas</th><th scope="col">Última leitura</th><th scope="col"><span class="so-leitor">Ação</span></th></tr></thead>
      <tbody>${vis.map((c) => `<tr><th scope="row">${c.id}, ${esc(c.titular)}</th><td data-rotulo="Cidade">${esc(c.cidade)}</td><td data-rotulo="Situação">${chip(nomeSituacaoConta(c.situacao))}</td><td class="num tabular" data-rotulo="Pessoas">${c.membros}</td><td data-rotulo="Última leitura">${esc(c.ultima_leitura)}</td><td><button type="button" class="btn btn-secundario btn-peq" data-acao="conta-abrir" data-arg="${c.id}">Abrir</button></td></tr>`).join('')}</tbody></table>` : semItens(TEXTO_VAZIO[15], '<button type="button" class="btn btn-secundario" data-acao="filtro-limpar" data-arg="contas">Limpar filtros</button>')}</section>${faixaLimite()}`
  };
}
ACOES['conta-abrir'] = (id) => abrirJanela({ titulo: `Conta ${id}`, largura: 'media', sobre: true, view: () => {
  const c = S.app.admin.contas.find((x) => x.id === id);
  return `<dl class="resumo"><div><dt>Titular</dt><dd>${esc(c.titular)}</dd></div><div><dt>Cidade</dt><dd>${esc(c.cidade)}</dd></div><div><dt>Situação</dt><dd>${esc(nomeSituacaoConta(c.situacao))}</dd></div><div><dt>Desde</dt><dd>${R.data(c.desde)}</dd></div><div><dt>Pessoas</dt><dd>${c.membros}</dd></div><div><dt>Tribunais</dt><dd>${c.tribunais}</dd></div><div><dt>Última leitura</dt><dd>${esc(c.ultima_leitura)}</dd></div></dl>
    ${faixaLimite()}
    <div class="janela-acoes">${c.situacao === 'suspensa' ? `<button type="button" class="btn btn-primario" data-acao="conta-situacao" data-arg="${id}|ativa">Reativar</button>` : `<button type="button" class="btn btn-secundario" data-acao="conta-situacao" data-arg="${id}|suspensa">Suspender</button>`}</div>`;
} });
ACOES['conta-situacao'] = (arg) => {
  const [id, sit] = arg.split('|');
  const c = S.app.admin.contas.find((x) => x.id === id);
  const antes = c.situacao;
  c.situacao = sit;
  S.app.admin.trilha.unshift({ id: 't' + Date.now().toString(36), quando: `${HOJE} 11:00`, conta: id, quem: 'Administrador', acao: sit === 'suspensa' ? 'Conta suspensa' : 'Conta reativada', objeto: `Conta ${id}`, resultado: nomeSituacaoConta(sit) });
  renderTudo();
  avisar(`Conta ${id}: ${nomeSituacaoConta(sit).toLowerCase()}.`, () => { c.situacao = antes; S.app.admin.trilha.shift(); renderTudo(); });
};

// =====================================================================
// Tela 16: Tribunais e leitores
// =====================================================================
const NOME_LEITOR = { ativo: ['concluido', 'Ativo'], implantacao: ['no_prazo', 'Em implantação'] };
function telaLeitores() {
  const req = M.ecossistema.requisitos_arquivo;
  return {
    cabeca: '<div class="tela-titulo"><h1>Tribunais e leitores</h1></div>',
    miolo: `<section aria-label="Leitores">${tituloSecao(16, 'leitores')}<ul class="lista-linhas">${D.leitores.map((l) => linhaLista({ titulo: esc(l.sistema), sub: `${esc(l.tribunais.join(', '))}. ${l.leituras ? `${plural(l.leituras, 'leitura', 'leituras')} hoje, ${plural(l.falhas, 'falha', 'falhas')}, tempo médio ${esc(l.tempo)}.` : 'Sem leitura ainda.'}`, lado: `${chipEstado(NOME_LEITOR[l.situacao][0], NOME_LEITOR[l.situacao][1])}${l.falhas ? `<button type="button" class="btn btn-secundario btn-peq" data-acao="admin-lista" data-arg="falhas">Ver falhas</button>` : ''}` })).join('')}</ul></section>
      <section aria-label="Requisitos de arquivo">${tituloSecao(16, 'requisitos')}<table class="tabela tabela-lista"><thead><tr><th scope="col">Tribunal</th><th scope="col">Sistema</th><th scope="col">Formato</th><th scope="col">Tamanho</th><th scope="col">Situação</th></tr></thead><tbody>${req.map((r) => `<tr><th scope="row">${esc(r.tribunal)}</th><td data-rotulo="Sistema">${esc(r.sistema)}</td><td data-rotulo="Formato">${esc(r.formatos.join(', '))}</td><td data-rotulo="Tamanho">${esc(r.tamanho)}</td><td data-rotulo="Situação">${chip(r.conferido, 'chip-aviso')}</td></tr>`).join('')}</tbody></table></section>`
  };
}

// =====================================================================
// Tela 17: Modelos padrão, parâmetros e regras fiscais
// =====================================================================
function telaParametros(ctx) {
  const A = S.app.admin;
  const lista = [['parametros', 'Parâmetros'], ['fiscais', 'Regras fiscais'], ['modelos', 'Modelos padrão']];
  let conteudo;
  if (A.aba17 === 'modelos') {
    conteudo = `${tituloSecao(17, 'modelos')}<ul class="lista-linhas">${D.modelos_padrao.map((m) => linhaLista({ titulo: esc(m.nome), sub: `Versão ${m.versao}, desde ${R.data(m.vigencia)}. Fonte: ${esc(m.fonte)}.`, lado: chip(`Versão ${m.versao}`) })).join('')}</ul>`;
  } else if (A.aba17 === 'parametros') {
    const ps = S.app.fiscal.params;
    const cfg = { chave: 'params', busca: 'Chave, tributo ou ato', lista: [
      { id: 'tributo', rotulo: 'Tributo', opcoes: [...new Set(ps.map((p) => p.tributo))].sort().map((t) => [t, t]) },
      { id: 'vigencia', rotulo: 'Vigência', todos: 'Todas', opcoes: [['hoje', 'Em vigor hoje'], ['futura', 'Começa depois de hoje'], ['encerrada', 'Encerrada']] }] };
    const vigencia = (p) => (p.inicio && p.inicio > HOJE ? 'futura' : p.fim && p.fim < HOJE ? 'encerrada' : 'hoje');
    const vis = aplicarFiltros('params', ps, { tributo: (p) => p.tributo, vigencia }, (p) => `${p.chave} ${p.tributo} ${p.ato} ${p.artigo}`);
    conteudo = `${tituloSecao(17, 'parametros')}${filtros(ctx, { ...cfg, total: ps.length, vistos: vis.length })}
      ${vis.length ? `<table class="tabela tabela-lista tabela-params"><thead><tr><th scope="col">Parâmetro</th><th scope="col">Valor</th><th scope="col">Vigência</th><th scope="col">Ato</th></tr></thead><tbody>${vis.map((p) => `<tr><th scope="row"><button type="button" class="btn-link" data-acao="param-abrir" data-arg="${esc(p.id)}">${esc(p.chave)}</button><span class="suave"> ${esc(p.tributo)}</span></th><td data-rotulo="Valor">${esc(p.valor_texto)}</td><td data-rotulo="Vigência" class="tabular">${p.inicio ? R.data(p.inicio) : 'Sempre'}${p.fim ? ` a ${R.data(p.fim)}` : ''}</td><td data-rotulo="Ato">${esc(p.ato)}</td></tr>`).join('')}</tbody></table>` : semItens('Nenhum parâmetro com esse filtro.')}`;
  } else {
    conteudo = regrasFiscaisView();
  }
  return {
    cabeca: `<div class="tela-titulo"><h1>Modelos padrão e parâmetros</h1><p class="suave">Regras fiscais, versão ${S.app.fiscal.versao}.</p></div>${abas(ctx, 'Partes', lista, A.aba17, 'admin-aba17')}`,
    miolo: conteudo
  };
}
ACOES['admin-aba17'] = (k) => { S.app.admin.aba17 = k; renderTudo(); };
ACOES['param-abrir'] = (id) => {
  const p = S.app.fiscal.params.find((x) => x.id === id);
  abrirJanela({ titulo: p.chave, largura: 'media', sobre: true, html: `<dl class="resumo">${[['Tributo', p.tributo], ['Regime', p.regime], ['Base', p.base], ['Valor', p.valor_texto], ['Unidade', p.unidade], ['Faixa', p.de != null || p.ate != null ? `${p.de != null ? R.moeda(p.de) : '-'} a ${p.ate != null ? R.moeda(p.ate) : '-'}` : '-'], ['Parcela a deduzir', p.pd ? R.moeda(p.pd) : '-'], ['Vigência', `${p.inicio ? R.data(p.inicio) : 'Sempre'}${p.fim ? ` a ${R.data(p.fim)}` : ', sem fim'}`], ['Nota', p.nota || '-'], ['Ato e artigo', `${p.ato}, ${p.artigo}`], ['Conferido em', R.data(p.conferido_em)], ['Segundo caminho', p.segundo_caminho || '-']].map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
    <p><a href="${esc(p.link)}" target="_blank" rel="noopener noreferrer">Ler a fonte oficial</a></p>` });
};
const NOME_MUDANCA = { nova: ['vence_breve', 'Nova'], em_analise: ['no_prazo', 'Em análise'], aplicada: ['concluido', 'Aplicada'] };
function linhaMudanca(m) {
  const fonte = D.fontes_fiscais.find((f) => f.id === m.fonte);
  return linhaLista({ titulo: esc(m.depois), sub: `Detectada em ${R.data(m.detectada)} na fonte ${esc(fonte ? fonte.nome : m.fonte)}. Antes: ${esc(m.antes)}${m.aplicada_em ? ` Aplicada em ${R.data(m.aplicada_em)} por ${esc(m.por)}.` : ''}`,
    lado: `${chipEstado(NOME_MUDANCA[m.situacao][0], NOME_MUDANCA[m.situacao][1])}${m.situacao === 'nova' && m.aplicar ? `<button type="button" class="btn btn-primario btn-peq" data-acao="mudanca-conferir" data-arg="${m.id}">Conferir e aplicar</button>` : ''}` });
}
function regrasFiscaisView() {
  const F_ = S.app.fiscal;
  const fontes = D.fontes_fiscais.map((f) => linhaLista({ titulo: `<a href="${esc(f.link)}" target="_blank" rel="noopener noreferrer">${esc(f.nome)}</a>`, sub: `Última leitura: ${dataHora(f.ultima_leitura)}.`, lado: chip(f.situacao) })).join('');
  const agenda = D.agenda_fiscal.map((a) => linhaLista({ titulo: `${R.data(a.data)}: ${esc(a.o_que)}`, sub: `Fonte: ${esc(a.fonte)}.`, lado: chip(`${plural(a.regras.length, 'regra', 'regras')}`) })).join('');
  return `${tituloSecao(17, 'fiscais')}
    <h3>Mudanças detectadas</h3><ul class="lista-linhas">${F_.mudancas.map(linhaMudanca).join('')}</ul>
    <h3>Agenda de ${R.data('2027-01-01')}</h3><ul class="lista-linhas">${agenda}</ul>
    <h3>Fontes lidas todo dia</h3><ul class="lista-linhas">${fontes}</ul>`;
}
// Conferir e aplicar: mostra a regra antiga, a nova e as parcelas atingidas; aplicar cria a linha nova com data de início.
ACOES['mudanca-conferir'] = (id) => {
  const m = S.app.fiscal.mudancas.find((x) => x.id === id);
  abrirJanela({ titulo: 'Conferir e aplicar', largura: 'larga', sobre: true, view: () => {
    const antiga = S.app.fiscal.params.filter((p) => p.chave === m.aplicar.chave);
    const atingidas = S.app.dinheiro.parcelas.filter((p) => { const rc = regimeNaData(dataFato(p)); return rc && rc.regime === m.atinge.regime && dataFato(p) >= m.atinge.desde; });
    return `<p>${esc(m.depois)}</p>
      <table class="tabela"><thead><tr><th scope="col"></th><th scope="col">Valor</th><th scope="col">Vigência</th><th scope="col">Ato</th></tr></thead><tbody>
      ${antiga.map((p) => `<tr><th scope="row">Regra atual</th><td>${esc(p.valor_texto)}</td><td class="tabular">${p.inicio ? R.data(p.inicio) : 'Sempre'} a ${R.data(m.aplicar.fim_antiga)}</td><td>${esc(p.ato)}, ${esc(p.artigo)}</td></tr>`).join('')}
      <tr><th scope="row">Regra nova</th><td>${esc(m.aplicar.nova.valor_texto)}</td><td class="tabular">${R.data(m.aplicar.nova.inicio)} em diante</td><td>${esc(m.aplicar.nova.ato)}, ${esc(m.aplicar.nova.artigo)}</td></tr></tbody></table>
      <p>${plural(atingidas.length, 'parcela atingida', 'parcelas atingidas')}: ${esc(atingidas.map((p) => `Perícia ${p.pericia} (${R.data(dataFato(p))})`).join(', ') || 'nenhuma')}. O cálculo dessas parcelas é refeito com a regra nova e mostra a diferença.</p>
      <div class="janela-acoes"><button type="button" class="btn btn-secundario" data-acao="fechar">Cancelar</button><button type="button" class="btn btn-primario" data-acao="mudanca-aplicar" data-arg="${id}">Aplicar a regra nova</button></div>`;
  } });
};
ACOES['mudanca-aplicar'] = (id) => {
  const F_ = S.app.fiscal;
  const m = F_.mudancas.find((x) => x.id === id);
  const foto = { params: clone(F_.params), mudancas: clone(F_.mudancas), versao: F_.versao, trilha: clone(S.app.admin.trilha), parcelas: clone(S.app.dinheiro.parcelas) };
  const atingidas = S.app.dinheiro.parcelas.filter((p) => { const rc = regimeNaData(dataFato(p)); return rc && rc.regime === m.atinge.regime && dataFato(p) >= m.atinge.desde; });
  const antes = new Map(atingidas.map((p) => [p.id, calcParcela(p).calc.total]));
  const velhas = F_.params.filter((p) => p.chave === m.aplicar.chave);
  velhas.forEach((p) => { p.fim = m.aplicar.fim_antiga; });
  const base = velhas[velhas.length - 1];
  F_.params.push({ ...base, ...m.aplicar.nova, id: `${m.aplicar.chave}@${m.aplicar.nova.inicio}`, fim: '', nota: `Aplicada em ${R.data(HOJE)} pela mudança detectada em ${R.data(m.detectada)}`, conferido_em: HOJE });
  Object.assign(m, { situacao: 'aplicada', aplicada_em: HOJE, por: 'Administrador da plataforma' });
  F_.versao += 1;
  atingidas.forEach((p) => { p.recalculoMudanca = { em: HOJE, antes: antes.get(p.id), depois: calcParcela(p).calc.total, motivo: m.depois }; });
  S.app.admin.trilha.unshift({ id: 't' + Date.now().toString(36), quando: `${HOJE} 11:00`, conta: '-', quem: 'Administrador', acao: 'Regra fiscal aplicada', objeto: m.aplicar.chave, resultado: `Versão ${F_.versao}; ${plural(atingidas.length, 'parcela recalculada', 'parcelas recalculadas')}` });
  fecharTudo();
  renderTudo();
  avisar(`Regra aplicada. Regras fiscais, versão ${F_.versao}. ${plural(atingidas.length, 'parcela recalculada', 'parcelas recalculadas')}.`, () => {
    Object.assign(F_, { params: foto.params, mudancas: foto.mudancas, versao: foto.versao });
    S.app.admin.trilha = foto.trilha; S.app.dinheiro.parcelas = foto.parcelas;
    renderTudo();
  });
};

// =====================================================================
// Tela 18: Trilha
// =====================================================================
function telaTrilha(ctx) {
  const T = S.app.admin.trilha;
  const cfg = { chave: 'trilha', busca: 'Ação, objeto ou resultado', lista: [
    { id: 'conta', rotulo: 'Conta', todos: 'Todas', opcoes: [...new Set(T.map((t) => t.conta))].sort().map((c) => [c, c === '-' ? 'Plataforma' : c]) },
    { id: 'quem', rotulo: 'Quem', opcoes: [...new Set(T.map((t) => t.quem))].sort().map((q) => [q, q]) }] };
  const vis = aplicarFiltros('trilha', T, { conta: (t) => t.conta, quem: (t) => t.quem }, (t) => `${t.acao} ${t.objeto} ${t.resultado}`);
  return {
    cabeca: `<div class="tela-titulo"><h1>Trilha</h1><p class="suave">Registro só de inclusão: nada é apagado nem alterado.</p></div>${filtros(ctx, { ...cfg, total: T.length, vistos: vis.length })}`,
    miolo: `<section aria-label="Trilha">${tituloSecao(18, 'trilha')}${vis.length ? `<table class="tabela tabela-lista"><thead><tr><th scope="col">Quando</th><th scope="col">Conta</th><th scope="col">Quem</th><th scope="col">Ação</th><th scope="col">Resultado</th></tr></thead><tbody>${vis.map((t) => `<tr><td class="tabular" data-rotulo="Quando">${dataHora(t.quando)}</td><td data-rotulo="Conta">${esc(t.conta === '-' ? 'Plataforma' : t.conta)}</td><td data-rotulo="Quem">${esc(t.quem)}</td><td data-rotulo="Ação">${esc(t.acao)}: ${esc(t.objeto)}</td><td data-rotulo="Resultado">${esc(t.resultado)}</td></tr>`).join('')}</tbody></table>` : semItens(TEXTO_VAZIO[18])}</section>`
  };
}

// ---------- mapa de telas: uma função por tela
const RENDER = { 1: telaEntrar, 2: telaPrimeirosPassos, 3: telaHoje, 4: telaPericias, 5: telaPericia, 6: telaDocumento, 7: telaAgenda, 8: telaVistoria, 9: telaDinheiro, 10: telaModelos, 11: telaTribunais, 12: telaAvisos, 13: telaConta, 14: telaPainel, 15: telaContas, 16: telaLeitores, 17: telaParametros, 18: telaTrilha };
