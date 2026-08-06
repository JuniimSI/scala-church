#!/usr/bin/env python3
"""Reconstrói o index.html a partir dos módulos em src/.

Concatena src/*.js (a ordem alfabética é a ordem de carregamento) em app.js
e substitui o ÚLTIMO bloco <script> inline do index.html — o do app.
O bloco de configuração do Firebase (ESCALA_CONFIG) fica intacto.

Uso:  py -3 build.py   (Windows)   |   python3 build.py   (Linux/Mac)
"""
import glob
import sys

files = sorted(glob.glob("src/*.js"))
if not files:
    sys.exit("erro: nenhum arquivo em src/*.js")

js = "".join(open(f, encoding="utf-8").read() for f in files)
if not js.endswith("\n"):
    js += "\n"

open("app.js", "w", encoding="utf-8", newline="\n").write(js)

s = open("index.html", encoding="utf-8").read()
start = s.rindex("<script>\n") + len("<script>\n")
end = s.rindex("</script>")
open("index.html", "w", encoding="utf-8", newline="\n").write(s[:start] + js + s[end:])

print(f"OK: {len(files)} modulos -> app.js ({len(js):,} chars) -> index.html")
