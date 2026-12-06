// src/imposto.js
// Imposto da parcela pela regra do regime, na data do fato. Fonte única: a página e os testes usam este arquivo.
// Nenhum número fiscal fica aqui: alíquota, faixa, teto, limite e parcela a deduzir vêm das linhas de parametros.csv,
// lidas pelo montar.py. Conta em centavos inteiros e frações exatas (BigInt), com arredondamento meio para cima.
(function (raiz) {
  'use strict';

  const B = (x) => BigInt(x);
  const fr = (n, d) => ({ n: B(n), d: B(d == null ? 1 : d) });
  const vezes = (a, b) => ({ n: a.n * b.n, d: a.d * b.d });
  function arred(f) {
    if (f.n >= 0n) return Number((2n * f.n + f.d) / (2n * f.d));
    return -Number((2n * -f.n + f.d) / (2n * f.d));
  }
  const maior = (a, b) => a.n * b.d >= b.n * a.d;

  const fmt = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const reais = (c) => 'R$ ' + fmt.format(c / 100);
  // Percentual guardado como fração do todo: [275, 1000] é 27,5%.
  function pct(f) {
    const v = Number(f.n) / Number(f.d) * 100;
    const casas = Math.abs(v * 100 - Math.round(v * 100)) < 1e-9 ? (Number.isInteger(v) ? 0 : (Number.isInteger(v * 10) ? 1 : 2)) : 4;
    return v.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas }) + '%';
  }

  // Linha vigente na data: início vazio vale desde sempre; fim vazio vale até hoje. Com 2 linhas, vale a de início mais novo.
  function vigentes(P, teste, data) {
    const porChave = new Map();
    P.forEach((r) => {
      if (!teste(r.chave)) return;
      if (r.inicio && r.inicio > data) return;
      if (r.fim && r.fim < data) return;
      const atual = porChave.get(r.chave);
      if (!atual || (r.inicio || '') > (atual.inicio || '')) porChave.set(r.chave, r);
    });
    return [...porChave.values()];
  }

  class FaltaRegra extends Error {
    constructor(chave, data) { super(`Sem regra vigente em ${data.split('-').reverse().join('/')} para ${chave}.`); this.chave = chave; }
  }

  function contexto(P, data) {
    const usadas = [];
    const usar = (r) => { if (r && !usadas.includes(r)) usadas.push(r); return r; };
    const req = (chave) => {
      const r = vigentes(P, (c) => c === chave, data)[0];
      if (!r) throw new FaltaRegra(chave, data);
      return usar(r);
    };
    const prefixo = (p) => vigentes(P, (c) => c.startsWith(p), data);
    const reqPrefixo = (p, nome) => {
      const rs = prefixo(p);
      if (!rs.length) throw new FaltaRegra(nome || p, data);
      return rs;
    };
    const fracao = (r) => fr(r.num[0], r.num[1]);
    return { usadas, usar, req, prefixo, reqPrefixo, fracao };
  }

  function faixaDe(rs, valor, nome, data) {
    const ordem = [...rs].sort((a, b) => a.de - b.de);
    const f = ordem.find((r) => valor >= r.de && (r.ate == null || valor <= r.ate));
    if (!f) throw new FaltaRegra(nome, data);
    return f;
  }

  // ---------- pessoa física: INSS do contribuinte individual e IR pela tabela mensal com a redução
  function pessoaFisica(e, P) {
    const c = contexto(P, e.data);
    const itens = [];
    const bruto = e.bruto;
    const pagaPF = e.pagador === 'parte_pf';
    // INSS
    if (pagaPF) {
      const aliq = c.req('inss_ci_aliquota');
      const tetos = c.reqPrefixo('inss_teto_', 'teto do INSS');
      const teto = c.usar(tetos[0]);
      const outra = e.inssOutraFonte || 0;
      const base = Math.max(0, Math.min(bruto, teto.num - outra));
      const inss = arred(vezes(fr(base), c.fracao(aliq)));
      itens.push({ id: 'inss', rotulo: 'INSS do contribuinte individual', valor: inss, soma: true,
        memoria: [`${pct(c.fracao(aliq))} de ${reais(base)} = ${reais(inss)}`, `Teto do mês: ${reais(teto.num)}${outra ? `; já contribuiu ${reais(outra)} por outra fonte` : ''}.`],
        fontes: [aliq.id, teto.id], quem_paga: 'Você paga pela guia do INSS' });
    } else {
      const ret = e.retido && e.retido.inss;
      itens.push({ id: 'inss', rotulo: 'INSS retido por quem pagou', valor: ret == null ? 0 : ret, soma: true,
        memoria: [ret == null ? 'O comprovante não mostra retenção de INSS. Confira com quem pagou.' : `Valor do comprovante: ${reais(ret)}.`],
        fontes: [], quem_paga: 'Retido na fonte', alerta: ret == null });
    }
    // IR pela tabela mensal
    const desc = c.req('irpf_desconto_simplificado_mensal');
    const rendimento = bruto + (e.outrasRendas || 0);
    const base = Math.max(0, rendimento - desc.num);
    const faixa = c.usar(faixaDe(c.reqPrefixo('irpf_tabela_mensal_f', 'tabela mensal do IR'), base, 'faixa da tabela mensal do IR', e.data));
    const bruto_ir = arred(vezes(fr(base), c.fracao(faixa)));
    const imp = Math.max(0, bruto_ir - faixa.pd);
    // Redução da Lei 15.270/2025: sem linha vigente na data, não há redução.
    const rAte = c.prefixo('irpf_reducao_mensal_ate')[0];
    const rTr = c.prefixo('irpf_reducao_mensal_transicao')[0];
    let red = 0; let memRed = 'Sem redução vigente nesta data';
    if (rAte && rTr) {
      c.usar(rAte); c.usar(rTr);
      if (rendimento <= rAte.ate) { red = Math.min(rAte.num, imp); memRed = `Redução até ${reais(rAte.num)}, limitada ao imposto: ${reais(red)}`; }
      else if (rendimento <= rTr.ate) {
        const parte = arred(vezes(fr(rendimento), fr(rTr.formula.b[0], rTr.formula.b[1])));
        red = Math.max(0, rTr.formula.a - parte);
        memRed = `Redução = ${reais(rTr.formula.a)} - ${String(Number(rTr.formula.b[0]) / Number(rTr.formula.b[1])).replace('.', ',')} x ${reais(rendimento)} = ${reais(red)}`;
      } else memRed = `Rendimento acima de ${reais(rTr.ate)}: sem redução`;
    }
    red = Math.min(red, imp);
    const ir = imp - red;
    const memIR = [
      `Base = ${reais(rendimento)} - ${reais(desc.num)} (desconto simplificado) = ${reais(base)}`,
      `Tabela: ${reais(base)} x ${pct(c.fracao(faixa))} - ${reais(faixa.pd)} = ${reais(imp)}`,
      memRed,
      `IR = ${reais(imp)} - ${reais(red)} = ${reais(ir)}`
    ];
    if (pagaPF) {
      itens.push({ id: 'ir', rotulo: 'IR pelo carnê-leão', valor: ir, soma: true, memoria: memIR, fontes: [desc.id, faixa.id].concat(rAte && rTr ? [rAte.id, rTr.id] : []), quem_paga: 'Você paga pelo carnê-leão' });
    } else {
      const ret = e.retido && e.retido.ir;
      itens.push({ id: 'ir', rotulo: 'IR retido por quem pagou', valor: ret == null ? ir : ret, soma: true,
        memoria: memIR.concat(ret == null ? ['O comprovante não mostra retenção de IR. A conta mostra o IR pela tabela. Confira com o contador.'] : [`Valor retido no comprovante: ${reais(ret)}. Diferença para a tabela: ${reais(ret - ir)}.`]),
        fontes: [desc.id, faixa.id].concat(rAte && rTr ? [rAte.id, rTr.id] : []), quem_paga: 'Retido na fonte', alerta: ret == null });
    }
    // ISS fixo do autônomo: fora da conta enquanto o valor não for confirmado
    const iss = c.prefixo('iss_' + (e.municipioChave || '') + '_autonomo');
    itens.push({ id: 'iss', rotulo: 'ISS fixo do autônomo', valor: null, soma: false,
      memoria: [iss.length ? 'Valor fixo por profissional, sem relação com o honorário. A forma de cobrança está a confirmar: fica fora da conta.' : 'Município sem lei conferida: o ISS não é calculado.'],
      fontes: iss.map((r) => c.usar(r).id) });
    return { itens, usadas: c.usadas };
  }

  // ---------- Simples Nacional: fator r, anexo, faixa e alíquota efetiva
  function simples(e, P) {
    const c = contexto(P, e.data);
    const d = e.dados;
    const lim = c.req('simples_fator_r_limite');
    const r = fr(d.folha12, d.rbt12);
    const anexo = maior(r, c.fracao(lim)) ? 'III' : 'V';
    const faixas = c.reqPrefixo(anexo === 'III' ? 'simples_anexo3_f' : 'simples_anexo5_f', 'faixas do Anexo ' + anexo);
    const faixa = c.usar(faixaDe(faixas, d.rbt12, 'faixa do Anexo ' + anexo, e.data));
    const ef = c.req('simples_aliquota_efetiva');
    const a = c.fracao(faixa);
    const efetiva = { n: B(d.rbt12) * a.n - B(faixa.pd) * a.d, d: B(d.rbt12) * a.d };
    const das = arred(vezes(fr(e.bruto), efetiva));
    const efetivaPct = pct(efetiva);
    const itens = [{ id: 'das', rotulo: 'DAS do Simples Nacional', valor: das, soma: true,
      memoria: [
        `Fator r = ${reais(d.folha12)} / ${reais(d.rbt12)} = ${pct(r)}; limite ${pct(c.fracao(lim))}: Anexo ${anexo}`,
        `Faixa da receita de 12 meses: ${pct(a)}, parcela a deduzir ${reais(faixa.pd)}`,
        `Alíquota efetiva = (${reais(d.rbt12)} x ${pct(a)} - ${reais(faixa.pd)}) / ${reais(d.rbt12)} = ${efetivaPct}`,
        `DAS = ${reais(e.bruto)} x ${efetivaPct} = ${reais(das)}`
      ], fontes: [lim.id, faixa.id, ef.id], quem_paga: 'Você paga pelo DAS' }];
    const caixa = c.prefixo('simples_regime_caixa_permitido')[0];
    const caixaPermitido = caixa && /^permitid/i.test(String(caixa.valor_texto || '').trim());
    if (d.caixa === 'caixa' && caixa) c.usar(caixa);
    if (d.caixa === 'caixa' && !caixaPermitido) itens.push({ id: 'caixa', rotulo: 'Regime de caixa', valor: null, soma: false, alerta: true, memoria: ['Nesta data o Simples só aceita a competência. Confira o mês da receita com o contador.'], fontes: [] });
    return { itens, usadas: c.usadas, anexo };
  }

  // ---------- lucro presumido: IRPJ, adicional, CSLL, PIS, Cofins e ISS do município
  function lucroPresumido(e, P) {
    const c = contexto(P, e.data);
    const rec = e.bruto;
    const presIR = c.req('lp_presuncao_irpj_servico');
    const aliqIR = c.req('lp_irpj_aliquota');
    const adic = c.req('lp_irpj_adicional');
    const periodo = c.req('lp_periodo_apuracao');
    const presCS = c.req('lp_presuncao_csll_servico');
    const aliqCS = c.req('lp_csll_aliquota');
    const pis = c.req('lp_pis_cumulativo');
    const cof = c.req('lp_cofins_cumulativo');
    const bIR = arred(vezes(fr(rec), c.fracao(presIR)));
    const irpj = arred(vezes(fr(bIR), c.fracao(aliqIR)));
    const limite = periodo.meses * adic.limite;
    const baseTri = bIR + (e.dados && e.dados.baseTrimestreOutros || 0);
    const vAdic = arred(vezes(fr(Math.max(0, baseTri - limite)), c.fracao(adic)));
    const bCS = arred(vezes(fr(rec), c.fracao(presCS)));
    const csll = arred(vezes(fr(bCS), c.fracao(aliqCS)));
    const vPis = arred(vezes(fr(rec), c.fracao(pis)));
    const vCof = arred(vezes(fr(rec), c.fracao(cof)));
    const itens = [
      { id: 'irpj', rotulo: 'IRPJ', valor: irpj, soma: true, memoria: [`Base ${pct(c.fracao(presIR))} de ${reais(rec)} = ${reais(bIR)}`, `${pct(c.fracao(aliqIR))} de ${reais(bIR)} = ${reais(irpj)}`], fontes: [presIR.id, aliqIR.id] },
      { id: 'adicional', rotulo: 'Adicional do IRPJ', valor: vAdic, soma: true, memoria: [`${pct(c.fracao(adic))} sobre o que passa de ${reais(limite)} no trimestre (${periodo.meses} x ${reais(adic.limite)})`, `Base do trimestre ${reais(baseTri)}: ${reais(vAdic)}`], fontes: [adic.id, periodo.id] },
      { id: 'csll', rotulo: 'CSLL', valor: csll, soma: true, memoria: [`Base ${pct(c.fracao(presCS))} de ${reais(rec)} = ${reais(bCS)}`, `${pct(c.fracao(aliqCS))} de ${reais(bCS)} = ${reais(csll)}`], fontes: [presCS.id, aliqCS.id] },
      { id: 'pis', rotulo: 'PIS', valor: vPis, soma: true, memoria: [`${pct(c.fracao(pis))} de ${reais(rec)} = ${reais(vPis)}`], fontes: [pis.id] },
      { id: 'cofins', rotulo: 'Cofins', valor: vCof, soma: true, memoria: [`${pct(c.fracao(cof))} de ${reais(rec)} = ${reais(vCof)}`], fontes: [cof.id] },
    ];
    const issR = c.prefixo('iss_' + (e.municipioChave || '') + '_17_09')[0];
    if (issR) {
      c.usar(issR);
      const v = arred(vezes(fr(rec), c.fracao(issR)));
      itens.push({ id: 'iss', rotulo: 'ISS do município', valor: v, soma: true, memoria: [`${pct(c.fracao(issR))} de ${reais(rec)} = ${reais(v)}`], fontes: [issR.id] });
    } else {
      itens.push({ id: 'iss', rotulo: 'ISS do município', valor: null, soma: false, alerta: true, memoria: ['Município sem lei conferida: o ISS não é calculado.'], fontes: [] });
    }
    // CBS e IBS de teste: só informativos; a nota da linha diz a vigência e a dispensa
    [['cbs_teste_', 'cbs'], ['ibs_teste_', 'ibs']].forEach(([p, id]) => {
      const r = c.prefixo(p)[0];
      if (!r) return;
      c.usar(r);
      const v = arred(vezes(fr(rec), c.fracao(r)));
      itens.push({ id, rotulo: `${r.tributo} (só informativo)`, valor: v, soma: false, memoria: [`${pct(c.fracao(r))} de ${reais(rec)} = ${reais(v)}.`, `${r.nota}. Não é recolhido por quem cumpre as obrigações acessórias (${r.segundo_caminho}).`], fontes: [r.id] });
    });
    return { itens, usadas: c.usadas };
  }

  const CALC = { pessoa_fisica: pessoaFisica, simples: simples, lucro_presumido: lucroPresumido };

  // e: { regime, data (aaaa-mm-dd), bruto (centavos), pagador, retido: {ir, inss}, dados, municipioChave, inssOutraFonte, outrasRendas }
  // P: linhas de parâmetro já lidas. Devolve o cálculo com os itens, o total, as linhas usadas e a situação.
  function calcular(e, P) {
    const fn = CALC[e.regime];
    if (!fn) return { situacao: 'sem_regra', motivo: 'Regime que a plataforma não calcula.', itens: [], total: 0, usadas: [] };
    try {
      const r = fn(e, P);
      const total = r.itens.filter((i) => i.soma).reduce((s, i) => s + (i.valor || 0), 0);
      return { situacao: 'calculado', itens: r.itens, total, usadas: r.usadas.map((u) => u.id), anexo: r.anexo };
    } catch (err) {
      if (err instanceof FaltaRegra) return { situacao: 'sem_regra', motivo: err.message, chave: err.chave, itens: [], total: 0, usadas: [] };
      throw err;
    }
  }

  const Imposto = { calcular, vigentes, reais, pct, arred, fr };
  if (typeof module !== 'undefined' && module.exports) module.exports = Imposto;
  else raiz.Imposto = Imposto;
})(typeof window !== 'undefined' ? window : globalThis);
