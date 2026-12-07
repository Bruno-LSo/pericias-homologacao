# ferramentas/conferir.py
# Provas no navegador real (Chromium do Playwright), com 1 navegador só. Rodar pelo ferramentas/na_vez.ps1.
# Uso: py -3.12 ferramentas/conferir.py [pagina] [caminho] [janelas] [homologar] [parte1] [filtros] [comentarios]
#      [defeitos] [navegacao] [capturas] [identidade] [sequencias] [desempenho]
# Sem argumento roda tudo. Resultado em capturas/conferencia.json e na tela. Capturas em capturas/finais-b4.
# Cada medida e cada captura esperam o fim das animações (efeitos da identidade, de 120 a 240 ms).
# "envio-real" manda 1 comentário de verdade (revisor teste-onda-b); só roda quando pedido pelo nome.
# Nas outras provas o serviço de comentários é simulado: nenhum pedido sai para a rede.
import json
import re
import sys
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parent))
from olhar import ORIGEM, servir  # noqa: E402

RAIZ = Path(__file__).resolve().parent.parent
CAPTURAS = RAIZ / 'capturas'
FINAIS = CAPTURAS / 'finais-b4'
CHAVE = 'pericias-homologacao-v1'
CHAVE_COM = 'pericias-homologacao-comentarios-v1'
URL_COM = 'https://jhfqcuabjbcxxftuqnpi.supabase.co/rest/v1/rpc/homologacao_registrar_comentario'
TAMANHOS = [(280, 480), (360, 640), (390, 844), (844, 390), (768, 1024), (1366, 768), (1920, 1080), (2560, 1440), (3840, 2160)]
TEMAS = ['claro', 'escuro']


class Console:
    """Junta erro e aviso do console, erro de página e ação sem tratador."""

    def __init__(self):
        self.itens = []
        self.onde = ''

    def ligar(self, pg):
        def ao_console(m):
            if m.type in ('error', 'warning') or 'sem tratador' in m.text:
                if 'simulado' in self.onde and ('comentário recusado' in m.text or 'Failed to load resource' in m.text):
                    return
                self.itens.append(f'{self.onde}: {m.type}: {m.text}')
        pg.on('console', ao_console)
        pg.on('pageerror', lambda e: self.itens.append(f'{self.onde}: pageerror: {e}'))


class Prova:
    def __init__(self, nome):
        self.nome, self.falhas, self.dados = nome, [], {}

    def conferir(self, cond, texto):
        if not cond:
            self.falhas.append(texto)
        return cond


def contexto(b, con, w, h, simular=True):
    ctx = servir(b.new_context(viewport={'width': w, 'height': h}))
    if simular:
        # nenhuma prova comum fala com o serviço real; quem precisa troca esta resposta
        ctx.route(URL_COM, lambda r: r.fulfill(status=200, content_type='application/json', body='1'))
    pg = ctx.new_page()
    con.ligar(pg)
    return ctx, pg


PARADO = "() => Promise.race([Promise.all(document.getAnimations().map((a) => a.finished.catch(() => 0))), new Promise((r) => setTimeout(r, 1500))]).then(() => true)"


def parado(pg):
    # espera o fim das animações em curso (transição de passo, janela, Por trás)
    pg.wait_for_timeout(30)
    pg.evaluate(PARADO)


def abrir(pg, hash_='tela-3', estado=None, consulta='?sem-guia', comentarios=None, arquivo='index.html'):
    estado = {'guiaVisto': True, 'tema': 'claro', 'perfil': 'perito', 'plataforma': 'web', **(estado or {})}
    pg.goto('about:blank')
    pg.goto(f'{ORIGEM}/index.html?sem-guia', wait_until='domcontentloaded')
    pg.evaluate(f"localStorage.clear(); localStorage.setItem('{CHAVE}', JSON.stringify({json.dumps(estado)}))")
    if comentarios is not None:
        pg.evaluate(f"localStorage.setItem('{CHAVE_COM}', JSON.stringify({json.dumps(comentarios)}))")
    pg.goto('about:blank')
    pg.goto(f'{ORIGEM}/{arquivo}{consulta}#{hash_}', wait_until='domcontentloaded')
    pg.wait_for_selector('html[data-pronto="1"]')
    pg.evaluate('document.fonts.ready.then(() => true)')
    pg.wait_for_timeout(200)
    parado(pg)


def ir(pg, hash_):
    pg.evaluate(f"location.hash = '{hash_}'")
    pg.wait_for_function(f"location.hash === '#{hash_}'")
    pg.wait_for_timeout(150)
    parado(pg)


def janela_aberta(pg):
    return pg.evaluate("document.getElementById('janela').open")


def foto(pg, nome):
    FINAIS.mkdir(parents=True, exist_ok=True)
    parado(pg)
    pg.screenshot(path=str(FINAIS / f'{nome}.png'))


# Medidas da página inteira (sem janela aberta).
# fora: bloco fora da janela; cruzam: blocos que se cruzam; pequenos: texto abaixo de 11 px;
# cortes: texto que sai da caixa visível de um ancestral com overflow diferente de visible
# (para no primeiro ancestral que rola: o que passa dele se alcança rolando);
# topoFora: controle do topo além da borda direita; moldura: altura da moldura sobre a altura do palco;
# sobra: parte do palco sem moldura; caminhoRola: a lista do Caminho precisa rolar; rotulos: os 3 rótulos de área.
MEDIR = r"""() => {
  const W = innerWidth, H = innerHeight;
  const vis = (el) => !!el && el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && el.getBoundingClientRect().width > 0;
  const caixa = (el) => { const b = el.getBoundingClientRect(); return { x: b.left, y: b.top, r: b.right, b: b.bottom, w: b.width, h: b.height }; };
  const ids = ['topo', 'caminho', 'caminho-barra', 'mesa-bloco', 'portras'];
  const blocos = {};
  ids.forEach((id) => { const el = document.getElementById(id); if (vis(el)) blocos[id] = caixa(el); });
  const fora = Object.entries(blocos).filter(([, b]) => b.x < -0.5 || b.y < -0.5 || b.r > W + 0.5 || b.b > H + 0.5).map(([k]) => k);
  const ks = Object.keys(blocos); const cruzam = [];
  const cruza = (a, b) => a.x < b.r - 0.5 && b.x < a.r - 0.5 && a.y < b.b - 0.5 && b.y < a.b - 0.5;
  for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) if (cruza(blocos[ks[i]], blocos[ks[j]])) cruzam.push(ks[i] + '+' + ks[j]);
  // a faixa Homologar não cobre a tela
  const hom = document.getElementById('homologar');
  const palco = document.getElementById('palco');
  if (vis(hom) && cruza(caixa(hom), caixa(palco))) cruzam.push('homologar+palco');
  const pequenos = [], cortes = [];
  const andar = document.createTreeWalker(document.getElementById('area').parentElement, NodeFilter.SHOW_TEXT);
  let n;
  const rg = document.createRange();
  while ((n = andar.nextNode())) {
    if (!n.textContent.trim()) continue;
    const el = n.parentElement;
    if (!el || el.closest('dialog, template, .so-leitor, script, style, #mapa-guardado, .defs-svg, .pular')) continue;
    if (!vis(el)) continue;
    rg.selectNodeContents(n);
    const r = rg.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) continue;
    const fs = parseFloat(getComputedStyle(el).fontSize);
    let s = 1;
    const mol = el.closest('.moldura');
    if (mol) { const t = mol.style.transform.match(/scale\(([\d.]+)\)/); s = t ? Number(t[1]) : 1; }
    const txt = n.textContent.trim().slice(0, 30);
    if (fs * s < 10.95) pequenos.push(`${txt} (${(fs * s).toFixed(1)} px)`);
    // corte por reticências no próprio elemento
    const cs = getComputedStyle(el);
    if (cs.textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth + 1) { cortes.push(`${txt}: reticências`); continue; }
    for (let a = el; a && a !== document.body; a = a.parentElement) {
      const c = getComputedStyle(a);
      const ox = c.overflowX, oy = c.overflowY;
      if (/(auto|scroll)/.test(ox + oy)) break;
      if (ox === 'visible' && oy === 'visible') continue;
      const b = a.getBoundingClientRect();
      const t = 1;
      const foraX = ox !== 'visible' && (r.left < b.left - t || r.right > b.right + t);
      const foraY = oy !== 'visible' && (r.top < b.top - t || r.bottom > b.bottom + t);
      if (foraX || foraY) { cortes.push(`${txt}: cortado por ${a.id ? '#' + a.id : a.className.toString().split(' ')[0] || a.tagName}`); break; }
    }
  }
  // controles do topo dentro da janela
  const topoFora = [...document.querySelectorAll('#topo button, #topo select, #topo label, #topo p')].filter(vis).filter((e) => { const b = e.getBoundingClientRect(); return b.right > W + 0.5 || b.left < -0.5; }).map((e) => e.textContent.trim().slice(0, 20));
  // moldura e sobra no palco
  const P = caixa(palco);
  const cartao = palco.dataset.modo === 'cartao' || !!palco.querySelector('.cartao-passo');
  let alturaMoldura = 0, areaMoldura = 0;
  palco.querySelectorAll('.moldura-caixa:not([hidden]) .moldura-escala').forEach((m) => { const c = caixa(m); alturaMoldura = Math.max(alturaMoldura, c.h); areaMoldura += c.w * c.h; });
  const lista = document.getElementById('caminho-lista');
  const rot = ['caminho-rotulo', 'mesa-rotulo', 'portras-rotulo'].map((id) => document.getElementById(id));
  const rotBarra = document.querySelector('#caminho-barra .area-rotulo');
  const rotulos = {};
  [['caminho', vis(rot[0]) ? rot[0] : rotBarra], ['tela', rot[1]], ['portras', rot[2]]].forEach(([k, e]) => { rotulos[k] = e && vis(e) ? { texto: e.textContent.trim(), px: parseFloat(getComputedStyle(e).fontSize) } : null; });
  return { W, H, sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight, modo: document.body.dataset.modo,
    blocos: Object.keys(blocos), fora, cruzam, pequenos: pequenos.slice(0, 6), nPequenos: pequenos.length, cortes: cortes.slice(0, 6), nCortes: cortes.length, topoFora,
    cartao, moldura: cartao ? null : +(alturaMoldura / P.h).toFixed(3), sobra: cartao ? null : +(1 - areaMoldura / (P.w * P.h)).toFixed(3),
    caminhoRola: vis(lista) ? lista.scrollHeight > lista.clientHeight + 1 : null, rotulos };
}"""

