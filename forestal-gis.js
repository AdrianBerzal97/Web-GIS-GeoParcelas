const estilosUso = new Map([
    ['Arbolado', '#166534'],
    ['Arbolado ralo', '#65a30d'],
    ['Arbolado disperso', '#a16207'],
    ['Desarbolado', '#b45309'],
    ['Cultivos', '#eab308'],
    ['Artificial', '#7c3aed'],
    ['Agua', '#0284c7']
]);
const usosForestales = ['Arbolado', 'Arbolado ralo', 'Arbolado disperso', 'Desarbolado'];

export function usoMFE(atributos) {
    const uso = atributos.UsoMFE ?? atributos.descr_clamfe;
    return uso === 'Agrícola/cultivos' ? 'Cultivos' : uso || 'Sin dato';
}

export const coberturaCopasMFE = atributos => atributos.FCCARB ?? atributos.nm_fccarb;
const colorUso = nombre => estilosUso.get(nombre) ?? '#64748b';

async function leerArchivo(ruta) {
    const respuesta = await fetch(ruta);
    if (respuesta.status === 404) throw new Error('El archivo no está incluido en esta instalación.');
    if (!respuesta.ok) throw new Error(ruta + ' (HTTP ' + respuesta.status + ')');
    return respuesta.arrayBuffer();
}

async function coincideHuella(contenido, esperada) {
    const hash = await crypto.subtle.digest('SHA-256', contenido);
    return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('') === esperada;
}

function resumirSuperficiesMFE(features, zonasAuditadas) {
    const zonas = new Map(Object.entries(zonasAuditadas).map(([nombre, areaTotal]) => [nombre, {
        areaTotal, usos: new Map(), fcc: new Map(), fragmentos: 0
    }]));
    for (const { properties: atributos } of features) {
        const zona = zonas.get(atributos.zona_estudio);
        const area = atributos.area_interseccion_m2;
        if (!zona || !Number.isFinite(area) || area <= 0) {
            throw new Error('Hay fragmentos sin zona de estudio o sin superficie recortada válida.');
        }
        const categoria = usoMFE(atributos);
        zona.usos.set(categoria, (zona.usos.get(categoria) ?? 0) + area);
        const valor = coberturaCopasMFE(atributos);
        const clave = Number.isFinite(valor) && valor >= 0 && valor <= 100 ? valor : null;
        const clase = zona.fcc.get(clave) ?? { fragmentos: 0, area: 0 };
        clase.fragmentos++;
        clase.area += area;
        zona.fcc.set(clave, clase);
        zona.fragmentos++;
    }
    for (const zona of zonas.values()) {
        const suma = [...zona.usos.values()].reduce((total, area) => total + area, 0);
        if (suma > zona.areaTotal + zona.fragmentos * 0.005 + 0.01) {
            throw new Error('La suma de áreas supera la superficie de una cuadrícula.');
        }
    }
    return zonas;
}

