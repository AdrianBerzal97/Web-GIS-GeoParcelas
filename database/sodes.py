"""Auditoría privada por defecto. No hay publicación automática de datos."""
import argparse
from collections import Counter, defaultdict
from getpass import getpass, GetPassWarning
import json
from math import hypot, isfinite
import re
import warnings

import openpyxl
import pyproj
from sodes_access import leer, LOCAL, EXCEL, huella

P = "DB2020_1683_PROFILES"
H = "HORIZON DATA"
A = "HARMONI"
R = "REFERENCE"
TIPOS = {7: "Double", 10: "Text", 12: "Memo"}
SISTEMA = "ETRS89 / UTM 30N (EPSG:25830)"
pyproj.network.set_network_enabled(False)
TRANS = pyproj.Transformer.from_crs(25830, 4326, always_xy=True, allow_ballpark=False)
GEOD = pyproj.Geod(ellps="GRS80")


def comprobar(ok, mensaje):
    if not ok:
        raise ValueError(mensaje)


def vacio(v):
    return v is None or (isinstance(v, str) and not v.strip())


def coordenadas(fila, perfil, numero):
    localidad, codigo, lat, lon, x, y, sistema = fila
    comprobar(sistema == SISTEMA and isinstance(localidad, str) and localidad.strip(),
              f"Revisar localidad o sistema en la fila {numero}")
    comprobar(all(type(v) in (float, int) and isfinite(v) for v in (lat, lon, x, y))
              and -180 <= lon <= 180 and -90 <= lat <= 90 and 0 < x < 1500000 and 0 < y < 10000000,
              f"Rango o ejes incorrectos en la fila {numero}")
    lng, lt = TRANS.transform(x, y, errcheck=True)
    error = GEOD.inv(lng, lt, lon, lat)[2]
    delta = hypot(perfil["X_UTM_ETRS"]-x, perfil["Y_UTM_ETRS"]-y)
    return dict(codigo=codigo, localidad=localidad, latitud=lat, longitud=lon, x_utm=x, y_utm=y,
                sistema=sistema, error_m=error, diferencia_access_m=delta,
                fuera_huso=not (-6 <= lon <= 0), fila_excel=numero, geom=[lng, lt])


def inventario(datos):
    tablas = datos["tablas"]
    res = {}
    for nombre, t in tablas.items():
        filas = t["filas"]
        campos = []
        for c in t["campos"]:
            k = c["nombre"]
            campos.append(dict(c, tipo_dao=TIPOS[c["tipo"]],
                               nulos=sum(f[k] is None for f in filas),
                               vacios=sum(f[k] is not None and vacio(f[k]) for f in filas)))
        res[nombre] = dict(registros=len(filas), campos=campos, indices=t["indices"])
    return dict(tablas=res, relaciones=datos["relaciones"], objetos=datos["objetos"])


