"""Genera PNG web reproyectados y copias exactas de las celdas para consultar."""
from pathlib import Path
import hashlib
import json

import numpy as np
from osgeo import gdal, ogr, osr

ROOT = Path(__file__).resolve().parent
ORIGEN = ROOT / "Exportacion_GeoParcelas" / "Raster_Terreno"
DESTINO = ROOT / "datos" / "raster-web"
ARCHIVOS = {
    "pendiente-ciperez": "Fire_Slope_F001.tif",
    "pendiente-urraca-miguel": "Fire_Slope_F002.tif",
    "pendiente-jarilla": "Fire_Slope_F003.tif",
    "orientacion-ciperez": "Fire_Aspect_F001.tif",
    "orientacion-urraca-miguel": "Fire_Aspect_F002.tif",
    "orientacion-jarilla": "Fire_Aspect_F003.tif",
}
COLORES = {
    "pendiente": {1: "#ffffb2", 3: "#fed976", 5: "#feb24c", 7: "#fd8d3c", 9: "#e31a1c", 10: "#800026"},
    "orientacion": {2: "#2b6cb0", 3: "#38a169", 4: "#d69e2e", 5: "#c53030",
                    6: "#805ad5", 8: "#168a89", 10: "#c03d86"},
}


def crs(epsg):
    sistema = osr.SpatialReference()
    sistema.ImportFromEPSG(epsg)
    sistema.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
    return sistema


def geometria_cuadricula(zona):
    datos = json.loads((ROOT / "datos" / "cuadriculas_estudio_incendio.geojson").read_bytes())
    nombres = {"ciperez": "EST-004", "urraca-miguel": "EST-005", "jarilla": "EST-006"}
    entidad = next(f for f in datos["features"] if f["properties"]["id"] == nombres[zona])
    geometria = ogr.CreateGeometryFromJson(json.dumps(entidad["geometry"]))
    geometria.Transform(osr.CoordinateTransformation(crs(4326), crs(25830)))
    return geometria


def generar(identificador, nombre_archivo):
    tipo, zona = identificador.split("-", 1)
    archivo = ORIGEN / nombre_archivo
    original = gdal.Open(str(archivo), gdal.GA_ReadOnly)
    if original.RasterCount != 1 or original.GetSpatialRef().GetAuthorityCode(None) != "25830":
        raise ValueError(f"{archivo.name}: se esperaba una banda en EPSG:25830")
    banda = original.GetRasterBand(1)
    transformacion = original.GetGeoTransform()
    x, dx, giro_x, y, giro_y, dy = transformacion
    if banda.DataType != gdal.GDT_Byte or banda.GetNoDataValue() != 255 or (dx, dy, giro_x, giro_y) != (5, -5, 0, 0):
        raise ValueError(f"{archivo.name}: se esperaba Byte, NoData 255 y una cuadrícula de 5 m sin giro")
    valores = banda.ReadAsArray()
    alto, ancho = valores.shape
    conteos = np.bincount(valores.ravel(), minlength=256)
    clases = {int(c): int(conteos[c]) for c in np.flatnonzero(conteos[:255])}
    if not clases or not clases.keys() <= COLORES[tipo].keys():
        raise ValueError(f"{archivo.name}: hay códigos sin simbología provisional")

    # Verifica la correspondencia espacial con la cuadrícula indicada.
    xmin, xmax, ymin, ymax = geometria_cuadricula(zona).GetEnvelope()
    if min(x + ancho * dx, xmax) <= max(x, xmin) or min(y, ymax) <= max(y + alto * dy, ymin):
        raise ValueError(f"{archivo.name}: no coincide con la extensión de su zona")

    web = gdal.Warp("", original, format="MEM", dstSRS="EPSG:3857", resampleAlg="near",
                    srcNodata=255, dstNodata=255, errorThreshold=0)
    codigos_web = web.ReadAsArray()
    rgba = np.zeros((256, 4), dtype=np.uint8)
    for codigo, color in COLORES[tipo].items():
        rgba[codigo] = (*bytes.fromhex(color[1:]), 255)
    pixeles = rgba[codigos_web]
    imagen = gdal.GetDriverByName("MEM").Create("", web.RasterXSize, web.RasterYSize, 4, gdal.GDT_Byte)
    for indice, interpretacion in enumerate((gdal.GCI_RedBand, gdal.GCI_GreenBand, gdal.GCI_BlueBand, gdal.GCI_AlphaBand)):
        salida = imagen.GetRasterBand(indice + 1)
        salida.SetColorInterpretation(interpretacion)
        salida.WriteArray(pixeles[:, :, indice])
    # El PNG no necesita un fichero de georreferenciación. Se publica la extensión en el JSON.
    gdal.GetDriverByName("PNG").CreateCopy(str(DESTINO / f"{identificador}.png"), imagen, options=["ZLEVEL=9"])
    (DESTINO / f"{identificador}.bin").write_bytes(valores.tobytes(order="C"))

    wx, wdx, _, wy, _, wdy = web.GetGeoTransform()
    a_geografico = osr.CoordinateTransformation(crs(3857), crs(4326))
    oeste, sur, _ = a_geografico.TransformPoint(wx, wy + web.RasterYSize * wdy)
    este, norte, _ = a_geografico.TransformPoint(wx + web.RasterXSize * wdx, wy)
    metadatos = {
        "archivoOrigen": nombre_archivo, "sha256Origen": hashlib.sha256(archivo.read_bytes()).hexdigest(),
        "crsOrigen": "EPSG:25830", "crsWeb": "EPSG:3857", "ancho": ancho, "alto": alto,
        "bandas": 1, "tipoPixel": "Byte", "noData": 255, "transformacion": transformacion,
        "limitesWeb": [[sur, oeste], [norte, este]],
        "clases": [{"codigo": c, "color": COLORES[tipo][c], "celdas": n} for c, n in clases.items()],
        "celdasNoData": int(conteos[255]),
    }
    (DESTINO / f"{identificador}.json").write_text(json.dumps(metadatos, indent=2) + "\n", encoding="utf-8")
    print(f"{identificador}: {ancho} x {alto}, códigos {list(clases)}, NoData {conteos[255]}")


if __name__ == "__main__":
    gdal.UseExceptions()
    # Evita que GDAL escriba metadatos auxiliares junto a los TIFF originales.
    gdal.SetConfigOption("GDAL_PAM_ENABLED", "NO")
    DESTINO.mkdir(parents=True, exist_ok=True)
    for identificador, nombre in ARCHIVOS.items():
        generar(identificador, nombre)