LUZ = r"""() => {
  const lum = (cor) => { const m = cor.match(/[\d.]+/g).map(Number); const c = m.slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const fundo = (el) => getComputedStyle(el).backgroundColor;
  const pagina = fundo(document.body), mesa = fundo(document.getElementById('mesa'));
  const borda = getComputedStyle(document.getElementById('mesa')).boxShadow.match(/rgba?\([^)]+\)/)[0]; // contorno da mesa: sombra interna de 1 px
  const a = lum(pagina), b = lum(mesa), c = lum(borda);
  const razao = (x, y) => +((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)).toFixed(3);
  return { pagina, mesa, borda, lumPagina: +a.toFixed(4), lumMesa: +b.toFixed(4), diferenca: +Math.abs(a - b).toFixed(4), contraste: razao(a, b), bordaSobrePagina: razao(a, c), bordaSobreMesa: razao(b, c) };
}"""


def passo_sem_tela(pg):
    return pg.evaluate("M.fluxo.passos.find(p => !p.tela).id")


def ok_medida(m):
    return (m['sw'] == m['W'] and m['sh'] == m['H'] and not m['fora'] and not m['cruzam'] and m['nPequenos'] == 0
            and m['nCortes'] == 0 and not m['topoFora'] and (m['moldura'] is None or m['moldura'] >= 0.70)
            and not m['caminhoRola'] and all(r and r['px'] >= 11 for r in m['rotulos'].values()))


# ---------------------------------------------------------------------- a página nos 9 tamanhos e 2 temas
def pagina(b, con, res):
    pv = Prova('pagina')
    linhas = []
    luz = {}
    for (w, h) in TAMANHOS:
        ctx, pg = contexto(b, con, w, h)
        for tema in TEMAS:
            abrir(pg, 'tela-3', {'tema': tema})
            sem = passo_sem_tela(pg)
            for alvo in ['tela-3', 'tela-6', 'tela-9', f'passo-{sem}']:
                con.onde = f'pagina {w}x{h} {tema} {alvo}'
                ir(pg, alvo)
                m = pg.evaluate(MEDIR)
                ok = ok_medida(m)
                pv.conferir(ok, f'{w}x{h} {tema} {alvo}: {m}')
                linhas.append({'tamanho': f'{w}x{h}', 'tema': tema, 'alvo': alvo, **{k: m[k] for k in ('modo', 'sw', 'sh', 'blocos', 'fora', 'cruzam', 'nPequenos', 'nCortes', 'cortes', 'topoFora', 'moldura', 'sobra', 'caminhoRola', 'rotulos')}, 'ok': ok})
            # cada perfil na sua tela inicial
            for perfil, inicial in pg.evaluate("P.perfis.map(p => [p.id, p.tela_inicial])"):
                con.onde = f'pagina {w}x{h} {tema} perfil {perfil}'
                pg.evaluate(f"ACOES['topo-perfil']('{perfil}')")
                ir(pg, f'tela-{inicial}')
                m = pg.evaluate(MEDIR)
                ok = ok_medida(m)
                pv.conferir(ok, f'{w}x{h} {tema} perfil {perfil} tela {inicial}: {m}')
                linhas.append({'tamanho': f'{w}x{h}', 'tema': tema, 'alvo': f'{perfil} tela-{inicial}', **{k: m[k] for k in ('modo', 'sw', 'sh', 'blocos', 'fora', 'cruzam', 'nPequenos', 'nCortes', 'cortes', 'topoFora', 'moldura', 'sobra', 'caminhoRola', 'rotulos')}, 'ok': ok})
            pg.evaluate("ACOES['topo-perfil']('perito')")
            ir(pg, 'tela-3')
            foto(pg, f'pagina-{tema}-{w}x{h}-tela3')
            ir(pg, f'passo-{sem}')
            foto(pg, f'pagina-{tema}-{w}x{h}-sem-tela')
            if (w, h) == (1366, 768):
                luz[tema] = pg.evaluate(LUZ)
        ctx.close()
    pv.dados = {'combinacoes': len(linhas), 'aprovadas': sum(1 for x in linhas if x['ok']), 'mesa_e_pagina_1366': luz, 'medidas': linhas}
    for tema, v in luz.items():
        # cores da mesa e da página fixas na paleta (TAREFA-B3); o limite visível é a borda da mesa
        pv.conferir(v['contraste'] > 1 and min(v['bordaSobrePagina'], v['bordaSobreMesa']) >= 1.5, f'limite da mesa pouco visível no tema {tema}: {v}')
    res[pv.nome] = pv


# ---------------------------------------------------------------------- o Caminho cabe sem rolar em cada capítulo
def caminho(b, con, res):
    pv = Prova('caminho')
    linhas = []
    for (w, h) in TAMANHOS:
        ctx, pg = contexto(b, con, w, h)
        abrir(pg, 'tela-3')
        caps = pg.evaluate("M.fluxo.capitulos.map(c => ({id: c.id, passos: c.passos}))")
        for c in caps:
            for pid in (c['passos'][0], c['passos'][-1]):
                con.onde = f'caminho {w}x{h} {pid}'
                ir(pg, f'passo-{pid}')
                d = pg.evaluate("""() => { const l = document.getElementById('caminho-lista'); const v = l.checkVisibility();
                  const atual = document.querySelector('#caminho .caminho-passo.atual');
                  const barra = document.querySelector('#caminho-barra .cb-texto');
                  return { modo: document.body.dataset.modo, lista: v, rola: v ? l.scrollHeight > l.clientHeight + 1 : false,
                    atualVisivel: v ? !!atual && atual.getBoundingClientRect().bottom <= l.getBoundingClientRect().bottom + 1 : null,
                    barra: barra ? barra.textContent : null,
                    barraInteira: barra ? (() => { const pos = barra.parentElement; const ac = document.querySelector('#caminho-barra .cb-acoes').getBoundingClientRect(); const pr = pos.getBoundingClientRect();
                      return barra.offsetHeight <= parseFloat(getComputedStyle(barra).lineHeight) * 1.5 && ac.top < pr.bottom; })() : null }; }""")
                ok = (not d['rola'] and d['atualVisivel'] is not False) if d['lista'] else bool(d['barra']) and d['barraInteira']
                pv.conferir(ok, f'{w}x{h} {c["id"]} {pid}: {d}')
                linhas.append({'tamanho': f'{w}x{h}', 'capitulo': c['id'], 'passo': pid, **d, 'ok': ok})
        # setas do teclado e Anterior/Próximo
        if (w, h) == (1366, 768):
            ir(pg, 'tela-3')
            antes = pg.evaluate('S.passoAtual')
            pg.locator('#palco').focus()
            pg.keyboard.press('ArrowRight')
            pg.wait_for_timeout(150)
            depois = pg.evaluate('S.passoAtual')
            pg.keyboard.press('ArrowLeft')
            pg.wait_for_timeout(150)
            volta = pg.evaluate('S.passoAtual')
            pv.dados['teclado'] = {'antes': antes, 'seta_direita': depois, 'seta_esquerda': volta}
            pv.conferir(depois != antes and volta == antes, f'setas: {pv.dados["teclado"]}')
        ctx.close()
    ctx, pg = contexto(b, con, 390, 844)
    con.onde = 'caminho janela 390'
    abrir(pg, 'tela-3')
    pg.click('#caminho-barra [data-acao="caminho-janela"]')
    pg.wait_for_timeout(150)
    n = pg.locator('#janela .caminho-na-janela .caminho-passo').count()
    pv.dados['janela_390_passos_visiveis'] = n
    pv.conferir(n >= 1, 'Caminho em janela vazio')
    foto(pg, 'caminho-janela-390')
    ctx.close()
    pv.dados.update({'combinacoes': len(linhas), 'aprovadas': sum(1 for x in linhas if x['ok']), 'medidas': linhas})
    res[pv.nome] = pv


# ---------------------------------------------------------------------- janela única
ABRIR_JANELAS = {
    'mapa': "ACOES.mapa()",
    'portras-banco': "ACOES.portras('banco')",
    'expandir': "ACOES['palco-expandir']()",
    'sobre-passo': "ACOES['passo-sobre']()",
    'mais': "ACOES['topo-mais']()",
    'tecnica': "ACOES.tecnica('tabelas')",
    'lista-telas': "ACOES['lista-telas']()",
    'meus-comentarios': "ACOES['meus-comentarios']()",
    'guia': "ACOES.guia()",
    'homologar': "ACOES.homologar()",
    'comentar': "ACOES.comentar('comentario')",
    'caminho': "ACOES['caminho-janela']()",
    'numero-da-tela': "document.querySelector('#palco .tela-app .numero-cartao:not([hidden]), #palco .tela-app .numero-curto').click()",
    'ajuda-da-tela': "document.querySelector('#palco .tela-app .btn-ajuda').click()",
}
# o que se pode clicar dentro da janela (o fechar e o voltar têm prova própria)
CLICAVEIS = "#janela-corpo button:not([disabled]), #janela-corpo a[href], #janela-corpo [data-acao]:not(button), #janela-corpo .passo[data-id]"
ESTADO_JANELAS = r"""() => ({ abertas: document.querySelectorAll('dialog[open]').length,
  sobrepostas: [...document.querySelectorAll('[role=dialog], .janela, .popover')].filter(e => e.id !== 'janela' && !e.closest('#janela') && e.checkVisibility()).length,
  pilha: J.pilha.length, expandirDentro: [...document.querySelectorAll('#janela [data-acao="palco-expandir"], #janela [data-acao="fluxo-expandir"]')].filter(e => e.checkVisibility()).length })"""


