"""Diccionario y revisión de derechos. Solo escribe en Calicatas."""
from collections import Counter, defaultdict
import csv
from decimal import Decimal
import re
from fichas_sodes import P, H, A, R, LOCAL, cargar, exigir

DESCRIPCIONES = dict(linea.split(" ", 1) for linea in """DB_PROF_ID_NB Identificador numérico interno del perfil
PROF_CODE Código de perfil
PROV_CODE Código de provincia
PROF_PROV_NB Número provincial del perfil
X_UTM_ETRS Coordenada este de origen
Y_UTM_ETRS Coordenada norte de origen
MTN_SHEET Hoja MTN
MUN_NAME Municipio de origen
LOCATION Descripción de la localización
LANDUSE Uso del suelo
SLOPE Pendiente
ALTITUDE Altitud
REFERENCE Referencia original
PROF_ID_NB_REF Identificador del perfil en la referencia
NB_OF_HORIZON Número declarado de horizontes
FAO74_NAME_ES Denominación FAO74 en español
FAO74_NAME_EN Denominación FAO74 en inglés
FAO74_CODE Código FAO74
PROF_COMMENTS Comentarios del perfil
USDA75_NAME Denominación USDA75
USDA75_ORDER Orden USDA75
USDA75_SUBORDER Suborden USDA75
USDA75_GGROUP Gran grupo USDA75
HOR_ID_NB Identificador numérico del horizonte
HOR_CODE Código del horizonte
HOR_ORDER_NB Orden del horizonte
HOR_NAME Designación del horizonte
M_DEPTH_UPP Límite superior
M_THICKNESS Espesor registrado
M_COLOUR Código original de color
M_BOUNDARY Límite del horizonte
M_TEXTURE Textura
M_STRUCT Estructura
M_Structure Código de estructura
M_CONSIST Consistencia
M_ROOTS Raíces
M_INFILT Infiltración
A_PH pH
A_EC Conductividad eléctrica
A_CACO3 Carbonato cálcico
A_BDENSITY Densidad aparente
A_COARSEEL Elementos gruesos
A_COARSE_SAND Arena gruesa
A_FINE_SAND Arena fina
A_SAND_TOT Arena total
A_SILT Limo
A_CLAY Arcilla
A_C/N Relación carbono/nitrógeno
A_OM Materia orgánica
A_EXCH_CA Calcio de intercambio
A_EXCH_MG Magnesio de intercambio
A_EXCH_NA Sodio de intercambio
A_EXCH_K Potasio de intercambio
A_SUM_BASES_S Suma de bases
A_CEC Capacidad de intercambio catiónico
A_BASE_SAT_V Saturación de bases
HOR_COMMENTS Comentarios del horizonte
HARMONI_CODES Código de armonización
HARMONI_DESCRIPTION Descripción de armonización
REF_CODE Identificador de la referencia
REF_SOURCE_TXT Texto de la fuente bibliográfica
PROV_NAME Nombre de provincia""".splitlines())
GRUPOS = {
    "Estructura": "HOR_CODE HOR_ORDER_NB HOR_NAME NB_OF_HORIZON",
    "Clasificación y uso": "FAO74_CODE FAO74_NAME_ES USDA75_NAME USDA75_ORDER USDA75_SUBORDER USDA75_GGROUP LANDUSE",
    "Morfología": "M_DEPTH_UPP M_THICKNESS M_COLOUR M_BOUNDARY M_TEXTURE M_STRUCT M_CONSIST M_ROOTS M_INFILT",
    "Física": "A_BDENSITY A_COARSEEL A_COARSE_SAND A_FINE_SAND A_SAND_TOT A_SILT A_CLAY",
    "Química": "A_PH A_EC A_CACO3 A_C/N A_OM A_EXCH_CA A_EXCH_MG A_EXCH_NA A_EXCH_K A_SUM_BASES_S A_CEC A_BASE_SAT_V",
}
RIESGOS = {
    "correo": r"[\w.+-]+@[\w.-]+\.\w+",
    "teléfono o secuencia numérica": r"(?<!\d)(?:\+34[ .-]?)?(?:\d[ .-]?){9}(?!\d)",
    "identificador personal posible": r"\b(?:[XYZ]\d{7}|\d{8})[A-Z]\b",
    "URL o ruta": r"https?://|[A-Z]:\\|www\.",
    "posible dirección": r"\b(?:calle|avenida|domicilio|carretera|finca|propietario)\b",
    "posible autor o nombre": r"\b[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+ [A-ZÁÉÍÓÚÑ][a-záéíóúñ]+\b",
    "derechos": r"copyright|licen[cs]|creative commons|CC[- ]BY|©",
}


