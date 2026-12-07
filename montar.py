# montar.py
# Gera index.html da página de homologação a partir do modelo único (modelo/*.json, modelo/imposto/parametros.csv) e de src/.
# Uso: py -3.12 montar.py
import base64
import csv
import html
import json
import re
import sys
from decimal import Decimal
from fractions import Fraction
from pathlib import Path

RAIZ = Path(__file__).resolve().parent
MODELO = RAIZ / 'modelo'
SRC = RAIZ / 'src'
SAIDA = RAIZ / 'index.html'
ORDEM_JS = ['regras.js', 'imposto.js', 'app/base.js', 'app/componentes.js', 'app/layout.js', 'app/palco.js',
            'app/telas1.js', 'app/telas2.js', 'app/telas3.js', 'app/dinheiro.js', 'app/telas4.js', 'app/admin.js',
            'app/fluxo.js', 'app/comentarios.js', 'app/caminho.js', 'app/portras.js', 'app/tecnica.js', 'app/inicio.js']
CAMPOS_EXPLICACAO = ['o_que_faz', 'quando_roda', 'o_que_le', 'o_que_grava', 'se_falhar']
GRANDES = ['{{CSS}}', '{{JS}}', '{{MODELO}}', '{{MUNICIPIOS}}']

# medidas do fluxograma (unidades do SVG); o texto do passo cabe em 3 linhas de 16 caracteres
COL_W, NODE_W, NODE_H, FAIXA_H, ESQ = 196, 168, 80, 116, 14
CARAC_LINHA = 16
CAMADAS = ['tribunal', 'regras', 'banco', 'avisos', 'tela']
MAX_POR_TRAS = 60
MAX_PASSOS_CAPITULO = 7

# chaves que o motor do imposto lê; faltar uma delas é erro do modelo
CHAVES_IMPOSTO = ['irpf_desconto_simplificado_mensal', 'irpf_reducao_mensal_ate', 'irpf_reducao_mensal_transicao', 'inss_ci_aliquota',
                  'inss_teto_2026', 'simples_fator_r_limite', 'simples_aliquota_efetiva', 'lp_presuncao_irpj_servico', 'lp_irpj_aliquota',
                  'lp_irpj_adicional', 'lp_periodo_apuracao', 'lp_presuncao_csll_servico', 'lp_csll_aliquota', 'lp_pis_cumulativo',
                  'lp_cofins_cumulativo', 'iss_criciuma_17_09']
PERIODOS = {'mensal': 1, 'trimestral': 3, 'anual': 12}


def carregar():
    m = {}
    for nome in ['produto', 'telas', 'fluxo', 'banco', 'ecossistema', 'dados', 'dados2', 'identidade']:
        m[nome] = json.loads((MODELO / f'{nome}.json').read_text(encoding='utf-8'))
    m['telas'] = m['telas']['telas']
    repetidas = set(m['dados']) & set(m['dados2'])
    if repetidas:
        raise SystemExit(f'ERRO: chave repetida em dados.json e dados2.json: {sorted(repetidas)}')
    m['dados'].update(m.pop('dados2'))
    m['municipios'] = json.loads((MODELO / 'referencia' / 'municipios.json').read_text(encoding='utf-8'))
    m['vistoria'] = json.loads((MODELO / 'referencia' / 'formulario-vistoria.json').read_text(encoding='utf-8'))
    m['parametros'] = ler_parametros(MODELO / 'imposto' / 'parametros.csv')
    return m


# ---------- parâmetros fiscais: cada linha vira número exato (centavos ou fração), sem arredondar
def _decimal(txt):
    # valor com nota depois do número ("0,1 (0,05 estadual ...)") usa só o número; a nota fica em valor_texto
    numero = re.match(r'[\d.,]+', txt.strip()).group(0)
    return Decimal(numero.replace('.', '').replace(',', '.'))


def _centavos(txt):
    txt = (txt or '').strip()
    if not txt:
        return None
    return int(_decimal(txt) * 100)


def _fracao(txt, escala=1):
    f = Fraction(_decimal(txt)) / escala
    return [f.numerator, f.denominator]


