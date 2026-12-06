// src/app/dinheiro.js
// Tela 9: Dinheiro. Parcelas pelo ciclo, imposto de cada parcela pela regra do regime na data, recálculo e fechamento.
// O imposto vem só de Imposto.calcular (src/imposto.js), com as linhas de parâmetro em vigor na data.
'use strict';

const nomeCiclo = (id) => (D.ciclo.find((c) => c.id === id) || { nome: id }).nome;
const ESTADO_CICLO = { esperado: 'no_prazo', homologado: 'no_prazo', depositado: 'vence_breve', liberado: 'vence_breve', recebido: 'concluido', conciliado: 'concluido' };
const chipCiclo = (id) => chipEstado(ESTADO_CICLO[id] || 'no_prazo', nomeCiclo(id));
const nomePagador = (id) => (D.pagadores.find((p) => p.id === id) || { nome: 'A confirmar' }).nome;
const parcela = (id) => S.app.dinheiro.parcelas.find((p) => p.id === id);

// ---------- regime da conta numa data: a troca vale a partir da data escolhida
function regimeNaData(data) {
  return S.app.dinheiro.regime.find((r) => r.inicio <= data && (!r.fim || data <= r.fim)) || null;
}
function mudarRegime(regime, dados, desde) {
  const lista = S.app.dinheiro.regime;
  const antes = clone(lista);
  const afetadas = S.app.dinheiro.parcelas.filter((p) => dataFato(p) >= desde);
  const totalAntes = new Map(afetadas.map((p) => [p.id, calcParcela(p).calc.total]));
  // linhas que começam na data ou depois saem; a vigente na data termina na véspera
  for (let i = lista.length - 1; i >= 0; i--) if (lista[i].inicio >= desde) lista.splice(i, 1);
  const vig = regimeNaData(desde);
  if (vig) vig.fim = somarDias(desde, -1);
  lista.push({ id: 'rc' + Date.now().toString(36), regime, inicio: desde, fim: '', dados });
  lista.sort((a, b) => a.inicio.localeCompare(b.inicio));
  // parcelas já recebidas na nova vigência ganham o recálculo com a diferença
  afetadas.filter((p) => ['recebido', 'conciliado'].includes(p.situacao)).forEach((p) => {
    const depois = calcParcela(p).calc.total;
    if (depois !== totalAntes.get(p.id)) p.recalculoRegime = { em: HOJE, antes: totalAntes.get(p.id), depois, motivo: `Regime trocado para ${regimeNome.get(regime)} a partir de ${R.data(desde)}.` };
  });
  return { antes, afetadas: afetadas.length };
}

// Data do fato: o recebimento, ou a data prevista enquanto a parcela não chega.
const dataFato = (p) => (p.datas && p.datas.recebido) || p.previsto || HOJE;
function entradaImposto(p, rc, data) {
  const d = rc.dados || {};
  const comp = p.comprovante || {};
  return {
    regime: rc.regime, data, bruto: p.bruto, pagador: p.pagador || 'parte_pf',
    retido: { ir: comp.ir == null ? null : comp.ir, inss: comp.inss == null ? null : comp.inss },
    dados: { rbt12: d.rbt12, folha12: d.folha12, caixa: d.caixa },
    municipioChave: d.municipio || 'criciuma', inssOutraFonte: d.inss_outra_fonte || 0
  };
}
// Mudança fiscal aberta que atinge a parcela: o cálculo sai com "regra em revisão".
function revisaoDe(rc, data) {
  return S.app.fiscal.mudancas.find((m) => ['nova', 'em_analise'].includes(m.situacao) && m.atinge && m.atinge.regime === rc.regime && data >= m.atinge.desde) || null;
}
function calcParcela(p, params) {
  const data = dataFato(p);
  const rc = regimeNaData(data);
  if (!rc) return { data, rc: null, calc: { situacao: 'sem_regra', motivo: 'Sem regime da conta nesta data. Informe o regime em Minha conta.', itens: [], total: 0, usadas: [] }, revisao: null };
  const calc = IMP.calcular(entradaImposto(p, rc, data), params || S.app.fiscal.params);
  return { data, rc, calc, revisao: revisaoDe(rc, data) };
}
// Recálculo por mudança fiscal já aplicada: o cálculo antigo usa as regras sem as linhas novas.
function recalculoFiscal(p) {
  if (!p.recalculo) return null;
  const mud = S.app.fiscal.mudancas.find((m) => m.id === p.recalculo.mudanca);
  if (!mud) return null;
  const novas = mud.regras_novas || [];
  const antes = calcParcela(p, S.app.fiscal.params.filter((r) => !novas.includes(r.chave))).calc.total;
  const depois = calcParcela(p).calc.total;
  return { em: p.recalculo.em, antes, depois, motivo: mud.depois };
}

