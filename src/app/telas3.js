// src/app/telas3.js
// Telas 7 (Agenda) e 8 (Vistoria).
'use strict';

// ---------- datas em texto aaaa-mm-dd, sem fuso
const dUTC = (s) => { const [a, m, d] = s.split('-').map(Number); return new Date(Date.UTC(a, m - 1, d)); };
const dTexto = (dt) => dt.toISOString().slice(0, 10);
const somarDias = (s, n) => { const dt = dUTC(s); dt.setUTCDate(dt.getUTCDate() + n); return dTexto(dt); };
const diaSemana = (s) => dUTC(s).getUTCDay();
const SEMANA = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const SEMANA_CURTA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const horaTexto = (h) => h.replace(/^0/, '').replace(':00', 'h').replace(':', 'h');
const ANTECEDENCIA = 5; // CPC, art. 466, § 2º: partes avisadas com 5 dias de antecedência

// O que acontece num dia: vistorias, prazos, feriados e recesso.
function eventosDoDia(dia) {
  const A = S.app.agenda;
  const ev = [];
  A.itens.filter((x) => x.data === dia).forEach((x) => ev.push({ tipo: 'vistoria', texto: `Vistoria, Perícia ${x.pericia}, ${horaTexto(x.hora)}`, item: x }));
  D.prazos.filter((p) => p.fim === dia).forEach((p) => ev.push({ tipo: 'prazo', texto: `Prazo: ${p.o_que}, Perícia ${p.pericia}`, prazo: p }));
  D.feriados.filter((f) => f.data === dia).forEach((f) => ev.push({ tipo: 'feriado', texto: f.nome, feriado: f }));
  return ev;
}
const noRecesso = (dia) => dia >= D.recesso.inicio && dia <= D.recesso.fim;

