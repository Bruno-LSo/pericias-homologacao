# conferir_exemplos.py
# Refaz os exemplos de conta de regras-de-imposto.md com valores em centavos inteiros.
# Uso: python -I conferir_exemplos.py
# Cada parâmetro vem da tabela parametros.csv (chave indicada no comentário).
import sys
from fractions import Fraction

sys.stdout.reconfigure(encoding="utf-8")


def arred(fr):
    """Arredonda uma fração de centavos para o centavo inteiro (meio para cima)."""
    fr = Fraction(fr)
    return int((fr * 2 + 1) // 2) if fr >= 0 else -int((-fr * 2 + 1) // 2)


def brl(c):
    """Formata centavos no padrão brasileiro."""
    s = "-" if c < 0 else ""
    c = abs(c)
    r, cen = divmod(c, 100)
    return f"{s}R$ {r:,}".replace(",", ".") + f",{cen:02d}"


def pct(fr, casas=4):
    v = float(Fraction(fr) * 100)
    return f"{v:.{casas}f}".replace(".", ",") + "%"


# ---------- Parâmetros (centavos e frações) ----------
# irpf_tabela_mensal_f1..f5 (Lei 11.482/2007, art. 1º, XII, redação da Lei 15.191/2025)
TABELA_MENSAL = [  # (limite superior da faixa em centavos ou None, alíquota, parcela a deduzir)
    (242880, Fraction(0), 0),
    (282665, Fraction(75, 1000), 18216),
    (375105, Fraction(15, 100), 39416),
    (466468, Fraction(225, 1000), 67549),
    (None, Fraction(275, 1000), 90873),
]
DESCONTO_SIMPLIFICADO = 60720          # irpf_desconto_simplificado_mensal
RED_LIMITE_TOTAL = 500000              # irpf_reducao_mensal_ate (até R$ 5.000,00)
RED_MAX = 31289                        # redução de até R$ 312,89
RED_LIMITE_TRANSICAO = 735000          # irpf_reducao_mensal_transicao (até R$ 7.350,00)
RED_A = 97862                          # R$ 978,62
RED_B = Fraction(133145, 1000000)      # 0,133145
INSS_CI = Fraction(20, 100)            # inss_ci_aliquota
INSS_TETO_2026 = 847555                # inss_teto_2026


def ir_tabela(base):
    for lim, aliq, ded in TABELA_MENSAL:
        if lim is None or base <= lim:
            return max(0, arred(base * aliq) - ded), aliq, ded
    raise ValueError


def reducao_mensal(rendimento, imposto):
    if rendimento <= RED_LIMITE_TOTAL:
        red = min(RED_MAX, imposto)
    elif rendimento <= RED_LIMITE_TRANSICAO:
        red = max(0, RED_A - arred(RED_B * rendimento))
    else:
        red = 0
    return min(red, imposto)


def autoteste_receita():
    print("== Autoteste com os exemplos oficiais da Receita (Lei 15.270/2025)")
    # Exemplo 4: salário R$ 6.000,00, dedução legal R$ 649,60 -> IRRF com redução R$ 382,88
    imp, _, _ = ir_tabela(600000 - 64960)
    red = reducao_mensal(600000, imp)
    print(f"Exemplo 4: imposto {brl(imp)} (oficial R$ 562,63), redução {brl(red)} (oficial R$ 179,75), "
          f"devido {brl(imp - red)} (oficial R$ 382,88)")
    assert (imp, red, imp - red) == (56263, 17975, 38288)
    # Exemplo 5: salário R$ 7.607,20, desconto simplificado -> R$ 1.016,27 sem redução
    imp, _, _ = ir_tabela(760720 - DESCONTO_SIMPLIFICADO)
    red = reducao_mensal(760720, imp)
    print(f"Exemplo 5: imposto {brl(imp)} (oficial R$ 1.016,27), redução {brl(red)} (oficial R$ 0,00)")
    assert (imp, red) == (101627, 0)
    print("Autoteste: confere.\n")


def exemplo_a_pf():
    print("== Exemplo A: pessoa física, parte pessoa física paga por alvará, sem retenção (carnê-leão)")
    total_ir = total_inss = 0
    for n in (1, 2):
        rec = 600000
        inss = arred(min(rec, INSS_TETO_2026) * INSS_CI)
        base = rec - DESCONTO_SIMPLIFICADO
        imp, aliq, ded = ir_tabela(base)
        red = reducao_mensal(rec, imp)
        ir = imp - red
        print(f"Parcela {n}: recebido {brl(rec)}")
        print(f"  INSS 20% de {brl(min(rec, INSS_TETO_2026))} = {brl(inss)}")
        print(f"  base do IR = {brl(rec)} - {brl(DESCONTO_SIMPLIFICADO)} = {brl(base)}")
        print(f"  IR tabela = {brl(base)} x {pct(aliq, 1)} - {brl(ded)} = {brl(imp)}")
        print(f"  redução = {brl(RED_A)} - 0,133145 x {brl(rec)} = {brl(red)}")
        print(f"  IR devido (carnê-leão) = {brl(imp)} - {brl(red)} = {brl(ir)}")
        total_ir += ir
        total_inss += inss
    liquido = 1200000 - total_ir - total_inss
    print(f"Total: IR {brl(total_ir)}, INSS {brl(total_inss)}, líquido antes do ISS fixo {brl(liquido)}")
    print(f"Peso sobre o honorário: {pct(Fraction(total_ir + total_inss, 1200000), 2)} do honorário bruto\n")
    return total_ir, total_inss, liquido


# Anexos III e V da LC 123/2006 (redação da LC 155/2016), 2a faixa
ANEXO = {
    "III": (Fraction(112, 1000), 936000),   # simples_anexo3_f2: 11,20%, PD R$ 9.360,00
    "V": (Fraction(18, 100), 450000),       # simples_anexo5_f2: 18,00%, PD R$ 4.500,00
}
FATOR_R_LIMITE = Fraction(28, 100)          # simples_fator_r_limite


def exemplo_b_simples(rbt12, fs12):
    r = Fraction(fs12, rbt12)
    anexo = "III" if r >= FATOR_R_LIMITE else "V"
    aliq, pd = ANEXO[anexo]
    efetiva = (rbt12 * aliq - pd) / rbt12
    print(f"== Exemplo B: Simples Nacional, RBT12 {brl(rbt12)}, folha FS12 {brl(fs12)}")
    print(f"  fator r = {brl(fs12)} / {brl(rbt12)} = {pct(r, 2)} -> Anexo {anexo}")
    print(f"  alíquota efetiva = ({brl(rbt12)} x {pct(aliq, 2)} - {brl(pd)}) / {brl(rbt12)} = {pct(efetiva)}")
    total = 0
    for n in (1, 2):
        das = arred(600000 * efetiva)
        total += das
        print(f"  Parcela {n}: DAS = {brl(600000)} x {pct(efetiva)} = {brl(das)}")
    print(f"  Total DAS {brl(total)}; líquido {brl(1200000 - total)}\n")
    return anexo, total


# Lucro presumido
PRES_IRPJ = Fraction(32, 100)   # lp_presuncao_irpj_servico
PRES_CSLL = Fraction(32, 100)   # lp_presuncao_csll_servico
IRPJ = Fraction(15, 100)        # lp_irpj_aliquota
ADIC = Fraction(10, 100)        # lp_irpj_adicional
ADIC_LIMITE_MES = 2000000       # R$ 20.000,00 por mês do período
CSLL = Fraction(9, 100)         # lp_csll_aliquota
PIS = Fraction(65, 10000)       # lp_pis_cumulativo
COFINS = Fraction(3, 100)       # lp_cofins_cumulativo
ISS_CRICIUMA_1709 = Fraction(3, 100)  # iss_criciuma_17_09
CBS_2026 = Fraction(9, 1000)    # cbs_teste_2026 (informativa)
IBS_2026 = Fraction(1, 1000)    # ibs_teste_2026 (informativa)


def exemplo_c_presumido():
    print("== Exemplo C: lucro presumido, uma parcela por trimestre, ISS de Criciúma 3%")
    total = 0
    for n in (1, 2):
        rec = 600000
        b_irpj = arred(rec * PRES_IRPJ)
        irpj = arred(b_irpj * IRPJ)
        adic = arred(max(0, b_irpj - 3 * ADIC_LIMITE_MES) * ADIC)
        b_csll = arred(rec * PRES_CSLL)
        csll = arred(b_csll * CSLL)
        pis = arred(rec * PIS)
        cof = arred(rec * COFINS)
        iss = arred(rec * ISS_CRICIUMA_1709)
        soma = irpj + adic + csll + pis + cof + iss
        total += soma
        print(f"Parcela {n} (trimestre {n}): receita {brl(rec)}")
        print(f"  IRPJ: base 32% = {brl(b_irpj)}; 15% = {brl(irpj)}; adicional 10% sobre o que passa de "
              f"{brl(3 * ADIC_LIMITE_MES)} = {brl(adic)}")
        print(f"  CSLL: base 32% = {brl(b_csll)}; 9% = {brl(csll)}")
        print(f"  PIS 0,65% = {brl(pis)}; Cofins 3% = {brl(cof)}; ISS 3% = {brl(iss)}")
        print(f"  Soma da parcela = {brl(soma)}")
        cbs, ibs = arred(rec * CBS_2026), arred(rec * IBS_2026)
        print(f"  Informativo 2026 (não recolhido se cumpridas as obrigações acessórias): "
              f"CBS 0,9% = {brl(cbs)}; IBS 0,1% = {brl(ibs)}")
    print(f"Total {brl(total)} ({pct(Fraction(total, 1200000), 2)} do honorário); líquido {brl(1200000 - total)}\n")
    return total


if __name__ == "__main__":
    autoteste_receita()
    a = exemplo_a_pf()
    b1 = exemplo_b_simples(24000000, 7200000)   # fator r 30%
    b2 = exemplo_b_simples(24000000, 4800000)   # fator r 20%
    c = exemplo_c_presumido()
    # valores esperados no texto do documento
    assert a == (78908, 240000, 881092), a
    assert b1 == ("III", 87600), b1
    assert b2 == ("V", 193500), b2
    assert c == 171960, c
    print("Resultado igual ao do documento: confere.")
