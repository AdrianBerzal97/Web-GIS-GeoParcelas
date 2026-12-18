[**Español**](README_ES.md) · [English](README.md)

# GeoParcelas Estudios · Web GIS

**Visor geoespacial interactivo desarrollado con JavaScript, Leaflet y GeoJSON para consulta, análisis geométrico y edición de información territorial.**

[**Abrir aplicación web**](https://adrianberzal97.github.io/Web-GIS-GeoParcelas/) · [**Explorar el código**](https://github.com/AdrianBerzal97/Web-GIS-GeoParcelas)

> **Estado de la publicación:** seis cuadrículas, las 16 capas temáticas originales y la capa de puntos SODES, disponibles bajo demanda.

## Visión general

GeoParcelas Estudios es una aplicación web cartográfica modular que permite trabajar con entidades poligonales, consultar sus atributos, comparar geometrías, medir sobre el mapa y realizar operaciones de dibujo y edición. Funciona directamente en el navegador y puede desplegarse como sitio estático, sin servidor de aplicaciones propio.

El proyecto explora la integración de cartografía base, datos vectoriales y capas temáticas de interés para la investigación territorial, forestal y de incendios. Las herramientas de la aplicación están separadas de los conjuntos de datos para poder reutilizarlas en distintos estudios.

## Prueba interactiva

**[Acceder a GeoParcelas en GitHub Pages](https://adrianberzal97.github.io/Web-GIS-GeoParcelas/)**

En el visor publicado puedes:

1. Cambiar entre **Mapa topográfico · IGN** y **Fotografía aérea · PNOA** desde el selector de capas.
2. Encuadrar las **zonas SIMPAST** (Tielmes, Colmenar Viejo y Piñuécar, Madrid) o las **zonas de Incendios** (Cipérez, Salamanca; Urraca-Miguel, Ávila; y Jarilla, Cáceres). Selecciona una cuadrícula para consultar sus atributos, superficie y perímetro.
3. Buscar por identificador: selecciona el modo de búsqueda de zonas y escribe, por ejemplo, `EST-004`.
4. Examinar los **vértices numerados**, sus coordenadas geográficas/UTM y las distancias entre lados; seleccionar un vértice como destino de navegación.
5. Abrir **Capas temáticas** para activar y consultar MFE, SIGPAC, perímetros EFFIS, pendiente y orientación. Usar **Esc** o doble clic en el fondo para quitar la selección de una cuadrícula.
6. Medir, dibujar y editar geometrías creadas en el visor; probar exportación a **GeoJSON** y tablas **CSV** cuando corresponda.

Los atributos científicos conservan sus unidades y advertencias de origen. La superficie y el perímetro calculados por el visor se presentan por separado.

## Capacidades técnicas

| Área | Funcionalidades implementadas |
| --- | --- |
| **Cartografía y navegación** | Visor Leaflet, mapas base IGN/PNOA, selección de capas, opacidad, leyenda, escala, historial de vistas y pantalla completa. |
| **Consulta espacial** | Selección de polígonos, fichas de atributos, búsqueda por zona/identificador y coordenadas, encuadre y deselección con Esc o doble clic. |
| **Geometría** | Cálculo aproximado de superficie y perímetro, contornos simplificados, validación de anillos, identificación y numeración de vértices, distancias entre vértices. |
| **Medición y edición** | Medición sobre el mapa, dibujo de líneas y polígonos, ajuste a vértices cercanos y edición de geometrías creadas por el usuario. |
| **Coordenadas y GPS** | Lectura de coordenadas, transformación entre EPSG:4326, EPSG:3857 y EPSG:25830, ubicación, seguimiento y destino seleccionado. |
| **Interoperabilidad** | Lectura/importación de GeoJSON poligonal, agregación por atributo, exportación de dibujos y mediciones a GeoJSON, CSV e impresión del mapa. |
| **Interfaz** | Buscador dentro del visor, herramientas cartográficas, panel de capas temáticas, tablas dinámicas y diseño adaptable a móvil. |

### Módulos para análisis temático

El gestor temático incluye los siguientes módulos:

- **Forestal:** visualización de polígonos y atributos MFE; soporte para análisis por categoría cuando se han verificado áreas y ausencia de solapamientos.
- **SIGPAC:** recintos con consulta de atributos y procesamiento mediante *Web Worker* para reducir el bloqueo de la interfaz.
- **Incendios:** admite los perímetros de Cipérez, Urraca-Miguel y Jarilla con consulta de atributos y visibilidad independiente.
- **Terreno:** visualización de derivados ráster georreferenciados y consulta de valores de celda, con proceso de preparación basado en GDAL y NumPy.

| Capa distribuida | Formato, tamaño y limitaciones |
| --- | --- |
| MFE_Madrid | GeoJSON CRS84, 511 fragmentos (5,7 MB), carga diferida. El campo `ORIGEN` identifica MFE25. MITECO documenta MFE25/IFN4 Madrid (31/12/2013) con atribución obligatoria. Queda por vincular el recorte a esa edición. |
| SIGPAC Salamanca, Ávila y Cáceres | GeoJSON, 1.288, 402 y 11.254 recintos (6,6, 1,3 y 29,5 MB), respectivamente. El visor usa un Web Worker. Falta acreditar campaña y procedencia por provincia. El trabajador conserva el archivo provincial y envía al mapa los recintos de la vista. En Cáceres se omite al dibujar una componente de área nula del OBJECTID 1. El archivo publicado conserva la geometría y los atributos originales. |
| Perímetros de Cipérez, Urraca-Miguel y Jarilla | Tres GeoJSON listos para carga diferida (272 kB en total). Los identificadores EFFIS son 278498, 278753 y 279768. Los registros oficiales coinciden en identificador, municipio, fecha de inicio y superficie registrada, y sus contornos coinciden dentro de la precisión de la exportación. La redistribución de contenido de la UE se rige por CC BY 4.0. |
| Pendiente y orientación | Seis conjuntos de derivados web PNG, BIN y JSON. Los GeoTIFF se conservan en origen. No se ha identificado el modelo de elevación de origen ni su edición, ni se ha podido verificar el significado de las clases. |

Los seis ráster originales tienen una banda Byte en EPSG:25830, celdas de 5 × 5 m y NoData 255. En pendiente se observan los códigos 1, 3, 5 y 7 en Cipérez, y 1, 3, 5, 7, 9 y 10 en Urraca-Miguel y Jarilla. En orientación se observan 2, 3, 4, 5, 6, 8 y 10 en las tres zonas. Son códigos almacenados sin equivalencia documentada en grados, porcentajes o direcciones.

El preparador usa vecino más próximo para reproyectar la visualización a EPSG:3857 y generar PNG con NoData transparente. Para consultar la celda, el visor transforma el punto a EPSG:25830 y lee el valor en el binario de la cuadrícula original, con la georreferenciación del JSON. Los 18 archivos web suman 7,4 MB y se solicitan por capa. El generador publicado utiliza los GeoTIFF originales como entradas locales. El TIFF disponible de orientación de Jarilla se llama `Fire_Aspect_F003.tif`; sus metadatos auxiliares de origen usan también el nombre `Fire_Orientacion_F003`.

### MFE25 en las cuadrículas de incendios

| Zona | Proceso del WFS | Fragmentos | Cuadrícula (ha) | Uso forestal (ha, %) | Edición regional de referencia |
| --- | --- | ---: | ---: | ---: | --- |
| Cipérez (Salamanca) | `37` | 90 | 2.333,48 | 2.202,48 · 94,39 % | [Castilla y León, 31/12/2021](https://www.miteco.gob.es/es/cartografia-y-sig/ide/descargas/biodiversidad/mfe_castilla_y_leon.html) |
| Urraca-Miguel (Ávila) | `05` | 61 | 2.347,46 | 2.281,29 · 97,18 % | [Castilla y León, 31/12/2021](https://www.miteco.gob.es/es/cartografia-y-sig/ide/descargas/biodiversidad/mfe_castilla_y_leon.html) |
| Jarilla (Cáceres) | `72` | 145 | 2.361,04 | 1.522,76 · 64,50 % | [Extremadura, 31/12/2018](https://www.miteco.gob.es/es/cartografia-y-sig/ide/descargas/biodiversidad/mfe_extremadura.html) |

Fuente de los tres recortes: © Ministerio para la Transición Ecológica y el Reto Demográfico. [MFE25/IFN4, ficha y condiciones de reutilización CC BY 4.0](https://datos.gob.es/es/catalogo/e0dat0002-mapa-forestal-de-espana-de-maxima-actualidad1). Se usaron las respuestas del [WFS oficial de IEPNB](https://iepnb.gob.es/geoserver/ows?service=WFS&request=GetCapabilities&version=2.0.0), capa `mfe25:mfe25_uso`, consultadas el 4 de diciembre de 2026. El WFS identifica el producto y el código de proceso. Las fechas regionales corresponden al catálogo de descarga y la edición exacta del servicio por tesela sigue sin confirmarse.

El recorte cruza las teselas con la geometría de cada cuadrícula en EPSG:25830 y exporta el resultado en WGS84 para Leaflet. Cada GeoJSON conserva los atributos del WFS y añade la zona y el área de intersección. La auditoría comprueba la validez, la cobertura de la cuadrícula, los duplicados y la diferencia entre la suma de áreas y la unión. El visor verifica las huellas SHA-256 antes de mostrar los cálculos. `Agrícola/cultivos` se muestra como `Cultivos`, y los atributos originales permanecen en la ficha.

El porcentaje de uso forestal es la superficie de Arbolado, Arbolado ralo, Arbolado disperso y Desarbolado dividida por la superficie total de la cuadrícula. La distribución de FCCARB se consulta aparte. Describe la fracción de cabida cubierta de copas registrada por tesela. El MFE caracteriza los usos cartografiados de su edición y no mide cambios causados por los incendios.

Para reproducir el recorte, descarga un `GetFeature` WFS 2.0 por cuadrícula desde la capa indicada, con `outputFormat=application/json`, `srsName=urn:ogc:def:crs:OGC::CRS84` y la extensión de la cuadrícula en ese mismo CRS. Guarda las respuestas como `mfe25-mfe25_uso-0.geojson`, `-1.geojson` y `-2.geojson` en el orden Cipérez, Urraca-Miguel y Jarilla. Ejecuta `python generar-recortes-mfe.py <respuestas> datos/cuadriculas_estudio_incendio.geojson <destino>` con Shapely y pyproj. El script comprueba que la respuesta WFS esté completa y devuelve las huellas y áreas auditadas.

## Análisis forestal comparativo

Abre **Análisis forestal comparativo** debajo del mapa. El panel solicita los cuatro recortes MFE al abrirse y comparte la caché con el gestor temático. Puedes comparar las seis zonas, elegir una en el selector o encuadrar su cuadrícula real desde una fila o una barra. El detalle muestra usos del suelo, especies y clases de FCCARB de la zona activa. La selección de zonas en el mapa actualiza el detalle. **Exportar seis zonas a CSV** incluye indicadores, distribuciones, unidades, procedencia, huella y fecha UTC.

- **Superficies.** Suma de `area_interseccion_m2`, convertida de m² a ha dividiendo por 10.000. El porcentaje de cada categoría divide su superficie por la de toda la cuadrícula auditada en EPSG:25830. Uso forestal suma Arbolado, Arbolado ralo, Arbolado disperso y Desarbolado. Se indican los fragmentos totales y los de uso forestal. Sin clasificación incluye teselas sin clase y huecos superiores a la tolerancia de redondeo.
- **Cobertura de copas.** `FCCARB` en Madrid y `nm_fccarb` en los recortes WFS. Se muestran las clases observadas en Arbolado, Arbolado ralo y Arbolado disperso, incluido cero, y se identifican valores ausentes o inválidos. La media es `Σ(área × FCCARB) / Σ(área)` sobre las teselas de esas tres clases con un valor numérico entre 0 y 100. Se informa también de la superficie que entra en el cálculo.
- **Especies.** Se usa la primera especie registrada en `Especie1` o `nom_sp1`. Si la segunda o tercera especie introduce un taxón diferente, la tesela se etiqueta como composición mixta y su área se sigue contando una vez bajo la especie principal. El resultado representa hectáreas de teselas asociadas, sin asignar proporciones de mezcla ni estimar hectáreas puras por especie.
- **Validación y alcance.** Se verifican las huellas SHA-256 de los recortes y sus cuadrículas antes de mostrar resultados, se rechazan identificadores repetidos dentro de una zona y se controla la suma con la tolerancia de redondeo. La auditoría geométrica de los archivos publicados respalda la ausencia de solapamientos. Las clases generales permiten una comparación descriptiva MFE25. La edición exacta del recorte de Madrid y las fechas por tesela del WFS siguen sin confirmarse. Consulta el [diccionario y la metodología de MITECO](https://www.miteco.gob.es/es/biodiversidad/servicios/banco-datos-naturaleza/informacion-disponible/mfe25_informacion_disp.html).

## Análisis integrado de incendios

Abre **Análisis integrado de incendios** y elige Cipérez, Urraca-Miguel o Jarilla. La tabla separa el perímetro geométrico completo de la parte dentro de la cuadrícula. Incluye la comparación entre incendios, usos MFE, especies principales asociadas a teselas, usos SIGPAC y distribuciones de terreno. Activa **Mostrar resultado provisional** y selecciona máscara, MFE o SIGPAC. Las filas con geometría pueden encuadrar su categoría y cada elemento del mapa muestra su referencia y área de intersección. El CSV exporta la zona activa, los avisos y la trazabilidad.

**Estado B, provisional.** El datum de la exportación original EFFIS sigue como `GCS_unknown`. Los registros oficiales [278498](https://api.effis.emergency.copernicus.eu/rest/2/burntareas/current/278498/), [278753](https://api.effis.emergency.copernicus.eu/rest/2/burntareas/current/278753/) y [279768](https://api.effis.emergency.copernicus.eu/rest/2/burntareas/current/279768/) coinciden en identificador, municipio, fecha y superficie declarada. Tras interpretar los GeoJSON como EPSG:4326, las diferencias simétricas con la API son 1,84, 0,59 y 3,22 m², respectivamente. Esta coincidencia respalda la superposición exploratoria. La documentación de EFFIS y la respuesta actual de la API no recuperan el datum original. A significa referencia y transformación verificadas. C bloquea el análisis de un perímetro incompatible o no auditado. La máscara y sus cruces describen superposiciones espaciales y no acreditan daños. [Metodología EFFIS](https://forest-fire.emergency.copernicus.eu/about-effis/technical-background/rapid-damage-assessment).

- **Vectores.** Se proyectan desde longitud/latitud a EPSG:25830 con orden XY. La máscara es `perímetro ∩ cuadrícula`. Área en ha = m² / 10.000. El porcentaje de la cuadrícula divide el área de la máscara por su superficie. Cada categoría usa la máscara como denominador. La superficie EFFIS declarada se presenta aparte de la calculada.
- **MFE y SIGPAC.** Se recorta cada tesela o recinto por la máscara. Solo contacto significa que la intersección no supera 0,01 m². Los atributos de origen identifican usos MFE y códigos SIGPAC. Las campañas SIGPAC siguen sin confirmar. Se descartan copias geométricas idénticas del mismo uso y se comprueba la referencia. La unión evita contar dos veces superficies del mismo uso. La superficie compartida por usos distintos se muestra por separado. El cálculo MFE conserva la distinción entre uso forestal y FCCARB. Las cifras de especie corresponden a áreas de teselas asociadas a la primera especie registrada.
- **Terreno.** Los binarios publicados corresponden a la malla original EPSG:25830. Se cuenta cada celda de 25 m² si su centro está estrictamente en el interior de la máscara. Las celdas que cortan su borde se incluyen completas o se excluyen según el centro. NoData 255 se contabiliza aparte. Se muestran códigos originales porque el modelo de elevación, las unidades y la equivalencia de clases siguen sin documentarse.
- **Reproducción.** Ejecuta `python generar-analisis-incendios.py --revision-fuentes <commit> --fecha <fecha-ISO>` en la raíz con NumPy, Shapely 2 y pyproj. El generador registra las huellas SHA-256 de las entradas y de cada mapa. GitHub Pages carga el resumen al abrir el panel y cada GeoJSON comprimido por separado al pedirlo. El navegador verifica su huella antes de mostrarlo. Los archivos científicos se conservan como entradas.

## Tecnologías

| Tecnología | Aplicación |
| --- | --- |
| **HTML5 / CSS3** | Interfaz, paneles, tablas, controles y diseño responsive. |
| **JavaScript (módulos ES)** | Lógica GIS, eventos, estados de selección y herramientas interactivas. |
| **Leaflet 1.9.4** | Representación de mapas y capas geográficas. |
| **Proj4js 2.15.0** | Transformación de coordenadas. |
| **GeoJSON** | Geometrías y atributos vectoriales. |
| **Web Workers** | Procesamiento de recintos SIGPAC en segundo plano. |
| **Python / GDAL / NumPy** | Preparación opcional de derivados ráster para visualización. |
| **Git / GitHub Pages** | Control de versiones y despliegue de la aplicación estática. |

## Arquitectura

El proyecto utiliza **HTML, CSS y módulos JavaScript nativos**, sin proceso de compilación. La interfaz se comunica con componentes especializados que comparten el mapa Leaflet.

```mermaid
flowchart TD
    UI["index.html + geoportal.css"] --> MAP["mapa.js · Integración Leaflet"]
    MAP --> CFG["configuracion.js · Fuentes de datos"]
    MAP --> GIS["geoportal.js · Consulta y herramientas"]
    GIS --> GEO["geometria-gis.js / parcelas-gis.js"]
    GIS --> BUS["busqueda-gis.js / capas-gis.js"]
    MAP --> THEM["control-tematico-gis.js"]
    THEM --> MOD["forestal-gis.js / incendios-gis.js / sigpac-gis.js / terreno-gis.js"]
    CFG --> DATA["Cuadrículas de estudio y capas temáticas"]
```

| Archivo o módulo | Responsabilidad principal |
| --- | --- |
| `index.html`, `geoportal.css` | Estructura visual, controles y adaptación a pantallas. |
| `mapa.js`, `geoportal.js` | Inicio del mapa, integración de herramientas e interacción con la interfaz. |
| `configuracion.js`, `datos/` | Configuración y GeoJSON de las seis cuadrículas. |
| `geometria-gis.js`, `parcelas-gis.js` | Métricas, simplificación, vértices y geometrías. |
| `busqueda-gis.js`, `capas-gis.js` | Búsqueda, mapas base, visibilidad y comparador. |
| `control-tematico-gis.js` | Panel independiente de capas temáticas. |
| `forestal-gis.js`, `incendios-gis.js` | Integración de polígonos forestales y perímetros. |
| `sigpac-gis.js`, `sigpac-worker.js` | Gestión y procesamiento de recintos SIGPAC. |
| `terreno-gis.js`, `generar-raster-terreno.py` | Visualización/consulta del terreno y preparación de derivados ráster. |

## Instalación y ejecución

No se requiere un servidor de aplicaciones ni una base de datos para ejecutar el visor.

```bash
git clone https://github.com/AdrianBerzal97/Web-GIS-GeoParcelas.git
cd Web-GIS-GeoParcelas
python servidor_local.py
```

Abre **http://127.0.0.1:8010/** o utiliza `Iniciar_GeoParcelas_Estudios.bat` en Windows. El servidor solo entrega recursos web permitidos de forma expresa. No sirvas la carpeta del proyecto con un servidor de archivos general si contiene datos privados.

No abras `index.html` mediante una URL `file://`: el proyecto utiliza módulos JavaScript y carga recursos mediante peticiones HTTP. Los mapas base y algunos servicios de búsqueda requieren Internet. El GPS del navegador necesita autorización y un origen seguro, como HTTPS o `localhost`.

### Utilizar otros datos geográficos

El visor admite importación de GeoJSON `Polygon` y `MultiPolygon` desde el panel de datos territoriales. Para integrar fuentes temáticas y grupos de estudio mediante configuración, consulta los módulos del repositorio y las rutas de archivos que esperan.

La misma configuración se utiliza en el servidor local y en GitHub Pages. Para trabajar con archivos propios, revisa las rutas relativas de `configuracion.js` y de los módulos temáticos. MFE usa `datos/MFE_Madrid_zonas_estudio.geojson`, SIGPAC usa los archivos provinciales indicados en `sigpac-gis.js` y el terreno usa `datos/raster-web/`. Verifica procedencia, licencia, formato y sistema de coordenadas antes de redistribuirlos.

## Sistemas de coordenadas y precisión

- **EPSG:4326:** coordenadas geográficas, GPS y GeoJSON (orden de coordenadas `[longitud, latitud]`).
- **EPSG:3857:** representación web en el visor.
- **EPSG:25830:** ETRS89 / UTM zona 30N, usado en tablas y conversiones proyectadas para las zonas de estudio.

Las áreas y distancias del visor son **aproximadas** y no sustituyen un levantamiento topográfico certificado. Al sumar superficies de entidades que se solapan puede existir doble contabilización; cualquier análisis científico requiere validar geometrías, unidades y metodología.

**Limitación de los datos de incendios del proyecto de investigación:** algunas capas de origen tenían el sistema indicado como `GCS_unknown`. Se prepararon exportaciones con EPSG:4326 como hipótesis provisional, por lo que su datum debe verificarse antes de obtener conclusiones espaciales definitivas. Tampoco deben interpretarse automáticamente clases ráster o atributos científicos sin su documentación de origen.

## Fuentes cartográficas y uso de datos

- **Mapa topográfico IGN y fotografía aérea PNOA:** servicios cartográficos públicos con atribución visible en el visor. [IGN](https://www.ign.es/web/ign/portal/ide-area-nodo-ide-ign) · [Política de datos del IGN](https://www.ign.es/web/politica-datos).
- **CartoCiudad:** servicio utilizado en búsquedas de lugares. [CartoCiudad](https://www.cartociudad.es/).
- **Leaflet** y **Proj4js:** bibliotecas de terceros con licencias propias, consultables en sus repositorios.

- **Cuadrículas SIMPAST e Incendios:** archivos de investigación compartidos con autorización de su autor.
- **Perímetros de incendios:** © Unión Europea, Copernicus EFFIS (JRC), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Archivos exportados a GeoJSON. [Condiciones de EFFIS](https://forest-fire.emergency.copernicus.eu/about-effis/data-license).
- **Fuentes de referencia:** [MFE Madrid (MITECO)](https://www.miteco.gob.es/es/cartografia-y-sig/ide/descargas/biodiversidad/mfe_madrid.html) y [recintos SIGPAC](https://datos.gob.es/es/catalogo/e0dat0002-recintos-del-sistema-de-informacion-geografica-de-parcelas-agricolas-sigpac-espana).

La documentación de EFFIS describe un producto de estimación por satélite. La coincidencia con el servicio no recupera el datum de la exportación original. [Evaluación rápida de daños de EFFIS](https://forest-fire.emergency.copernicus.eu/about-effis/technical-background/rapid-damage-assessment).
 La licencia general del software sigue pendiente. El acceso público al código permite consultarlo y por sí mismo no concede un permiso general de reutilización.

## Verificación y mantenimiento

[AGENTS.md](AGENTS.md) define el flujo de publicación tras las pruebas. GitHub Pages sirve una aplicación estática. Leaflet y Proj4js se cargan en versiones fijas con verificación de integridad. Las capas temáticas se solicitan al activarlas. El análisis de incendios conserva las geometrías en caché comprimida y libera la versión descomprimida al cerrar el resultado o cambiar de capa. SIGPAC conserva la descarga provincial en un Web Worker y dibuja los recintos de la vista. Los CSV neutralizan las celdas de texto que podrían interpretarse como fórmulas en una hoja de cálculo.

Para revisar los resultados, abre el visor por HTTP o HTTPS, compara los dos fondos y las seis cuadrículas y activa cada familia temática en escritorio y móvil. Comprueba los paneles y sus CSV. El análisis forestal verifica los hashes antes de calcular superficies. El generador de incendios permite reproducir las intersecciones, los conteos de celdas y las huellas de los resultados.

## Estado y evolución

**Disponible ahora:** aplicación web pública, mapas base IGN/PNOA, seis cuadrículas de estudio, herramientas de navegación, consulta, medición, dibujo, edición, coordenadas y exportación.

**Líneas de desarrollo:** publicación documentada de datos científicos autorizados, pruebas automatizadas de regresión, optimización de capas voluminosas y posibles integraciones con servicios OGC y PostGIS. Estas líneas se presentan como evolución futura, no como funciones ya implementadas.

---

**GeoParcelas Estudios** · Proyecto de desarrollo Web GIS aplicado a información territorial y análisis geoespacial.

[**Probar el visor**](https://adrianberzal97.github.io/Web-GIS-GeoParcelas/) · [**Repositorio**](https://github.com/AdrianBerzal97/Web-GIS-GeoParcelas)

## Importar las seis zonas en PostGIS local (Windows)

En cada equipo necesitas Python 3.10 o posterior, PostgreSQL en localhost, puerto 5432, y PostGIS activo en Geoparcelas_Estudios. La tabla public.zonas_estudio debe existir con id autogenerado, nombre y proyecto de texto y geom geometry(MultiPolygon,4326). Cada ordenador tiene su propia base local.

1. Abre PowerShell en la raíz de tu copia del repositorio. Usa su ruta real en cada PC. Instala el controlador una vez por entorno y ensaya la lectura.

~~~powershell
python -m pip install "psycopg[binary]>=3.1,<4"
python .\database\importar.py
~~~

2. Comprueba los seis nombres. El ensayo solo lee los archivos y revisa estructura, anillos y rangos. En pgAdmin puedes revisar primero las filas existentes con SELECT id, nombre, proyecto, ST_SRID(geom) FROM public.zonas_estudio; Si hay variantes de escritura, revísalas antes de importar. La clave es la pareja exacta (nombre, proyecto).
3. Para escribir, ejecuta en PowerShell el siguiente comando. Escribe la contraseña de postgres cuando la terminal la pida y pulsa Intro. Se oculta al escribir y el script no la guarda.

~~~powershell
python .\database\importar.py --importar
~~~

4. Abre [comprobar.sql](database/comprobar.sql) en la herramienta de consultas de pgAdmin en esa base. Ejecuta cada SELECT con su bloque completo por separado. Espera seis filas, cantidad 1, total 6 y correcta verdadera en la primera consulta. La segunda muestra SRID 4326, diagnóstico y hectáreas. Una segunda importación correcta debe añadir cero filas.

El campo nombre_zona conserva la grafía original (Piñuecar). El proyecto se deduce del grupo del visor, SIMPAST para cuadriculas_estudio.geojson e Incendios para cuadriculas_estudio_incendio.geojson. Los campos sistema_origen y crs_origen describen EPSG:25830 en origen. Los GeoJSON sin CRS explícito contienen longitud y latitud interpretadas como EPSG:4326. ST_SetSRID etiqueta esas coordenadas y ST_Multi convierte Polygon en MultiPolygon.

La transacción bloquea brevemente otras escrituras, valida el lote temporal e inserta solo claves ausentes. Si una clave está duplicada o su geometría no es válida o equivalente, se revierte el lote. ST_Transform proyecta a EPSG:25830, ST_Area calcula m² y dividir entre 10 000 da hectáreas. Se ignoran las superficies originales sin validar.

## Importación local del MFE con PostGIS

En cada ordenador usa Python 3.13 y PostGIS 3+ con la tabla public.mfe existente (id de identidad, zona, uso_forestal, especie, fccarb, atributos JSONB y geom geometry(MultiPolygon,4326)). Ejecuta una línea cada vez desde la raíz del proyecto. Detente tras la segunda para probar sin conexión. La tercera escribe en Geoparcelas_Estudios como postgres en localhost:5432. La cuarta comprueba los registros de origen en una transacción de solo lectura. Ambas solicitan la contraseña local sin mostrarla ni guardarla.

~~~powershell
python -m pip install "shapely==2.2.0" "psycopg[binary]==3.3.10"
python .\database\importar_mfe.py
python .\database\importar_mfe.py --importar
python .\database\importar_mfe.py --comprobar
~~~

[El importador](database/importar_mfe.py) lee zona_estudio y asigna UsoMFE, Especie1 y FCCARB en Madrid (511), o descr_clamfe, nom_sp1 y nm_fccarb en Salamanca (90), Ávila (61) y Cáceres (145). Conserva todas las propiedades en JSONB, incluidos nulos y etiquetas originales. Madrid declara CRS84. Los demás archivos omiten el CRS y se interpreta longitud y latitud como EPSG:4326. El rango de coordenadas no demuestra el datum. PostGIS 3 asigna por defecto SRID 4326 al GeoJSON. ST_Multi convierte los polígonos sin repararlos ni reproyectarlos.

La prueba local valida geometrías con Shapely, conteos y claves únicas de zona y Poligon/poligon. Una transacción bloquea otras escrituras e inserta solo las claves ausentes. Si hay duplicados, diferencias de atributos o coordenadas, geometrías inválidas o SRID incorrectos, se revierte el lote. Se esperan 807 filas verificadas y cero inserciones al repetir. Los [resúmenes SQL](database/comprobar_mfe.sql) incluyen también las demás filas de la tabla. Las superficies suman las áreas de los fragmentos en EPSG:25830 y dividen entre 10 000 para obtener hectáreas. Se cuentan los solapes por separado y se omiten los campos de superficie originales. Se mantienen las limitaciones de procedencia y edición del MFE.

## SIGPAC, EFFIS y terreno en PostGIS local

La [guía de importación e inventario](database/GUIA.md) explica cómo preparar cada ordenador, conservar las tablas existentes, ensayar sin conexión y cargar cada conjunto manualmente. GitHub no sincroniza PostgreSQL ni los GeoTIFF locales. Con Python 3.13 instala las [dependencias](database/requirements.txt) y ejecuta desde la raíz del proyecto el ensayo del catálogo y los vectores.

~~~powershell
python -m pip install -r .\database\requirements.txt
python .\database\importar_estudios.py todo
~~~

En pgAdmin usa [01_tablas.sql](database/01_tablas.sql) y, si vas a incorporar píxeles y está disponible postgis_raster, [02_teselas.sql](database/02_teselas.sql). El importador usa lotes transaccionales y comprueba claves, atributos y geometrías. Las [consultas generales](database/03_comprobar.sql) y [de teselas](database/04_comprobar_teselas.sql) permiten verificar 6 cuadrículas, 807 MFE, 12 944 recintos, 3 perímetros, 6 rásteres y 132 teselas. Hay otros tres GeoTIFF de elevación opcionales.

El recinto de Cáceres id 15496 conserva el original en geom_original y usa solo la segunda parte válida en geom. Las campañas SIGPAC y las unidades de superficie de origen siguen sin confirmar. EFFIS conserva GCS_unknown y EPSG:4326 provisional. Las seis capas de 5 m en EPSG:25830 contienen códigos uint8 con NoData 255 sin equivalencia documentada en grados, porcentajes o rumbos. Las nueve intersecciones provisionales y los rásteres web siguen como derivados externos. La verificación técnica no valida las interpretaciones científicas.

## Calicatas — Perfiles SODES

Abre **Capas temáticas → CALICATAS — PERFILES SODES** y pulsa **Encuadrar 50 perfiles** o elige **Calicatas SODES** en el buscador y escribe un código o localidad. La capa empieza desactivada. Al seleccionar un perfil se abre automáticamente la ficha científica completa. La advertencia de los 21 puntos al este del límite habitual del huso 30 se deduce de la longitud. Se conserva el huso original.

El [GeoJSON público](datos/sodes/perfiles.geojson) incluye únicamente código, localidad, identificación de capa y geometría Point validada en EPSG:4326, en orden longitud, latitud. La primera edición procede del lote verificado de importación. GitHub Pages nunca accede a PostgreSQL. La [guía](database/SODES.md) explica la auditoría privada, la reexportación de solo lectura y las futuras autorizaciones. Ejecuta `python database/exportar_sodes.py` para comprobar el archivo sin conexión o añade `--exportar` para reproducirlo desde PostGIS local con contraseña interactiva. Los originales, informes, fichas privadas sin filtrar y adjuntos siguen siendo privados.

El visor conecta cada tramo con una etiqueta exterior y un panel desplegable. Usa Intro o Espacio para consultar los valores y códigos originales. Solo los intervalos continuos con espesores positivos se muestran a escala relativa. Los demás perfiles muestran la secuencia registrada con una advertencia. Los colores son decorativos.

Para revisar fichas privadas desde PostGIS, consulta la [guía local](database/SODES.md). Ejecuta `python servidor_local.py --sodes-local` y selecciona la carpeta generada en tu equipo.

Prueba los [perfiles sintéticos](prueba-sodes.html) sin base de datos. Usa ↑, ↓, Inicio y Fin para recorrer etiquetas o encabezados de horizonte. Intro o Espacio abre el horizonte enfocado.

Las [50 fichas públicas](datos/sodes/fichas) incluyen 165 horizontes y 74 campos originales distintos, incluidos los catálogos técnicos. El visor comprueba la huella SHA-256 de cada ficha antes de abrirla. [Abrir HU029](https://adrianberzal97.github.io/Web-GIS-GeoParcelas/#sodes=HU029). El [procedimiento](database/SODES.md) documenta la lista positiva, las unidades y las pruebas de integración. Datos originales SODES (2020). Selección de 50 perfiles y adaptación de su estructura para visualización interactiva en GeoParcelas Estudios.

Trueba, C., Garcia-Puerta, B., Millan, R., Schmid, T., Lago, C., & Montero, M. (2020). [Georeferenced Spanish Soil Profile Database (SODES), v1.0](https://doi.org/10.5281/zenodo.5094759). Zenodo. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) · [PDF](https://doi.org/10.5281/zenodo.5094729).

La leyenda **Calicatas destacadas** identifica HU009 (Saqués), NA017 (Arce) y NA043 (Mélida) con una estrella sobre un círculo verde. Los 50 perfiles permanecen en la misma capa.


## Vegetación en las fichas SODES

Busca una calicata y pulsa **Consultar especies vegetales**. GitHub Pages sirve el [inventario estático](datos/vegetacion/especies_localidades.json) desde el propio visor. **Volver a la ficha edafológica** cierra la sección.

La consulta revalida el JSON y compara solo los códigos explícitos, ignorando mayúsculas y espacios exteriores. Si falla la carga o la estructura de las asociaciones es inválida, aparece un aviso distinto del mensaje de perfil sin coincidencias.

Las tablas 1 a 4 de *Especies_Localizacion.docx* aportan 31 inventarios de 30 localidades. Se conservan el orden y las grafías de G1 y G2 (gramíneas) y L1 y L2 (leguminosas). Los índices indican principal y secundaria, sin porcentajes. El panel muestra las abreviaturas originales junto a sus desarrollos en `nombresCompletos`. Se excluyen las listas de prioridad y riqueza.

La lista explícita `codigos` vincula 45 perfiles por localidad. Arce incluye ambos puntos. Se revisó la variante Linás/Linas de Broto. En Torla, `contextoLocalidad` permite consultar dos grupos sin asignarlos a ninguno de los cinco perfiles. Las tablas no identifican códigos SODES ni acreditan observaciones en coordenadas concretas.

Quien aportó el documento autorizó publicar el JSON. No se declara una licencia adicional para las tablas ni se les aplica la licencia de SODES. El JSON recoge las referencias generales del documento, entre ellas Gobierno de Navarra, MITECO, Gobierno de Aragón, Generalitat de Catalunya, GBIF España y CSIC. El documento no detalla la fuente por fila. Cada registro conserva su tabla y fila de origen.

Para PostgreSQL se recomienda una tabla de inventarios y una tabla puente con clave compuesta de inventario y código SODES, claves externas, alcance y evidencia de cada vínculo. Reutiliza la geometría del perfil sin atribuir observaciones puntuales a datos locales.
