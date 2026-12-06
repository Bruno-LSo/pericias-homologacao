// testes/rodar_imposto.js
// Roda src/imposto.js com as linhas de parâmetro e os casos recebidos (JSON na entrada) e devolve os cálculos.
const path = require('path');
const Imposto = require(path.join(__dirname, '..', 'src', 'imposto.js'));
let entrada = '';
process.stdin.on('data', (c) => { entrada += c; });
process.stdin.on('end', () => {
  const { parametros, casos } = JSON.parse(entrada);
  process.stdout.write(JSON.stringify(casos.map((e) => Imposto.calcular(e, parametros))));
});
