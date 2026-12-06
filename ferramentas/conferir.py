# ferramentas/conferir.py
# Provas no navegador real (Chromium do Playwright), com 1 navegador só.
# Uso: py -3.12 ferramentas/conferir.py [navegacao] [capturas] [desempenho]
# Sem argumento roda as 3 partes. Resultado em capturas/conferencia.json e na tela.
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
CHAVE = 'pericias-homologacao-v1'
PARTE_1 = [1, 2, 3, 4, 5, 6, 11]


class Console:
    """Junta erro e aviso do console, erro de página e ação sem tratador."""

    def __init__(self):
        self.itens = []

    def ligar(self, pg, onde):
        def ao_console(m):
            if m.type in ('error', 'warning') or 'sem tratador' in m.text:
                self.itens.append(f'{onde()}: {m.type}: {m.text}')
        pg.on('console', ao_console)
        pg.on('pageerror', lambda e: self.itens.append(f'{onde()}: pageerror: {e}'))


def esperar_pronto(pg):
    pg.wait_for_selector('html[data-pronto="1"]')
    pg.evaluate('document.fonts.ready.then(() => true)')


def abrir(pg, base, hash_='tela-1', estado=None):
    estado = estado or {}
    # Grava o estado na origem e sai para about:blank: a página não regrava o estado antigo por cima.
    pg.goto('about:blank')
    pg.goto(f'{base}/index.html', wait_until='domcontentloaded')
    pg.evaluate(f"localStorage.setItem('{CHAVE}', JSON.stringify({json.dumps(estado)}))")
    pg.goto('about:blank')
    pg.goto(f'{base}/index.html#{hash_}', wait_until='domcontentloaded')
    esperar_pronto(pg)


def ir(pg, hash_):
    pg.evaluate(f"location.hash = '{hash_}'")
    pg.wait_for_function(f"location.hash === '#{hash_}'")
    pg.wait_for_timeout(60)


def janela_aberta(pg):
    return pg.evaluate("document.getElementById('janela').open")