// ---------- números do topo: cada um abre a própria lista
function grupos() {
  const ps = S.app.dinheiro.parcelas;
  const mes = HOJE.slice(0, 7);
  return {
    areceber: ps.filter((p) => ['esperado', 'homologado', 'depositado'].includes(p.situacao)),
    liberado: ps.filter((p) => p.situacao === 'liberado'),
    recebidoMes: ps.filter((p) => ['recebido', 'conciliado'].includes(p.situacao) && dataFato(p).slice(0, 7) === mes),
    revisao: ps.filter((p) => !['recebido', 'conciliado'].includes(p.situacao) && calcParcela(p).revisao),
    recalculadas: ps.filter((p) => p.recalculo || p.recalculoRegime || p.recalculoMudanca)
  };
}
const somaBruto = (l) => l.reduce((s, p) => s + p.bruto, 0);
const TITULO_GRUPO = { areceber: 'A receber', liberado: 'Liberado para sacar', recebidoMes: 'Recebido em dezembro de 2026', revisao: 'Imposto com regra em revisão', recalculadas: 'Imposto recalculado' };

function telaDinheiro(ctx) {
  const Dn = S.app.dinheiro;
  const rcHoje = regimeNaData(HOJE);
  const G = grupos();
  const impMes = G.recebidoMes.reduce((s, p) => s + calcParcela(p).calc.total, 0);
  const cards = [
    cartaoNumero({ acao: 'dinheiro-lista', arg: 'areceber', n: somaBruto(G.areceber), moeda: true, rotulo: 'A receber', detalhe: plural(G.areceber.length, 'parcela', 'parcelas') }),
    cartaoNumero({ acao: 'dinheiro-lista', arg: 'liberado', n: somaBruto(G.liberado), moeda: true, rotulo: 'Liberado para sacar', detalhe: plural(G.liberado.length, 'parcela', 'parcelas'), estado: G.liberado.length ? 'vence_breve' : '' }),
    cartaoNumero({ acao: 'dinheiro-lista', arg: 'recebidoMes', n: somaBruto(G.recebidoMes), moeda: true, rotulo: 'Recebido em dezembro', detalhe: `Imposto calculado: ${R.moeda(impMes)}` }),
    cartaoNumero({ acao: 'dinheiro-lista', arg: 'revisao', n: G.revisao.length, rotulo: 'Imposto com regra em revisão', chave: 'revisao', estado: G.revisao.length ? 'vence_breve' : '' })
  ].join('');
  const lista = [['parcelas', 'Parcelas'], ['lancamentos', 'Lançamentos'], ['fechamento', 'Fechamento'], ['exemplos', 'Conferir o cálculo']];
  let conteudo;
  if (Dn.aba === 'parcelas') conteudo = dinParcelas(ctx);
  else if (Dn.aba === 'lancamentos') conteudo = dinLancamentos(ctx);
  else if (Dn.aba === 'fechamento') conteudo = dinFechamento();
  else conteudo = dinExemplos();
  return {
    cabeca: `<div class="tela-titulo tela-titulo-acao"><div><h1>Dinheiro</h1><p class="suave">Regime hoje: ${rcHoje ? `${esc(regimeNome.get(rcHoje.regime))}, desde ${R.data(rcHoje.inicio)}` : 'não informado'}. Regras fiscais, versão ${S.app.fiscal.versao}.</p></div>${botaoAjuda(9, 'imposto')}</div>
      ${abas(ctx, 'Partes do dinheiro', lista, Dn.aba, 'dinheiro-aba')}`,
    miolo: `${Dn.aba === 'parcelas' ? `<section aria-label="Resumo do dinheiro">${tituloSecao(9, 'numeros')}<div class="numeros numeros-moeda">${cards}</div></section>` : ''}${conteudo}`,
    pe: Dn.aba === 'parcelas' || Dn.aba === 'lancamentos' ? `<div class="barra-acoes"><div class="linha-acoes"><button type="button" class="btn btn-primario btn-peq" data-acao="lancar-recebimento">Lançar recebimento</button><button type="button" class="btn btn-secundario btn-peq" data-acao="despesa-nova">Lançar despesa</button></div></div>` : ''
  };
}
ACOES['dinheiro-aba'] = (k) => { S.app.dinheiro.aba = k; renderTudo(); };
ACOES['dinheiro-lista'] = (k) => abrirJanela({
  titulo: TITULO_GRUPO[k], largura: 'larga',
  view: () => {
    const l = grupos()[k];
    return l.length ? `<p class="suave tabular">${plural(l.length, 'parcela', 'parcelas')}, ${R.moeda(somaBruto(l))} brutos.</p><ul class="lista-linhas">${l.map(linhaParcela).join('')}</ul>` : semItens('Nenhuma parcela nesta lista.');
  }
});
function linhaParcela(p) {
  const c = calcParcela(p);
  const acao = p.situacao === 'liberado' ? `<button type="button" class="btn btn-primario btn-peq" data-acao="lancar-recebimento" data-arg="${p.id}">Lançar recebimento</button>` : '';
  const imp = c.calc.situacao === 'calculado' ? `Imposto ${['recebido', 'conciliado'].includes(p.situacao) ? '' : 'estimado '}${R.moeda(c.calc.total)}` : 'Imposto sem regra';
  return linhaLista({ titulo: `Perícia ${p.pericia}, ${esc(p.nome)}`, sub: `${R.moeda(p.bruto)}. ${['recebido', 'conciliado'].includes(p.situacao) ? 'Recebido em' : 'Previsto para'} ${R.data(dataFato(p))}. ${imp}.`,
    lado: `${chipCiclo(p.situacao)}${c.revisao ? chipEstado('vence_breve', 'Regra em revisão') : ''}${acao}<button type="button" class="btn btn-secundario btn-peq" data-acao="parcela-abrir" data-arg="${p.id}">Abrir</button>` });
}
function dinParcelas(ctx) {
  const Dn = S.app.dinheiro;
  const cfg = { chave: 'parcelas', busca: 'Perícia ou parcela', lista: [
    { id: 'situacao', rotulo: 'Situação', todos: 'Todas', opcoes: D.ciclo.map((c) => [c.id, c.nome]) },
    { id: 'pericia', rotulo: 'Perícia', todos: 'Todas', opcoes: [...new Set(Dn.parcelas.map((p) => p.pericia))].sort().map((x) => [x, 'Perícia ' + x]) }] };
  const vis = aplicarFiltros('parcelas', Dn.parcelas, { situacao: (p) => p.situacao, pericia: (p) => p.pericia }, (p) => `${p.pericia} ${p.nome} ${p.id}`);
  return `<section aria-label="Parcelas">${tituloSecao(9, 'parcelas')}${filtros(ctx, { ...cfg, total: Dn.parcelas.length, vistos: vis.length })}
    ${vis.length ? `<ul class="lista-linhas">${vis.map(linhaParcela).join('')}</ul>` : semItens('Nenhuma parcela com esse filtro.', '<button type="button" class="btn btn-secundario" data-acao="filtro-limpar" data-arg="parcelas">Limpar filtros</button>')}</section>`;
}

