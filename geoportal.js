import { leerPoligonos, metricasPoligonos, serializarCsv } from './geometria-gis.js';
import { iniciarBusqueda } from './busqueda-gis.js';
import { iniciarCapas } from './capas-gis.js';

const elemento = id => document.getElementById(id);
const referencia = valor => String(valor ?? '').replace(/\s+/g, '').toUpperCase();
const nombreNormalizado = valor => referencia(valor).normalize('NFD').replace(/\p{M}/gu, '');
const textoAtributo = valor => typeof valor === 'object' && valor !== null ?
    JSON.stringify(valor) : String(valor ?? '');
const valorCategoria = valor => typeof valor === 'string' && valor.trim() ||
    typeof valor === 'boolean' || typeof valor === 'number';

function filaTabla(columnas) {
    const fila = document.createElement('tr');
    columnas.forEach(columna => {
        const celda = fila.insertCell();
        if (typeof columna === 'object' && columna !== null) celda.append(columna);
        else celda.textContent = columna ?? '';
    });
    return fila;
}

function descargar(nombre, tipo, texto) {
    const url = URL.createObjectURL(new Blob([texto], { type: tipo }));
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = nombre;
    enlace.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
}

function anillosExportables({ type, coordinates }) {
    if (type === 'MultiPolygon') return coordinates;
    if (type === 'Polygon') return [coordinates];
    return [[coordinates]];
}

