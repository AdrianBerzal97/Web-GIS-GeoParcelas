"""Ensayo local por defecto. --importar escribe, --comprobar solo consulta."""
import argparse
from getpass import getpass, GetPassWarning
from itertools import batched
import json
import logging
from pathlib import Path
import warnings

from fuentes import CLAVE, catalogo, exigir, teselas, vector

CLAVES = {"sigpac": CLAVE, "incendios_effis": ["id_effis"],
          "raster_catalogo": ["fuente"], "raster_teselas": ["fuente", "col_px", "fila_px"]}
BASE = Path(__file__).parent


def consultas(tabla, columnas):
    # Identificadores fijos del programa. Los datos se envían como un solo parámetro.
    claves = ", ".join(CLAVES[tabla])
    campos = ", ".join(columnas)
    expresion = "v"
    if "atributos" in columnas:
        expresion = "(v - 'original') || jsonb_build_object('atributos', v->'original'->'properties')"
        if tabla == "sigpac":
            expresion += """ || jsonb_build_object('superficie_origen',
                           (v->'original'->'properties')->(v->>'campo_superficie'))"""
    lote = f"""WITH lote AS (
        SELECT p.* FROM jsonb_array_elements(%s::jsonb) AS datos(v)
        CROSS JOIN LATERAL jsonb_populate_record(NULL::public.{tabla}, {expresion}) AS p
    ) """
    insertar = lote + f"""INSERT INTO public.{tabla} ({campos})
        SELECT {campos} FROM lote ON CONFLICT ({claves}) DO NOTHING"""

    def valor(alias, campo):
        col = f"{alias}.{campo}"
        if campo in ("geom", "geom_original"):
            return f"ST_AsEWKB({col})"
        if campo == "rast":
            return f"ST_AsBinary({col})"
        return col

    iguales = " AND ".join(f"{valor('d', c)} IS NOT DISTINCT FROM {valor('l', c)}"
                           for c in columnas)
    if "geom" in columnas:
        srid = 25830 if tabla == "raster_catalogo" else 4326
        iguales += f" AND ST_SRID(d.geom)={srid} AND NOT ST_IsEmpty(d.geom) AND ST_IsValid(d.geom)"
    verificar = lote + f"""SELECT count(*) FROM lote l
        JOIN public.{tabla} d USING ({claves}) WHERE {iguales}"""
    return insertar, verificar


def procesar(db, escribir, tabla, filas):
    total = nuevas = 0
    for grupo in batched(filas, 8 if tabla == "raster_teselas" else 200):
        columnas = list(grupo[0][0])
        if grupo[0][1] is not None:
            columnas.append("atributos")
            if tabla == "sigpac":
                columnas.append("superficie_origen")
        insertar, verificar = consultas(tabla, columnas)
        objetos = []
        for fila, original in grupo:
            texto = json.dumps(fila, allow_nan=False)
            if original is not None:
                texto = texto[:-1] + ',"original":' + original + '}'
            objetos.append(texto)
        parametros = ("[" + ",".join(objetos) + "]",)
        if db is not None:
            if escribir:
                nuevas += db.execute(insertar, parametros).rowcount
            n = db.execute(verificar, parametros).fetchone()[0]
            exigir(n == len(grupo), f"{tabla}: discrepancia en filas {total+1} a {total+len(grupo)}")
        total += len(grupo)
    print(tabla, "leídas:", total, "inserciones pendientes de confirmar:" if escribir else "", nuevas if escribir else "")
    return total


def ejecutar(args, db=None):
    if args.conjunto in ("todo", "sigpac"):
        procesar(db, args.importar, "sigpac", vector("sigpac"))
    if args.conjunto in ("todo", "effis"):
        procesar(db, args.importar, "incendios_effis", vector("effis"))
    if args.conjunto in ("todo", "raster"):
        fichas = list(catalogo(args.elevacion))
        procesar(db, args.importar, "raster_catalogo", ((m, None) for m in fichas))
        if args.teselas:
            filas = ((t, None) for m in fichas for t in teselas(m, args.raster2pgsql))
            procesar(db, args.importar, "raster_teselas", filas)
            if db is not None:
                for m in fichas:
                    n = db.execute("SELECT count(*) FROM public.raster_teselas WHERE fuente=%s",
                                   (m["fuente"],)).fetchone()[0]
                    exigir(n == ((m["ancho"]+255)//256)*((m["alto"]+255)//256), m["fuente"])
    if args.conjunto == "todo":
        import importar
        import importar_mfe
        zonas = importar.leer()
        lotes = importar_mfe.leer()
        if db is not None:
            for nombre, proyecto, geo in zonas:
                n = db.execute("""SELECT count(*) FROM public.zonas_estudio
                    WHERE nombre=%s AND proyecto=%s AND ST_SRID(geom)=4326
                    AND ST_IsValid(geom) AND NOT ST_IsEmpty(geom)
                    AND ST_Equals(geom, ST_GeomFromGeoJSON(%s::text))""",
                               (nombre, proyecto, geo)).fetchone()[0]
                exigir(n == 1, nombre)
            for lote in lotes:
                exigir(not db.execute(importar_mfe.REVISAR, lote).fetchall(), "Revisar MFE")
            for tabla, esperado in [("zonas_estudio", 6), ("mfe", 807), ("sigpac", 12944),
                                    ("incendios_effis", 3)]:
                n = db.execute(f"SELECT count(*) FROM public.{tabla}").fetchone()[0]
                exigir(n == esperado, f"{tabla}: {n} filas frente a {esperado}. Revisar filas adicionales.")
            for consulta in (BASE / "03_comprobar.sql").read_text(encoding="utf8").split(";"):
                if consulta.strip():
                    cur = db.execute(consulta)
                    print(*(c.name for c in cur.description), sep=" | ")
                    for fila in cur:
                        print(*fila, sep=" | ")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("conjunto", choices=["sigpac", "effis", "raster", "todo"], nargs="?", default="todo")
    modo = parser.add_mutually_exclusive_group()
    modo.add_argument("--importar", action="store_true")
    modo.add_argument("--comprobar", action="store_true")
    parser.add_argument("--teselas", action="store_true", help="Incluir píxeles además del catálogo")
    parser.add_argument("--elevacion", action="store_true", help="Añadir los tres GeoTIFF de elevación")
    parser.add_argument("--raster2pgsql", help="Ruta del conversor si no está en PATH")
    args = parser.parse_args()
    if args.importar and args.conjunto == "todo":
        parser.error("Importa cada conjunto por separado: sigpac, effis o raster")
    if args.conjunto in ("sigpac", "effis") and (args.teselas or args.elevacion):
        parser.error("Opciones ráster incompatibles con vectores")
    if not (args.importar or args.comprobar):
        ejecutar(args)
        print("Ensayo terminado sin conexión. Validación PostGIS pendiente.")
        return

    import psycopg
    with warnings.catch_warnings():
        warnings.simplefilter("error", GetPassWarning)
        clave = getpass("Contraseña local de postgres: ")
    exigir(clave, "Contraseña vacía")
    with psycopg.connect(host="localhost", port=5432, user="postgres",
                         dbname="Geoparcelas_Estudios", password=clave) as db:
        if args.comprobar:
            db.execute("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY")
        ejecutar(args, db)
    print("Transacción confirmada." if args.importar else "Comprobación de solo lectura completada.")


if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        logging.error("%s: %s", type(error).__name__, (str(error) or "Error").splitlines()[0][:350])
        raise SystemExit(1)
