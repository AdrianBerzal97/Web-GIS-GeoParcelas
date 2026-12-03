[**Español**](README_ES.md) · [English](README.md)

# GeoParcelas Estudios · Web GIS

**Visor geoespacial interactivo desarrollado con JavaScript, Leaflet y GeoJSON para consulta, análisis geométrico y edición de información territorial.**

[**Abrir aplicación web**](https://adrianberzal97.github.io/Web-GIS-GeoParcelas/) · [**Explorar el código**](https://github.com/AdrianBerzal97/Web-GIS-GeoParcelas)

> **Estado de la publicación:** la web desplegada utiliza cuatro cuadrículas y un perímetro **sintéticos** para demostrar las herramientas. Los conjuntos científicos de las investigaciones (SIMPAST e incendios, SIGPAC, MFE y ráster) **no están incluidos en el repositorio** mientras se revisan procedencia, licencias y validación. El objetivo principal de esta publicación es mostrar las capacidades de desarrollo Web GIS.

## Visión general

GeoParcelas Estudios es una aplicación web cartográfica modular que permite trabajar con entidades poligonales, consultar sus atributos, comparar geometrías, medir sobre el mapa y realizar operaciones de dibujo y edición. Funciona directamente en el navegador y puede desplegarse como sitio estático, sin servidor de aplicaciones propio.

El proyecto explora la integración de cartografía base, datos vectoriales y capas temáticas de interés para la investigación territorial, forestal y de incendios. Las herramientas de la aplicación están separadas de los conjuntos de datos para poder reutilizarlas en distintos estudios.

## Prueba interactiva

**[Acceder a GeoParcelas en GitHub Pages](https://adrianberzal97.github.io/Web-GIS-GeoParcelas/)**

En la demostración publicada puedes:

1. Cambiar entre **Mapa topográfico · IGN** y **Fotografía aérea · PNOA** desde el selector de capas.
2. Encuadrar **Demo A** y **Demo B**, seleccionar una zona y consultar sus atributos, superficie y perímetro.
3. Buscar por identificador: selecciona el modo de búsqueda de zonas y escribe `DEMO-A1`.
4. Examinar los **vértices numerados**, sus coordenadas geográficas/UTM y las distancias entre lados; seleccionar un vértice como destino de navegación.
5. Abrir **Capas temáticas**, activar el **perímetro ficticio** y consultar su información; usar **Esc** o doble clic en el fondo para quitar la selección.
6. Medir, dibujar y editar geometrías creadas en el visor; probar exportación a **GeoJSON** y tablas **CSV** cuando corresponda.

Los polígonos de demostración se generaron deliberadamente en una zona marítima. La vista inicial incluye la costa cantábrica como referencia; al acercarte a las cuadrículas puedes ver principalmente mar. **No representan parcelas ni resultados de una investigación real.**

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

El código también dispone de componentes especializados cuya **ejecución con datos científicos reales depende de archivos no distribuidos aquí**:

- **Forestal:** visualización de polígonos y atributos MFE; soporte para análisis por categoría cuando se han verificado áreas y ausencia de solapamientos.
- **SIGPAC:** recintos con consulta de atributos y procesamiento mediante *Web Worker* para reducir el bloqueo de la interfaz.
- **Incendios:** perímetros vectoriales, visibilidad independiente y consulta de atributos.
- **Terreno:** visualización de derivados ráster georreferenciados y consulta de valores de celda, con proceso de preparación basado en GDAL y NumPy.

**En la web pública no se pueden probar todavía todas estas capas con datos reales.** La presencia de un módulo en el repositorio no implica que sus datos estén incluidos o que todos los análisis científicos hayan sido validados.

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
    CFG --> DATA["GeoJSON de demostración o fuentes autorizadas"]
```

| Archivo o módulo | Responsabilidad principal |
| --- | --- |
| `index.html`, `geoportal.css` | Estructura visual, controles y adaptación a pantallas. |
| `mapa.js`, `geoportal.js` | Inicio del mapa, integración de herramientas e interacción con la interfaz. |
| `configuracion.js`, `demo/` | Configuración de la demostración y datos sintéticos. |
| `geometria-gis.js`, `parcelas-gis.js` | Métricas, simplificación, vértices y geometrías. |
| `busqueda-gis.js`, `capas-gis.js` | Búsqueda, mapas base, visibilidad y comparador. |
| `control-tematico-gis.js` | Panel independiente de capas temáticas. |
| `forestal-gis.js`, `incendios-gis.js` | Integración de polígonos forestales y perímetros. |
| `sigpac-gis.js`, `sigpac-worker.js` | Gestión y procesamiento de recintos SIGPAC. |
| `terreno-gis.js`, `generar-raster-terreno.py` | Visualización/consulta del terreno y preparación de derivados ráster. |

## Instalación y ejecución

No se requiere un servidor de aplicaciones ni una base de datos para ejecutar la demostración.

```bash
git clone https://github.com/AdrianBerzal97/Web-GIS-GeoParcelas.git
cd Web-GIS-GeoParcelas
python -m http.server 8010 --bind 127.0.0.1
```

Después abre **http://127.0.0.1:8010/**. También puedes abrir la carpeta en VS Code y usar **Open with Live Server** sobre `index.html`. En Windows está disponible `Iniciar_GeoParcelas_Estudios.bat`.

No abras `index.html` mediante una URL `file://`: el proyecto utiliza módulos JavaScript y carga recursos mediante peticiones HTTP. Los mapas base y algunos servicios de búsqueda requieren Internet. El GPS del navegador necesita autorización y un origen seguro, como HTTPS o `localhost`.

### Utilizar otros datos geográficos

El visor admite importación de GeoJSON `Polygon` y `MultiPolygon` desde el panel de datos territoriales. Para integrar fuentes temáticas y grupos de estudio mediante configuración, consulta los módulos del repositorio y las rutas de archivos que esperan.

El código conserva soporte para una **configuración local opcional** (`configuracion.local.json` con `?modo=local`), pero ese archivo y los conjuntos científicos no forman parte de la publicación. Para una distribución pública de datos reales es necesario revisar primero procedencia, licencias, formatos, rutas y rendimiento.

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

La publicación contiene **datos sintéticos** y no redistribuye los conjuntos científicos de SIGPAC, MFE, incendios o terreno cuya edición, procedencia y permiso de redistribución siguen pendientes de documentación. No se ha añadido una licencia de software general a este repositorio; su carácter público no implica por sí mismo autorización amplia para reutilizar el código.

## Estado y evolución

**Disponible ahora:** aplicación web pública, mapas base IGN/PNOA, geometrías sintéticas de demostración, herramientas de navegación, consulta, medición, dibujo, edición, coordenadas y exportación.

**Líneas de desarrollo:** publicación documentada de datos científicos autorizados, pruebas automatizadas de regresión, optimización de capas voluminosas y posibles integraciones con servicios OGC y PostGIS. Estas líneas se presentan como evolución futura, no como funciones ya implementadas.

---

**GeoParcelas Estudios** · Proyecto de desarrollo Web GIS aplicado a información territorial y análisis geoespacial.

[**Probar el visor**](https://adrianberzal97.github.io/Web-GIS-GeoParcelas/) · [**Repositorio**](https://github.com/AdrianBerzal97/Web-GIS-GeoParcelas)
