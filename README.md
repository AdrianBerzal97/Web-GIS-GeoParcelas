[**English**](README.md) · [Español](README_ES.md)

# GeoParcelas Estudios · Web GIS

**Interactive geospatial viewer built with JavaScript, Leaflet and GeoJSON for spatial data exploration, geometric analysis and editing.**

[**Launch the live web application**](https://adrianberzal97.github.io/Web-GIS-GeoParcelas/) · [**Explore the source code**](https://github.com/AdrianBerzal97/Web-GIS-GeoParcelas)

> **Current public release:** six research grids, the 16 original thematic layers and the SODES point layer, loaded on demand.

## Project overview

GeoParcelas Estudios is a modular browser-based GIS application for exploring polygon features and attributes, comparing geometries, measuring distances and areas, and drawing or editing geometries on a map. It is a static website: no custom application server or database is required to run the viewer.

The architecture separates reusable GIS tools from input datasets so that the viewer can be adapted to different territorial, forestry and wildfire research projects.

## Live viewer

**[Try GeoParcelas on GitHub Pages](https://adrianberzal97.github.io/Web-GIS-GeoParcelas/)**

You can try the following in the live viewer:

1. Switch between the **IGN topographic basemap** and **PNOA aerial imagery** using the Leaflet layer control.
2. Zoom to the **SIMPAST study areas** (Tielmes, Colmenar Viejo and Piñuécar, Madrid) or the **wildfire study areas** (Cipérez, Salamanca; Urraca-Miguel, Ávila; and Jarilla, Cáceres). Select a grid to view its attributes, area and perimeter.
3. Search by study-area identifier: select the relevant search mode and enter `EST-004`, for example.
4. Inspect **numbered vertices**, geographic/UTM coordinates and segment lengths. Choose a vertex as a navigation destination.
5. Open **Thematic layers** to activate and inspect MFE, SIGPAC, EFFIS perimeters, slope and aspect. Press **Esc** or double-click the map background to clear a grid selection.
6. Measure distances, draw lines/polygons, edit user-created shapes and test **GeoJSON** and **CSV** exports where supported.

Scientific attributes retain their original units and warnings. Viewer-calculated areas and perimeters are displayed separately.

## GIS development capabilities

| Area | Implemented capabilities |
| --- | --- |
| **Cartography and navigation** | Leaflet map, IGN/PNOA basemaps, layer visibility and opacity, dynamic legend, scale, view history and fullscreen. |
| **Spatial exploration** | Polygon selection, attribute panels, search by study area/identifier and coordinates, zoom-to-feature, clearing selections using Esc or a double-click. |
| **Geometry processing** | Approximate area and perimeter calculations, simplified outlines, ring validation, numbered vertices and segment distances. |
| **Measurements and editing** | Map measurements, drawing lines/polygons, snapping to nearby vertices and editing geometries created within the viewer. |
| **Coordinates and GPS** | Coordinate display, EPSG:4326/EPSG:3857/EPSG:25830 transformations, current position, location tracking and navigation to a selected vertex. |
| **Interoperability** | Importing polygon GeoJSON, grouping by attribute, exporting measurements/drawings to GeoJSON, vertex/attribute CSV exports and map printing. |
| **User experience** | Embedded search bar, GIS toolbar, separate thematic-layer panel, interactive tables and responsive layout. |

### Specialized thematic GIS modules

The thematic layer control includes these modules:

- **Forestry:** polygon visualization and MFE attributes, with category-based analysis subject to verified projected areas and non-overlapping geometry.
- **SIGPAC land parcels:** feature inspection and background processing using a **Web Worker** to support larger datasets.
- **Wildfire perimeters:** supports Cipérez, Urraca-Miguel and Jarilla vector overlays with independent visibility and attribute queries.
- **Terrain:** georeferenced raster-derived visual layers and cell-value inspection, supported by preprocessing with GDAL and NumPy.

| Published layer | Format, size and limitations |
| --- | --- |
| MFE_Madrid | CRS84 GeoJSON, 511 fragments (5.7 MB), loaded on demand. The `ORIGEN` field identifies MFE25. MITECO documents its Madrid MFE25/IFN4 edition (31 December 2013) and requires attribution. The clip has yet to be linked to that edition. |
| SIGPAC Salamanca, Ávila and Cáceres | GeoJSON, 1,288, 402 and 11,254 parcels (6.6, 1.3 and 29.5 MB), respectively. A Web Worker processes them. The campaign year and provenance remain unverified for each province. The worker keeps the provincial file in memory and sends the map the parcels in view. Rendering skips a zero-area component of OBJECTID 1 in Cáceres. The published file retains the original geometry and attributes. |
| Cipérez, Urraca-Miguel and Jarilla perimeters | Three GeoJSON files ready for on-demand loading (272 kB combined). EFFIS identifiers are 278498, 278753 and 279768. Official records match on identifier, municipality, start date and reported area, and the boundaries agree within export precision. EU-owned content is reusable under CC BY 4.0. |
| Slope and aspect | Six sets of PNG, BIN and JSON web derivatives. Source GeoTIFFs stay in the local project. The source elevation model and edition are unidentified, and the meaning of the class codes remains unverified. |

The six original rasters contain one Byte band in EPSG:25830 with 5 × 5 m cells and NoData set to 255. Slope codes are 1, 3, 5 and 7 in Cipérez and 1, 3, 5, 7, 9 and 10 in Urraca-Miguel and Jarilla. Aspect codes are 2, 3, 4, 5, 6, 8 and 10 across all three areas. The stored codes have no documented mapping to degrees, percentages or compass directions.

The preprocessing script uses nearest-neighbour resampling to reproject the display to EPSG:3857 and generate PNGs with transparent NoData. For cell queries, the viewer transforms the point to EPSG:25830 and reads the value from the original grid's binary copy using the JSON georeferencing. The 18 web files total 7.4 MB and load per layer. The published generator uses the source GeoTIFFs as local inputs. The available Jarilla aspect TIFF is named `Fire_Aspect_F003.tif`; its auxiliary source metadata also uses the name `Fire_Orientacion_F003`.

### MFE25 in the wildfire study grids

| Study area | WFS process | Fragments | Grid (ha) | Forest land use (ha, %) | Regional reference edition |
| --- | --- | ---: | ---: | ---: | --- |
| Cipérez (Salamanca) | `37` | 90 | 2,333.48 | 2,202.48 · 94.39% | [Castile and León, 31 Dec 2021](https://www.miteco.gob.es/es/cartografia-y-sig/ide/descargas/biodiversidad/mfe_castilla_y_leon.html) |
| Urraca-Miguel (Ávila) | `05` | 61 | 2,347.46 | 2,281.29 · 97.18% | [Castile and León, 31 Dec 2021](https://www.miteco.gob.es/es/cartografia-y-sig/ide/descargas/biodiversidad/mfe_castilla_y_leon.html) |
| Jarilla (Cáceres) | `72` | 145 | 2,361.04 | 1,522.76 · 64.50% | [Extremadura, 31 Dec 2018](https://www.miteco.gob.es/es/cartografia-y-sig/ide/descargas/biodiversidad/mfe_extremadura.html) |

Source for the three clips: © Ministerio para la Transición Ecológica y el Reto Demográfico. [MFE25/IFN4 metadata and CC BY 4.0 reuse terms](https://datos.gob.es/es/catalogo/e0dat0002-mapa-forestal-de-espana-de-maxima-actualidad1). Source polygons were retrieved on 4 December 2026 from the [official IEPNB WFS](https://iepnb.gob.es/geoserver/ows?service=WFS&request=GetCapabilities&version=2.0.0), layer `mfe25:mfe25_uso`. The WFS identifies the product and process code. The regional dates refer to the download catalogue, and the precise WFS edition for each polygon remains unconfirmed.

The polygons were intersected with each study grid in EPSG:25830 and exported in WGS84 for Leaflet. Each GeoJSON preserves the WFS attributes and adds the study name and intersection area. The audit checks validity, grid coverage, duplicate polygons, and the difference between summed areas and their union. The viewer verifies SHA-256 hashes before displaying calculations. The display label `Cultivos` is used for `Agrícola/cultivos`, whose original value remains in the feature attributes.

Forest land-use share divides the area of Arbolado, Arbolado ralo, Arbolado disperso and Desarbolado by the entire study grid. FCCARB is shown separately as the recorded fraction of canopy cover for each source polygon. MFE describes land use in the source edition and does not measure changes caused by the fires.

To reproduce the clips, request one WFS 2.0 `GetFeature` per grid from the named layer with `outputFormat=application/json`, `srsName=urn:ogc:def:crs:OGC::CRS84` and the grid bounding box in that CRS. Save the responses as `mfe25-mfe25_uso-0.geojson`, `-1.geojson` and `-2.geojson` in the order Cipérez, Urraca-Miguel and Jarilla. With Shapely and pyproj, run `python generar-recortes-mfe.py <responses> datos/cuadriculas_estudio_incendio.geojson <output>`. The script checks response completeness and prints the audited hashes and areas.

## Comparative forest analysis

Open **Análisis forestal comparativo** below the map. Opening the panel requests the four MFE clips and shares their cache with the thematic controls. Compare all six grids, choose one in the selector, or use a table row or chart bar to frame its real geometry. The detail charts show land use, species and canopy-cover classes for the active grid. Map selections update the detail. **Exportar seis zonas a CSV** includes all metrics, distributions, units, provenance, hashes and the UTC generation time.

- **Areas.** Sum `area_interseccion_m2` and divide by 10,000 to convert square metres to hectares. Each category percentage uses the full audited EPSG:25830 grid area. Forest land use combines Arbolado, Arbolado ralo, Arbolado disperso and Desarbolado. Counts include all fragments and forest land-use fragments. Unclassified area includes uncoded fragments and gaps above the rounding tolerance.
- **Canopy cover.** The panel uses `FCCARB` for Madrid and `nm_fccarb` for the WFS clips. It displays the observed classes in Arbolado, Arbolado ralo and Arbolado disperso, including zero, and flags missing or invalid values. The weighted mean is `Σ(area × FCCARB) / Σ(area)` for polygons in those classes with a numeric value between 0 and 100. It also reports the area used in the calculation.
- **Species.** The first recorded species is taken from `Especie1` or `nom_sp1`. When the second or third entry records another taxon, the polygon is marked as mixed and counted once under its first species. These are associated polygon hectares. The panel does not allocate mixture percentages or estimate pure hectares by species.
- **Validation and scope.** The viewer verifies SHA-256 hashes for the clips and research grids before displaying metrics, rejects repeated identifiers within a grid and checks area totals with a rounding tolerance. The geometric audit of the published files verifies non-overlap. Broad MFE25 classes support descriptive comparison. The exact Madrid clip edition and WFS dates per polygon remain unconfirmed. See the [MITECO data dictionary and methodology](https://www.miteco.gob.es/es/biodiversidad/servicios/banco-datos-naturaleza/informacion-disponible/mfe25_informacion_disp.html).

## Integrated wildfire analysis

Open **Análisis integrado de incendios** and choose Cipérez, Urraca-Miguel or Jarilla. The report separates the full geometric perimeter from the section inside the study grid. It includes a comparison of the three fires, MFE land-use classes, first recorded species, SIGPAC land-use codes and terrain distributions. Enable **Mostrar resultado provisional** and choose the mask, MFE or SIGPAC geometry. Linked table rows frame the selected category. Each map object has its reference and intersection area. CSV export includes the active area, warnings and provenance.

**State B, provisional.** The initial EFFIS export had an unidentified datum (`GCS_unknown`). Official records [278498](https://api.effis.emergency.copernicus.eu/rest/2/burntareas/current/278498/), [278753](https://api.effis.emergency.copernicus.eu/rest/2/burntareas/current/278753/) and [279768](https://api.effis.emergency.copernicus.eu/rest/2/burntareas/current/279768/) match on identifier, municipality, date and reported area. When the GeoJSON is interpreted as EPSG:4326, symmetric differences against the API geometries are 1.84, 0.59 and 3.22 m², respectively. This supports exploratory overlays. The EFFIS documentation and current API response do not establish the original export datum. State A means verified CRS and transformation. State C blocks analysis of incompatible or unaudited perimeters. Overlay results describe co-location and do not establish damage. [EFFIS methodology](https://forest-fire.emergency.copernicus.eu/about-effis/technical-background/rapid-damage-assessment).

- **Vectors.** Inputs are transformed from longitude/latitude to EPSG:25830 in XY order. The mask is `perimeter ∩ grid`. Hectares are square metres divided by 10,000. Grid share uses the whole grid as the denominator, and category shares use the mask. The EFFIS-reported area is displayed separately from the computed geometry area.
- **MFE and SIGPAC.** Each polygon is clipped to the mask. Contacts without an intersection larger than 0.01 m² are counted separately. Original SIGPAC use codes are retained, and campaign years remain unverified. Identical polygon copies with the same use are deduplicated and identifiers checked. Unions remove duplicate area within a class, and overlap between classes is shown separately. MFE land use and FCCARB remain distinct. Species areas refer to polygons associated with the first recorded species.
- **Terrain.** The published binaries retain the original EPSG:25830 grid. A 25 m² cell contributes if its centre lies strictly inside the mask. Cells straddling its edge are included or excluded by centre position. NoData 255 is reported separately. Original codes are displayed because the source elevation model, units and class meanings remain undocumented.
- **Reproduction.** Run `python generar-analisis-incendios.py --revision-fuentes <commit> --fecha <ISO-date>` from the repository root with NumPy, Shapely 2 and pyproj. The generator records SHA-256 hashes for the inputs and derived maps. GitHub Pages loads the summary on opening and each compressed GeoJSON on demand. The browser verifies the map hash before displaying it. The original science files are retained as inputs.

## Technology stack

| Technology | Purpose |
| --- | --- |
| **HTML5 / CSS3** | Interface, tables, panels, controls and responsive layout. |
| **JavaScript (ES modules)** | GIS logic, events, selection state and map interactions. |
| **Leaflet 1.9.4** | Interactive map and geospatial layer rendering. |
| **Proj4js 2.15.0** | Coordinate reference system transformations. |
| **GeoJSON** | Vector geometry and feature attributes. |
| **Web Workers** | Background SIGPAC parcel processing. |
| **Python / GDAL / NumPy** | Optional preprocessing of raster-derived visualization assets. |
| **Git / GitHub Pages** | Version control and static web deployment. |

## Architecture

The project uses native JavaScript modules, HTML and CSS without a frontend build step. Individual GIS modules share a Leaflet map and interface services.

```mermaid
flowchart TD
    UI["index.html + geoportal.css"] --> MAP["mapa.js · Leaflet integration"]
    MAP --> CFG["configuracion.js · Data source configuration"]
    MAP --> GIS["geoportal.js · GIS tools and querying"]
    GIS --> GEO["geometria-gis.js / parcelas-gis.js"]
    GIS --> BUS["busqueda-gis.js / capas-gis.js"]
    MAP --> THEM["control-tematico-gis.js"]
    THEM --> MOD["forestal-gis.js / incendios-gis.js / sigpac-gis.js / terreno-gis.js"]
    CFG --> DATA["Study grids and thematic layers"]
```

| File or module | Main responsibility |
| --- | --- |
| `index.html`, `geoportal.css` | Page structure, controls and responsive styling. |
| `mapa.js`, `geoportal.js` | Leaflet initialization and GIS interactions. |
| `configuracion.js`, `datos/` | Configuration and GeoJSON for the six study grids. |
| `geometria-gis.js`, `parcelas-gis.js` | Geometry metrics, simplification and vertex tables. |
| `busqueda-gis.js`, `capas-gis.js` | Search, basemaps, layer visibility and comparison. |
| `control-tematico-gis.js` | Dedicated thematic-layer control. |
| `forestal-gis.js`, `incendios-gis.js` | Forestry polygons and wildfire perimeters. |
| `sigpac-gis.js`, `sigpac-worker.js` | SIGPAC layer and background processing. |
| `terreno-gis.js`, `generar-raster-terreno.py` | Raster visualization/querying and asset preparation. |

## Installation and local execution

A custom application server or database is **not required** for the viewer.

```bash
git clone https://github.com/AdrianBerzal97/Web-GIS-GeoParcelas.git
cd Web-GIS-GeoParcelas
python servidor_local.py
```

Open **http://127.0.0.1:8010/** or use `Iniciar_GeoParcelas_Estudios.bat` on Windows. The launcher serves only explicitly listed web resources. Never serve a project root containing private data with a general-purpose file server.

Do not open `index.html` through a `file://` URL: this application loads JavaScript modules and GeoJSON through HTTP requests. Basemaps and some search functions require an Internet connection. Browser geolocation requires permission and a secure context such as HTTPS or `localhost`.

### Using your own geographic datasets

The interface can import GeoJSON `Polygon` and `MultiPolygon` features through the territorial data panel. Additional project sources and thematic datasets can be configured through the modules and expected relative file paths.

The local server and GitHub Pages use the same configuration. To add your own data, check the relative paths in `configuracion.js` and the thematic modules. MFE uses `datos/MFE_Madrid_zonas_estudio.geojson`, SIGPAC uses the province files listed in `sigpac-gis.js`, and terrain uses `datos/raster-web/`. Verify provenance, licensing, format and coordinate reference systems before redistribution.

## Coordinate reference systems and accuracy

- **EPSG:4326 — WGS84:** geographic coordinates, GPS and GeoJSON (coordinate order: `[longitude, latitude]`).
- **EPSG:3857 — Web Mercator:** browser-based map display.
- **EPSG:25830 — ETRS89 / UTM zone 30N:** projected vertex coordinates and transformations for the study regions.

Distances and areas calculated in the viewer are **approximate** and are not a substitute for certified land surveying. Summing areas of overlapping features can result in double-counting. Scientific use requires validation of geometries, units and analytical methodology.

**Wildfire research data limitation:** certain original perimeter layers were identified as `GCS_unknown`. Exports were prepared using EPSG:4326 as a *provisional assumption*; their original datum must be confirmed before drawing definitive spatial conclusions. Likewise, raster class values and unvalidated scientific attributes should not be interpreted without their original metadata.

## Cartographic services, credits and licensing

- **IGN topographic basemap and PNOA aerial imagery:** public map services with credits displayed in the application. [IGN services](https://www.ign.es/web/ign/portal/ide-area-nodo-ide-ign) · [IGN data policy](https://www.ign.es/web/politica-datos).
- **CartoCiudad:** used for geographic place searches. [CartoCiudad](https://www.cartociudad.es/).
- **Leaflet** and **Proj4js:** third-party libraries, each governed by its own license.

- **SIMPAST and wildfire study grids:** research files shared with their author’s permission.
- **Wildfire perimeters:** © European Union, Copernicus EFFIS (JRC), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Files exported to GeoJSON. [EFFIS data license](https://forest-fire.emergency.copernicus.eu/about-effis/data-license).
- **Reference catalogues:** [MFE Madrid (MITECO)](https://www.miteco.gob.es/es/cartografia-y-sig/ide/descargas/biodiversidad/mfe_madrid.html) and [SIGPAC parcels](https://datos.gob.es/es/catalogo/e0dat0002-recintos-del-sistema-de-informacion-geografica-de-parcelas-agricolas-sigpac-espana).

EFFIS documents a satellite-derived estimate. The match with the service does not recover the datum of the original export. [EFFIS Rapid Damage Assessment](https://forest-fire.emergency.copernicus.eu/about-effis/technical-background/rapid-damage-assessment).
 A general software license remains undecided. Public source access allows inspection and does not by itself grant broad reuse rights.

## Verification and maintenance

[AGENTS.md](AGENTS.md) documents the verified-release workflow. GitHub Pages serves the static application. Leaflet and Proj4js are version-pinned and use Subresource Integrity. Thematic layers load on demand. The wildfire analysis caches compressed geometries and releases the decoded result when it is hidden or replaced. SIGPAC retains the provincial download in a Web Worker and draws parcels within the current map view. CSV exports neutralize text cells that spreadsheets could interpret as formulas.

To check the results, open the viewer over HTTP or HTTPS, switch basemaps, inspect the six research grids, and activate each thematic family on desktop and mobile. Check each analysis panel and its CSV. The forest analysis verifies hashes before calculating areas. The wildfire generator reproduces the intersections, raster cell counts and result hashes.

## Project status and future work

**Available now:** publicly hosted map, IGN/PNOA basemaps, six study grids, navigation, attributes, measurements, drawing/editing, coordinates and exports.

**Potential next steps:** publishing research data once redistribution is cleared, automated regression tests, performance improvements for large geospatial datasets, and potential OGC service and PostGIS integration. These are future directions, **not claims of completed features**.

---

**GeoParcelas Estudios** · Web GIS development for territorial and geospatial analysis.

[**Launch the application**](https://adrianberzal97.github.io/Web-GIS-GeoParcelas/) · [**Browse the repository**](https://github.com/AdrianBerzal97/Web-GIS-GeoParcelas)

## Local PostGIS import on Windows

On each PC open PowerShell in the repository root. Use Python 3.10+, PostgreSQL on localhost port 5432 and PostGIS enabled in Geoparcelas_Estudios. Each local database needs public.zonas_estudio with an autogenerated id, text nombre and proyecto, and geom geometry(MultiPolygon,4326).

~~~powershell
python -m pip install "psycopg[binary]>=3.1,<4"
python .\database\importar.py
~~~

The offline preview checks names, rings and coordinate ranges. Review existing spelling variants before writing. The exact (nombre, proyecto) pair identifies a zone. Run the following command and enter the local postgres password at the hidden prompt. The importer does not save it.

~~~powershell
python .\database\importar.py --importar
~~~

The importer keeps nombre_zona (including Piñuecar) and assigns the viewer groups SIMPAST for cuadriculas_estudio.geojson and Incendios for cuadriculas_estudio_incendio.geojson. Source metadata describes EPSG:25830. The exported GeoJSON has no explicit CRS and its longitude and latitude are interpreted as EPSG:4326. ST_SetSRID labels coordinates and ST_Multi wraps each Polygon as a MultiPolygon.

One transaction briefly locks out concurrent writes, validates a temporary batch and inserts missing keys only. Duplicate keys, invalid or conflicting geometries roll back the batch. Repeating a successful import adds zero rows.

Run each complete statement in [comprobar.sql](database/comprobar.sql) separately in pgAdmin. Expect six rows with cantidad 1, total 6 and correcta true. The second query shows SRID, validity and hectares calculated from geometry alone. ST_Transform projects to EPSG:25830 and ST_Area returns square metres divided by 10,000 for hectares. Original area attributes remain unverified and unused.

## Local MFE import with PostGIS

On each computer use Python 3.13 and PostGIS 3+ with the existing public.mfe table (identity id, zona, uso_forestal, especie, fccarb, atributos JSONB and geom geometry(MultiPolygon,4326)). Run one line at a time from the repository root. Stop after line two for an offline test. Line three writes to Geoparcelas_Estudios as postgres on localhost:5432. Line four checks the source rows in a read-only transaction. Both prompt privately for the local password.

~~~powershell
python -m pip install "shapely==2.2.0" "psycopg[binary]==3.3.10"
python .\database\importar_mfe.py
python .\database\importar_mfe.py --importar
python .\database\importar_mfe.py --comprobar
~~~

[The importer](database/importar_mfe.py) reads zona_estudio and maps UsoMFE, Especie1 and FCCARB in Madrid (511), or descr_clamfe, nom_sp1 and nm_fccarb in Salamanca (90), Ávila (61) and Cáceres (145). It preserves all properties in JSONB, including nulls and source labels. Madrid declares CRS84. The other files omit CRS, so longitude/latitude is interpreted as EPSG:4326. Range checks cannot establish the datum. PostGIS 3 defaults GeoJSON to SRID 4326. ST_Multi wraps polygons without repairing or reprojecting them.

The offline check validates geometry with Shapely and checks counts and unique zone plus Poligon/poligon keys. One transaction locks out other writers and inserts missing keys only. Duplicate keys, differing attributes or coordinates, invalid geometries or incorrect SRIDs abort the batch. Expect 807 verified rows and zero additions on repeat. [SQL summaries](database/comprobar_mfe.sql) include other table rows too. Areas sum fragment geometry in EPSG:25830 divided by 10,000 for hectares, counting overlaps separately. Source area fields are unused. MFE provenance and edition limitations still apply.

## Local SIGPAC, EFFIS and terrain data

Follow the [step-by-step guide and inventory](database/GUIA.md) from the project root on each computer. PostgreSQL databases and local GeoTIFFs are separate from GitHub. Copy the original TIFFs to Exportacion_GeoParcelas/Raster_Terreno on each machine. Use Python 3.13 and PostgreSQL 18 with PostGIS 3. For an empty database only, run database/00_base_opcional.sql and the two earlier imports first.

~~~powershell
python -m pip install -r .\database\requirements.txt
$env:Path = "$env:ProgramFiles\PostgreSQL\18\bin;$env:Path"
python .\database\importar_estudios.py todo --teselas
~~~

This test runs offline. In pgAdmin run [01_tablas.sql](database/01_tablas.sql) and, when postgis_raster is available, [02_teselas.sql](database/02_teselas.sql). Run each step separately. Omit --teselas throughout for a metadata and footprint catalogue only. Add --elevacion to terrain and full checks for the three optional elevation files.

~~~powershell
python .\database\importar_estudios.py sigpac --importar
python .\database\importar_estudios.py effis --importar
python .\database\importar_estudios.py raster --importar --teselas
python .\database\importar_estudios.py todo --comprobar --teselas
~~~

Each import prompts privately, inserts missing keys in batches and rolls back that stage on disagreement. [Checks](database/03_comprobar.sql) cover 6 grids, 807 MFE fragments, 12,944 SIGPAC parcels (1,288 Salamanca, 402 Ávila, 11,254 Cáceres), 3 EFFIS perimeters and 6 terrain files with [132 tiles](database/04_comprobar_teselas.sql). SIGPAC uses seven administrative and parcel codes for this snapshot. Campaigns and source area units remain unconfirmed. For Cáceres id 15496 the first component has only two distinct points. geom_original retains the complete geometry and geom uses the unchanged second component. EFFIS study names differ from source communes. GCS_unknown remains unresolved and EPSG:4326 provisional. The six single-band EPSG:25830 grids have 5 m cells, uint8 codes and NoData 255. No slope or aspect conversion is assumed. The nine compressed provisional intersections and web rasters remain derived products outside the database. Technical checks cannot validate the source science.

## SODES soil profiles

Open **Capas temáticas → CALICATAS — PERFILES SODES** and use **Encuadrar 50 perfiles** to frame the 50 points or select **Calicatas SODES** in the search bar and enter a code or locality. The layer starts off. Selecting a point opens its scientific profile automatically. The warning for the 21 points east of the usual zone 30 boundary is derived from longitude. The original zone remains unchanged.

The [public GeoJSON](datos/sodes/perfiles.geojson) contains only code, locality, layer name and validated EPSG:4326 Point geometry in longitude, latitude order. The first release uses the verified import batch. GitHub Pages never accesses PostgreSQL. [The workflow](database/SODES.md) covers local auditing, read-only re-export and future approval. Run `python database/exportar_sodes.py` to validate the file offline or append `--exportar` to reproduce it from local PostGIS with an interactive password. The original files, reports, unfiltered records and attachments stay private.

The viewer links each depth segment to an external label and a collapsible horizon panel. Use Enter or Space to inspect the original values and field codes. Only continuous intervals with positive thickness use a relative scale. Other profiles show the recorded sequence with a warning. Colors are decorative.

For private profile review after importing PostGIS data, see the [local review guide](database/SODES.md). Run `python servidor_local.py --sodes-local` and select the generated folder on your device.

Try the [synthetic profiles](prueba-sodes.html) without a database. Use the arrow keys, Home and End to move between labels or horizon headings. Enter or Space opens the focused horizon.

The [50 public profiles](datos/sodes/fichas) contain 165 horizons and 74 distinct original fields including technical catalogs. The viewer checks each file against its approved SHA-256 hash before opening it. [Open HU029](https://adrianberzal97.github.io/Web-GIS-GeoParcelas/#sodes=HU029). The [procedure](database/SODES.md) covers the field allowlist, units and integration tests. Original SODES data (2020). GeoParcelas Estudios selected 50 profiles and adapted their structure for interactive display.

Trueba, C., Garcia-Puerta, B., Millan, R., Schmid, T., Lago, C., & Montero, M. (2020). [Georeferenced Spanish Soil Profile Database (SODES), v1.0](https://doi.org/10.5281/zenodo.5094759). Zenodo. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) · [PDF](https://doi.org/10.5281/zenodo.5094729).

The **Calicatas destacadas** legend symbol marks HU009 (Saqués), NA017 (Arce) and NA043 (Mélida) with a star on a green circle. All 50 profiles remain in the same layer.


## Vegetation in SODES profile sheets

Search for a profile and select **Consultar especies vegetales**. GitHub Pages serves the [static inventory](datos/vegetacion/especies_localidades.json) directly. **Volver a la ficha edafológica** closes the section.

The viewer revalidates the JSON and compares only explicit codes, ignoring case and surrounding whitespace. A load failure or malformed association list produces a different message from a profile with no matches.

Tables 1–4 of *Especies_Localizacion.docx* provide 31 inventories for 30 localities. G1 and G2 (grasses) and L1 and L2 (legumes) preserve spelling and order. The numbers indicate primary and secondary ranks without percentages. Original abbreviations appear alongside expanded names from `nombresCompletos`. Priority lists and richness data are excluded.

The explicit `codigos` list links 45 profiles by locality. Arce covers both points. The Linás/Linas de Broto spelling difference was reviewed. In Torla, `contextoLocalidad` displays two groups without assigning either to any of the five profiles. The tables do not identify SODES codes or establish observations at specific coordinates.

The document provider authorised JSON publication. No additional licence is stated for the tables and the SODES licence is not applied to them. The JSON includes the document’s general references, including Gobierno de Navarra, MITECO, Gobierno de Aragón, Generalitat de Catalunya, GBIF España and CSIC. The document gives no row-specific citations. Each record retains its source table and row.

For PostgreSQL, use an inventory table and a junction table keyed by inventory ID and SODES code, with foreign keys, scope and evidence per link. Reuse profile geometry without treating locality data as point observations.
