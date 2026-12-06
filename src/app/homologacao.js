// src/app/homologacao.js
// "Aprovo", "Pedir ajuste" e observação por tela e por passo. Fica só no navegador de quem usa.
'use strict';

function alvosHomologacao() {
  const alvos = [];
  const n = telaDaRota();
  if (n) alvos.push({ chave: 'tela-' + n, nome: `Tela ${n}, ${telaPorNumero.get(n).nome}` });
  if (S.rota.tipo === 'passo') alvos.push({ chave: 'passo-' + S.rota.id, nome: `Passo ${passoPorId.get(S.rota.id).nome}` });
  return alvos;
}

function renderHomologacao() {
  const caixa = $('#homolog');
  const a = document.activeElement;
  const foco = a && a.closest('#homolog') && a.dataset.obs ? { chave: a.dataset.obs, ini: a.selectionStart, fim: a.selectionEnd } : null;
  const n = telaDaRota();
  const estados = [['normal', 'Normal'], ['carregando', 'Carregando'], ['vazio', 'Vazio'], ['erro', 'Erro'], ['sem_permissao', 'Sem permissão']];
  const blocos = alvosHomologacao().map(({ chave, nome }) => {
    const h = S.homolog[chave] || {};
    return `<div class="homolog-bloco">
      <p class="homolog-nome">${esc(nome)}</p>
      <div class="seg" role="group" aria-label="Decisão sobre ${esc(nome)}">
        <button type="button" class="btn btn-seg decisao-aprovo" data-acao="homolog-decidir" data-arg="${chave}|aprovo" aria-pressed="${h.decisao === 'aprovo'}">Aprovo</button>
        <button type="button" class="btn btn-seg decisao-ajuste" data-acao="homolog-decidir" data-arg="${chave}|ajuste" aria-pressed="${h.decisao === 'ajuste'}">Pedir ajuste</button>
      </div>
      <label class="homolog-obs"><span class="so-leitor">Observação sobre ${esc(nome)}</span>
        <textarea rows="1" data-obs="${chave}" placeholder="Observação (opcional)">${esc(h.obs || '')}</textarea></label>
    </div>`;
  }).join('');
  const seletor = n ? `<label class="homolog-estado"><span>Estado da tela</span><select data-mudar="homolog-estado">${estados.map(([v, t]) => `<option value="${v}" ${S.estadoTela === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>` : '';
  caixa.innerHTML = `<h2 class="so-leitor">Homologação</h2>${blocos}${seletor}`;
  if (foco) {
    const t = $(`#homolog [data-obs="${foco.chave}"]`);
    if (t) { t.focus(); try { t.setSelectionRange(foco.ini, foco.fim); } catch (e) { /* sem cursor */ } }
  }
}
function ligarHomologacao() {
  $('#homolog').addEventListener('input', (e) => {
    const t = e.target.closest('[data-obs]');
    if (!t) return;
    const h = S.homolog[t.dataset.obs] = S.homolog[t.dataset.obs] || {};
    h.obs = t.value;
    guardar();
  });
}
ACOES['homolog-decidir'] = (arg) => {
  const [chave, decisao] = arg.split('|');
  const h = S.homolog[chave] = S.homolog[chave] || {};
  h.decisao = h.decisao === decisao ? undefined : decisao;
  guardar();
  renderHomologacao();
  if (h.decisao === 'ajuste') { const t = $(`#homolog [data-obs="${chave}"]`); t && t.focus(); }
};
ACOES['homolog-estado'] = (v) => { S.estadoTela = v; renderTudo(); };

function abrirListaTelas() {
  abrirJanela({ titulo: 'Lista de telas', largura: 'larga', view: listaTelasView });
}
function listaTelasView() {
  const vistas = M.telas.filter((t) => S.vistas['tela-' + t.numero]).length;
  const linhas = M.telas.map((t) => {
    const h = S.homolog['tela-' + t.numero] || {};
    const visto = !!S.vistas['tela-' + t.numero];
    const decisao = h.decisao === 'aprovo' ? '<span class="chip decisao-aprovo">Aprovo</span>' : h.decisao === 'ajuste' ? '<span class="chip decisao-ajuste">Pedir ajuste</span>' : '';
    const perfis = t.perfis.map((p) => perfilPorId.get(p).nome).join(', ');
    return `<li class="linha-lista"><div class="linha-texto"><p class="forte"><button type="button" class="btn-link" data-acao="ir-tela" data-arg="${t.numero}">Tela ${t.numero}, ${esc(t.nome)}</button></p>
      <p class="suave">${esc(t.descricao)}</p><p class="suave">Perfis: ${esc(perfis)}</p></div>
      <div class="linha-lado">${t.parte === 2 ? '<span class="chip chip-neutro">Em desenho</span>' : '<span class="chip chip-neutro">Pronta para testar</span>'}${visto ? chipEstado('concluido', 'Vista') : '<span class="chip chip-neutro">Não vista</span>'}${decisao}</div></li>`;
  }).join('');
  return `<p class="contagem"><b class="tabular">${vistas} de ${M.telas.length}</b> telas vistas. As observações ficam só neste navegador.</p><ul class="lista-linhas">${linhas}</ul>`;
}

function textoObservacoes() {
  const vistas = M.telas.filter((t) => S.vistas['tela-' + t.numero]).length;
  const linhas = [];
  const nomeDe = (chave) => {
    if (chave.startsWith('tela-')) { const t = telaPorNumero.get(Number(chave.slice(5))); return t ? `Tela ${t.numero}, ${t.nome}` : null; }
    const p = passoPorId.get(chave.slice(6)); return p ? `Passo ${p.nome}` : null;
  };
  const ordem = M.telas.map((t) => 'tela-' + t.numero).concat(ORDEM_PASSOS.map((id) => 'passo-' + id));
  ordem.forEach((chave) => {
    const h = S.homolog[chave];
    if (!h || (!h.decisao && !(h.obs || '').trim())) return;
    const nome = nomeDe(chave);
    if (!nome) return;
    const dec = h.decisao === 'aprovo' ? 'Aprovo.' : h.decisao === 'ajuste' ? 'Pedir ajuste.' : 'Sem decisão.';
    linhas.push(`${nome}: ${dec}${(h.obs || '').trim() ? ' Observação: ' + h.obs.trim() : ''}`);
  });
  return [`Homologação da ${P.nome}, versão ${P.versao} de ${P.data}.`, `Telas vistas: ${vistas} de ${M.telas.length}.`, '',
    ...(linhas.length ? linhas : ['Nenhuma observação ainda.'])].join('\n');
}
async function copiarObservacoes() {
  const texto = textoObservacoes();
  let ok = false;
  try { await navigator.clipboard.writeText(texto); ok = true; } catch (e) {
    const t = document.createElement('textarea');
    t.value = texto; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.opacity = '0';
    document.body.appendChild(t); t.select();
    try { ok = document.execCommand('copy'); } catch (e2) { ok = false; }
    t.remove();
  }
  if (ok) avisar('Observações copiadas. Cole na mensagem.');
  else abrirJanela({ titulo: 'Minhas observações', largura: 'media', html: `<p>Selecione o texto e copie.</p><textarea class="texto-copiar" rows="10" readonly autofocus>${esc(texto)}</textarea>` });
}
