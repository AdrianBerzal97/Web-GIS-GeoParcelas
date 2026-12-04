const nombreCapa = 'MFE_Madrid';
const cargasForestales = new WeakMap();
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

const uso = atributos => atributos.UsoMFE || 'Sin dato';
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
        // El campo de origen está redondeado a dos decimales (m²).
        const centesimas = Math.round(area * 100);
        const categoria = uso(atributos);
        zona.usos.set(categoria, (zona.usos.get(categoria) ?? 0) + centesimas);
        const valor = atributos.FCCARB;
        const clave = Number.isFinite(valor) && valor >= 0 && valor <= 100 ? valor : null;
        const clase = zona.fcc.get(clave) ?? { fragmentos: 0, centesimas: 0 };
        clase.fragmentos++;
        clase.centesimas += centesimas;
        zona.fcc.set(clave, clase);
        zona.fragmentos++;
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
    const superficie = centesimas => formatear(centesimas / 1e6, 2) + ' ha';
    const cuota = (centesimas, zona) => superficie(centesimas) + ' · ' +
        formatear(centesimas / zona.areaTotal, 2) + ' %';
    document.getElementById('cabeceraUsosMFE').replaceChildren(fila('UsoMFE', [...zonas.keys()], true));
    document.getElementById('tablaUsosMFE').replaceChildren(
        fila('Fragmentos MFE', datos.map(zona => String(zona.fragmentos))),
        fila('Cuadrícula completa', datos.map(zona => formatear(zona.areaTotal / 10000, 2) + ' ha')),
        fila('Total de uso forestal', datos.map(zona =>
            cuota(usosForestales.reduce((suma, nombre) => suma + (zona.usos.get(nombre) ?? 0), 0), zona))),
        ...Array.from(estilosUso.keys(), nombre => fila(nombre, datos.map(zona =>
            cuota(zona.usos.get(nombre) ?? 0, zona))))
    );
    const valoresFCC = [...new Set(datos.flatMap(zona => [...zona.fcc.keys()]))];
    valoresFCC.sort((a, b) => (a ?? Infinity) - (b ?? Infinity));
    document.getElementById('cabeceraFccMFE').replaceChildren(fila('FCCARB', [...zonas.keys()], true));
    document.getElementById('tablaFccMFE').replaceChildren(...valoresFCC.map(valor =>
        fila(valor == null ? 'Sin dato' : formatear(valor, 0) + ' %', datos.map(zona => {
            const clase = zona.fcc.get(valor);
            return clase ? clase.fragmentos + ' · ' + superficie(clase.centesimas) : '0 · 0 ha';
        }))));
    document.getElementById('resultadosAnalisisMFE').hidden = false;
}

function crearLeyenda(usos) {
    const leyenda = document.createElement('details');
    leyenda.className = 'leyenda-mfe';
    const titulo = document.createElement('summary');
    titulo.textContent = nombreCapa + ' · UsoMFE';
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
    credito.textContent = 'Fuente: © Ministerio para la Transición Ecológica y el Reto Demográfico. Recorte MFE25. Edición del recorte sin confirmar.';
    leyenda.append(titulo, lista, credito);
    return leyenda;
}

export function iniciarCapaForestal(contexto) {
    const { mapa } = contexto;
    if (!cargasForestales.has(mapa)) {
        const seleccion = { deseleccionar: () => false, tieneSeleccion: () => false };
        const grupo = L.featureGroup();
        const estadoControl = contexto.registrarCapaTematica('Mapa forestal', '🌲 ' + nombreCapa, grupo);
        document.getElementById('estadoMFE').textContent = 'Activa MFE_Madrid en Capas temáticas para cargar sus datos.';
        let carga;
        grupo.on('add', () => {
            if (!carga) {
                estadoControl.textContent = 'Cargando MFE_Madrid…';
                carga = cargarCapaForestal(contexto, seleccion, grupo).then(capa => {
                    estadoControl.textContent = capa ? '' :
                        document.getElementById('estadoMFE').textContent + ' Desactiva y vuelve a activar la capa para reintentar.';
                    if (!capa) carga = undefined;
                });
            }
        });
        cargasForestales.set(mapa, { seleccion });
    }
    return cargasForestales.get(mapa);
}

