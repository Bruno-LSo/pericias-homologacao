// testes/rodar_regras.js
// Roda as regras de src/regras.js com os casos recebidos (JSON na entrada) e devolve os resultados.
const path = require('path');
const Regras = require(path.join(__dirname, '..', 'src', 'regras.js'));
let entrada = '';
process.stdin.on('data', (c) => { entrada += c; });
process.stdin.on('end', () => {
  const casos = JSON.parse(entrada);
  const saida = casos.map(({ fn, args }) => Regras[fn](...args));
  process.stdout.write(JSON.stringify(saida));
});
