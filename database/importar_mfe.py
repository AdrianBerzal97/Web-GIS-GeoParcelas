"""Sin opciones solo valida los cuatro GeoJSON locales."""
import argparse
from collections import Counter
from getpass import getpass, GetPassWarning
import json
from pathlib import Path
import warnings

from shapely.geometry import shape, MultiPolygon
from shapely.validation import explain_validity

BASE = Path(__file__).resolve().parent
FUENTES = {
    "Madrid_zonas": {"Tielmes": 233, "Piñuecar": 182, "Colmenar Viejo": 96},
    "salamanca_zona": {"Cipérez (Salamanca)": 90},
    "avila_zona": {"Urraca-Miguel (Ávila)": 61},
    "caceres_zona": {"Jarilla (Cáceres)": 145},
}
CRS84 = {"type": "name", "properties": {"name": "urn:ogc:def:crs:OGC:1.3:CRS84"}}


def leer():
    claves = set()
    lotes = []
    for origen, esperado in FUENTES.items():
        ruta = BASE.parent / "datos" / f"MFE_{origen}_estudio.geojson"
        texto = ruta.read_text(encoding="utf-8-sig")
        datos = json.loads(texto)
        madrid = origen == "Madrid_zonas"
        if datos["type"] != "FeatureCollection" or datos.get("crs") != (CRS84 if madrid else None):
            raise ValueError(f"Formato o CRS inesperado en {ruta.name}")
        campos = (("Poligon", "UsoMFE", "Especie1", "FCCARB") if madrid else
                  ("poligon", "descr_clamfe", "nom_sp1", "nm_fccarb"))
        zonas = Counter()
        for i, f in enumerate(datos["features"], 1):
            p = f["properties"]
            zona = p["zona_estudio"]
            pol, uso, especie, fcc = (p[k] for k in campos)
            clave = zona, pol
            if clave in claves or type(pol) is not int or zona not in esperado:
                raise ValueError(f"Clave inesperada o repetida en {ruta.name}, fila {i}: {clave}")
            claves.add(clave)
            zonas[zona] += 1
            if (len(uso or "") > 100 or len(especie or "") > 150 or
                    (fcc is not None and type(fcc) not in (int, float))):
                raise ValueError(f"Atributos incompatibles en {clave}")
            g = f["geometry"]
            if g["type"] not in ("Polygon", "MultiPolygon") or "crs" in g or "crs" in f:
                raise ValueError(f"Geometría o CRS inesperado en {clave}")
            partes = [g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]
            for parte in partes:
                if not parte:
                    raise ValueError(f"Parte vacía en {clave}")
                for anillo in parte:
                    if len(anillo) < 4 or anillo[0] != anillo[-1]:
                        raise ValueError(f"Anillo incompleto en {clave}")
                    if any(not (-180 <= x <= 180 and -90 <= y <= 90) for x, y in anillo):
                        raise ValueError(f"Longitud o latitud fuera de rango en {clave}")
            geom = MultiPolygon([shape({"type": "Polygon", "coordinates": a}) for a in partes])
            if geom.is_empty or not geom.is_valid:
                raise ValueError(f"{clave}: {explain_validity(geom)}")
        if zonas != esperado:
            raise ValueError(f"{ruta.name}: {zonas} frente a {esperado}")
        print(ruta.name, sum(zonas.values()), dict(zonas))
        lotes.append((texto, *campos))
    print(len(claves), "fragmentos válidos y claves únicas")
    return lotes


# PostgreSQL lee el texto original para evitar redondear números de properties en Python.
LOTE = """
WITH fuente AS (
    SELECT f->'properties' AS a, f->'geometry' AS g
    FROM jsonb_array_elements(%s::jsonb->'features') AS f
), lote AS (
    SELECT a->>'zona_estudio' AS zona, a->>%s::text AS pol,
           a->>%s::text AS uso, a->>%s::text AS especie, (a->>%s::text)::float8 AS fcc, a,
           ST_Multi(ST_GeomFromGeoJSON(g::text)) AS geom
    FROM fuente
)
"""
COINCIDE = """
    m.zona = l.zona AND COALESCE(m.atributos->>'Poligon', m.atributos->>'poligon') = l.pol
"""
INSERTAR = LOTE + """
INSERT INTO public.mfe (zona, uso_forestal, especie, fccarb, atributos, geom)
SELECT zona, uso, especie, fcc, a, geom FROM lote l
WHERE NOT EXISTS (SELECT FROM public.mfe m WHERE """ + COINCIDE + ")"

REVISAR = LOTE + """
SELECT l.zona, l.pol FROM lote l LEFT JOIN public.mfe m ON """ + COINCIDE + """
GROUP BY l.zona, l.pol
HAVING count(m.id) <> 1 OR bool_and(
    m.atributos = l.a AND m.uso_forestal IS NOT DISTINCT FROM l.uso
    AND m.especie IS NOT DISTINCT FROM l.especie AND m.fccarb IS NOT DISTINCT FROM l.fcc
    AND ST_SRID(m.geom) = 4326 AND GeometryType(m.geom) = 'MULTIPOLYGON'
    AND NOT ST_IsEmpty(m.geom) AND ST_IsValid(m.geom)
    AND ST_AsEWKB(m.geom) = ST_AsEWKB(l.geom)
) IS NOT TRUE
"""


def ejecutar(lotes, importar):
    import psycopg

    with warnings.catch_warnings():
        warnings.simplefilter("error", GetPassWarning)
        clave = getpass("Contraseña local de postgres: ")
    if not clave:
        raise ValueError("Contraseña vacía")
    total = 0
    with psycopg.connect(host="localhost", port=5432, user="postgres",
                         dbname="Geoparcelas_Estudios", password=clave) as db:
        if importar:
            db.execute("LOCK TABLE public.mfe IN SHARE ROW EXCLUSIVE MODE")
        else:
            db.execute("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY")
        for lote in lotes:
            if importar:
                total += db.execute(INSERTAR, lote).rowcount
            errores = db.execute(REVISAR, lote).fetchall()
            if errores:
                raise ValueError(f"Claves ausentes, duplicadas o diferentes: {errores[:5]}")
        if not importar:
            sql = (BASE / "comprobar_mfe.sql").read_text(encoding="utf-8")
            for consulta in sql.split(";"):
                if consulta.strip():
                    cur = db.execute(consulta)
                    print(*(c.name for c in cur.description), sep=" | ")
                    for fila in cur:
                        print(*fila, sep=" | ")
    print(f"807 fragmentos comprobados. Filas añadidas: {total}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    modo = parser.add_mutually_exclusive_group()
    modo.add_argument("--importar", action="store_true", help="Insertar los fragmentos ausentes")
    modo.add_argument("--comprobar", action="store_true", help="Consultar en modo de solo lectura")
    args = parser.parse_args()
    lotes = leer()
    if args.importar or args.comprobar:
        ejecutar(lotes, args.importar)
