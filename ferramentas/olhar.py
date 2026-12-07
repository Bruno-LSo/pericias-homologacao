# ferramentas/olhar.py
# Abre a página no Chromium do Playwright e tira a captura pedida na linha de comando. Uso rápido durante o trabalho.
# Uso: py -3.12 ferramentas/olhar.py saida.png largura altura hash [tema] [js-antes] [--inteira]
import sys
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright

RAIZ = Path(__file__).resolve().parent.parent
# Origem fictícia: o Playwright entrega os arquivos do disco, sem servidor e sem rede.
# Com servidor local, 2 a 5 de cada 16 carregamentos travavam antes de o pedido sair do Chromium.
ORIGEM = 'https://homologacao.teste'


def servir(contexto):
    def entregar(route):
        arq = RAIZ / urlparse(route.request.url).path.lstrip('/')
        if arq.is_file() and RAIZ in arq.resolve().parents:
            route.fulfill(path=str(arq))
        else:
            route.fulfill(status=404, body='')
    contexto.route(ORIGEM + '/**', entregar)
    return contexto


def main():
    saida, largura, altura, hash_ = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
    tema = sys.argv[5] if len(sys.argv) > 5 else 'claro'
    js = sys.argv[6] if len(sys.argv) > 6 else ''
    erros = []
    with sync_playwright() as p:
        b = p.chromium.launch()
        try:
            ctx = servir(b.new_context(viewport={'width': largura, 'height': altura}))
            pg = ctx.new_page()
            pg.on('console', lambda m: erros.append(f'{m.type}: {m.text}') if m.type in ('error', 'warning') else None)
            pg.on('pageerror', lambda e: erros.append(f'pageerror: {e}'))
            pg.add_init_script(f"localStorage.setItem('pericias-homologacao-v1', JSON.stringify({{tema:'{tema}',guiaVisto:true}}))")
            pg.goto(f'{ORIGEM}/index.html#{hash_}', wait_until='domcontentloaded')
            pg.wait_for_selector('html[data-pronto="1"]')
            pg.evaluate('document.fonts.ready.then(() => true)')
            if js:
                print('js:', pg.evaluate(js))
            pg.wait_for_timeout(700)
            pg.screenshot(path=saida, full_page='--inteira' in sys.argv)
            print('largura do documento:', pg.evaluate('document.documentElement.scrollWidth'), 'de', largura)
        finally:
            b.close()
    print('\n'.join(erros) or 'console sem erro')


if __name__ == '__main__':
    main()