def ler_parametros(caminho):
    """Lê parametros.csv. Percentual vira fração do todo; valor em reais vira centavos."""
    linhas = []
    with open(caminho, encoding='utf-8', newline='') as arq:
        for r in csv.DictReader(arq, delimiter=';'):
            inicio = r['vigencia_inicio'].strip()
            p = {'id': f"{r['chave']}@{inicio or 'sempre'}", 'chave': r['chave'], 'regime': r['regime'], 'tributo': r['tributo'],
                 'base': r['base'], 'unidade': r['unidade'], 'valor_texto': r['valor'], 'inicio': inicio, 'fim': r['vigencia_fim'].strip(),
                 'nota': r['vigencia_nota'], 'ato': r['ato'], 'artigo': r['artigo'], 'link': r['link'], 'conferido_em': r['conferido_em'],
                 'segundo_caminho': r['segundo_caminho'], 'de': _centavos(r['faixa_de']), 'ate': _centavos(r['faixa_ate']),
                 'pd': _centavos(r['parcela_deduzir']) or 0}
            u, v = r['unidade'], r['valor'].strip()
            if u == 'percentual':
                p['num'] = _fracao(v, 100)
            elif u == 'reais':
                p['num'] = _centavos(v)
            elif u == 'fracao_ufm':
                p['num'] = _fracao(v)
            elif u == 'formula':
                m = re.fullmatch(r'([\d.,]+)\s*-\s*([\d.,]+)\s*x\s*R', v)
                if m:
                    p['formula'] = {'a': _centavos(m.group(1)), 'b': _fracao(m.group(2))}
            elif u == 'texto':
                primeira = re.split(r'[\s,]', v, maxsplit=1)[0].lower()
                if primeira in PERIODOS:
                    p['meses'] = PERIODOS[primeira]
            limite = re.search(r'R\$\s*([\d.]+,\d{2})', r['base'])
            if limite:
                p['limite'] = _centavos(limite.group(1))
            linhas.append(p)
    return linhas


