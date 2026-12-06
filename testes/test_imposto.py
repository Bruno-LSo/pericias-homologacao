# testes/test_imposto.py
# Imposto da parcela: o mesmo src/imposto.js da página, rodado pelo Node com as linhas de parametros.csv.
# Segundo caminho: modelo/imposto/conferir_exemplos.py refaz os exemplos com outra implementação, em Python.
import copy
import importlib.util
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ))
import montar  # noqa: E402

NODE = shutil.which('node')
PARAMS = montar.ler_parametros(RAIZ / 'modelo' / 'imposto' / 'parametros.csv')
DADOS2 = json.loads((RAIZ / 'modelo' / 'dados2.json').read_text(encoding='utf-8'))
EXEMPLOS = {x['id']: x for x in DADOS2['exemplos_imposto']}


def calcular(casos, params=None):
    entrada = json.dumps({'parametros': params if params is not None else PARAMS, 'casos': casos})
    r = subprocess.run([NODE, str(RAIZ / 'testes' / 'rodar_imposto.js')], input=entrada, capture_output=True, text=True, encoding='utf-8', check=True)
    return json.loads(r.stdout)


def casos_do_exemplo(x):
    return [{'regime': x['regime'], 'data': p['data'], 'bruto': p['bruto'], 'pagador': x.get('pagador', 'parte_pf'), 'retido': {},
             'dados': x.get('dados', {}), 'municipioChave': x['municipio'], 'inssOutraFonte': 0} for p in x['parcelas']]


def somar(res, item):
    return sum(next(i['valor'] for i in r['itens'] if i['id'] == item) for r in res)


def segundo_caminho():
    spec = importlib.util.spec_from_file_location('conferir_exemplos', RAIZ / 'modelo' / 'imposto' / 'conferir_exemplos.py')
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def test_exemplo_a_pessoa_fisica(capsys):
    res = calcular(casos_do_exemplo(EXEMPLOS['A']))
    assert all(r['situacao'] == 'calculado' for r in res)
    ir, inss = somar(res, 'ir'), somar(res, 'inss')
    assert (ir, inss) == (78908, 240000)  # IR R$ 789,08 e INSS R$ 2.400,00
    with capsys.disabled():
        a = segundo_caminho().exemplo_a_pf()
    assert (ir, inss) == a[:2]


def test_exemplo_b1_simples_anexo_iii(capsys):
    res = calcular(casos_do_exemplo(EXEMPLOS['B1']))
    das = somar(res, 'das')
    assert {r['anexo'] for r in res} == {'III'}
    assert das == 87600  # R$ 876,00
    with capsys.disabled():
        assert ('III', das) == segundo_caminho().exemplo_b_simples(24000000, 7200000)


def test_exemplo_b2_simples_anexo_v(capsys):
    res = calcular(casos_do_exemplo(EXEMPLOS['B2']))
    das = somar(res, 'das')
    assert {r['anexo'] for r in res} == {'V'}
    assert das == 193500  # R$ 1.935,00
    with capsys.disabled():
        assert ('V', das) == segundo_caminho().exemplo_b_simples(24000000, 4800000)


def test_exemplo_c_lucro_presumido(capsys):
    res = calcular(casos_do_exemplo(EXEMPLOS['C']))
    total = sum(r['total'] for r in res)
    assert total == 171960  # R$ 1.719,60
    with capsys.disabled():
        assert total == segundo_caminho().exemplo_c_presumido()


def test_cada_item_tem_memoria_e_fonte_com_ato():
    res = calcular(casos_do_exemplo(EXEMPLOS['A']) + casos_do_exemplo(EXEMPLOS['B1']) + casos_do_exemplo(EXEMPLOS['C']))
    ids = {p['id'] for p in PARAMS}
    for r in res:
        for it in r['itens']:
            assert it['memoria'], it['id']
            if it['soma']:
                assert it['fontes'] and set(it['fontes']) <= ids, it['id']
        assert set(r['usadas']) <= ids


def test_mudar_a_vigencia_muda_o_resultado():
    # A redução do IR passa a valer só em junho: a parcela de maio paga o IR sem redução; a de junho não muda.
    params = copy.deepcopy(PARAMS)
    for p in params:
        if p['chave'].startswith('irpf_reducao_mensal'):
            p['inicio'] = '2026-06-01'
    casos = casos_do_exemplo(EXEMPLOS['A'])
    antes, depois = calcular(casos), calcular(casos, params)
    ir = lambda r: next(i['valor'] for i in r['itens'] if i['id'] == 'ir')  # noqa: E731
    assert ir(depois[0]) > ir(antes[0])
    assert ir(depois[1]) == ir(antes[1])


def test_regime_de_caixa_termina_em_2026():
    base = {'regime': 'simples', 'bruto': 600000, 'pagador': 'parte_pj', 'retido': {}, 'municipioChave': 'criciuma',
            'dados': {'rbt12': 24000000, 'folha12': 7200000, 'caixa': 'caixa'}}
    em_2026, em_2027 = calcular([{**base, 'data': '2026-12-20'}, {**base, 'data': '2027-01-20'}])
    assert not any(i['id'] == 'caixa' for i in em_2026['itens'])
    assert any(i['id'] == 'caixa' and i['alerta'] for i in em_2027['itens'])


def test_sem_linha_vigente_nao_calcula():
    params = [p for p in PARAMS if not p['chave'].startswith('inss_teto')]
    r = calcular(casos_do_exemplo(EXEMPLOS['A'])[:1], params)[0]
    assert r['situacao'] == 'sem_regra' and 'teto do INSS' in r['motivo']


def test_nenhum_numero_fiscal_no_codigo():
    # Fora dos comentários, só números de conta (0, 1, 2, 4, 10, 100) e a tolerância 1e-9.
    codigo = (RAIZ / 'src' / 'imposto.js').read_text(encoding='utf-8')
    sem_comentario = re.sub(r'//[^\n]*', '', codigo)
    sem_texto = re.sub(r"`[^`]*`|'[^'\n]*'", "''", sem_comentario)
    numeros = set(re.findall(r'(?<![\w.])\d+(?:\.\d+)?(?:e-?\d+)?n?(?![\w.])', sem_texto))
    assert numeros <= {'0', '1', '2', '4', '10', '100', '1e-9', '0n', '1n', '2n'}, numeros
