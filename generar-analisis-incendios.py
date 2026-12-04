"""Genera intersecciones exploratorias a partir de las fuentes publicadas."""
import argparse
from collections import Counter, defaultdict
from datetime import datetime, timezone
from hashlib import sha256
import gzip
from pathlib import Path
import json

import numpy as np
from pyproj import Transformer
from shapely import contains_xy, make_valid
from shapely.geometry import mapping, shape
from shapely.ops import transform, unary_union

ZONAS = (
    ("ciperez", "EST-004", "salamanca", "Salamanca", "Incendio_Ciperez_Salamanca"),
    ("urraca-miguel", "EST-005", "avila", "Avila", "Incendio_Urraca_Miguel_Avila"),
    ("jarilla", "EST-006", "caceres", "Caceres", "Incendio_Jarilla_Caceres"),
)
FORESTALES = {"Arbolado", "Arbolado ralo", "Arbolado disperso", "Desarbolado"}
PROYECTAR = Transformer.from_crs(4326, 25830, always_xy=True).transform
GEOGRAFICAS = Transformer.from_crs(25830, 4326, always_xy=True).transform
TOLERANCIA_M2 = 0.01
CUADRICULAS = "datos/cuadriculas_estudio_incendio.geojson"
EFFIS_AUDITADO = {
    "278498": "05f70ba8f29feeef139e1c9d2073fb53fb37798739f35df19c1aa58ad8dce999",
    "278753": "d3b5df08e472e3b996498724f4417fe57d630659521e6a1f6c51f4556ca2a5a7",
    "279768": "a5217616c56547bf7b854b73360bc3ac0811f1b7beeb3e34d10a70f7a1cea348",
}
AVISO = ("PROVISIONAL · Estado B. El datum original EFFIS figura como GCS_unknown. "
         "Se explora la exportación EPSG:4326 sin ajustar el perímetro. "
         "La superposición no demuestra daños ni cambios de vegetación.")


def leer(raiz, ruta, fuentes, binario=False):
    archivo = (raiz / ruta).read_bytes()
    fuentes[ruta] = sha256(archivo).hexdigest()
    return archivo if binario else json.loads(archivo)


def poligonos(g):
    if g.is_empty:
        return []
    if g.geom_type == "Polygon":
        return [g]
    if hasattr(g, "geoms"):
        return [parte for hijo in g.geoms for parte in poligonos(hijo)]
    return []


def fila_mapa(g, tipo, etiqueta, referencia=None):
    return {"type": "Feature", "geometry": mapping(transform(GEOGRAFICAS, g)),
            "properties": {"tipo": tipo, "categoria": etiqueta, "referencia": referencia,
                           "estado": "PROVISIONAL", "m2": g.area}}