function mostrarAnalisis(zonas, formatear) {
    function fila(etiqueta, valores, cabecera = false) {
        const tr = document.createElement('tr');
        for (const [indice, texto] of [etiqueta, ...valores].entries()) {
            const celda = document.createElement(cabecera || indice === 0 ? 'th' : 'td');
            if (cabecera || indice === 0) celda.scope = cabecera ? 'col' : 'row';
            celda.textContent = texto;
            tr.append(celda);
        }
        return tr;
    }

    const datos = [...zonas.values()];
    const superficie = area => formatear(area / 10000, 2) + ' ha';
    const cuota = (area, zona) => superficie(area) + ' · ' +
        formatear(area / zona.areaTotal * 100, 2) + ' %';
    const categorias = new Set([...estilosUso.keys(), ...datos.flatMap(zona => [...zona.usos.keys()])]);
    document.getElementById('cabeceraUsosMFE').replaceChildren(fila('UsoMFE', [...zonas.keys()], true));
    document.getElementById('tablaUsosMFE').replaceChildren(
        fila('Fragmentos MFE', datos.map(zona => String(zona.fragmentos))),
        fila('Cuadrícula completa', datos.map(zona => formatear(zona.areaTotal / 10000, 2) + ' ha')),
        fila('Total de uso forestal', datos.map(zona =>
            cuota(usosForestales.reduce((suma, nombre) => suma + (zona.usos.get(nombre) ?? 0), 0), zona))),
        ...Array.from(categorias, nombre => fila(nombre, datos.map(zona =>
            cuota(zona.usos.get(nombre) ?? 0, zona))))
    );
    const valoresFCC = [...new Set(datos.flatMap(zona => [...zona.fcc.keys()]))];
    valoresFCC.sort((a, b) => (a ?? Infinity) - (b ?? Infinity));
    document.getElementById('cabeceraFccMFE').replaceChildren(fila('FCCARB', [...zonas.keys()], true));
    document.getElementById('tablaFccMFE').replaceChildren(...valoresFCC.map(valor =>
        fila(valor == null ? 'Sin dato' : formatear(valor, 0) + ' %', datos.map(zona => {
            const clase = zona.fcc.get(valor);
            return clase ? clase.fragmentos + ' · ' + superficie(clase.area) : '0 · 0 ha';
        }))));
    document.getElementById('resultadosAnalisisMFE').hidden = false;
}

function crearLeyenda(usos, { nombre, nota }) {
    const leyenda = document.createElement('details');
    leyenda.className = 'leyenda-mfe';
    const titulo = document.createElement('summary');
    titulo.textContent = nombre + ' · UsoMFE';
    const lista = document.createElement('ul');
    for (const nombre of usos) {
        const fila = document.createElement('li');
        const muestra = document.createElement('span');
        muestra.className = 'muestra-mfe';
        muestra.style.backgroundColor = colorUso(nombre);
        muestra.setAttribute('aria-hidden', 'true');
        fila.append(muestra, nombre);
        lista.append(fila);
    }
    const credito = document.createElement('small');
    credito.textContent = 'Fuente: © Ministerio para la Transición Ecológica y el Reto Demográfico. ' + nota;
    leyenda.append(titulo, lista, credito);
    return leyenda;
}