def abrir_janela(pg, chave):
    if chave == 'homologar':
        # no modo largo o Homologar abre a faixa; a janela é a do celular
        if pg.evaluate("L.modo === 'largo'"):
            return False
    if chave == 'caminho' and pg.evaluate("L.modo !== 'estreito'"):
        return False
    pg.evaluate(ABRIR_JANELAS[chave])
    parado(pg)
    return janela_aberta(pg)


def janelas(b, con, res):
    pv = Prova('janelas')
    d = {}
    for (w, h) in [(390, 844), (1366, 768)]:
        ctx, pg = contexto(b, con, w, h)
        cont = {'tipos': 0, 'cliques': 0, 'max_janelas': 0, 'max_pilha': 0, 'expandir_dentro': 0, 'sobrepostas': 0}
        for chave in ABRIR_JANELAS:
            con.onde = f'janelas {w} {chave}'
            abrir(pg, 'tela-3')
            if not abrir_janela(pg, chave):
                continue
            cont['tipos'] += 1
            titulo = pg.inner_text('#janela-titulo')
            d.setdefault('titulos', {})[chave] = titulo
            foto(pg, f'janela-{w}-{chave}')
            n = pg.locator(CLICAVEIS).count()
            for i in range(min(n, 40)):
                abrir(pg, 'tela-3')
                if not abrir_janela(pg, chave):
                    break
                el = pg.locator(CLICAVEIS).nth(i)
                if el.count() == 0 or not el.is_visible():
                    continue
                try:
                    el.click(timeout=1500)
                except Exception:
                    continue
                pg.wait_for_timeout(100)
                e = pg.evaluate(ESTADO_JANELAS)
                cont['cliques'] += 1
                cont['max_janelas'] = max(cont['max_janelas'], e['abertas'])
                cont['max_pilha'] = max(cont['max_pilha'], e['pilha'])
                cont['expandir_dentro'] += e['expandirDentro']
                cont['sobrepostas'] += e['sobrepostas']
                pv.conferir(e['abertas'] <= 1 and e['pilha'] <= 2 and e['expandirDentro'] == 0 and e['sobrepostas'] == 0, f'{w} {chave} clique {i}: {e}')
                pg.keyboard.press('Escape')
                pg.keyboard.press('Escape')
                parado(pg)
        d[str(w)] = cont
        # 4 formas de fechar: voltam ao mesmo passo, com a mesma moldura e o foco no botão de origem
        formas = {}
        for forma in ['fechar', 'esc', 'fora', 'voltar-do-navegador']:
            con.onde = f'janelas {w} fechar {forma}'
            abrir(pg, 'tela-9', {'plataforma': 'ios'})
            antes = pg.evaluate("({ hash: location.hash, plat: S.plataforma, hist: history.length })")
            origem = pg.locator('#portras [data-acao="portras"]').first
            origem.focus()
            pg.keyboard.press('Enter')
            pg.wait_for_function("document.getElementById('janela').open")
            if forma == 'fechar':
                pg.click('#janela-fechar')
            elif forma == 'esc':
                pg.keyboard.press('Escape')
            elif forma == 'fora':
                cx = pg.locator('#janela .janela-caixa').bounding_box()
                pg.mouse.click(2, h - 2) if cx['y'] < 6 else pg.mouse.click(max(2, cx['x'] / 2), max(2, cx['y'] / 2))
            else:
                pg.go_back()
            pg.wait_for_timeout(250)
            depois = pg.evaluate("({ hash: location.hash, plat: S.plataforma, foco: document.activeElement && document.activeElement.dataset.acao, janela: document.getElementById('janela').open, estado: history.state })")
            ok = not depois['janela'] and depois['hash'] == antes['hash'] and depois['plat'] == antes['plat'] and depois['foco'] == 'portras' and not (depois['estado'] or {}).get('janela')
            formas[forma] = {'antes': antes, 'depois': depois, 'ok': ok}
            pv.conferir(ok, f'{w} fechar por {forma}: {formas[forma]}')
        d[f'fechar_{w}'] = formas
        # selecionar texto e soltar fora não fecha; o foco fica preso na janela
        con.onde = f'janelas {w} arrasto'
        abrir(pg, 'tela-3')
        pg.evaluate("ACOES.guia()")
        pg.wait_for_timeout(120)
        p = pg.locator('#janela .janela-corpo p').first.bounding_box()
        pg.mouse.move(p['x'] + 4, p['y'] + p['height'] / 2)
        pg.mouse.down()
        pg.mouse.move(p['x'] + 40, p['y'] + p['height'] / 2, steps=3)
        pg.mouse.move(2, h - 2, steps=5)
        pg.mouse.up()
        d[f'arrasto_nao_fecha_{w}'] = janela_aberta(pg)
        for _ in range(25):
            pg.keyboard.press('Tab')
        d[f'foco_preso_{w}'] = pg.evaluate("!!document.activeElement.closest('#janela')")
        pv.conferir(d[f'arrasto_nao_fecha_{w}'] and d[f'foco_preso_{w}'], f'{w} arrasto ou foco')
        # nível 2 com "Voltar" e o nome da origem
        con.onde = f'janelas {w} voltar'
        abrir(pg, 'tela-3')
        pg.evaluate("ACOES.portras('banco')")
        pg.wait_for_timeout(100)
        pg.locator('#janela [data-acao="tabela-abrir"]').first.click()
        pg.wait_for_timeout(100)
        d[f'voltar_{w}'] = {'texto': pg.inner_text('#janela-voltar'), 'pilha': pg.evaluate('J.pilha.length')}
        pg.click('#janela-voltar')
        pg.wait_for_timeout(100)
        d[f'voltar_{w}']['titulo_depois'] = pg.inner_text('#janela-titulo')
        pv.conferir(d[f'voltar_{w}']['texto'].startswith('Voltar: Por trás de') and d[f'voltar_{w}']['pilha'] == 2 and d[f'voltar_{w}']['titulo_depois'].startswith('Por trás de'), f'{w} voltar: {d[f"voltar_{w}"]}')
        pv.conferir(cont['max_janelas'] <= 1 and cont['max_pilha'] <= 2 and cont['expandir_dentro'] == 0, f'{w}: {cont}')
        ctx.close()
    pv.dados = d
    res[pv.nome] = pv


# ---------------------------------------------------------------------- Homologar recolhida e aberta
def homologar(b, con, res):
    pv = Prova('homologar')
    linhas = []
    for (w, h) in [(390, 844), (1366, 768), (1920, 1080)]:
        ctx, pg = contexto(b, con, w, h)
        for tema in TEMAS:
            for aberto in [False, True]:
                con.onde = f'homologar {w} {tema} {aberto}'
                abrir(pg, 'tela-3', {'tema': tema, 'homologarAberto': aberto})
                if aberto and w < 900:
                    pg.click('#mesa-controles [data-acao="homologar"]')
                    pg.wait_for_timeout(150)
                    jan = janela_aberta(pg)
                    pv.conferir(jan, f'{w}: Homologar não abriu janela')
                    foto(pg, f'homologar-{tema}-{w}-aberta')
                    linhas.append({'tamanho': w, 'tema': tema, 'aberta': True, 'janela': jan})
                    continue
                m = pg.evaluate(MEDIR)
                botao = pg.inner_text('#mesa-controles [data-acao="homologar"]').replace('\n', ' ')
                faixa = pg.locator('#homologar').is_visible()
                ok = ok_medida(m) and faixa == aberto
                pv.conferir(ok, f'{w} {tema} aberta={aberto}: faixa {faixa} {m}')
                linhas.append({'tamanho': w, 'tema': tema, 'aberta': aberto, 'faixa': faixa, 'botao': botao, 'ok': ok, **{k: m[k] for k in ('sw', 'sh', 'cruzam', 'nCortes', 'nPequenos', 'moldura')}})
                foto(pg, f'homologar-{tema}-{w}-{"aberta" if aberto else "recolhida"}')
        # aberto ou recolhido fica guardado
        if w == 1366:
            abrir(pg, 'tela-3')
            pg.click('#mesa-controles [data-acao="homologar"]')
            pg.reload()
            pg.wait_for_selector('html[data-pronto="1"]')
            pg.wait_for_timeout(200)
            pv.dados['guardado_depois_de_recarregar'] = pg.locator('#homologar').is_visible()
            pv.conferir(pv.dados['guardado_depois_de_recarregar'], 'aberta não ficou guardada')
        ctx.close()
    pv.dados['medidas'] = linhas
    res[pv.nome] = pv


# ---------------------------------------------------------------------- itens da parte 1 que não estão na medida geral
NUMEROS_NA_DOBRA = r"""() => [...document.querySelectorAll('#palco .moldura-caixa:not([hidden])')].map((f) => {
  const app = f.querySelector('.tela-app'); const miolo = app.querySelector('.tela-miolo');
  // a dobra termina na barra de baixo do aplicativo, quando ela existe
  const barra = app.querySelector('.app-barra'); const ra = app.getBoundingClientRect();
  const lim = { right: ra.right, bottom: barra && barra.checkVisibility() ? Math.min(ra.bottom, barra.getBoundingClientRect().top) : ra.bottom };
  const cartoes = [...app.querySelectorAll('.numero-cartao, .numero-curto')].filter(e => e.checkVisibility());
  const fora = cartoes.filter(e => { const r = e.getBoundingClientRect(); return r.bottom > lim.bottom + 0.5 || r.right > lim.right + 0.5; }).length;
  return { plat: f.dataset.plat, legenda: f.querySelector('figcaption').textContent, cartoes: cartoes.length, fora, rolagem: miolo.scrollTop };
})"""