function telaAgenda(ctx) {
  const A = S.app.agenda;
  const modo = A.modo;
  let corpo;
  if (modo === 'mes') {
    const [ano, mes] = A.mes.split('-').map(Number);
    const primeiro = `${A.mes}-01`;
    const inicio = somarDias(primeiro, -diaSemana(primeiro));
    const dias = Array.from({ length: 42 }, (_, i) => somarDias(inicio, i));
    const semanas = [];
    for (let i = 0; i < 6; i++) { const s = dias.slice(i * 7, i * 7 + 7); if (i < 5 || s.some((d) => d.slice(0, 7) === A.mes)) semanas.push(s); }
    const celula = (d) => {
      const ev = eventosDoDia(d);
      const fora = d.slice(0, 7) !== A.mes;
      const marcas = ev.map((e) => { const t = esc(e.tipo === 'vistoria' ? 'Vistoria ' + horaTexto(e.item.hora) : e.tipo === 'prazo' ? 'Prazo' : 'Feriado'); return `<span class="ag-marca ag-${e.tipo}" role="img" aria-label="${t}"><span class="ag-marca-texto">${t}</span></span>`; }).join('');
      const rotulo = `${R.data(d)}${ev.length ? ': ' + ev.map((e) => e.texto).join('; ') : ''}${noRecesso(d) ? '; prazos suspensos' : ''}`;
      return `<button type="button" class="ag-dia ${fora ? 'fora' : ''} ${d === HOJE ? 'hoje' : ''} ${noRecesso(d) ? 'recesso' : ''}" data-acao="agenda-dia" data-arg="${d}" aria-label="${esc(rotulo)}"><span class="ag-num tabular">${Number(d.slice(8))}</span>${marcas}</button>`;
    };
    corpo = `<div class="ag-mes" role="grid" aria-label="${esc(nomeMes(A.mes))}">
      <div class="ag-semana ag-cabeca" role="row">${SEMANA_CURTA.map((s) => `<span role="columnheader">${s}</span>`).join('')}</div>
      ${semanas.map((s) => `<div class="ag-semana" role="row">${s.map(celula).join('')}</div>`).join('')}</div>
      <ul class="ag-legenda" aria-label="Legenda"><li><span class="ag-marca ag-vistoria">Vistoria</span></li><li><span class="ag-marca ag-prazo">Prazo</span></li><li><span class="ag-marca ag-feriado">Feriado</span></li><li><span class="amostra-recesso" aria-hidden="true"></span>${esc(D.recesso.nome)}, ${R.data(D.recesso.inicio)} a ${R.data(D.recesso.fim)}</li></ul>`;
    void ano; void mes;
  } else {
    const dias = Array.from({ length: 7 }, (_, i) => somarDias(A.semana, i));
    corpo = `<ol class="ag-lista">${dias.map((d) => {
      const ev = eventosDoDia(d);
      return `<li class="ag-linha ${d === HOJE ? 'hoje' : ''}"><button type="button" class="ag-linha-dia" data-acao="agenda-dia" data-arg="${d}"><span class="forte">${SEMANA[diaSemana(d)]}</span><span class="suave tabular">${R.data(d)}</span></button>
        <div class="ag-linha-ev">${ev.length ? ev.map((e) => `<p><span class="ag-marca ag-${e.tipo}">${esc(e.tipo === 'vistoria' ? 'Vistoria' : e.tipo === 'prazo' ? 'Prazo' : 'Feriado')}</span> ${esc(e.texto.replace(/^(Vistoria|Prazo): ?/, ''))}</p>`).join('') : '<p class="suave">Nada marcado.</p>'}${noRecesso(d) ? `<p class="suave">${esc(D.recesso.nome)}</p>` : ''}</div></li>`;
    }).join('')}</ol>`;
  }
  const titulo = modo === 'mes' ? nomeMes(A.mes) : `Semana de ${R.data(A.semana)}`;
  const semAviso = A.itens.filter((x) => !x.avisados);
  return {
    cabeca: `<div class="tela-titulo tela-titulo-acao"><h1>Agenda</h1>${S.perfil === 'perito' || S.perfil === 'assistente' ? '<button type="button" class="btn btn-primario btn-peq" data-acao="marcar-vistoria">Marcar vistoria</button>' : ''}</div>
      <div class="ag-barra"><div class="seg" role="group" aria-label="Ver por"><button type="button" class="btn btn-seg btn-peq" data-acao="agenda-modo" data-arg="mes" aria-pressed="${modo === 'mes'}">Mês</button><button type="button" class="btn btn-seg btn-peq" data-acao="agenda-modo" data-arg="semana" aria-pressed="${modo === 'semana'}">Semana</button></div>
      <div class="ag-nav"><button type="button" class="btn btn-seg btn-icone" data-acao="agenda-nav" data-arg="-1" aria-label="Anterior">${icone('voltar')}</button><h2 class="ag-titulo">${esc(titulo)}</h2><button type="button" class="btn btn-seg btn-icone" data-acao="agenda-nav" data-arg="1" aria-label="Próximo">${icone('avancar')}</button></div>${botaoAjuda(7, 'calendario')}</div>`,
    miolo: `${semAviso.length ? `<div class="alerta alerta-aviso" role="status"><p>${semAviso.map((x) => `Vistoria da Perícia ${x.pericia} em ${R.data(x.data)}: partes ainda não avisadas.`).join(' ')}</p><button type="button" class="btn btn-secundario btn-peq" data-acao="agenda-avisar" data-arg="${semAviso[0].id}">Avisar as partes</button></div>` : ''}
      <section aria-label="Calendário">${corpo}</section>`
  };
}
ACOES['agenda-modo'] = (m) => { S.app.agenda.modo = m; renderTudo(); };
ACOES['agenda-nav'] = (k) => {
  const A = S.app.agenda;
  const n = Number(k);
  if (A.modo === 'mes') { const [a, m] = A.mes.split('-').map(Number); const dt = new Date(Date.UTC(a, m - 1 + n, 1)); A.mes = dTexto(dt).slice(0, 7); }
  else A.semana = somarDias(A.semana, 7 * n);
  renderTudo();
};
ACOES['agenda-dia'] = (dia) => {
  S.app.agenda.dia = dia;
  abrirJanela({ titulo: `${SEMANA[diaSemana(dia)]}, ${R.data(dia)}`, largura: 'media', view: () => diaView(dia) });
};
function diaView(dia) {
  const ev = eventosDoDia(dia);
  const pode = S.perfil === 'perito' || S.perfil === 'assistente';
  const linhas = ev.map((e) => {
    if (e.tipo === 'vistoria') {
      const x = e.item;
      return linhaLista({ titulo: `Vistoria da Perícia ${x.pericia}, ${horaTexto(x.hora)} às ${horaTexto(x.fim)}`, sub: `${esc(x.local)}. ${x.avisados ? `Partes avisadas em ${R.data(x.avisados)}.` : 'Partes ainda não avisadas.'}`,
        lado: `${x.avisados ? '' : `<button type="button" class="btn btn-primario btn-peq" data-acao="agenda-avisar" data-arg="${x.id}">Avisar as partes</button>`}${pode ? `<button type="button" class="btn btn-secundario btn-peq" data-acao="remarcar" data-arg="${x.id}">Remarcar</button>` : ''}<button type="button" class="btn btn-texto btn-peq" data-acao="abrir-pericia" data-arg="${x.pericia}">Abrir a perícia</button>` });
    }
    if (e.tipo === 'prazo') return linhaLista({ titulo: esc(e.texto), sub: `Vence em ${R.data(dia)}.`, lado: `${chipEstado(R.estadoPrazo(dia, HOJE))}<button type="button" class="btn btn-texto btn-peq" data-acao="abrir-pericia" data-arg="${e.prazo.pericia}">Abrir a perícia</button>` });
    return linhaLista({ titulo: esc(e.feriado.nome), sub: `${esc(e.feriado.abrangencia)}. Fonte: ${esc(e.feriado.fonte)}.` });
  });
  const recesso = noRecesso(dia) ? `<p class="alerta alerta-aviso">${esc(D.recesso.nome)} de ${R.data(D.recesso.inicio)} a ${R.data(D.recesso.fim)} (${esc(D.recesso.fonte)}).</p>` : '';
  return `${recesso}${linhas.length ? `<ul class="lista-linhas">${linhas.join('')}</ul>` : semItens('Nada marcado neste dia.')}
    ${pode ? `<div class="janela-acoes"><button type="button" class="btn btn-primario" data-acao="marcar-vistoria" data-arg="|${dia}">Marcar vistoria neste dia</button></div>` : ''}`;
}
ACOES['agenda-avisar'] = (id) => {
  const x = S.app.agenda.itens.find((i) => i.id === id);
  x.avisados = HOJE;
  renderTudo();
  avisar(`Partes da Perícia ${x.pericia} avisadas por e-mail e pelo processo.`, () => { x.avisados = ''; renderTudo(); });
};

