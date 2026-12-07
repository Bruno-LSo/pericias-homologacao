# testes/test_regras.py
# Regras do cadastro (telefone, DDD, CEP, CPF, CNPJ), rodadas no próprio src/regras.js pelo Node.
# CPF e CNPJ válidos são gerados por uma implementação independente em Python (segundo caminho).
import json
import shutil
import subprocess
from pathlib import Path

import pytest

RAIZ = Path(__file__).resolve().parent.parent
DADOS = json.loads((RAIZ / 'modelo' / 'dados.json').read_text(encoding='utf-8'))
REF = DADOS['referencia']
NODE = shutil.which('node')
CONTAGEM = {}


def rodar(casos):
    r = subprocess.run([NODE, str(RAIZ / 'testes' / 'rodar_regras.js')], input=json.dumps(casos), capture_output=True, text=True, encoding='utf-8', check=True)
    return json.loads(r.stdout)


def conferir(grupo, fn, validos, invalidos, extra=None):
    casos = [{'fn': fn, 'args': a} for a in validos + invalidos]
    res = rodar(casos)
    for a, r in zip(validos, res[:len(validos)]):
        assert r['ok'] is True, (fn, a, r)
    for a, r in zip(invalidos, res[len(validos):]):
        assert r['ok'] is False and r['msg'], (fn, a, r)
    CONTAGEM[grupo] = (len(validos), len(invalidos))
    return res


def dv_cpf(base9):
    d = [int(x) for x in base9]
    for t in (9, 10):
        s = sum(d[i] * (t + 1 - i) for i in range(t))
        d.append((s * 10 % 11) % 10)
    return ''.join(map(str, d))


def dv_cnpj(base12):
    d = [int(x) for x in base12]
    for pesos in ([5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2], [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]):
        s = sum(a * b for a, b in zip(d, pesos))
        r = s % 11
        d.append(0 if r < 2 else 11 - r)
    return ''.join(map(str, d))


pytestmark = pytest.mark.skipif(NODE is None, reason='Node não encontrado')


def test_cpf():
    validos = [dv_cpf(b) for b in ['123456789', '987654321', '000000001', '390533447']]
    validos = [[validos[0]], [validos[1][:3] + '.' + validos[1][3:6] + '.' + validos[1][6:9] + '-' + validos[1][9:]], [validos[2]], [validos[3]]]
    invalidos = [['123.456.789-00'], ['111.111.111-11'], ['1234567890'], [''], ['abc.def.ghi-jk'], ['123456789091']]
    conferir('CPF', 'validarCPF', validos, invalidos)


def test_cnpj():
    v = [dv_cnpj(b) for b in ['114447770001', '123456780001', '000000010001']]
    validos = [[v[0][:2] + '.' + v[0][2:5] + '.' + v[0][5:8] + '/' + v[0][8:12] + '-' + v[0][12:]], [v[1]], [v[2]]]
    invalidos = [['11.444.777/0001-60'], ['00.000.000/0000-00'], ['1144477700016'], [''], ['11444777000162']]
    conferir('CNPJ', 'validarCNPJ', validos, invalidos)


def test_telefone():
    ref = {'ddd': REF['ddd']}
    validos = [
        [{'pais': 'BR', 'tipo': 'celular', 'ddd': '48', 'numero': '99999-0000'}, ref],
        [{'pais': 'BR', 'tipo': 'celular', 'ddd': '11', 'numero': '912345678'}, ref],
        [{'pais': 'BR', 'tipo': 'fixo', 'ddd': '48', 'numero': '3333-0000'}, ref],
        [{'pais': 'BR', 'tipo': 'fixo', 'ddd': '61', 'numero': '23456789'}, ref],
        [{'pais': 'PT', 'tipo': 'celular', 'ddd': '', 'numero': '912345678'}, ref],
    ]
    invalidos = [
        [{'pais': 'BR', 'tipo': 'celular', 'ddd': '20', 'numero': '99999-0000'}, ref],
        [{'pais': 'BR', 'tipo': 'celular', 'ddd': '', 'numero': '99999-0000'}, ref],
        [{'pais': 'BR', 'tipo': 'celular', 'ddd': '48', 'numero': '9999-0000'}, ref],
        [{'pais': 'BR', 'tipo': 'celular', 'ddd': '48', 'numero': '89999-0000'}, ref],
        [{'pais': 'BR', 'tipo': 'fixo', 'ddd': '48', 'numero': '9333-0000'}, ref],
        [{'pais': 'BR', 'tipo': 'fixo', 'ddd': '48', 'numero': '33333-0000'}, ref],
        [{'pais': 'PT', 'tipo': 'celular', 'ddd': '', 'numero': '12345'}, ref],
        [{'pais': '', 'tipo': 'celular', 'ddd': '48', 'numero': '99999-0000'}, ref],
    ]
    res = conferir('Telefone', 'validarTelefone', validos, invalidos)
    assert res[0]['valor'] == {'pais': 'BR', 'ddd': '48', 'numero': '999990000'}