def validar(m):
    """Devolve a lista de problemas do modelo. Lista vazia: modelo coerente."""
    erros = []
    perfis = {p['id'] for p in m['produto']['perfis']}
    telas = {t['numero']: t for t in m['telas']}
    if len(telas) != len(m['telas']):
        erros.append('número de tela repetido')
    tabelas = {t['nome'] for t in m['banco']['tabelas']}
    if len(tabelas) != len(m['banco']['tabelas']):
        erros.append('tabela repetida no banco')
    grupos = {g['id'] for g in m['banco']['grupos']}
    for t in m['banco']['tabelas']:
        if t['grupo'] not in grupos:
            erros.append(f"tabela {t['nome']}: grupo {t['grupo']} não existe")
        for k in ['para_que', 'campos', 'le', 'grava']:
            if not t.get(k):
                erros.append(f"tabela {t['nome']}: falta {k}")
    for t in m['telas']:
        if not t['perfis']:
            erros.append(f"tela {t['numero']}: nenhum perfil")
        for p in t['perfis']:
            if p not in perfis:
                erros.append(f"tela {t['numero']}: perfil {p} não existe")
        for k in ['nome', 'descricao', 'funcionalidades', 'acoes', 'endereco']:
            if not t.get(k):
                erros.append(f"tela {t['numero']}: falta {k}")
        if not t['secoes']:
            erros.append(f"tela {t['numero']}: sem seção com ajuda")
        for s in t['secoes']:
            for k in ['o_que_e', 'como_preencher', 'exemplo']:
                if not s['ajuda'].get(k):
                    erros.append(f"tela {t['numero']} seção {s['id']}: ajuda sem {k}")
    for p in m['produto']['perfis']:
        if p['tela_inicial'] not in telas or p['id'] not in telas[p['tela_inicial']]['perfis']:
            erros.append(f"perfil {p['id']}: tela inicial fora do perfil")
        for n in p['barra']:
            if n not in telas or p['id'] not in telas[n]['perfis']:
                erros.append(f"perfil {p['id']}: barra com tela {n} fora do perfil")
    fl = m['fluxo']
    faixas = {f['id'] for f in fl['faixas']}
    for f in fl['faixas']:
        if not f.get('nome') or not f.get('curto'):
            erros.append(f"faixa {f['id']}: falta o nome ou o nome curto")
    ids = [p['id'] for p in fl['passos']]
    if len(set(ids)) != len(ids):
        erros.append('passo repetido')
    posicoes = set()
    for p in fl['passos']:
        if p['faixa'] not in faixas:
            erros.append(f"passo {p['id']}: faixa {p['faixa']} não existe")
        if p['tipo'] not in fl['tipos']:
            erros.append(f"passo {p['id']}: tipo {p['tipo']} não existe")
        pos = (p['faixa'], p['col'])
        if pos in posicoes:
            erros.append(f"passo {p['id']}: posição repetida {pos}")
        posicoes.add(pos)
        if p['tela'] is not None:
            if p['tela'] not in telas:
                erros.append(f"passo {p['id']}: tela {p['tela']} não existe")
        else:
            exp = p.get('explicacao') or {}
            for k in CAMPOS_EXPLICACAO:
                if not str(exp.get(k, '')).strip():
                    erros.append(f"passo {p['id']}: explicação sem {k}")
        for t in p['le'] + p['grava']:
            if t not in tabelas:
                erros.append(f"passo {p['id']}: tabela {t} não existe")
        if len(quebrar(p['nome'])) > 3:
            erros.append(f"passo {p['id']}: nome não cabe em 3 linhas")
        # o código da etapa (E0 a E13) fica no campo "etapa" e aparece no "?"; o nome é para o cliente
        if re.match(r'^[A-Za-z]\d', p['nome']):
            erros.append(f"passo {p['id']}: código de etapa no nome; use o campo etapa")
        if p.get('etapa') and not re.fullmatch(r'E\d{1,2}', p['etapa']):
            erros.append(f"passo {p['id']}: etapa fora do padrão E0 a E13")
    for n in telas:
        if not any(p['tela'] == n for p in fl['passos']):
            erros.append(f'tela {n}: nenhum passo do fluxo')
    # capítulos da jornada e o "por trás" de cada passo (5 camadas, texto curto para o cliente)
    camadas = [c['id'] for c in fl.get('camadas', [])]
    if camadas != CAMADAS:
        erros.append(f'camadas fora da ordem {CAMADAS}: {camadas}')
    pintadas = [fx for c in fl.get('camadas', []) for fx in c['faixas']]
    if sorted(pintadas) != sorted(faixas):
        erros.append('camadas: toda faixa do mapa pertence a 1 camada, uma vez só')
    caps = {c['id'] for c in fl.get('capitulos', [])}
    nos_caps = [x for c in fl.get('capitulos', []) for x in c['passos']]
    if sorted(nos_caps) != sorted(ids):
        erros.append('capítulos: todo passo entra em 1 capítulo, uma vez só')
    for c in fl.get('capitulos', []):
        if len(c['passos']) > MAX_PASSOS_CAPITULO:
            erros.append(f"capítulo {c['id']}: mais de {MAX_PASSOS_CAPITULO} passos; divida")
    for p in fl['passos']:
        if p.get('capitulo') not in caps:
            erros.append(f"passo {p['id']}: sem capítulo")
        pt = p.get('por_tras') or {}
        if set(pt) - set(CAMADAS):
            erros.append(f"passo {p['id']}: camada desconhecida em por_tras")
        if not [k for k in pt if k != 'tela']:
            erros.append(f"passo {p['id']}: por_tras sem camada além de Tela")
        for k, t in pt.items():
            if not t.strip() or len(t) > MAX_POR_TRAS:
                erros.append(f"passo {p['id']}: por_tras.{k} vazio ou com mais de {MAX_POR_TRAS} caracteres")
        if p['tela'] is None and p.get('percebe_em') not in telas:
            erros.append(f"passo {p['id']}: sem tela onde a pessoa percebe o resultado")
    vistas = set()
    for a, b in fl['ligacoes']:
        if a not in ids or b not in ids:
            erros.append(f'ligação {a} -> {b}: passo inexistente')
        if (a, b) in vistas:
            erros.append(f'ligação {a} -> {b} repetida')
        vistas.add((a, b))
    eco = m['ecossistema']
    servicos = {s['id'] for s in eco['servicos']}
    for a, b in eco['ligacoes']:
        if a not in servicos or b not in servicos:
            erros.append(f'ecossistema: ligação {a} -> {b} sem serviço')
    d = m['dados']
    etapas = {e['id'] for e in d['etapas']}
    pericias = {p['id'] for p in d['pericias']}
    for p in d['pericias']:
        if p['etapa'] not in etapas:
            erros.append(f"perícia {p['id']}: etapa {p['etapa']} não existe")
    for lista in ['prazos', 'intimacoes', 'documentos_aprovar', 'revisar', 'tarefas_assistente', 'agenda', 'parcelas']:
        for x in d[lista]:
            if x['pericia'] not in pericias:
                erros.append(f"{lista}: perícia {x['pericia']} não existe")
    reqs = {r['tribunal'] for r in eco['requisitos_arquivo']}
    for r in eco['requisitos_arquivo']:
        if r['conferido'] != 'exemplo, a conferir na fonte':
            erros.append(f"requisito {r['tribunal']}: falta a marca de exemplo")
    for k, doc in d['documentos'].items():
        if doc['tribunal'] not in reqs:
            erros.append(f'documento {k}: tribunal sem requisito de arquivo')
        if doc['pericia'] not in pericias:
            erros.append(f'documento {k}: perícia não existe')
    c = d['calculo_037']
    horas = sum(h for _, h in c['atividades'])
    v_horas = horas * c['hora_tecnica']
    desloc = round(c['km'] * c['gasolina'] / 2)
    desg = round((v_horas + desloc) / 100)
    if (horas, v_horas, desloc, desg, v_horas + desloc + desg) != (c['horas_total'], c['valor_horas'], c['deslocamento'], c['desgaste'], c['total']):
        erros.append('cálculo da proposta 037 não fecha')
    chaves = {p['chave'] for p in m['parametros']}
    for k in CHAVES_IMPOSTO:
        if k not in chaves:
            erros.append(f'parametros.csv: falta a chave {k}')
    for p in m['parametros']:
        if not p['ato'] or not p['link'].startswith('http'):
            erros.append(f"parametros.csv: {p['chave']} sem ato ou link")
        if p['unidade'] == 'formula' and p['chave'] == 'irpf_reducao_mensal_transicao' and 'formula' not in p:
            erros.append('parametros.csv: fórmula da redução fora do padrão "A - B x R"')
    for x in d['mudancas_fiscais']:
        if x['regra'] not in chaves:
            erros.append(f"mudança fiscal {x['id']}: regra {x['regra']} não existe")
    return erros


