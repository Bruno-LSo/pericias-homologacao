# ferramentas/baixar_municipios.py
# Baixa a lista oficial de municípios do IBGE e grava em modelo/referencia/municipios.json.
# Roda só quando a referência precisar ser renovada. Fonte pública e gratuita.
import json
import sys
import urllib.request
from pathlib import Path

URL = 'https://servicodados.ibge.gov.br/api/v1/localidades/municipios'
DESTINO = Path(__file__).resolve().parent.parent / 'modelo' / 'referencia' / 'municipios.json'


def main():
    with urllib.request.urlopen(URL, timeout=60) as r:
        dados = json.load(r)
    linhas = []
    for m in dados:
        uf = (m.get('microrregiao') or {}).get('mesorregiao', {}).get('UF', {}).get('sigla')
        if not uf:
            uf = m['regiao-imediata']['regiao-intermediaria']['UF']['sigla']
        linhas.append([str(m['id']), m['nome'], uf])
    linhas.sort(key=lambda x: (x[2], x[1]))
    DESTINO.write_text(json.dumps({'fonte': URL, 'municipios': linhas}, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(f'{len(linhas)} municípios gravados em {DESTINO.name}')


if __name__ == '__main__':
    sys.exit(main())
