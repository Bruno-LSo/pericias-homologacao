# ferramentas/conferir.py
# Provas no navegador real (Chromium do Playwright), com 1 navegador só. Rodar pelo ferramentas/na_vez.ps1.
# Uso: py -3.12 ferramentas/conferir.py [parte0] [filtros] [comentarios] [defeitos] [navegacao] [capturas] [desempenho]
# Sem argumento roda tudo. Resultado em capturas/conferencia.json e na tela. Capturas em capturas/finais.
# "envio-real" manda 1 comentário de verdade (revisor teste-onda-b); só roda quando pedido pelo nome.
import json
import sys
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parent))
from olhar import ORIGEM, servir  # noqa: E402

RAIZ = Path(__file__).resolve().parent.parent
CAPTURAS = RAIZ / 'capturas'
FINAIS = CAPTURAS / 'finais'
CHAVE = 'pericias-homologacao-v1'
CHAVE_COM = 'pericias-homologacao-comentarios-v1'
URL_COM = 'https://jhfqcuabjbcxxftuqnpi.supabase.co/rest/v1/rpc/homologacao_registrar_comentario'
TAMANHOS = [(280, 480), (360, 640), (390, 844), (844, 390), (768, 1024), (1366, 768), (1920, 1080), (2560, 1440), (3840, 2160)]
LARGURAS_CAPTURA = [(390, 844), (768, 1024), (1366, 768), (1920, 1080)]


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


def abrir(pg, hash_='tela-1', estado=None, consulta='?sem-guia', comentarios=None):
    estado = {'guiaVisto': True, **(estado or {})}
    pg.goto('about:blank')
    pg.goto(f'{ORIGEM}/index.html?sem-guia', wait_until='domcontentloaded')
    pg.evaluate(f"localStorage.clear(); localStorage.setItem('{CHAVE}', JSON.stringify({json.dumps(estado)}))")
    if comentarios is not None:
        pg.evaluate(f"localStorage.setItem('{CHAVE_COM}', JSON.stringify({json.dumps(comentarios)}))")
    pg.goto('about:blank')
    pg.goto(f'{ORIGEM}/index.html{consulta}#{hash_}', wait_until='domcontentloaded')
    pg.wait_for_selector('html[data-pronto="1"]')
    pg.evaluate('document.fonts.ready.then(() => true)')
    pg.wait_for_timeout(150)


def ir(pg, hash_):
    pg.evaluate(f"location.hash = '{hash_}'")
    pg.wait_for_function(f"location.hash === '#{hash_}'")
    pg.wait_for_timeout(120)


def janela_aberta(pg, id_='janela'):
    return pg.evaluate(f"document.getElementById('{id_}').open")


def foto(pg, nome):
    FINAIS.mkdir(parents=True, exist_ok=True)
    pg.screenshot(path=str(FINAIS / f'{nome}.png'))


