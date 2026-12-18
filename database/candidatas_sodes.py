"""Proyección local de un lote revisado. Nunca escribe en el árbol público."""
import json
import re
from collections import Counter
from hashlib import sha256
from pathlib import Path
from exportar_sodes import validar

ROOT = Path(__file__).resolve().parents[1]
LOCAL = ROOT / 'Calicatas'
SOURCE = LOCAL / 'fichas_generadas'
OUT = LOCAL / 'revision_sodes'
PROFILE = """PROF_CODE DB_PROF_ID_NB PROF_PROV_NB PROF_ID_NB_REF NB_OF_HORIZON PROV_CODE
MUN_NAME LOCATION MTN_SHEET X_UTM_ETRS Y_UTM_ETRS SLOPE ALTITUDE LANDUSE PROF_COMMENTS
FAO74_CODE FAO74_NAME_ES USDA75_NAME USDA75_ORDER USDA75_SUBORDER USDA75_GGROUP REFERENCE""".split()
HORIZON = """PROF_CODE HOR_ID_NB HOR_CODE HOR_NAME HOR_ORDER_NB M_DEPTH_UPP M_THICKNESS
M_BOUNDARY M_COLOUR M_TEXTURE M_STRUCT M_CONSIST M_ROOTS M_INFILT A_PH A_EC A_CACO3
A_BDENSITY A_COARSEEL A_COARSE_SAND A_FINE_SAND A_SAND_TOT A_SILT A_CLAY A_C/N A_OM
A_EXCH_CA A_EXCH_MG A_EXCH_NA A_EXCH_K A_SUM_BASES_S A_CEC A_BASE_SAT_V HOR_COMMENTS""".split()
NUMBERS = set("""DB_PROF_ID_NB PROF_PROV_NB NB_OF_HORIZON MTN_SHEET X_UTM_ETRS Y_UTM_ETRS
SLOPE ALTITUDE HOR_ID_NB M_DEPTH_UPP M_THICKNESS M_INFILT A_PH A_EC A_CACO3 A_BDENSITY
A_SAND_TOT A_SILT A_CLAY A_C/N A_OM A_EXCH_CA A_EXCH_MG A_EXCH_NA A_EXCH_K A_SUM_BASES_S A_CEC A_BASE_SAT_V""".split())
CAT = {
    'PROV_CODE':['PROV_CODE','PROV_NAME','ISO 3166-2_ES'],
    'FAO74 LEGEND':['FAO74_CODE','FAO74_NAME_ES','FAO74_NAME_EN'],
    'HARMONI DESCRIP':['HARMONI_CODES','HARMONI_DESCRIPTION'],
    'REFERENCE SOURCE':['REF_CODE','REF_SOURCE_TXT'],
    'M_TEXTURE':['M_TEXTURE','Texture decrip_ES','Texture descrip_EN'],
    'M_STRUCTURE':['M_Structure','Struct descrip_ES','Struct descrip_EN'],
    'M_BOUNDARY':['M_BOUNDARY','Boundary descrip_ES','Boundary descrip_EN'],
    'M_COLOUR':['M_COLOUR','Colour descrip_ES','Colour descrip_EN'],
    'M_CONSIST':['M_CONSIST','Consist descrip_ES','Consist descrip_EN'],
    'M_ROOTS':['M_ROOTS','Roots_descrip_ES','Roots_descrip_EN']}
UNITS = {k:u for u,keys in {
    'cm':'M_DEPTH_UPP M_THICKNESS', 'm':'X_UTM_ETRS Y_UTM_ETRS ALTITUDE',
    '%':'SLOPE A_CACO3 A_COARSEEL A_COARSE_SAND A_FINE_SAND A_SAND_TOT A_SILT A_CLAY A_OM A_BASE_SAT_V',
    'mm h⁻¹':'M_INFILT', 'mS cm⁻¹':'A_EC', 'g cm⁻³':'A_BDENSITY',
    'cmol kg⁻¹':'A_EXCH_CA A_EXCH_MG A_EXCH_NA A_EXCH_K A_SUM_BASES_S A_CEC',
    'pH en agua · sin unidad':'A_PH', 'Relación sin unidad':'A_C/N'
}.items() for k in keys.split()}
CREDIT = {
    'cita':'Trueba, C., Garcia-Puerta, B., Millan, R., Schmid, T., Lago, C., & Montero, M. (2020). Georeferenced Spanish Soil Profile Database (SODES), versión 1.0. Zenodo.',
    'doi':'https://doi.org/10.5281/zenodo.5094759',
    'manual':'https://doi.org/10.5281/zenodo.5094729',
    'licencia':'https://creativecommons.org/licenses/by/4.0/',
    'cambios':'Datos originales SODES (2020). Selección de 50 perfiles y adaptación de su estructura para visualización interactiva en GeoParcelas Estudios.'}
