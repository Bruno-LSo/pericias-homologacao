# montar.py
# Gera index.html da página de homologação a partir do modelo único (modelo/*.json) e de src/.
# Uso: python montar.py
import base64
import html
import json
import re
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent
MODELO = RAIZ / 'modelo'
SRC = RAIZ / 'src'
SAIDA = RAIZ / 'index.html'
ORDEM_JS = ['regras.js', 'app/base.js', 'app/telas.js', 'app/fluxo.js', 'app/homologacao.js', 'app/inicio.js']
CAMPOS_EXPLICACAO = ['o_que_faz', 'quando_roda', 'o_que_le', 'o_que_grava', 'se_falhar']

# medidas do fluxograma (unidades do SVG)
COL_W, NODE_W, NODE_H, FAIXA_H, ESQ = 204, 172, 88, 136, 16
CARAC_LINHA = 17


def carregar():
    m = {}
    for nome in ['produto', 'telas', 'fluxo', 'banco', 'ecossistema', 'dados']:
        m[nome] = json.loads((MODELO / f'{nome}.json').read_text(encoding='utf-8'))
    m['telas'] = m['telas']['telas']
    m['municipios'] = json.loads((MODELO / 'referencia' / 'municipios.json').read_text(encoding='utf-8'))
    return m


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
        if t['parte'] == 1:
            if not t['secoes']:
                erros.append(f"tela {t['numero']}: parte 1 sem seção com ajuda")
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
    vistas = set()
    for a, b in fl['ligacoes']:
        if a not in ids or b not in ids:
            erros.append(f'ligação {a} -> {b}: passo inexistente')
        if (a, b) in vistas:
            erros.append(f'ligação {a} -> {b} repetida')
        vistas.add((a, b))
    d = m['dados']
    etapas = {e['id'] for e in d['etapas']}
    pericias = {p['id'] for p in d['pericias']}
    for p in d['pericias']:
        if p['etapa'] not in etapas:
            erros.append(f"perícia {p['id']}: etapa {p['etapa']} não existe")
    for lista in ['prazos', 'intimacoes', 'documentos_aprovar', 'revisar', 'tarefas_assistente']:
        for x in d[lista]:
            if x['pericia'] not in pericias:
                erros.append(f"{lista}: perícia {x['pericia']} não existe")
    reqs = {r['tribunal'] for r in m['ecossistema']['requisitos_arquivo']}
    for r in m['ecossistema']['requisitos_arquivo']:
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
    largura = ESQ + ncols * COL_W + 30
    altura = len(fl['faixas']) * FAIXA_H
    geo = {}
    for p in fl['passos']:
        x = ESQ + p['col'] * COL_W + (COL_W - NODE_W) / 2
        y = faixa_i[p['faixa']] * FAIXA_H + (FAIXA_H - NODE_H) / 2
        geo[p['id']] = (x, y, p['col'], faixa_i[p['faixa']])
    partes = [f'<svg id="fluxo-svg" class="fluxo-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {largura} {altura}" '
              f'data-largura="{largura}" data-altura="{altura}" data-faixa="{FAIXA_H}" role="group" aria-label="Fluxograma do sistema">',
              '<defs><marker id="seta" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">'
              '<path class="seta" d="M0,0 L10,5 L0,10 z"/></marker>'
              '<marker id="seta-ativa" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">'
              '<path class="seta-ativa" d="M0,0 L10,5 L0,10 z"/></marker></defs>']
    for i, f in enumerate(fl['faixas']):
        partes.append(f'<rect class="faixa faixa-{i % 2}" x="{-4000}" y="{i * FAIXA_H}" width="{largura + 8000}" height="{FAIXA_H}"/>')
    partes.append('<g class="ligacoes">')
    for a, b in fl['ligacoes']:
        ax, ay, ac, af = geo[a]
        bx, by, bc, bf = geo[b]
        if bc > ac:
            sx, sy, ex, ey = ax + NODE_W, ay + NODE_H / 2, bx, by + NODE_H / 2
            dx = max(40, (ex - sx) * 0.5)
            d = f'M{sx:.0f},{sy:.0f} C{sx + dx:.0f},{sy:.0f} {ex - dx:.0f},{ey:.0f} {ex:.0f},{ey:.0f}'
        elif bc == ac:
            cx = ax + NODE_W / 2
            if bf > af:
                d = f'M{cx:.0f},{ay + NODE_H:.0f} L{cx:.0f},{by:.0f}'
            else:
                d = f'M{cx:.0f},{ay:.0f} L{cx:.0f},{by + NODE_H:.0f}'
        else:
            sx, sy, ex, ey = ax + NODE_W / 2, ay, bx + NODE_W / 2, by
            topo = min(sy, ey) - 34
            d = f'M{sx:.0f},{sy:.0f} C{sx:.0f},{topo:.0f} {ex:.0f},{topo:.0f} {ex:.0f},{ey:.0f}'
        partes.append(f'<path class="ligacao" data-de="{a}" data-para="{b}" d="{d}"/>')
    partes.append('</g><g class="passos">')
    telas = {t['numero']: t for t in m['telas']}
    for p in fl['passos']:
        x, y, _, _ = geo[p['id']]
        tipo = fl['tipos'][p['tipo']]
        tela = telas.get(p['tela'])
        rotulo = f"Passo {p['nome']}, {tipo}" + (f", tela {tela['numero']} {tela['nome']}" if tela else '')
        linhas = quebrar(p['nome'])[:3]
        cx, cy = x + NODE_W / 2, y + NODE_H / 2
        partes.append(f'<g class="passo tipo-{p["tipo"]}{" parte-2" if tela and tela["parte"] == 2 else ""}" data-id="{p["id"]}" data-cx="{cx:.0f}" data-cy="{cy:.0f}" data-topo="{y:.0f}" '
                      f'transform="translate({x:.0f} {y:.0f})" tabindex="0" role="button" aria-label="{esc(rotulo)}">')
        partes.append(f'<rect class="caixa" width="{NODE_W}" height="{NODE_H}" rx="10"/>')
        partes.append(f'<text class="tipo" x="12" y="20">{esc(tipo.upper())}</text>')
        if tela:
            partes.append(f'<text class="tag-tela" x="{NODE_W - 12}" y="20" text-anchor="end">Tela {tela["numero"]}</text>')
        for k, linha in enumerate(linhas):
            partes.append(f'<text class="nome" x="12" y="{42 + k * 17}">{esc(linha)}</text>')
        partes.append('</g>')
    partes.append('</g>')
    partes.append('<g id="voce-esta-aqui" class="voce-esta-aqui" aria-hidden="true"><rect x="-60" y="-30" width="120" height="22" rx="11"/>'
                  '<text x="0" y="-15" text-anchor="middle">Você está aqui</text><path d="M-6,-8 L6,-8 L0,-1 z"/></g>')
    partes.append('</svg>')
    faixas_html = ''.join(f'<div class="faixa-rotulo" title="{esc(f["nome"])}"><span class="faixa-longo">{esc(f["nome"])}</span><span class="faixa-curto">{esc(f["curto"])}</span></div>' for f in fl['faixas'])
    legenda = ''.join(f'<li><span class="amostra-tipo tipo-{k}" aria-hidden="true"></span>{esc(v)}</li>' for k, v in fl['tipos'].items())
    legenda += '<li><span class="amostra-tipo tipo-parte-2" aria-hidden="true"></span>Tela em desenho (parte 2)</li>'
    return ''.join(partes), faixas_html, legenda