# ---------------------------------------------------------------------- navegação
def navegacao(pg, base, con, r):
    falhas = []

    def conferir(cond, texto):
        if not cond:
            falhas.append(texto)

    abrir(pg, base, 'tela-1', {'tema': 'claro'})
    modelo = pg.evaluate('({telas: M.telas.map(t => ({n: t.numero, perfis: t.perfis, parte: t.parte})), passos: M.fluxo.passos.map(p => ({id: p.id, tela: p.tela, nome: p.nome})), ordem: ORDEM_PASSOS, perfis: P.perfis.map(p => p.id)})')

    # 1. Cada tela em cada perfil, pelo seletor do topo
    combos = {'tela_funcionando': 0, 'sem_permissao': 0, 'em_desenho': 0}
    for perfil in modelo['perfis']:
        pg.select_option('#sel-perfil', perfil)
        for t in modelo['telas']:
            ir(pg, f"tela-{t['n']}")
            app = pg.locator('#palco .moldura').first
            sem = app.locator('.estado-sem').count() > 0
            desenho = app.locator('.em-desenho').count() > 0
            pode = perfil in t['perfis']
            if not pode:
                conferir(sem, f'tela {t["n"]} no perfil {perfil}: devia mostrar "sem permissão"')
                combos['sem_permissao'] += sem
            elif t['parte'] == 2:
                conferir(desenho, f'tela {t["n"]} no perfil {perfil}: devia mostrar "Tela em desenho"')
                combos['em_desenho'] += desenho
            else:
                ok = not sem and not desenho and app.locator('.tela-app').count() == 1
                conferir(ok, f'tela {t["n"]} no perfil {perfil}: tela não abriu')
                combos['tela_funcionando'] += ok
    r['telas_por_perfil'] = {**combos, 'total': len(modelo['perfis']) * len(modelo['telas'])}

    # 2. Cada passo do fluxograma, pelo endereço
    pg.select_option('#sel-perfil', 'perito')
    passos_ok = 0
    for p in modelo['passos']:
        ir(pg, f"passo-{p['id']}")
        marcado = pg.evaluate(f"!!document.querySelector('#fluxo-svg .passo.atual[data-id=\"{p['id']}\"]') && document.querySelectorAll('#fluxo-svg .passo.atual').length === 1")
        nome = pg.inner_text('#fluxo-atual-nome')
        if p['tela']:
            palco = pg.locator('#palco .tela-app').count() > 0
        else:
            palco = pg.locator('#palco .cartao-passo').count() == 1
        ok = marcado and nome == p['nome'] and palco
        conferir(ok, f'passo {p["id"]}: marcado={marcado} nome={nome!r} palco={palco}')
        passos_ok += ok
    r['passos'] = {'conferidos': passos_ok, 'total': len(modelo['passos'])}

    # 3. Setas do teclado: percorrem todos os passos na ordem
    ir(pg, f"passo-{modelo['ordem'][0]}")
    pg.locator('body').click(position={'x': 5, 'y': 5})
    vistos = [pg.evaluate('S.passoAtual')]
    for _ in range(len(modelo['ordem']) - 1):
        pg.keyboard.press('ArrowRight')
        pg.wait_for_timeout(30)
        vistos.append(pg.evaluate('S.passoAtual'))
    pg.keyboard.press('ArrowLeft')
    pg.wait_for_timeout(30)
    volta = pg.evaluate('S.passoAtual')
    conferir(vistos == modelo['ordem'], 'setas: ordem diferente da esperada')
    conferir(volta == modelo['ordem'][-2], 'seta para a esquerda não voltou 1 passo')
    r['setas'] = {'passos_percorridos': len(set(vistos)), 'ordem_certa': vistos == modelo['ordem'], 'voltou': volta == modelo['ordem'][-2]}

    # 4. As 4 plataformas
    ir(pg, 'tela-3')
    plats = {}
    for pid, qtd in [('web', 1), ('ios', 1), ('android', 1), ('lado', 3)]:
        pg.click(f'[data-plataforma="{pid}"]')
        n = pg.locator('#palco .moldura').count()
        barra = pg.locator('#palco .moldura .navegador-topo, #palco .moldura .sistema-topo').count()
        plats[pid] = {'molduras': n, 'barras_de_sistema': barra}
        conferir(n == qtd, f'plataforma {pid}: {n} molduras, esperado {qtd}')
    r['plataformas'] = plats
    pg.click('[data-plataforma="web"]')

    # 5. As 3 visões
    visoes = {}
    for vid in ['tela', 'fluxo', 'ambos']:
        pg.click(f'[data-visao="{vid}"]')
        pg.wait_for_timeout(80)
        palco = pg.is_visible('#palco-area')
        fluxo = pg.is_visible('#fluxo-area')
        visoes[vid] = {'palco': palco, 'fluxo': fluxo}
        esperado = {'tela': (True, False), 'fluxo': (False, True), 'ambos': (True, True)}[vid]
        conferir((palco, fluxo) == esperado, f'visão {vid}: palco={palco} fluxo={fluxo}')
    r['visoes'] = visoes

    # 6. Os 2 temas, pelo botão
    temas = {}
    for _ in range(2):
        pg.click('#btn-tema')
        tema = pg.evaluate('document.documentElement.dataset.tema')
        fundo = pg.evaluate('getComputedStyle(document.body).backgroundColor')
        temas[tema] = fundo
    conferir(set(temas) == {'claro', 'escuro'}, f'temas: {temas}')
    conferir(temas.get('claro') == 'rgb(247, 245, 240)', f'fundo do tema claro: {temas.get("claro")}')
    conferir(temas.get('escuro') == 'rgb(16, 32, 43)', f'fundo do tema escuro: {temas.get("escuro")}')
    r['temas'] = temas
    guardado = pg.evaluate(f"JSON.parse(localStorage.getItem('{CHAVE}')).tema")
    conferir(guardado == pg.evaluate('S.tema'), 'tema não ficou guardado')

    # 7. Endereço direto de 3 telas e 3 passos, abrindo a página do zero
    diretos = {}
    for h in ['tela-4', 'tela-6', 'tela-11', 'passo-djen', 'passo-e5', 'passo-cofre']:
        abrir(pg, base, h, {'tema': 'claro', 'perfil': 'perito'})
        rota = pg.evaluate('S.rota')
        alvo = {'tipo': 'tela', 'id': int(h.split('-')[1])} if h.startswith('tela') else {'tipo': 'passo', 'id': h.split('-', 1)[1]}
        titulo = pg.title()
        diretos[h] = rota == alvo
        conferir(rota == alvo, f'endereço #{h}: rota {rota}')
        conferir(titulo.startswith(('Tela', 'Passo')), f'endereço #{h}: título {titulo!r}')
    r['enderecos_diretos'] = diretos

    # 8. As 3 formas de fechar a janela e o arrasto que não fecha
    abrir(pg, base, 'tela-3', {'tema': 'claro', 'perfil': 'perito'})
    jan = {}

    def abrir_lista():
        pg.click('#btn-lista')
        pg.wait_for_function("document.getElementById('janela').open")

    abrir_lista()
    pg.click('#janela-fechar')
    jan['botao_fechar'] = not janela_aberta(pg)
    abrir_lista()
    pg.keyboard.press('Escape')
    jan['tecla_esc'] = not janela_aberta(pg)
    abrir_lista()
    caixa = pg.locator('#janela .janela-caixa').bounding_box()
    pg.mouse.move(8, 8)
    pg.mouse.down()
    pg.mouse.up()
    jan['clique_fora'] = not janela_aberta(pg)
    abrir_lista()
    caixa = pg.locator('#janela .janela-caixa').bounding_box()
    pg.mouse.move(caixa['x'] + 30, caixa['y'] + 30)
    pg.mouse.down()
    pg.mouse.move(caixa['x'] - 20, caixa['y'] + 30, steps=4)
    pg.mouse.move(8, 8, steps=4)
    pg.mouse.up()
    jan['arrastar_de_dentro_para_fora_nao_fecha'] = janela_aberta(pg)
    pg.mouse.move(8, 8)
    pg.mouse.down()
    pg.mouse.move(caixa['x'] + 30, caixa['y'] + 30, steps=4)
    pg.mouse.up()
    jan['apertar_fora_e_soltar_dentro_nao_fecha'] = janela_aberta(pg)
    pg.click('#janela-fechar')
    for k, v in jan.items():
        conferir(v, f'janela: {k} falhou')
    r['janela'] = jan

    # 9. Ações de tela: login, janela de número, código do tribunal, homologação
    acoes = {}
    abrir(pg, base, 'tela-1', {'tema': 'claro', 'perfil': 'perito'})
    m = pg.locator('#palco .moldura').first
    m.locator('[data-campo="login.email"]').fill('ana@pericias.example')
    m.locator('[data-campo="login.senha"]').fill('errada')
    m.locator('form[data-enviar="login"] button[type="submit"]').click()
    acoes['login_senha_errada_mostra_erro'] = m.locator('.alerta-erro').count() == 1
    m.locator('[data-acao="preencher-demo"][data-arg="assistente"]').click()
    m.locator('form[data-enviar="login"] button[type="submit"]').click()
    pg.wait_for_function("location.hash === '#tela-3'")
    acoes['login_demo_assistente_abre_hoje'] = pg.evaluate("S.perfil") == 'assistente'

    abrir(pg, base, 'tela-3', {'tema': 'claro', 'perfil': 'perito'})
    m = pg.locator('#palco .moldura').first
    cartoes = m.locator('.numero-cartao')
    acoes['cartoes_de_numero'] = cartoes.count()
    cartoes.first.click()
    acoes['janela_de_numero_abre'] = janela_aberta(pg)
    pg.click('#janela-fechar')

    abrir(pg, base, 'tela-11', {'tema': 'claro', 'perfil': 'perito'})
    m = pg.locator('#palco .moldura').first
    m.locator('[data-acao="digitar-codigo"]').first.click()
    pg.fill('#jan-codigo', '111111')
    pg.click('#janela form[data-enviar="codigo-enviar"] button[type="submit"]')
    acoes['codigo_111111_recusado'] = pg.locator('#janela .alerta-erro').count() == 1
    pg.fill('#jan-codigo', '482913')
    pg.click('#janela form[data-enviar="codigo-enviar"] button[type="submit"]')
    acoes['codigo_482913_aceito'] = pg.locator('#janela .alerta-ok').count() == 1
    pg.click('#janela-fechar')

    pg.click('#homolog .decisao-ajuste >> nth=0')
    campo = pg.locator('#homolog textarea').first
    campo.fill('Teste de observação da conferência.')
    pg.wait_for_timeout(100)
    salvo = pg.evaluate(f"JSON.parse(localStorage.getItem('{CHAVE}')).homolog")
    acoes['homologacao_guardada'] = json.dumps(salvo, ensure_ascii=False)
    acoes['contador'] = pg.inner_text('#contador-vistas')
    pg.context.grant_permissions(['clipboard-read', 'clipboard-write'], origin=base)
    pg.click('#btn-copiar')
    pg.wait_for_timeout(150)
    copiado = pg.evaluate('navigator.clipboard.readText()')
    acoes['copiar_traz_a_observacao'] = 'Teste de observação da conferência.' in copiado
    r['acoes'] = acoes
    for k in ['login_senha_errada_mostra_erro', 'login_demo_assistente_abre_hoje', 'janela_de_numero_abre', 'codigo_111111_recusado', 'codigo_482913_aceito', 'copiar_traz_a_observacao']:
        conferir(acoes[k], f'ação: {k} falhou')
    conferir('Teste de observação' in acoes['homologacao_guardada'], 'observação não ficou guardada')
    r['falhas_navegacao'] = falhas


