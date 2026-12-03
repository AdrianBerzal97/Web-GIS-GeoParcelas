# GeoParcelas Estudios

Aplicación Web GIS para visualizar, consultar y editar geometrías y analizar su forma, superficie y coordenadas. El proyecto separa las herramientas del visor de los conjuntos geográficos que se usan para investigar.

## Demostración

La aplicación abre con **cuatro cuadrículas sintéticas** repartidas entre **Demo A** y **Demo B**, y un **Perímetro ficticio** activable en **Capas temáticas**. Son polígonos generados para probar la interfaz en una zona marítima. Los identificadores y atributos de ejemplo también son ficticios. La vista inicial incluye la costa cantábrica para dar contexto a las cuadrículas. Si encuadras un grupo de cerca, las teselas de mar pueden aparecer uniformes.

1. Abre el selector clásico de Leaflet para alternar los dos grupos de cuadrículas y el mapa base. Usa los botones **Ver zonas de estudio Demo A** y **Ver zonas de estudio Demo B** para encuadrarlos.
2. En la búsqueda, elige **Zona de estudio o identificador** y escribe `DEMO-A1`. La ficha muestra los atributos, la superficie y el perímetro. La tabla de vértices muestra coordenadas y distancias entre lados. Una fila permite fijar un destino GPS.
3. Activa **Perímetro ficticio** en **Capas temáticas**. Pulsa el polígono para consultar sus atributos. Usa **Esc** o un doble clic sobre el fondo para deseleccionarlo.
4. Prueba las herramientas para medir, dibujar y editar líneas y polígonos. El panel de exportación guarda los dibujos y mediciones en GeoJSON; el CSV también incluye vértices y atributos de las entidades cargadas.

La publicación contiene el código y los archivos de `demo/` usados por la aplicación. Las cuadrículas científicas, sus atributos, el MFE, SIGPAC, los perímetros reales y los ráster de investigación se mantuvieron en su entorno local. Los módulos para esos formatos se pueden usar con archivos propios en el modo local.

## Instalar y ejecutar

Descarga el ZIP de la rama `main` desde GitHub o clona el repositorio:

```sh
git clone https://github.com/AdrianBerzal97/Web-GIS-GeoParcelas.git
cd Web-GIS-GeoParcelas
python -m http.server 8010 --bind 127.0.0.1
```

Abre <http://127.0.0.1:8010/>. También puedes abrir la carpeta en VS Code y usar **Open with Live Server** sobre `index.html`. En Windows, `Iniciar_GeoParcelas_Estudios.bat` inicia Python y abre Chrome si están disponibles.

El servidor HTTP local permite cargar los módulos JavaScript, GeoJSON y trabajadores. El navegador necesita conexión para las bibliotecas, el mapa base y la búsqueda en línea. La geolocalización requiere permiso del navegador y un contexto seguro, como `localhost` o HTTPS.

## Capacidades GIS

| Área | Funciones |
| --- | --- |
| Navegación | Encuadre por grupo o entidad, historial de vistas, pantalla completa, mapa base configurable y leyenda sensible a la visibilidad. |
| Consulta | Búsqueda por nombre, identificador o coordenadas, ficha de atributos y selección desde el mapa o la tabla. |
| Geometría | Superficies y perímetros aproximados, simplificación con validación de anillos, vértices numerados y distancias entre lados. |
| Medición y edición | Medición de distancias, ajuste a vértices, dibujo y edición de las geometrías creadas en el visor. |
| GPS | Ubicación puntual, seguimiento y navegación hacia un vértice seleccionado. |
| Interoperabilidad | Importación de GeoJSON poligonal, agregación por atributo, exportación de dibujos y mediciones a GeoJSON, CSV de vértices y atributos, e impresión del mapa. |

La agregación de superficies por atributo puede contar el mismo terreno más de una vez si las entidades se solapan. Las métricas geométricas y las posiciones GPS son orientativas.

## Arquitectura

Aplicación estática con módulos ES, HTML y CSS, sin compilación. Leaflet dibuja las capas y Proj4js transforma las coordenadas.

| Archivo | Responsabilidad |
| --- | --- |
| `index.html`, `geoportal.css` | Controles, fichas, tablas y diseño adaptable. |
| `configuracion.js`, `demo/` | Perfil público, carga opcional del perfil local y geometrías sintéticas de la demostración. |
| `mapa.js`, `geoportal.js` | Integración del visor, navegación, selección, importación, medición, edición y exportación. |
| `geometria-gis.js`, `parcelas-gis.js` | Validación de geometrías, simplificación, métricas y tablas de vértices. |
| `busqueda-gis.js`, `capas-gis.js`, `control-tematico-gis.js` | Búsqueda, gestión de visibilidad y opacidad, comparación de mapas cuando hay dos fondos de teselas y control temático. |
| `forestal-gis.js`, `incendios-gis.js` | Capas vectoriales forestales y perímetros, con carga al activarlas. El perímetro ficticio reutiliza el módulo de perímetros. |
| `sigpac-gis.js`, `sigpac-worker.js` | Procesamiento de recintos SIGPAC en segundo plano y visualización por extensión. |
| `terreno-gis.js`, `generar-raster-terreno.py` | Imágenes georreferenciadas, consulta de celdas y generación de derivados con GDAL y NumPy. |