def test_ddd():
    lista = [x['ddd'] for x in REF['ddd']]
    assert len(lista) == 67 and len(set(lista)) == 67
    ref = {'ddd': REF['ddd']}
    validos = [[{'pais': 'BR', 'tipo': 'celular', 'ddd': d, 'numero': '999990000'}, ref] for d in lista]
    fora = [d for d in (f'{n:02d}' for n in range(10, 100)) if d not in lista]
    assert len(fora) == 90 - 67
    invalidos = [[{'pais': 'BR', 'tipo': 'celular', 'ddd': d, 'numero': '999990000'}, ref] for d in fora]
    conferir('DDD', 'validarTelefone', validos, invalidos)


def test_cep():
    conferir('CEP', 'validarCEP', [['88801-000'], ['01001000'], ['70040-010']], [['8880100'], ['00000000'], [''], ['abcde-fgh'], ['888010001']])


def test_dados_para_receber():
    conferir('Agência', 'validarAgencia', [['1234'], ['0001']], [['123'], ['12345'], [''], ['12a4']])
    conferir('Conta', 'validarConta', [['56789-0'], ['567890'], ['1234-X'], ['12-3']], [['56789-'], ['-0'], [''], ['abc-1'], ['5'], ['1234567890123-4']])
    r = rodar([{'fn': 'validarConta', 'args': ['567890']}])
    assert r[0]['valor'] == '56789-0'


def test_pix_por_tipo():
    cpf, cnpj = dv_cpf('390533447'), dv_cnpj('114447770001')
    validos = [['cpf', cpf], ['cnpj', cnpj], ['email', 'perita@example.com'], ['telefone', '(48) 99999-0000'], ['telefone', '+55 48 99999-0000'],
               ['aleatoria', '123e4567-e89b-42d3-a456-426614174000']]
    # a mesma chave com o tipo errado é recusada: o tipo decide a regra
    invalidos = [['cpf', cnpj], ['cnpj', cpf], ['email', cpf], ['telefone', 'perita@example.com'], ['telefone', '(48) 3333-0000'],
                 ['aleatoria', cpf], ['aleatoria', '123e4567e89b42d3a456426614174000'], ['', cpf], ['cpf', '123.456.789-00']]
    res = conferir('Pix', 'validarPix', validos, invalidos)
    assert res[3]['valor'] == '+5548999990000' and res[4]['valor'] == '+5548999990000'
    assert rodar([{'fn': 'mascarar', 'args': ['56789-0']}])[0] == '56•••-0'


def test_estado_do_prazo():
    r = rodar([{'fn': 'estadoPrazo', 'args': [f, '2026-12-06']} for f in ['2026-12-05', '2026-12-06', '2026-12-08', '2026-12-09', '2027-01-10']])
    assert r == ['vencido', 'vence_breve', 'vence_breve', 'no_prazo', 'no_prazo']


def test_zz_contagem(capsys):
    total_v = sum(v for v, _ in CONTAGEM.values())
    total_i = sum(i for _, i in CONTAGEM.values())
    with capsys.disabled():
        print('\n' + '; '.join(f'{k}: {v} válidos, {i} inválidos' for k, (v, i) in CONTAGEM.items()) + f'. Total: {total_v} válidos, {total_i} inválidos.')
    assert len(CONTAGEM) == 8
