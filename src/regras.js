// src/regras.js
// Regras do cadastro e dos estados. Fonte única: a página e os testes usam este arquivo.
(function (raiz) {
  'use strict';

  const soDigitos = (s) => String(s == null ? '' : s).replace(/\D+/g, '');

  function digitosRepetidos(d) { return /^(\d)\1+$/.test(d); }

  function validarCPF(entrada) {
    const d = soDigitos(entrada);
    if (d.length !== 11) return { ok: false, msg: 'Digite os 11 dígitos do CPF.' };
    if (digitosRepetidos(d)) return { ok: false, msg: 'O CPF não confere. Confira os números digitados.' };
    for (let t = 9; t < 11; t++) {
      let soma = 0;
      for (let i = 0; i < t; i++) soma += Number(d[i]) * (t + 1 - i);
      const dv = ((soma * 10) % 11) % 10;
      if (dv !== Number(d[t])) return { ok: false, msg: 'O CPF não confere. Confira os 2 últimos dígitos.' };
    }
    return { ok: true, valor: d };
  }

  function validarCNPJ(entrada) {
    const d = soDigitos(entrada);
    if (d.length !== 14) return { ok: false, msg: 'Digite os 14 dígitos do CNPJ.' };
    if (digitosRepetidos(d)) return { ok: false, msg: 'O CNPJ não confere. Confira os números digitados.' };
    const pesos = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    for (let t = 12; t < 14; t++) {
      let soma = 0;
      const p = pesos.slice(13 - t);
      for (let i = 0; i < t; i++) soma += Number(d[i]) * p[i];
      const r = soma % 11;
      const dv = r < 2 ? 0 : 11 - r;
      if (dv !== Number(d[t])) return { ok: false, msg: 'O CNPJ não confere. Confira os 2 últimos dígitos.' };
    }
    return { ok: true, valor: d };
  }

  // tel: { pais: 'BR', tipo: 'celular' | 'fixo', ddd: '48', numero: '99999-0000' }
  // ref: { ddd: [{ddd, uf}] }
  function validarTelefone(tel, ref) {
    const numero = soDigitos(tel.numero);
    if (!tel.pais) return { ok: false, campo: 'pais', msg: 'Escolha o país na lista.' };
    if (tel.pais !== 'BR') {
      if (numero.length < 6 || numero.length > 15) return { ok: false, campo: 'numero', msg: 'Digite o número com 6 a 15 dígitos, sem o código do país.' };
      return { ok: true, valor: { pais: tel.pais, ddd: '', numero } };
    }
    const ddd = soDigitos(tel.ddd);
    if (!ddd) return { ok: false, campo: 'ddd', msg: 'Escolha o DDD na lista.' };
    if (!ref.ddd.some((x) => x.ddd === ddd)) return { ok: false, campo: 'ddd', msg: `O DDD ${ddd} não existe. Escolha o DDD na lista.` };
    if (tel.tipo === 'fixo') {
      if (!/^[2-5]\d{7}$/.test(numero)) return { ok: false, campo: 'numero', msg: 'Telefone fixo tem 8 dígitos e começa com 2, 3, 4 ou 5. Exemplo: 3333-0000.' };
    } else if (!/^9\d{8}$/.test(numero)) {
      return { ok: false, campo: 'numero', msg: 'Celular tem 9 dígitos e começa com 9. Exemplo: 99999-0000.' };
    }
    return { ok: true, valor: { pais: 'BR', ddd, numero } };
  }

  function validarCEP(entrada) {
    const d = soDigitos(entrada);
    if (d.length !== 8) return { ok: false, msg: 'Digite os 8 dígitos do CEP.' };
    if (digitosRepetidos(d) && d[0] === '0') return { ok: false, msg: 'Este CEP não existe. Confira os números.' };
    return { ok: true, valor: d };
  }

  // Tira o endereço e o @ que a pessoa colar; guarda só o identificador.
  function normalizarRede(redeId, entrada, redes) {
    const rede = redes.find((r) => r.id === redeId);
    if (!rede) return { ok: false, msg: 'Escolha a rede na lista.' };
    let s = String(entrada || '').trim();
    const comProtocolo = /^https?:\/\//i.test(s);
    s = s.replace(/^https?:\/\//i, '').replace(/^www\./i, '');
    const prefixo = rede.prefixo.replace(/^www\./i, '');
    const comPrefixo = s.toLowerCase().startsWith(prefixo.toLowerCase());
    if (comPrefixo) s = s.slice(prefixo.length);
    s = s.replace(/^@/, '');
    // O resto do endereço (barra final, ?, #) só sai quando a pessoa colou um endereço.
    if (comProtocolo || comPrefixo) s = s.replace(/[/?#].*$/, '');
    if (!s) return { ok: false, msg: `Digite o identificador do ${rede.nome}. Exemplo: ${rede.exemplo}.` };
    if (!new RegExp(rede.formato).test(s)) return { ok: false, msg: rede.mensagem };
    return { ok: true, valor: s };
  }

  function validarEmail(entrada) {
    const s = String(entrada || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s)) return { ok: false, msg: 'Digite o e-mail no formato nome@dominio.com.br.' };
    return { ok: true, valor: s };
  }

  // Estado do prazo a partir das datas ISO (aaaa-mm-dd). Uma regra para todas as telas.
  function estadoPrazo(fim, hoje) {
    const dias = Math.round((Date.parse(fim + 'T00:00:00Z') - Date.parse(hoje + 'T00:00:00Z')) / 86400000);
    if (dias < 0) return 'vencido';
    if (dias <= 2) return 'vence_breve';
    return 'no_prazo';
  }

  function diasAte(fim, hoje) {
    return Math.round((Date.parse(fim + 'T00:00:00Z') - Date.parse(hoje + 'T00:00:00Z')) / 86400000);
  }

  const fmtMoeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  const moeda = (centavos) => fmtMoeda.format(centavos / 100);
  const data = (iso) => { const [a, m, d] = iso.split('-'); return `${d}/${m}/${a}`; };
  const dataCurta = (iso) => { const [, m, d] = iso.split('-'); return `${d}/${m}`; };

  function mascaraCPF(s) {
    const d = soDigitos(s).slice(0, 11);
    return d.replace(/^(\d{3})(\d)/, '$1.$2').replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d)/, '.$1-$2');
  }
  function mascaraCNPJ(s) {
    const d = soDigitos(s).slice(0, 14);
    return d.replace(/^(\d{2})(\d)/, '$1.$2').replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
      .replace(/\.(\d{3})(\d)/, '.$1/$2').replace(/(\d{4})(\d)/, '$1-$2');
  }
  function mascaraCEP(s) { const d = soDigitos(s).slice(0, 8); return d.replace(/^(\d{5})(\d)/, '$1-$2'); }
  function mascaraTelefone(s) {
    const d = soDigitos(s).slice(0, 9);
    return d.length > 8 ? d.replace(/^(\d{5})(\d)/, '$1-$2') : d.replace(/^(\d{4})(\d)/, '$1-$2');
  }

  const Regras = {
    soDigitos, validarCPF, validarCNPJ, validarTelefone, validarCEP, normalizarRede, validarEmail,
    estadoPrazo, diasAte, moeda, data, dataCurta, mascaraCPF, mascaraCNPJ, mascaraCEP, mascaraTelefone
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Regras;
  else raiz.Regras = Regras;
})(typeof window !== 'undefined' ? window : globalThis);
