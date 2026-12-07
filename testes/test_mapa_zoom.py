# testes/test_mapa_zoom.py
# Mapa completo: em qualquer zoom (botão, roda com Ctrl e ao redimensionar), todo cartão à vista mostra nome e detalhe,
# visíveis, dentro do cartão e sem sobrepor; o texto encolhe junto com o cartão. Na escala inicial, o nome tem 11 px ou mais.
# No zoom mínimo, o mapa inteiro cabe na área (ou a escala está no piso de 0,12). Chromium do Playwright, 1 navegador só.
import json
import subprocess
import sys
from pathlib import Path

import pytest
from playwright.sync_api import sync_playwright

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ / 'ferramentas'))
from olhar import ORIGEM, servir  # noqa: E402

CHAVE = 'pericias-homologacao-v1'
ESTADO = {'guiaVisto': True, 'tema': 'claro', 'perfil': 'perito', 'plataforma': 'web'}
TAMANHOS = [(1366, 768), (390, 844), (280, 480)]

# cartões à vista na área do mapa; em cada um, o texto do tipo, da etiqueta da tela e do nome
MEDIR = r"""() => {
  const area = document.getElementById('fluxo-desenho').getBoundingClientRect();
  const svg = document.getElementById('fluxo-svg');
  const k = svg.getScreenCTM().a;
  const falhas = []; let vistos = 0, menorNome = 99, menorTipo = 99;
  for (const g of svg.querySelectorAll('.passo')) {
    const c = g.querySelector('.caixa').getBoundingClientRect();
    if (c.right <= area.left || c.left >= area.right || c.bottom <= area.top || c.top >= area.bottom) continue;
    vistos++;
    const textos = [...g.querySelectorAll('text')];
    const nomes = textos.filter((t) => t.classList.contains('nome'));
    const tipos = textos.filter((t) => t.classList.contains('tipo'));
    if (!nomes.length || !tipos.length) falhas.push(g.dataset.id + ': sem nome ou sem tipo');
    const caixas = [];
    for (const t of textos) {
      const s = getComputedStyle(t);
      const px = parseFloat(s.fontSize) * k;
      if (t.classList.contains('nome')) menorNome = Math.min(menorNome, px); else menorTipo = Math.min(menorTipo, px);
      const r = t.getBoundingClientRect();
      if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) < 1 || !t.textContent.trim() || r.width === 0) falhas.push(g.dataset.id + ': texto escondido ' + t.textContent);
      if (r.left < c.left - 0.5 || r.right > c.right + 0.5 || r.top < c.top - 0.5 || r.bottom > c.bottom + 0.5) falhas.push(g.dataset.id + ': texto fora do cartão ' + t.textContent);
      // a caixa do texto inclui a entrelinha; vale a altura da letra (o tamanho da fonte), no centro da caixa
      const folga = Math.max(0, (r.height - px) / 2);
      caixas.push({ left: r.left, right: r.right, top: r.top + folga, bottom: r.bottom - folga });
    }
    for (let i = 0; i < caixas.length; i++) for (let j = i + 1; j < caixas.length; j++) {
      const a = caixas[i], b = caixas[j];
      if (a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5) falhas.push(g.dataset.id + ': textos sobrepostos');
    }
  }
  // a marca "Você está aqui" não cobre outro cartão
  const marcaEl = document.querySelector('#voce-esta-aqui rect');
  if (marcaEl) { const mr = marcaEl.getBoundingClientRect(); const atual = svg.querySelector('.passo.atual');
    for (const g of svg.querySelectorAll('.passo')) { if (g === atual) continue; const c = g.querySelector('.caixa').getBoundingClientRect();
      if (mr.left < c.right - 0.5 && c.left < mr.right - 0.5 && mr.top < c.bottom - 0.5 && c.top < mr.bottom - 0.5) falhas.push('marca cobre ' + g.dataset.id); } }
  // rótulo de cada faixa à vista: inteiro dentro da faixa (encolhe junto com ela)
  for (const el of document.querySelectorAll('#fluxo-faixas .faixa-rotulo')) {
    const f = el.getBoundingClientRect();
    if (f.bottom <= area.top || f.top >= area.bottom) continue;
    const sp = [...el.querySelectorAll('span')].find((x) => x.checkVisibility() && x.getBoundingClientRect().width > 0);
    if (!sp) { falhas.push('rótulo sem texto ' + el.textContent); continue; }
    const r = sp.getBoundingClientRect();
    if (r.left < f.left - 0.5 || r.right > f.right + 0.5 || r.top < f.top - 0.5 || r.bottom > f.bottom + 0.5) falhas.push('rótulo cortado ' + sp.textContent);
  }
  const menos = document.querySelector('#janela [data-acao="fluxo-menos"]'), mais = document.querySelector('#janela [data-acao="fluxo-mais"]');
  const sb = svg.getBoundingClientRect(), cont = { w: F.cont.w * F.escala, h: F.cont.h * F.escala };
  return { escala: F.escala, min: escalaMin(), vistos, menorNome, menorTipo, falhas,
    mapaCabe: cont.w <= sb.width + 1 && cont.h <= sb.height + 1, mapa: [Math.round(cont.w), Math.round(cont.h)], area: [Math.round(sb.width), Math.round(sb.height)], zoom: document.getElementById('fluxo-zoom').textContent,
    atualVisivel: (() => { const a = svg.querySelector('.passo.atual .caixa'); if (!a) return false; const r = a.getBoundingClientRect(); const mk = document.querySelector('#voce-esta-aqui rect').getBoundingClientRect();
      const dentro = (x) => x.left >= area.left - 1 && x.right <= area.right + 1 && x.top >= area.top - 1 && x.bottom <= area.bottom + 1; return dentro(r) && dentro(mk); })(),
    menosDesab: menos.disabled, maisDesab: mais.disabled, marca: !!document.querySelector('#voce-esta-aqui') && document.querySelector('#voce-esta-aqui').getBoundingClientRect().width > 0,
    rotulosVisiveis: [...document.querySelectorAll('#fluxo-faixas .faixa-rotulo')].every((el) => [...el.querySelectorAll('span')].some((s) => s.checkVisibility() && s.getBoundingClientRect().width > 0)) };
}"""


