# GeoParcelas Estudios en dos ordenadores

Cada servidor conserva su propia base. GitHub distribuye código, vectores y productos web. Copia por separado los GeoTIFF autorizados a `Exportacion_GeoParcelas/Raster_Terreno/` en el segundo ordenador. No se necesitan credenciales en archivos ni una copia del directorio interno de PostgreSQL. Todos los comandos parten de la raíz del proyecto en PowerShell. Usa Python 3.13, PostgreSQL 18 y PostGIS 3 con las herramientas de línea de comandos para teselar.

## Preparación y ensayo

```powershell
python -m pip install -r .\database\requirements.txt
$env:Path = "$env:ProgramFiles\PostgreSQL\18\bin;$env:Path"
python .\database\importar_estudios.py todo --teselas
```

La ruta del conversor se puede indicar con `--raster2pgsql "ruta al ejecutable"`. [Configuración de ejemplo](configuracion.ejemplo.ps1) solo modifica la sesión actual. Sin conversor omite `--teselas` para ensayar el catálogo. Sin TIFF puedes ensayar `sigpac` o `effis` por separado. Sin opciones de conexión el lector nunca solicita contraseña. Para repetir las pruebas de derivados, diferencias y sintaxis instala opcionalmente `python -m pip install pglast==8.9` y ejecuta `python .\database\test_estudios.py`.

## Creación manual

En pgAdmin conecta con **Geoparcelas_Estudios**, usuario postgres, localhost, puerto 5432. Antes de ejecutar un archivo comprueba la base en la herramienta de consultas.

```sql
SELECT current_database(), current_user;
SELECT name, default_version, installed_version
FROM pg_available_extensions WHERE name IN ('postgis','postgis_raster');
```

Una versión disponible y una instalada son estados distintos. Solo en un ordenador nuevo crea la base vacía con ese nombre, ejecuta [00_base_opcional.sql](00_base_opcional.sql) y carga los dos conjuntos iniciales en orden. Omite este bloque en el ordenador con las 6 zonas y los 807 fragmentos.

```powershell
python .\database\importar.py --importar
python .\database\importar_mfe.py --importar
```

1. Abre y ejecuta [01_tablas.sql](01_tablas.sql). Crea SIGPAC, EFFIS y el catálogo con índices espaciales.
2. Si aparece postgis_raster disponible y quieres las celdas dentro de PostgreSQL, ejecuta [02_teselas.sql](02_teselas.sql). Si falta la extensión, conserva el catálogo y los TIFF locales. Podrás ejecutar el segundo archivo y repetir la etapa ráster con `--teselas` más adelante.

Como alternativa a abrir los archivos en pgAdmin, estos comandos ejecutan los mismos scripts desde la terminal. Ejecuta el segundo solo con soporte ráster.

```powershell
psql -X -W -h localhost -p 5432 -U postgres -d Geoparcelas_Estudios -v ON_ERROR_STOP=1 -f .\database\01_tablas.sql
psql -X -W -h localhost -p 5432 -U postgres -d Geoparcelas_Estudios -v ON_ERROR_STOP=1 -f .\database\02_teselas.sql
```

## Importación y comprobación

Ejecuta cada línea por separado. Introduce la contraseña en el terminal. Si falla un paso, lee el error antes de continuar. Para registrar únicamente el catálogo omite `--teselas` en ambas líneas que lo usan. Con `--elevacion` en ensayo, importación ráster y comprobación también se incluyen los tres TIFF adicionales.

```powershell
python .\database\importar_estudios.py sigpac --importar
python .\database\importar_estudios.py effis --importar
python .\database\importar_estudios.py raster --importar --teselas
python .\database\importar_estudios.py todo --comprobar --teselas
```

Cada importación constituye una transacción independiente. Se envían hasta 200 entidades o 8 teselas por lote. Las claves existentes se omiten y se comparan todos los campos proyectados, los atributos JSONB y los bytes espaciales. Una diferencia cancela toda esa etapa. La secuencia de identidad puede dejar huecos. Una repetición sin cambios debe añadir cero filas. Los errores salen por stderr y el proceso termina con código 1. No publiques registros de error locales. La comprobación de solo lectura coteja los originales con las tablas, incluidos MFE y cuadrículas. Los totales globales inesperados requieren revisión y nunca se eliminan filas automáticamente.

En pgAdmin ejecuta por separado los SELECT de [03_comprobar.sql](03_comprobar.sql) y, con teselas, [04_comprobar_teselas.sql](04_comprobar_teselas.sql). Espera 6 zonas, 807 MFE, 12 944 SIGPAC, 3 EFFIS, 6 fichas temáticas y 132 teselas. Con elevación se añaden 3 fichas y 66 teselas. Debe haber cero claves repetidas y cero problemas en las geometrías de análisis. El recuento por intersección incluye contactos de borde y no equivale al número de áreas positivas.