export function iniciarCapaForestal({
    mapa, renderer, retirarRendererVacio, abrirFichaForestal, cerrarFichaForestal,
    procesarHerramientaMapa, formatearNumeroGIS, registrarCapaTematica, fuentes
}) {
    const estadoAnalisis = document.getElementById('estadoAnalisisMFE');
    document.getElementById('estadoMFE').textContent = 'Activa una capa MFE en Capas temáticas para cargar sus datos.';
    const resumenes = new Map();
    const errores = new Map();
    const huellasCuadriculas = new Map();
    let seleccionada;

    function deseleccionar() {
        if (!seleccionada) return false;
        seleccionada.capa.resetStyle(seleccionada.poligono);
        seleccionada = undefined;
        cerrarFichaForestal();
        return true;
    }

    function actualizarAnalisis() {
        const zonas = new Map(fuentes.flatMap(fuente => [...(resumenes.get(fuente) ?? [])]));
        if (zonas.size) mostrarAnalisis(zonas, formatearNumeroGIS);
        const fragmentos = [...zonas.values()].reduce((total, zona) => total + zona.fragmentos, 0);
        estadoAnalisis.textContent = [
            fragmentos ? fragmentos + ' fragmentos validados sin solapamientos de superficie.' : '',
            ...errores.values()
        ].filter(Boolean).join(' ');
    }

    for (const fuente of fuentes) {
        const { nombre, archivo, archivoCuadriculas, claseMapa, auditoria } = fuente;
        const grupo = L.featureGroup();
        const estado = registrarCapaTematica('Mapa forestal', '🌲 ' + nombre, grupo);
        let carga;
        let leyenda;
        function actualizarVisibilidad() {
            const visible = Boolean(leyenda && mapa.hasLayer(grupo));
            mapa.getContainer().classList.toggle(claseMapa, visible);
            if (leyenda) leyenda.hidden = !visible;
            if (!visible) {
                if (seleccionada?.grupo === grupo) deseleccionar();
                retirarRendererVacio();
            }
        }

        async function cargar() {
            estado.textContent = 'Cargando ' + nombre + '…';
            let contenido;
            let datos;
            try {
                contenido = await leerArchivo(archivo);
                datos = JSON.parse(new TextDecoder().decode(contenido));
                const crs = datos?.crs?.properties?.name;
                if (datos?.type !== 'FeatureCollection' || !Array.isArray(datos.features) ||
                    !datos.features.length || (datos.crs && crs !== 'urn:ogc:def:crs:OGC:1.3:CRS84') ||
                    datos.features.some(feature => feature?.type !== 'Feature' || !feature.properties ||
                        !['Polygon', 'MultiPolygon'].includes(feature.geometry?.type))) {
                    throw new Error('Se esperaba una colección GeoJSON CRS84 de fragmentos poligonales.');
                }

                const capa = L.geoJSON(datos, {
                    renderer,
                    bubblingMouseEvents: false,
                    style: ({ properties }) => ({
                        color: colorUso(usoMFE(properties)), weight: 1, opacity: 0.9, fillOpacity: 0.55
                    }),
                    onEachFeature: (feature, poligono) => poligono.on('click', evento => {
                        if (!mapa.hasLayer(grupo)) return;
                        L.DomEvent.stopPropagation(evento.originalEvent);
                        if (procesarHerramientaMapa(evento.latlng)) return;
                        if (seleccionada && seleccionada.poligono !== poligono) deseleccionar();
                        seleccionada = { capa, poligono, grupo };
                        poligono.setStyle({ color: '#0f172a', weight: 2, fillColor: colorUso(usoMFE(feature.properties)) });
                        poligono.bringToFront();
                        abrirFichaForestal(feature, nombre, evento.latlng);
                    })
                });
                leyenda = crearLeyenda([...new Set(datos.features.map(f => usoMFE(f.properties)))].sort(
                    (a, b) => a.localeCompare(b, 'es')
                ), fuente);
                document.getElementById('contenidoLeyendaGIS').append(leyenda);
                grupo.addLayer(capa);
                actualizarVisibilidad();
                estado.textContent = datos.features.length + ' fragmentos cargados.';
            } catch (error) {
                estado.textContent = 'No se pudo cargar ' + nombre + '. ' + error.message +
                    ' Desactiva y vuelve a activar la capa para reintentar.';
                carga = undefined;
                return;
            }

            try {
                if (!auditoria?.zonas || !auditoria.shaForestal || !auditoria.shaCuadriculas ||
                    !Object.values(auditoria.zonas).every(area => Number.isFinite(area) && area > 0)) {
                    throw new Error('Falta la auditoría de las capas en la configuración.');
                }
                if (!huellasCuadriculas.has(archivoCuadriculas)) {
                    huellasCuadriculas.set(archivoCuadriculas, leerArchivo(archivoCuadriculas).catch(error => {
                        huellasCuadriculas.delete(archivoCuadriculas);
                        throw error;
                    }));
                }
                const [mfeAuditado, cuadriculasAuditadas] = await Promise.all([
                    coincideHuella(contenido, auditoria.shaForestal),
                    huellasCuadriculas.get(archivoCuadriculas).then(archivo => coincideHuella(archivo, auditoria.shaCuadriculas))
                ]);
                if (!mfeAuditado || !cuadriculasAuditadas) {
                    throw new Error('Los archivos han cambiado desde la comprobación de geometrías y solapamientos.');
                }
                resumenes.set(fuente, resumirSuperficiesMFE(datos.features, auditoria.zonas));
                errores.delete(fuente);
            } catch (error) {
                errores.set(fuente, nombre + ': análisis de superficies no disponible. ' + error.message);
            }
            actualizarAnalisis();
        }

        grupo.on('add', () => {
            carga ??= cargar();
            actualizarVisibilidad();
        });
        grupo.on('remove', actualizarVisibilidad);
    }
    return { seleccion: { deseleccionar, tieneSeleccion: () => Boolean(seleccionada) } };
}