def parte1(b, con, res):
    pv = Prova('parte1')
    d = {}
    # item 5: os números de Hoje na primeira dobra, em cada moldura e em cada tamanho
    hoje = []
    for (w, h) in TAMANHOS:
        ctx, pg = contexto(b, con, w, h)
        for plat in ['web', 'ios', 'android']:
            con.onde = f'parte1 hoje {w}x{h} {plat}'
            abrir(pg, 'tela-3', {'plataforma': plat})
            for x in pg.evaluate(NUMEROS_NA_DOBRA):
                ok = x['cartoes'] >= 5 and x['fora'] == 0
                pv.conferir(ok, f'Hoje {w}x{h} {plat}: {x}')
                hoje.append({'tamanho': f'{w}x{h}', **x, 'ok': ok})
        ctx.close()
    d['5_hoje_na_dobra'] = {'combinacoes': len(hoje), 'aprovadas': sum(1 for x in hoje if x['ok']), 'medidas': hoje}
    # item 2: Web em 390 e 280 mostra a tela inteira, com letra de 11 px ou mais
    web = {}
    for (w, h) in [(390, 844), (280, 480)]:
        ctx, pg = contexto(b, con, w, h)
        con.onde = f'parte1 web {w}'
        abrir(pg, 'tela-3', {'plataforma': 'web'})
        x = pg.evaluate("""() => { const f = document.querySelector('#palco .moldura-caixa[data-plat="web"]'); const r = f.querySelector('.moldura-escala').getBoundingClientRect(); const p = document.getElementById('palco').getBoundingClientRect();
          const s = Number(f.querySelector('.moldura').style.transform.match(/scale\\(([\\d.]+)\\)/)[1]);
          return { legenda: f.querySelector('figcaption').textContent, escala: s, letra_min_px: +(12 * s).toFixed(2), inteira: r.left >= p.left - 0.5 && r.right <= p.right + 0.5 && r.top >= p.top - 0.5 && r.bottom <= p.bottom + 0.5 }; }""")
        m = pg.evaluate(MEDIR)
        x['texto_pequeno'] = m['nPequenos']
        x['cortes'] = m['nCortes']
        web[str(w)] = x
        pv.conferir(x['inteira'] and x['escala'] >= 11 / 12 - 0.001 and x['texto_pequeno'] == 0 and x['legenda'] == 'Web, janela estreita', f'web {w}: {x}')
        foto(pg, f'parte1-web-{w}')
        ctx.close()
    d['2_web_estreita'] = web
    # item 6: lado a lado em 1366 abre as 3 na tela ampliada; em 1920 as 3 cabem na mesa
    lado = {}
    ctx, pg = contexto(b, con, 1366, 768)
    con.onde = 'parte1 lado 1366'
    abrir(pg, 'tela-3')
    barra = pg.locator('#mesa-controles')
    lado['1366_lado_na_barra'] = barra.locator('[data-acao="lado-a-lado"]').count()
    lado['1366_textos_da_barra'] = [x.strip() for x in barra.locator('button').all_inner_texts()]
    lado['uma_por_vez_na_pagina'] = 'uma por vez' in pg.evaluate('document.body.innerText').lower()
    pg.click('#mesa-controles [data-acao="palco-expandir"]')
    parado(pg)
    pg.click('#expansao-barra [data-acao="exp-lado"]')
    parado(pg)
    lado['1366_janela'] = janela_aberta(pg)
    lado['1366_titulo'] = pg.inner_text('#janela-titulo') if lado['1366_janela'] else ''
    lado['1366_molduras_na_janela'] = pg.locator('#janela .moldura-caixa:not([hidden])').count()
    foto(pg, 'parte1-lado-1366-ampliada')
    ctx.close()
    ctx, pg = contexto(b, con, 1920, 1080)
    con.onde = 'parte1 lado 1920'
    abrir(pg, 'tela-3')
    lado['1920_textos_da_barra'] = [x.strip() for x in pg.locator('#mesa-controles button').all_inner_texts()]
    pg.click('#mesa-controles [data-acao="lado-a-lado"]')
    parado(pg)
    lado['1920_janela'] = janela_aberta(pg)
    lado['1920_molduras_na_mesa'] = pg.locator('#palco .moldura-caixa:not([hidden])').count()
    m = pg.evaluate(MEDIR)
    lado['1920_medida_ok'] = ok_medida(m)
    foto(pg, 'parte1-lado-1920')
    ctx.close()
    # item 7: sobra no palco em 2560 com as 3 lado a lado
    ctx, pg = contexto(b, con, 2560, 1440)
    con.onde = 'parte1 sobra 2560'
    abrir(pg, 'tela-3', {'lado': True})
    m = pg.evaluate(MEDIR)
    lado['2560_sobra'] = m['sobra']
    lado['2560_molduras'] = pg.locator('#palco .moldura-caixa:not([hidden])').count()
    foto(pg, 'parte1-lado-2560')
    ctx.close()
    d['6_7_lado_a_lado'] = lado
    pv.conferir(lado['1366_lado_na_barra'] == 0 and not lado['uma_por_vez_na_pagina'] and lado['1366_janela'] and lado['1366_molduras_na_janela'] == 3
                and any(x.startswith('Ampliar a tela') for x in lado['1366_textos_da_barra']) and not any('Expandir' in x for x in lado['1366_textos_da_barra']), f'lado 1366: {lado}')
    pv.conferir(not lado['1920_janela'] and lado['1920_molduras_na_mesa'] == 3 and lado['1920_medida_ok'], f'lado 1920: {lado}')
    pv.conferir(lado['2560_molduras'] == 3 and lado['2560_sobra'] is not None and lado['2560_sobra'] <= 0.15, f'sobra 2560: {lado}')
    # item 4: mapa completo com faixas inteiras, o passo atual à vista, nenhum passo sob a coluna dos rótulos
    mapa = {}
    for (w, h) in [(1366, 768), (390, 844)]:
        ctx, pg = contexto(b, con, w, h)
        con.onde = f'parte1 mapa {w}'
        abrir(pg, 'passo-cofre')
        pg.evaluate('ACOES.mapa()')
        pg.wait_for_timeout(400)
        medir_mapa = """() => { const des = document.getElementById('fluxo-desenho').getBoundingClientRect(); const fx = document.getElementById('fluxo-faixas').getBoundingClientRect();
          const col = fx.right; const atual = document.querySelector('#fluxo-svg .passo.atual');
          const ra = atual ? atual.getBoundingClientRect() : null;
          const sob = [...document.querySelectorAll('#fluxo-svg .passo')].filter(p => { const r = p.getBoundingClientRect(); return r.left < col - 0.5 && r.right > col + 0.5 && r.bottom > des.top && r.top < des.bottom; }).length;
          const faixas = [...document.querySelectorAll('#fluxo-svg .faixa')].map(f => f.getBoundingClientRect());
          const inteiras = faixas.length && faixas[0].top >= des.top - 1 && faixas[faixas.length - 1].bottom <= des.bottom + 1;
          return { atual_visivel: !!ra && ra.left >= col - 1 && ra.right <= des.right + 1 && ra.top >= des.top - 1 && ra.bottom <= des.bottom + 1, passos_sob_rotulos: sob, faixas_inteiras: !!inteiras, faixas: faixas.length }; }"""
        mapa[str(w)] = pg.evaluate(medir_mapa)
        foto(pg, f'parte1-mapa-{w}')
        pv.conferir(mapa[str(w)]['atual_visivel'] and mapa[str(w)]['passos_sob_rotulos'] == 0, f'mapa {w}: {mapa[str(w)]}')
        if w == 1366:
            pv.conferir(mapa[str(w)]['faixas_inteiras'], f'mapa {w}: faixas cortadas {mapa[str(w)]}')
            # clicar num passo do mapa fecha a janela e leva ao passo
            pg.evaluate("escolherPasso('hoje')")
            pg.wait_for_timeout(300)
            mapa['clique_no_passo'] = {'janela': janela_aberta(pg), 'passo': pg.evaluate('S.passoAtual')}
            pv.conferir(not mapa['clique_no_passo']['janela'] and mapa['clique_no_passo']['passo'] == 'hoje', f'mapa clique: {mapa["clique_no_passo"]}')
        ctx.close()
    d['4_mapa'] = mapa
    pv.dados = d
    res[pv.nome] = pv


# ---------------------------------------------------------------------- filtros: etiquetas, contagem e barra fixa
def filtros(b, con, res):
    pv = Prova('filtros')
    for (w, h, plat) in [(1366, 768, 'web'), (390, 844, 'ios')]:
        ctx, pg = contexto(b, con, w, h)
        con.onde = f'filtros {w}'
        abrir(pg, 'tela-4', {'plataforma': plat})
        app = f'#palco .tela-app[data-plat="{plat}"]'
        d = {}
        pg.click(f'{app} [data-acao="lista-modo"][data-arg="lista"]')
        inline = pg.locator(f'{app} .filtro-sel').first.is_visible()
        d['selects_na_linha'] = inline
        if inline:
            pg.select_option(f'{app} select[data-arg="pericias|etapa"]:not(.chip-filtro-sel)', 'laudo')
            pg.select_option(f'{app} select[data-arg="pericias|tribunal"]:not(.chip-filtro-sel)', 'TJSC')
        else:
            pg.click(f'{app} .btn-filtros')
            pg.select_option('#fj-pericias-etapa', 'laudo')
            pg.select_option('#fj-pericias-tribunal', 'TJSC')
            pg.click('#janela [data-acao="fechar"]')
        d['botao_filtros'] = pg.locator(f'{app} .btn-filtros').inner_text().strip() if not inline else '-'
        d['etiquetas_com_2'] = pg.locator(f'{app} .chip-filtro').count()
        d['contagem_com_2'] = pg.locator(f'{app} .filtros-contagem').inner_text()
        d['linha_de_etiquetas_visivel'] = pg.locator(f'{app} .chips-linha').is_visible()
        foto(pg, f'filtros-{w}-dois')
        topo = f"['.tela-cabeca', '.filtros-barra', '.tela-pe'].map(s => {{ const e = document.querySelector('{app} ' + s); return e ? Math.round(e.getBoundingClientRect().top) : null; }})"
        antes = pg.evaluate(topo)
        pg.evaluate(f"document.querySelector('{app} .tela-miolo').scrollTop = 9999")
        pg.wait_for_timeout(80)
        depois = pg.evaluate(topo)
        d['cabeca_e_filtros_fixos_ao_rolar'] = antes == depois
        d['miolo_rolou_px'] = pg.evaluate(f"document.querySelector('{app} .tela-miolo').scrollTop")
        pg.click(f'{app} .chip-filtro-x >> nth=1')
        d['etiquetas_depois_de_tirar_1'] = pg.locator(f'{app} .chip-filtro').count()
        pg.select_option(f'{app} .chip-filtro-sel >> nth=0', 'impugnacao')
        d['valor_trocado_na_etiqueta'] = pg.locator(f'{app} .chip-filtro-texto >> nth=0').inner_text()
        d['contagem_depois_da_troca'] = pg.locator(f'{app} .filtros-contagem').inner_text()
        pg.click(f'{app} [data-acao="filtro-limpar"]')
        d['etiquetas_depois_de_limpar'] = pg.locator(f'{app} .chip-filtro').count()
        pv.conferir(d['etiquetas_com_2'] == 2 and 'de 11' in d['contagem_com_2'], f'{w}: 2 filtros {d}')
        pv.conferir(d['cabeca_e_filtros_fixos_ao_rolar'], f'{w}: cabeça mexeu ao rolar {antes} {depois}')
        pv.conferir(d['etiquetas_depois_de_tirar_1'] == 1, f'{w}: tirar 1 {d}')
        pv.conferir('Impugnação' in d['valor_trocado_na_etiqueta'], f'{w}: trocar valor {d}')
        pv.conferir(d['etiquetas_depois_de_limpar'] == 0, f'{w}: limpar {d}')
        pv.conferir(inline or d['botao_filtros'].endswith('(2)'), f'{w}: botão "Filtros (2)" {d}')
        pv.conferir(d['linha_de_etiquetas_visivel'], f'{w}: linha de etiquetas escondida')
        pv.dados[str(w)] = d
        ctx.close()
    res[pv.nome] = pv


