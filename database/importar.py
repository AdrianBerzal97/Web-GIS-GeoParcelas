"""Importación local. Sin --importar solo se leen los GeoJSON."""
import argparse
import getpass
import json
from pathlib import Path
import sys
import warnings

DATOS = Path(__file__).resolve().parents[1] / "datos"
FUENTES = {
    "cuadriculas_estudio.geojson": ("SIMPAST", {
        "Tielmes", "Colmenar Viejo", "Piñuecar"}),
    "cuadriculas_estudio_incendio.geojson": ("Incendios", {
        "Cipérez (Salamanca)", "Urraca-Miguel (Ávila)", "Jarilla (Cáceres)"}),
}


def leer():
    zonas = []
    for archivo, (proyecto, esperados) in FUENTES.items():
        datos = json.loads((DATOS / archivo).read_text(encoding="utf-8-sig"))
        if datos["type"] != "FeatureCollection" or "crs" in datos:
            raise ValueError(f"Revisar formato o CRS de {archivo}")
        pendientes = esperados.copy()
        for f in datos["features"]:
            nombre = f["properties"]["nombre_zona"]
            g = f["geometry"]
            if nombre not in pendientes or g["type"] != "Polygon" or not g["coordinates"]:
                raise ValueError(f"Zona inesperada, repetida o sin polígono: {nombre}")
            pendientes.remove(nombre)
            for anillo in g["coordinates"]:
                if len(anillo) < 4 or anillo[0] != anillo[-1]:
                    raise ValueError(f"Anillo incompleto en {nombre}")
                for x, y in anillo:
                    if not (-180 <= x <= 180 and -90 <= y <= 90):
                        raise ValueError(f"Coordenadas fuera de rango en {nombre}")
            zonas.append((nombre, proyecto, json.dumps(g, allow_nan=False)))
        if pendientes:
            raise ValueError(f"Faltan zonas: {pendientes}")
    return zonas


def importar(zonas):
    import psycopg

    if not sys.stdin.isatty():
        raise RuntimeError("Ejecuta desde una terminal interactiva.")
    with warnings.catch_warnings():
        warnings.simplefilter("error", getpass.GetPassWarning)
        clave = getpass.getpass("Contraseña local de postgres: ")
    if not clave:
        raise ValueError("Contraseña vacía")

    nuevas = 0
    with psycopg.connect(host="localhost", port=5432, dbname="Geoparcelas_Estudios",
                         user="postgres", password=clave, connect_timeout=8) as db:
        db.execute("SET LOCAL lock_timeout = '5s'")
        db.execute("LOCK TABLE public.zonas_estudio IN SHARE ROW EXCLUSIVE MODE")
        db.execute("""
            CREATE TEMP TABLE lote_zonas (
                nombre text, proyecto text,
                geom geometry(MultiPolygon,4326) NOT NULL
                    CHECK (ST_IsValid(geom) AND NOT ST_IsEmpty(geom)),
                PRIMARY KEY (nombre, proyecto)
            ) ON COMMIT DROP
        """)
        for nombre, proyecto, geo in zonas:
            db.execute("""
                INSERT INTO lote_zonas VALUES
                (%s, %s, ST_Multi(ST_SetSRID(ST_GeomFromGeoJSON(%s::text),4326)))
            """, (nombre, proyecto, geo))

        nuevas = db.execute("""
            INSERT INTO public.zonas_estudio (nombre, proyecto, geom)
            SELECT l.nombre, l.proyecto, l.geom FROM lote_zonas l
            WHERE NOT EXISTS (
                SELECT 1 FROM public.zonas_estudio z
                WHERE z.nombre = l.nombre AND z.proyecto = l.proyecto
            )
        """).rowcount
        # Comprobar también las filas que ya existían antes de confirmar.
        filas = db.execute("""
            SELECT l.nombre, count(z.nombre),
                   bool_and(CASE WHEN ST_SRID(z.geom) = 4326
                                AND GeometryType(z.geom) = 'MULTIPOLYGON'
                                AND ST_IsValid(z.geom) AND NOT ST_IsEmpty(z.geom)
                           THEN ST_Equals(z.geom, l.geom) ELSE false END)
            FROM lote_zonas l LEFT JOIN public.zonas_estudio z USING (nombre, proyecto)
            GROUP BY l.nombre, l.proyecto
        """).fetchall()
        for nombre, cantidad, coincide in filas:
            if cantidad != 1 or not coincide:
                raise ValueError(f"Revisar duplicados o geometría de {nombre}")
    print(f"Seis zonas verificadas. Nuevas: {nuevas}. Existentes: {6 - nuevas}.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--importar", action="store_true", help="Escribir en PostGIS local")
    args = parser.parse_args()
    zonas = leer()
    for nombre, proyecto, _ in zonas:
        print(proyecto, nombre, sep=" | ")
    if args.importar:
        importar(zonas)
    else:
        print("Seis polígonos leídos sin conexión. Validación PostGIS pendiente.")