// ---------- Marcar e Remarcar: confere feriado, recesso, conflito de horário e os 5 dias de antecedência
function conferirData(f, ignorar) {
  const res = { bloqueios: [], alertas: [] };
  if (!f.data || !f.hora) return res;
  const p = pericia(f.pericia);
  const minimo = somarDias(HOJE, ANTECEDENCIA);
  if (f.data < minimo) res.bloqueios.push(`As partes precisam de aviso com ${ANTECEDENCIA} dias de antecedência (CPC, art. 466, § 2º). A primeira data possível é ${R.data(minimo)}.`);
  const feriado = D.feriados.find((x) => x.data === f.data && (!x.comarca || (p && x.comarca === p.comarca)));
  if (feriado) res.bloqueios.push(`${R.data(f.data)} é ${feriado.nome} (${feriado.abrangencia}). Escolha outro dia.`);
  const ds = diaSemana(f.data);
  if (ds === 0 || ds === 6) res.alertas.push(`${R.data(f.data)} é ${SEMANA[ds]}. Confirme se as partes aceitam.`);
  if (noRecesso(f.data)) res.alertas.push(`${R.data(f.data)} cai no período de prazos suspensos (${R.data(D.recesso.inicio)} a ${R.data(D.recesso.fim)}, ${D.recesso.fonte}). A vistoria pode acontecer, mas as partes podem pedir outra data.`);
  const fim = f.fim || f.hora;
  const choque = S.app.agenda.itens.find((x) => x.id !== ignorar && x.data === f.data && x.hora < fim && f.hora < x.fim);
  if (choque) res.bloqueios.push(`Conflito: a vistoria da Perícia ${choque.pericia} já está marcada das ${horaTexto(choque.hora)} às ${horaTexto(choque.fim)}.`);
  return res;
}
const HORAS = ['08:00', '09:00', '10:00', '11:00', '13:00', '14:00', '15:00', '16:00'];
const DURACOES = [['60', '1 hora'], ['90', '1 hora e 30 minutos'], ['120', '2 horas'], ['180', '3 horas']];
const somarMin = (h, m) => { const [a, b] = h.split(':').map(Number); const t = a * 60 + b + Number(m); return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };
ACOES['marcar-vistoria'] = (arg) => {
  const [pid, dia] = String(arg || '').split('|');
  const ativas = S.app.pericias.filter((p) => ['nomeacao', 'honorarios', 'deposito', 'marcada', 'laudo'].includes(p.etapa));
  S._marcar = { id: null, pericia: pid || (ativas[0] || {}).id || '', data: dia || '', hora: '09:00', duracao: '120', local: '' };
  abrirJanela({ titulo: 'Marcar vistoria', largura: 'media', sobre: !!dia, view: marcarView });
};
ACOES.remarcar = (id) => {
  const x = S.app.agenda.itens.find((i) => i.id === id);
  const dur = String((Number(x.fim.slice(0, 2)) * 60 + Number(x.fim.slice(3))) - (Number(x.hora.slice(0, 2)) * 60 + Number(x.hora.slice(3))));
  S._marcar = { id, pericia: x.pericia, data: x.data, hora: x.hora, duracao: dur, local: x.local };
  abrirJanela({ titulo: `Remarcar a vistoria da Perícia ${x.pericia}`, largura: 'media', sobre: true, view: marcarView });
};
function marcarView() {
  const f = S._marcar;
  const ctx = criarCtx('jm');
  const conf = conferirData({ ...f, fim: somarMin(f.hora, f.duracao) }, f.id);
  const lista = S.app.pericias.map((p) => [p.id, `Perícia ${p.id}, ${p.tipo}, ${p.comarca}`]);
  const msgs = conf.bloqueios.map((t) => `<li class="pendente">${icone('falha', 'Impede')}<span>${esc(t)}</span></li>`).concat(conf.alertas.map((t) => `<li class="aviso">${icone('ajuda', 'Atenção')}<span>${esc(t)}</span></li>`));
  return `<form data-enviar="marcar-salvar" novalidate class="grade-form">
    ${campo(ctx, { nome: 'pericia', rotulo: 'Perícia', valor: f.pericia, opcoes: lista, attrs: 'data-mudar="marcar-campo" data-nome="pericia"' + (f.id ? ' disabled' : ''), classe: 'largo' })}
    ${campo(ctx, { nome: 'data', rotulo: 'Data', tipo: 'date', valor: f.data, dica: `Primeira data possível: ${R.data(somarDias(HOJE, ANTECEDENCIA))}.`, attrs: 'data-mudar="marcar-campo" data-nome="data"' })}
    ${campo(ctx, { nome: 'hora', rotulo: 'Hora', valor: f.hora, opcoes: HORAS.map((h) => [h, horaTexto(h)]), attrs: 'data-mudar="marcar-campo" data-nome="hora"' })}
    ${campo(ctx, { nome: 'duracao', rotulo: 'Duração', valor: f.duracao, opcoes: DURACOES, attrs: 'data-mudar="marcar-campo" data-nome="duracao"' })}
    ${campo(ctx, { nome: 'local', rotulo: 'Local', valor: f.local, dica: 'Endereço do imóvel. Exemplo: Rua das Palmeiras, 450, Içara, SC.', attrs: 'data-campo="marcar.local"', classe: 'largo' })}
    ${msgs.length ? `<ul class="conferencias largo" aria-live="polite">${msgs.join('')}</ul>` : (f.data ? `<p class="largo ok-texto">${icone('ok')} Data livre: sem feriado, sem conflito, com ${ANTECEDENCIA} dias de antecedência.</p>` : '')}
    <div class="janela-acoes largo"><button type="submit" class="btn btn-primario" ${!f.data || conf.bloqueios.length ? 'disabled' : ''}>${f.id ? 'Remarcar' : 'Marcar'} e avisar as partes</button></div></form>`;
}
ACOES['marcar-campo'] = (v, el) => { S._marcar[el.dataset.nome] = v; atualizarJanela(); };
CAMPOS['marcar.local'] = (el) => { S._marcar.local = el.value; };
ACOES['marcar-salvar'] = () => {
  const f = S._marcar;
  const fim = somarMin(f.hora, f.duracao);
  if (!f.data || conferirData({ ...f, fim }, f.id).bloqueios.length) return;
  const itens = S.app.agenda.itens;
  const antes = clone(itens);
  if (f.id) Object.assign(itens.find((x) => x.id === f.id), { data: f.data, hora: f.hora, fim, local: f.local || 'A confirmar', avisados: HOJE });
  else itens.push({ id: 'ag' + (itens.length + 1) + '-' + Date.now().toString(36), tipo: 'vistoria', pericia: f.pericia, data: f.data, hora: f.hora, fim, local: f.local || 'A confirmar', avisados: HOJE });
  S.app.agenda.mes = f.data.slice(0, 7);
  fecharTudo();
  renderTudo();
  avisar(`Vistoria da Perícia ${f.pericia} em ${R.data(f.data)}, às ${horaTexto(f.hora)}. Partes avisadas.`, () => { S.app.agenda.itens = antes; renderTudo(); });
};

