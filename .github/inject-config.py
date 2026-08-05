#!/usr/bin/env python3
"""Injeta a configuração do Firebase no index.html a partir do secret
FIREBASE_CONFIG. Roda no GitHub Actions, antes de publicar.
Sem o secret, o app é publicado em modo local (só funciona no aparelho)."""
import json, os, pathlib, sys

INICIO, FIM = "/* ESCALA_CONFIG_START */", "/* ESCALA_CONFIG_END */"
bruto = (os.environ.get("FIREBASE_CONFIG") or "").strip()
arq = pathlib.Path("index.html")

if not bruto:
    print("::warning::FIREBASE_CONFIG vazio — publicando sem servidor (modo local).")
    sys.exit(0)

try:
    cfg = json.loads(bruto)
except json.JSONDecodeError as e:
    sys.exit(f"::error::FIREBASE_CONFIG não é JSON válido: {e}")

faltando = [k for k in ("apiKey", "projectId") if not cfg.get(k)]
if faltando:
    sys.exit("::error::FIREBASE_CONFIG sem os campos: " + ", ".join(faltando))
cfg.setdefault("authDomain", cfg["projectId"] + ".firebaseapp.com")

html = arq.read_text(encoding="utf-8")
if INICIO not in html or FIM not in html:
    sys.exit("::error::marcadores ESCALA_CONFIG não encontrados no index.html")

bloco = INICIO + "\nwindow.ESCALA_FIREBASE = " + json.dumps(cfg, indent=2, ensure_ascii=False) + ";\n" + FIM
i, j = html.index(INICIO), html.index(FIM) + len(FIM)
arq.write_text(html[:i] + bloco + html[j:], encoding="utf-8")
print("Configuração injetada. Projeto:", cfg["projectId"])
