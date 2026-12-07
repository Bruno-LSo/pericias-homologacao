// src/app/tecnica.js
// Parte técnica em janela: tabelas, ecossistema, integração, perfis e telas, lista de telas, o que falta decidir e a identidade visual.
// Também a lista de telas e o guia de 3 passos.
'use strict';

const B = M.banco;
const E = M.ecossistema;
const passosDaTabela = (nome) => M.fluxo.passos.filter((p) => (p.le || []).includes(nome) || (p.grava || []).includes(nome));

ACOES.tecnica = (aba) => {
  S._tec = { aba: aba || S._tec?.aba || 'tabelas', busca: S._tec?.busca || '' };
  abrirJanela({ titulo: 'Parte técnica', largura: 'grande', view: tecnicaView });
};
function tecnicaView() {
  const T = S._tec;
  const lista = [['tabelas', 'Tabelas'], ['ecossistema', 'Ecossistema'], ['integracao', 'Integração'], ['perfis', 'Perfis e telas'], ['telas', 'Lista de telas'], ['falta', 'O que falta decidir'], ['identidade', 'Identidade visual']];
  const ctx = criarCtx('tec');
  const corpo = { tabelas: tecTabelas, ecossistema: tecEcossistema, integracao: tecIntegracao, perfis: tecPerfis, telas: listaTelasView, falta: tecFalta, identidade: tecIdentidade }[T.aba]();
  return `<div class="tec">${abas(ctx, 'Parte técnica', lista, T.aba, 'tecnica-aba')}<div class="tec-corpo" data-rola="tec">${corpo}</div></div>`;
}
ACOES['tecnica-aba'] = (k) => { S._tec.aba = k; atualizarJanela(); const c = $('[data-rola="tec"]'); if (c) c.scrollTop = 0; };

function tecTabelas() {
  const q = S._tec.busca.trim().toLowerCase();
  const tabs = B.tabelas.filter((t) => !q || `${t.nome} ${t.para_que} ${t.campos}`.toLowerCase().includes(q));
  const grupos = B.grupos.map((g) => {
    const l = tabs.filter((t) => t.grupo === g.id);
    if (!l.length) return '';
    return `<section class="tec-grupo"><h3>${esc(g.nome)} <span class="suave tabular">${l.length}</span></h3><ul class="tec-tabelas">${l.map((t) => `<li><button type="button" class="tec-tabela" data-acao="tabela-abrir" data-arg="${esc(t.nome)}"><code>${esc(t.nome)}</code><span>${esc(t.para_que)}</span></button></li>`).join('')}</ul></section>`;
  }).join('');
  return `<div class="tec-topo"><label class="filtro-busca"><span class="so-leitor">Buscar tabela</span><input type="search" id="tec-busca" value="${esc(S._tec.busca)}" placeholder="Buscar tabela ou campo" data-campo="tec.busca" autocomplete="off"></label>
    <span class="filtros-contagem tabular">${q ? `<b>${tabs.length} de ${B.tabelas.length}</b>` : plural(B.tabelas.length, 'tabela', 'tabelas')}</span></div>
    <ul class="lista-marcada suave">${B.regras_gerais.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>${grupos || semItens('Nenhuma tabela com essa busca.')}`;
}
CAMPOS['tec.busca'] = (el) => { S._tec.busca = el.value; atualizarJanela(); };
ACOES['tabela-abrir'] = (nome) => {
  const t = B.tabelas.find((x) => x.nome === nome);
  if (!t) { avisar(`Tabela ${nome} sem descrição no modelo.`); return; }
  const passos = passosDaTabela(nome);
  const telas = [...new Set(passos.map((p) => p.tela).filter(Boolean))];
  abrirJanela({ titulo: `Tabela ${nome}`, largura: 'media', sobre: true, html: `<dl class="resumo"><div><dt>Para que serve</dt><dd>${esc(t.para_que)}</dd></div><div><dt>Campos</dt><dd>${esc(t.campos)}</dd></div><div><dt>Quem lê</dt><dd>${esc(t.le)}</dd></div><div><dt>Quem grava</dt><dd>${esc(t.grava)}</dd></div></dl>
    <h3>Passos do fluxo</h3><p>${passos.length ? passos.map((p) => `<button type="button" class="chip chip-link" data-acao="ir-passo" data-arg="${p.id}">${esc(p.nome)}</button>`).join(' ') : '<span class="suave">Nenhum passo usa esta tabela.</span>'}</p>
    <h3>Telas</h3><p>${telas.length ? telas.map((n) => `<button type="button" class="chip chip-link" data-acao="ir-tela" data-arg="${n}">Tela ${n}, ${esc(telaPorNumero.get(n).nome)}</button>`).join(' ') : '<span class="suave">Nenhuma tela.</span>'}</p>` });
};