## Sistemas de referencia

| SRC | Uso |
| --- | --- |
| **EPSG:4326 — WGS84** | GeoJSON, GPS y coordenadas geográficas. GeoJSON usa longitud, latitud. |
| **EPSG:3857 — Web Mercator** | Mapa de Leaflet y representación web de los ráster. |
| **EPSG:25830 — ETRS89 / UTM 30N** | Tabla de vértices, búsqueda proyectada y consulta de la cuadrícula original de un ráster local. |

## Incorporar datos propios

Para una exploración puntual, importa archivos `Polygon` o `MultiPolygon` desde el panel **Zonas de estudio y datos territoriales**. Usa GeoJSON WGS84 válido y atributos que tengas permiso para consultar.

Para cargar proyectos y capas temáticas desde archivos locales, crea `configuracion.local.json` junto a `index.html`. La aplicación solo consulta este archivo con `?modo=local`. Mantén las rutas relativas a la carpeta del visor:

```json
{
  "centro": [44.66, -4.5],
  "proyectos": [
    { "id": "simpast", "nombre": "Proyecto A", "archivo": "datos/proyecto-a.geojson", "cantidad": 2 },
    { "id": "incendios", "nombre": "Proyecto B", "archivo": "datos/proyecto-b.geojson", "cantidad": 2 }
  ]
}
```

Reemplaza el centro, los nombres, las rutas y las cantidades con los de tus archivos. Cada entidad de proyecto requiere `nombre_zona` y un identificador único en `properties.id` o `feature.id`. El perfil admite mapas base adicionales en `mapasBase`, con `nombre`, `url` y `atribucion` para `topografico` y, opcionalmente, `satelite`. Comprueba las condiciones del proveedor antes de configurar sus teselas.

| Módulo local | Archivos y condiciones |
| --- | --- |
| MFE | `datos/MFE_Madrid_zonas_estudio.geojson` o ruta `mfe.archivo`. El análisis cuantitativo requiere `mfe.auditoria` con `shaForestal`, `shaCuadriculas` y un objeto `zonas` que asocia los nombres de origen con sus áreas proyectadas verificadas en m². Calcula esos valores y comprueba la ausencia de solapamientos antes de configurar el análisis. |
| SIGPAC | Los tres archivos provinciales con nombres `SIGPAC_Salamanca.geojson`, `SIGPAC_Avila.geojson` y `SIGPAC_Caceres.geojson`, en `Exportacion_GeoParcelas/SIGPAC/`. Se cargan a demanda; en vistas densas el visor limita el dibujo según la extensión y el número de vértices. |
| Perímetros | Los tres GeoJSON indicados en `incendios-gis.js`, en `Exportacion_GeoParcelas/Perimetros_Incendios/`. Para los archivos de investigación originales, la asignación a EPSG:4326 es provisional porque el SRC de origen figura como `GCS_unknown`. Las superposiciones tienen alcance exploratorio. |
| Terreno | Derivados PNG, JSON y binarios en `datos/raster-web/`. Con GDAL y NumPy instalados, ejecuta `python generar-raster-terreno.py` sobre los TIFF locales previstos por el script. Se usa vecino más próximo para la imagen web y los valores originales para la ficha. Las unidades y equivalencias de clases requieren documentación de origen. |

Los atributos agrupados en `atributos_estudio_sin_validar` se muestran por separado. Las capas temáticas locales se activan individualmente y conservan sus datos en memoria hasta recargar la página. Los conjuntos, exportaciones y derivados locales quedan excluidos de Git.

## Dependencias, servicios y derechos

- El HTML carga [Leaflet 1.9.4](https://github.com/Leaflet/Leaflet/blob/v1.9.4/LICENSE) y [Proj4js 2.15.0](https://github.com/proj4js/proj4js/blob/2.15.0/LICENSE.md) desde CDN. Las bibliotecas mantienen sus propias licencias.
- La demostración usa las teselas oficiales del IGN para el **Mapa topográfico · IGN** y **Fotografía aérea · PNOA**. El servicio de ortoimágenes combina Sentinel-2 y ortofotos PNOA según la escala y la cobertura. Los créditos aparecen en el visor y el selector permite trabajar sin fondo. [Servicios de teselas del IGN](https://www.ign.es/web/ign/portal/ide-area-nodo-ide-ign) · [Política de datos del IGN](https://www.ign.es/web/politica-datos)
- El modo **Lugar o municipio** envía la consulta al servicio de CartoCiudad. Los nombres de las entidades locales y las conversiones de coordenadas se resuelven en el navegador cuando se usan sus modos específicos. [CartoCiudad](https://www.cartociudad.es/)
- La publicación del código permite consultarlo en GitHub. Este proyecto todavía no declara una licencia de software que conceda permisos generales de reutilización. La redistribución de cada conjunto científico requiere identificar la edición y la procedencia y verificar sus condiciones de uso y la autorización correspondiente.

## Alcance de las pruebas

La demostración permite verificar las herramientas GIS con geometrías sintéticas, pero no validar los métodos ni las conclusiones de una investigación. La disponibilidad de las teselas y de la geocodificación depende de servicios externos. La precisión del GPS depende del dispositivo y de la señal. La verificación científica de los datos locales, sus unidades, la procedencia y el datum de los perímetros es independiente de las pruebas del visor.