def bloco_identidade(css):
    """Lê o bloco "Identidade" de src/estilo.css: {tema: {variável: valor}}."""
    ini, fim = css.index('/* ===== Identidade: início'), css.index('/* ===== Identidade: fim')
    bloco = css[ini:fim]
    temas = {}
    for nome, corpo in re.findall(r'(:root|\[data-tema="escuro"\])\s*\{([^}]*)\}', bloco):
        temas['claro' if nome == ':root' else 'escuro'] = dict(re.findall(r'(--[\w-]+):\s*([^;]+);', corpo))
    return temas, css[:ini] + css[fim:]


def validar_identidade(ident, css):
    """O bloco do CSS e modelo/identidade.json têm os mesmos valores; nenhuma cor fica fora do bloco."""
    erros = []
    temas, fora = bloco_identidade(css)
    for c in ident['cores']:
        for tema in ('claro', 'escuro'):
            if temas.get(tema, {}).get(c['var']) != c[tema]:
                erros.append(f"identidade: {c['var']} ({tema}) difere entre estilo.css e identidade.json")
    for c in ident['comuns']:
        if temas.get('claro', {}).get(c['var']) != c['valor']:
            erros.append(f"identidade: {c['var']} difere entre estilo.css e identidade.json")
    soltas = re.findall(r'#[0-9A-Fa-f]{3,8}\b|rgba?\(', fora)
    if soltas:
        erros.append(f'identidade: cor escrita fora do bloco no estilo.css: {soltas[:5]}')
    return erros


def esc(s):
    return html.escape(str(s), quote=True)


def quebrar(texto, n=CARAC_LINHA):
    linhas, atual = [], ''
    for palavra in texto.split():
        if atual and len(atual) + 1 + len(palavra) > n:
            linhas.append(atual)
            atual = palavra
        else:
            atual = f'{atual} {palavra}'.strip()
    if atual:
        linhas.append(atual)
    return linhas