def auditar(datos):
    digest = huella(EXCEL)
    libro = openpyxl.load_workbook(EXCEL, read_only=True, data_only=False, keep_links=False)
    try:
        hoja = libro["Puntos del mapa"]
        encabezado, *filas = hoja.values
        comprobar(encabezado == ("Localidad en el mapa", "Código de perfil (Access)", "Latitud (°)",
                                 "Longitud (°)", "X UTM ETRS89 (m)", "Y UTM ETRS89 (m)",
                                 "Sistema de origen"), "Revisar columnas del Excel")
        auxiliar = [r[0] for r in libro["Todos los perfiles (4 prov)"].iter_rows(
            min_row=2, max_col=1, values_only=True)]
    finally:
        libro.close()
    comprobar(huella(EXCEL) == digest, "El libro ha cambiado")
    tablas = {k: t["filas"] for k, t in datos["tablas"].items()}
    claves = [r["PROF_CODE"] for r in tablas[P]]
    codigos = [f[1] for f in filas]
    comprobar(all(isinstance(c, str) and re.fullmatch("[A-Z]+[0-9]+", c) for c in codigos),
              "Código no reconocido")
    def duplicados(lista):
        return [c for c, n in Counter(lista).items() if n > 1]
    meta = inventario(datos)
    comprobar(any(i["primaria"] and i["campos"] == ["PROF_CODE"] for i in meta["tablas"][P]["indices"]),
              "Clave primaria de perfiles distinta")
    seleccion = set(codigos)
    por_perfil = defaultdict(lambda: defaultdict(list))
    for nombre in (P, H, A, R):
        for f in tablas[nombre]:
            if f["PROF_CODE"] in seleccion:
                por_perfil[f["PROF_CODE"]][nombre].append(f)
    errores = []
    puntos = []
    fichas = {}
    for numero, fila in enumerate(filas, 2):
        c = fila[1]
        grupo = por_perfil[c]
        if len(grupo[P]) != 1:
            errores.append(f"{c}: sin perfil único")
            continue
        p = grupo[P][0]
        try:
            punto = coordenadas(fila, p, numero)
            puntos.append(punto)
            if punto["error_m"] > .02 or punto["diferencia_access_m"] > .01:
                errores.append(f"{c}: revisar discrepancia en metros")
        except (ValueError, TypeError, pyproj.exceptions.ProjError):
            errores.append(f"{c}: revisar posición o CRS")
        hs = grupo[H]
        textos = [v for filas_grupo in grupo.values() for registro in filas_grupo
                  for v in registro.values() if isinstance(v, str)]
        fichas[c] = dict(horizontes=len(hs), declarados=p["NB_OF_HORIZON"],
                         posible_imagen=any(re.search(r"\.(jpe?g|png|tiff?|webp|bmp)\b", v, re.I)
                                            for v in textos),
                         sin_ausencias=all(not vacio(v) for registros in grupo.values()
                                           for registro in registros for v in registro.values()),
                         armonizacion=len(grupo[A]), referencias=len(grupo[R]),
                         estructura_completa=bool(hs and len(hs) == p["NB_OF_HORIZON"]
                                                 and len(grupo[A]) == len(grupo[R]) == 1),
                         comentario=not vacio(p["PROF_COMMENTS"]),
                         comentarios_horizonte=sum(not vacio(h["HOR_COMMENTS"]) for h in hs))
    faltas = {}
    for n in (P, H, A, R):
        registros = [f for f in tablas[n] if f["PROF_CODE"] in seleccion]
        faltas[n] = {campo["nombre"]: sum(vacio(f[campo["nombre"]]) for f in registros)
                     for campo in meta["tablas"][n]["campos"]}
    for rel in meta["relaciones"]:
        padres = {f[rel["clave"]] for f in tablas[rel["padre"]]}
        valores = [f[rel["campo"]] for f in tablas[rel["hija"]] if f.get("PROF_CODE") in seleccion]
        rel["sin_coincidencia_literal"] = sum(not vacio(v) and v not in padres for v in valores)
        if not rel["atributos"] & 2 and rel["sin_coincidencia_literal"]:
            errores.append("Revisar relación exigida " + rel["nombre"])
    repetidos = duplicados(codigos)
    if len(filas) != 50 or repetidos or duplicados(claves) or duplicados([h["HOR_CODE"] for h in tablas[H]]):
        errores.append("Revisar conteo o claves")
    trans = dict(proj=pyproj.proj_version_str, pyproj=pyproj.__version__, operacion=TRANS.description,
                 definicion=TRANS.definition, precision_declarada_m=TRANS.accuracy,
                 orden="X,Y a longitud,latitud", hoja="Puntos del mapa", umbrales_m=[.02, .01])
    return dict(access_sha256=datos["sha256_access"], excel_sha256=digest, metadatos=meta,
                transformacion=trans, perfiles=fichas, ausencias=faltas, posiciones=puntos,
                duplicados_excel=repetidos, duplicados_access=duplicados(claves),
                conflictos_posicion=[c for c in repetidos if len({tuple(r[2:6]) for r in filas if r[1]==c})>1],
                duplicados_horizonte=duplicados([h["HOR_CODE"] for h in tablas[H]]),
                codigos_access=sorted(claves), fuera_seleccion=sorted(set(claves)-seleccion),
                sin_ficha=sorted(seleccion-set(claves)), filas_auxiliares=len(auxiliar),
                fuera_huso=[p["codigo"] for p in puntos if p["fuera_huso"]],
                errores=errores)


