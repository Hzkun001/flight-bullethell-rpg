#!/usr/bin/env python3
"""Export the current Word manuscript to HTML so both formats stay aligned."""

from pathlib import Path
import subprocess


ROOT = Path(__file__).resolve().parent
DOCS = ROOT / "docs"
SOURCE = DOCS / "Artikel_Jurnal_Algoritma_CCD_BulletHell.docx"

subprocess.run(
    ["libreoffice", "--headless", "--convert-to", "html", "--outdir", str(DOCS), str(SOURCE)],
    cwd=ROOT,
    check=True,
)