# ---------------------------------------------------------------------- comentários com o serviço simulado
def comentarios(b, con, res):
    pv = Prova('comentarios')
    ctx = servir(b.new_context(viewport={'width': 1366, 'height': 768}))
    pg = ctx.new_page()
    con.ligar(pg)
    modo = {'v': '200', 'n': 0, 'horas': [], 'corpos': []}

    def responder(route):
        modo['horas'].append(time.time())
        modo['corpos'].append(json.loads(route.request.post_data or '{}'))
        modo['n'] += 1
        if 'apikey' not in route.request.headers:
            route.fulfill(status=401, body='{}')
        elif modo['v'] == 'offline':
            route.abort('internetdisconnected')
        elif modo['v'] == '54000' and modo['n'] == 1:
            route.fulfill(status=400, content_type='application/json', body='{"code":"54000","message":"muitos pedidos"}')
        elif modo['v'] == '400':
            route.fulfill(status=400, content_type='application/json', body='{"code":"P0001","message":"recusado"}')
        else:
            route.fulfill(status=200, content_type='application/json', body=str(4200 + modo['n']))
    pg.route(URL_COM, responder)

    def reset(v):
        modo.update({'v': v, 'n': 0, 'horas': [], 'corpos': []})

    def enviar(tipo, texto):
        pg.click(f'#homologar [data-acao="comentar"][data-arg="{tipo}"]')
        pg.wait_for_function("document.getElementById('janela').open")
        sobre = pg.locator('#com-sobre').input_value()
        if pg.locator('#com-nome').count():
            pg.fill('#com-nome', 'Revisor de teste')
        pg.fill('#com-texto', texto)
        pg.click('#janela [type="submit"]')
        return sobre

    con.onde = 'comentarios simulado'
    abrir(pg, 'tela-3', {'homologarAberto': True, 'lado': True}, consulta='?sem-guia&r=teste-simulado')
    d = {'revisor_do_endereco': pg.evaluate('C.revisor'), 'versao': pg.evaluate('P.versao')}
    reset('200')
    d['sobre_padrao_com_1_moldura'] = enviar('comentario', 'Teste simulado 1.')
    pg.wait_for_selector('#janela .alerta-ok')
    d['recebido_200'] = pg.locator('#janela .alerta-ok').inner_text()
    d['corpo_enviado'] = modo['corpos'][0]
    pg.click('#janela-fechar')
    d['situacao_no_botao'] = pg.inner_text('#mesa-controles [data-acao="homologar"]').replace('\n', ' ')
    d['marca_no_caminho'] = pg.locator('#caminho .caminho-passo.atual .marca').count()
    reset('54000')
    pg.click('#mesa-controles [data-acao="moldura"][data-arg="ios"]')
    d['sobre_com_ios'] = enviar('ajuste', 'Teste simulado 2.')
    pg.wait_for_selector('#janela .alerta-ok', timeout=10000)
    d['espera_54000_s'] = round(modo['horas'][1] - modo['horas'][0], 2) if len(modo['horas']) > 1 else None
    pg.click('#janela-fechar')
    reset('400')
    enviar('comentario', 'Texto que deve ficar.')
    pg.wait_for_selector('#janela .alerta-erro')
    d['erro_400'] = pg.locator('#janela .alerta-erro').inner_text()
    d['texto_mantido'] = pg.locator('#com-texto').input_value()
    pg.click('#janela-fechar')
    reset('offline')
    enviar('aprovo', '')
    pg.wait_for_selector('#janela .alerta-aviso')
    d['sem_conexao'] = pg.locator('#janela .alerta-aviso').inner_text()
    pg.click('#janela-fechar')
    d['na_fila'] = pg.evaluate("C.lista.filter(c => c.situacao === 'fila').length")
    reset('200')
    pg.evaluate('reenviarFila()')
    pg.wait_for_function("C.lista.filter(c => c.situacao === 'fila').length === 0", timeout=10000)
    d['recebidos_depois_da_fila'] = pg.evaluate("C.lista.filter(c => c.situacao === 'recebido').length")
    reset('200')
    pg.evaluate("Promise.all([enviarComentario({alvo_tipo:'tela',alvo_id:'3',alvo_nome:'Tela 3, Hoje',plataforma:'todas',tipo:'comentario',texto:'a',versao:P.versao}), enviarComentario({alvo_tipo:'tela',alvo_id:'3',alvo_nome:'Tela 3, Hoje',plataforma:'todas',tipo:'comentario',texto:'b',versao:P.versao})])")
    d['intervalo_entre_envios_s'] = round(modo['horas'][1] - modo['horas'][0], 2)
    pg.click('#homologar [data-acao="comentar"][data-arg="comentario"]')
    pg.fill('#com-texto', 'x' * 2100)
    d['limite_caracteres'] = len(pg.locator('#com-texto').input_value())
    pg.click('#janela-fechar')
    pg.evaluate("ACOES['meus-comentarios']()")
    pg.wait_for_timeout(100)
    d['meus_comentarios'] = pg.locator('#janela .janela-corpo > p').first.inner_text()
    d['botao_copiar'] = pg.locator('#janela [data-acao="copiar-comentarios"]').count()
    foto(pg, 'comentarios-meus')
    pg.click('#janela-fechar')
    ctx.close()
    pv.conferir(d['revisor_do_endereco'] == 'teste-simulado', 'revisor do endereço')
    pv.conferir(d['sobre_padrao_com_1_moldura'] == 'web' and d['sobre_com_ios'] == 'ios', f"Sobre o quê: {d['sobre_padrao_com_1_moldura']}, {d['sobre_com_ios']}")
    pv.conferir('Comentário recebido' in d['recebido_200'] and '4201' in d['recebido_200'], d['recebido_200'])
    cp = d['corpo_enviado']
    pv.conferir(cp.get('p_projeto') == 'pericias' and cp.get('p_alvo_tipo') == 'tela' and cp.get('p_tipo') == 'comentario' and cp.get('p_plataforma') == 'web' and cp.get('p_versao') == d['versao'], f'corpo {cp}')
    pv.conferir('comentário' in d['situacao_no_botao'] and d['marca_no_caminho'] == 1, f"situação: {d['situacao_no_botao']} {d['marca_no_caminho']}")
    pv.conferir(d['espera_54000_s'] is not None and d['espera_54000_s'] >= 1.9, f"54000 {d['espera_54000_s']}")
    pv.conferir('Não foi possível enviar' in d['erro_400'] and d['texto_mantido'] == 'Texto que deve ficar.', 'erro 400')
    pv.conferir('Guardado neste aparelho; será enviado quando houver conexão' in d['sem_conexao'] and d['na_fila'] == 1, 'fila')
    pv.conferir(d['intervalo_entre_envios_s'] >= 0.95, f"intervalo {d['intervalo_entre_envios_s']}")
    pv.conferir(d['limite_caracteres'] == 2000, 'limite')
    pv.dados = d
    res[pv.nome] = pv


# ---------------------------------------------------------------------- 2 revisores (B5): quem registra, corpo enviado e capturas
B5 = CAPTURAS / 'b5'
# linha "Registrando como" e "Não sou eu" dentro da caixa visível, sem cruzar outro texto, sem texto abaixo de 11 px
MEDIR_QUEM = r"""(sel) => {
  const el = document.querySelector(sel); if (!el || !el.checkVisibility()) return { visivel: false };
  const b = el.getBoundingClientRect(); const btn = el.querySelector('[data-acao="nao-sou-eu"]').getBoundingClientRect();
  let p = el.parentElement, corte = null;
  while (p && p !== document.body) { const s = getComputedStyle(p); if (s.overflowX !== 'visible' || s.overflowY !== 'visible') { corte = p.getBoundingClientRect(); break; } p = p.parentElement; }
  const dentro = (r) => !corte || (r.left >= corte.left - 0.5 && r.right <= corte.right + 0.5);
  const irmaos = [...el.parentElement.children].filter((x) => x !== el && x.checkVisibility()).map((x) => x.getBoundingClientRect());
  const cruza = irmaos.some((r) => b.left < r.right - 0.5 && r.left < b.right - 0.5 && b.top < r.bottom - 0.5 && r.top < b.bottom - 0.5);
  return { visivel: true, texto: el.innerText, dentro: dentro(b) && dentro(btn), cruza, px: parseFloat(getComputedStyle(el).fontSize),
    sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight, W: innerWidth, H: innerHeight,
    corpoRolaX: (() => { const c = document.getElementById('janela-corpo'); return c && c.checkVisibility() ? c.scrollWidth > c.clientWidth + 1 : false; })() };
}"""