RISK = re.compile(r'@|https?://|www\.|[a-z]:[\\/]|\\|(?:^|\s)/(?:users|home|tmp)/|\b(?:password|token|clave privada|teléfono|DNI|calle|avenida)\b|\b\d{8}[A-Z]\b|(?<!\d)(?:\+34\s*)?[679](?:[ -]?\d){8}\b', re.I)


def check(ok, msg):
    if not ok:
        raise ValueError(msg)


def project(row, keys):
    check(set(row) == set(keys), f'Esquema inesperado {set(row)^set(keys)}')
    for k,v in row.items():
        check(v is None or type(v) in ((int,float) if k in NUMBERS else (str,)), k)
        if isinstance(v,str) and k != 'REF_SOURCE_TXT':  # Se descarta el catálogo bibliográfico completo.
            check(not RISK.search(v), f'Revisar texto en {k}')
    return {k:row[k] for k in keys}


def candidate(f, code, place, count):
    check(set(f) == set('codigo localidad perfil horizontes referencia armonizacion catalogos procedencia'.split()), code)
    check(f['codigo']==code and f['localidad']==place and not RISK.search(place), code)
    origin = project(f['procedencia'], ['origen','access_sha256','excel_sha256'])
    check(origin['origen']=='SODES', code)
    p = project(f['perfil'], PROFILE)
    hs = [project(h,HORIZON) for h in f['horizontes']]
    ref = project(f['referencia'], ['PROF_CODE','REF_CODE'])
    harm = project(f['armonizacion'], ['PROF_CODE','HARMONI_CODES'])
    check(all(r['PROF_CODE']==code for r in [p,ref,harm,*hs]), code)
    check(len(hs)==count==p['NB_OF_HORIZON'] and count>0, code)
    order = [int(h['HOR_ORDER_NB']) for h in hs]
    check(order == sorted(set(order)), code)
    catalogs = []
    for c in f['catalogos']:
        check(set(c)=={'tabla','codigo','atributos'},code)
        table, key, attrs = c['tabla'], c['codigo'], c['atributos']
        fields = CAT[table]
        check(type(key) is str and not RISK.search(key),code)
        if attrs is not None:
            attrs = project(attrs,fields)
            check(attrs[fields[0]]==key,table)
        if table!='REFERENCE SOURCE':
            catalogs.append(dict(tabla=table,codigo=key,atributos=attrs))
    return dict(codigo=code,localidad=place,perfil=p,horizontes=hs,referencia=ref,
                armonizacion=harm,catalogos=catalogs,fuente=CREDIT,unidades=UNITS)


