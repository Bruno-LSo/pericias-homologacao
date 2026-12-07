# testes/test_pagina.py
# A página montada: sem "em desenho", sem nome de fornecedor de modelo de linguagem, sem segredo e com peso dentro do limite.
import re
import subprocess
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
PAGINA = RAIZ / 'index.html'
CHAVE_PUBLICA = 'sb_publishable_dMmZhOFIXPisrk3ZR1Oe8Q_8keefwSW'


def setup_module():
    subprocess.run([sys.executable, str(RAIZ / 'montar.py')], check=True, capture_output=True)


def texto():
    return PAGINA.read_text(encoding='utf-8')


def test_nenhuma_tela_em_desenho():
    t = texto()
    assert 'em desenho' not in t.lower()
    assert 'parte-2' not in t


def test_sem_nome_de_fornecedor_de_modelo():
    assert 'claude' not in texto().lower()


def sem_dados_embutidos(t):
    # fonte e símbolo vão em base64; um trecho de base64 pode parecer token por acaso. O SVG é decodificado e conferido; a fonte é binária.
    import base64
    svgs = [base64.b64decode(x).decode('utf-8') for x in re.findall(r'data:image/svg\+xml;base64,([A-Za-z0-9+/=]+)', t)]
    return re.sub(r'data:(?:font/woff2|image/svg\+xml);base64,[A-Za-z0-9+/=]+', 'data:embutido', t) + '\n'.join(svgs)


def test_sem_segredo_e_so_a_chave_publica():
    t = sem_dados_embutidos(texto())
    assert 'data:embutido' in t
    for padrao in [r'eyJ[A-Za-z0-9_-]{10,}', r'sk-ant-', r'sk-[A-Za-z0-9]{20}', r'ghp_', r'AIza', r'AKIA', r'PWD=', r'service_role']:
        assert not re.search(padrao, t), padrao
    assert re.findall(r'sb_(?:publishable|secret)_[A-Za-z0-9_-]+', t) == [CHAVE_PUBLICA]


def test_peso_sem_fontes_ate_2_mb():
    t = texto()
    sem_fontes = re.sub(r'url\("data:font/[^"]+"\)', '', t)
    assert len(sem_fontes.encode('utf-8')) <= 2 * 1024 * 1024


def test_18_telas_com_funcao_de_tela():
    t = texto()
    m = re.search(r'const RENDER = \{([^}]+)\}', t)
    assert m and len(re.findall(r'\d+: tela\w+', m.group(1))) == 18
