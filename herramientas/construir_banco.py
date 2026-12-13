"""
Verifica las preguntas transcritas de un área y arma su banco para la app.

Uso:
    python herramientas/construir_banco.py basica-matematica
    python herramientas/construir_banco.py --todas

Lee   datos-fuente/<id>/meta.json   y   datos-fuente/<id>/<año>.json
Escribe src/data/bancos/<id>.json  y actualiza  src/data/bancos/indice.json

Si algo no cuadra (clave distinta a la oficial, preguntas faltantes o repetidas,
alternativas incompletas) muestra el error y NO escribe nada.
"""
import json
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
FUENTE = RAIZ / "datos-fuente"
BANCOS = RAIZ / "src" / "data" / "bancos"


def leer(p: Path):
    return json.loads(p.read_text(encoding="utf-8"))


def clave_oficial(texto: str) -> dict[int, str]:
    t = texto.replace(",", " ").split()
    return {int(t[i]): t[i + 1].upper() for i in range(0, len(t) - 1, 2)}


def cargar_area(area_id: str):
    carpeta = FUENTE / area_id
    meta = leer(carpeta / "meta.json")
    años = {int(p.stem): leer(p) for p in carpeta.glob("[0-9][0-9][0-9][0-9].json")}
    resueltos: dict[int, dict[int, dict]] = {}

    def resolver(año: int, pila=()) -> dict[int, dict]:
        if año in resueltos:
            return resueltos[año]
        if año in pila:
            raise ValueError(f"referencias circulares entre años: {pila}")
        d = años[año]
        pre = {q["n"]: dict(q, origen=f"{año}-{q['n']}") for q in d.get("preguntas", [])}
        for n, ref in d.get("compartidas", {}).items():
            a, m = map(int, ref.split("-"))
            if a not in años:
                raise ValueError(f"{año}: la compartida {n} apunta a {a}, que no existe")
            base = resolver(a, pila + (año,))
            if m not in base:
                raise ValueError(f"{año}: la compartida {n} apunta a {ref}, que no está transcrita")
            pre[int(n)] = dict(base[m], n=int(n))
        resueltos[año] = pre
        return pre

    for año in años:
        resolver(año)
    return meta, años, resueltos


def verificar(area_id: str) -> tuple[dict, list[str]]:
    meta, años, resueltos = cargar_area(area_id)
    errores, resumen = [], []
    for año in sorted(años):
        d, pre = años[año], resueltos[año]
        clave = clave_oficial(d["clave_oficial"])
        total = d["total_cuadernillo"]
        pend = d.get("pendientes", [])
        if len(clave) != total:
            errores.append(f"{año}: la clave oficial tiene {len(clave)} respuestas y el cuadernillo {total}")
        cubiertas = sorted(list(pre) + pend)
        if cubiertas != list(range(1, total + 1)):
            faltan = sorted(set(range(1, total + 1)) - set(cubiertas))
            dobles = sorted({n for n in cubiertas if cubiertas.count(n) > 1})
            errores.append(f"{año}: preguntas sin incluir ni marcar pendientes {faltan}; duplicadas {dobles}")
        for n, q in sorted(pre.items()):
            if len(q.get("opts", [])) != 4 or any(not o.strip() for o in q["opts"]):
                errores.append(f"{año} #{n}: no tiene 4 alternativas completas")
            if not q.get("q", "").strip():
                errores.append(f"{año} #{n}: enunciado vacío")
            if q.get("answer") != clave.get(n):
                errores.append(f"{año} #{n}: answer={q.get('answer')} pero la clave oficial dice {clave.get(n)}")
            if not q.get("area"):
                errores.append(f"{año} #{n}: falta 'area' (eje temático)")
        resumen.append(f"  {año}: {len(pre)}/{total} incluidas, {len(pend)} pendientes")
    print(f"\n{meta['nombre']} ({meta['nivel']})")
    print("\n".join(resumen))
    return meta, errores


def construir(area_id: str) -> bool:
    meta, errores = verificar(area_id)
    if errores:
        print(f"\n✗ {len(errores)} problema(s); no se escribió el banco:")
        for e in errores:
            print("   -", e)
        return False
    _, años, resueltos = cargar_area(area_id)
    banco = {
        "id": area_id,
        "nivel": meta["nivel"],
        "nombre": meta["nombre"],
        "fuente": meta.get("fuente", "Instrumentos ECEP del CPEIP con sus claves oficiales"),
        "años": {
            str(a): {
                "total_cuadernillo": años[a]["total_cuadernillo"],
                "pendientes_por_imagen": años[a].get("pendientes", []),
                "preguntas": [resueltos[a][n] for n in sorted(resueltos[a])],
            }
            for a in sorted(años)
        },
    }
    distintas = len({q["origen"] for a in banco["años"].values() for q in a["preguntas"]})
    BANCOS.mkdir(parents=True, exist_ok=True)
    (BANCOS / f"{area_id}.json").write_text(json.dumps(banco, ensure_ascii=False), encoding="utf-8")

    indice_p = BANCOS / "indice.json"
    indice = leer(indice_p) if indice_p.exists() else []
    indice = [x for x in indice if x["id"] != area_id]
    rango = f"{min(años)}–{max(años)}" if len(años) > 1 else str(min(años))
    indice.append({"id": area_id, "nivel": meta["nivel"], "nombre": meta["nombre"], "preguntas": distintas, "años": rango})
    indice.sort(key=lambda x: (x["nivel"], x["nombre"]))
    indice_p.write_text(json.dumps(indice, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"\n✓ Banco listo: {distintas} preguntas distintas → src/data/bancos/{area_id}.json")
    return True


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    ids = [p.name for p in sorted(FUENTE.iterdir()) if (p / "meta.json").exists()] if sys.argv[1] == "--todas" else [sys.argv[1]]
    ok = all([construir(i) for i in ids])
    sys.exit(0 if ok else 1)