# ---------------------------------------------------------------------- capturas
LARGURAS = {280: 653, 390: 844, 768: 1024, 1366: 900, 1920: 1080, 2560: 1440}
PLAT_POR_LARGURA = {280: 'ios', 390: 'ios', 768: 'android', 1366: 'web', 1920: 'web', 2560: 'web'}


def capturas(navegador, base, con, r):
    pasta = CAPTURAS / 'finais'
    pasta.mkdir(parents=True, exist_ok=True)
    feitas = []
    lateral = {}
    for tema in ['claro', 'escuro']:
        for largura in [390, 768, 1366, 1920, 280, 2560]:
            ctx = servir(navegador.new_context(viewport={'width': largura, 'height': LARGURAS[largura]}))
            pg = ctx.new_page()
            atual = {'onde': ''}
            con.ligar(pg, lambda: atual['onde'])
            plat = PLAT_POR_LARGURA[largura]
            base_estado = {'tema': tema, 'perfil': 'perito', 'plataforma': plat, 'visao': 'ambos'}
            pedidos = []
            if largura in (280, 2560):
                pedidos = [('tela-3', 'hoje', base_estado, 'palco'), ('passo-hoje', 'fluxo', {**base_estado, 'visao': 'fluxo'}, 'topo')]
            else:
                pedidos = [(f'tela-{n}', f'tela{n:02d}', base_estado, 'palco') for n in PARTE_1]
                pedidos += [('tela-3', 'topo', base_estado, 'topo'),
                            ('tela-3', 'lado-a-lado', {**base_estado, 'plataforma': 'lado'}, 'palco'),
                            ('passo-hoje', 'so-o-fluxo', {**base_estado, 'visao': 'fluxo'}, 'topo'),
                            ('passo-cofre', 'cartao-explicacao', base_estado, 'palco'),
                            ('tela-3', 'janela-numero', base_estado, 'janela')]
            for hash_, nome, estado, modo in pedidos:
                atual['onde'] = f'{tema} {largura} {nome}'
                abrir(pg, base, hash_, estado)
                if modo == 'palco':
                    pg.evaluate("document.getElementById('palco-area').scrollIntoView({block: 'start'})")
                elif modo == 'janela':
                    pg.locator('#palco .moldura .numero-cartao').first.click()
                    pg.wait_for_function("document.getElementById('janela').open")
                pg.wait_for_timeout(500)
                arq = pasta / f'{tema}-{largura}-{nome}.png'
                pg.screenshot(path=str(arq))
                larg_doc = pg.evaluate('document.documentElement.scrollWidth')
                if larg_doc > largura:
                    lateral[arq.name] = larg_doc
                feitas.append(arq.name)
            ctx.close()
    r['capturas'] = {'quantidade': len(feitas), 'pasta': 'capturas/finais', 'rolagem_lateral': lateral}


