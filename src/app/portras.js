// src/app/portras.js
// POR TRÁS DESTA TELA: até 5 caixas, sempre na mesma ordem e cor (Tribunal, Regras e cálculos, Banco, Avisos, Tela).
// Cada caixa diz em poucas palavras o que acontece neste passo; a camada que não participa fica apagada.
// Clicar na caixa abre a janela com a explicação, as tabelas e os passos vizinhos. Também o cartão do passo sem tela.
'use strict';

const camadaPorId = new Map(M.fluxo.camadas.map((c) => [c.id, c]));
const ICONE_CAMADA = { tribunal: 'tribunais', regras: 'painel', banco: 'leitor', avisos: 'avisos', tela: 'tela' };

function renderPorTras() {
  const p = passoPorId.get(S.passoAtual);
  const lista = $('#portras-lista');
  lista.classList.toggle('acendendo', !!S._animarPorTras && !reduzMovimento());
  S._animarPorTras = false;
  lista.innerHTML = M.fluxo.camadas.map((c, i) => {
    const t = p.por_tras[c.id];
    const cab = `<span class="pt-ico" aria-hidden="true">${icone(ICONE_CAMADA[c.id])}</span><span class="pt-nome"><span class="pt-longo">${esc(c.nome)}</span><span class="pt-curto" aria-hidden="true">${esc(c.nome.split(' ')[0])}</span></span>`;
    if (!t) return `<li class="pt-caixa camada-${c.id} apagada" style="--i:${i}"><div class="pt-conteudo">${cab}<span class="pt-texto">Não participa deste passo</span></div></li>`;
    return `<li class="pt-caixa camada-${c.id}" style="--i:${i}"><button type="button" class="pt-conteudo" data-acao="portras" data-arg="${c.id}" aria-haspopup="dialog">${cab}<span class="pt-texto">${esc(t)}</span></button></li>`;
  }).join('');
}

// Janela de uma camada: o que é, o que faz neste passo, como funciona, tabelas e passos vizinhos, com links.
ACOES.portras = (id) => {
  const c = camadaPorId.get(id);
  abrirJanela({ titulo: `Por trás de ${infoPasso().nome}: ${c.nome}`, largura: 'media', view: () => porTrasView(id) });
};
function porTrasView(id) {
  const c = camadaPorId.get(id);
  const p = passoPorId.get(S.passoAtual);
  const e = p.explicacao;
  const tabelas = (lista) => (lista.length ? lista.map((t) => `<button type="button" class="chip chip-link" data-acao="tabela-abrir" data-arg="${esc(t)}"><code>${esc(t)}</code></button>`).join(' ') : '<span class="suave">Nenhuma</span>');
  const vem = M.fluxo.ligacoes.filter(([, b]) => b === p.id).map(([a]) => passoPorId.get(a));
  const vai = M.fluxo.ligacoes.filter(([a]) => a === p.id).map(([, b]) => passoPorId.get(b));
  const ligar = (lista) => (lista.length ? lista.map((x) => `<button type="button" class="chip chip-link camada-borda-${camadaDoPasso(x)}" data-acao="ir-passo" data-arg="${x.id}">${esc(x.nome)}</button>`).join(' ') : '<span class="suave">Nenhum</span>');
  const outros = M.fluxo.passos.filter((x) => x.id !== p.id && x.capitulo === p.capitulo && x.por_tras[id]);
  return `<p class="pt-janela-camada camada-${id}"><span class="pt-ico" aria-hidden="true">${icone(ICONE_CAMADA[id])}</span><span><b>${esc(c.nome_longo)}.</b> ${esc(c.o_que_e)}</span></p>
    <h3>Neste passo</h3><p class="pt-janela-texto">${esc(p.por_tras[id])}.</p>
    ${e ? `<dl class="resumo"><div><dt>O que acontece</dt><dd>${esc(e.o_que_faz)}</dd></div><div><dt>Quando</dt><dd>${esc(e.quando_roda)}</dd></div><div><dt>Se falhar</dt><dd>${esc(e.se_falhar)}</dd></div></dl>` : ''}
    <h3>Tabelas que lê</h3><p>${tabelas(p.le)}</p>
    <h3>Tabelas que grava</h3><p>${tabelas(p.grava)}</p>
    <h3>Vem de</h3><p>${ligar(vem)}</p>
    <h3>Segue para</h3><p>${ligar(vai)}</p>
    ${outros.length ? `<h3>${esc(c.nome)} em outros passos de ${esc(capituloPorId.get(p.capitulo).nome)}</h3><ul class="lista-simples">${outros.map((x) => `<li><button type="button" class="btn-link" data-acao="ir-passo" data-arg="${x.id}">${esc(x.nome)}</button>: ${esc(x.por_tras[id])}.</li>`).join('')}</ul>` : ''}`;
}
const camadaDaFaixa = new Map(M.fluxo.camadas.flatMap((c) => c.faixas.map((f) => [f, c.id])));
const camadaDoPasso = (p) => camadaDaFaixa.get(p.faixa);

// ---------- passo sem tela: o lugar da tela mostra o que acontece, quando e o que a pessoa percebe
function cartaoPasso(p) {
  const e = p.explicacao;
  const t = telaPorNumero.get(p.percebe_em);
  return `<article class="cartao-passo ${S._entrando && !reduzMovimento() && !document.startViewTransition ? 'entrando' : ''}" aria-label="O que acontece no passo ${esc(p.nome)}">
    <p class="cp-tipo">${icone('sozinho')}<span>Acontece sozinho, sem tela</span></p>
    <h2 class="cp-nome">${esc(p.nome)}</h2>
    <dl class="explicacao">
      <div><dt>O que acontece</dt><dd>${esc(e.o_que_faz)}</dd></div>
      <div><dt>Quando</dt><dd>${esc(e.quando_roda)}</dd></div>
      <div class="percebe"><dt>O que a pessoa percebe</dt><dd>${esc(p.por_tras.tela || '')}${p.por_tras.tela ? '.' : ''} <button type="button" class="btn-link" data-acao="ir-tela" data-arg="${t.numero}">Ver a tela ${t.numero}, ${esc(t.nome)}</button></dd></div>
    </dl></article>`;
}