# Medidas da página: rolagem, blocos dentro da janela, cruzamento, texto pequeno e área vazia.
MEDIR = r"""() => {
  const W = innerWidth, H = innerHeight;
  const caixa = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); const vis = el.checkVisibility() && b.width > 0 && b.height > 0; return { x: b.left, y: b.top, r: b.right, b: b.bottom, w: b.width, h: b.height, vis }; };
  const blocos = { topo: caixa(document.getElementById('topo')), palco: caixa(document.getElementById('palco-bloco')), painel: caixa(document.getElementById('painel-bloco')), fluxo: caixa(document.getElementById('fluxo-bloco')) };
  const fora = Object.entries(blocos).filter(([, b]) => b.vis && (b.x < -0.5 || b.y < -0.5 || b.r > W + 0.5 || b.b > H + 0.5)).map(([k]) => k);
  const ks = Object.keys(blocos); const cruzam = [];
  for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) {
    const a = blocos[ks[i]], b = blocos[ks[j]];
    if (a.vis && b.vis && a.x < b.r - 0.5 && b.x < a.r - 0.5 && a.y < b.b - 0.5 && b.y < a.b - 0.5) cruzam.push(ks[i] + '+' + ks[j]);
  }
  // texto visível menor que 11 px na tela (fonte x escala da moldura ou do desenho)
  const pequenos = [];
  const andar = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = andar.nextNode())) {
    if (!n.textContent.trim()) continue;
    const el = n.parentElement;
    if (!el || el.closest('dialog:not([open]), template, .so-leitor, script, style')) continue;
    if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) continue;
    const fs = parseFloat(getComputedStyle(el).fontSize);
    let s = 1;
    if (el instanceof SVGElement) { const m = el.getScreenCTM(); s = m ? Math.hypot(m.a, m.b) : 1; }
    else { const mol = el.closest('.moldura'); if (mol) { const t = mol.style.transform.match(/scale\(([\d.]+)\)/); s = t ? Number(t[1]) : 1; } }
    if (fs * s < 10.95) pequenos.push(`${n.textContent.trim().slice(0, 30)} (${(fs * s).toFixed(1)} px)`);
  }
  // área vazia do palco e do fluxo
  const corta = (a, b) => Math.max(0, Math.min(a.r, b.r) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.y, b.y));
  const P = blocos.palco;
  let usadoP = corta(caixa(document.getElementById('palco-barra')), P);
  const cartao = document.querySelector('#palco[data-modo="cartao"]');
  if (cartao) usadoP += corta(caixa(cartao), P);
  else document.querySelectorAll('#palco .moldura-caixa:not([hidden])').forEach((m) => { usadoP += corta(caixa(m), P); });
  const F = blocos.fluxo;
  let usadoF = corta(caixa(document.querySelector('#fluxo-bloco .fluxo-barra')), F);
  const faixa = document.getElementById('fluxo-faixa');
  if (!faixa.hidden) document.querySelectorAll('#fluxo-faixa .faixa-passo').forEach((x) => { usadoF += corta(caixa(x), F); });
  else {
    usadoF += corta(caixa(document.getElementById('fluxo-faixas')), F);
    const svg = document.getElementById('fluxo-svg'); const m = svg.getScreenCTM(); const d = caixa(document.getElementById('fluxo-desenho'));
    const cw = Number(svg.dataset.largura), ch = Number(svg.dataset.altura);
    const c = { x: m.e, y: m.f, r: m.e + cw * m.a, b: m.f + ch * m.d };
    usadoF += corta(c, d);
  }
  return { W, H, sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight, modo: document.body.dataset.modo, fluxoModo: document.getElementById('fluxo-bloco').dataset.modo,
    fora, cruzam, pequenos: pequenos.slice(0, 8), nPequenos: pequenos.length,
    vazioPalco: +(1 - usadoP / (P.w * P.h)).toFixed(3), vazioFluxo: +(1 - usadoF / (F.w * F.h)).toFixed(3) };
}"""


# ---------------------------------------------------------------------- parte 0: a página numa tela só
def parte0(b, con, res):
    pv = Prova('parte0')
    linhas = []
    for (w, h) in TAMANHOS:
        ctx = servir(b.new_context(viewport={'width': w, 'height': h}))
        pg = ctx.new_page()
        con.ligar(pg)
        for tema in ['claro', 'escuro']:
            for alvo in ['tela-3', 'tela-6', 'tela-9']:
                con.onde = f'parte0 {w}x{h} {tema} {alvo}'
                abrir(pg, alvo, {'tema': tema, 'perfil': 'perito', 'plataforma': 'lado'})
                m = pg.evaluate(MEDIR)
                ok = (m['sw'] == w and m['sh'] == h and not m['fora'] and not m['cruzam'] and m['nPequenos'] == 0 and m['vazioPalco'] < .15 and m['vazioFluxo'] < .15)
                pv.conferir(ok, f'{w}x{h} {tema} {alvo}: {m}')
                linhas.append({'tamanho': f'{w}x{h}', 'tema': tema, 'alvo': alvo, **{k: m[k] for k in ('sw', 'sh', 'modo', 'fluxoModo', 'fora', 'cruzam', 'nPequenos', 'vazioPalco', 'vazioFluxo')}, 'ok': ok})
                if alvo == 'tela-3':
                    foto(pg, f'parte0-{tema}-{w}x{h}')
        # janela: 3 formas de fechar, arrasto que não fecha, foco preso e devolvido (no tema claro, tela 3)
        con.onde = f'parte0 janela {w}x{h}'
        abrir(pg, 'tela-3', {'tema': 'claro', 'perfil': 'perito', 'plataforma': 'lado'})
        jan = janela_provas(pg)
        pv.conferir(all(jan.values()), f'{w}x{h} janela: {jan}')
        linhas[-1]['janela'] = jan
        ctx.close()
    pv.dados['medidas'] = linhas
    pv.dados['combinacoes'] = len(linhas)
    pv.dados['aprovadas'] = sum(1 for x in linhas if x['ok'])
    res[pv.nome] = pv


def abrir_guia(pg):
    pg.evaluate("ACOES.guia()")
    pg.wait_for_function("document.getElementById('janela').open")


