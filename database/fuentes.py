"""Lectura local de las exportaciones. No abre conexiones."""
from hashlib import file_digest, sha256
import json
from pathlib import Path
import re
import shutil
import struct
import subprocess

from shapely import to_wkb, set_srid
from shapely.geometry import shape, MultiPolygon, box

ROOT = Path(__file__).resolve().parents[1]
EXP = ROOT / "Exportacion_GeoParcelas"
ZONAS = [
    ("Salamanca", 37, 1288, "Ciperez", "ciperez", "Cipérez (Salamanca)", "278498"),
    ("Avila", 5, 402, "Urraca_Miguel", "urraca-miguel", "Urraca-Miguel (Ávila)", "278753"),
    ("Caceres", 10, 11254, "Jarilla", "jarilla", "Jarilla (Cáceres)", "279768"),
]
CLAVE = "provincia municipio agregado zona poligono parcela recinto".split()
ESTADO = "GCS_unknown; EPSG:4326 provisional; datum sin confirmar"


def exigir(ok, mensaje):
    if not ok:
        raise ValueError(mensaje)


def ewkb(g, srid):
    return to_wkb(set_srid(g, srid), hex=True, include_srid=True)


def entidades(path):
    # Una sola cadena de origen. Decodificar una entidad por vez y enviar a
    # PostgreSQL su texto sin redondear los decimales de properties.
    texto = path.read_text(encoding="utf-8-sig")
    inicio = re.match(r'\s*\{\s*"type"\s*:\s*"FeatureCollection"\s*,\s*"features"\s*:\s*\[\s*', texto)
    exigir(inicio, f"{path.name}: revisar cabecera o CRS")
    pos = inicio.end()
    decoder = json.JSONDecoder()
    while True:
        f, fin = decoder.raw_decode(texto, pos)
        exigir(f["type"] == "Feature" and "crs" not in f and "crs" not in f["geometry"], path.name)
        yield f, texto[pos:fin]
        sep = re.compile(r'\s*,\s*').match(texto, fin)
        if not sep:
            exigir(re.fullmatch(r'\s*\]\s*\}\s*', texto[fin:]), f"{path.name}: revisar final o CRS")
            break
        pos = sep.end()


def vector(tipo):
    vistos = set()
    resumen = json.loads((ROOT / "datos/analisis-incendios/resumen.json").read_bytes())
    hashes = {k: v for zona in resumen["zonas"] for k, v in zona["fuentes"].items()}
    for provincia, cod, n, lugar, _, nombre, fuego in ZONAS:
        sig = tipo == "sigpac"
        path = (EXP / "SIGPAC" / f"SIGPAC_{provincia}.geojson" if sig else
                EXP / "Perimetros_Incendios" / f"Incendio_{lugar}_{provincia}.geojson")
        with path.open("rb") as archivo:
            exigir(file_digest(archivo, "sha256").hexdigest() == hashes[path.relative_to(ROOT).as_posix()],
                   f"{path.name}: fuente distinta de la auditada, revisar antes de importar")
        cantidad = 0
        for cantidad, (f, original) in enumerate(entidades(path), 1):
            ref = f"{path.name} #{cantidad}"
            p = f["properties"]
            fila = dict(fuente=path.relative_to(ROOT).as_posix(), feature_id=f["id"])
            if sig:
                a = {k.lower(): v for k, v in p.items()}
                clave = tuple(a[k] for k in CLAVE)
                exigir(clave[0] == cod and all(type(v) is int for v in clave), ref)
                campo = "dn_surface" if cod == 10 else "SUPERFICIE"
                exigir(campo in p, ref)
                fila.update(zip(CLAVE, clave))
                fila.update(uso_sigpac=a["uso_sigpac"], campo_superficie=campo,
                            referencia=a.get("c_refrec"), id_origen=a.get("id"),
                            geom_original=None, incidencia=None)
            else:
                clave = p["id"]
                exigir(clave == fuego, ref)
                fila.update(id_effis=clave, nombre=nombre, municipio=p.get("COMMUNE"),
                            provincia=p.get("PROVINCE"), fecha=p.get("FIREDATE"),
                            fecha_fin=p.get("FINALDATE"), superficie_ha=p.get("AREA_HA"),
                            estado_crs=ESTADO)
            exigir(clave not in vistos, f"Duplicado {ref}: {clave}")
            vistos.add(clave)
            geo = f["geometry"]
            exigir(geo["type"] in ("Polygon", "MultiPolygon"), ref)
            partes = [geo["coordinates"]] if geo["type"] == "Polygon" else geo["coordinates"]
            for parte in partes:
                exigir(parte, ref)
                for r in parte:
                    exigir(len(r) >= 4 and r[0] == r[-1] and
                           all(-180 <= x <= 180 and -90 <= y <= 90 for x, y in r), ref)
            g = shape(geo)
            if g.geom_type == "Polygon":
                g = MultiPolygon([g])
            if not g.is_valid and sig and cod == 10 and p.get("id") == 15496:
                exigir(sha256(to_wkb(g, byte_order=1)).hexdigest() ==
                       "2005250d41ffb25785d56b6b91d8eb40d5387144dd2afe68c0fd48597d069b66"
                       and len(g.geoms) == 2 and g.geoms[0].area == 0, ref)
                fila.update(geom_original=ewkb(g, 4326),
                            incidencia="Parte 1 degenerada sin área. Análisis solo con la parte 2.")
                g = MultiPolygon([g.geoms[1]])
                print(ref, fila["incidencia"])
            exigir(g.is_valid and not g.is_empty, f"Geometría inválida o vacía: {ref}")
            fila["geom"] = ewkb(g, 4326)
            yield fila, original
        exigir(cantidad == (n if sig else 1), f"{path.name}: conteo {cantidad}")
        print(path.name, cantidad)