def revisores(b, con, res):
    pv = Prova('revisores')
    B5.mkdir(parents=True, exist_ok=True)
    d = {}
    # prova 3: aprova 1 tela e pede ajuste em outra; o corpo enviado leva o revisor do endereço
    for r in ['elaine', 'rafa']:
        ctx = servir(b.new_context(viewport={'width': 1366, 'height': 768}))
        pg = ctx.new_page()
        con.ligar(pg)
        con.onde = f'revisores envio {r}'
        corpos = []

        def responder(route):
            corpos.append(json.loads(route.request.post_data or '{}'))
            route.fulfill(status=200, content_type='application/json', body=str(5000 + len(corpos)))
        pg.route(URL_COM, responder)  # noqa: B023 (o contexto fecha antes da volta seguinte)
        abrir(pg, 'tela-3', {'homologarAberto': True}, consulta=f'?sem-guia&r={r}')
        for tela, tipo, texto in [('tela-3', 'aprovo', ''), ('tela-4', 'ajuste', 'Teste simulado de ajuste.')]:
            ir(pg, tela)
            pg.click(f'#homologar [data-acao="comentar"][data-arg="{tipo}"]')
            pg.wait_for_function("document.getElementById('janela').open")
            if texto:
                pg.fill('#com-texto', texto)
            pg.click('#janela [type="submit"]')
            pg.wait_for_selector('#janela .alerta-ok')
            pg.click('#janela-fechar')
        d[f'envio_{r}'] = [{k: c.get(k) for k in ('p_revisor', 'p_alvo_id', 'p_tipo')} for c in corpos]
        pv.conferir(len(corpos) == 2 and all(c.get('p_revisor') == r for c in corpos), f'{r}: corpo {corpos}')
        ctx.close()
    # prova 4: capturas com "Registrando como Elaine"
    casos = [(280, 480, 'claro'), (390, 844, 'claro'), (1366, 768, 'claro'), (1366, 768, 'escuro')]
    for (w, h, tema) in casos:
        ctx, pg = contexto(b, con, w, h)
        con.onde = f'revisores capturas {w} {tema}'
        abrir(pg, 'tela-3', {'tema': tema, 'homologarAberto': True}, consulta='?sem-guia&r=elaine')
        if w < 900:
            pg.click('#mesa-controles [data-acao="homologar"]')
            pg.wait_for_function("document.getElementById('janela').open")
        parado(pg)
        m1 = pg.evaluate(MEDIR_QUEM, '.hom-quem')
        if w >= 900:
            m1['pagina'] = ok_medida(pg.evaluate(MEDIR))
        foto_b5 = lambda nome: (parado(pg), pg.screenshot(path=str(B5 / f'{nome}.png')))
        foto_b5(f'homologar-{w}-{tema}')
        sel = '#janela [data-acao="comentar"][data-arg="aprovo"]' if w < 900 else '#homologar [data-acao="comentar"][data-arg="aprovo"]'
        pg.click(sel)
        pg.wait_for_selector('#janela .com-quem')
        parado(pg)
        m2 = pg.evaluate(MEDIR_QUEM, '#janela .com-quem')
        foto_b5(f'comentario-{w}-{tema}')
        d[f'{w}-{tema}'] = {'painel': m1, 'janela': m2}
        for nome, m in (('painel', m1), ('janela', m2)):
            ok = (m.get('visivel') and m['texto'].startswith('Registrando como Elaine.') and 'Não sou eu' in m['texto'] and m['dentro']
                  and not m['cruza'] and m['px'] >= 11 and m['sw'] == m['W'] and m['sh'] == m['H'] and not m['corpoRolaX'] and m.get('pagina', True))
            pv.conferir(ok, f'{w} {tema} {nome}: {m}')
        ctx.close()
    pv.dados = d
    res[pv.nome] = pv


# ---------------------------------------------------------------------- mapa completo (B5): capturas no zoom mínimo, inicial e máximo
def mapa_zoom(b, con, res):
    pv = Prova('mapa-zoom')
    B5.mkdir(parents=True, exist_ok=True)
    d = {}
    for (w, h) in [(1366, 768), (390, 844), (280, 480)]:
        ctx, pg = contexto(b, con, w, h)
        con.onde = f'mapa-zoom {w}'
        abrir(pg, 'passo-cofre')
        pg.evaluate('ACOES.mapa()')
        pg.wait_for_timeout(400)
        parado(pg)
        niveis = {'inicial': pg.evaluate('F.escala')}
        pg.screenshot(path=str(B5 / f'mapa-{w}-inicial.png'))
        for nome, acao in (('minimo', 'fluxo-menos'), ('maximo', 'fluxo-mais')):
            while not pg.evaluate(f"document.querySelector('#janela [data-acao=\"{acao}\"]').disabled"):
                pg.click(f'#janela [data-acao="{acao}"]')
                pg.wait_for_timeout(80)
            parado(pg)
            pg.wait_for_timeout(350)
            niveis[nome] = pg.evaluate('F.escala')
            if nome == 'minimo':
                niveis['mapa_inteiro_no_minimo'] = pg.evaluate("(() => { const b = document.getElementById('fluxo-svg').getBoundingClientRect(); return F.cont.w * F.escala <= b.width + 1 && F.cont.h * F.escala <= b.height + 1; })()")
            pg.screenshot(path=str(B5 / f'mapa-{w}-{nome}.png'))
        d[str(w)] = niveis
        # no mínimo, o mapa inteiro cabe na área; em tela estreita vale antes o piso de 0,12
        pv.conferir(niveis['minimo'] <= niveis['inicial'] <= niveis['maximo'] == 2
                    and (niveis['mapa_inteiro_no_minimo'] or abs(niveis['minimo'] - 0.12) < 1e-9), f'{w}: {niveis}')
        ctx.close()
    pv.dados = d
    res[pv.nome] = pv


def envio_real(b, con, res):
    pv = Prova('envio_real')
    ctx = servir(b.new_context(viewport={'width': 1366, 'height': 768}))
    pg = ctx.new_page()
    con.ligar(pg)
    con.onde = 'envio real'
    abrir(pg, 'tela-9', {'homologarAberto': True}, consulta='?sem-guia&r=teste-onda-b')
    pg.click('#homologar [data-acao="comentar"][data-arg="comentario"]')
    pg.fill('#com-texto', 'Teste da onda B2: envio real de um comentário pela página nova. Pode apagar.')
    pg.click('#janela [type="submit"]')
    pg.wait_for_selector('#janela .alerta-ok, #janela .alerta-erro, #janela .alerta-aviso', timeout=20000)
    texto = pg.locator('#janela .janela-corpo').inner_text()
    pv.dados = {'resposta': texto, 'item': pg.evaluate('C.lista[C.lista.length - 1]')}
    pv.conferir('Comentário recebido' in texto, texto)
    foto(pg, 'envio-real')
    ctx.close()
    res[pv.nome] = pv


# ---------------------------------------------------------------------- defeitos da onda B que continuam valendo
def defeitos(b, con, res):
    pv = Prova('defeitos')
    d = {}
    # barra de ações da tela 6 fixa acima do menu de baixo, no topo e no fim do texto, nas 3 molduras
    ctx, pg = contexto(b, con, 2560, 1440)
    con.onde = 'defeito barra tela 6'
    abrir(pg, 'tela-6', {'lado': True})
    medir_pe = """(plat) => { const a = document.querySelector(`#palco .tela-app[data-plat="${plat}"]`); const pe = a.querySelector('.tela-pe').getBoundingClientRect(); const nav = a.querySelector('.app-barra'); const nb = nav && nav.checkVisibility() ? nav.getBoundingClientRect() : null; const mol = a.closest('.moldura').getBoundingClientRect(); return { pe_topo: Math.round(pe.top), pe_fim: Math.round(pe.bottom), nav_topo: nb ? Math.round(nb.top) : null, moldura_fim: Math.round(mol.bottom), botoes: a.querySelectorAll('.tela-pe button').length }; }"""
    um = {}
    for plat in ['web', 'ios', 'android']:
        topo = pg.evaluate(medir_pe, plat)
        pg.evaluate(f"document.querySelector('#palco .tela-app[data-plat=\"{plat}\"] .tela-miolo').scrollTop = 99999")
        pg.wait_for_timeout(60)
        fim = pg.evaluate(medir_pe, plat)
        ok = topo == fim and topo['botoes'] >= 2 and (topo['nav_topo'] is None or topo['pe_fim'] <= topo['nav_topo'] + 1) and topo['pe_fim'] <= topo['moldura_fim']
        um[plat] = {'topo': topo, 'fim': fim, 'ok': ok}
        pv.conferir(ok, f'barra tela 6 {plat}: {um[plat]}')
    foto(pg, 'defeito-tela6-fim-3-molduras')
    d['barra_da_tela6'] = um
    html = pg.content()
    d['claude_na_pagina'] = 'claude' in html.lower()
    d['texto_do_servico'] = 'Modelo de linguagem, fornecedor a aprovar' in pg.evaluate("JSON.stringify(M.ecossistema)")
    pv.conferir(not d['claude_na_pagina'] and d['texto_do_servico'], 'nome de fornecedor')
    ctx.close()
    # código do autenticador: escolha, aceite separado, tela 11 com "Retirar autorização", ramo no fluxo
    ctx, pg = contexto(b, con, 1366, 768)
    con.onde = 'defeito autenticador'
    abrir(pg, 'tela-11')
    app = '#palco .tela-app[data-plat="web"]'
    d5 = {'retirar_na_tela_11': pg.locator(f'{app} [data-acao="retirar-chave"]').count()}
    pg.click(f'{app} [data-acao="conectar-novo"]')
    pg.wait_for_timeout(150)
    raiz = '#janela' if janela_aberta(pg) else app
    pg.locator(f'{raiz} [data-acao="escolher-tribunal"][data-arg="TJSC"]').click()
    pg.wait_for_timeout(100)
    sel = pg.locator(f'{raiz} select[data-mudar="conectar-forma"]')
    d5['opcoes'] = sel.locator('option').all_inner_texts()
    sel.select_option('plataforma')
    pg.wait_for_timeout(80)
    d5['aceite_separado'] = pg.locator(f'{raiz} [data-campo="conectar.aceiteChave"]').count() == 1 and pg.locator(f'{raiz} [data-campo="conectar.autorizo"]').count() == 1
    d5['ramo_no_fluxo'] = pg.evaluate("M.fluxo.passos.some(p => p.nome === 'Código gerado pela plataforma')")
    d['autenticador'] = d5
    pv.conferir(d5['retirar_na_tela_11'] >= 1 and 'A plataforma gera o código (recomendado)' in d5['opcoes'] and d5['aceite_separado'] and d5['ramo_no_fluxo'], f'autenticador: {d5}')
    ctx.close()
    pv.dados = d
    res[pv.nome] = pv