def tabela(cabecalho, linhas, classe='tabela'):
    th = ''.join(f'<th scope="col">{esc(c)}</th>' for c in cabecalho)
    corpo = ''
    for linha in linhas:
        cels = ''
        for i, v in enumerate(linha):
            rot = f' data-rotulo="{esc(cabecalho[i])}"'
            cels += (f'<th scope="row"{rot}>{v}</th>' if i == 0 else f'<td{rot}>{v}</td>')
        corpo += f'<tr>{cels}</tr>'
    return f'<div class="tabela-caixa"><table class="{classe}"><thead><tr>{th}</tr></thead><tbody>{corpo}</tbody></table></div>'


def gerar_tecnica(m):
    b, e, prod = m['banco'], m['ecossistema'], m['produto']
    perfis = {p['id']: p['nome'] for p in prod['perfis']}
    secoes = []
    # Tabelas do banco
    blocos = '<ul class="lista-marcada">' + ''.join(f'<li>{esc(r)}</li>' for r in b['regras_gerais']) + '</ul>'
    for g in b['grupos']:
        linhas = [[f'<code>{esc(t["nome"])}</code>', esc(t['para_que']), esc(t['campos']), esc(t['le']), esc(t['grava'])]
                  for t in b['tabelas'] if t['grupo'] == g['id']]
        blocos += f'<h4>{esc(g["nome"])}</h4>' + tabela(['Tabela', 'Para que serve', 'Campos principais', 'Quem lê', 'Quem grava'], linhas)
    secoes.append(('banco', f'Tabelas do banco ({len(b["tabelas"])} tabelas)', blocos))
    # Ecossistema
    eco = tabela(['Serviço', 'Peça', 'O que faz', 'Situação', 'Custo'],
                 [[esc(s['nome']), esc(s['peca']), esc(s['o_que_faz']), esc(s['situacao']), esc(s['custo'])] for s in e['servicos']])
    eco += f'<p class="nota">{esc(e["regra_custo"])}</p><h4>Matriz de avisos</h4>'
    eco += tabela(['Evento', 'Quando avisa', 'Para quem', 'Canal'], [[esc(a['evento']), esc(a['quando']), esc(a['para']), esc(a['canal'])] for a in e['avisos']])
    secoes.append(('ecossistema', 'Ecossistema', eco))
    # Integração
    integ = tabela(['Opção', 'O que entrega', 'Limite', 'Situação'], [[esc(i['opcao']), esc(i['entrega']), esc(i['limite']), esc(i['situacao'])] for i in e['integracoes']])
    integ += '<h4>Camadas de leitura</h4><ol class="lista-marcada">' + ''.join(f'<li>{esc(c)}</li>' for c in e['camadas_leitura']) + '</ol>'
    integ += f'<p>Ordem dos leitores: {esc(e["ordem_leitores"])}</p><h4>Requisitos de arquivo por tribunal</h4>'
    integ += tabela(['Tribunal', 'Sistema', 'Documento', 'Formato', 'Tamanho máximo', 'Página', 'Fonte', 'Conferência'],
                    [[esc(r['tribunal']), esc(r['sistema']), esc(r['documento']), esc(', '.join(r['formatos'])), esc(r['tamanho']), esc(r['pagina']), esc(r['fonte']),
                      f'<span class="chip chip-aviso">{esc(r["conferido"])}</span>'] for r in e['requisitos_arquivo']])
    secoes.append(('integracao', 'Integração com o tribunal', integ))
    # Perfis e telas
    pt = tabela(['Perfil', 'Quem é', 'Tela inicial', 'Vê', 'Não vê'],
                [[esc(p['nome']), esc(p['quem']), esc(next(t['nome'] for t in m['telas'] if t['numero'] == p['tela_inicial'])), esc(p['ve']), esc(p['nao_ve'])] for p in prod['perfis']])
    pt += '<h4>Quem vê cada tela</h4>'
    pt += tabela(['Tela'] + [perfis[p['id']] for p in prod['perfis']],
                 [[f'{t["numero"]}. {esc(t["nome"])}'] + ['Vê' if p['id'] in t['perfis'] else '<span class="suave">Não vê</span>' for p in prod['perfis']] for t in m['telas']],
                 'tabela tabela-matriz')
    secoes.append(('perfis', 'Perfis e telas', pt))
    # Lista de telas
    lt = '<ol class="lista-telas">'
    for t in m['telas']:
        lt += (f'<li><p class="forte">Tela {t["numero"]}, {esc(t["nome"])} <span class="chip chip-neutro">{"Pronta para testar" if t["parte"] == 1 else "Em desenho"}</span></p>'
               f'<p>{esc(t["descricao"])}</p><ul class="lista-marcada">' + ''.join(f'<li>{esc(f)}</li>' for f in t['funcionalidades']) +
               f'</ul><p class="suave">Ações: {esc(", ".join(t["acoes"]))}.</p></li>')
    lt += '</ol>'
    secoes.append(('telas', f'Lista de telas e funcionalidades ({len(m["telas"])} telas)', lt))
    # O que falta decidir
    fd = tabela(['Ponto', 'Quem decide', 'Por que importa'], [[esc(x['item']), esc(x['quem']), esc(x['por_que'])] for x in e['falta_decidir']])
    secoes.append(('decidir', 'O que falta decidir', fd))
    return ''.join(f'<details class="tecnica-secao" id="tec-{k}"><summary><h3>{t}</h3></summary><div class="tecnica-corpo">{c}</div></details>' for k, t, c in secoes)