def agregar_intersecciones(features, mascara, limites, tipo):
    registros = defaultdict(list)
    especies = Counter()
    positivos, contactos = Counter(), Counter()
    vistos, referencias = set(), set()
    objetos, duplicados, reparados = [], 0, 0
    oeste, sur, este, norte = limites
    for f in features:
        origen = shape(f["geometry"])
        a, b, c, d = origen.bounds
        if c < oeste or a > este or d < sur or b > norte:
            continue
        p = f["properties"]
        if tipo == "mfe":
            categoria = p.get("descr_clamfe") or "Sin clasificación"
            categoria = "Cultivos" if categoria == "Agrícola/cultivos" else categoria
            referencia = str(p["poligon"])
        else:
            campos = {k.lower(): v for k, v in p.items()}
            categoria = campos.get("uso_sigpac") or "Sin código"
            referencia = campos.get("c_refrec") or "/".join(str(campos.get(k, "")) for k in (
                "provincia", "municipio", "agregado", "zona", "poligono", "parcela", "recinto"))
        g = transform(PROYECTAR, origen)
        if not g.is_valid:
            if tipo != "sigpac":
                raise ValueError(f"{tipo}: geometría inválida {referencia}")
            g = unary_union(poligonos(make_valid(g)))
            reparados += 1
        if not g.intersects(mascara):
            continue
        huella = (categoria, g.normalize().wkb)
        if huella in vistos:
            duplicados += 1
            continue
        vistos.add(huella)
        if referencia in referencias:
            raise ValueError(f"{tipo}: referencia repetida con geometría o uso distinto: {referencia}")
        referencias.add(referencia)
        interseccion = unary_union(poligonos(g.intersection(mascara)))
        area = interseccion.area
        if area <= TOLERANCIA_M2:
            contactos[categoria] += 1
            continue
        if area > min(g.area, mascara.area) + TOLERANCIA_M2:
            raise ValueError(f"{tipo}: intersección fuera de los límites: {referencia}")
        registros[categoria].append(interseccion)
        positivos[categoria] += 1
        objetos.append(fila_mapa(interseccion, tipo, categoria, referencia))
        if tipo == "mfe" and categoria in FORESTALES:
            principal = (p.get("nom_sp1") or "").strip()
            if principal and principal.lower() not in ("sin especie arbórea", "sin datos"):
                especies[principal] += area
            else:
                especies["Dato no disponible"] += area

    por_uso = {k: unary_union(v) for k, v in registros.items()}
    reunion = unary_union(list(por_uso.values()))
    geometria_solapada = unary_union([
        g.intersection(h) for i, g in enumerate(por_uso.values())
        for h in list(por_uso.values())[i + 1:] if g.intersects(h)
    ])
    area_solapada = geometria_solapada.area
    if reunion.area > mascara.area + TOLERANCIA_M2:
        raise ValueError(f"{tipo}: la unión supera la máscara")
    suma_fragmentos = sum(g.area for grupo in registros.values() for g in grupo)
    if tipo == "mfe" and suma_fragmentos - reunion.area > TOLERANCIA_M2:
        raise ValueError("MFE: solapamiento incompatible con la auditoría forestal")
    filas = [{
        "categoria": k, "superficie": por_uso[k].difference(geometria_solapada).area if k in por_uso else 0,
        "positivos": positivos[k], "contactos": contactos[k]
    } for k in sorted(positivos.keys() | contactos.keys())]
    if area_solapada > TOLERANCIA_M2:
        filas.append({"categoria": "Solapamiento entre usos", "superficie": area_solapada,
                      "positivos": None, "contactos": None})
    if abs(sum(x["superficie"] for x in filas) - reunion.area) > TOLERANCIA_M2:
        raise ValueError(f"{tipo}: las categorías no cuadran con la unión")
    return {"superficie": reunion.area, "positivos": sum(positivos.values()), "contactos": sum(contactos.values()),
            "duplicados": duplicados, "reparados": reparados, "solapamientoUsos": area_solapada,
            "excesoSuma": max(0, suma_fragmentos - reunion.area), "filas": filas,
            "especies": dict(especies.most_common())}, objetos


def muestrear(raiz, ruta, mascara, fuentes):
    m = leer(raiz, ruta + ".json", fuentes)
    valores = np.frombuffer(leer(raiz, ruta + ".bin", fuentes, binario=True), dtype=np.uint8)
    x, dx, gx, y, gy, dy = m["transformacion"]
    ancho, alto = m["ancho"], m["alto"]
    if (m["crsOrigen"], m["tipoPixel"], m["noData"], m["bandas"]) != ("EPSG:25830", "Byte", 255, 1):
        raise ValueError("Se esperaba un ráster Byte de una banda en EPSG:25830 con NoData=255")
    if (dx, dy, gx, gy) != (5, -5, 0, 0) or not np.isfinite([x, y]).all() or valores.size != ancho * alto:
        raise ValueError("Malla ráster incompatible con la geometría y dimensiones esperadas")
    valores = valores.reshape(alto, ancho)
    centros_x = x + (np.arange(ancho) + 0.5) * dx
    centros_y = y + (np.arange(alto) + 0.5) * dy
    frecuencias = np.zeros(256, dtype=np.int64)
    if not mascara.is_empty:
        oeste, sur, este, norte = mascara.bounds
        cols = np.flatnonzero((centros_x >= oeste) & (centros_x <= este))
        filas = np.flatnonzero((centros_y >= sur) & (centros_y <= norte))
        for inicio in range(0, filas.size, 128):
            segmento = filas[inicio:inicio + 128]
            dentro = contains_xy(mascara, centros_x[cols][None, :], centros_y[segmento][:, None])
            frecuencias += np.bincount(valores[np.ix_(segmento, cols)][dentro], minlength=256)
    codigos = {str(c): int(frecuencias[c]) for c in np.flatnonzero(frecuencias) if c != 255}
    if not set(map(int, codigos)) <= {clase["codigo"] for clase in m["clases"]}:
        raise ValueError("El binario incluye códigos ausentes de los metadatos")
    return {"archivoOrigen": m["archivoOrigen"], "sha256Origen": m["sha256Origen"],
            "resolucion": 5, "transformacion": m["transformacion"], "noData": 255,
            "sinDatos": int(frecuencias[255]), "codigos": codigos}


