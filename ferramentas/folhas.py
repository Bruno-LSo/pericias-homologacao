# ferramentas/folhas.py
# Junta as capturas da mesma tela nas 4 larguras numa folha só, para a conferência a olho.
# Uso: py -3.12 ferramentas/folhas.py   (lê capturas/finais, grava capturas/folhas)
from pathlib import Path

from PIL import Image

RAIZ = Path(__file__).resolve().parent.parent
ORIGEM = RAIZ / 'capturas' / 'finais'
DESTINO = RAIZ / 'capturas' / 'folhas'
ALTURA = 900


def main():
    DESTINO.mkdir(parents=True, exist_ok=True)
    nomes = sorted({p.stem.split('-', 2)[2] for p in ORIGEM.glob('*.png')})
    feitas = 0
    for tema in ['claro', 'escuro']:
        for nome in nomes:
            arqs = [ORIGEM / f'{tema}-{l}-{nome}.png' for l in (280, 390, 768, 1366, 1920, 2560)]
            arqs = [a for a in arqs if a.exists()]
            if not arqs:
                continue
            imgs = []
            for a in arqs:
                im = Image.open(a).convert('RGB')
                im = im.resize((round(im.width * ALTURA / im.height), ALTURA))
                imgs.append(im)
            folha = Image.new('RGB', (sum(i.width for i in imgs) + 20 * (len(imgs) - 1), ALTURA), (128, 128, 128))
            x = 0
            for im in imgs:
                folha.paste(im, (x, 0))
                x += im.width + 20
            folha.save(DESTINO / f'{tema}-{nome}.png')
            feitas += 1
    print(f'{feitas} folhas em {DESTINO}')


if __name__ == '__main__':
    main()