def janela_provas(pg):
    jan = {}
    origem = pg.locator('#palco-bloco .btn-expandir')
    origem.focus()
    pg.keyboard.press('Enter')
    pg.wait_for_function("document.getElementById('janela').open")
    pg.click('#janela-fechar')
    jan['botao_fechar'] = not janela_aberta(pg)
    try:
        pg.wait_for_function("document.activeElement && document.activeElement.matches('.btn-expandir')", timeout=1000)
        jan['foco_volta'] = True
    except Exception:
        jan['foco_volta'] = False
    abrir_guia(pg)
    pg.keyboard.press('Escape')
    jan['tecla_esc'] = not janela_aberta(pg)
    abrir_guia(pg)
    cx = pg.locator('#janela .janela-caixa').bounding_box()
    vp = pg.viewport_size
    fora = (max(2, cx['x'] / 2), max(2, cx['y'] / 2)) if cx['y'] > 6 else (2, vp['height'] - 2)
    pg.mouse.move(*fora)
    pg.mouse.down()
    pg.mouse.up()
    jan['clique_fora'] = not janela_aberta(pg)
    abrir_guia(pg)
    cx = pg.locator('#janela .janela-corpo p').first.bounding_box()
    pg.mouse.move(cx['x'] + 4, cx['y'] + cx['height'] / 2)
    pg.mouse.down()
    pg.mouse.move(cx['x'] + 40, cx['y'] + cx['height'] / 2, steps=3)
    pg.mouse.move(*fora, steps=5)
    pg.mouse.up()
    jan['selecionar_texto_e_soltar_fora_nao_fecha'] = janela_aberta(pg)
    for _ in range(25):
        pg.keyboard.press('Tab')
    jan['foco_preso'] = pg.evaluate("!!document.activeElement.closest('#janela')")
    pg.keyboard.press('Escape')
    return jan


# ---------------------------------------------------------------------- filtros: etiquetas, contagem e barra fixa
def filtros(b, con, res):
    pv = Prova('filtros')
    for (w, h, plat) in [(1366, 768, 'web'), (390, 844, 'ios')]:
        ctx = servir(b.new_context(viewport={'width': w, 'height': h}))
        pg = ctx.new_page()
        con.ligar(pg)
        con.onde = f'filtros {w}'
        abrir(pg, 'tela-4', {'tema': 'claro', 'perfil': 'perito', 'plataforma': plat})
        app = f'.tela-app[data-plat="{plat}"]'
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
        antes = pg.evaluate(f"['.tela-cabeca', '.filtros-barra', '.tela-pe'].map(s => {{ const e = document.querySelector('{app} ' + s); return e ? Math.round(e.getBoundingClientRect().top) : null; }})")
        pg.evaluate(f"document.querySelector('{app} .tela-miolo').scrollTop = 9999")
        pg.wait_for_timeout(80)
        depois = pg.evaluate(f"['.tela-cabeca', '.filtros-barra', '.tela-pe'].map(s => {{ const e = document.querySelector('{app} ' + s); return e ? Math.round(e.getBoundingClientRect().top) : null; }})")
        rolou = pg.evaluate(f"document.querySelector('{app} .tela-miolo').scrollTop")
        d['cabeca_e_filtros_fixos_ao_rolar'] = antes == depois
        d['miolo_rolou_px'] = rolou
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


