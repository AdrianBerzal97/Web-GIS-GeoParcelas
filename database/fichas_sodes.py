"""Exportación privada SODES. Ejecutar desde Windows con Python 3.13."""
import argparse
from collections import defaultdict
from getpass import getpass, GetPassWarning
from hashlib import sha256
import json
from pathlib import Path
import re
from tempfile import TemporaryDirectory
import warnings

from exportar_sodes import DESTINO, validar

RAIZ = Path(__file__).resolve().parents[1]
LOCAL = RAIZ / "Calicatas"
SALIDA = LOCAL / "fichas_generadas"
P = "DB2020_1683_PROFILES"
H = "HORIZON DATA"
A = "HARMONI"
R = "REFERENCE"


def exigir(condicion, mensaje):
    if not condicion:
        raise ValueError(mensaje)


def puntos():
    geo = json.loads(DESTINO.read_bytes())
    validar(geo)
    return {f["properties"]["codigo"]: (f["properties"]["localidad"], f["geometry"]["coordinates"])
            for f in geo["features"]}


def solicitar(ventana):
    if ventana:
        import tkinter as tk
        from tkinter import simpledialog
        root = tk.Tk()
        root.withdraw()
        root.attributes("-topmost", True)
        try:
            return simpledialog.askstring("GeoParcelas Estudios · SODES",
                "Exportar las 50 fichas privadas en modo de solo lectura\n"
                "Geoparcelas_Estudios · localhost:5432\n\nContraseña local de postgres:",
                show="*", parent=root)
        finally:
            root.destroy()
    with warnings.catch_warnings():
        warnings.simplefilter("error", GetPassWarning)
        return getpass("Contraseña local de postgres: ")


def obtener(ventana):
    import psycopg
    seleccion = puntos()
    clave = solicitar(ventana)
    exigir(clave, "Operación cancelada")
    with psycopg.connect(host="localhost", hostaddr="127.0.0.1", port=5432,
                         dbname="Geoparcelas_Estudios", user="postgres", password=clave,
                         connect_timeout=6, options="-c default_transaction_read_only=on") as db:
        del clave
        db.execute("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY")
        exigir(db.execute("SHOW transaction_read_only").fetchone()[0] == "on", "Se requiere solo lectura")
        params = (list(seleccion),)
        filas = db.execute("""
            SELECT p.codigo,p.localidad,ST_X(p.geom),ST_Y(p.geom),p.atributos,
                   a.atributos,r.atributos,r.ref_codigo,p.access_sha256,p.excel_sha256
            FROM sodes.perfiles p JOIN sodes.armonizacion a USING(codigo)
                 JOIN sodes.referencias r USING(codigo)
            WHERE p.codigo=ANY(%s::text[]) AND ST_SRID(p.geom)=4326
                  AND ST_IsValid(p.geom) AND NOT ST_IsEmpty(p.geom)
            ORDER BY p.codigo""", params).fetchall()
        exigir(len(filas) == 50, "Faltan perfiles, referencias o relaciones")
        fuentes = {(f[-2], f[-1]) for f in filas}
        exigir(len(fuentes) == 1, "Revisar procedencias")
        origen = fuentes.pop()
        meta, = db.execute("""SELECT metadatos FROM sodes.fuentes
            WHERE access_sha256=%s AND excel_sha256=%s""", origen).fetchone()
        horizontes = defaultdict(list)
        for codigo, hor, attrs in db.execute("""SELECT codigo,hor_codigo,atributos
                FROM sodes.horizontes WHERE codigo=ANY(%s::text[])""", params):
            exigir(attrs["HOR_CODE"] == hor, "Clave de horizonte incoherente")
            horizontes[codigo].append(attrs)
        # Solo claves relacionadas con los perfiles seleccionados.
        relaciones = [r for r in meta["relaciones"] if r["padre"] != P]
        requeridos = set()
        fichas = {}
        for codigo, localidad, lon, lat, perfil, arm, ref, ref_codigo, *_ in filas:
            exigir(seleccion[codigo] == (localidad, [lon,lat]), "Revisar posición " + codigo)
            exigir(ref_codigo == ref["REF_CODE"], "Referencia incoherente")
            hs = horizontes[codigo]
            exigir(all(re.fullmatch(r"\d+", str(h["HOR_ORDER_NB"]).strip()) for h in hs),
                   "Orden de horizonte no numérico en " + codigo)
            hs.sort(key=lambda h: int(h["HOR_ORDER_NB"]))
            registros = {P: [perfil], H: hs, A: [arm], R: [ref]}
            pares = set()
            for r in relaciones:
                for fila in registros[r["hija"]]:
                    valor = fila[r["campo"]]
                    if valor is not None and str(valor).strip():
                        pares.add((r["padre"], str(valor)))
            requeridos.update(pares)
            fichas[codigo] = dict(codigo=codigo, localidad=localidad, perfil=perfil, horizontes=hs,
                armonizacion=arm, referencia=ref, catalogos=sorted(pares),
                procedencia={"origen":"SODES", "access_sha256":origen[0], "excel_sha256":origen[1]})
        tablas, claves = zip(*sorted(requeridos))
        catalogo = {(t,k): v for t,k,v in db.execute("""
            SELECT tabla,codigo,atributos FROM sodes.catalogos
            JOIN unnest(%s::text[],%s::text[]) AS claves(tabla,codigo) USING(tabla,codigo)
            """, (list(tablas),list(claves)))}
        for ficha in fichas.values():
            ficha["catalogos"] = [{"tabla":t, "codigo":k, "atributos":catalogo.get((t,k))}
                                  for t,k in ficha["catalogos"]]
            exigir(("REFERENCE SOURCE",ficha["referencia"]["REF_CODE"]) in catalogo,
                   "Falta la fuente bibliográfica")
    return fichas, meta