// ---------- parcela: ciclo, valores e imposto com memória, fonte e versão
ACOES['parcela-abrir'] = (id) => { const p = parcela(id); abrirJanela({ titulo: `Perícia ${p.pericia}, ${p.nome}`, largura: 'larga', sobre: true, view: () => parcelaView(id) }); };
function parcelaView(id) {
  const p = parcela(id);
  const idx = D.ciclo.findIndex((c) => c.id === p.situacao);
  const ciclo = `<ol class="ciclo">${D.ciclo.map((c, i) => `<li class="${i < idx ? 'feito' : ''} ${i === idx ? 'atual' : ''}"><span class="marco" aria-hidden="true"></span><span>${esc(c.nome)}</span><span class="suave tabular">${p.datas[c.id] ? R.data(p.datas[c.id]) : '-'}</span></li>`).join('')}</ol>`;
  const comp = p.comprovante;
  const valores = comp ? `<dl class="resumo dinheiro"><div><dt>Bruto</dt><dd class="tabular">${R.moeda(comp.bruto)}</dd></div>${['ir', 'inss', 'iss'].map((k) => `<div><dt>${k.toUpperCase()} retido</dt><dd class="tabular">${comp.nao_houve.includes(k) ? '<span class="suave">Não houve</span>' : R.moeda(comp[k] || 0)}</dd></div>`).join('')}<div><dt>Correção</dt><dd class="tabular">${comp.nao_houve.includes('correcao') ? '<span class="suave">Não houve</span>' : R.moeda(comp.correcao || 0)}</dd></div><div><dt>Líquido recebido</dt><dd class="tabular forte">${R.moeda(comp.liquido)}</dd></div><div><dt>Quem pagou</dt><dd>${esc(nomePagador(p.pagador))}</dd></div>${p.parceiro ? `<div><dt>Parceiro</dt><dd>${esc(p.parceiro.nome)}, ${esc(p.parceiro.percentual)}% do bruto: ${R.moeda(p.parceiro.valor)}</dd></div>` : ''}</dl>`
    : `<dl class="resumo dinheiro"><div><dt>Bruto</dt><dd class="tabular">${R.moeda(p.bruto)}</dd></div><div><dt>Previsto para</dt><dd class="tabular">${R.data(p.previsto)}</dd></div></dl>`;
  const acao = p.situacao === 'liberado' ? `<button type="button" class="btn btn-primario" data-acao="lancar-recebimento" data-arg="${p.id}">Lançar recebimento</button>`
    : p.situacao === 'recebido' ? `<button type="button" class="btn btn-primario" data-acao="conciliar" data-arg="${p.id}">Conciliar com o extrato</button>`
    : !['conciliado'].includes(p.situacao) ? `<button type="button" class="btn btn-secundario" data-acao="ciclo-avancar" data-arg="${p.id}">Marcar como ${esc(nomeCiclo(D.ciclo[idx + 1].id).toLowerCase())}</button>` : '';
  return `<div class="parcela-grade"><section><h3>Ciclo</h3>${ciclo}</section><section><h3>Valores</h3>${valores}</section></div>
    <section><div class="secao-topo"><h3>Imposto</h3>${botaoAjuda(9, 'imposto')}</div>${impostoView(p)}</section>
    ${acao ? `<div class="janela-acoes">${acao}</div>` : ''}`;
}
function fonteLinha(idr) {
  const r = S.app.fiscal.params.find((x) => x.id === idr);
  if (!r) return '';
  return `<li><span>${esc(r.ato)}, ${esc(r.artigo)}</span> <span class="suave">(${esc(r.chave)}, desde ${r.inicio ? R.data(r.inicio) : 'sempre'})</span> <a href="${esc(r.link)}" target="_blank" rel="noopener noreferrer">Ler a fonte</a></li>`;
}
function impostoView(p) {
  const c = calcParcela(p);
  if (!c.rc || c.calc.situacao !== 'calculado') return `<p class="alerta alerta-erro">${esc(c.calc.motivo)} O imposto desta parcela não é calculado até a regra ser conferida.</p>`;
  const recebida = ['recebido', 'conciliado'].includes(p.situacao);
  const cab = `<p>${recebida ? 'Calculado' : 'Estimado'} pela regra de ${esc(regimeNome.get(c.rc.regime))} em ${R.data(c.data)}${recebida ? ', data do recebimento' : ', data prevista'}. Regras fiscais, versão ${S.app.fiscal.versao}.${c.calc.anexo ? ` Anexo ${c.calc.anexo}.` : ''}</p>`;
  const rev = c.revisao ? `<p class="alerta alerta-aviso" role="status"><b>Regra em revisão.</b> ${esc(c.revisao.atinge.motivo)}</p>` : '';
  const rf = recalculoFiscal(p);
  const recs = [rf, p.recalculoRegime, p.recalculoMudanca].filter(Boolean).map((r) => `<div class="alerta alerta-info"><p><b>Recalculado em ${R.data(r.em)}.</b> ${esc(r.motivo)}</p><p class="tabular">Antes: ${R.moeda(r.antes)}. Depois: ${R.moeda(r.depois)}. Diferença: ${r.depois - r.antes > 0 ? '+' : ''}${R.moeda(r.depois - r.antes)}.</p></div>`).join('');
  const itens = c.calc.itens.map((it) => `<li class="imposto-item ${it.alerta ? 'com-alerta' : ''}"><details><summary><span>${esc(it.rotulo)}</span><span class="tabular ${it.soma ? 'forte' : 'suave'}">${it.valor == null ? 'Fora da conta' : R.moeda(it.valor)}</span></summary>
      <div class="memoria"><p class="rotulo-pequeno">Memória de cálculo</p><ul>${it.memoria.map((m) => `<li>${esc(m)}</li>`).join('')}</ul>${it.quem_paga ? `<p class="suave">${esc(it.quem_paga)}.</p>` : ''}
      ${it.fontes.length ? `<p class="rotulo-pequeno">Fonte</p><ul class="fontes">${it.fontes.map(fonteLinha).join('')}</ul>` : ''}</div></details></li>`).join('');
  return `${cab}${rev}${recs}<ul class="imposto-lista">${itens}</ul><p class="imposto-total"><span>Total na conta</span><span class="tabular forte">${R.moeda(c.calc.total)}</span></p>`;
}
ACOES['ciclo-avancar'] = (id) => {
  const p = parcela(id);
  const i = D.ciclo.findIndex((c) => c.id === p.situacao);
  const antes = clone(p);
  p.situacao = D.ciclo[i + 1].id;
  p.datas[p.situacao] = HOJE;
  renderTudo();
  avisar(`Perícia ${p.pericia}: ${nomeCiclo(p.situacao).toLowerCase()}.`, () => { Object.assign(p, antes); renderTudo(); });
};
ACOES.conciliar = (id) => {
  const p = parcela(id);
  p.situacao = 'conciliado'; p.datas.conciliado = HOJE;
  renderTudo();
  avisar(`Perícia ${p.pericia}: conciliada com o extrato.`, () => { p.situacao = 'recebido'; delete p.datas.conciliado; renderTudo(); });
};

