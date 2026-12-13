"""
Extrae el texto de todas las pruebas y claves de una carpeta.

Uso:
    python herramientas/extraer.py "pruebas-fuente/02 - Educación Básica/Lenguaje y Comunicación"

Por cada archivo crea, junto a él, un .txt con el texto:
  - PDF con texto      -> texto directo (rápido)
  - PDF escaneado      -> OCR en español con Tesseract (lento, ~5 s por página)
  - .xlsx / .docx      -> texto de celdas o párrafos (suelen ser claves)
Además guarda las páginas como imagen en <archivo>_paginas/ para poder recortar figuras.

Requisitos (una vez):
    pip install pymupdf pytesseract openpyxl python-docx
    + Tesseract OCR con idioma español (ver AGENTS.md)
"""
import sys
from pathlib import Path

import pymupdf

MIN_CARACTERES_POR_PAGINA = 200  # menos que esto = página escaneada o vectorizada


def texto_pdf(ruta: Path, guardar_paginas: bool = True) -> tuple[str, int]:
    doc = pymupdf.open(ruta)
    partes, ocr = [], 0
    carpeta_img = ruta.with_name(ruta.stem + "_paginas")
    for i, pagina in enumerate(doc, 1):
        texto = pagina.get_text()
        if guardar_paginas:
            carpeta_img.mkdir(exist_ok=True)
            pagina.get_pixmap(dpi=110).save(carpeta_img / f"p{i:02d}.png")
        if len(texto.strip()) < MIN_CARACTERES_POR_PAGINA:
            import pytesseract
            from PIL import Image

            pix = pagina.get_pixmap(dpi=250, colorspace=pymupdf.csGRAY)
            img = Image.frombytes("L", (pix.width, pix.height), pix.samples)
            texto_ocr = pytesseract.image_to_string(img, lang="spa", config="--psm 4")
            if len(texto_ocr.strip()) > len(texto.strip()):
                texto, ocr = texto_ocr, ocr + 1
        partes.append(f"\n===== PÁGINA {i} =====\n{texto}")
    return "".join(partes), ocr


def texto_xlsx(ruta: Path) -> str:
    import openpyxl

    libro = openpyxl.load_workbook(ruta, data_only=True)
    filas = []
    for hoja in libro.worksheets:
        for fila in hoja.iter_rows(values_only=True):
            celdas = [str(c) for c in fila if c is not None]
            if celdas:
                filas.append(" | ".join(celdas))
    return "\n".join(filas)


def texto_docx(ruta: Path) -> str:
    import docx

    d = docx.Document(ruta)
    lineas = [p.text for p in d.paragraphs]
    for tabla in d.tables:
        for fila in tabla.rows:
            lineas.append(" | ".join(c.text for c in fila.cells))
    return "\n".join(lineas)


def main(carpeta: str) -> None:
    base = Path(carpeta)
    archivos = sorted(p for p in base.rglob("*") if p.suffix.lower() in (".pdf", ".xlsx", ".docx"))
    if not archivos:
        sys.exit(f"No hay PDF, XLSX ni DOCX en {base}")
    for ruta in archivos:
        salida = ruta.with_suffix(ruta.suffix + ".txt")
        if salida.exists():
            print(f"  ya extraído: {ruta.name}")
            continue
        ext = ruta.suffix.lower()
        if ext == ".pdf":
            texto, ocr = texto_pdf(ruta)
            nota = f" ({ocr} páginas con OCR)" if ocr else ""
        elif ext == ".xlsx":
            texto, nota = texto_xlsx(ruta), ""
        else:
            texto, nota = texto_docx(ruta), ""
        salida.write_text(texto, encoding="utf-8")
        print(f"  {ruta.name}: {len(texto):,} caracteres{nota}")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