def verificar(fichas, meta):
    seleccion = puntos()
    exigir(set(fichas) == set(seleccion), "Se requieren los 50 códigos verificados")
    ids = set()
    for c, f in fichas.items():
        exigir(f["codigo"] == c and f["localidad"] == seleccion[c][0], "Identidad incorrecta")
        exigir(any(cat["tabla"]=="REFERENCE SOURCE" and cat["codigo"]==f["referencia"]["REF_CODE"]
                   and cat["atributos"] and cat["atributos"]["REF_CODE"]==cat["codigo"]
                   for cat in f["catalogos"]), "Fuente sin correspondencia")
        hs = f["horizontes"]
        exigir(len(hs) == f["perfil"]["NB_OF_HORIZON"] and hs, "Conteo incorrecto " + c)
        orden = [int(h["HOR_ORDER_NB"]) for h in hs]
        exigir(orden == sorted(set(orden)), "Revisar orden " + c)
        for t, registros in [(P,[f["perfil"]]),(H,hs),(A,[f["armonizacion"]]),(R,[f["referencia"]])]:
            campos = {campo["nombre"] for campo in meta["tablas"][t]["campos"]}
            for fila in registros:
                exigir(fila["PROF_CODE"] == c and set(fila) == campos, "Campos o clave incorrectos " + c)
        for h in hs:
            exigir(h["HOR_CODE"] and h["HOR_CODE"] not in ids, "Clave repetida")
            ids.add(h["HOR_CODE"])
    exigir(len(ids) == 165, "Se requieren 165 horizontes")


def codificar(obj):
    return json.dumps(obj, ensure_ascii=False, indent=2, allow_nan=False).encode("utf-8")


def guardar(fichas, meta):
    verificar(fichas, meta)
    exigir(LOCAL.resolve() == LOCAL and SALIDA.resolve() == SALIDA, "Destino privado enlazado")
    LOCAL.mkdir(exist_ok=True)
    with TemporaryDirectory(dir=LOCAL) as tmp:
        carpeta = Path(tmp)
        manifiesto = []
        for c, f in sorted(fichas.items()):
            datos = codificar(f)
            exigir(json.loads(datos) == f, "Error de serialización")
            (carpeta / (c+".json")).write_bytes(datos)
            manifiesto.append(dict(codigo=c,horizontes=len(f["horizontes"]),sha256=sha256(datos).hexdigest()))
        (carpeta / "manifiesto.json").write_bytes(codificar(manifiesto))
        # Metadatos de estructura exclusivamente, sin valores de otras fichas.
        esquema = {k:meta[k] for k in ("tablas","relaciones")}
        (carpeta / "esquema.json").write_bytes(codificar(esquema))
        SALIDA.mkdir(exist_ok=True)
        for archivo in sorted(carpeta.iterdir(),key=lambda p:p.name=="manifiesto.json"):
            archivo.replace(SALIDA / archivo.name)


def cargar():
    manifiesto = json.loads((SALIDA/"manifiesto.json").read_bytes())
    exigir(len(manifiesto)==50 and {m["codigo"] for m in manifiesto} == set(puntos()), "Manifiesto no válido")
    fichas = {}
    for m in manifiesto:
        codigo = m["codigo"]
        b = (SALIDA/(codigo+".json")).read_bytes()
        exigir(sha256(b).hexdigest()==m["sha256"], "Ficha modificada " + codigo)
        fichas[codigo] = json.loads(b)
        exigir(m["horizontes"]==len(fichas[codigo]["horizontes"]), "Manifiesto inconsistente")
    meta = json.loads((SALIDA/"esquema.json").read_bytes())
    verificar(fichas, meta)
    return fichas, meta


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--ventana", action="store_true", help="Pedir contraseña en una ventana de Windows")
    parser.add_argument("--comprobar", action="store_true", help="Verificar archivos locales sin conexión")
    args = parser.parse_args()
    if not args.comprobar:
        guardar(*obtener(args.ventana))
    from revision_sodes import revisar
    revisar(*cargar())
    print("50 fichas y 165 horizontes verificados en Calicatas/fichas_generadas.")
