// src/app/telas1.js
// Telas 1 (Entrar), 2 (Primeiros passos, em passos que cabem inteiros) e 11 (Tribunais), com a conexão ao tribunal.
'use strict';

// =====================================================================
// Tela 1: Entrar
// =====================================================================
function telaEntrar(ctx) {
  const Lg = S.app.login;
  const perfis = P.perfis.map((p) => `<button type="button" class="btn btn-secundario demo-perfil" data-acao="preencher-demo" data-arg="${p.id}">${esc(p.nome)}</button>`).join('');
  return `<div class="entrar">
    <section class="cartao entrar-form" aria-labelledby="${ctx.id('entrar-t')}">
      <div class="entrar-marca"><span class="marca-simbolo grande" aria-hidden="true"></span><div><p class="entrar-produto">${esc(P.nome)}</p><p class="suave">${esc(P.assinatura)}</p></div></div>
      <div class="secao-topo"><h1 id="${ctx.id('entrar-t')}">Acesso à conta</h1>${botaoAjuda(1, 'login')}</div>
      <form data-enviar="login" novalidate>
        ${campo(ctx, { nome: 'email', rotulo: 'E-mail', tipo: 'email', valor: Lg.email, attrs: 'data-campo="login.email" autocomplete="username" inputmode="email"' })}
        ${campo(ctx, { nome: 'senha', rotulo: 'Senha', tipo: 'password', valor: Lg.senha, attrs: 'data-campo="login.senha" autocomplete="current-password"' })}
        ${Lg.erro ? `<p class="alerta alerta-erro" role="alert">${esc(Lg.erro)}</p>` : ''}
        ${Lg.aviso ? `<p class="alerta alerta-info" role="status">${esc(Lg.aviso)}</p>` : ''}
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
  const Lg = S.app.login;
  const em = R.validarEmail(Lg.email);
  if (!em.ok) { Lg.erro = em.msg; Lg.aviso = ''; renderTudo(); return; }
  const perfil = P.perfis.find((p) => p.email_demo === em.valor);
  if (!perfil || Lg.senha !== P.senha_demo) { Lg.erro = 'E-mail ou senha não conferem. Confira e tente de novo.'; Lg.aviso = ''; renderTudo(); return; }
  Object.assign(Lg, { erro: '', aviso: '', senha: '' });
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
// Tela 2: Primeiros passos. O formulário longo vira passos; cada passo cabe inteiro na tela.
// =====================================================================
const PP_PASSOS = [['pessoa', 'Pessoa'], ['conselho', 'Registro no conselho'], ['empresa', 'Empresa e regime'], ['contato', 'Contato'], ['endereco', 'Endereço'],
  ['redes', 'Rede social'], ['tribunal', 'Conectar tribunal'], ['modelos', 'Modelos'], ['avisos', 'Avisos']];
const PP_SECAO = { pessoa: 'dados', conselho: 'dados', empresa: 'regime', contato: 'dados', endereco: 'dados', redes: 'dados', tribunal: 'tribunal', modelos: 'modelos', avisos: 'avisos' };
function telaPrimeirosPassos(ctx) {
  const pp = S.app.pp;
  const [id, nome] = PP_PASSOS[pp.passo];
  const nErros = Object.keys(pp.erros).length;
  const corpo = { pessoa: ppPessoa, conselho: ppConselho, empresa: ppEmpresa, contato: ppContato, endereco: ppEndereco, redes: ppRedes, tribunal: ppTribunal, modelos: ppModelos, avisos: ppAvisos }[id](ctx);
  const cabeca = `<div class="pp-cabeca"><span class="marca-simbolo" aria-hidden="true"></span><h1>Primeiros passos</h1></div>${passosBarra(PP_PASSOS, pp.passo, 'pp-ir')}`;
  const ultimo = pp.passo === PP_PASSOS.length - 1;
  const conectando = id === 'tribunal' && !['escolher', 'pronto', 'implantacao'].includes(S.app.conectar.fase);
  const pe = `<div class="barra-acoes">${pp.passo ? '<button type="button" class="btn btn-secundario" data-acao="pp-voltar">Voltar</button>' : '<span></span>'}
    ${id === 'tribunal' ? `<button type="button" class="btn btn-texto" data-acao="pp-pular">${S.app.conectar.fase === 'pronto' || S.app.conectar.fase === 'implantacao' ? 'Seguir' : 'Conectar depois'}</button>` : `<button type="button" class="btn btn-primario" data-acao="${ultimo ? 'pp-concluir' : 'pp-salvar'}" ${conectando ? 'disabled' : ''}>${ultimo ? 'Concluir' : 'Salvar e seguir'}</button>`}</div>`;
  const miolo = `<section class="cartao" aria-labelledby="${ctx.id('pp-t')}"><div class="secao-topo"><h2 id="${ctx.id('pp-t')}">${esc(nome)}</h2>${botaoAjuda(2, PP_SECAO[id])}</div>
    ${nErros ? `<p class="alerta alerta-erro" role="alert">Corrija ${nErros === 1 ? '1 campo' : nErros + ' campos'}: ${esc(Object.keys(pp.erros).map(rotuloCampo).join(', '))}.</p>` : ''}
    ${corpo}</section>`;
  return { cabeca, miolo, pe };
}
ACOES['pp-ir'] = (i) => { const pp = S.app.pp; if (Number(i) > pp.passo && !validarPasso()) return; pp.passo = Number(i); pp.erros = {}; S._entrando = true; renderTudo(); };
ACOES['pp-voltar'] = () => { S.app.pp.passo = Math.max(0, S.app.pp.passo - 1); S.app.pp.erros = {}; S._entrando = true; renderTudo(); };
ACOES['pp-pular'] = () => { S.app.pp.passo += 1; S._entrando = true; renderTudo(); };
ACOES['pp-salvar'] = () => {
  if (!validarPasso()) return;
  S.app.pp.passo += 1; S._entrando = true;
  avisar('Passo salvo.');
  renderTudo();
};
const grade = (html) => `<div class="grade-campos">${html}</div>`;
function ppPessoa(ctx) {
  const d = S.app.pp.dados, e = S.app.pp.erros;
  return grade(campo(ctx, { nome: 'nome', rotulo: 'Nome completo', valor: d.nome, erro: e.nome, attrs: 'data-campo="pp.nome" autocomplete="name"', classe: 'largo' })
    + campo(ctx, { nome: 'cpf', rotulo: 'CPF', valor: d.cpf, erro: e.cpf, dica: 'Só números. A plataforma confere os 2 últimos dígitos.', attrs: 'data-campo="pp.cpf" inputmode="numeric" autocomplete="off" maxlength="14"' }));
}
function ppConselho(ctx) {
  const d = S.app.pp.dados, e = S.app.pp.erros;
  const ufs = D.referencia.ufs.map(([s, n]) => [s, `${s}, ${n}`]);
  return grade(campo(ctx, { nome: 'conselho', rotulo: 'Conselho', valor: d.conselho, opcoes: D.referencia.conselhos.map((c) => [c.id, c.id]), dica: (D.referencia.conselhos.find((c) => c.id === d.conselho) || { nome: '' }).nome.replace(/^[^,]+, /, ''), attrs: 'data-mudar="pp-campo" data-nome="conselho"' })
    + campo(ctx, { nome: 'uf_registro', rotulo: 'UF do registro', valor: d.uf_registro, opcoes: ufs, attrs: 'data-mudar="pp-campo" data-nome="uf_registro"' })
    + campo(ctx, { nome: 'registro', rotulo: 'Número do registro', valor: d.registro, erro: e.registro, dica: 'Só números, de 3 a 10 dígitos.', attrs: 'data-campo="pp.registro" inputmode="numeric"' }));
}
// Perguntas de cada regime: só as do regime escolhido aparecem.
function perguntasRegime(ctx, regime, d, e, prefixo, mudar) {
  const mun = campo(ctx, { nome: prefixo + 'municipio_iss', rotulo: 'Município onde presta o serviço', valor: d.municipio_iss || d.municipio, vazio: 'Escolha', opcoes: D.municipios_iss.map((m) => [m.id, m.nome]), erro: e.municipio_iss, dica: 'Define o ISS. Município sem lei conferida fica sem ISS calculado.', attrs: `data-mudar="${mudar}" data-nome="municipio_iss"` });
  if (regime === 'pessoa_fisica') {
    return mun + campo(ctx, { nome: prefixo + 'inss', rotulo: 'INSS pago por outra fonte no mês', valor: d.inss_outra_fonte, erro: e.inss_outra_fonte, prefixo: 'R$', dica: 'Digite 0,00 se não contribui por outra fonte. Conta para o teto do INSS.', attrs: `data-campo="${mudar}.inss_outra_fonte" inputmode="decimal"` });
  }
  if (regime === 'simples') {
    return mun + campo(ctx, { nome: prefixo + 'rbt12', rotulo: 'Receita dos últimos 12 meses', valor: d.rbt12, erro: e.rbt12, prefixo: 'R$', dica: 'Receita bruta da empresa. Define a faixa do Simples.', attrs: `data-campo="${mudar}.rbt12" inputmode="decimal"` })
      + campo(ctx, { nome: prefixo + 'folha12', rotulo: 'Folha dos últimos 12 meses', valor: d.folha12, erro: e.folha12, prefixo: 'R$', dica: 'Salários, pró-labore e encargos. Define o fator r e o anexo.', attrs: `data-campo="${mudar}.folha12" inputmode="decimal"` })
      + campo(ctx, { nome: prefixo + 'caixa', rotulo: 'Mês da receita', valor: d.caixa, vazio: 'Escolha', opcoes: [['caixa', 'Regime de caixa: mês em que recebe'], ['competencia', 'Competência: mês do serviço']], erro: e.caixa, dica: 'A mesma opção feita no Simples para o ano.', attrs: `data-mudar="${mudar}" data-nome="caixa"` });
  }
  if (regime === 'lucro_presumido') return mun;
  return '';
}
function ppEmpresa(ctx) {
  const d = S.app.pp.dados, e = S.app.pp.erros;
  return grade(campo(ctx, { nome: 'regime', rotulo: 'Regime tributário', valor: d.regime, vazio: 'Escolha', opcoes: D.regimes.map((r) => [r.id, r.nome]), erro: e.regime, dica: 'A plataforma calcula o imposto de cada parcela pela regra deste regime.', attrs: 'data-mudar="pp-campo" data-nome="regime"', classe: 'largo' })
    + (d.regime && d.regime !== 'pessoa_fisica' ? campo(ctx, { nome: 'cnpj', rotulo: 'CNPJ da empresa', valor: d.cnpj, erro: e.cnpj, attrs: 'data-campo="pp.cnpj" inputmode="numeric" maxlength="18"' }) : '')
    + perguntasRegime(ctx, d.regime, d, e, 'pp-', 'pp-regime'));
}
function ppContato(ctx) {
  const d = S.app.pp.dados, e = S.app.pp.erros;
  const br = d.pais === 'BR';
  return grade(campo(ctx, { nome: 'pais', rotulo: 'País', valor: d.pais, opcoes: D.referencia.paises.map((p) => [p.id, `${p.nome} (${p.codigo})`]), attrs: 'data-mudar="pp-campo" data-nome="pais"' })
    + (br ? campo(ctx, { nome: 'tipo_tel', rotulo: 'Tipo', valor: d.tipo_tel, opcoes: [['celular', 'Celular'], ['fixo', 'Fixo']], attrs: 'data-mudar="pp-campo" data-nome="tipo_tel"' }) : '')
    + (br ? campo(ctx, { nome: 'ddd', rotulo: 'DDD', valor: d.ddd, erro: e.ddd, vazio: 'Escolha', opcoes: D.referencia.ddd.map((x) => [x.ddd, `${x.ddd} (${x.uf})`]), attrs: 'data-mudar="pp-campo" data-nome="ddd"' }) : '')
    + campo(ctx, { nome: 'telefone', rotulo: 'Número', valor: d.telefone, erro: e.telefone, dica: br ? (d.tipo_tel === 'fixo' ? '8 dígitos. Exemplo: 3333-0000.' : '9 dígitos. Exemplo: 99999-0000.') : 'Sem o código do país.', attrs: 'data-campo="pp.telefone" inputmode="tel" autocomplete="tel-national"' }));
}
function ppEndereco(ctx) {
  const d = S.app.pp.dados, e = S.app.pp.erros, cep = S.app.pp.cep;
  const ufs = D.referencia.ufs.map(([s, n]) => [s, `${s}, ${n}`]);
  const municipiosUF = d.uf ? MUNICIPIOS.filter((m) => m[2] === d.uf) : [];
  const listaMun = `<datalist id="${ctx.id('lista-mun')}">${municipiosUF.map((m) => `<option value="${esc(m[1])}"></option>`).join('')}</datalist>`;
  return grade(campo(ctx, { nome: 'cep', rotulo: 'CEP', valor: d.cep, erro: e.cep, dica: 'O CEP preenche UF, município, bairro e logradouro.', attrs: 'data-campo="pp.cep" inputmode="numeric" autocomplete="postal-code" maxlength="9"' })
    + `<div class="cep-situacao" role="status">${cep.situacao === 'buscando' ? '<span class="girando" aria-hidden="true"></span> Buscando o CEP.' : cep.msg ? esc(cep.msg) : ''}</div>`
    + campo(ctx, { nome: 'uf', rotulo: 'UF', valor: d.uf, erro: e.uf, vazio: 'Escolha', opcoes: ufs, attrs: 'data-mudar="pp-campo" data-nome="uf"' })
    + campo(ctx, { nome: 'municipio', rotulo: 'Município', valor: d.municipio, erro: e.municipio, dica: d.uf ? `Digite para buscar entre ${num(municipiosUF.length)} municípios de ${d.uf}.` : 'Escolha a UF primeiro.', attrs: `data-campo="pp.municipio" list="${ctx.id('lista-mun')}" autocomplete="off" ${d.uf ? '' : 'disabled'}` })
    + listaMun
    + campo(ctx, { nome: 'bairro', rotulo: 'Bairro', valor: d.bairro, attrs: 'data-campo="pp.bairro"' })
    + campo(ctx, { nome: 'logradouro', rotulo: 'Logradouro', valor: d.logradouro, erro: e.logradouro, attrs: 'data-campo="pp.logradouro" autocomplete="address-line1"', classe: 'largo' })
    + campo(ctx, { nome: 'numero', rotulo: 'Número', valor: d.numero, attrs: 'data-campo="pp.numero"' })
    + campo(ctx, { nome: 'complemento', rotulo: 'Complemento', valor: d.complemento, attrs: 'data-campo="pp.complemento"' }))
    + `<div class="demo-faixa"><span class="rotulo-pequeno">Demonstração</span><label class="check"><input type="checkbox" data-mudar="pp-falha-cep" ${S.app.pp.simularFalhaCep ? 'checked' : ''}> Simular falha da consulta de CEP</label></div>`;
}
function ppRedes(ctx) {
  const d = S.app.pp.dados, e = S.app.pp.erros;
  const rede = D.referencia.redes.find((r) => r.id === d.rede);
  return grade(campo(ctx, { nome: 'rede', rotulo: 'Rede', valor: d.rede, opcoes: D.referencia.redes.map((r) => [r.id, r.nome]), attrs: 'data-mudar="pp-campo" data-nome="rede"' })
    + campo(ctx, { nome: 'rede_id', rotulo: 'Identificador (opcional)', valor: d.rede_id, erro: e.rede_id, prefixo: rede.prefixo, dica: `Só o identificador. Exemplo: ${rede.exemplo}.`, attrs: 'data-campo="pp.rede_id" autocomplete="off" autocapitalize="none"', classe: 'largo' }));
}
const ROTULOS = { nome: 'Nome completo', cpf: 'CPF', registro: 'Número do registro', cnpj: 'CNPJ', regime: 'Regime tributário', municipio_iss: 'Município do serviço', inss_outra_fonte: 'INSS por outra fonte',
  rbt12: 'Receita de 12 meses', folha12: 'Folha de 12 meses', caixa: 'Mês da receita', ddd: 'DDD', telefone: 'Número do telefone', cep: 'CEP', uf: 'UF', municipio: 'Município', logradouro: 'Logradouro', rede_id: 'Identificador da rede' };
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
  if (k === 'cep' && R.soDigitos(v).length === 8) consultarCEP(R.soDigitos(v));
};
CAMPOS['pp-regime.*'] = (el) => { S.app.pp.dados[el.dataset.campo.split('.')[1]] = el.value; };
ACOES['pp-regime'] = (valor, el) => { S.app.pp.dados[el.dataset.nome] = valor; delete S.app.pp.erros[el.dataset.nome]; renderTudo(); };
ACOES['pp-campo'] = (valor, el) => {
  const k = el.dataset.nome;
  const d = S.app.pp.dados;
  d[k] = valor;
  if (k === 'pais' && valor !== 'BR') d.ddd = '';
  if (k === 'uf') d.municipio = '';
  delete S.app.pp.erros[k];
  renderTudo();
};
ACOES['pp-falha-cep'] = (v) => { S.app.pp.simularFalhaCep = v; };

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

// Confere só o passo à vista. Devolve true quando pode seguir.
function errosRegime(regime, d) {
  const e = {};
  if (!regime) { e.regime = 'Escolha o regime tributário na lista.'; return e; }
  if (!d.municipio_iss) e.municipio_iss = 'Escolha o município na lista.';
  if (regime === 'pessoa_fisica' && lerReais(d.inss_outra_fonte) == null) e.inss_outra_fonte = 'Digite o valor em reais. Digite 0,00 se não houver.';
  if (regime === 'simples') {
    if (!lerReais(d.rbt12)) e.rbt12 = 'Digite a receita dos últimos 12 meses em reais.';
    if (lerReais(d.folha12) == null) e.folha12 = 'Digite a folha dos últimos 12 meses em reais. Digite 0,00 se não houver.';
    if (!d.caixa) e.caixa = 'Escolha caixa ou competência.';
  }
  return e;
}
function validarPasso() {
  const pp = S.app.pp, d = pp.dados, e = {};
  const id = PP_PASSOS[pp.passo][0];
  if (id === 'pessoa') {
    if (d.nome.trim().split(/\s+/).length < 2) e.nome = 'Digite o nome e o sobrenome.';
    const cpf = R.validarCPF(d.cpf); if (!cpf.ok) e.cpf = cpf.msg;
  }
  if (id === 'conselho') { const reg = R.soDigitos(d.registro); if (reg.length < 3 || reg.length > 10) e.registro = 'Digite o número do registro, de 3 a 10 dígitos.'; }
  if (id === 'empresa') {
    Object.assign(e, errosRegime(d.regime, d));
    if (d.regime && d.regime !== 'pessoa_fisica') { const c = R.validarCNPJ(d.cnpj); if (!c.ok) e.cnpj = c.msg; }
  }
  if (id === 'contato') {
    const tel = R.validarTelefone({ pais: d.pais, tipo: d.tipo_tel, ddd: d.ddd, numero: d.telefone }, { ddd: D.referencia.ddd });
    if (!tel.ok) e[tel.campo === 'numero' ? 'telefone' : tel.campo] = tel.msg;
  }
  if (id === 'endereco') {
    const cep = R.validarCEP(d.cep); if (!cep.ok) e.cep = cep.msg;
    if (!d.uf) e.uf = 'Escolha a UF na lista.';
    if (!d.municipio) e.municipio = 'Escolha o município na lista.';
    else if (!MUNICIPIOS.some((m) => m[2] === d.uf && m[1] === d.municipio)) e.municipio = `O município não está na lista de ${d.uf || 'municípios'}. Escolha um nome da lista.`;
    if (!d.logradouro.trim()) e.logradouro = 'Digite o logradouro.';
  }
  if (id === 'redes' && d.rede_id.trim()) {
    const rd = R.normalizarRede(d.rede, d.rede_id, D.referencia.redes);
    if (!rd.ok) e.rede_id = rd.msg; else d.rede_id = rd.valor;
  }
  pp.erros = e;
  if (Object.keys(e).length) {
    log('passo recusado', Object.keys(e));
    renderTudo();
    const el = $(`.tela-app [id$="-${CSS.escape(Object.keys(e)[0])}"]`) || $(`.tela-app [id$="-pp-${CSS.escape(Object.keys(e)[0])}"]`);
    el && el.focus();
    return false;
  }
  return true;
}

function ppTribunal(ctx) { return conectarView(ctx, 'pp'); }
function ppModelos() {
  const m = S.app.pp.modelos;
  const itens = [['m01', 'Aceite com designação de data', 'Modelo 01'], ['m02', 'Aceite com proposta de honorários', 'Modelo 02'], ['m05', 'Pedido de adiantamento de 50%', 'Modelo 05'], ['m10', 'Laudo de avaliação', 'Modelo 10']];
  return `<p class="suave">Os modelos marcados entram prontos nas suas perícias.</p>
    <ul class="lista-check">${itens.map(([k, n, ref]) => `<li><label class="check"><input type="checkbox" data-mudar="pp-modelo" data-nome="${k}" ${m[k] ? 'checked' : ''}> ${esc(n)} <span class="suave">${esc(ref)}</span></label></li>`).join('')}</ul>`;
}
ACOES['pp-modelo'] = (v, el) => { S.app.pp.modelos[el.dataset.nome] = v; };
function ppAvisos(ctx) {
  const a = S.app.pp.avisos;
  const tipos = [['prazo', 'Prazo perto do fim'], ['intimacao', 'Intimação que abre sozinha'], ['codigo', 'Pedido de código do tribunal']];
  const linhas = tipos.map(([k, n]) => `<tr><th scope="row">${esc(n)}</th>${['celular', 'email'].map((c) => `<td><label class="check"><input type="checkbox" data-mudar="pp-aviso" data-nome="${k}:${c}" ${a[k].includes(c) ? 'checked' : ''}><span class="so-leitor">${esc(n)}, ${c === 'celular' ? 'notificação no celular' : 'e-mail'}</span></label></td>`).join('')}</tr>`).join('');
  return `<table class="tabela tabela-check"><thead><tr><th scope="col">Aviso</th><th scope="col">Celular</th><th scope="col">E-mail</th></tr></thead><tbody>${linhas}</tbody></table>
    ${campo(ctx, { nome: 'resumo', rotulo: 'Resumo diário', valor: a.resumo, opcoes: [['6h', 'Às 6h'], ['7h', 'Às 7h'], ['8h', 'Às 8h']], attrs: 'data-mudar="pp-resumo"' })}`;
}
ACOES['pp-aviso'] = (v, el) => {
  const [k, c] = el.dataset.nome.split(':');
  const lista = S.app.pp.avisos[k];
  if (v && !lista.includes(c)) lista.push(c);
  if (!v) S.app.pp.avisos[k] = lista.filter((x) => x !== c);
};
ACOES['pp-resumo'] = (v) => { S.app.pp.avisos.resumo = v; };
ACOES['pp-concluir'] = () => {
  const d = S.app.pp.dados;
  S.app.pp.concluido = true;
  if (d.regime) mudarRegime(d.regime, dadosDoRegime(d.regime, d), HOJE);
  avisar('Primeiros passos concluídos.');
  irTela(3);
};
function dadosDoRegime(regime, d) {
  const base = { municipio: d.municipio_iss || d.municipio };
  if (regime === 'pessoa_fisica') return { ...base, inss_outra_fonte: lerReais(d.inss_outra_fonte) || 0 };
  if (regime === 'simples') return { ...base, rbt12: lerReais(d.rbt12), folha12: lerReais(d.folha12) || 0, caixa: d.caixa };
  return base;
}

// ---------- componente: conectar tribunal (Primeiros passos e Tribunais)
const ehAutenticador = (trib) => trib && trib.segundo_fator === 'aplicativo autenticador';
const ehEmail = (trib) => trib && trib.segundo_fator === 'código por e-mail';
const TEXTO_ACEITE_CHAVE = 'Autorizo a plataforma a guardar a chave do meu aplicativo autenticador no cofre, separada da senha, e a gerar o código só quando o tribunal pedir. Cada uso fica na trilha. Retiro a autorização quando quiser, em Tribunais ou em Minha conta: a chave é apagada na hora.';
function conectarView(ctx, origem) {
  const c = S.app.conectar;
  const trib = D.referencia.tribunais.find((t) => t.sigla === c.tribunal);
  const nomeT = trib ? `${trib.sigla}, ${trib.sistema}` : '';
  if (c.fase === 'escolher') {
    const q = c.busca.trim().toLowerCase();
    const lista = D.referencia.tribunais.filter((t) => !q || `${t.sigla} ${t.nome} ${t.sistema}`.toLowerCase().includes(q));
    return `<div class="conectar">
      ${campo(ctx, { nome: `busca-${origem}`, rotulo: 'Buscar tribunal', tipo: 'search', valor: c.busca, dica: 'Digite a sigla, o nome ou o sistema. Exemplo: TJSC.', attrs: 'data-campo="conectar.busca" autocomplete="off"' })}
      <ul class="lista-opcoes" role="listbox" aria-label="Tribunais" data-rola="trib">${lista.map((t) => `<li role="option" aria-selected="false"><button type="button" class="opcao" data-acao="escolher-tribunal" data-arg="${t.sigla}"><b>${esc(t.sigla)}</b><span>${esc(t.nome)}</span><span class="chip ${t.leitor === 'ativo' ? 'chip-neutro' : 'chip-aviso'}">${esc(t.sistema)}${t.leitor === 'ativo' ? '' : ', leitura em implantação'}</span></button></li>`).join('') || '<li class="suave">Nenhum tribunal com esse nome. Confira a sigla.</li>'}</ul>
    </div>`;
  }
  const trocar = '<button type="button" class="btn btn-texto" data-acao="conectar-trocar">Trocar tribunal</button>';
  const cab = `<div class="conectar-cab"><div><p class="rotulo-pequeno">Tribunal escolhido</p><p class="forte">${esc(trib.nome)}</p><p class="suave">Sistema ${esc(trib.sistema)}. Segundo fator: ${esc(trib.segundo_fator)}.</p></div>${['credenciais', 'recusado'].includes(c.fase) ? trocar : ''}</div>`;
  if (c.fase === 'credenciais') {
    const impl = trib.leitor !== 'ativo';
    const forma = ehAutenticador(trib) ? `${campo(ctx, { nome: `forma-${origem}`, rotulo: 'Código de segurança', valor: c.forma, vazio: 'Escolha', opcoes: [['plataforma', 'A plataforma gera o código (recomendado)'], ['perito', 'Eu digito o código quando o tribunal pedir']], dica: 'O tribunal pede o código do aplicativo autenticador quando a sessão vence.', attrs: 'data-mudar="conectar-forma"' })}
      ${c.forma === 'plataforma' ? `<div class="aceite-caixa"><label class="check"><input type="checkbox" data-campo="conectar.aceiteChave" ${c.aceiteChave ? 'checked' : ''}> <span>${esc(TEXTO_ACEITE_CHAVE)}</span></label>
        ${campo(ctx, { nome: `chave-${origem}`, rotulo: 'Chave de configuração do aplicativo', tipo: 'password', valor: c.chave, dica: 'O texto que aparece embaixo do QR do tribunal, na hora de ligar o aplicativo autenticador.', attrs: 'data-campo="conectar.chave" autocomplete="off"' })}
        <div class="demo-faixa"><span class="rotulo-pequeno">Demonstração</span><button type="button" class="btn btn-texto" data-acao="demo-chave">Usar uma chave de demonstração</button></div></div>` : ''}`
      : ehEmail(trib) ? `<p class="alerta alerta-info">O ${esc(trib.sigla)} manda o código por e-mail. Quando o tribunal pedir, a plataforma pede o código a você.</p>` : '';
    return `<form class="conectar" data-enviar="conectar-testar" novalidate>${cab}
      ${impl ? `<div class="alerta alerta-aviso" role="status"><b>Leitura em implantação.</b> O leitor do ${esc(trib.sistema)} ainda não está pronto. Enquanto isso, a plataforma confere o DJEN todo dia e aceita a planilha exportada do tribunal.</div>` : ''}
      <div class="grade-campos">
      ${campo(ctx, { nome: `usuario-${origem}`, rotulo: `Usuário no ${trib.sigla}`, valor: c.usuario, attrs: 'data-campo="conectar.usuario" autocomplete="off"' })}
      ${campo(ctx, { nome: `senha-${origem}`, rotulo: `Senha do ${trib.sigla}`, tipo: 'password', valor: c.senha, dica: 'A senha vai para o cofre. Ninguém vê a senha, nem a HoldUp.', attrs: 'data-campo="conectar.senha" autocomplete="new-password"' })}
      </div>
      ${forma}
      <label class="check"><input type="checkbox" data-campo="conectar.autorizo" ${c.autorizo ? 'checked' : ''}> Autorizo a plataforma a guardar a senha no cofre e a usar a senha só para ler os meus processos.</label>
      ${c.erro ? `<p class="alerta alerta-erro" role="alert">${esc(c.erro)}</p>` : ''}
      <div class="rodape-acoes"><button type="submit" class="btn btn-primario">${impl ? 'Salvar conexão' : 'Testar acesso'}</button></div></form>`;
  }
  if (c.fase === 'entrando') return `<div class="conectar">${cab}<p class="andamento" role="status"><span class="girando" aria-hidden="true"></span> Entrando no ${esc(trib.sigla)}.</p></div>`;
  if (c.fase === 'codigo' || c.fase === 'recusado') {
    return `<form class="conectar" data-enviar="conectar-codigo" novalidate>${cab}
      ${c.fase === 'recusado' ? '<p class="alerta alerta-erro" role="alert">O tribunal recusou o código. O código do aplicativo muda a cada 30 segundos. A plataforma entrou de novo: digite o código novo assim que abrir o aplicativo.</p>' : ''}
      <p>O ${esc(nomeT)} pediu o código de segurança. ${ehEmail(trib) ? 'Abra o e-mail do tribunal' : `Abra o ${esc(trib.segundo_fator)}`} e digite o código de 6 dígitos.</p>
      ${campo(ctx, { nome: `codigo-${origem}`, rotulo: 'Código de segurança', valor: c.codigo, erro: c.erro, attrs: 'data-campo="conectar.codigo" inputmode="numeric" autocomplete="one-time-code" maxlength="6"', classe: 'campo-codigo' })}
      <div class="demo-faixa"><span class="rotulo-pequeno">Demonstração</span><button type="button" class="btn btn-texto" data-acao="demo-codigo" data-arg="482913">Usar um código aceito</button><button type="button" class="btn btn-texto" data-acao="demo-codigo" data-arg="111111">Usar um código recusado</button></div>
      <div class="rodape-acoes"><button type="submit" class="btn btn-primario">Enviar código</button></div>
      <p class="suave">O código nunca é guardado. A plataforma guarda só a hora do pedido e o resultado.</p></form>`;
  }
  if (c.fase === 'lendo') {
    const pct = Math.round(c.progresso);
    return `<div class="conectar">${cab}<p class="forte">${c.forma === 'plataforma' ? 'Código gerado pela plataforma e aceito.' : 'Código aceito.'} Primeira leitura em andamento.</p>
      <div class="barra-andamento" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="Primeira leitura"><span data-progresso style="width:${pct}%"></span></div>
      <p class="suave" data-progresso-texto>${progressoTexto(c)}</p></div>`;
  }
  const fim = origem === 'pp' ? '<button type="button" class="btn btn-secundario" data-acao="conectar-outro">Conectar outro tribunal</button>' : '<button type="button" class="btn btn-primario" data-acao="fechar">Fechar</button>';
  if (c.fase === 'pronto') {
    return `<div class="conectar">${cab}<div class="alerta alerta-ok" role="status">${chipEstado('concluido', 'Lida e conferida')} <span>Em 06/12/2026 às 10h42: ${c.processos} processos e ${c.documentos} documentos.</span></div>
      ${c.forma === 'plataforma' ? '<p class="suave">Código de segurança: gerado pela plataforma. Retire a autorização em Tribunais quando quiser.</p>' : ''}
      <div class="rodape-acoes">${fim}</div></div>`;
  }
  if (c.fase === 'implantacao') {
    return `<div class="conectar">${cab}<div class="alerta alerta-aviso" role="status"><b>Conexão salva. Leitura em implantação.</b> Você recebe um aviso quando a leitura do ${esc(trib.sistema)} começar. Até lá, a plataforma confere o DJEN todo dia.</div>
      <div class="rodape-acoes">${fim}</div></div>`;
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
  if (k === 'autorizo' || k === 'aceiteChave') { c[k] = el.checked; return; }
  if (k === 'codigo') el.value = R.soDigitos(el.value).slice(0, 6);
  c[k] = el.value;
  if (k === 'busca') renderTudo();
};
ACOES['conectar-forma'] = (v) => { S.app.conectar.forma = v; S.app.conectar.erro = ''; renderTudo(); };
ACOES['demo-chave'] = () => { S.app.conectar.chave = 'JBSWY3DPEHPK3PXP'; renderTudo(); };
ACOES['escolher-tribunal'] = (sigla) => { Object.assign(S.app.conectar, { tribunal: sigla, fase: 'credenciais', erro: '', forma: '' }); renderTudo(); };
ACOES['conectar-trocar'] = () => { S.app.conectar = novoConectar(); renderTudo(); };
ACOES['conectar-outro'] = ACOES['conectar-trocar'];
let simTimer = null;
function pararSimulacao() { if (simTimer) { clearInterval(simTimer); clearTimeout(simTimer); simTimer = null; } }
ACOES['conectar-testar'] = () => {
  const c = S.app.conectar;
  const trib = D.referencia.tribunais.find((t) => t.sigla === c.tribunal);
  if (!c.usuario.trim() || !c.senha) { c.erro = 'Digite o usuário e a senha do tribunal.'; renderTudo(); return; }
  if (ehAutenticador(trib) && !c.forma) { c.erro = 'Escolha como o código de segurança chega ao tribunal.'; renderTudo(); return; }
  if (c.forma === 'plataforma' && !c.aceiteChave) { c.erro = 'Marque a autorização da chave do aplicativo autenticador, ou escolha digitar o código.'; renderTudo(); return; }
  if (c.forma === 'plataforma' && c.chave.replace(/\s/g, '').length < 16) { c.erro = 'Digite a chave de configuração do aplicativo, com 16 letras ou mais.'; renderTudo(); return; }
  if (!c.autorizo) { c.erro = 'Marque a autorização para a plataforma guardar a senha no cofre.'; renderTudo(); return; }
  c.erro = '';
  if (trib.leitor !== 'ativo') { c.fase = 'implantacao'; c.senha = ''; registrarConexao(trib, 'implantacao', ehEmail(trib) ? 'email' : (c.forma || 'perito')); renderTudo(); return; }
  c.fase = 'entrando'; c.senha = ''; c.chave = ''; renderTudo();
  pararSimulacao();
  simTimer = setTimeout(() => { if (c.forma === 'plataforma') iniciarLeitura(c); else { c.fase = 'codigo'; c.codigo = ''; renderTudo(); } }, 1200);
};
ACOES['demo-codigo'] = (cod) => { S.app.conectar.codigo = cod; renderTudo(); };
ACOES['conectar-codigo'] = () => {
  const c = S.app.conectar;
  if (!/^\d{6}$/.test(c.codigo)) { c.erro = 'Digite os 6 dígitos do código.'; renderTudo(); return; }
  c.erro = '';
  if (c.codigo === '111111') { c.recusas++; c.fase = 'recusado'; c.codigo = ''; log('código recusado na simulação'); renderTudo(); return; }
  c.codigo = '';
  iniciarLeitura(c);
};
function iniciarLeitura(c) {
  c.fase = 'lendo'; c.progresso = 0; renderTudo();
  pararSimulacao();
  simTimer = setInterval(() => {
    c.progresso = Math.min(100, c.progresso + (reduzMovimento() ? 25 : 4));
    $$('[data-progresso]').forEach((b) => { b.style.width = c.progresso + '%'; b.parentElement.setAttribute('aria-valuenow', String(Math.round(c.progresso))); });
    $$('[data-progresso-texto]').forEach((t) => { t.textContent = progressoTexto(c); });
    if (c.progresso >= 100) {
      pararSimulacao();
      Object.assign(c, { fase: 'pronto', processos: PRIMEIRA.processos, documentos: PRIMEIRA.documentos });
      const trib = D.referencia.tribunais.find((t) => t.sigla === c.tribunal);
      registrarConexao(trib, 'conferida', ehEmail(trib) ? 'email' : (c.forma || 'perito'));
      renderTudo();
    }
  }, 120);
}
function registrarConexao(trib, situacao, forma) {
  const lista = S.app.conexoes;
  const atual = lista.find((x) => x.tribunal === trib.sigla);
  const nova = { tribunal: trib.sigla, sistema: trib.sistema, situacao, ultima: '06/12/2026 às 10h42', processos: situacao === 'conferida' ? PRIMEIRA.processos : 0, codigo: forma,
    motivo: situacao === 'implantacao' ? `O leitor do ${trib.sistema} está em implantação. O DJEN é conferido todo dia.` : '' };
  if (atual) Object.assign(atual, nova); else lista.push(nova);
  (S.app.historico[trib.sigla] = S.app.historico[trib.sigla] || []).unshift(['06/12/2026 10h41', 'Testar acesso', situacao === 'conferida' ? (forma === 'plataforma' ? 'Código gerado pela plataforma e aceito' : 'Código pedido e aceito') : 'Acesso salvo; leitura em implantação']);
  if (forma === 'plataforma') autorizarChave(trib.sigla);
}
function autorizarChave(sigla) {
  const lista = S.app.conta.autorizacoes;
  const nome = `Código do ${sigla} gerado pela plataforma`;
  if (!lista.some((a) => a.nome === nome)) lista.push({ id: 'au-' + sigla, nome, desde: HOJE, efeito: `A chave do aplicativo autenticador é apagada na hora. O ${sigla} volta a pedir o código a você.` });
  S.app.admin.trilha.unshift({ id: 'tc' + Date.now(), quando: '2026-12-06 10:42', conta: 'C-001', quem: 'Perita', acao: 'Autorização da chave dada', objeto: `Conexão ${sigla}`, resultado: 'Chave no cofre' });
}

// janela do código de um tribunal já conectado
ACOES['digitar-codigo'] = (sigla) => {
  S.app.teste = { tribunal: sigla, fase: 'codigo', codigo: '', erro: '' };
  abrirJanela({ titulo: `Código do ${sigla}`, largura: 'estreita', view: codigoView, sobre: true });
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
// Tela 11: Tribunais
// =====================================================================
const FORMA_CODIGO = { plataforma: 'Gerado pela plataforma', perito: 'Você digita quando o tribunal pede', email: 'Por e-mail: você digita quando o tribunal pede' };
function telaTribunais(ctx) {
  const lista = S.app.conexoes.map((c) => {
    const t = S.app.teste.cartao === c.tribunal ? S.app.teste : null;
    const trib = D.referencia.tribunais.find((x) => x.sigla === c.tribunal);
    const autoriz = S.app.conta.autorizacoes.find((a) => a.nome === `Código do ${c.tribunal} gerado pela plataforma`);
    const codigoLinha = `<p class="conexao-codigo"><span class="rotulo-pequeno">Código de segurança</span> ${esc(FORMA_CODIGO[c.codigo] || FORMA_CODIGO.perito)}${c.codigo === 'plataforma' && autoriz ? `, autorizado em ${R.data(autoriz.desde)}` : ''}</p>`;
    const botaoCodigo = c.codigo === 'plataforma' ? `<button type="button" class="btn btn-secundario btn-peq" data-acao="retirar-chave" data-arg="${c.tribunal}">Retirar autorização</button>`
      : ehAutenticador(trib) ? `<button type="button" class="btn btn-texto btn-peq" data-acao="autorizar-chave" data-arg="${c.tribunal}">A plataforma gera o código</button>` : '';
    return `<li class="conexao ${c.situacao === 'sem_leitura' ? 'borda-sem_leitura' : ''}">
      <div class="conexao-topo"><div><h3>${esc(c.tribunal)}</h3><p class="suave">${esc(trib.nome)}, ${esc(c.sistema)}</p></div>${situacaoConexao(c)}</div>
      ${c.processos || c.motivo ? `<p>${c.processos ? `${plural(c.processos, 'processo acompanhado', 'processos acompanhados')}.` : ''} ${esc(c.motivo || '')}</p>` : ''}
      ${codigoLinha}
      ${t && t.fase === 'entrando' ? `<p class="andamento" role="status"><span class="girando" aria-hidden="true"></span> Testando o acesso ao ${esc(c.tribunal)}.</p>` : ''}
      ${t && t.fase === 'ok' ? `<p class="alerta alerta-ok" role="status">Acesso aceito. ${esc(c.tribunal)} lido e conferido às 10h46.</p>` : ''}
      <div class="linha-acoes">
        ${c.situacao === 'sem_leitura' ? `<button type="button" class="btn btn-primario btn-peq" data-acao="digitar-codigo" data-arg="${c.tribunal}">Digitar código</button>` : ''}
        <button type="button" class="btn btn-secundario btn-peq" data-acao="testar-acesso" data-arg="${c.tribunal}">Testar acesso</button>
        <button type="button" class="btn btn-secundario btn-peq" data-acao="trocar-senha" data-arg="${c.tribunal}">Trocar senha</button>
        ${botaoCodigo}
        <button type="button" class="btn btn-texto btn-peq" data-acao="historico-senha" data-arg="${c.tribunal}">Uso da senha</button>
      </div></li>`;
  }).join('');
  return {
    cabeca: `<div class="tela-titulo tela-titulo-acao"><h1>Tribunais</h1><button type="button" class="btn btn-primario btn-peq" data-acao="conectar-novo">Conectar tribunal</button></div>`,
    miolo: `<section aria-label="Conexões">${tituloSecao(11, 'conexoes')}<ul class="conexoes">${lista}</ul></section>
      <section aria-label="Código de segurança">${tituloSecao(11, 'codigo')}<p class="suave">Nos tribunais com aplicativo autenticador, escolha se a plataforma gera o código ou se você digita o código. O tribunal que manda o código por e-mail continua pedindo o código a você.</p></section>
      <section aria-label="Uso da senha">${tituloSecao(11, 'historico')}<p class="suave">Toque em "Uso da senha" no tribunal para ver cada uso, com a data e o resultado.</p></section>`
  };
}
function situacaoConexao(c) {
  if (c.situacao === 'conferida') return chipEstado('concluido', `Lida e conferida em ${c.ultima}`);
  if (c.situacao === 'sem_leitura') return chipEstado('sem_leitura', `Sem leitura desde ${c.ultima}`);
  return `<span class="chip chip-neutro">Leitura em implantação; DJEN conferido em ${esc(c.ultima)}</span>`;
}
ACOES['retirar-chave'] = (sigla) => abrirJanela({
  titulo: `Retirar autorização do ${sigla}`, largura: 'estreita', sobre: true,
  html: `<p>A chave do aplicativo autenticador do ${esc(sigla)} é apagada agora. Quando a sessão vencer, o ${esc(sigla)} pede o código e a plataforma pede o código a você.</p>
    <div class="janela-acoes"><button type="button" class="btn btn-secundario" data-acao="fechar">Cancelar</button><button type="button" class="btn btn-primario" data-acao="retirar-chave-ok" data-arg="${sigla}">Retirar autorização</button></div>`
});
ACOES['retirar-chave-ok'] = (sigla) => {
  const c = S.app.conexoes.find((x) => x.tribunal === sigla);
  c.codigo = 'perito';
  S.app.conta.autorizacoes = S.app.conta.autorizacoes.filter((a) => a.nome !== `Código do ${sigla} gerado pela plataforma`);
  (S.app.historico[sigla] = S.app.historico[sigla] || []).unshift(['06/12/2026 10h50', 'Autorização retirada', 'Chave do autenticador apagada']);
  S.app.admin.trilha.unshift({ id: 'tr' + Date.now(), quando: '2026-12-06 10:50', conta: 'C-001', quem: 'Perita', acao: 'Autorização da chave retirada', objeto: `Conexão ${sigla}`, resultado: 'Chave apagada' });
  fecharJanela(); renderTudo(); avisar(`Autorização retirada. O ${sigla} volta a pedir o código a você.`);
};
ACOES['autorizar-chave'] = (sigla) => {
  S.app.teste = { tribunal: sigla, aceite: false, chave: '', erro: '' };
  abrirJanela({
    titulo: `Código do ${sigla} pela plataforma`, largura: 'media', sobre: true,
    view: () => { const t = S.app.teste; return `<form data-enviar="autorizar-chave-ok" data-arg="${sigla}" novalidate>
      <label class="check"><input type="checkbox" data-campo="autoriz.aceite" ${t.aceite ? 'checked' : ''}> <span>${esc(TEXTO_ACEITE_CHAVE)}</span></label>
      <div class="campo"><label for="aut-chave">Chave de configuração do aplicativo</label><input id="aut-chave" type="password" autocomplete="off" data-campo="autoriz.chave" value="${esc(t.chave)}"><p class="campo-dica">O texto embaixo do QR do tribunal, na hora de ligar o aplicativo.</p></div>
      <div class="demo-faixa"><span class="rotulo-pequeno">Demonstração</span><button type="button" class="btn btn-texto" data-acao="demo-chave-jan">Usar uma chave de demonstração</button></div>
      ${t.erro ? `<p class="alerta alerta-erro" role="alert">${esc(t.erro)}</p>` : ''}
      <div class="janela-acoes"><button type="submit" class="btn btn-primario">Autorizar</button></div></form>`; }
  });
};
CAMPOS['autoriz.*'] = (el) => { const k = el.dataset.campo.split('.')[1]; S.app.teste[k] = el.type === 'checkbox' ? el.checked : el.value; };
ACOES['demo-chave-jan'] = () => { S.app.teste.chave = 'JBSWY3DPEHPK3PXP'; atualizarJanela(); };
ACOES['autorizar-chave-ok'] = (sigla) => {
  const t = S.app.teste;
  if (!t.aceite) { t.erro = 'Marque a autorização para seguir.'; atualizarJanela(); return; }
  if (t.chave.replace(/\s/g, '').length < 16) { t.erro = 'Digite a chave de configuração, com 16 letras ou mais.'; atualizarJanela(); return; }
  S.app.conexoes.find((x) => x.tribunal === sigla).codigo = 'plataforma';
  autorizarChave(sigla);
  fecharJanela(); renderTudo(); avisar(`Pronto. A plataforma gera o código do ${sigla}.`);
};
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
    (S.app.historico[sigla] = S.app.historico[sigla] || []).unshift(['06/12/2026 10h46', 'Testar acesso', c.codigo === 'plataforma' ? 'Código gerado pela plataforma; acesso aceito' : 'Acesso aceito']);
    renderTudo();
  }, 1400);
};
ACOES['trocar-senha'] = (sigla) => abrirJanela({
  titulo: `Trocar a senha do ${sigla}`, largura: 'estreita', sobre: true,
  html: `<form data-enviar="senha-salvar" data-arg="${sigla}" novalidate>
    <p>Troque a senha primeiro no ${esc(sigla)}. Depois digite a senha nova aqui.</p>
    <div class="campo"><label for="nova-senha">Senha nova</label><input id="nova-senha" type="password" autocomplete="new-password" autofocus></div>
    <div class="campo"><label for="nova-senha2">Repita a senha nova</label><input id="nova-senha2" type="password" autocomplete="new-password"></div>
    <p class="campo-erro" id="senha-erro" hidden></p>
    <p class="suave">A senha vai para o cofre. Ninguém vê a senha, nem a HoldUp.</p>
    <div class="janela-acoes"><button type="submit" class="btn btn-primario">Salvar senha</button></div></form>`
});
ACOES['senha-salvar'] = (sigla) => {
  const s1 = $('#nova-senha').value, s2 = $('#nova-senha2').value;
  const erro = !s1 ? 'Digite a senha nova.' : s1 !== s2 ? 'As 2 senhas não são iguais. Digite de novo.' : '';
  if (erro) { const e = $('#senha-erro'); e.textContent = erro; e.hidden = false; $('#nova-senha').setAttribute('aria-invalid', 'true'); $('#nova-senha').focus(); return; }
  (S.app.historico[sigla] = S.app.historico[sigla] || []).unshift(['06/12/2026 10h47', 'Senha trocada', 'Senha nova no cofre']);
  fecharJanela(); renderTudo(); avisar(`Senha do ${sigla} trocada. A próxima leitura usa a senha nova.`);
};
ACOES['historico-senha'] = (sigla) => abrirJanela({
  titulo: `Uso da senha do ${sigla}`, largura: 'media', sobre: true,
  view: () => `<table class="tabela tabela-lista"><thead><tr><th scope="col">Data</th><th scope="col">Uso</th><th scope="col">Resultado</th></tr></thead><tbody>${(S.app.historico[sigla] || []).map(([d, u, r]) => `<tr><td data-rotulo="Data" class="tabular">${esc(d)}</td><td data-rotulo="Uso">${esc(u)}</td><td data-rotulo="Resultado">${esc(r)}</td></tr>`).join('')}</tbody></table><p class="suave">A senha nunca aparece. O código de segurança e a chave do autenticador nunca são guardados na trilha.</p>`
});