def guardar(a):
    def escribir(nombre, objeto):
        ruta = LOCAL / nombre
        comprobar(not ruta.is_symlink(), "Destino enlazado")
        ruta.write_text(json.dumps(objeto, ensure_ascii=False, indent=2, allow_nan=False), encoding="utf8")

    escribir("auditoria_sodes.json", a)
    f = a["perfiles"]
    resumen = [
        "# Auditoría privada SODES", "",
        f"Perfiles enlazados: {len(f)}. Horizontes: {sum(v['horizontes'] for v in f.values())}.",
        f"Estructura completa: {sum(v['estructura_completa'] for v in f.values())}. "
        "Exige referencia, armonización y tantos horizontes como se declararon. No acredita análisis completos.",
        f"Comentarios de perfil no vacíos: {sum(v['comentario'] for v in f.values())}. "
        f"Comentarios de horizonte: {sum(v['comentarios_horizonte'] for v in f.values())}.",
        f"Fuera de los 50 puntos: {len(a['fuera_seleccion'])}. No equivale a carecer de UTM en Access.",
        f"Perfiles sin campos vacíos en las cuatro tablas: {sum(v['sin_ausencias'] for v in f.values())}. "
        f"Posibles enlaces por extensión de imagen: {sum(v['posible_imagen'] for v in f.values())}.",
        "Sin campos de tipo adjunto u OLE. No se inspeccionan recursos internos de formularios e informes "
        "ni se abren vínculos externos. Fotografías externas sin determinar.",
        "Revisar avisos del huso 30 al este de 0°. No se cambia el huso. Los errores miden coherencia interna.",
        "Consultar auditoria_sodes.json para códigos, ausencias, objetos, claves, índices, relaciones y huellas.",
        "Incidencias bloqueantes: " + str(a["errores"]), "", "## Tablas y campos", ""]
    for nombre, t in sorted(a["metadatos"]["tablas"].items()):
        resumen.append(f"- **{nombre}** ({t['registros']}). " +
                       ", ".join(c["nombre"] + " (" + c["tipo_dao"] + ")" for c in t["campos"]))
    resumen += ["", "## Relaciones", ""]
    for r in a["metadatos"]["relaciones"]:
        resumen.append(f"- {r['padre']}.{r['clave']} → {r['hija']}.{r['campo']}. "
                       f"Valores presentes sin coincidencia literal en la selección: {r['sin_coincidencia_literal']}.")
    resumen += ["", "## Perfiles", "", "|Código|Horizontes|Declarados|Comentario|Error m|UTM Access m|Fuera de huso|",
                "|---|---:|---:|---|---:|---:|---|"]
    for p in a["posiciones"]:
        v = f[p["codigo"]]
        resumen.append(f"|{p['codigo']}|{v['horizontes']}|{v['declarados']}|{v['comentario']}|"
                       f"{p['error_m']:.6f}|{p['diferencia_access_m']:.6f}|{p['fuera_huso']}|")
    (LOCAL / "auditoria_sodes.md").write_text("\n".join(resumen), encoding="utf8")
    print("\n".join(resumen[2:6]))
    comprobar(not a["errores"], "Consulta las discrepancias en Calicatas/auditoria_sodes.json")
    escribir("puntos_verificados.geojson", dict(type="FeatureCollection", features=[
        dict(type="Feature", geometry=dict(type="Point", coordinates=p["geom"]),
             properties={k: p[k] for k in ("codigo", "localidad", "fuera_huso")}) for p in a["posiciones"]]))