# ---------------------------------------------------------------------- comentários simulados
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
        hdr = route.request.headers
        if 'apikey' not in hdr:
            route.fulfill(status=401, body='{}')
            return
        if modo['v'] == 'offline':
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

    def enviar(tipo, texto, plat_esperada=None):
        pg.click(f'#painel-bloco [data-acao="comentar"][data-arg="{tipo}"]')
        pg.wait_for_function("document.getElementById('janela').open")
        sobre = pg.locator('#com-sobre').input_value()
        if pg.locator('#com-nome').count():
            pg.fill('#com-nome', 'Revisor de teste')
        pg.fill('#com-texto', texto)
        pg.click('#janela [type="submit"]')
        return sobre

    con.onde = 'comentarios simulado'
    abrir(pg, 'tela-3', {'tema': 'claro', 'perfil': 'perito', 'plataforma': 'lado'}, consulta='?sem-guia&r=teste-simulado')
    d = {}
    d['revisor_do_endereco'] = pg.evaluate('C.revisor')
    # 200: número de volta
    reset('200')
    d['sobre_padrao_com_3'] = enviar('comentario', 'Teste simulado 1.')
    pg.wait_for_selector('#janela .alerta-ok')
    d['recebido_200'] = pg.locator('#janela .alerta-ok').inner_text()
    d['corpo_enviado'] = modo['corpos'][0]
    pg.click('#janela-fechar')
    # 54000: reenviar depois de 2 s
    reset('54000')
    pg.select_option('#sel-plataforma', 'ios')
    d['sobre_com_1_plataforma'] = enviar('ajuste', 'Teste simulado 2.')
    pg.wait_for_selector('#janela .alerta-ok', timeout=10000)
    d['espera_54000_s'] = round(modo['horas'][1] - modo['horas'][0], 2) if len(modo['horas']) > 1 else None
    pg.click('#janela-fechar')
    # outro 400: "Não foi possível enviar", texto mantido
    reset('400')
    enviar('comentario', 'Texto que deve ficar.')
    pg.wait_for_selector('#janela .alerta-erro')
    d['erro_400'] = pg.locator('#janela .alerta-erro').inner_text()
    d['texto_mantido'] = pg.locator('#com-texto').input_value()
    pg.click('#janela-fechar')
    # sem conexão: fila no aparelho e reenvio
    reset('offline')
    enviar('aprovo', '')
    pg.wait_for_selector('#janela .alerta-aviso')
    d['sem_conexao'] = pg.locator('#janela .alerta-aviso').inner_text()
    pg.click('#janela-fechar')
    d['na_fila'] = pg.evaluate("C.lista.filter(c => c.situacao === 'fila').length")
    reset('200')
    pg.evaluate('reenviarFila()')
    pg.wait_for_function("C.lista.filter(c => c.situacao === 'fila').length === 0", timeout=10000)
    d['fila_reenviada'] = pg.evaluate("C.lista.filter(c => c.situacao === 'recebido').length")
    # 1 envio por segundo
    reset('200')
    pg.evaluate("Promise.all([enviarComentario({alvo_tipo:'tela',alvo_id:'3',alvo_nome:'Tela 3, Hoje',plataforma:'todas',tipo:'comentario',texto:'a',versao:'0.2'}), enviarComentario({alvo_tipo:'tela',alvo_id:'3',alvo_nome:'Tela 3, Hoje',plataforma:'todas',tipo:'comentario',texto:'b',versao:'0.2'})])")
    d['intervalo_entre_envios_s'] = round(modo['horas'][1] - modo['horas'][0], 2)
    # limite de 2.000 caracteres
    pg.click('#painel-bloco [data-acao="comentar"][data-arg="comentario"]')
    pg.fill('#com-texto', 'x' * 2100)
    d['limite_caracteres'] = len(pg.locator('#com-texto').input_value())
    pg.click('#janela-fechar')
    # Meus comentários
    pg.click('[data-acao="meus-comentarios"]') if pg.locator('#topo [data-acao="meus-comentarios"]').is_visible() else pg.evaluate("ACOES['meus-comentarios']()")
    d['meus_comentarios'] = pg.locator('#janela .janela-corpo > p').first.inner_text()
    d['botao_copiar'] = pg.locator('#janela [data-acao="copiar-comentarios"]').count()
    foto(pg, 'comentarios-meus')
    pg.click('#janela-fechar')
    ctx.close()
    # botão com palavra e ícone; abaixo de 400 px, só o ícone com nome acessível
    for w, h in [(412, 915), (390, 844)]:
        ctx = servir(b.new_context(viewport={'width': w, 'height': h}))
        pg = ctx.new_page()
        con.ligar(pg)
        con.onde = f'comentarios botão {w}'
        abrir(pg, 'tela-3', {'tema': 'claro', 'perfil': 'perito'})
        d[f'comentar_{w}'] = pg.evaluate("(() => { const b = document.querySelector('#painel-bloco .btn-comentar'); return { palavra_visivel: b.querySelector('.rotulo-botao').checkVisibility(), nome: b.getAttribute('aria-label') }; })()")
        ctx.close()
    pv.conferir(d['revisor_do_endereco'] == 'teste-simulado', 'revisor do endereço')
    pv.conferir(d['sobre_padrao_com_3'] == 'todas' and d['sobre_com_1_plataforma'] == 'ios', f"Sobre o quê: {d['sobre_padrao_com_3']}, {d['sobre_com_1_plataforma']}")
    pv.conferir('Comentário recebido' in d['recebido_200'] and '4201' in d['recebido_200'], d['recebido_200'])
    cp = d['corpo_enviado']
    pv.conferir(cp.get('p_projeto') == 'pericias' and cp.get('p_alvo_tipo') == 'tela' and cp.get('p_tipo') == 'comentario' and cp.get('p_plataforma') == 'todas' and cp.get('p_versao') == '0.2', f'corpo {cp}')
    pv.conferir(d['espera_54000_s'] is not None and d['espera_54000_s'] >= 1.9, f"54000 {d['espera_54000_s']}")
    pv.conferir('Não foi possível enviar' in d['erro_400'] and d['texto_mantido'] == 'Texto que deve ficar.', 'erro 400')
    pv.conferir('Guardado neste aparelho; será enviado quando houver conexão' in d['sem_conexao'] and d['na_fila'] == 1, 'fila')
    pv.conferir(d['intervalo_entre_envios_s'] >= 0.95, f"intervalo {d['intervalo_entre_envios_s']}")
    pv.conferir(d['limite_caracteres'] == 2000, 'limite')
    pv.conferir(d['comentar_412']['palavra_visivel'] and not d['comentar_390']['palavra_visivel'] and d['comentar_390']['nome'] == 'Comentar', f"botão {d['comentar_412']} {d['comentar_390']}")
    pv.dados = d
    res[pv.nome] = pv