export function iniciarGeoportal(contexto) {
    const {
        mapa, selectorCapasGIS, abrirFichaEntidad, cerrarFichaEstudio, procesarHerramientaMapa, mostrarVertices, limpiarVertices,
        calcularSuperficieGeografica, formatearNumeroGIS, exportarMediciones
    } = contexto;
    const registrarCapa = iniciarCapas(contexto);
    const fuentes = new Map();
    const gruposImportados = new Set();
    const leyendaImportadas = document.createElement('div');
    leyendaImportadas.hidden = true;
    const simboloImportadas = document.createElement('span');
    simboloImportadas.style.color = '#0f766e';
    simboloImportadas.textContent = '━━ ';
    leyendaImportadas.append(simboloImportadas, 'Polígonos importados');
    elemento('contenidoLeyendaGIS').append(leyendaImportadas);
    const actualizarLeyendaImportadas = () => {
        leyendaImportadas.hidden = ![...gruposImportados].some(grupo => mapa.hasLayer(grupo));
    };
    const entidades = [];
    const proyectos = contexto.configuracion.proyectos.map(proyecto => ({
        ...proyecto, grupo: L.featureGroup()
    }));
    let cargaProyectos;
    const referenciasRegistradas = new Set();
    const filasParcelas = new Map();
    const estiloProyecto = { color: '#b91c1c', fillColor: '#b91c1c', weight: 2, fillOpacity: 0.14 };
    const estiloImportadas = { color: '#0f766e', fillColor: '#0f766e', weight: 2, fillOpacity: 0.18 };
    const tabla = elemento('tablaParcelasGIS');
    const archivos = elemento('archivosParcelasGIS');
    const estadoParcelas = elemento('estadoParcelasGIS');
    const estadoParcelasProyecto = elemento('estadoParcelasProyectoGIS');
    const fuenteTerritorial = elemento('fuenteTerritorialGIS');
    const categoria = elemento('categoriaTerritorialGIS');
    const tablaTerritorial = elemento('tablaTerritorialGIS');
    const estadoTerritorial = elemento('estadoTerritorialGIS');
    const estadoExportacion = elemento('estadoExportacionGIS');
    const accesoSeleccionada = elemento('verParcelaOriginalGIS');
    let seleccionada;
    accesoSeleccionada.addEventListener('click', () => mostrarEntidad(seleccionada));
    let siguienteFuente = 1;

    [
        ['Zonas de estudio', 'Contorno simplificado y vértices', contexto.capaSimplificada],
        ['Zonas de estudio', 'Etiquetas de distancias', contexto.capaEtiquetasDistancia],
        ['Trabajo de campo', 'Mediciones y polígonos dibujados', contexto.capaMediciones],
        ['Trabajo de campo', 'Marcador de coordenadas', contexto.capaMarcadoresGIS]
    ].forEach(([grupo, nombre, capa]) => registrarCapa(grupo, nombre, capa, true));

    function deseleccionarEntidad() {
        if (!seleccionada) return false;
        seleccionada.capa.setStyle(seleccionada.proyecto ? estiloProyecto : estiloImportadas);
        filasParcelas.get(seleccionada).removeAttribute('aria-current');
        seleccionada = undefined;
        accesoSeleccionada.disabled = true;
        limpiarVertices();
        cerrarFichaEstudio();
        return true;
    }

    mapa.on('layerremove', ({ layer }) => {
        if (layer === seleccionada?.grupo) deseleccionarEntidad();
    });

    function seleccionarEntidad(entidad, punto) {
        if (seleccionada !== entidad) {
            deseleccionarEntidad();
            seleccionada = entidad;
            accesoSeleccionada.disabled = false;
            entidad.capa.setStyle({ color: '#b91c1c', weight: 4, fillColor: '#f59e0b', fillOpacity: 0.30 });
            filasParcelas.get(entidad).setAttribute('aria-current', 'true');
            mostrarVertices(entidad);
        }
        abrirFichaEntidad(entidad, punto);
        if (entidad.proyecto) contexto.alSeleccionarZona?.(entidad.nombre);
    }

    function mostrarEntidad(entidad, desplazar = true) {
        if (!mapa.hasLayer(entidad.grupo)) mapa.addLayer(entidad.grupo);
        const bounds = entidad.capa.getBounds();
        mapa.fitBounds(bounds, { padding: [30, 30], maxZoom: 19 });
        seleccionarEntidad(entidad);
        if (desplazar) mapa.getContainer().scrollIntoView({ block: 'nearest' });
    }

    function registrarEntidad(entidad) {
        const { feature, area, perimetro, capa, nombre } = entidad;
        entidades.push(entidad);
        const boton = document.createElement('button');
        boton.type = 'button';
        boton.textContent = nombre;
        if (entidad.proyecto) {
            const etiqueta = document.createElement('span');
            etiqueta.textContent = nombre;
            capa.bindTooltip(etiqueta, { sticky: true });
        }
        boton.addEventListener('click', () => mostrarEntidad(entidad));
        const fila = filaTabla([boton, feature.properties?.id ?? feature.id ??
            feature.properties?.referencia_catastral ?? feature.properties?.referencia_parcela ?? '—',
            formatearNumeroGIS(area), formatearNumeroGIS(perimetro)]);
        filasParcelas.set(entidad, boton);
        tabla.append(fila);
        capa.on('click', evento => {
            L.DomEvent.stopPropagation(evento.originalEvent);
            if (procesarHerramientaMapa(evento.latlng)) return;
            seleccionarEntidad(entidad, evento.latlng);
        });
    }

    function buscarReferencia(consulta) {
        const buscada = referencia(consulta);
        return entidades.find(({ feature }) => {
            const propiedades = feature.properties ?? {};
            const completa = referencia(propiedades.referencia_catastral);
            return buscada && (buscada === completa || buscada === referencia(propiedades.referencia_parcela) ||
                ([14, 18].includes(buscada.length) && completa.startsWith(buscada)));
        });
    }

    function buscarParcela(consulta) {
        const par = consulta.match(/^(?:pol[íi]gono\s+)?(\d+)\s*(?:[\s/,;:-]+\s*(?:parcela\s+)?|parcela\s+)(\d+)$/i);
        if (par) {
            return entidades.find(({ feature }) => Number(feature.properties?.poligono) === Number(par[1]) &&
                Number(feature.properties?.parcela) === Number(par[2]));
        }
        const porReferencia = buscarReferencia(consulta);
        const buscada = nombreNormalizado(consulta);
        return porReferencia ?? (buscada && entidades.find(({ feature, nombre }) =>
            [nombre, nombre.split(' (')[0], feature.id, feature.properties?.id,
                feature.properties?.archivo_origen?.replace(/\.shp$/i, '')].some(valor => buscada === nombreNormalizado(valor))
        ));
    }

    iniciarBusqueda({ mapa, buscarParcela, mostrarEntidad, buscarSodes: contexto.buscarSodes });

    function prepararParcelas(datos, archivo, grupo, proyecto = null) {
        const features = datos?.type === 'FeatureCollection' ? datos.features :
            datos?.type === 'Feature' ? [datos] : [{ type: 'Feature', geometry: datos, properties: {} }];
        if (datos?.crs || !Array.isArray(features) || !features.length || features.length > 500) {
            throw new Error('Se requiere GeoJSON WGS84 sin CRS legado y con entre 1 y 500 entidades.');
        }

        let totalVertices = 0;
        return features.map((feature, indice) => {
            if (feature?.type !== 'Feature' || feature.crs ||
                (feature.properties != null && (Array.isArray(feature.properties) || typeof feature.properties !== 'object'))) {
                throw new Error('Entidad ' + (indice + 1) + ' inválida.');
            }
            const geometry = feature.geometry;
            if (geometry?.crs) throw new Error('El archivo declara un CRS legado. Convierte a WGS84.');
            const coordenadas = geometry?.type === 'Polygon' ? [geometry.coordinates] : geometry?.coordinates;
            for (const poligono of Array.isArray(coordenadas) ? coordenadas : []) {
                for (const anillo of Array.isArray(poligono) ? poligono : []) {
                    if (!Array.isArray(anillo)) continue;
                    totalVertices += anillo.length;
                    if (anillo.length > 4000 || totalVertices > 12000) {
                        throw new Error('El archivo supera el límite de vértices para validación local.');
                    }
                }
            }
            const poligonos = leerPoligonos(geometry);
            const { area, perimetro } = metricasPoligonos(poligonos, mapa.distance.bind(mapa), calcularSuperficieGeografica);
            const provincia = proyecto?.id === 'incendios' && nombreNormalizado(feature.properties?.provincia).toLowerCase();
            const clases = provincia ? 'limite-zona-estudio limite-zona-provincia-' + provincia : 'limite-zona-estudio';
            const capa = L.geoJSON(feature, {
                style: proyecto ? { ...estiloProyecto, className: clases + (proyecto.id === 'simpast' ? ' limite-zona-madrid' : '') } : estiloImportadas,
                bubblingMouseEvents: false
            }).getLayers()[0];
            const nombre = feature.properties?.nombre_zona ?? feature.properties?.nombre_finca ?? feature.properties?.nombre ?? feature.properties?.name;
            return {
                area, perimetro, grupo, capa, feature, proyecto, poligonos,
                nombre: nombre != null ? textoAtributo(proyecto?.nombres?.[nombre] ?? nombre) : feature.properties?.parcela != null ?
                    'Entidad ' + feature.properties.parcela : 'Entidad ' + (indice + 1) + ' · ' + archivo
            };
        });
    }

    function incorporarGrupo(grupo, registros, id, nombreCapa, nombreFuente, proyecto = false) {
        const nuevas = new Set();
        for (const { feature } of registros) {
            const clave = referencia(feature.properties?.referencia_catastral ??
                feature.properties?.referencia_parcela).slice(0, 14);
            if (!clave) continue;
            if (referenciasRegistradas.has(clave) || nuevas.has(clave)) {
                throw new Error('Identificador de entidad duplicado: ' + clave);
            }
            nuevas.add(clave);
        }
        nuevas.forEach(clave => referenciasRegistradas.add(clave));
        registros.forEach(entidad => grupo.addLayer(entidad.capa));
        grupo.addTo(mapa);
        if (proyecto) selectorCapasGIS.addOverlay(grupo, nombreCapa);
        registrarCapa(proyecto ? 'Zonas de estudio' : 'Datos importados', nombreFuente, grupo, !proyecto);
        registros.forEach(registrarEntidad);
        if (!proyecto) {
            gruposImportados.add(grupo);
            grupo.on('add remove', actualizarLeyendaImportadas);
            actualizarLeyendaImportadas();
        }
        fuentes.set(id, registros);
        fuenteTerritorial.add(new Option(nombreFuente, id));
        return grupo;
    }

    function verZonasProyecto(proyecto) {
        const { grupo, nombre, error } = proyecto;
        const limites = grupo.getBounds();
        if (!limites.isValid()) {
            estadoParcelasProyecto.textContent = error ?? 'Las zonas de ' + nombre + ' todavía se están cargando.';
            return;
        }
        if (!mapa.hasLayer(grupo)) mapa.addLayer(grupo);
        mapa.fitBounds(limites, { padding: [30, 30], maxZoom: 19 });
        mostrarEstadoProyectos();
    }

    function mostrarEstadoProyectos() {
        estadoParcelasProyecto.textContent = proyectos.map(proyecto => proyecto.error ??
            (proyecto.cargado ? proyecto.nombre + ' · ' + proyecto.cantidad + ' zonas cargadas.' :
                'Cargando zonas de ' + proyecto.nombre + '…')).join(' ');
    }

    function registrarErrorProyecto(proyecto, error) {
        proyecto.error = 'No se pudieron cargar las zonas de ' + proyecto.nombre + ' (' + proyecto.archivo + '). ' + error.message;
    }

    async function cargarZonasProyecto(proyecto) {
        const { archivo, grupo, cantidad } = proyecto;
        try {
            const respuesta = await fetch(archivo);
            if (!respuesta.ok) throw new Error('HTTP ' + respuesta.status);
            const datos = await respuesta.json();
            if (datos?.type !== 'FeatureCollection' || datos.features?.length !== cantidad) {
                throw new Error('Se esperaba una colección con ' + cantidad + ' cuadrículas.');
            }
            return prepararParcelas(datos, archivo, grupo, proyecto);
        } catch (error) {
            registrarErrorProyecto(proyecto, error);
            mostrarEstadoProyectos();
        }
    }

    function incorporarZonasProyecto(proyecto, registros) {
        if (!registros) return;
        const { grupo, cantidad, id, nombre } = proyecto;
        try {
            const claves = registros.map(({ feature }) => referencia(feature.properties?.id ?? feature.id));
            if (claves.some(clave => !clave) || new Set(claves).size !== cantidad ||
                registros.some(({ feature }) => !feature.properties?.nombre_zona) ||
                entidades.some(({ feature }) => claves.includes(referencia(feature.properties?.id ?? feature.id)))) {
                throw new Error('Hay cuadrículas sin nombre o con identificadores ausentes o repetidos.');
            }
            const nombreCapa = 'Zonas de estudio ' + nombre + ' (' + cantidad + ')';
            incorporarGrupo(grupo, registros, id, nombreCapa, nombreCapa, true);
            proyecto.cargado = true;
        } catch (error) {
            registrarErrorProyecto(proyecto, error);
        }
        mostrarEstadoProyectos();
    }

    function cargarProyecto() {
        if (!cargaProyectos) {
            mostrarEstadoProyectos();
            const descargas = proyectos.map(cargarZonasProyecto);
            cargaProyectos = (async () => {
                for (const [indice, proyecto] of proyectos.entries()) {
                    incorporarZonasProyecto(proyecto, await descargas[indice]);
                }
                const limites = L.latLngBounds([]);
                for (const { grupo, cargado } of proyectos) {
                    if (cargado && mapa.hasLayer(grupo)) limites.extend(grupo.getBounds());
                }
                if (limites.isValid() && !seleccionada) {
                    mapa.fitBounds(limites, { padding: [30, 30], maxZoom: 19 });
                }
            })();
        }
        return cargaProyectos;
    }

    for (const proyecto of proyectos) {
        const boton = elemento('verZonas-' + proyecto.id);
        boton.textContent = 'Ver zonas de estudio ' + proyecto.nombre;
        boton.addEventListener('click', () => verZonasProyecto(proyecto));
    }

    async function importarArchivo(archivo) {
        if (archivo.size > 5 * 1024 * 1024) throw new Error('El archivo supera el límite local de 5 MB.');
        const datos = JSON.parse((await archivo.text()).replace(/^\uFEFF/, ''));
        const grupo = L.featureGroup();
        const registros = prepararParcelas(datos, archivo.name, grupo);
        const id = String(siguienteFuente++);
        const nombreCapa = 'GeoJSON local ' + id;
        return incorporarGrupo(grupo, registros, id, nombreCapa, nombreCapa + ' · ' + archivo.name).getBounds();
    }

    archivos.addEventListener('change', async () => {
        const seleccion = Array.from(archivos.files);
        if (!seleccion.length) return;
        archivos.disabled = true;
        const mensajes = [];
        const limites = L.latLngBounds([]);
        for (const archivo of seleccion) {
            try {
                limites.extend(await importarArchivo(archivo));
                mensajes.push(archivo.name + ' cargado.');
            } catch (error) {
                mensajes.push(archivo.name + ': ' + error.message);
            }
        }
        archivos.value = '';
        archivos.disabled = false;
        estadoParcelas.textContent = mensajes.join(' ');
        if (limites.isValid()) mapa.fitBounds(limites, { padding: [30, 30], maxZoom: 19 });
    });

    function limpiarAnalisis() {
        tablaTerritorial.replaceChildren();
        estadoTerritorial.textContent = '';
    }

    fuenteTerritorial.addEventListener('change', () => {
        const registros = fuentes.get(fuenteTerritorial.value) || [];
        const claves = new Set();
        for (const { feature } of registros) {
            Object.entries(feature.properties ?? {}).forEach(([clave, valor]) => {
                if (valorCategoria(valor)) claves.add(clave);
            });
        }
        categoria.replaceChildren(...Array.from(claves).sort().map(clave => new Option(clave, clave)));
        limpiarAnalisis();
        if (registros.length && !claves.size) estadoTerritorial.textContent = 'Este archivo no contiene atributos de categoría.';
    });

    categoria.addEventListener('change', limpiarAnalisis);
    elemento('analisisTerritorialGIS').addEventListener('submit', evento => {
        evento.preventDefault();
        const registros = fuentes.get(fuenteTerritorial.value) || [];
        limpiarAnalisis();
        const resultados = new Map();
        let excluidas = 0;
        for (const { feature, area } of registros) {
            const valor = feature.properties?.[categoria.value];
            if (!valorCategoria(valor)) {
                excluidas++;
                continue;
            }
            const clave = textoAtributo(valor);
            const resultado = resultados.get(clave) ?? { area: 0, cantidad: 0 };
            resultado.area += area;
            resultado.cantidad++;
            resultados.set(clave, resultado);
        }
        for (const [clave, { area, cantidad }] of [...resultados].sort((a, b) => b[1].area - a[1].area)) {
            tablaTerritorial.append(filaTabla([clave, cantidad, formatearNumeroGIS(area)]));
        }
        estadoTerritorial.textContent = resultados.size ?
            resultados.size + ' categorías. Entidades sin categoría excluidas: ' + excluidas + '.' :
            'No hay categorías en la selección.';
    });

    elemento('exportarGeoJsonGIS').addEventListener('click', () => {
        const features = exportarMediciones();
        if (!features.length) {
            estadoExportacion.textContent = 'Finaliza al menos un dibujo o medición.';
            return;
        }
        descargar('mediciones-gis.geojson', 'application/geo+json',
            JSON.stringify({ type: 'FeatureCollection', features }, null, 2));
        estadoExportacion.textContent = 'GeoJSON preparado en WGS84.';
    });

    elemento('exportarCsvGIS').addEventListener('click', () => {
        const registros = [
            ...entidades.map(({ feature, nombre, area, perimetro }) => ({
                feature, nombre, propiedades: { ...feature.properties, area_calculada_m2: area, perimetro_calculado_m: perimetro }
            })),
            ...exportarMediciones().map(feature => ({ feature, nombre: feature.properties.nombre, propiedades: feature.properties }))
        ];
        if (!registros.length) {
            estadoExportacion.textContent = 'Carga una zona o un polígono o finaliza una medición antes de exportar.';
            return;
        }
        const filas = [['Entidad', 'Geometría', 'Parte', 'Anillo', 'Vértice', 'Longitud', 'Latitud', 'CRS', 'Atributos JSON']];
        for (const { feature, nombre, propiedades } of registros) {
            anillosExportables(feature.geometry).forEach((poligono, parte) => {
                poligono.forEach((anillo, indice) => {
                    anillo.forEach(([lon, lat], vertice) => filas.push([
                        nombre, feature.geometry.type, parte + 1, indice + 1, vertice + 1, lon, lat,
                        'EPSG:4326', JSON.stringify(propiedades)
                    ]));
                });
            });
        }
        descargar('coordenadas-gis.csv', 'text/csv;charset=utf-8', '\uFEFF' + serializarCsv(filas));
        estadoExportacion.textContent = 'CSV preparado con coordenadas y atributos.';
    });

    function prepararImpresion() {
        const ficha = elemento('datosImpresionGIS');
        const entidad = seleccionada;
        ficha.textContent = entidad ? entidad.nombre + ' · Área aproximada: ' +
            formatearNumeroGIS(entidad.area) + ' m² · Perímetro aproximado: ' +
            formatearNumeroGIS(entidad.perimetro) + ' m' : 'Mapa de GeoParcelas Estudios';
        elemento('leyendaImpresionGIS').replaceChildren(
            ...Array.from(elemento('contenidoLeyendaGIS').childNodes, nodo => nodo.cloneNode(true))
        );
    }
    window.addEventListener('beforeprint', prepararImpresion);
    elemento('imprimirMapaGIS').addEventListener('click', () => {
        prepararImpresion();
        window.print();
    });

    return {
        cargarProyecto, deseleccionarEntidad, tieneSeleccion: () => Boolean(seleccionada),
        gruposProyecto: proyectos.map(({ grupo }) => grupo),
        async encuadrarZona(nombre) {
            await cargarProyecto();
            const entidad = entidades.find(entidad => entidad.proyecto &&
                (entidad.nombre === nombre || entidad.nombre.startsWith(nombre + ' (')));
            if (!entidad) return;
            mostrarEntidad(entidad, false);
            const camino = entidad.capa.getElement();
            camino?.classList.add('mfe-zona-encuadrada');
            setTimeout(() => camino?.classList.remove('mfe-zona-encuadrada'), 1200);
        }
    };
}