def gerar_svg(m):
    fl = m['fluxo']
    faixa_i = {f['id']: i for i, f in enumerate(fl['faixas'])}
    ncols = max(p['col'] for p in fl['passos']) + 1
    largura = ESQ * 2 + ncols * COL_W
    altura = len(fl['faixas']) * FAIXA_H
    geo = {}
    for p in fl['passos']:
        x = ESQ + p['col'] * COL_W + (COL_W - NODE_W) / 2
        y = faixa_i[p['faixa']] * FAIXA_H + (FAIXA_H - NODE_H) / 2
        geo[p['id']] = (x, y, p['col'], faixa_i[p['faixa']])
    partes = [f'<svg id="fluxo-svg" class="fluxo-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {largura} {altura}" '
              f'data-largura="{largura}" data-altura="{altura}" data-faixa="{FAIXA_H}" data-col="{COL_W}" data-esq="{ESQ}" role="group" aria-label="Fluxograma do sistema">']
    camada_da_faixa = {fx: c['id'] for c in fl['camadas'] for fx in c['faixas']}
    for i, f in enumerate(fl['faixas']):
        partes.append(f'<rect class="faixa faixa-{i % 2} camada-{camada_da_faixa[f["id"]]}" x="0" y="{i * FAIXA_H}" width="{largura}" height="{FAIXA_H}"/>')
    partes.append('<g class="ligacoes">')
    for a, b in fl['ligacoes']:
        ax, ay, ac, af = geo[a]
        bx, by, bc, bf = geo[b]
        if bc > ac:
            sx, sy, ex, ey = ax + NODE_W, ay + NODE_H / 2, bx, by + NODE_H / 2
            dx = max(36, (ex - sx) * 0.5)
            d = f'M{sx:.0f},{sy:.0f} C{sx + dx:.0f},{sy:.0f} {ex - dx:.0f},{ey:.0f} {ex:.0f},{ey:.0f}'
        elif bc == ac:
            cx = ax + NODE_W / 2
            if bf > af:
                d = f'M{cx:.0f},{ay + NODE_H:.0f} L{cx:.0f},{by:.0f}'
            else:
                d = f'M{cx:.0f},{ay:.0f} L{cx:.0f},{by + NODE_H:.0f}'
        else:
            sx, sy, ex, ey = ax + NODE_W / 2, ay, bx + NODE_W / 2, by
            topo = max(4, min(sy, ey) - 30)
            d = f'M{sx:.0f},{sy:.0f} C{sx:.0f},{topo:.0f} {ex:.0f},{topo:.0f} {ex:.0f},{ey:.0f}'
        partes.append(f'<path class="ligacao" data-de="{a}" data-para="{b}" d="{d}"/>')
    partes.append('</g><g class="passos">')
    telas = {t['numero']: t for t in m['telas']}
    for p in fl['passos']:
        x, y, _, _ = geo[p['id']]
        tipo = fl['tipos'][p['tipo']]
        tela = telas.get(p['tela'])
        rotulo = f"Passo {p['nome']}, {tipo}" + (f", tela {tela['numero']} {tela['nome']}" if tela else '')
        linhas = quebrar(p['nome'])
        cx, cy = x + NODE_W / 2, y + NODE_H / 2
        partes.append(f'<g class="passo tipo-{p["tipo"]}" data-id="{p["id"]}" data-cx="{cx:.0f}" data-cy="{cy:.0f}" data-topo="{y:.0f}" '
                      f'transform="translate({x:.0f} {y:.0f})" tabindex="0" role="button" aria-label="{esc(rotulo)}"><title>{esc(p["nome"])}</title>')
        partes.append(f'<rect class="caixa" width="{NODE_W}" height="{NODE_H}" rx="9"/>')
        partes.append(f'<text class="tipo" x="10" y="19">{esc(tipo.upper())}</text>')
        if tela:
            partes.append(f'<text class="tag-tela" x="{NODE_W - 10}" y="19" text-anchor="end">Tela {tela["numero"]}</text>')
        for k, linha in enumerate(linhas):
            partes.append(f'<text class="nome" x="10" y="{40 + k * 16}">{esc(linha)}</text>')
        partes.append('</g>')
    partes.append('</g>')
    partes.append('<g id="voce-esta-aqui" class="voce-esta-aqui" aria-hidden="true"><rect x="-62" y="-30" width="124" height="22" rx="11"/>'
                  '<text x="0" y="-14.5" text-anchor="middle">Você está aqui</text><path d="M-6,-8 L6,-8 L0,-1 z"/></g>')
    partes.append('</svg>')
    faixas_html = ''.join(f'<div class="faixa-rotulo camada-{camada_da_faixa[f["id"]]}" title="{esc(f["nome"])}"><span class="faixa-longo">{esc(f["nome"])}</span>'
                          f'<span class="faixa-curto">{esc(f["curto"])}</span></div>' for f in fl['faixas'])
    legenda = ''.join(f'<li><span class="amostra-tipo tipo-{k}" aria-hidden="true"></span>{esc(v)}</li>' for k, v in fl['tipos'].items())
    return ''.join(partes), faixas_html, legenda


