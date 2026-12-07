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

  function validarEmail(entrada) {
    const s = String(entrada || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s)) return { ok: false, msg: 'Digite o e-mail no formato nome@dominio.com.br.' };
    return { ok: true, valor: s };
  }

  // ---------- dados para receber: agência, conta com dígito e chave Pix validada pelo tipo
  function validarAgencia(entrada) {
    const d = soDigitos(entrada);
    if (!/^\d{4}$/.test(d)) return { ok: false, msg: 'Digite a agência com 4 dígitos, sem o dígito. Exemplo: 1234.' };
    return { ok: true, valor: d };
  }
  // Conta: número e dígito, separados por hífen. O dígito pode ser X.
  function validarConta(entrada) {
    const s = String(entrada || '').trim().toUpperCase().replace(/\s/g, '');
    const m = s.match(/^(\d{1,12})-?([\dX])$/);
    if (!m || s.replace(/\D/g, '').length < 2) return { ok: false, msg: 'Digite a conta com o dígito. Exemplo: 56789-0.' };
    return { ok: true, valor: `${m[1]}-${m[2]}` };
  }
  // tipo: cpf, cnpj, email, telefone ou aleatoria. Devolve a chave no formato que o Pix usa.
  function validarPix(tipo, entrada) {
    const s = String(entrada || '').trim();
    if (tipo === 'cpf') { const r = validarCPF(s); return r.ok ? r : { ok: false, msg: 'Chave do tipo CPF: ' + r.msg.charAt(0).toLowerCase() + r.msg.slice(1) }; }
    if (tipo === 'cnpj') { const r = validarCNPJ(s); return r.ok ? r : { ok: false, msg: 'Chave do tipo CNPJ: ' + r.msg.charAt(0).toLowerCase() + r.msg.slice(1) }; }
    if (tipo === 'email') return validarEmail(s);
    if (tipo === 'telefone') {
      let d = soDigitos(s);
      if (d.length === 13 && d.startsWith('55')) d = d.slice(2);
      if (!/^[1-9]{2}9\d{8}$/.test(d)) return { ok: false, msg: 'Chave do tipo telefone: DDD e celular com 9 dígitos. Exemplo: (48) 99999-0000.' };
      return { ok: true, valor: '+55' + d };
    }
    if (tipo === 'aleatoria') {
      const c = s.toLowerCase();
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(c)) return { ok: false, msg: 'Chave aleatória tem 32 letras e números em 5 grupos. Copie a chave do aplicativo do banco.' };
      return { ok: true, valor: c };
    }
    return { ok: false, msg: 'Escolha o tipo da chave Pix na lista.' };
  }
  // Mostra só o começo e o fim; o resto vira pontos. Usado depois de salvar.
  function mascarar(s, inicio = 2, fim = 2) {
    const t = String(s || '');
    if (t.length <= inicio + fim) return '•'.repeat(t.length);
    return t.slice(0, inicio) + '•'.repeat(t.length - inicio - fim) + t.slice(-fim);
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
    soDigitos, validarCPF, validarCNPJ, validarTelefone, validarCEP, validarEmail, validarAgencia, validarConta, validarPix, mascarar,
    estadoPrazo, diasAte, moeda, data, dataCurta, mascaraCPF, mascaraCNPJ, mascaraCEP, mascaraTelefone
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Regras;
  else raiz.Regras = Regras;
})(typeof window !== 'undefined' ? window : globalThis);
