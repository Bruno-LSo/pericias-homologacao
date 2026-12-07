// src/app/inicio.js
// Liga as peças e abre a rota do endereço. Marca o tempo até a página ficar usável.
'use strict';

window.addEventListener('hashchange', () => {
  const rota = lerRota();
  if (!rota) return;
  const op = S._opcoesRota || {};
  S._opcoesRota = null;
  aplicarRota(rota, op);
});

(function iniciar() {
  try {
    ligarJanela();
    ligarDelegacao();
    ligarLayout();
    ligarFluxo();
    ligarTeclado();
    const rota = lerRota() || { tipo: 'tela', id: 1 };
    aplicarRota(rota);
    fazerLayout();
    marcarPassoAtual(false);
    window.__usavel = Math.round(performance.now());
    document.documentElement.dataset.pronto = '1';
    log(`pronta em ${window.__usavel} ms`);
    if (!S.guiaVisto && !/[?&]sem-guia/.test(location.search)) ACOES.guia();
    if (C.lista.some((c) => c.situacao === 'fila')) setTimeout(reenviarFila, 1500);
  } catch (err) {
    console.error('[homologacao] falha ao iniciar', err);
    const p = document.getElementById('palco');
    if (p) p.innerHTML = '<p class="alerta alerta-erro" role="alert">A página não abriu. Recarregue. Se repetir, avise quem enviou o link.</p>';
  }
})();