@pytest.fixture(scope='module')
def navegador():
    subprocess.run([sys.executable, str(RAIZ / 'montar.py')], check=True, capture_output=True)
    with sync_playwright() as p:
        b = p.chromium.launch()
        yield b
        b.close()


def abrir_mapa(b, w, h):
    ctx = servir(b.new_context(viewport={'width': w, 'height': h}))
    pg = ctx.new_page()
    erros = []
    pg.on('pageerror', lambda e: erros.append(str(e)))
    pg.goto(f'{ORIGEM}/index.html?sem-guia', wait_until='domcontentloaded')
    pg.evaluate(f"localStorage.clear(); localStorage.setItem('{CHAVE}', JSON.stringify({json.dumps(ESTADO)}))")
    pg.goto('about:blank')
    pg.goto(f'{ORIGEM}/index.html?sem-guia#passo-cofre', wait_until='domcontentloaded')
    pg.wait_for_selector('html[data-pronto="1"]')
    pg.evaluate('ACOES.mapa()')
    # com a animação de abertura da janela ligada: a conta do zoom não pode medir a caixa no meio dela
    pg.wait_for_timeout(700)
    return ctx, pg, erros


def conferir(m, onde):
    # no zoom maior, a área pequena pode estar entre cartões (o mapa tem células vazias): vale o que estiver à vista
    assert not m['falhas'], (onde, m['falhas'][:5])
    assert m['escala'] >= m['min'] - 1e-6, (onde, m)
    assert m['zoom'] == f"{round(m['escala'] * 100)}%", (onde, m['zoom'])
    assert m['rotulosVisiveis'], onde