// =====================================================================
// Tela 8: Vistoria. Formulário em passos; funciona sem internet e guarda a fila no aparelho.
// =====================================================================
const VIST_PASSOS = [
  ['inicio', 'Escopo e documentos', ['Escopo acordado', 'Data da vistoria', 'Idade da edificação', 'Documentação recebida']],
  ['sistemas', 'Sistemas', ['Sistema inspecionado', 'Sistema não inspecionado e motivo']],
  ['irregularidade', 'Irregularidade', ['Irregularidade', 'Tipo', 'Prioridade', 'Recomendação', 'Foto']],
  ['avaliacao', 'Avaliação', ['Avaliação da manutenção', 'Avaliação do uso']]
];
const campoVistoria = (nome) => M.vistoria.campos_vistoria.find((c) => c.campo === nome);
const opcoesVistoria = (c) => c.observacao.split(/,|;/).map((s) => s.trim()).filter(Boolean).map((s) => [s, s.charAt(0).toUpperCase() + s.slice(1)]);
function faltasVistoria() {
  const V = S.app.vistoria;
  const faltas = [];
  M.vistoria.campos_vistoria.filter((c) => c.obrigatorio).forEach((c) => {
    if (c.tipo === 'foto') { if (!V.fotos.length) faltas.push({ campo: c.campo, passo: 2 }); return; }
    if (c.tipo === 'arquivo') { if (!V.escopo) faltas.push({ campo: c.campo, passo: 0 }); return; }
    if (c.tipo === 'seleção múltipla') { if (!V.documentos.length) faltas.push({ campo: c.campo, passo: 0 }); return; }
    if (!String(V.valores[c.campo] || '').trim()) faltas.push({ campo: c.campo, passo: VIST_PASSOS.findIndex(([, , cs]) => cs.includes(c.campo)) });
  });
  return faltas;
}
function quesitosSemEvidencia() {
  const V = S.app.vistoria;
  return V.quesitos.filter((q) => !V.fotos.some((f) => f.quesitos.includes(q.id)));
}
function telaVistoria(ctx) {
  const V = S.app.vistoria;
  const p = pericia(V.pericia);
  const semEv = quesitosSemEvidencia();
  const lista = [['formulario', 'Formulário'], ['fotos', `Fotos (${V.fotos.length})`], ['presentes', `Presentes (${V.presentes.length})`], ['quesitos', `Quesitos (${V.quesitos.length})`], ['fila', `Fila (${V.fila.length})`]];
  let conteudo = '';
  if (V.aba === 'formulario') conteudo = vistFormulario(ctx);
  else if (V.aba === 'fotos') conteudo = vistFotos(ctx);
  else if (V.aba === 'presentes') conteudo = vistPresentes(ctx);
  else if (V.aba === 'quesitos') conteudo = vistQuesitos(semEv);
  else conteudo = vistFila();
  const faltas = faltasVistoria();
  const internet = `<label class="interruptor"><input type="checkbox" ${V.semInternet ? 'checked' : ''} data-mudar="vistoria-internet"><span>Simular sem internet</span></label>`;
  const pe = V.concluida
    ? `<div class="barra-acoes"><p>${icone('ok')} Vistoria concluída. O texto vai para o laudo da Perícia ${esc(V.pericia)}.</p></div>`
    : `<div class="barra-acoes"><p class="suave" id="${ctx.id('vfalta')}">${faltas.length ? `Faltam ${plural(faltas.length, 'campo', 'campos')}${semEv.length ? ` e ${plural(semEv.length, 'quesito sem evidência', 'quesitos sem evidência')}` : ''}.` : (semEv.length ? `${plural(semEv.length, 'quesito sem evidência', 'quesitos sem evidência')}.` : 'Tudo preenchido.')}</p>
       <div class="linha-acoes"><button type="button" class="btn btn-secundario btn-peq" data-acao="vistoria-salvar">Salvar</button><button type="button" class="btn btn-primario btn-peq" data-acao="vistoria-concluir" aria-describedby="${ctx.id('vfalta')}">Concluir vistoria</button></div></div>`;
  return {
    cabeca: `<div class="tela-titulo tela-titulo-acao"><div><h1>Vistoria da Perícia ${esc(V.pericia)}</h1><p class="suave">${esc(p ? p.tipo : '')}. ${R.data(V.data)}, ${horaTexto(V.hora)}. ${esc(V.local)}.</p></div>${internet}</div>
      ${V.semInternet ? `<p class="alerta alerta-aviso" role="status">${icone('nuvem')} Sem internet. Tudo fica guardado neste aparelho e é enviado quando a conexão voltar.</p>` : ''}
      ${abas(ctx, 'Partes da vistoria', lista, V.aba, 'vistoria-aba')}`,
    miolo: `<div role="tabpanel">${conteudo}</div>`,
    pe
  };
}
ACOES['vistoria-aba'] = (k) => { S.app.vistoria.aba = k; renderTudo(); };
function vistFormulario(ctx) {
  const V = S.app.vistoria;
  const [, , nomes] = VIST_PASSOS[V.passo];
  const campos = nomes.map((nome) => {
    const c = campoVistoria(nome);
    const rot = `${c.campo}${c.unidade ? ` (${c.unidade})` : ''}`;
    const dica = c.tipo === 'seleção' || c.tipo === 'seleção múltipla' || c.tipo === 'foto' || c.tipo === 'arquivo' ? '' : c.observacao ? `Informe: ${c.observacao}.` : '';
    const v = V.valores[c.campo] || '';
    if (c.tipo === 'arquivo') return `<div class="campo largo"><p class="campo-rotulo">${esc(rot)}</p><div class="linha-acoes">${V.escopo ? `${chipEstado('concluido', 'Anexado: escopo-assinado.pdf')}` : chipEstado('vence_breve', 'Falta anexar')}<button type="button" class="btn btn-secundario btn-peq" data-acao="vistoria-escopo">${V.escopo ? 'Trocar arquivo' : 'Anexar arquivo'}</button></div><p class="campo-dica">${esc(c.observacao)}.</p></div>`;
    if (c.tipo === 'seleção múltipla') return `<fieldset class="campo largo"><legend>${esc(rot)}</legend><div class="opcoes-grade">${D.vistoria.documentos.map((d, i) => `<label class="check"><input type="checkbox" ${V.documentos.includes(d) ? 'checked' : ''} data-mudar="vistoria-doc" data-arg="${i}"><span>${esc(d)}</span></label>`).join('')}</div></fieldset>`;
    if (c.tipo === 'foto') return `<div class="campo largo"><p class="campo-rotulo">${esc(rot)}</p><div class="linha-acoes">${chip(plural(V.fotos.length, 'foto', 'fotos'))}<button type="button" class="btn btn-secundario btn-peq" data-acao="vistoria-aba" data-arg="fotos">Abrir as fotos</button></div></div>`;
    if (c.tipo === 'seleção') return campo(ctx, { nome: 'v-' + c.campo, rotulo: rot, valor: v, vazio: 'Escolha', opcoes: opcoesVistoria(c), attrs: `data-mudar="vistoria-valor" data-nome="${esc(c.campo)}"` });
    if (c.tipo === 'data') return campo(ctx, { nome: 'v-' + c.campo, rotulo: rot, tipo: 'date', valor: v, attrs: `data-mudar="vistoria-valor" data-nome="${esc(c.campo)}"` });
    if (c.tipo === 'número') return campo(ctx, { nome: 'v-' + c.campo, rotulo: rot, valor: v, dica, attrs: `inputmode="numeric" data-campo="vistoria.${esc(c.campo)}"` });
    return campo(ctx, { nome: 'v-' + c.campo, rotulo: rot, valor: v, tipo: 'textarea', linhas: 2, dica, attrs: `data-campo="vistoria.${esc(c.campo)}"`, classe: 'largo' });
  }).join('');
  return `${passosBarra(VIST_PASSOS.map(([k, n]) => [k, n]), V.passo, 'vistoria-passo')}
    <div class="secao-topo"><h2>${esc(VIST_PASSOS[V.passo][1])}</h2>${botaoAjuda(8, 'formulario')}</div>
    <div class="grade-form">${campos}</div>
    <div class="linha-acoes passos-nav">${V.passo > 0 ? `<button type="button" class="btn btn-texto btn-peq" data-acao="vistoria-passo" data-arg="${V.passo - 1}">${icone('voltar')} Voltar</button>` : ''}${V.passo < VIST_PASSOS.length - 1 ? `<button type="button" class="btn btn-secundario btn-peq" data-acao="vistoria-passo" data-arg="${V.passo + 1}">Seguir ${icone('avancar')}</button>` : ''}</div>`;
}
ACOES['vistoria-passo'] = (i) => { S.app.vistoria.passo = Number(i); S._entrando = true; renderTudo(); };
ACOES['vistoria-valor'] = (v, el) => { S.app.vistoria.valores[el.dataset.nome] = v; guardarVistoria('Campo'); };
CAMPOS['vistoria.*'] = (el) => { S.app.vistoria.valores[el.dataset.campo.slice(9)] = el.value; };
ACOES['vistoria-doc'] = (v, el) => {
  const V = S.app.vistoria;
  const d = D.vistoria.documentos[Number(el.dataset.arg)];
  V.documentos = v ? [...new Set(V.documentos.concat(d))] : V.documentos.filter((x) => x !== d);
  guardarVistoria('Documentação');
};
ACOES['vistoria-escopo'] = () => { S.app.vistoria.escopo = true; guardarVistoria('Escopo acordado'); };
// Cada mudança vai para o servidor; sem internet, entra na fila do aparelho.
function guardarVistoria(o_que, silencioso) {
  const V = S.app.vistoria;
  if (V.semInternet) { V.fila.push({ o_que, quando: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) }); renderTudo(); if (!silencioso) avisar('Guardado neste aparelho; será enviado quando houver conexão.'); return; }
  V.enviados += 1;
  renderTudo();
}
ACOES['vistoria-salvar'] = () => {
  const V = S.app.vistoria;
  guardarVistoria('Formulário', true);
  avisar(V.semInternet ? 'Guardado neste aparelho; será enviado quando houver conexão.' : 'Vistoria salva.');
};
ACOES['vistoria-internet'] = (sem) => {
  const V = S.app.vistoria;
  V.semInternet = sem;
  renderTudo();
  if (!sem && V.fila.length) {
    const n = V.fila.length;
    setTimeout(() => { V.enviados += V.fila.length; V.fila = []; renderTudo(); avisar(`Conexão de volta: ${plural(n, 'item enviado', 'itens enviados')}.`); }, 1200);
  }
};
ACOES['vistoria-concluir'] = () => {
  const faltas = faltasVistoria();
  const semEv = quesitosSemEvidencia();
  if (faltas.length || semEv.length) {
    abrirJanela({ titulo: 'O que falta para concluir', largura: 'estreita', html: `<ul class="lista-simples">${faltas.map((f) => `<li><button type="button" class="linha-botao" data-acao="vistoria-ir-falta" data-arg="${f.passo}">Preencher: ${esc(f.campo)}</button></li>`).join('')}${semEv.map((q) => `<li><button type="button" class="linha-botao" data-acao="vistoria-aba-fechar" data-arg="quesitos">Sem evidência: quesito ${esc(q.quem)} ${q.n}</button></li>`).join('')}</ul>
      <p class="suave">Quesito sem evidência pode ser concluído: a resposta diz por que não há foto.</p>
      ${faltas.length ? '' : '<div class="janela-acoes"><button type="button" class="btn btn-primario" data-acao="vistoria-concluir-ok">Concluir assim mesmo</button></div>'}` });
    return;
  }
  ACOES['vistoria-concluir-ok']();
};
ACOES['vistoria-ir-falta'] = (passo) => { const V = S.app.vistoria; fecharJanela(); V.aba = Number(passo) === 2 && !V.fotos.length ? 'fotos' : 'formulario'; V.passo = Number(passo); renderTudo(); };
ACOES['vistoria-aba-fechar'] = (aba) => { fecharJanela(); S.app.vistoria.aba = aba; renderTudo(); };
ACOES['vistoria-concluir-ok'] = () => {
  const V = S.app.vistoria;
  fecharJanela();
  V.concluida = true;
  guardarVistoria('Conclusão da vistoria', true);
  avisar('Vistoria concluída.', () => { V.concluida = false; renderTudo(); });
};
function vistFotos(ctx) {
  const V = S.app.vistoria;
  const faltam = M.vistoria.fotos_minimas.filter((c) => !V.fotos.some((f) => f.categoria === c));
  const cartoes = V.fotos.map((f) => `<li class="foto-cartao"><div class="foto-simulada cor-${f.cor}" role="img" aria-label="Foto simulada: ${esc(f.legenda)}">${icone('foto')}</div>
    <p class="forte">${esc(f.legenda)}</p><p class="suave">${esc(f.categoria)}</p><p>${f.quesitos.map((q) => chip(q.replace('-', ' '))).join(' ') || '<span class="suave">Sem quesito ligado</span>'}</p>
    <button type="button" class="btn btn-texto btn-peq" data-acao="foto-editar" data-arg="${f.id}">Editar</button></li>`).join('');
  return `${tituloSecao(8, 'fotos', `<button type="button" class="btn btn-primario btn-peq" data-acao="foto-nova">${icone('foto')} Tirar foto</button>`)}
    ${faltam.length ? `<p class="alerta alerta-aviso">Fotos mínimas da NBR 16747 que faltam (${faltam.length} de ${M.vistoria.fotos_minimas.length}): ${esc(faltam.join(', '))}.</p>` : ''}
    <ul class="fotos-grade">${cartoes}</ul>`;
}
ACOES['foto-nova'] = () => { S._foto = { id: null, categoria: '', legenda: '', quesitos: [] }; abrirJanela({ titulo: 'Tirar foto', largura: 'media', view: fotoView }); };
ACOES['foto-editar'] = (id) => { S._foto = clone(S.app.vistoria.fotos.find((f) => f.id === id)); abrirJanela({ titulo: 'Editar foto', largura: 'media', view: fotoView }); };
function fotoView() {
  const f = S._foto;
  const ctx = criarCtx('jf');
  return `<form data-enviar="foto-salvar" novalidate class="grade-form">
    <div class="foto-simulada cor-${f.cor || ((S.app.vistoria.fotos.length % 3) + 1)} largo" role="img" aria-label="Foto simulada">${icone('foto')}<span>Na demonstração a câmera não abre: a foto é simulada.</span></div>
    ${campo(ctx, { nome: 'categoria', rotulo: 'Categoria', valor: f.categoria, vazio: 'Escolha', opcoes: M.vistoria.fotos_minimas.map((c) => [c, c.charAt(0).toUpperCase() + c.slice(1)]), attrs: 'data-mudar="foto-campo" data-nome="categoria"' })}
    ${campo(ctx, { nome: 'legenda', rotulo: 'Legenda', valor: f.legenda, dica: 'O que a foto mostra e onde. Exemplo: Fissura na viga do térreo, bloco A.', attrs: 'data-campo="foto.legenda"', classe: 'largo' })}
    <fieldset class="campo largo"><legend>Quesitos que a foto responde</legend><div class="opcoes-grade">${S.app.vistoria.quesitos.map((q) => `<label class="check"><input type="checkbox" ${f.quesitos.includes(q.id) ? 'checked' : ''} data-mudar="foto-quesito" data-arg="${q.id}"><span>${esc(q.quem)} ${q.n}: ${esc(q.texto)}</span></label>`).join('')}</div></fieldset>
    <div class="janela-acoes largo"><button type="submit" class="btn btn-primario" ${f.categoria && f.legenda.trim() ? '' : 'disabled'}>Salvar foto</button></div></form>`;
}
ACOES['foto-campo'] = (v, el) => { S._foto[el.dataset.nome] = v; atualizarJanela(); };
CAMPOS['foto.legenda'] = (el) => { const tinha = !!S._foto.legenda.trim(); S._foto.legenda = el.value; if (tinha !== !!el.value.trim()) atualizarJanela(); };
ACOES['foto-quesito'] = (v, el) => { const f = S._foto; const q = el.dataset.arg; f.quesitos = v ? [...new Set(f.quesitos.concat(q))] : f.quesitos.filter((x) => x !== q); };
ACOES['foto-salvar'] = () => {
  const V = S.app.vistoria;
  const f = S._foto;
  if (!f.categoria || !f.legenda.trim()) return;
  if (f.id) Object.assign(V.fotos.find((x) => x.id === f.id), f);
  else V.fotos.push({ ...f, id: 'f' + (V.fotos.length + 1) + Date.now().toString(36), cor: (V.fotos.length % 3) + 1 });
  fecharJanela();
  guardarVistoria('Foto');
};
function vistPresentes(ctx) {
  const V = S.app.vistoria;
  return `${tituloSecao(8, 'presentes')}<ul class="lista-linhas">${V.presentes.map((x, i) => linhaLista({ titulo: esc(x.nome), sub: esc(x.papel), lado: i ? `<button type="button" class="btn btn-texto btn-peq" data-acao="presente-tirar" data-arg="${i}" aria-label="Tirar ${esc(x.nome)}">Tirar</button>` : '' })).join('')}</ul>
    <form data-enviar="presente-incluir" novalidate class="grade-form form-linha">
      ${campo(ctx, { nome: 'pr-nome', rotulo: 'Nome de quem está presente', valor: S._presenteNome || '', attrs: 'data-campo="presente.nome" autocomplete="off"' })}
      ${campo(ctx, { nome: 'pr-papel', rotulo: 'Papel', valor: S._presentePapel || V.papeis[2], opcoes: V.papeis.map((p) => [p, p]), attrs: 'data-mudar="presente-papel"' })}
      <div class="campo campo-botao"><button type="submit" class="btn btn-secundario">Incluir</button></div></form>`;
}
CAMPOS['presente.nome'] = (el) => { S._presenteNome = el.value; };
ACOES['presente-papel'] = (v) => { S._presentePapel = v; };
ACOES['presente-incluir'] = () => {
  const nome = (S._presenteNome || '').trim().replace(/\s+/g, ' ');
  if (nome.length < 3) { const el = $(`[data-campo="presente.nome"]`); if (el) { el.setAttribute('aria-invalid', 'true'); el.focus(); } avisar('Digite o nome de quem está presente.'); return; }
  S.app.vistoria.presentes.push({ nome, papel: S._presentePapel || S.app.vistoria.papeis[2] });
  S._presenteNome = '';
  guardarVistoria('Presentes');
};
ACOES['presente-tirar'] = (i) => {
  const V = S.app.vistoria;
  const [x] = V.presentes.splice(Number(i), 1);
  guardarVistoria('Presentes', true);
  avisar(`${x.nome} saiu da lista.`, () => { V.presentes.splice(Number(i), 0, x); renderTudo(); });
};
function vistQuesitos(semEv) {
  const V = S.app.vistoria;
  return `${tituloSecao(8, 'quesitos')}<p class="suave">${plural(V.quesitos.length - semEv.length, 'quesito com evidência', 'quesitos com evidência')} e ${plural(semEv.length, 'sem evidência', 'sem evidência')}.</p>
    <ul class="lista-linhas">${V.quesitos.map((q) => {
      const fotos = V.fotos.filter((f) => f.quesitos.includes(q.id));
      return linhaLista({ titulo: `${esc(q.quem)}, quesito ${q.n}`, sub: esc(q.texto) + (fotos.length ? ` Fotos: ${esc(fotos.map((f) => f.legenda).join('; '))}.` : ''), lado: fotos.length ? chipEstado('concluido', plural(fotos.length, 'foto', 'fotos')) : `${chipEstado('vence_breve', 'Sem evidência')}<button type="button" class="btn btn-secundario btn-peq" data-acao="foto-nova">Tirar foto</button>` });
    }).join('')}</ul>`;
}
function vistFila() {
  const V = S.app.vistoria;
  return `${tituloSecao(8, 'fila')}<p>${V.semInternet ? 'Sem internet agora.' : 'Conectado.'} ${plural(V.enviados, 'item enviado', 'itens enviados')} nesta vistoria.</p>
    ${V.fila.length ? `<ul class="lista-linhas">${V.fila.map((x) => linhaLista({ titulo: esc(x.o_que), sub: `Guardado neste aparelho às ${esc(x.quando)}.`, lado: chipEstado('vence_breve', 'Na fila') })).join('')}</ul>` : semItens('Nada na fila. Tudo foi enviado.')}`;
}
