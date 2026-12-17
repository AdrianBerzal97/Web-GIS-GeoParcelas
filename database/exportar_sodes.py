"""Exportación mínima, reproducible y de solo lectura para el visor."""
import argparse
from getpass import getpass, GetPassWarning
from hashlib import sha256
import json
from math import isfinite
from pathlib import Path
import re
from tempfile import NamedTemporaryFile
import warnings

DESTINO = Path(__file__).resolve().parents[1] / "datos/sodes/perfiles.geojson"
CAPA = "SODES"
# Revisión explícita de los 50 registros. No ampliar al cambiar la base.
HUELLA = "32b8aff961808161eddfa87679b2e41c6a28495e87dc01f67272669abc987b37"
SQL = """
SELECT codigo, localidad, ST_X(geom), ST_Y(geom),
       ST_SRID(geom)=4326 AND ST_GeometryType(geom)='ST_Point'
       AND ST_NDims(geom)=2 AND ST_IsValid(geom) AND NOT ST_IsEmpty(geom)
       AND abs(ST_X(geom)-longitud)<0.000001 AND abs(ST_Y(geom)-latitud)<0.000001
FROM sodes.perfiles ORDER BY codigo
"""


def exigir(condicion):
    if not condicion:
        raise ValueError("Lote SODES distinto del autorizado. Revisa campos, coordenadas y códigos.")


def construir(filas):
    features = []
    for codigo, localidad, lon, lat, correcta in filas:
        exigir(correcta is True)
        features.append({"type": "Feature", "properties": {
            "codigo": codigo, "localidad": localidad, "capa": CAPA},
            "geometry": {"type": "Point", "coordinates": [lon, lat]}})
    features.sort(key=lambda f: f["properties"]["codigo"])
    return {"type": "FeatureCollection", "features": features}


def validar(datos):
    exigir(set(datos) == {"type", "features"} and datos["type"] == "FeatureCollection")
    codigos = set()
    este = 0
    exigir(len(datos["features"]) == 50)
    for f in datos["features"]:
        exigir(set(f) == {"type", "geometry", "properties"} and f["type"] == "Feature")
        g, p = f["geometry"], f["properties"]
        exigir(set(p) == {"codigo", "localidad", "capa"} and p["capa"] == CAPA)
        exigir(isinstance(p["codigo"], str) and re.fullmatch(r"[A-Z]{1,2}\d{3}", p["codigo"]))
        exigir(isinstance(p["localidad"], str) and p["localidad"].strip())
        exigir(p["codigo"] not in codigos)
        codigos.add(p["codigo"])
        exigir(set(g) == {"type", "coordinates"} and g["type"] == "Point")
        exigir(isinstance(g["coordinates"], list) and len(g["coordinates"]) == 2)
        lon, lat = g["coordinates"]
        exigir(all(type(v) in (float, int) and isfinite(v) for v in (lon, lat)))
        exigir(-6 <= lon <= 3 and 40 <= lat <= 44)
        este += lon > 0
    exigir(este == 21)
    contenido = (json.dumps(datos, ensure_ascii=False, separators=(",", ":"), sort_keys=True,
                            allow_nan=False) + "\n").encode("utf-8")
    exigir(sha256(contenido).hexdigest() == HUELLA)
    return contenido


def escribir(datos):
    contenido = validar(datos)
    DESTINO.parent.mkdir(exist_ok=True)
    with NamedTemporaryFile(dir=DESTINO.parent, delete=False) as f:
        f.write(contenido)
    Path(f.name).replace(DESTINO)


def exportar():
    import psycopg
    with warnings.catch_warnings():
        warnings.simplefilter("error", GetPassWarning)
        clave = getpass("Contraseña local de postgres: ")
    if not clave:
        raise ValueError("Contraseña vacía")
    with psycopg.connect(host="localhost", hostaddr="127.0.0.1", port=5432, user="postgres",
                         dbname="Geoparcelas_Estudios", password=clave, connect_timeout=5,
                         options="-c default_transaction_read_only=on") as db:
        db.execute("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY")
        datos = construir(db.execute(SQL).fetchall())
    escribir(datos)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--exportar", action="store_true", help="Leer PostGIS y generar el GeoJSON aprobado")
    if parser.parse_args().exportar:
        exportar()
    texto = DESTINO.read_text(encoding="utf-8")
    exigir(validar(json.loads(texto)) == texto.encode("utf-8"))
    print("SODES: 50 puntos autorizados, 21 al este del huso 30. Contenido verificado.")