## Inventario y decisiones científicas

- **Cuadrículas y MFE.** Dos GeoJSON de cuadrículas y cuatro recortes MFE en datos ya tienen tablas. Los MFE_41_Clip y MFE_43C_Clip locales contienen 90 y 145 entidades. El informe de exportación señala MFE_43A_Clip vacío. No se agregan recortes alternativos ni las tres respuestas WFS intermedias (96, 64 y 217 entidades). Se mantienen las limitaciones de procedencia y edición MFE. Los cuatro ejemplos de demo son ficticios.
- **SIGPAC.** En Exportacion_GeoParcelas/SIGPAC se leen SIGPAC_Salamanca, SIGPAC_Avila y SIGPAC_Caceres (.geojson). La clave combina provincia, municipio, agregado, zona SIGPAC, polígono, parcela y recinto. Hay 1 288, 402 y 11 254 claves respectivamente. La zona SIGPAC no identifica la cuadrícula. Se conservan C_REFREC con sus ceros iniciales o id en Cáceres, feature_id y las propiedades completas. SUPERFICIE y dn_surface se conservan sin asignar unidades. USO_SIGPAC o uso_sigpac identifica el uso. Las campañas están pendientes. La clave corresponde a esta instantánea y requeriría versión para varias campañas.
- **Incidencia SIGPAC.** En Cáceres, id 15496, clave (10,35,0,0,7,88,5), la primera parte solo tiene dos puntos distintos y área cero. La huella SHA-256 del WKB en orden little-endian limita la excepción a esa geometría. geom_original conserva ambas partes y geom solo la segunda, sin mover vértices. Otros errores de validez detienen la operación. Los archivos permanecen intactos.
- **EFFIS.** En Perimetros_Incendios se leen Incendio_Ciperez_Salamanca, Incendio_Urraca_Miguel_Avila e Incendio_Jarilla_Caceres (.geojson). Los identificadores son 278498, 278753 y 279768. nombre es la etiqueta de estudio. COMMUNE conserva Puertas, Ávila y Navaconcejo, respectivamente. PROVINCE, FIREDATE, FINALDATE y AREA_HA proceden de cada registro. Las fechas no presuponen huso horario. El informe CSV histórico señala CRS desconocido. Los seis vectores nuevos omiten CRS explícito y se leen en longitud/latitud. En EFFIS el datum GCS_unknown sigue sin confirmar y EPSG:4326 es provisional. No se ajustan perímetros. Los hashes de los vectores se cotejan con resumen.json.

| Zona | TIFF Slope y Aspect | Ancho × alto | Esquina superior izquierda EPSG:25830 | Teselas por capa |
|---|---|---|---|---|
| Cipérez | F001 | 833 × 1089 | 221442.5, 4543437.5 | 20 |
| Urraca-Miguel | F002 | 857 × 1006 | 371892.5, 4506152.5 | 16 |
| Jarilla | F003 | 1172 × 1327 | 240956.28149666992, 4452390.245740395 | 30 |

Los seis Fire_Slope y Fire_Aspect son de una banda uint8, NoData 255, píxel de 5 × 5 m, sin rotación. Jarilla usa Fire_Aspect_F003.tif aunque el CSV cita Orientacion. No hay equivalencia documentada en grados, porcentajes ni rumbos. Los tres adicionales Fire_Altitud_F001, Fire_Altitud_F002 y Fire_MDT_F003 son float32, una banda, NoData próximo a 3,4 × 10³⁸. F001 tiene otra malla (802 × 1068, origen 221597.5, 4543432.5). No asumas alineación por nombre.

El catálogo conserva ruta relativa, SHA-256, transformación y huella. raster2pgsql genera teselas de hasta 256 × 256 sin reproyectar, sin relleno y conservando teselas NoData. Se extrae solo el WKB y se revisa su cabecera. Los seis rásteres temáticos se contrastan con los hashes JSON y cada celda con los BIN de raster-web. PNG, BIN, JSON, TFW, XML, tablas de atributos DBF, CPG y pirámides OVR son auxiliares, no capas adicionales. Los bloqueos de edición se excluyen.

**Resultados provisionales.** datos/analisis-incendios contiene resumen.json y nueve GeoJSON comprimidos. Por Cipérez, Urraca-Miguel y Jarilla hay una máscara EFFIS × cuadrícula cada una, 54/30/128 fragmentos MFE y 364/260/5991 intersecciones SIGPAC. La revisión de fuentes registrada es ecbe0a5773814e54b54481144cb8c19e3975ea4c. Se conservan como productos reproducibles del visor. Para análisis nuevos conviene calcular primero ST_Intersection en EPSG:25830 con las fuentes revisadas y materializar solo consultas costosas repetidas con su revisión y estado provisional. Las coincidencias espaciales no demuestran daños ni cambios forestales.