def envio_real(b, con, res):
    pv = Prova('envio_real')
    ctx = servir(b.new_context(viewport={'width': 1366, 'height': 768}))
    pg = ctx.new_page()
    con.ligar(pg)
    con.onde = 'envio real'
    abrir(pg, 'tela-9', {'tema': 'claro', 'perfil': 'perito', 'plataforma': 'web'}, consulta='?sem-guia&r=teste-onda-b')
    pg.click('#painel-bloco [data-acao="comentar"][data-arg="comentario"]')
    pg.fill('#com-texto', 'Teste da onda B: envio real de um comentário pela página. Pode apagar.')
    pg.click('#janela [type="submit"]')
    pg.wait_for_selector('#janela .alerta-ok, #janela .alerta-erro, #janela .alerta-aviso', timeout=20000)
    texto = pg.locator('#janela .janela-corpo').inner_text()
    pv.dados = {'resposta': texto, 'item': pg.evaluate('C.lista[C.lista.length - 1]')}
    pv.conferir('Comentário recebido' in texto, texto)
    ctx.close()
    res[pv.nome] = pv


# ---------------------------------------------------------------------- 5 defeitos da parte 1
def defeitos(b, con, res):
    pv = Prova('defeitos')
    d = {}
    # 1. barra de ações da tela 6 fixa acima do menu de baixo, no topo e no fim do texto, nas 3 molduras
    ctx = servir(b.new_context(viewport={'width': 2560, 'height': 1440}))
    pg = ctx.new_page()
    con.ligar(pg)
    con.onde = 'defeito 1'
    abrir(pg, 'tela-6', {'tema': 'claro', 'perfil': 'perito', 'plataforma': 'lado'})
    medir_pe = """(plat) => { const a = document.querySelector(`.tela-app[data-plat="${plat}"]`); const pe = a.querySelector('.tela-pe').getBoundingClientRect(); const nav = a.querySelector('.app-barra'); const nb = nav.checkVisibility() ? nav.getBoundingClientRect() : null; const mol = a.closest('.moldura').getBoundingClientRect(); return { pe_topo: Math.round(pe.top), pe_fim: Math.round(pe.bottom), nav_topo: nb ? Math.round(nb.top) : null, moldura_fim: Math.round(mol.bottom), botoes: a.querySelectorAll('.tela-pe button').length }; }"""
    um = {}
    for plat in ['web', 'ios', 'android']:
        topo = pg.evaluate(medir_pe, plat)
        pg.evaluate(f"document.querySelector('.tela-app[data-plat=\"{plat}\"] .tela-miolo').scrollTop = 99999")
        pg.wait_for_timeout(60)
        fim = pg.evaluate(medir_pe, plat)
        ok = topo == fim and topo['botoes'] >= 2 and (topo['nav_topo'] is None or topo['pe_fim'] <= topo['nav_topo'] + 1) and topo['pe_fim'] <= topo['moldura_fim']
        um[plat] = {'topo': topo, 'fim': fim, 'ok': ok}
        pv.conferir(ok, f'defeito 1 {plat}: {um[plat]}')
    foto(pg, 'defeito1-tela6-fim-3-molduras')
    pg.evaluate("document.querySelectorAll('.tela-miolo').forEach(e => e.scrollTop = 0)")
    foto(pg, 'defeito1-tela6-topo-3-molduras')
    d['1_barra_da_tela6'] = um
    ctx.close()
    # 2. rótulos das faixas do fluxo inteiros, no começo e no fim do arraste
    ctx = servir(b.new_context(viewport={'width': 1366, 'height': 768}))
    pg = ctx.new_page()
    con.ligar(pg)
    con.onde = 'defeito 2'
    abrir(pg, 'passo-entrar', {'tema': 'claro', 'perfil': 'perito'})
    cortados = "() => [...document.querySelectorAll('#fluxo-faixas .faixa-rotulo')].filter(r => r.checkVisibility()).map(r => { const s = [...r.querySelectorAll('span')].find(x => x.checkVisibility()); const a = s.getBoundingClientRect(), b = r.getBoundingClientRect(), c = document.getElementById('fluxo-faixas').getBoundingClientRect(); const visivel = Math.min(b.bottom, c.bottom) - Math.max(b.top, c.top); return { t: s.textContent, cortado: visivel > 20 && (a.left < c.left - 0.5 || a.right > c.right + 0.5 || s.scrollWidth > s.clientWidth + 1) }; })"
    ini = pg.evaluate(cortados)
    foto(pg, 'defeito2-fluxo-inicio')
    cx = pg.locator('#fluxo-desenho').bounding_box()
    for _ in range(4):
        pg.mouse.move(cx['x'] + cx['width'] - 20, cx['y'] + cx['height'] / 2)
        pg.mouse.down()
        pg.mouse.move(cx['x'] + 20, cx['y'] + 10, steps=6)
        pg.mouse.up()
    fim = pg.evaluate(cortados)
    vb = pg.evaluate("F.vb")
    cont = pg.evaluate("F.cont")
    foto(pg, 'defeito2-fluxo-fim')
    d['2_rotulos'] = {'inicio': ini, 'fim': fim, 'vb_fim': vb, 'desenho': cont}
    pv.conferir(not any(x['cortado'] for x in ini + fim), f'defeito 2: {ini} {fim}')
    pv.conferir(vb['x'] + vb['w'] <= cont['w'] + 20, f'defeito 2: arraste passou do fim {vb}')
    # 3. nome do fornecedor do modelo de linguagem
    html = pg.content()
    d['3_claude_na_pagina'] = 'claude' in html.lower()
    d['3_texto_do_servico'] = 'Modelo de linguagem, fornecedor a aprovar' in pg.evaluate("JSON.stringify(M.ecossistema)")
    pv.conferir(not d['3_claude_na_pagina'] and d['3_texto_do_servico'], 'defeito 3')
    ctx.close()
    # 4. lado a lado em 390: a moldura Web legível, com rolagem lateral dentro da caixa
    ctx = servir(b.new_context(viewport={'width': 390, 'height': 844}))
    pg = ctx.new_page()
    con.ligar(pg)
    con.onde = 'defeito 4'
    abrir(pg, 'tela-3', {'tema': 'claro', 'perfil': 'perito', 'plataforma': 'lado'})
    pg.click('#palco-barra [data-acao="carrossel"][data-arg="0"]')
    pg.wait_for_timeout(100)
    m4 = pg.evaluate("(() => { const c = document.querySelector('#palco .molduras'); const mol = document.querySelector('#palco .moldura-web'); const s = Number(mol.style.transform.match(/scale\\(([\\d.]+)\\)/)[1]); return { escala: s, rolagem_na_caixa: c.classList.contains('rolagem') && c.scrollWidth > c.clientWidth, pagina_sem_rolagem: document.documentElement.scrollWidth === innerWidth, seletor: [...document.querySelectorAll('#palco-barra [data-acao=carrossel]')].map(b => b.textContent) }; })()")
    m4['texto_pequeno'] = pg.evaluate(MEDIR)['nPequenos']
    foto(pg, 'defeito4-lado-a-lado-390-web')
    pg.click('#palco-barra [data-acao="carrossel"][data-arg="1"]')
    foto(pg, 'defeito4-lado-a-lado-390-ios')
    d['4_lado_a_lado_390'] = m4
    pv.conferir(m4['escala'] >= 11 / 12 - 0.001 and m4['rolagem_na_caixa'] and m4['pagina_sem_rolagem'] and m4['texto_pequeno'] == 0, f'defeito 4: {m4}')
    ctx.close()
    # 5. código do autenticador: escolha, aceite separado, tela 11 com "Retirar autorização", ramo no fluxo
    ctx = servir(b.new_context(viewport={'width': 1366, 'height': 768}))
    pg = ctx.new_page()
    con.ligar(pg)
    con.onde = 'defeito 5'
    abrir(pg, 'tela-11', {'tema': 'claro', 'perfil': 'perito', 'plataforma': 'web'})
    app = '.tela-app[data-plat="web"]'
    d5 = {'retirar_na_tela_11': pg.locator(f'{app} [data-acao="retirar-chave"]').count(),
          'linhas_codigo': pg.locator(f'{app} .conexao-codigo').all_inner_texts()}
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
    foto(pg, 'defeito5-escolha-do-codigo')
    pg.evaluate("ACOES['conectar-trocar']()")
    pg.wait_for_timeout(80)
    pg.locator(f'{raiz} [data-acao="escolher-tribunal"][data-arg="TRT12"]').click()
    pg.wait_for_timeout(80)
    d5['email_sem_escolha'] = pg.locator(f'{raiz} select[data-mudar="conectar-forma"]').count() == 0
    d5['ramo_no_fluxo'] = pg.evaluate("M.fluxo.passos.some(p => p.nome === 'Código gerado pela plataforma')")
    d['5_autenticador'] = d5
    pv.conferir(d5['retirar_na_tela_11'] >= 1 and 'A plataforma gera o código (recomendado)' in d5['opcoes'] and 'Eu digito o código quando o tribunal pedir' in d5['opcoes'] and d5['aceite_separado'] and d5['email_sem_escolha'] and d5['ramo_no_fluxo'], f'defeito 5: {d5}')
    ctx.close()
    pv.dados = d
    res[pv.nome] = pv