def json_seguro(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')


def montar():
    m = carregar()
    erros = validar(m)
    if erros:
        for e in erros:
            print('ERRO no modelo:', e, file=sys.stderr)
        return 1
    prod = m['produto']
    svg, faixas, legenda = gerar_svg(m)
    modelo_js = {'produto': prod, 'telas': m['telas'], 'fluxo': m['fluxo'], 'dados': m['dados'],
                 'ecossistema': {'requisitos_arquivo': m['ecossistema']['requisitos_arquivo']}}
    js = '\n'.join((SRC / f).read_text(encoding='utf-8') for f in ORDEM_JS)
    if '</script' in js.lower():
        print('ERRO: o código tem "</script"', file=sys.stderr)
        return 1
    css = (SRC / 'estilo.css').read_text(encoding='utf-8')
    # Fontes embutidas: a página abre igual por arquivo local e pelo GitHub Pages.
    for fonte in sorted((RAIZ / 'fonts').glob('*.woff2')):
        dado = base64.b64encode(fonte.read_bytes()).decode('ascii')
        css = css.replace(f'url("fonts/{fonte.name}")', f'url("data:font/woff2;base64,{dado}")')
    if 'url("fonts/' in css:
        print('ERRO: fonte citada no CSS sem arquivo em fonts/', file=sys.stderr)
        return 1
    plataformas = prod['plataformas'] + [{'id': 'lado', 'nome': 'Lado a lado'}]
    trocas = {
        '{{NOME}}': esc(prod['nome']), '{{VERSAO}}': esc(prod['versao']), '{{DATA}}': esc(prod['data']),
        '{{ASSINATURA}}': esc(prod['assinatura']), '{{AVISO}}': esc(prod['aviso_ficticio']),
        '{{OPCOES_PERFIL}}': ''.join(f'<option value="{p["id"]}">{esc(p["nome"])}</option>' for p in prod['perfis']),
        '{{BOTOES_PLATAFORMA}}': ''.join(f'<button type="button" class="btn btn-seg" data-plataforma="{p["id"]}" aria-pressed="false">{esc(p["nome"])}</button>' for p in plataformas),
        '{{BOTOES_VISAO}}': ''.join(f'<button type="button" class="btn btn-seg" data-visao="{v["id"]}" aria-pressed="false">{esc(v["nome"])}</button>' for v in prod['visoes']),
        '{{SVG}}': svg, '{{FAIXAS}}': faixas, '{{LEGENDA}}': legenda, '{{TECNICA}}': gerar_tecnica(m),
        '{{MODELO}}': json_seguro(modelo_js), '{{MUNICIPIOS}}': json_seguro(m['municipios']['municipios']),
        '{{CSS}}': css, '{{JS}}': js,
    }
    pagina = (SRC / 'pagina.html').read_text(encoding='utf-8')
    for k in ['{{CSS}}', '{{JS}}', '{{MODELO}}', '{{MUNICIPIOS}}']:
        pagina = pagina.replace(k, '\0' + k + '\0')
    for k, v in trocas.items():
        if k in ('{{CSS}}', '{{JS}}', '{{MODELO}}', '{{MUNICIPIOS}}'):
            continue
        pagina = pagina.replace(k, v)
    sobra = [x for x in re.findall(r'\{\{[A-Z_]+\}\}', pagina) if x not in ('{{CSS}}', '{{JS}}', '{{MODELO}}', '{{MUNICIPIOS}}')]
    if sobra:
        print('ERRO: marcador sem troca:', sobra[0], file=sys.stderr)
        return 1
    for k in ['{{CSS}}', '{{JS}}', '{{MODELO}}', '{{MUNICIPIOS}}']:
        pagina = pagina.replace('\0' + k + '\0', trocas[k])
    SAIDA.write_text(pagina, encoding='utf-8', newline='\n')
    fl = m['fluxo']
    print(f'index.html gerado: {SAIDA.stat().st_size:,} bytes'.replace(',', '.'))
    print(f'telas {len(m["telas"])}, passos {len(fl["passos"])}, ligações {len(fl["ligacoes"])}, tabelas {len(m["banco"]["tabelas"])}')
    return 0


if __name__ == '__main__':
    sys.exit(montar())