// ---------- mês fechado: nada entra nem muda sem reabrir
const mesFechado = (data) => S.app.dinheiro.fechamentos.some((f) => f.mes === data.slice(0, 7) && f.situacao === 'fechado');

// ---------- Lançar recebimento: cada valor do comprovante, com "Não houve"
const ITENS_COMPROVANTE = [['ir', 'IR retido'], ['inss', 'INSS retido'], ['iss', 'ISS retido'], ['correcao', 'Correção da conta judicial']];
ACOES['lancar-recebimento'] = (id) => {
  const lib = S.app.dinheiro.parcelas.filter((p) => ['liberado', 'depositado'].includes(p.situacao));
  const p = id ? parcela(id) : lib[0];
  if (!p) { avisar('Nenhuma parcela liberada para lançar.'); return; }
  S.app.dinheiro.lanc = { parcela: p.id, data: HOJE, pagador: p.pagador || 'alvara', bruto: reaisCampo(p.bruto), valores: { ir: '', inss: '', iss: '', correcao: '' }, nao: {}, parceiro: '', percentual: '', erros: {} };
  abrirJanela({ titulo: 'Lançar recebimento', largura: 'media', sobre: true, view: lancarView });
};
function lancarConta() {
  const L_ = S.app.dinheiro.lanc;
  const v = (k) => (L_.nao[k] ? 0 : lerReais(L_.valores[k]));
  const bruto = lerReais(L_.bruto);
  const faltam = ITENS_COMPROVANTE.filter(([k]) => !L_.nao[k] && v(k) == null).map(([, n]) => n);
  const liquido = bruto == null ? null : bruto - (v('ir') || 0) - (v('inss') || 0) - (v('iss') || 0) + (v('correcao') || 0);
  const pct = L_.parceiro ? Number(String(L_.percentual).replace(',', '.')) : 0;
  const pctOk = !L_.parceiro || (pct > 0 && pct < 100);
  return { bruto, faltam, liquido, pct, pctOk, parteParceiro: bruto != null && L_.parceiro && pctOk ? Math.round(bruto * pct / 100) : 0 };
}
function lancarView() {
  const L_ = S.app.dinheiro.lanc;
  const ctx = criarCtx('jl');
  const opcoes = S.app.dinheiro.parcelas.filter((p) => ['liberado', 'depositado'].includes(p.situacao) || p.id === L_.parcela).map((p) => [p.id, `Perícia ${p.pericia}, ${p.nome}, ${R.moeda(p.bruto)}`]);
  const k = lancarConta();
  const fechado = mesFechado(L_.data || HOJE);
  const linhas = ITENS_COMPROVANTE.map(([id, nome]) => `<div class="campo-par"><div class="campo"><label for="jl-v-${id}">${esc(nome)}</label><div class="com-prefixo"><span class="prefixo" aria-hidden="true">R$</span><input id="jl-v-${id}" inputmode="decimal" value="${esc(L_.valores[id])}" ${L_.nao[id] ? 'disabled' : ''} data-campo="lanc.${id}"></div></div>
    <label class="check"><input type="checkbox" ${L_.nao[id] ? 'checked' : ''} data-mudar="lanc-nao" data-arg="${id}"><span>Não houve</span></label></div>`).join('');
  return `<form data-enviar="lancar-salvar" novalidate class="grade-form">
    ${campo(ctx, { nome: 'parcela', rotulo: 'Parcela', valor: L_.parcela, opcoes, attrs: 'data-mudar="lanc-campo" data-nome="parcela"', classe: 'largo' })}
    ${campo(ctx, { nome: 'data', rotulo: 'Data do recebimento', tipo: 'date', valor: L_.data, attrs: 'data-mudar="lanc-campo" data-nome="data"', erro: fechado ? 'Este mês está fechado. Reabra o mês em Fechamento para lançar.' : '' })}
    ${campo(ctx, { nome: 'pagador', rotulo: 'Quem pagou', valor: L_.pagador, opcoes: D.pagadores.map((p) => [p.id, p.nome]), dica: 'Define o imposto: a parte pessoa física não retém; a pessoa jurídica retém IR e INSS.', attrs: 'data-mudar="lanc-campo" data-nome="pagador"' })}
    ${campo(ctx, { nome: 'bruto', rotulo: 'Valor bruto do comprovante', valor: L_.bruto, prefixo: 'R$', attrs: 'data-campo="lanc.bruto" inputmode="decimal"' })}
    <fieldset class="campo largo"><legend>Valores do comprovante</legend><p class="campo-dica">Digite cada valor ou marque "Não houve". Nenhum campo fica em branco.</p>${linhas}</fieldset>
    <fieldset class="campo largo"><legend>Divide com parceiro?</legend><div class="grade-form">
      ${campo(ctx, { nome: 'parceiro', rotulo: 'Parceiro', valor: L_.parceiro, vazio: 'Não divide', opcoes: [['Escritório parceiro (fictício)', 'Escritório parceiro (fictício)'], ['Assistente de campo (fictício)', 'Assistente de campo (fictício)']], attrs: 'data-mudar="lanc-campo" data-nome="parceiro"' })}
      ${L_.parceiro ? campo(ctx, { nome: 'percentual', rotulo: 'Percentual do bruto para o parceiro', valor: L_.percentual, dica: 'Sem padrão: digite o percentual combinado nesta perícia, entre 1 e 99.', erro: L_.percentual && !k.pctOk ? 'Digite um percentual entre 1 e 99.' : '', attrs: 'data-campo="lanc.percentual" inputmode="decimal"' }) : ''}</div></fieldset>
    <p class="largo conta-linha tabular" aria-live="polite">${k.liquido == null ? 'Digite o valor bruto.' : `Líquido: ${R.moeda(k.liquido)}${k.parteParceiro ? `. Parte do parceiro (${String(k.pct).replace('.', ',')}% de ${R.moeda(k.bruto)}): ${R.moeda(k.parteParceiro)}` : ''}.`}</p>
    ${k.faltam.length ? `<p class="largo suave">Falta: ${esc(k.faltam.join(', '))}.</p>` : ''}
    <div class="janela-acoes largo"><button type="submit" class="btn btn-primario" ${k.faltam.length || k.bruto == null || !k.pctOk || (L_.parceiro && !L_.percentual) || fechado ? 'disabled' : ''}>Lançar recebimento</button></div></form>`;
}
ACOES['lanc-campo'] = (v, el) => { S.app.dinheiro.lanc[el.dataset.nome] = v; if (el.dataset.nome === 'parcela') S.app.dinheiro.lanc.bruto = reaisCampo(parcela(v).bruto); atualizarJanela(); };
ACOES['lanc-nao'] = (v, el) => { const L_ = S.app.dinheiro.lanc; L_.nao[el.dataset.arg] = v; if (v) L_.valores[el.dataset.arg] = ''; atualizarJanela(); };
CAMPOS['lanc.*'] = (el) => {
  const L_ = S.app.dinheiro.lanc;
  const k = el.dataset.campo.slice(5);
  if (k === 'bruto' || k === 'percentual') L_[k] = el.value; else L_.valores[k] = el.value;
  atualizarJanela();
};
ACOES['lancar-salvar'] = () => {
  const L_ = S.app.dinheiro.lanc;
  const k = lancarConta();
  if (k.faltam.length || k.bruto == null || !k.pctOk || mesFechado(L_.data)) return;
  const p = parcela(L_.parcela);
  const antes = clone(p);
  const v = (id) => (L_.nao[id] ? null : lerReais(L_.valores[id]));
  p.situacao = 'recebido';
  p.datas.recebido = L_.data;
  p.pagador = L_.pagador;
  p.comprovante = { bruto: k.bruto, ir: v('ir'), inss: v('inss'), iss: v('iss'), correcao: v('correcao') || 0, liquido: k.liquido, nao_houve: ITENS_COMPROVANTE.map(([id]) => id).filter((id) => L_.nao[id]) };
  if (L_.parceiro) p.parceiro = { nome: L_.parceiro, percentual: String(k.pct).replace('.', ','), valor: k.parteParceiro };
  fecharJanela();
  renderTudo();
  const c = calcParcela(p);
  avisar(`Recebimento lançado. Imposto calculado: ${R.moeda(c.calc.total)}.`, () => { Object.assign(p, antes); delete p.comprovante; if (antes.comprovante) p.comprovante = antes.comprovante; renderTudo(); });
};