def preparar(datos, a):
    from shapely import Point, set_srid, to_wkb

    comprobar(not a["errores"] and len(a["posiciones"]) == 50, "Lote sin verificar")
    fuentes = {k: a[k] for k in ("access_sha256", "excel_sha256")}
    yield "fuentes", [dict(fuentes, metadatos=a["metadatos"], transformacion=a["transformacion"])]
    tablas = {k: t["filas"] for k, t in datos["tablas"].items()}
    elegidos = {p["codigo"] for p in a["posiciones"]}
    refs = {f["REF_CODE"] for f in tablas[R] if f["PROF_CODE"] in elegidos}
    cat = []
    for rel in datos["relaciones"]:
        nombre = rel["padre"]
        if nombre == P:
            continue
        for f in tablas[nombre]:
            clave = f[rel["clave"]]
            if nombre != "REFERENCE SOURCE" or clave in refs:
                cat.append(dict(tabla=nombre, codigo=clave, atributos=f))
    comprobar(len({(v["tabla"], v["codigo"]) for v in cat}) == len(cat)
              and all(v["codigo"] is not None for v in cat), "Revisar claves de catálogo")
    yield "catalogos", cat
    originales = {p["PROF_CODE"]: p for p in tablas[P]}
    perfiles = []
    for punto in a["posiciones"]:
        g = set_srid(Point(punto["geom"]), 4326)
        comprobar(g.is_valid and not g.is_empty, "Punto inválido")
        perfiles.append(dict(punto, **fuentes, atributos=originales[punto["codigo"]],
                             geom=to_wkb(g, include_srid=True, hex=True)))
    yield "perfiles", perfiles
    for origen, destino in [(H, "horizontes"), (A, "armonizacion"), (R, "referencias")]:
        filas = []
        for f in tablas[origen]:
            if f["PROF_CODE"] not in elegidos:
                continue
            row = dict(codigo=f["PROF_CODE"], atributos=f)
            if origen == H:
                row["hor_codigo"] = f["HOR_CODE"]
            if origen == R:
                row.update(ref_codigo=f["REF_CODE"], tabla="REFERENCE SOURCE")
            filas.append(row)
        yield destino, filas


def sentencias(tabla, columnas):
    # Nombres internos fijos. Los nombres de Access se guardan dentro del JSON.
    campos = ", ".join(columnas)
    lote = f"WITH lote AS (SELECT * FROM jsonb_populate_recordset(NULL::sodes.{tabla}, %s::jsonb)) "
    alta = lote + f"INSERT INTO sodes.{tabla} ({campos}) SELECT {campos} FROM lote ON CONFLICT DO NOTHING"
    proyeccion = ", ".join("ST_AsEWKB(geom)" if c == "geom" else c for c in columnas)
    verificar = lote + f"""SELECT count(*) FROM (
        SELECT {proyeccion} FROM lote EXCEPT ALL SELECT {proyeccion} FROM sodes.{tabla}
    ) AS diferencias"""
    return alta, verificar


def ejecutar():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--ace", choices=["32", "64"], default="32")
    modos = parser.add_mutually_exclusive_group()
    modos.add_argument("--importar", action="store_true")
    modos.add_argument("--comprobar", action="store_true")
    args = parser.parse_args()
    datos = leer(args.ace)
    a = auditar(datos)
    guardar(a)
    lotes = []
    for tabla, filas in preparar(datos, a):
        comprobar(filas, "Lote vacío " + tabla)
        alta, verificar = sentencias(tabla, list(filas[0]))
        lotes.append((tabla, alta, verificar, json.dumps(filas, allow_nan=False)))
        print(tabla, len(filas))
    if not (args.importar or args.comprobar):
        print("Ensayo local terminado. Sin conexión a PostgreSQL.")
        return
    import psycopg
    with warnings.catch_warnings():
        warnings.simplefilter("error", GetPassWarning)
        clave = getpass("Contraseña local de postgres: ")
    comprobar(clave, "Contraseña vacía")
    with psycopg.connect(host="localhost", port=5432, user="postgres",
                         dbname="Geoparcelas_Estudios", password=clave) as db:
        if args.comprobar:
            db.execute("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY")
        for tabla, alta, verificar, contenido in lotes:
            if args.importar:
                db.execute(alta, (contenido,))
            comprobar(db.execute(verificar, (contenido,)).fetchone()[0] == 0,
                      "Diferencias con el origen en " + tabla)
        exceso = db.execute("""SELECT count(*) FROM sodes.horizontes h
            JOIN sodes.perfiles p USING(codigo)
            WHERE p.codigo = ANY(%s::text[])""", (list(a["perfiles"]),)).fetchone()[0]
        comprobar(exceso == sum(v["horizontes"] for v in a["perfiles"].values()),
                  "Horizontes adicionales en la selección")
    print("Transacción terminada y lote cotejado.")


if __name__ == "__main__":
    ejecutar()