# ---------------------------------------------------------------------- navegação: 18 telas por perfil, todos os passos, números
def navegacao(b, con, res):
    pv = Prova('navegacao')
    ctx = servir(b.new_context(viewport={'width': 1366, 'height': 768}))
    pg = ctx.new_page()
    con.ligar(pg)
    abrir(pg, 'tela-1', {'tema': 'claro', 'perfil': 'perito', 'plataforma': 'web'})
    modelo = pg.evaluate('({telas: M.telas.map(t => ({n: t.numero, perfis: t.perfis})), passos: M.fluxo.passos.map(p => ({id: p.id, tela: p.tela, nome: p.nome})), perfis: P.perfis.map(p => p.id)})')
    cont = {'funcionando': 0, 'sem_permissao': 0, 'total': 0, 'numeros_abertos': 0, 'abas_abertas': 0, 'ajudas_abertas': 0}
    for perfil in modelo['perfis']:
        pg.evaluate(f"ACOES['topo-perfil']('{perfil}')")
        for t in modelo['telas']:
            con.onde = f'navegacao {perfil} tela {t["n"]}'
            ir(pg, f"tela-{t['n']}")
            app = pg.locator('#palco .tela-app').first
            sem = app.locator('.estado-sem').count() > 0
            pode = perfil in t['perfis']
            cont['total'] += 1
            if not pode:
                cont['sem_permissao'] += pv.conferir(sem, f'tela {t["n"]} {perfil}: devia mostrar sem permissão')
                continue
            ok = not sem and app.locator('.tela-miolo').count() == 1
            cont['funcionando'] += pv.conferir(ok, f'tela {t["n"]} {perfil}: não abriu')
            # cada número abre a lista
            for i in range(app.locator('.numero-cartao').count()):
                app.locator('.numero-cartao').nth(i).click()
                aberto = janela_aberta(pg) and pg.locator('#janela-corpo').inner_text().strip() != ''
                cont['numeros_abertos'] += pv.conferir(aberto, f'tela {t["n"]} {perfil}: número {i} não abriu lista')
                pg.keyboard.press('Escape')
            # cada aba abre
            for i in range(app.locator('.abas .aba').count()):
                app.locator('.abas .aba').nth(i).click()
                pg.wait_for_timeout(30)
                cont['abas_abertas'] += 1
            # a primeira ajuda "?" abre
            if app.locator('.btn-ajuda').count():
                app.locator('.btn-ajuda').first.click()
                cont['ajudas_abertas'] += pv.conferir(janela_aberta(pg), f'tela {t["n"]} {perfil}: ajuda não abriu')
                pg.keyboard.press('Escape')
        # os 4 estados em cada tela permitida, com o seletor do painel
    con.onde = 'navegacao estados'
    pg.evaluate("ACOES['topo-perfil']('perito')")
    estados = 0
    for n in [3, 7, 9, 13]:
        ir(pg, f'tela-{n}')
        for e, sel in [('carregando', '.esqueleto'), ('vazio', '.estado'), ('erro', '.estado-erro-ico'), ('sem_permissao', '.estado-sem')]:
            pg.select_option('#painel-bloco select[data-mudar="estado-tela"]', e)
            estados += pv.conferir(pg.locator(f'#palco {sel}').count() > 0, f'tela {n}: estado {e}')
        pg.select_option('#painel-bloco select[data-mudar="estado-tela"]', 'normal')
    cont['estados_conferidos'] = estados
    passos_ok = 0
    for p in modelo['passos']:
        con.onde = f'navegacao passo {p["id"]}'
        ir(pg, f"passo-{p['id']}")
        marcado = pg.evaluate(f"document.querySelectorAll('#fluxo-svg .passo.atual').length === 1 && !!document.querySelector('#fluxo-svg .passo.atual[data-id=\"{p['id']}\"]')")
        nome = pg.inner_text('#fluxo-atual-nome')
        palco = pg.locator('#palco .tela-app').count() > 0 if p['tela'] else pg.locator('#palco .cartao-passo').count() == 1
        passos_ok += pv.conferir(marcado and nome == p['nome'] and palco, f"passo {p['id']}: {marcado} {nome!r} {palco}")
    cont['passos'] = f"{passos_ok} de {len(modelo['passos'])}"
    # clique no passo do fluxo leva ao passo
    ir(pg, 'tela-3')
    pg.evaluate("escolherPasso('cofre')")
    pg.wait_for_timeout(100)
    cont['clique_no_passo'] = pg.evaluate('S.rota')
    pv.dados = cont
    ctx.close()
    res[pv.nome] = pv