// ---------- Lançamentos: recebimentos e despesas do mês
function dinLancamentos(ctx) {
  const Dn = S.app.dinheiro;
  const rec = Dn.parcelas.filter((p) => ['recebido', 'conciliado'].includes(p.situacao)).map((p) => ({ tipo: 'recebimento', data: dataFato(p), texto: `Perícia ${p.pericia}, ${p.nome}`, valor: p.comprovante ? p.comprovante.liquido : p.bruto, id: p.id }));
  const des = Dn.despesas.map((d) => ({ tipo: 'despesa', data: d.data, texto: d.descricao, valor: -d.valor, id: d.id }));
  const todos = rec.concat(des).sort((a, b) => b.data.localeCompare(a.data));
  const meses = [...new Set(todos.map((x) => x.data.slice(0, 7)))];
  const cfg = { chave: 'lancamentos', busca: null, lista: [{ id: 'mes', rotulo: 'Mês', opcoes: meses.map((m) => [m, nomeMes(m)]) }, { id: 'tipo', rotulo: 'Tipo', opcoes: [['recebimento', 'Recebimento'], ['despesa', 'Despesa']] }] };
  const vis = aplicarFiltros('lancamentos', todos, { mes: (x) => x.data.slice(0, 7), tipo: (x) => x.tipo });
  return `<section aria-label="Lançamentos">${tituloSecao(9, 'lancamentos')}${filtros(ctx, { ...cfg, total: todos.length, vistos: vis.length })}
    ${vis.length ? `<table class="tabela tabela-lista"><thead><tr><th scope="col">Data</th><th scope="col">Lançamento</th><th scope="col" class="num">Valor</th><th scope="col"><span class="so-leitor">Mês</span></th></tr></thead><tbody>${vis.map((x) => `<tr><td class="tabular" data-rotulo="Data">${R.data(x.data)}</td><td data-rotulo="Lançamento">${esc(x.texto)}</td><td class="num tabular" data-rotulo="Valor">${R.moeda(x.valor)}</td><td>${mesFechado(x.data) ? `<span class="chip chip-neutro">${icone('cadeado')}Mês fechado</span>` : (x.tipo === 'recebimento' ? `<button type="button" class="btn btn-texto btn-peq" data-acao="parcela-abrir" data-arg="${x.id}">Abrir</button>` : '')}</td></tr>`).join('')}</tbody></table>` : semItens('Nenhum lançamento com esse filtro.')}</section>`;
}
ACOES['despesa-nova'] = () => {
  S._despesa = { data: HOJE, descricao: '', pericia: '', valor: '' };
  abrirJanela({ titulo: 'Lançar despesa', largura: 'estreita', view: () => {
    const f = S._despesa; const ctx = criarCtx('jd'); const fechado = mesFechado(f.data);
    return `<form data-enviar="despesa-salvar" novalidate>${campo(ctx, { nome: 'data', rotulo: 'Data', tipo: 'date', valor: f.data, attrs: 'data-mudar="despesa-campo" data-nome="data"', erro: fechado ? 'Este mês está fechado. Reabra o mês em Fechamento para lançar.' : '' })}
      ${campo(ctx, { nome: 'descricao', rotulo: 'Descrição', valor: f.descricao, dica: 'Exemplo: Combustível da ida à vistoria.', attrs: 'data-campo="despesa.descricao"' })}
      ${campo(ctx, { nome: 'pericia', rotulo: 'Perícia', valor: f.pericia, vazio: 'Sem perícia', opcoes: S.app.pericias.map((p) => [p.id, 'Perícia ' + p.id]), attrs: 'data-mudar="despesa-campo" data-nome="pericia"' })}
      ${campo(ctx, { nome: 'valor', rotulo: 'Valor', valor: f.valor, prefixo: 'R$', attrs: 'data-campo="despesa.valor" inputmode="decimal"' })}
      <div class="janela-acoes"><button type="submit" class="btn btn-primario" ${fechado ? 'disabled' : ''}>Lançar despesa</button></div></form>`;
  } });
};
ACOES['despesa-campo'] = (v, el) => { S._despesa[el.dataset.nome] = v; atualizarJanela(); };
CAMPOS['despesa.*'] = (el) => { S._despesa[el.dataset.campo.slice(8)] = el.value; };
ACOES['despesa-salvar'] = () => {
  const f = S._despesa;
  const valor = lerReais(f.valor);
  if (!f.descricao.trim() || valor == null || mesFechado(f.data)) { avisar('Digite a descrição e o valor, no formato 186,40.'); return; }
  const lista = S.app.dinheiro.despesas;
  const nova = { id: 'D-' + (lista.length + 1), data: f.data, descricao: f.descricao.trim(), pericia: f.pericia, valor };
  lista.push(nova);
  fecharJanela(); renderTudo();
  avisar('Despesa lançada.', () => { lista.splice(lista.indexOf(nova), 1); renderTudo(); });
};