def intervalos(hs):
    if len(hs) < 2:
        return None
    salida = []
    for h in hs:
        x, e = h["M_DEPTH_UPP"], h["M_THICKNESS"]
        if type(x) not in (int,float) or type(e) not in (int,float) or x < 0 or e <= 0:
            return None
        x, e = Decimal(str(x)), Decimal(str(e))
        if salida and salida[-1][1] != x:
            return None
        salida.append((x, x+e))
    return salida


def filas_por_tabla(fichas):
    todas = defaultdict(list)
    vistos = set()
    for f in fichas.values():
        for tabla, nombre in [(P,"perfil"),(A,"armonizacion"),(R,"referencia")]:
            todas[tabla].append(f[nombre])
        todas[H].extend(f["horizontes"])
        for cat in f["catalogos"]:
            k = cat["tabla"],cat["codigo"]
            if k not in vistos and cat["atributos"] is not None:
                todas[k[0]].append(cat["atributos"])
                vistos.add(k)
    return todas


def ausente(x):
    return x is None or isinstance(x,str) and not x.strip()


def diccionario(fichas, meta):
    tablas = filas_por_tabla(fichas)
    relaciones = {(r["hija"],r["campo"]):r for r in meta["relaciones"]}
    for t, info in sorted(meta["tablas"].items()):
        registros = tablas[t]
        for c in info["campos"]:
            k = c["nombre"]
            valores = [f[k] for f in registros]
            n = len(valores)
            faltan = sum(map(ausente,valores))
            nulos = valores.count(None)
            rel = relaciones.get((t,k))
            destino = ""
            sin = ""
            if rel:
                destino = rel["padre"]+"."+rel["clave"]
                claves = {f[rel["clave"]] for f in tablas[rel["padre"]]}
                sin = sum(not ausente(v) and v not in claves for v in valores)
            grupo = next((g for g,lista in GRUPOS.items() if k in lista.split()), "Privado")
            if t not in (P,H):
                grupo = "Privado"
            if k == "PROF_CODE":
                grupo = "Código ya público, enlaces privados"
            estado = "Pendiente de interpretación"
            if k in ("PROF_CODE","HOR_CODE","NB_OF_HORIZON","HOR_ORDER_NB","REF_CODE"):
                estado = "Clave o recuento cotejado"
            if rel and k not in ("PROF_CODE","REF_CODE"):
                estado = "Solo coincidencias literales, semántica pendiente"
            unidad = "m (Excel de origen)" if k in ("X_UTM_ETRS","Y_UTM_ETRS") else "Sin documentar / no aplica"
            descripcion = DESCRIPCIONES.get(k, "Descripción de catálogo "+t+" según el nombre original")
            if k == "ISO 3166-2_ES":
                descripcion = "Identificador territorial ISO 3166-2 ES"
            yield [t,k,descripcion,c["tipo_dao"],unidad,n,nulos,faltan-nulos,
                   round(100*faltan/n,2) if n else "Sin muestra",destino,sin,estado,grupo]