# ---------------------------------------------------------------------- desempenho
def desempenho(navegador, base, r):
    html = (RAIZ / 'index.html').read_text(encoding='utf-8')
    total = len(html.encode('utf-8'))
    fontes = sum(len(x) for x in re.findall(r'data:font/woff2;base64,[A-Za-z0-9+/=]+', html))
    tempos = []
    for _ in range(5):
        ctx = servir(navegador.new_context(viewport={'width': 1366, 'height': 900}))
        pg = ctx.new_page()
        pg.goto(f'{base}/index.html#tela-3', wait_until='domcontentloaded')
        esperar_pronto(pg)
        t = pg.evaluate("({usavel: window.__usavel, dcl: performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd})")
        tempos.append(t)
        ctx.close()
    r['desempenho'] = {
        'bytes_index': total, 'bytes_fontes_base64': fontes, 'bytes_sem_fontes': total - fontes,
        'usavel_ms': [round(t['usavel']) for t in tempos], 'domcontentloaded_ms': [round(t['dcl']) for t in tempos],
    }


def main():
    partes = [a for a in sys.argv[1:] if a in ('navegacao', 'capturas', 'desempenho')] or ['navegacao', 'capturas', 'desempenho']
    CAPTURAS.mkdir(exist_ok=True)
    saida = CAPTURAS / 'conferencia.json'
    r = json.loads(saida.read_text(encoding='utf-8')) if saida.exists() else {}
    con = Console()
    base = ORIGEM
    inicio = time.time()
    with sync_playwright() as p:
        b = p.chromium.launch()
        try:
            if 'navegacao' in partes:
                ctx = servir(b.new_context(viewport={'width': 1366, 'height': 900}))
                pg = ctx.new_page()
                con.ligar(pg, lambda: 'navegação ' + pg.url.split('#')[-1])
                navegacao(pg, base, con, r)
                ctx.close()
                print('navegação feita', flush=True)
            if 'capturas' in partes:
                capturas(b, base, con, r)
                print('capturas feitas', flush=True)
            if 'desempenho' in partes:
                desempenho(b, base, r)
        finally:
            b.close()
    r['console'] = {'partes': partes, 'itens': con.itens}
    r['segundos'] = round(time.time() - inicio)
    saida.write_text(json.dumps(r, ensure_ascii=False, indent=2), encoding='utf-8')
    print(json.dumps(r, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