def catalogo(elevacion=False):
    import tifffile

    for i, (_, _, _, _, slug, zona, _) in enumerate(ZONAS, 1):
        tipos = [("Slope", "pendiente"), ("Aspect", "orientacion")]
        if elevacion:
            tipos.append(("MDT" if i == 3 else "Altitud", "elevacion"))
        for nombre, variable in tipos:
            path = EXP / "Raster_Terreno" / f"Fire_{nombre}_F{i:03}.tif"
            with tifffile.TiffFile(path) as tif:
                m, page = tif.geotiff_metadata, tif.pages[0]
                w, h = page.imagewidth, page.imagelength
                tipo, nd = str(page.dtype), float(page.nodata)
                exigir(len(tif.pages) == page.samplesperpixel == 1 and
                       m["ProjectedCSTypeGeoKey"] == 25830 and m["GTRasterTypeGeoKey"] == 1
                       and m["ModelPixelScale"] == [5, 5, 0] and "ModelTransformation" not in m,
                       path.name)
                a, b, c, x, y, z = m["ModelTiepoint"]
                exigir(a == b == c == z == 0 and 42113 in page.tags, path.name)
            tr = [x, 5, 0, y, 0, -5]
            digest = sha256(path.read_bytes()).hexdigest()
            if variable != "elevacion":
                meta = ROOT / "datos" / "raster-web" / f"{variable}-{slug}.json"
                d = json.loads(meta.read_bytes())
                exigir((path.name, digest, w, h, tr, tipo, nd) ==
                       (d["archivoOrigen"], d["sha256Origen"], d["ancho"], d["alto"],
                        d["transformacion"], "uint8", 255), f"Revisar {path.name} y {meta.name}")
            else:
                exigir(tipo == "float32", path.name)
            print(path.name, w, h, tipo, nd, tr, digest)
            yield dict(fuente=path.relative_to(ROOT).as_posix(), sha256=digest, zona=zona,
                       variable=variable, srid=25830, ancho=w, alto=h, bandas=1, tipo=tipo,
                       nodata=nd, transformacion=tr, geom=ewkb(box(x, y-5*h, x+5*w, y), 25830))


def teselas(meta, programa):
    # Nunca ejecutar el SQL producido por raster2pgsql. Extraer solo WKB hexadecimal.
    exe = programa or shutil.which("raster2pgsql")
    exigir(exe, "Indica --raster2pgsql con la ruta del ejecutable de PostGIS")
    path = ROOT / meta["fuente"]
    cmd = [exe, "-a", "-k", "-t", "256x256", str(path), "public.lote"]
    resultado = subprocess.run(cmd, check=True, stdout=subprocess.PIPE)
    w, h = meta["ancho"], meta["alto"]
    x, _, _, y, _, _ = meta["transformacion"]
    pendientes = {(u, v) for u in range(0, w, 256) for v in range(0, h, 256)}
    byte = meta["tipo"] == "uint8"
    if byte:
        slug = next(z[4] for z in ZONAS if z[5] == meta["zona"])
        copia = (ROOT / "datos" / "raster-web" / f"{meta['variable']}-{slug}.bin").read_bytes()
        exigir(len(copia) == w*h, path.name)
    for match in re.finditer(rb"'([0-9a-fA-F]+)'::raster", resultado.stdout):
        hexwkb = match[1].decode("ascii")
        raw = bytes.fromhex(hexwkb)
        cab = struct.unpack_from("<BHH6diHHB", raw)
        u, v = round((cab[5]-x)/5), round((y-cab[6])/5)
        nx, ny = min(256, w-u), min(256, h-v)
        exigir((u, v) in pendientes and cab == (1, 0, 1, 5, -5, x+5*u, y-5*v, 0, 0,
                                                25830, nx, ny, 68 if byte else 74), path.name)
        pendientes.remove((u, v))
        size = 1 if byte else 4
        exigir(struct.unpack_from("<B" if byte else "<f", raw, 62)[0] == meta["nodata"]
               and len(raw) == 62+size*(1+nx*ny), path.name)
        if byte:
            exigir(raw[63:] == b"".join(copia[j*w+u:j*w+u+nx] for j in range(v, v+ny)),
                   f"Valores de celda diferentes: {path.name}")
        yield dict(fuente=meta["fuente"], col_px=u, fila_px=v, rast=hexwkb)
    exigir(not pendientes and sha256(path.read_bytes()).hexdigest() == meta["sha256"], path.name)