# ---------------------------------------------------------------------- navegação: 18 telas por perfil, todos os passos
def navegacao(b, con, res):
    pv = Prova('navegacao')
    ctx, pg = contexto(b, con, 1366, 768)
    abrir(pg, 'tela-1')
    modelo = pg.evaluate('({telas: M.telas.map(t => ({n: t.numero, perfis: t.perfis})), passos: M.fluxo.passos.map(p => ({id: p.id, tela: p.tela, nome: p.nome})), perfis: P.perfis.map(p => p.id)})')
    cont = {'funcionando': 0, 'sem_permissao': 0, 'total': 0, 'numeros_abertos': 0, 'abas_abertas': 0, 'ajudas_abertas': 0}
    for perfil in modelo['perfis']:
        pg.evaluate(f"ACOES['topo-perfil']('{perfil}')")
        for t in modelo['telas']:
            con.onde = f'navegacao {perfil} tela {t["n"]}'
            ir(pg, f"tela-{t['n']}")
            app = pg.locator('#palco .tela-app').first
            sem = app.locator('.estado-sem').count() > 0
            cont['total'] += 1
            if perfil not in t['perfis']:
                cont['sem_permissao'] += pv.conferir(sem, f'tela {t["n"]} {perfil}: devia mostrar sem permissão')
                continue
            cont['funcionando'] += pv.conferir(not sem and app.locator('.tela-miolo').count() == 1, f'tela {t["n"]} {perfil}: não abriu')
            cont['holdup_fora_do_lugar'] = cont.get('holdup_fora_do_lugar', 0) + (not pv.conferir('HoldUp' not in pg.evaluate('document.body.innerText') or (t['n'] == 13 and pg.evaluate("S.app.conta.aba === 'sobre'")), f'tela {t["n"]} {perfil}: HoldUp na página'))
            for i in range(app.locator('.numero-cartao:visible, .numero-curto:visible').count()):
                app.locator('.numero-cartao:visible, .numero-curto:visible').nth(i).click()
                aberto = janela_aberta(pg) and pg.locator('#janela-corpo').inner_text().strip() != ''
                cont['numeros_abertos'] += pv.conferir(aberto, f'tela {t["n"]} {perfil}: número {i} não abriu lista')
                pg.keyboard.press('Escape')
            for i in range(app.locator('.abas .aba').count()):
                app.locator('.abas .aba').nth(i).click()
                pg.wait_for_timeout(30)
                cont['abas_abertas'] += 1
            if app.locator('.btn-ajuda:visible').count():
                app.locator('.btn-ajuda:visible').first.click()
                cont['ajudas_abertas'] += pv.conferir(janela_aberta(pg), f'tela {t["n"]} {perfil}: ajuda não abriu')
                pg.keyboard.press('Escape')
    # os 4 estados, pelo "?" da linha do passo
    con.onde = 'navegacao estados'
    pg.evaluate("ACOES['topo-perfil']('perito')")
    estados = 0
    for n in [3, 7, 9, 13]:
        ir(pg, f'tela-{n}')
        for e, sel in [('carregando', '.esqueleto'), ('vazio', '.estado'), ('erro', '.estado-erro-ico'), ('sem_permissao', '.estado-sem')]:
            pg.evaluate(f"ACOES['estado-tela']('{e}')")
            pg.wait_for_timeout(40)
            estados += pv.conferir(pg.locator(f'#palco {sel}').count() > 0, f'tela {n}: estado {e}')
        pg.evaluate("ACOES['estado-tela']('normal')")
    pg.evaluate("ACOES['passo-sobre']()")
    cont['seletor_de_estado_no_sobre'] = pg.locator('#janela select[data-mudar="estado-tela"]').count()
    pg.keyboard.press('Escape')
    cont['estados_conferidos'] = estados
    passos_ok = 0
    for p in modelo['passos']:
        con.onde = f'navegacao passo {p["id"]}'
        ir(pg, f"passo-{p['id']}")
        marcado = pg.evaluate(f"document.querySelectorAll('#caminho .caminho-passo.atual').length === 1 && !!document.querySelector('#caminho .caminho-passo.atual[data-arg=\"{p['id']}\"]')")
        nome = pg.evaluate("document.querySelector('#linha-passo .lp-nome').firstChild.textContent.trim()")
        palco = pg.locator('#palco .tela-app').count() > 0 if p['tela'] else pg.locator('#palco .cartao-passo').count() == 1
        caixas = pg.locator('#portras .pt-caixa').count()
        passos_ok += pv.conferir(marcado and nome == p['nome'] and palco and caixas == 5, f"passo {p['id']}: {marcado} {nome!r} {palco} {caixas}")
    cont['passos'] = f"{passos_ok} de {len(modelo['passos'])}"
    pv.conferir(cont['seletor_de_estado_no_sobre'] == 1, 'seletor de estado')
    pv.dados = cont
    ctx.close()
    res[pv.nome] = pv


# ---------------------------------------------------------------------- capturas para olhar
TELAS_NOVAS = [7, 8, 9, 10, 12, 13, 14, 15, 16, 17, 18]
PERFIL_DA_TELA = {14: 'admin', 15: 'admin', 16: 'admin', 17: 'admin', 18: 'admin'}


def capturas(b, con, res):
    pv = Prova('capturas')
    feitas = 0
    for (w, h) in [(390, 844), (1366, 768)]:
        ctx, pg = contexto(b, con, w, h)
        for n in TELAS_NOVAS:
            perfil = PERFIL_DA_TELA.get(n, 'perito')
            con.onde = f'capturas {w} tela {n}'
            abrir(pg, f'tela-{n}', {'tema': 'claro', 'perfil': perfil})
            m = pg.evaluate(MEDIR)
            pv.conferir(ok_medida(m), f'tela {n} {w}: {m}')
            foto(pg, f'claro-{w}-tela{n:02d}-topo')
            pg.evaluate("document.querySelectorAll('#palco .tela-miolo').forEach(e => e.scrollTop = e.scrollHeight)")
            pg.wait_for_timeout(80)
            foto(pg, f'claro-{w}-tela{n:02d}-fim')
            feitas += 2
        ctx.close()
    for (w, h) in [(390, 844), (1366, 768)]:
        ctx, pg = contexto(b, con, w, h)
        for tema in TEMAS:
            con.onde = f'capturas {w} {tema} janelas'
            abrir(pg, 'tela-3', {'tema': tema})
            pg.evaluate("ACOES.tecnica('tabelas')")
            foto(pg, f'{tema}-{w}-tecnica')
            pg.keyboard.press('Escape')
            pg.evaluate("ACOES.guia()")
            foto(pg, f'{tema}-{w}-guia-1')
            pg.keyboard.press('Escape')
            feitas += 2
        ctx.close()
    pv.dados = {'capturas': feitas}
    res[pv.nome] = pv


# ---------------------------------------------------------------------- identidade: símbolo, seção da Parte técnica, HoldUp só no rodapé
def identidade(b, con, res):
    pv = Prova('identidade')
    d = {}
    for (w, h) in [(1366, 768), (390, 844)]:
        ctx, pg = contexto(b, con, w, h)
        for tema in TEMAS:
            con.onde = f'identidade {w} {tema}'
            abrir(pg, 'tela-3', {'tema': tema})
            pg.evaluate("ACOES.tecnica('identidade')")
            parado(pg)
            d[f'titulo_{w}_{tema}'] = pg.inner_text('#janela-titulo')
            foto(pg, f'identidade-{tema}-{w}-secao')
            simb = pg.locator('#janela .ident-simbolo-amostra').first
            if simb.count():
                simb.scroll_into_view_if_needed()
                parado(pg)
                simb.screenshot(path=str(FINAIS / f'identidade-{tema}-{w}-simbolo-16-32-64.png'))
                d[f'simbolos_{w}_{tema}'] = pg.evaluate("[...document.querySelectorAll('#janela .ident-simbolo-amostra .marca-simbolo')].map(e => Math.round(e.getBoundingClientRect().width))")
            pv.conferir(d.get(f'simbolos_{w}_{tema}') == [16, 32, 64], f'símbolo {w} {tema}: {d.get(f"simbolos_{w}_{tema}")}')
            pg.keyboard.press('Escape')
            parado(pg)
            # HoldUp: nenhuma na página; 1 no menu "Mais"; 1 em "Minha conta, Sobre"
            d[f'holdup_pagina_{w}_{tema}'] = pg.evaluate('document.body.innerText.split("HoldUp").length - 1')
            pg.evaluate("ACOES['topo-mais']()")
            parado(pg)
            d[f'holdup_mais_{w}_{tema}'] = pg.evaluate('document.getElementById("janela").innerText.split("HoldUp").length - 1')
            foto(pg, f'identidade-{tema}-{w}-mais')
            pg.keyboard.press('Escape')
            parado(pg)
            ir(pg, 'tela-13')
            pg.locator('#palco .tela-app .abas .aba', has_text='Sobre').first.click()
            parado(pg)
            d[f'holdup_sobre_{w}_{tema}'] = pg.evaluate('document.querySelector("#palco .tela-app").innerText.split("HoldUp").length - 1')
            foto(pg, f'identidade-{tema}-{w}-sobre')
            pv.conferir(d[f'holdup_pagina_{w}_{tema}'] == 0 and d[f'holdup_mais_{w}_{tema}'] == 1 and d[f'holdup_sobre_{w}_{tema}'] == 1, f'HoldUp {w} {tema}: {d}')
        ctx.close()
    # os 3 estudos do símbolo e o escolhido em 16, 32 e 64 px nos 2 temas, numa folha
    ctx, pg = contexto(b, con, 900, 560)
    con.onde = 'identidade estudos'
    import base64
    def uri(nome):
        return 'data:image/svg+xml;base64,' + base64.b64encode((RAIZ / 'marca' / nome).read_bytes()).decode()
    def inline(nome, s):
        return (RAIZ / 'marca' / nome).read_text(encoding='utf-8').replace('<svg ', f'<svg width="{s}" height="{s}" ', 1)
    estudos = [('A, contorno', 'estudos/estudo-a-contorno.svg'), ('B, cheio (escolhido)', 'estudos/estudo-b-cheio.svg'), ('C, aberto', 'estudos/estudo-c-aberto.svg')]
    linhas = ''
    for fundo, cor, arq in [('#F7F8FA', '#0E1726', 'simbolo-claro.svg'), ('#0B111C', '#E7ECF5', 'simbolo-escuro.svg')]:
        # os estudos usam currentColor: dentro de <img> ficam pretos; embutido, herdam a cor do tema
        cel = ''.join(f'<div style="display:flex;flex-direction:column;align-items:center;gap:8px"><div style="display:flex;gap:18px;align-items:end">' + ''.join(inline(a, s) for s in (16, 32, 64)) + f'</div><span>{n}</span></div>' for n, a in estudos)
        linhas += f'<div style="background:{fundo};color:{cor};padding:22px;display:flex;gap:40px;justify-content:space-around">{cel}</div>'
        linhas += f'<div style="background:{fundo};color:{cor};padding:6px 22px 22px;display:flex;gap:18px;align-items:end">' + ''.join(f'<img src="{uri(arq)}" width="{s}" height="{s}">' for s in (16, 32, 64)) + f'<span>Escolhido, arquivo {arq}</span></div>'
    pg.set_content(f'<body style="margin:0;font:14px sans-serif">{linhas}</body>')
    pg.wait_for_timeout(200)
    pg.screenshot(path=str(FINAIS / 'identidade-estudos-e-simbolo.png'), full_page=True)
    ctx.close()
    pv.dados = d
    res[pv.nome] = pv