# ---------------------------------------------------------------------- capturas para olhar
TELAS_NOVAS = [6, 7, 8, 9, 10, 12, 13, 14, 15, 16, 17, 18]


def capturas(b, con, res):
    pv = Prova('capturas')
    feitas = 0
    for (w, h) in LARGURAS_CAPTURA:
        ctx = servir(b.new_context(viewport={'width': w, 'height': h}))
        pg = ctx.new_page()
        con.ligar(pg)
        for tema in ['claro', 'escuro']:
            for n in TELAS_NOVAS:
                perfil = 'admin' if n >= 14 else 'perito'
                con.onde = f'capturas {w} {tema} tela {n}'
                abrir(pg, f'tela-{n}', {'tema': tema, 'perfil': perfil, 'plataforma': 'lado'})
                foto(pg, f'{tema}-{w}-tela{n:02d}-topo')
                pg.evaluate("document.querySelectorAll('#palco .tela-miolo').forEach(e => e.scrollTop = e.scrollHeight)")
                pg.wait_for_timeout(80)
                foto(pg, f'{tema}-{w}-tela{n:02d}-fim')
                feitas += 2
            con.onde = f'capturas {w} {tema} tecnica'
            abrir(pg, 'tela-3', {'tema': tema, 'perfil': 'perito'})
            pg.evaluate("ACOES.tecnica('tabelas')")
            foto(pg, f'{tema}-{w}-tecnica-tabelas')
            for aba in ['ecossistema', 'perfis', 'falta']:
                pg.evaluate(f"ACOES['tecnica-aba']('{aba}')")
                foto(pg, f'{tema}-{w}-tecnica-{aba}')
            pg.keyboard.press('Escape')
            pg.evaluate("ACOES.guia()")
            foto(pg, f'{tema}-{w}-guia-1')
            pg.evaluate("ACOES['guia-passo'](3)")
            foto(pg, f'{tema}-{w}-guia-4')
            feitas += 6
        ctx.close()
    for (w, h) in [(280, 480), (2560, 1440)]:
        ctx = servir(b.new_context(viewport={'width': w, 'height': h}))
        pg = ctx.new_page()
        con.ligar(pg)
        for tema in ['claro', 'escuro']:
            con.onde = f'capturas {w} {tema} dinheiro'
            abrir(pg, 'tela-9', {'tema': tema, 'perfil': 'perito', 'plataforma': 'lado'})
            foto(pg, f'{tema}-{w}-tela09-topo')
            pg.evaluate("document.querySelectorAll('#palco .tela-miolo').forEach(e => e.scrollTop = e.scrollHeight)")
            foto(pg, f'{tema}-{w}-tela09-fim')
            feitas += 2
        ctx.close()
    pv.dados = {'capturas': feitas}
    res[pv.nome] = pv