// ---------- Fechamento do mês: fechado leva cadeado; reabrir pede o motivo
function resumoMes(mes) {
  const Dn = S.app.dinheiro;
  const rec = Dn.parcelas.filter((p) => ['recebido', 'conciliado'].includes(p.situacao) && dataFato(p).slice(0, 7) === mes);
  const bruto = somaBruto(rec);
  const imposto = rec.reduce((s, p) => s + calcParcela(p).calc.total, 0);
  const despesas = Dn.despesas.filter((d) => d.data.slice(0, 7) === mes).reduce((s, d) => s + d.valor, 0);
  const pendentes = rec.filter((p) => p.situacao === 'recebido');
  return { rec, bruto, imposto, despesas, resultado: bruto - imposto - despesas, pendentes };
}
function dinFechamento() {
  const Dn = S.app.dinheiro;
  return `<section aria-label="Fechamento do mês">${tituloSecao(9, 'fechamento')}<ul class="lista-linhas">${[...Dn.fechamentos].reverse().map((f) => {
    const r = resumoMes(f.mes);
    const fechado = f.situacao === 'fechado';
    const linhaValores = `Recebido ${R.moeda(r.bruto)}, imposto ${R.moeda(r.imposto)}, despesas ${R.moeda(r.despesas)}. Resultado: ${R.moeda(r.resultado)}.`;
    const lado = fechado
      ? `<span class="chip chip-neutro">${icone('cadeado')}Fechado em ${R.data(f.em)}</span>${ehPerito() ? `<button type="button" class="btn btn-texto btn-peq" data-acao="mes-reabrir" data-arg="${f.mes}">Reabrir</button>` : ''}`
      : `<button type="button" class="btn btn-primario btn-peq" data-acao="mes-fechar" data-arg="${f.mes}" ${r.pendentes.length ? 'disabled' : ''}>Fechar o mês</button>`;
    return linhaLista({ titulo: esc(nomeMes(f.mes).replace(/^./, (c) => c.toUpperCase())), sub: `${linhaValores}${!fechado && r.pendentes.length ? ` Concilie antes de fechar: ${r.pendentes.map((p) => `Perícia ${p.pericia}`).join(', ')}.` : ''}${fechado ? ` Fechado por ${esc(f.por)}.` : ''}`, lado });
  }).join('')}</ul></section>`;
}
ACOES['mes-fechar'] = (mes) => {
  const f = S.app.dinheiro.fechamentos.find((x) => x.mes === mes);
  Object.assign(f, { situacao: 'fechado', em: HOJE, por: S.perfil === 'financeiro' ? 'Marina Costa Vieira' : D.perita.nome });
  renderTudo();
  avisar(`Mês de ${nomeMes(mes)} fechado.`, () => { f.situacao = 'aberto'; delete f.em; delete f.por; renderTudo(); });
};
ACOES['mes-reabrir'] = (mes) => abrirJanela({ titulo: `Reabrir ${nomeMes(mes)}`, largura: 'estreita', html: `<form data-enviar="mes-reabrir-ok" data-arg="${mes}" novalidate><div class="campo"><label for="motivo-reabrir">Motivo</label><textarea id="motivo-reabrir" rows="3" autofocus></textarea><p class="campo-dica">Fica na trilha. Exemplo: comprovante do TJSC chegou com valor diferente.</p></div><div class="janela-acoes"><button type="submit" class="btn btn-primario">Reabrir o mês</button></div></form>` });
ACOES['mes-reabrir-ok'] = (mes) => {
  const motivo = $('#motivo-reabrir').value.trim();
  if (motivo.length < 5) { $('#motivo-reabrir').setAttribute('aria-invalid', 'true'); $('#motivo-reabrir').focus(); return; }
  const f = S.app.dinheiro.fechamentos.find((x) => x.mes === mes);
  f.situacao = 'aberto'; f.motivo = motivo;
  fecharJanela(); renderTudo(); avisar(`Mês de ${nomeMes(mes)} reaberto. O motivo ficou na trilha.`);
};

