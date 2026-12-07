# testes/test_modelo.py
# Coerência do modelo único: telas, passos, ligações e tabelas.
import json
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ))
import montar  # noqa: E402

M = montar.carregar()
TELAS = {t['numero']: t for t in M['telas']}
TABELAS = {t['nome'] for t in M['banco']['tabelas']}
PASSOS = {p['id']: p for p in M['fluxo']['passos']}
PERFIS = {p['id'] for p in M['produto']['perfis']}


def test_montar_valida_sem_erro():
    assert montar.validar(M) == []


def test_toda_tela_citada_por_passo_existe():
    citadas = {p['tela'] for p in PASSOS.values() if p['tela'] is not None}
    assert citadas <= set(TELAS), citadas - set(TELAS)


def test_todo_passo_tem_tela_ou_explicacao_completa():
    for p in PASSOS.values():
        if p['tela'] is None:
            exp = p.get('explicacao') or {}
            faltam = [k for k in montar.CAMPOS_EXPLICACAO if not str(exp.get(k, '')).strip()]
            assert not faltam, f"{p['id']} sem {faltam}"


def test_toda_tabela_citada_por_passo_existe():
    for p in PASSOS.values():
        for t in p['le'] + p['grava']:
            assert t in TABELAS, f"{p['id']} cita {t}"


def test_toda_tela_tem_ao_menos_um_perfil_valido():
    for t in TELAS.values():
        assert t['perfis'], t['numero']
        assert set(t['perfis']) <= PERFIS


def test_nenhuma_ligacao_aponta_para_passo_inexistente():
    for a, b in M['fluxo']['ligacoes']:
        assert a in PASSOS and b in PASSOS, (a, b)


def test_fluxo_cobre_e0_a_e13_e_os_passos_pedidos():
    # o código da etapa fica no campo "etapa" (aparece no "?"), nunca no nome
    etapas = sorted(p['etapa'] for p in PASSOS.values() if p.get('etapa'))
    assert etapas == sorted(f'E{k}' for k in range(14))
    nomes = ' | '.join(p['nome'] for p in PASSOS.values())
    for termo in ['Conectar o tribunal', 'Pedido de código', 'Leitura diária', 'Diário da Justiça', 'Fila de avisos', 'formato do tribunal']:
        assert termo in nomes, termo


# nome de fornecedor ou de serviço de fora não entra no nome de passo nem de capítulo
FORNECEDORES = ['viacep', 'djen', 'comunica', 'eproc', 'pje', 'esaj', 'projudi', 'supabase', 'claude', 'openai', 'google', 'apple',
                'firebase', 'onesignal', 'github', 'cloudflare', 'stripe', 'holdup', 'api']


def test_nome_de_passo_e_de_capitulo_em_linguagem_do_cliente():
    import re
    nomes = [p['nome'] for p in PASSOS.values()] + [c['nome'] for c in M['fluxo']['capitulos']]
    for n in nomes:
        assert not re.match(r'^[A-Za-z]\d', n), f'código de etapa no nome: {n}'
        palavras = set(re.findall(r'[a-zà-ú]+', n.lower()))
        assert not palavras & set(FORNECEDORES), f'fornecedor no nome: {n}'
    assert len(PASSOS) == 65


# fornecedor nosso só aparece na Parte técnica, aba Ecossistema; nome de sistema do tribunal (eproc, PJe, DJEN) pode aparecer
NOSSOS = ['viacep', 'supabase', 'claude', 'openai', 'google', 'apple', 'firebase', 'onesignal', 'github', 'cloudflare', 'stripe']


def test_fornecedor_nosso_so_no_ecossistema():
    import re
    achados = []

    def andar(v, onde):
        if isinstance(v, dict):
            for k, x in v.items():
                if k != 'id':
                    andar(x, f'{onde}.{k}')
        elif isinstance(v, list):
            for i, x in enumerate(v):
                andar(x, f'{onde}[{i}]')
        elif isinstance(v, str) and v not in PASSOS and '://' not in v:
            if set(re.findall(r'[a-zà-ú]+', v.lower())) & set(NOSSOS):
                achados.append(f'{onde}: {v[:80]}')
    for chave, valor in M.items():
        if chave != 'ecossistema':
            andar(valor, chave)
    assert not achados, achados


def test_telas_da_parte_1_e_da_parte_2():
    assert sorted(n for n, t in TELAS.items() if t['parte'] == 1) == [1, 2, 3, 4, 5, 6, 11]
    assert sorted(n for n, t in TELAS.items() if t['parte'] == 2) == [7, 8, 9, 10, 12, 13, 14, 15, 16, 17, 18]


def test_requisitos_marcados_como_exemplo():
    for r in M['ecossistema']['requisitos_arquivo']:
        assert r['conferido'] == 'exemplo, a conferir na fonte'


def test_nome_do_produto_num_lugar_so():
    nome = M['produto']['nome']
    outros = [n for n in ['telas', 'fluxo', 'banco', 'ecossistema', 'dados'] if nome in json.dumps(M[n], ensure_ascii=False)]
    assert outros == []


def test_contagens(capsys):
    fl = M['fluxo']
    with capsys.disabled():
        print(f"\ntelas {len(TELAS)}, passos {len(PASSOS)}, ligações {len(fl['ligacoes'])}, tabelas {len(TABELAS)}")
    assert (len(TELAS), len(PASSOS), len(fl['ligacoes']), len(TABELAS)) == (18, 65, 73, 78)


def test_toda_tela_tem_passo_e_ajuda_em_cada_secao():
    com_passo = {p['tela'] for p in PASSOS.values() if p['tela'] is not None}
    for n, t in TELAS.items():
        assert n in com_passo, f'tela {n} sem passo no fluxo'
        assert t['secoes'], n
        for s in t['secoes']:
            aj = s.get('ajuda') or {}
            assert all(str(aj.get(k, '')).strip() for k in ('o_que_e', 'como_preencher', 'exemplo')), (n, s['id'])


def test_parametros_com_ato_link_e_vigencia():
    ps = M['parametros']
    assert len(ps) == 72
    for p in ps:
        assert p['ato'].strip() and p['link'].startswith('https://'), p['id']
        assert not p['inicio'] or not p['fim'] or p['inicio'] <= p['fim'], p['id']


def test_todo_passo_tem_capitulo():
    caps = {c['id']: c for c in M['fluxo']['capitulos']}
    for p in PASSOS.values():
        assert p['capitulo'] in caps, p['id']
        assert p['id'] in caps[p['capitulo']]['passos'], p['id']
    assert sum(len(c['passos']) for c in caps.values()) == len(PASSOS) == 65
    assert len(caps) == 12


def test_toda_tela_tem_camada_alem_da_tela():
    com_tela = [p for p in PASSOS.values() if p['tela'] is not None]
    for p in com_tela:
        assert [k for k in p['por_tras'] if k != 'tela'], p['id']
    assert len(com_tela) == 26


def test_texto_de_camada_ate_60_caracteres():
    textos = [(p['id'], k, t) for p in PASSOS.values() for k, t in p['por_tras'].items()]
    longos = [x for x in textos if len(x[2]) > 60]
    assert not longos, longos
    assert all(k in montar.CAMADAS for _, k, _ in textos)
    print(f'{len(textos)} textos de camada, o maior com {max(len(t) for _, _, t in textos)} caracteres')