def json_seguro(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')


def montar():
    m = carregar()
    css = (SRC / 'estilo.css').read_text(encoding='utf-8')
    erros = validar(m) + validar_identidade(m['identidade'], css)
    if erros:
        for e in erros:
            print('ERRO no modelo:', e, file=sys.stderr)
        return 1
    prod = m['produto']
    svg, faixas, legenda = gerar_svg(m)
    modelo_js = {'produto': prod, 'telas': m['telas'], 'fluxo': m['fluxo'], 'dados': m['dados'], 'banco': m['banco'],
                 'ecossistema': m['ecossistema'], 'parametros': m['parametros'], 'vistoria': m['vistoria'], 'identidade': m['identidade']}
    js = '\n'.join((SRC / f).read_text(encoding='utf-8') for f in ORDEM_JS)
    if '</script' in js.lower():
        print('ERRO: o código tem "</script"', file=sys.stderr)
        return 1
    # Símbolo da marca embutido (máscara do CSS e ícone da aba): a página abre igual por arquivo local e pelo GitHub Pages.
    def svg_uri(nome):
        return 'data:image/svg+xml;base64,' + base64.b64encode((RAIZ / 'marca' / nome).read_bytes()).decode('ascii')
    for nome in sorted(set(re.findall(r'url\("marca/([\w-]+\.svg)"\)', css))):
        css = css.replace(f'url("marca/{nome}")', f'url("{svg_uri(nome)}")')
    # Fontes embutidas: a página abre igual por arquivo local e pelo GitHub Pages.
    for fonte in sorted((RAIZ / 'fonts').glob('*.woff2')):
        dado = base64.b64encode(fonte.read_bytes()).decode('ascii')
        css = css.replace(f'url("fonts/{fonte.name}")', f'url("data:font/woff2;base64,{dado}")')
    if 'url("fonts/' in css:
        print('ERRO: fonte citada no CSS sem arquivo em fonts/', file=sys.stderr)
        return 1
    trocas = {
        '{{NOME}}': esc(prod['nome']), '{{VERSAO}}': esc(prod['versao']), '{{DATA}}': esc(prod['data']),
        '{{ASSINATURA}}': esc(prod['assinatura']), '{{AVISO}}': esc(prod['aviso_ficticio']),
        '{{OPCOES_PERFIL}}': ''.join(f'<option value="{p["id"]}">{esc(p["nome"])}</option>' for p in prod['perfis']),
        '{{SVG}}': svg, '{{FAIXAS}}': faixas, '{{LEGENDA}}': legenda,
        '{{MODELO}}': json_seguro(modelo_js), '{{MUNICIPIOS}}': json_seguro(m['municipios']['municipios']),
        '{{CSS}}': css, '{{JS}}': js, '{{FAVICON}}': svg_uri('favicon.svg'),
        '{{COR_FUNDO}}': next(c['claro'] for c in m['identidade']['cores'] if c['var'] == '--fundo'),
    }
    pagina = (SRC / 'pagina.html').read_text(encoding='utf-8')
    for k in GRANDES:
        pagina = pagina.replace(k, '\0' + k + '\0')
    for k, v in trocas.items():
        if k not in GRANDES:
            pagina = pagina.replace(k, v)
    sobra = [x for x in re.findall(r'\{\{[A-Z_]+\}\}', pagina) if x not in GRANDES]
    if sobra:
        print('ERRO: marcador sem troca:', sobra[0], file=sys.stderr)
        return 1
    for k in GRANDES:
        pagina = pagina.replace('\0' + k + '\0', trocas[k])
    SAIDA.write_text(pagina, encoding='utf-8', newline='\n')
    fl = m['fluxo']
    print(f'index.html gerado: {SAIDA.stat().st_size:,} bytes'.replace(',', '.'))
    print(f'telas {len(m["telas"])}, passos {len(fl["passos"])}, ligações {len(fl["ligacoes"])}, tabelas {len(m["banco"]["tabelas"])}, '
          f'parâmetros {len(m["parametros"])}')
    return 0


if __name__ == '__main__':
    sys.exit(montar())