// Ecossistema: serviços por grupo, em colunas na ordem do caminho do dado; as ligações ficam escritas em cada serviço.
function tecEcossistema() {
  const grupos = [...new Set(E.servicos.map((s) => s.grupo))];
  const nome = (id) => (E.servicos.find((s) => s.id === id) || { nome: id }).nome;
  const NOME_GRUPO = { fora: 'De fora', plataforma: 'Plataforma', loja: 'Lojas', contrato: 'Contratos' };
  return `<p>${esc(E.regra_custo)}</p><div class="eco">${grupos.map((g) => `<section class="eco-coluna"><h3>${esc(NOME_GRUPO[g] || g)}</h3>${E.servicos.filter((s) => s.grupo === g).map((s) => {
    const vai = E.ligacoes.filter(([a]) => a === s.id).map(([, b]) => nome(b));
    return `<article class="eco-servico"><h4>${esc(s.nome)}</h4><p class="suave">${esc(s.peca)}</p><p>${esc(s.o_que_faz)}</p><p class="suave">${esc(s.situacao)}. ${esc(s.custo)}.</p>${vai.length ? `<p class="eco-liga">${icone('seta')} ${esc(vai.join(', '))}</p>` : ''}</article>`;
  }).join('')}</section>`).join('')}</div>`;
}
function tecIntegracao() {
  return `<p>${esc(E.decisao_integracao)}</p><p>${esc(E.decisao_autenticador)}</p>
    <table class="tabela tabela-lista"><thead><tr><th scope="col">Opção</th><th scope="col">O que entrega</th><th scope="col">Limite</th><th scope="col">Situação</th></tr></thead><tbody>${E.integracoes.map((i) => `<tr><th scope="row">${esc(i.opcao)}</th><td data-rotulo="Entrega">${esc(i.entrega)}</td><td data-rotulo="Limite">${esc(i.limite)}</td><td data-rotulo="Situação">${esc(i.situacao)}</td></tr>`).join('')}</tbody></table>
    <h3>Camadas de leitura</h3><ol class="lista-marcada">${E.camadas_leitura.map((c) => `<li>${esc(c)}</li>`).join('')}</ol><p class="suave">${esc(E.ordem_leitores)}</p>
    <h3>Avisos</h3><table class="tabela tabela-lista"><thead><tr><th scope="col">Evento</th><th scope="col">Quando</th><th scope="col">Para</th><th scope="col">Canal</th></tr></thead><tbody>${E.avisos.map((a) => `<tr><th scope="row">${esc(a.evento)}</th><td data-rotulo="Quando">${esc(a.quando)}</td><td data-rotulo="Para">${esc(a.para)}</td><td data-rotulo="Canal">${esc(a.canal)}</td></tr>`).join('')}</tbody></table>`;
}
function tecPerfis() {
  return `<p class="suave">Cada perfil vê só as próprias telas. Toque numa tela para abrir.</p><table class="tabela matriz"><thead><tr><th scope="col">Tela</th>${P.perfis.map((p) => `<th scope="col" class="centro">${esc(p.nome)}</th>`).join('')}</tr></thead><tbody>
    ${M.telas.map((t) => `<tr><th scope="row"><button type="button" class="btn-link" data-acao="ir-tela" data-arg="${t.numero}">${t.numero}. ${esc(t.nome)}</button></th>${P.perfis.map((p) => `<td class="centro">${t.perfis.includes(p.id) ? icone('ok', 'Vê') : '<span class="so-leitor">Não vê</span><span aria-hidden="true">-</span>'}</td>`).join('')}</tr>`).join('')}</tbody></table>
    <ul class="lista-linhas">${P.perfis.map((p) => linhaLista({ titulo: esc(p.nome), sub: `${p.quem === p.nome ? "" : esc(p.quem) + ". "}Vê: ${esc(p.ve)}. Não vê: ${esc(p.nao_ve)}.` })).join('')}</ul>`;
}
function tecFalta() {
  return `<ul class="lista-linhas">${E.falta_decidir.map((f) => linhaLista({ titulo: esc(f.item), sub: esc(f.por_que), lado: chip(`Decide: ${f.quem}`) })).join('')}</ul>`;
}