@pytest.mark.parametrize('w,h', TAMANHOS)
def test_conteudo_do_cartao_em_todo_zoom_pelo_botao(navegador, w, h):
    ctx, pg, erros = abrir_mapa(navegador, w, h)
    m = pg.evaluate(MEDIR)
    conferir(m, f'{w} inicial')
    assert m['menorNome'] >= 10.995, ('nome abaixo de 11 px na escala inicial', m)
    assert m['vistos'] >= 1 and m['atualVisivel'], ('passo atual e Você está aqui à vista', m)
    niveis = 0
    while not pg.evaluate("document.querySelector('#janela [data-acao=\"fluxo-menos\"]').disabled"):
        pg.click('#janela [data-acao="fluxo-menos"]')
        pg.wait_for_timeout(60)
        conferir(pg.evaluate(MEDIR), f'{w} afastar {niveis}')
        niveis += 1
        assert niveis < 20
    m = pg.evaluate(MEDIR)
    assert abs(m['escala'] - m['min']) < 1e-6 and m['menosDesab'] and not m['maisDesab'], m
    assert m['vistos'] >= 1 and m['marca'], ('zoom mínimo', m)
    # no mínimo, o mapa inteiro cabe na área; em tela estreita, o piso de 0,12 vale antes
    assert m['mapaCabe'] or abs(m['escala'] - 0.12) < 1e-9, ('mapa inteiro no mínimo', m)
    if w == 1366:
        assert m['mapaCabe'], m
    print(f"{w}: mínimo {m['escala']:.3f}, mapa {m['mapa']} px, área {m['area']} px, cabe {m['mapaCabe']}, nome {m['menorNome']:.2f} px, tipo {m['menorTipo']:.2f} px")
    while not pg.evaluate("document.querySelector('#janela [data-acao=\"fluxo-mais\"]').disabled"):
        pg.click('#janela [data-acao="fluxo-mais"]')
        pg.wait_for_timeout(60)
        conferir(pg.evaluate(MEDIR), f'{w} aproximar {niveis}')
        niveis += 1
        assert niveis < 40
    m = pg.evaluate(MEDIR)
    assert m['escala'] == 2 and m['maisDesab'] and not m['menosDesab'], m
    ctx.close()
    assert not erros, erros


@pytest.mark.parametrize('w,h', TAMANHOS)
def test_roda_com_ctrl_e_redimensionar_nao_passam_do_minimo(navegador, w, h):
    ctx, pg, erros = abrir_mapa(navegador, w, h)
    caixa = pg.locator('#fluxo-desenho').bounding_box()
    pg.mouse.move(caixa['x'] + caixa['width'] / 2, caixa['y'] + caixa['height'] / 2)
    pg.keyboard.down('Control')
    for _ in range(8):
        pg.mouse.wheel(0, 400)
    pg.keyboard.up('Control')
    pg.wait_for_timeout(250)
    m = pg.evaluate(MEDIR)
    conferir(m, f'{w} roda')
    assert abs(m['escala'] - m['min']) < 1e-6 and m['menosDesab'], m
    pg.set_viewport_size({'width': max(280, w // 2), 'height': max(400, h // 2)})
    pg.wait_for_timeout(400)
    conferir(pg.evaluate(MEDIR), f'{w} redimensionada')
    # arrastar anda pelo mapa maior que a janela
    pg.click('#janela [data-acao="fluxo-mais"]')
    pg.wait_for_timeout(450)
    antes = pg.evaluate('F.vb.x')
    caixa = pg.locator('#fluxo-desenho').bounding_box()
    pg.mouse.move(caixa['x'] + caixa['width'] - 20, caixa['y'] + caixa['height'] / 2)
    pg.mouse.down()
    pg.mouse.move(caixa['x'] + 20, caixa['y'] + caixa['height'] / 2, steps=8)
    pg.mouse.up()
    pg.wait_for_timeout(450)
    assert pg.evaluate('F.vb.x') > antes
    ctx.close()
    assert not erros, erros
