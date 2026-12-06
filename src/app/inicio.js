// src/app/inicio.js
// Liga as peças e abre a rota do endereço. Marca o tempo até a página ficar usável.
'use strict';

(function iniciar() {
  try {
    ligarJanela();
    ligarDelegacao();
    ligarCasca();
    ligarHomologacao();
    renderCasca();
    ligarFluxo();
    const rota = lerRota() || { tipo: 'tela', id: 1 };
    aplicarRota(rota);
    requestAnimationFrame(mostrarFluxo);
    window.__usavel = Math.round(performance.now());
    document.documentElement.dataset.pronto = '1';
    log(`pronta em ${window.__usavel} ms`);
  } catch (err) {
    console.error('[homologacao] falha ao iniciar', err);
    const p = document.getElementById('palco');
    if (p) p.innerHTML = '<p class="alerta alerta-erro" role="alert">A página não abriu. Recarregue. Se repetir, avise a HoldUp.</p>';
  }
})();