async function cargarCapaForestal({
    mapa, renderer, retirarRendererVacio, abrirFichaForestal, cerrarFichaForestal, procesarHerramientaMapa,
    formatearNumeroGIS, archivoCuadriculas, mfe
}, seleccion, grupo) {
    const estado = document.getElementById('estadoMFE');
    const estadoAnalisis = document.getElementById('estadoAnalisisMFE');
    estado.textContent = 'Cargando MFE_Madrid…';
    let contenido;
    let datos;
    let capa;
    try {
        contenido = await leerArchivo(mfe?.archivo ?? 'datos/MFE_Madrid_zonas_estudio.geojson');
        datos = JSON.parse(new TextDecoder().decode(contenido));
        const crs = datos?.crs?.properties?.name;
        if (datos?.type !== 'FeatureCollection' || !Array.isArray(datos.features) ||
            !datos.features.length || (datos.crs && crs !== 'urn:ogc:def:crs:OGC:1.3:CRS84') ||
            datos.features.some(feature => feature?.type !== 'Feature' || !feature.properties ||
                !['Polygon', 'MultiPolygon'].includes(feature.geometry?.type))) {
            throw new Error('Se esperaba una colección GeoJSON CRS84 de fragmentos poligonales.');
        }

        let seleccionado;
        capa = L.geoJSON(datos, {
            renderer,
            bubblingMouseEvents: false,
            style: ({ properties }) => ({
                color: colorUso(uso(properties)), weight: 1, opacity: 0.9, fillOpacity: 0.55
            }),
            onEachFeature: (feature, poligono) => poligono.on('click', evento => {
                if (!mapa.hasLayer(grupo)) return;
                L.DomEvent.stopPropagation(evento.originalEvent);
                if (procesarHerramientaMapa(evento.latlng)) return;
                if (seleccionado && seleccionado !== poligono) capa.resetStyle(seleccionado);
                seleccionado = poligono;
                poligono.setStyle({ color: '#0f172a', weight: 2, fillColor: colorUso(uso(feature.properties)) });
                poligono.bringToFront();
                abrirFichaForestal(feature, evento.latlng);
            })
        });
        seleccion.tieneSeleccion = () => Boolean(seleccionado);
        seleccion.deseleccionar = () => {
            if (!seleccionado) return false;
            capa.resetStyle(seleccionado);
            seleccionado = undefined;
            cerrarFichaForestal();
            return true;
        };
        const leyenda = crearLeyenda([...new Set(datos.features.map(f => uso(f.properties)))].sort(
            (a, b) => a.localeCompare(b, 'es')
        ));
        document.getElementById('contenidoLeyendaGIS').append(leyenda);
        const actualizarVisibilidad = () => {
            const visible = mapa.hasLayer(grupo);
            mapa.getContainer().classList.toggle('mfe-visible', visible);
            leyenda.hidden = !visible;
            if (!visible) {
                seleccion.deseleccionar();
                retirarRendererVacio();
            }
        };
        grupo.on('add remove', actualizarVisibilidad);
        grupo.addLayer(capa);
        actualizarVisibilidad();
        estado.textContent = capa.getLayers().length + ' fragmentos de MFE_Madrid cargados.';
    } catch (error) {
        estado.textContent = 'No se pudo cargar MFE_Madrid. ' + error.message;
        return;
    }

    try {
        const auditoria = mfe?.auditoria;
        if (!auditoria?.zonas || !auditoria.shaForestal || !auditoria.shaCuadriculas ||
            !Object.values(auditoria.zonas).every(area => Number.isFinite(area) && area > 0)) {
            throw new Error('Falta la auditoría de las capas en la configuración.');
        }
        const [mfeAuditado, cuadriculasAuditadas] = await Promise.all([
            coincideHuella(contenido, auditoria.shaForestal),
            leerArchivo(archivoCuadriculas).then(datos => coincideHuella(datos, auditoria.shaCuadriculas))
        ]);
        if (!mfeAuditado || !cuadriculasAuditadas) {
            throw new Error('Los archivos han cambiado desde la comprobación de geometrías y solapamientos.');
        }
        mostrarAnalisis(resumirSuperficiesMFE(datos.features, auditoria.zonas), formatearNumeroGIS);
        estadoAnalisis.textContent = datos.features.length + ' fragmentos validados sin solapamientos de superficie.';
    } catch (error) {
        estadoAnalisis.textContent = 'Análisis de superficies no disponible. ' + error.message;
    }
    return capa;
}