// ---------- lista de telas com a situação de cada uma
// Identidade visual: lida de modelo/identidade.json, a mesma fonte do bloco "Identidade" do estilo. Base do design system da conta.
function tecIdentidade() {
  const I = M.identidade;
  const amostra = (v) => `<span class="amostra-cor" style="background:${esc(v)}" aria-hidden="true"></span><code>${esc(v)}</code>`;
  const cores = I.cores.map((c) => `<tr><td data-rotulo="Papel">${esc(c.papel)}</td><td data-rotulo="Variável"><code>${esc(c.var)}</code></td><td data-rotulo="Claro" class="tabular">${amostra(c.claro)}</td><td data-rotulo="Escuro" class="tabular">${amostra(c.escuro)}</td></tr>`).join('');
  const simbolo = [16, 32, 64].map((s) => `<span class="marca-simbolo" style="width:${s}px;height:${s}px" aria-hidden="true"></span>`).join('');
  return `<section class="tec-grupo"><h3>Caráter</h3><p>${esc(I.carater)}</p></section>
    <section class="tec-grupo"><h3>Símbolo e nome</h3><div class="ident-simbolo"><div class="ident-simbolo-amostra">${simbolo}<span class="forte">${esc(I.nome)}</span></div><p>${esc(I.simbolo)}</p></div></section>
    <section class="tec-grupo"><h3>Cores, nos 2 temas</h3><table class="tabela tabela-lista ident-cores"><thead><tr><th scope="col">Papel</th><th scope="col">Variável</th><th scope="col">Tema claro</th><th scope="col">Tema escuro</th></tr></thead><tbody>${cores}</tbody></table></section>
    <section class="tec-grupo"><h3>Fonte</h3><p><b>${esc(I.fonte.familia)}</b>, licença ${esc(I.fonte.licenca)}. Pesos ${I.fonte.pesos.join(', ')}. ${esc(I.fonte.numeros)}</p>
      <p class="ident-pesos">${I.fonte.pesos.map((w) => `<span style="font-weight:${w}">Perícia 037, R$ 4.380,00, 08/12/2026 (${w})</span>`).join('')}</p>
      <ul class="lista-marcada">${I.tamanhos.map((x) => `<li>${esc(x.uso)}: ${esc(x.px)} px</li>`).join('')}</ul></section>
    <section class="tec-grupo"><h3>Forma</h3><p>${esc(I.forma)}</p><ul class="lista-marcada">${I.comuns.map((c) => `<li><code>${esc(c.var)}</code>: ${esc(c.valor)}. ${esc(c.papel)}.</li>`).join('')}</ul></section>
    <section class="tec-grupo"><h3>Efeitos</h3><ul class="lista-marcada">${I.efeitos.map((e) => `<li>${esc(e)}</li>`).join('')}</ul></section>`;
}
ACOES['lista-telas'] = () => abrirJanela({ titulo: 'Lista de telas', largura: 'larga', view: listaTelasView });
function listaTelasView() {
  const vistas = M.telas.filter((t) => S.vistas['tela-' + t.numero]).length;
  return `<p class="tabular"><b>${vistas} de ${M.telas.length}</b> telas vistas neste navegador.</p><ul class="lista-linhas">${M.telas.map((t) => {
    const dec = decisaoDe({ tipo: 'tela', id: String(t.numero) });
    const visto = !!S.vistas['tela-' + t.numero];
    return linhaLista({ titulo: `<button type="button" class="btn-link" data-acao="ir-tela" data-arg="${t.numero}">Tela ${t.numero}, ${esc(t.nome)}</button>`, sub: `${esc(t.descricao)} Perfis: ${esc(t.perfis.map((p) => perfilPorId.get(p).nome).join(', '))}.`,
      lado: `${chip('Pronta para testar')}${visto ? chipEstado('concluido', 'Vista') : chip('Não vista')}${dec ? `<span class="chip ${dec.tipo === 'aprovo' ? 'decisao-aprovo' : 'decisao-ajuste'}">${esc(NOME_TIPO[dec.tipo])}</span>` : ''}` });
  }).join('')}</ul>`;
}

// ---------- guia de 3 passos: abre na primeira visita e pelo "Guia" em "Mais"
ACOES.guia = () => { S._guia = 0; abrirJanela({ titulo: 'Guia', largura: 'media', view: guiaView, aoFechar: () => { S.guiaVisto = true; guardar(); } }); };
function guiaView() {
  const i = S._guia;
  const g = P.guia[i];
  const esquema = g.esquema ? `<div class="guia-esquema" aria-hidden="true"><span class="ge-topo">Homologação</span><span class="ge-caminho">Caminho</span><span class="ge-mesa">Tela do produto<em>Homologar</em></span><span class="ge-portras">Por trás desta tela</span></div>` : '';
  return `<div class="guia"><p class="rotulo-pequeno">Passo ${i + 1} de ${P.guia.length}</p><h3>${esc(g.titulo)}</h3>${esquema}<p>${esc(g.texto)}</p>
    <div class="passos-pontos" aria-hidden="true">${P.guia.map((x, k) => `<span class="passo-ponto ${k < i ? 'feito' : ''}" ${k === i ? 'aria-current="step"' : ''}></span>`).join('')}</div>
    <div class="janela-acoes">${i > 0 ? '<button type="button" class="btn btn-texto" data-acao="guia-passo" data-arg="-1">Voltar</button>' : '<button type="button" class="btn btn-texto" data-acao="fechar">Pular o guia</button>'}
    ${i < P.guia.length - 1 ? '<button type="button" class="btn btn-primario" data-acao="guia-passo" data-arg="1">Seguir</button>' : '<button type="button" class="btn btn-primario" data-acao="fechar">Começar</button>'}</div></div>`;
}
ACOES['guia-passo'] = (k) => { S._guia = Math.min(P.guia.length - 1, Math.max(0, S._guia + Number(k))); atualizarJanela(); };
