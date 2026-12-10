"""Roda cada t*.py num ambiente novo: servidor estatico, Chrome headless e perfil descartavel, em portas livres."""
import os, subprocess, sys, time
from pathlib import Path
import lib as E

ARQS = ['t1_dados.py', 't2_agenda.py', 't3_ui.py', 't4_sw.py', 't5_atualizacao.py', 't6_estorno.py', 't7_qa_estorno.py', 't8_migracao_v020.py', 't9_reteste_rev_parsemoney.py', 't10_v040.py', 't11_migracao_v030.py', 't12_qa_v040.py', 't13_v050.py', 't14_seguranca.py', 't15_qa_v050.py', 't16_prof_v050.py', 't17_auditoria_negocio_seguranca.py', 't18_importacao_planilhas.py', 't19_primeiro_acesso_pin_modal.py', 't20_ambientes_mesma_origem.py', 't21_teclado_pin.py']

def main():
    sel = sys.argv[1:] or ARQS
    aqui = Path(__file__).resolve().parent
    falhas = []
    for a in sel:
        print(f'\n===== {a} =====', flush=True)
        parar, pa, pc = E.subir_ambiente(aqui.parent)
        env = dict(os.environ, ZION_PORTA_APP=str(pa), ZION_PORTA_CDP=str(pc), ZION_APP=str(aqui.parent), PYTHONPATH=str(aqui))
        t0 = time.time()
        try:
            r = subprocess.run([sys.executable, str(aqui / a)], env=env, timeout=600, cwd=str(aqui))
            rc = r.returncode
        except subprocess.TimeoutExpired:
            print('TIMEOUT'); rc = 124
        finally:
            parar()
        print(f'----- {a}: {"OK" if rc == 0 else "FALHOU (rc=%d)" % rc} em {time.time()-t0:.0f}s', flush=True)
        if rc: falhas.append(a)
    print('\nRESULTADO:', 'tudo verde' if not falhas else 'falhas em ' + ', '.join(falhas))
    sys.exit(1 if falhas else 0)

main()
