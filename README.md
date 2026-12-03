[**English**](README.md) · [Español](README_ES.md)

# GeoParcelas Estudios · Web GIS

**Interactive geospatial viewer built with JavaScript, Leaflet and GeoJSON for spatial data exploration, geometric analysis and editing.**

[**Launch the live web application**](https://adrianberzal97.github.io/Web-GIS-GeoParcelas/) · [**Explore the source code**](https://github.com/AdrianBerzal97/Web-GIS-GeoParcelas)

> **Current public release:** the live website contains four **synthetic study grids** and one **synthetic fire perimeter** to demonstrate the GIS tools. Research datasets (SIMPAST and wildfire study areas, SIGPAC, Spanish Forest Map/MFE, and terrain rasters) are **not distributed in this repository** pending source, licensing and scientific validation. This release primarily showcases Web GIS development capabilities.

## Project overview

GeoParcelas Estudios is a modular browser-based GIS application for exploring polygon features and attributes, comparing geometries, measuring distances and areas, and drawing or editing geometries on a map. It is a static website: no custom application server or database is required to run the public demonstration.

The architecture separates reusable GIS tools from input datasets so that the viewer can be adapted to different territorial, forestry and wildfire research projects.

## Live demonstration

**[Try GeoParcelas on GitHub Pages](https://adrianberzal97.github.io/Web-GIS-GeoParcelas/)**

You can try the following in the published demo:

1. Switch between the **IGN topographic basemap** and **PNOA aerial imagery** using the Leaflet layer control.
2. Zoom to **Demo A** or **Demo B**, select a grid and examine its attributes, estimated area and perimeter.
3. Search by study-area identifier: select the relevant search mode and enter `DEMO-A1`.
4. Inspect **numbered vertices**, geographic/UTM coordinates and segment lengths. Choose a vertex as a navigation destination.
5. Open **Thematic layers**, enable the **synthetic fire perimeter** and query its attributes. Press **Esc** or double-click the map background to clear the selection.
6. Measure distances, draw lines/polygons, edit user-created shapes and test **GeoJSON** and **CSV** exports where supported.

The demo geometries were deliberately generated offshore and do **not** represent real properties or research results. The initial viewport includes Spain's northern coast for context; when zooming in closely on the demo grids, the basemap may show mostly sea.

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

The codebase also contains modules designed for research datasets that are **not included in the live public demo**:

- **Forestry:** polygon visualization and MFE attributes, with category-based analysis subject to verified projected areas and non-overlapping geometry.
- **SIGPAC land parcels:** feature inspection and background processing using a **Web Worker** to support larger datasets.
- **Wildfire perimeters:** independent vector overlays and attribute queries.
- **Terrain:** georeferenced raster-derived visual layers and cell-value inspection, supported by preprocessing with GDAL and NumPy.

**These research layers cannot all be tested with their real datasets on the current live website.** A module's presence in the repository does not imply that its source data are distributed or that its scientific outputs have been validated.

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
    CFG --> DATA["Synthetic GeoJSON or authorized datasets"]
```

| File or module | Main responsibility |
| --- | --- |
| `index.html`, `geoportal.css` | Page structure, controls and responsive styling. |
| `mapa.js`, `geoportal.js` | Leaflet initialization and GIS interactions. |
| `configuracion.js`, `demo/` | Public demo configuration and synthetic geometries. |
| `geometria-gis.js`, `parcelas-gis.js` | Geometry metrics, simplification and vertex tables. |
| `busqueda-gis.js`, `capas-gis.js` | Search, basemaps, layer visibility and comparison. |
| `control-tematico-gis.js` | Dedicated thematic-layer control. |
| `forestal-gis.js`, `incendios-gis.js` | Forestry polygons and wildfire perimeters. |
| `sigpac-gis.js`, `sigpac-worker.js` | SIGPAC layer and background processing. |
| `terreno-gis.js`, `generar-raster-terreno.py` | Raster visualization/querying and asset preparation. |

## Installation and local execution

A custom application server or database is **not required** for the public demo.

```bash
git clone https://github.com/AdrianBerzal97/Web-GIS-GeoParcelas.git
cd Web-GIS-GeoParcelas
python -m http.server 8010 --bind 127.0.0.1
```

Open **http://127.0.0.1:8010/**. Alternatively, open the repository in VS Code and select **Open with Live Server** on `index.html`. On Windows, `Iniciar_GeoParcelas_Estudios.bat` is provided as a convenience launcher.

Do not open `index.html` through a `file://` URL: this application loads JavaScript modules and GeoJSON through HTTP requests. Basemaps and some search functions require an Internet connection. Browser geolocation requires permission and a secure context such as HTTPS or `localhost`.

### Using your own geographic datasets

The interface can import GeoJSON `Polygon` and `MultiPolygon` features through the territorial data panel. Additional project sources and thematic datasets can be configured through the modules and expected relative file paths.

The current codebase still supports an **optional local configuration** (`configuracion.local.json` with `?modo=local`). This file and its research datasets are **not shipped** with the public repository. Before distributing real research datasets, verify their provenance, licenses, coordinate reference systems, data quality and rendering performance.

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

This repository contains **synthetic data**. The scientific SIGPAC, MFE, wildfire and terrain datasets have not been redistributed while the applicable editions, data provenance and permissions are being documented. The repository currently does **not** declare a general software license; public source availability alone does not grant broad reuse rights.

## Project status and future work

**Available now:** publicly hosted map, IGN/PNOA basemaps, synthetic demo geometries, navigation, attributes, measurements, drawing/editing, coordinates and exports.

**Potential next steps:** publishing research data once redistribution is cleared, automated regression tests, performance improvements for large geospatial datasets, and potential OGC service and PostGIS integration. These are future directions, **not claims of completed features**.

---

**GeoParcelas Estudios** · Web GIS development for territorial and geospatial analysis.

[**Launch the application**](https://adrianberzal97.github.io/Web-GIS-GeoParcelas/) · [**Browse the repository**](https://github.com/AdrianBerzal97/Web-GIS-GeoParcelas)
