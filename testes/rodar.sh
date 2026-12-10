#!/usr/bin/env bash
# Comando unico: ./testes/rodar.sh [t1_dados.py t4_sw.py ...]   (sem argumento roda tudo)
# Sobe servidor e Chrome headless em portas livres, com perfil descartavel. Nada fica instalado nem gravado fora de testes/saida.
set -euo pipefail
cd "$(dirname "$0")"
command -v python3 >/dev/null || { echo "python3 nao encontrado"; exit 2; }
python3 -c "import websockets" 2>/dev/null || { echo "falta o pacote python 'websockets' (pip install websockets)"; exit 2; }
# unitarios primeiro (rapidos, sem navegador): se falharem, nem sobe o Chrome
if [ -d unit ] && command -v node >/dev/null; then
  node --test unit/ || exit $?
fi
exec python3 runner.py "$@"