def revisar(fichas, meta):
    campos = list(diccionario(fichas,meta))
    with (LOCAL/"diccionario_sodes.csv").open("w",encoding="utf-8-sig",newline="") as out:
        writer = csv.writer(out,delimiter=";")
        writer.writerow(["Tabla","Campo","Descripción orientativa","Tipo DAO","Unidad","Registros","Nulos",
                         "Vacíos","Ausentes (%)","Relación","Sin coincidencia literal","Interpretación","Propuesta"])
        writer.writerows(campos)
    avisos = set()
    for codigo,f in fichas.items():
        for fila in [f["perfil"],f["referencia"],f["armonizacion"],*f["horizontes"],
                     *(c["atributos"] for c in f["catalogos"] if c["atributos"])]:
            for k,v in fila.items():
                if not isinstance(v,str):
                    continue
                for motivo,patron in RIESGOS.items():
                    if re.search(patron,v,0 if motivo.startswith("posible autor") else re.I):
                        avisos.add((codigo,k,motivo))
    graficos = sum(bool(intervalos(f["horizontes"])) for f in fichas.values())
    referencias = {f["referencia"]["REF_CODE"] for f in fichas.values()}
    motivos = Counter()
    for f in fichas.values():
        hs = f["horizontes"]
        if intervalos(hs):
            continue
        if any(ausente(h["M_THICKNESS"]) for h in hs):
            motivos["espesor ausente"] += 1
        elif any(h["M_THICKNESS"] <= 0 for h in hs):
            motivos["espesor no positivo"] += 1
        else:
            motivos["límites o continuidad por revisar"] += 1
    lineas = [
        "# Revisión privada de fichas SODES", "",
        "Origen: tablas sodes de PostgreSQL, procedentes de Access y la selección verificada en Excel. "
        "Las referencias se enlazan por REF_CODE. Las etiquetas del diccionario son orientativas. "
        "Se conservan los tipos DAO y los nulos. Las cadenas vacías se cuentan por separado. "
        "Denominadores: perfiles, horizontes o filas distintas de catálogo con enlace literal. "
        "Las etiquetas de las clasificaciones y los códigos originales no acreditan equivalencia entre sistemas.",
        f"Se han identificado {len(referencias)} fuentes bibliográficas distintas. "
        "La presencia de referencias no concede derechos de redistribución. No se ha acreditado una licencia "
        "para difundir mediciones, textos o diccionarios. Solicitar al titular las condiciones, versión, "
        "cita, alcance de reutilización y atribución de cada fuente. No aplicar la licencia del visor a estos datos.",
        f"Perfiles con intervalos representables: {graficos}. En los restantes se muestra la lista. "
        "Para representar un intervalo se suma el espesor al límite superior, solo si hay al menos dos horizontes, "
        "espesores positivos y continuidad de todas las interfaces. Es una representación numérica condicionada "
        "a que ambos campos compartan escala. La unidad no consta. No se escribe un campo inferior original.",
        "Solo las coordenadas UTM de origen tienen metros documentados en el Excel. Los grados de los puntos "
        "públicos corresponden a EPSG:4326. No asignar unidades, métodos, fracciones ni porcentajes por intuición.",
        "", "## Lista positiva propuesta, sin autorización de publicación", "",
        "La autorización vigente solo cubre los cuatro datos del mapa. Revisar separadamente cada grupo "
        "para los códigos autorizados. No divulgar JSON privados ni transferir sus campos automáticamente."]
    for grupo,lista in GRUPOS.items():
        lineas.append(f"- **{grupo}**: {lista}.")
    lineas.extend(["","Revisar primero estructura, después clasificación, morfología y análisis. "
                   "Requieren derechos, unidades y métodos comprobados cuando correspondan. "
                   "Mantener privados comentarios, ubicación detallada, textos de terceros, identificadores "
                   "internos, coordenadas UTM, armonización, huellas y catálogos. Revisar manualmente las "
                   "referencias antes de proponer una cita abreviada.",
                   "", "## Selección y referencias privadas", "",
                   "|Perfil|Horizontes|Gráfico|Referencia|", "|---|---:|---|---|"])
    for c,f in fichas.items():
        ref = re.sub(r"[^\w .-]"," ",str(f["referencia"]["REF_CODE"]))
        lineas.append(f"|{c}|{len(f['horizontes'])}|{'Sí' if intervalos(f['horizontes']) else 'No'}|{ref}|")
    lineas += ["","## Casos sin escala",""]
    lineas += [f"- {motivo}: {n} perfiles." for motivo,n in motivos.items()]
    lineas += ["","## Fuentes que requieren autorización","",
               "El texto bibliográfico original se conserva en las fichas privadas. Los siguientes "
               "identificadores no acreditan derechos. Revisar cada fuente y conservar evidencia escrita."]
    for ref in sorted(referencias):
        codigos = [c for c,f in fichas.items() if f["referencia"]["REF_CODE"] == ref]
        identificador = re.sub(r"[^\w .-]"," ",str(ref))
        lineas.append(f"- {identificador} · {', '.join(codigos)} · Licencia sin confirmar.")
    lineas += ["","## Alertas de revisión manual","",
               "Los patrones pueden omitir nombres, iniciales y otros datos personales o detectar falsos positivos. "
               "Examinar siempre el texto libre completo, la bibliografía y el riesgo de identificar fincas "
               "al cruzar ubicación y descripciones. No se han enviado datos a servicios externos.",
               f"Señales por perfil, campo y patrón: {len(avisos)}."]
    lineas.extend(f"- {n} señales de {motivo}" for motivo,n in Counter(x[2] for x in avisos).most_common())
    lineas.extend(f"- {c} · {campo} · {motivo}" for c,campo,motivo in sorted(avisos))
    (LOCAL/"revision_publicacion_sodes.md").write_text("\n\n".join(lineas[:6])+"\n"+"\n".join(lineas[6:]),encoding="utf8")
    print(len(campos),"campos,",graficos,"perfiles con intervalos coherentes,",len(referencias),
          "referencias distintas,",len(avisos),"alertas privadas.")


if __name__ == "__main__":
    revisar(*cargar())
