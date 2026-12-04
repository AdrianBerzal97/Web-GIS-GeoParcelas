"""Recorta respuestas WFS oficiales de MFE25 con las cuadrículas de incendios."""
import argparse
from collections import defaultdict
from hashlib import sha256
import json
from pathlib import Path

from pyproj import Transformer
from shapely.geometry import MultiPolygon, mapping, shape
from shapely.geometry.polygon import orient
from shapely.ops import transform, unary_union

ZONAS = {
    "EST-004": ("salamanca", "Salamanca", "37"),
    "EST-005": ("avila", "Ávila", "05"),
    "EST-006": ("caceres", "Cáceres", "72"),
}
A_UTM = Transformer.from_crs(4326, 25830, always_xy=True).transform
A_WGS84 = Transformer.from_crs(25830, 4326, always_xy=True).transform
USOS_FORESTALES = {"Arbolado", "Arbolado ralo", "Arbolado disperso", "Desarbolado"}


def poligonos(geometria):
    if geometria.is_empty:
        return []
    if geometria.geom_type == "Polygon":
        return [orient(geometria, sign=1.0)]
    if hasattr(geometria, "geoms"):
        return [poligono for parte in geometria.geoms for poligono in poligonos(parte)]
    return []


def recortar(datos, entidad_cuadricula, provincia, proceso):
    if datos.get("crs", {}).get("properties", {}).get("name") != "urn:ogc:def:crs:EPSG::4326":
        raise ValueError(f"{provincia}: CRS inesperado en la respuesta WFS")
    if len(datos["features"]) != datos["numberMatched"]:
        raise ValueError(f"{provincia}: respuesta WFS incompleta")
    zona = entidad_cuadricula["properties"]["nombre_zona"]
    cuadricula = transform(A_UTM, shape(entidad_cuadricula["geometry"]))
    salidas, geometrias = [], []
    identificadores = set()
    categorias = defaultdict(float)
    for feature in datos["features"]:
        propiedades = feature["properties"]
        original = transform(A_UTM, shape(feature["geometry"]))
        if not original.is_valid:
            raise ValueError(f"{provincia}: tesela inválida {feature['id']}")
        partes = poligonos(original.intersection(cuadricula))
        if not partes:
            continue
        if propiedades["origen"] != "mfe25" or propiedades["nb_pro_ine"] != provincia or propiedades["id_proceso"] != proceso:
            raise ValueError(f"{provincia}: origen inesperado en {feature['id']}")
        id_tesela = propiedades["poligon"]
        if id_tesela in identificadores:
            raise ValueError(f"{provincia}: tesela duplicada {id_tesela}")
        identificadores.add(id_tesela)
        geometria = partes[0] if len(partes) == 1 else MultiPolygon(partes)
        if not geometria.is_valid:
            raise ValueError(f"{provincia}: intersección inválida {id_tesela}")
        geometrias.append(geometria)
        area = geometria.area
        categorias[propiedades["descr_clamfe"]] += area
        exportada = transform(A_WGS84, geometria)
        if not exportada.is_valid:
            raise ValueError(f"{provincia}: geometría inválida tras reproyectar {id_tesela}")
        salidas.append({"type": "Feature", "id": feature["id"], "geometry": mapping(exportada),
                        "properties": {**propiedades, "zona_estudio": zona, "area_interseccion_m2": area}})
    union = unary_union(geometrias)
    superficie = cuadricula.area
    suma = sum(categorias.values())
    if not salidas or abs(suma - union.area) > 0.01 or suma > superficie + 0.01:
        raise ValueError(f"{provincia}: intersecciones solapadas o superficie fuera de rango")
    if cuadricula.symmetric_difference(union).area > 0.01:
        raise ValueError(f"{provincia}: la fuente no cubre toda la cuadrícula")
    return {"type": "FeatureCollection", "features": salidas}, {
        "fragmentos": len(salidas), "areaCuadricula": superficie, "areaCartografiada": suma,
        "areaForestal": sum(area for uso, area in categorias.items() if uso in USOS_FORESTALES),
        "categorias": dict(categorias),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("respuestas", type=Path, help="Carpeta con mfe25-mfe25_uso-{0,1,2}.geojson")
    parser.add_argument("cuadriculas", type=Path)
    parser.add_argument("destino", type=Path)
    args = parser.parse_args()
    originales = args.cuadriculas.read_bytes()
    cuadriculas = json.loads(originales)["features"]
    resultados = []
    for indice, feature in enumerate(cuadriculas):
        clave, provincia, proceso = ZONAS[feature["properties"]["id"]]
        datos = json.loads((args.respuestas / f"mfe25-mfe25_uso-{indice}.geojson").read_bytes())
        recorte, resumen = recortar(datos, feature, provincia, proceso)
        contenido = (json.dumps(recorte, ensure_ascii=False, separators=(",", ":"), allow_nan=False) + "\n").encode()
        resultados.append((clave, contenido, resumen))
    args.destino.mkdir(parents=True, exist_ok=True)
    for clave, contenido, resumen in resultados:
        (args.destino / f"MFE_{clave}_zona_estudio.geojson").write_bytes(contenido)
        print(json.dumps({"zona": clave, "shaForestal": sha256(contenido).hexdigest(),
                          "shaCuadriculas": sha256(originales).hexdigest(), **resumen}, ensure_ascii=False))


if __name__ == "__main__":
    main()