def analizar(raiz, zona):
    nombre, id_cuadricula, provincia, sigpac, archivo = zona
    fuentes = {}
    cuadrilla = next(f for f in leer(raiz, CUADRICULAS, fuentes)["features"] if f["properties"]["id"] == id_cuadricula)
    ruta_effis = f"Exportacion_GeoParcelas/Perimetros_Incendios/{archivo}.geojson"
    datos = leer(raiz, ruta_effis, fuentes)
    if "crs" in datos or len(datos["features"]) != 1:
        raise ValueError("Perímetro incompatible con la hipótesis provisional EPSG:4326")
    f = datos["features"][0]
    p = f["properties"]
    if EFFIS_AUDITADO.get(p["id"]) != fuentes[ruta_effis]:
        raise ValueError("Estado C: un perímetro distinto requiere revisar su referencia espacial")
    contorno = shape(f["geometry"])
    original = shape(cuadrilla["geometry"])
    if not contorno.is_valid or not original.is_valid or contorno.geom_type not in ("Polygon", "MultiPolygon"):
        raise ValueError("Perímetro o cuadrícula sin geometría poligonal válida")
    oeste, sur, este, norte = contorno.bounds
    if not (-10 < oeste <= este < 0 and 35 < sur <= norte < 45):
        raise ValueError("Perímetro incompatible con coordenadas longitud/latitud esperadas")
    perimetro, grid = transform(PROYECTAR, contorno), transform(PROYECTAR, original)
    mascara = unary_union(poligonos(perimetro.intersection(grid)))
    if mascara.area > min(perimetro.area, grid.area) + TOLERANCIA_M2:
        raise ValueError("La máscara de análisis supera su límite")
    mfe, forestal = agregar_intersecciones(
        leer(raiz, f"datos/MFE_{provincia}_zona_estudio.geojson", fuentes)["features"], mascara, original.bounds, "mfe")
    sig, recintos = agregar_intersecciones(
        leer(raiz, f"Exportacion_GeoParcelas/SIGPAC/SIGPAC_{sigpac}.geojson", fuentes)["features"],
        mascara, original.bounds, "sigpac")
    info = {"clave": nombre, "nombre": cuadrilla["properties"]["nombre_zona"],
            "municipio": p["COMMUNE"], "provincia": p["PROVINCE"], "idEffis": p["id"],
            "inicio": p["FIREDATE"], "areaDeclaradaHa": float(p["AREA_HA"]),
            "perimetro": perimetro.area, "cuadricula": grid.area, "dentro": mascara.area,
            "mfe": mfe, "sigpac": sig, "fuentes": fuentes}
    for tipo in ("pendiente", "orientacion"):
        info[tipo] = muestrear(raiz, f"datos/raster-web/{tipo}-{nombre}", mascara, fuentes)
    geometria = ([fila_mapa(mascara, "perimetro", "EFFIS × cuadrícula")] if not mascara.is_empty else [])
    return info, {"type": "FeatureCollection", "features": geometria + forestal + recintos}


def guardar(path, objeto, comprimir=False):
    contenido = (json.dumps(objeto, ensure_ascii=False, allow_nan=False, separators=(",", ":")) + "\n").encode()
    if comprimir:
        contenido = gzip.compress(contenido, compresslevel=9, mtime=0)
    path.write_bytes(contenido)
    return sha256(contenido).hexdigest()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--raiz", type=Path, default=Path(__file__).resolve().parent)
    parser.add_argument("--destino", type=Path, default=Path("datos/analisis-incendios"))
    parser.add_argument("--revision-fuentes", required=True, help="Commit Git de los archivos de origen")
    parser.add_argument("--fecha", default=datetime.now(timezone.utc).isoformat(timespec="seconds"))
    args = parser.parse_args()
    resultados = [analizar(args.raiz, zona) for zona in ZONAS]
    args.destino.mkdir(parents=True, exist_ok=True)
    zonas = []
    for info, mapa in resultados:
        info["mapas"] = {}
        for tipo in ("perimetro", "mfe", "sigpac"):
            nombre = f"{info['clave']}-{tipo}.geojson.gz"
            objetos = [f for f in mapa["features"] if f["properties"]["tipo"] == tipo]
            huella = guardar(args.destino / nombre, {"type": "FeatureCollection", "features": objetos}, comprimir=True)
            info["mapas"][tipo] = {"archivo": nombre, "sha256": huella}
        zonas.append(info)
        print(info["nombre"], "máscara ha", info["dentro"] / 10000,
              "MFE ha", info["mfe"]["superficie"] / 10000, "SIGPAC ha", info["sigpac"]["superficie"] / 10000)
    guardar(args.destino / "resumen.json", {
        "version": 1, "fecha": args.fecha, "revisionFuentes": args.revision_fuentes,
        "estado": "B · PROVISIONAL", "aviso": AVISO, "crsEntrada": "EPSG:4326 provisional para EFFIS",
        "crsCalculo": "EPSG:25830", "crsMapa": "EPSG:4326",
        "metodoRaster": "Centro de celda estrictamente interior a la máscara. Cada celda seleccionada representa 25 m².",
        "zonas": zonas
    })


if __name__ == "__main__":
    main()