# ---------------------------------------------------------------------- desempenho
def desempenho(b, con, res):
    pv = Prova('desempenho')
    html = (RAIZ / 'index.html').read_bytes()
    import re
    sem_fontes = re.sub(rb'url\("data:font/[^"]+"\)', b'', html)
    tempos = []
    ctx = servir(b.new_context(viewport={'width': 1366, 'height': 768}))
    pg = ctx.new_page()
    con.ligar(pg)
    for _ in range(5):
        con.onde = 'desempenho'
        abrir(pg, 'tela-3', {'tema': 'claro', 'perfil': 'perito'})
        tempos.append(pg.evaluate('window.__usavel'))
    ctx.close()
    pv.dados = {'bytes': len(html), 'bytes_sem_fontes': len(sem_fontes), 'usavel_ms': tempos, 'usavel_mediana_ms': sorted(tempos)[len(tempos) // 2]}
    pv.conferir(len(sem_fontes) <= 2 * 1024 * 1024, 'peso acima de 2 MB')
    res[pv.nome] = pv


PARTES = {'parte0': parte0, 'filtros': filtros, 'comentarios': comentarios, 'defeitos': defeitos, 'navegacao': navegacao, 'capturas': capturas, 'desempenho': desempenho, 'envio-real': envio_real}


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
            print('   ', f)
    print(f'console: {len(con.itens)} erros')
    for c in con.itens[:15]:
        print('   ', c)
    return 1 if any(pv.falhas for pv in res.values()) or con.itens else 0


if __name__ == '__main__':
    sys.exit(main())