# ---------------------------------------------------------------------- 6 quadros da troca de passo e da abertura da janela
QUADROS = [0, 48, 96, 144, 192, 240]


def sequencias(b, con, res):
    from PIL import Image
    pv = Prova('sequencias')
    d = {}
    ctx, pg = contexto(b, con, 1366, 768)
    for nome, gatilho in [('troca-de-passo', "document.querySelector('#caminho-pe [data-acao=\"passo-proximo\"], [data-acao=\"passo-proximo\"]').click()"),
                          ('janela', "ACOES.portras('banco')")]:
        con.onde = f'sequencia {nome}'
        abrir(pg, 'tela-3')
        pg.evaluate(gatilho)
        pg.wait_for_timeout(30)
        nomes = pg.evaluate("(() => { const a = document.getAnimations(); a.forEach((x) => x.pause()); return a.map((x) => x.animationName || x.transitionProperty || x.constructor.name); })()")
        d[nome] = nomes
        pv.conferir(len(nomes) > 0, f'{nome}: nenhuma animação')
        arqs = []
        for t in QUADROS:
            pg.evaluate(f"document.getAnimations().forEach((x) => {{ x.pause(); x.currentTime = {t}; }})")
            pg.wait_for_timeout(40)
            arq = FINAIS / f'sequencia-{nome}-{t:03d}ms.png'
            pg.screenshot(path=str(arq))
            arqs.append(arq)
        pg.evaluate("document.getAnimations().forEach((x) => x.finish())")
        ims = [Image.open(a).resize((683, 384)) for a in arqs]
        folha = Image.new('RGB', (683 * 3 + 20, 384 * 2 + 10), 'white')
        for i, im in enumerate(ims):
            folha.paste(im, ((i % 3) * 693, (i // 3) * 394))
        folha.save(FINAIS / f'sequencia-{nome}-6-quadros.png')
    ctx.close()
    pv.dados = d
    res[pv.nome] = pv


# ---------------------------------------------------------------------- desempenho
FPS = r"""() => new Promise((ok) => {
  const quadros = []; let fim = 0;
  const laco = (t) => { quadros.push(t); if (t < fim) requestAnimationFrame(laco); else ok(quadros); };
  requestAnimationFrame((t) => { fim = t + 420; document.querySelector('[data-acao="passo-proximo"]').click(); requestAnimationFrame(laco); });
})"""


def b2_index():
    # a página da B2, do branch onda-b2, para comparar o tempo até usável
    import subprocess
    pasta = CAPTURAS / 'b2'
    pasta.mkdir(parents=True, exist_ok=True)
    html = subprocess.run(['git', 'show', 'onda-b2:index.html'], cwd=RAIZ, capture_output=True, check=True).stdout
    (pasta / 'index.html').write_bytes(html)
    # a B2 carrega 2 arquivos de marca pelo caminho relativo
    (pasta / 'marca').mkdir(exist_ok=True)
    for n in ['holdup-simbolo-cor.svg', 'holdup-simbolo-negativo.svg']:
        (pasta / 'marca' / n).write_bytes(subprocess.run(['git', 'show', f'onda-b2:marca/{n}'], cwd=RAIZ, capture_output=True, check=True).stdout)
    return 'capturas/b2/index.html'


def desempenho(b, con, res):
    pv = Prova('desempenho')
    html = (RAIZ / 'index.html').read_bytes()
    sem_fontes = re.sub(rb'url\("data:font/[^"]+"\)', b'', html)
    b2 = b2_index()
    tempos, tempos_b2 = [], []
    ctx, pg = contexto(b, con, 1366, 768)
    # alternado, 9 vezes cada, para o aquecimento valer para as 2
    for _ in range(9):
        con.onde = 'desempenho b4'
        abrir(pg, 'tela-3')
        tempos.append(pg.evaluate('window.__usavel'))
        con.onde = 'desempenho b2'
        abrir(pg, 'tela-3', arquivo=b2)
        tempos_b2.append(pg.evaluate('window.__usavel'))
    # quadros por segundo na troca de passo, 10 trocas
    fps = []
    for i in range(10):
        con.onde = 'desempenho fps'
        abrir(pg, 'tela-3' if i % 2 == 0 else 'tela-6')
        q = pg.evaluate(FPS)
        inter = [b - a for a, b in zip(q, q[1:])]
        fps.append({'quadros': len(q), 'fps': round((len(q) - 1) / ((q[-1] - q[0]) / 1000), 1), 'maior_intervalo_ms': round(max(inter), 1)})
        parado(pg)
    # B2 e B3 lado a lado, mesma tela e mesmo tamanho
    for tema in TEMAS:
        abrir(pg, 'tela-3', {'tema': tema}, arquivo=b2)
        pg.wait_for_timeout(400)
        pg.screenshot(path=str(FINAIS / f'comparar-b2-{tema}.png'))
        abrir(pg, 'tela-3', {'tema': tema})
        foto(pg, f'comparar-b4-{tema}')
        from PIL import Image
        a, c = Image.open(FINAIS / f'comparar-b2-{tema}.png'), Image.open(FINAIS / f'comparar-b4-{tema}.png')
        f = Image.new('RGB', (a.width + c.width + 16, a.height), 'white')
        f.paste(a, (0, 0)); f.paste(c, (a.width + 16, 0))
        f.save(FINAIS / f'comparar-b2-e-b4-{tema}.png')
    ctx.close()
    med = lambda x: sorted(x)[len(x) // 2]
    pv.dados = {'bytes': len(html), 'bytes_sem_fontes': len(sem_fontes), 'usavel_ms': tempos, 'usavel_mediana_ms': med(tempos),
                'usavel_b2_ms': tempos_b2, 'usavel_b2_mediana_ms': med(tempos_b2), 'piora_sobre_b2': round(med(tempos) / med(tempos_b2) - 1, 3),
                'fps_troca_de_passo': fps, 'fps_menor': min(x['fps'] for x in fps)}
    pv.conferir(len(sem_fontes) <= 2 * 1024 * 1024, 'peso acima de 2 MB')
    pv.conferir(pv.dados['piora_sobre_b2'] <= 0.10, f"usável mais de 10% pior que a B2: {pv.dados['usavel_mediana_ms']} contra {pv.dados['usavel_b2_mediana_ms']} ms")
    pv.conferir(pv.dados['fps_menor'] >= 55, f'troca de passo abaixo de 55 quadros por segundo: {fps}')
    res[pv.nome] = pv


PARTES = {'pagina': pagina, 'caminho': caminho, 'janelas': janelas, 'homologar': homologar, 'parte1': parte1, 'filtros': filtros,
          'comentarios': comentarios, 'defeitos': defeitos, 'navegacao': navegacao, 'capturas': capturas, 'identidade': identidade,
          'sequencias': sequencias, 'desempenho': desempenho, 'revisores': revisores, 'mapa-zoom': mapa_zoom,
          'envio-real': envio_real}


def main():
    pedidas = sys.argv[1:] or [k for k in PARTES if k != 'envio-real']
    CAPTURAS.mkdir(exist_ok=True)
    arq = CAPTURAS / 'conferencia.json'
    saida = json.loads(arq.read_text(encoding='utf-8')) if arq.exists() else {}
    con = Console()
    res = {}
    with sync_playwright() as p:
        b = p.chromium.launch()
        try:
            for k in pedidas:
                t0 = time.time()
                print(f'{k}: rodando', flush=True)
                PARTES[k](b, con, res)
                print(f'{k}: {len(res[k].falhas)} falhas em {time.time() - t0:.0f} s', flush=True)
        finally:
            b.close()
    for k, pv in res.items():
        saida[k] = {'falhas': pv.falhas, 'dados': pv.dados}
    saida['console'] = con.itens
    arq.write_text(json.dumps(saida, ensure_ascii=False, indent=1), encoding='utf-8')
    for k, pv in res.items():
        print(f'== {k}: {len(pv.falhas)} falhas')
        for f in pv.falhas[:12]:
            print('   ', f[:600])
    print(f'console: {len(con.itens)} erros')
    for c in con.itens[:15]:
        print('   ', c)
    return 1 if any(pv.falhas for pv in res.values()) or con.itens else 0


if __name__ == '__main__':
    sys.exit(main())