def generate():
    points = json.loads((ROOT/'datos/sodes/perfiles.geojson').read_bytes())
    validar(points)
    places = {p['properties']['codigo']:p['properties']['localidad'] for p in points['features']}
    manifest = (SOURCE/'manifiesto.json').read_bytes()
    # Huella privada fijada tras revisar textos. Nunca aceptar cambios en silencio.
    check(sha256(manifest).hexdigest()==(LOCAL/'manifiesto_revisado.sha256').read_text().strip(),
          'Lote distinto al revisado')
    entries = json.loads(manifest)
    check(len(entries)==50 and {m['codigo'] for m in entries}==places.keys(),'Códigos')
    check({p.name for p in SOURCE.glob('*.json')}=={'manifiesto.json','esquema.json',*(k+'.json' for k in places)},'Archivos')
    batch = {}
    for m in entries:
        check(set(m)=={'codigo','sha256','horizontes'} and type(m['horizontes']) is int,'Manifiesto')
        code = m['codigo']
        data = (SOURCE/(code+'.json')).read_bytes()
        check(sha256(data).hexdigest()==m['sha256'],code)
        batch[code] = candidate(json.loads(data),code,places[code],m['horizontes'])
    hs = [h for f in batch.values() for h in f['horizontes']]
    for key in ['HOR_CODE','HOR_ID_NB']:
        check(len(hs)==len({h[key] for h in hs if h[key]})==165,key)
    check(len({f['perfil']['DB_PROF_ID_NB'] for f in batch.values()})==50,'ID')
    files = {}
    for code,f in batch.items():
        encoded = (json.dumps(f,ensure_ascii=False,allow_nan=False,indent=2)+'\n').encode()
        check(json.loads(encoded)==f,code)
        files[code+'.json'] = encoded
    dest = OUT/'datos/sodes/fichas'
    dest.mkdir(parents=True,exist_ok=True)
    check(dest.resolve()==dest and not ({p.name for p in dest.iterdir()}-files.keys()),'Destino')
    hashes = {}
    for name,data in files.items():
        path = dest/name
        check(not path.exists() or path.read_bytes()==data,'Usar otro lote para cambios')
        if not path.exists():
            with path.open('xb') as stream:
                stream.write(data)
        check(path.read_bytes()==data,name)
        hashes[name] = sha256(data).hexdigest()
    (OUT/'huellas.json').write_text(json.dumps(hashes,indent=2),encoding='utf8')
    report(batch,hs)


def report(batch,hs):
    labels = dict(re.findall(r"([\w/]+)'?:'([^']+)'",(ROOT/'ficha-sodes.js').read_text(encoding='utf8').split('const grupos')[0]))
    rows = ['# Revisión local SODES · 50 perfiles / 165 horizontes',
            '50 SHA-256 de origen verificados. Archivos y SHA-256 de salida en huellas.json.',
            'Sin conversión. Unidades del manual SODES, pp. 8–11. Métodos individuales sin verificar.',
            'Se excluyen procedencia interna (origen y huellas Access/Excel) y catálogo REFERENCE SOURCE (REF_SOURCE_TXT bibliográfico con nombres de terceros). REF_CODE se conserva.',
            'Escaneo de textos superado. No certifica ausencia de datos personales ni derechos de terceros.',
            'Revisar comentarios, topónimos, referencias y códigos antes de autorizar.',
            '','|Grupo|Código|Definición|Tipo JSON|Unidad|Nulos|Vacíos|','|---|---|---|---|---|---|---|']
    for group,records in [('perfil',[f['perfil'] for f in batch.values()]),('horizontes',hs),
                          *[(g,[f[g] for f in batch.values()]) for g in ['referencia','armonizacion']]]:
        for k in records[0]:
            vs = [r[k] for r in records]
            unit = UNITS.get(k,'No aplica')
            rows.append(f"|{group}|{k}|{labels.get(k,k)}|{'número' if k in NUMBERS else 'texto'}|{unit}|{vs.count(None)}|{vs.count('')}|")
    rows.append('\n## Catálogos técnicos originales (texto)')
    for t,keys in CAT.items():
        if t!='REFERENCE SOURCE':
            rows.append('- '+t+' · '+', '.join(keys))
    rows.append('\n## Controles por perfil · consultar códigos de armonización en tabla 4 del manual')
    for code,f in batch.items():
        h = f['horizontes']
        warnings = Counter('nulo' if x['M_THICKNESS'] is None else 'no positivo' for x in h if not x['M_THICKNESS'] or x['M_THICKNESS']<0)
        gaps = sum(a['M_THICKNESS'] is not None and a['M_DEPTH_UPP']+a['M_THICKNESS']!=b['M_DEPTH_UPP'] for a,b in zip(h,h[1:]))
        missing = [c['codigo'] for c in f['catalogos'] if c['atributos'] is None]
        rows.append(f"- {code} · {len(h)} horizontes · espesores {dict(warnings)} · discontinuidades {gaps} · sin correspondencia literal {missing} · armonización {f['armonizacion']['HARMONI_CODES']}")
    (OUT/'informe.md').write_text('\n'.join(rows)+'\n',encoding='utf8')


if __name__=='__main__':
    generate()