// ---------- Conferir o cálculo: os exemplos A, B1, B2 e C refeitos pelo mesmo cálculo das parcelas
function calcularExemplo(x, params) {
  const P_ = params || S.app.fiscal.params;
  const somas = {}; let total = 0; let anexo = null; const memoria = [];
  for (const parc of x.parcelas) {
    const e = { regime: x.regime, data: parc.data, bruto: parc.bruto, pagador: x.pagador || 'parte_pf', retido: {}, dados: x.dados || {}, municipioChave: x.municipio, inssOutraFonte: 0 };
    const c = IMP.calcular(e, P_);
    if (c.situacao !== 'calculado') return { erro: c.motivo };
    c.itens.forEach((it) => { if (it.soma) somas[it.id] = (somas[it.id] || 0) + (it.valor || 0); });
    total += c.total; anexo = c.anexo || anexo;
    memoria.push(`${R.data(parc.data)}: ${R.moeda(parc.bruto)} dá ${R.moeda(c.total)} de imposto.`);
  }
  return { somas, total, anexo, memoria };
}
function confereExemplo(x, r) {
  const e = x.esperado;
  const pares = [];
  if (e.ir != null) pares.push(['IR', e.ir, r.somas.ir]);
  if (e.inss != null) pares.push(['INSS', e.inss, r.somas.inss]);
  if (e.das != null) pares.push(['DAS', e.das, r.somas.das]);
  if (e.total != null) pares.push(['Total', e.total, r.total]);
  if (e.anexo) pares.push(['Anexo', e.anexo, r.anexo]);
  return pares;
}
function dinExemplos() {
  const linhas = D.exemplos_imposto.map((x) => {
    const r = calcularExemplo(x);
    if (r.erro) return `<li class="exemplo"><h3>${esc(x.titulo)}</h3><p class="alerta alerta-erro">${esc(r.erro)}</p></li>`;
    const pares = confereExemplo(x, r);
    const ok = pares.every(([, a, b]) => a === b);
    return `<li class="exemplo"><div class="secao-topo"><h3>${esc(x.titulo)}</h3>${chipEstado(ok ? 'concluido' : 'vencido', ok ? 'Confere' : 'Não confere')}</div>
      <table class="tabela"><thead><tr><th scope="col">Medida</th><th scope="col" class="num">Esperado</th><th scope="col" class="num">Calculado</th></tr></thead><tbody>${pares.map(([n, a, b]) => `<tr><td>${esc(n)}</td><td class="num tabular">${typeof a === 'number' ? R.moeda(a) : esc(a)}</td><td class="num tabular">${typeof b === 'number' ? R.moeda(b) : esc(b)}</td></tr>`).join('')}</tbody></table>
      <ul class="suave">${r.memoria.map((m) => `<li>${esc(m)}</li>`).join('')}</ul></li>`;
  }).join('');
  return `<section aria-label="Conferir o cálculo">${tituloSecao(9, 'exemplos')}<p class="suave">Valores esperados conferidos por um segundo cálculo, feito à parte da plataforma. Regras fiscais, versão ${S.app.fiscal.versao}.</p><ul class="exemplos">${linhas}</ul></section>`;
}
