const zonas = [
    { id: 'ciperez', nombre: 'Cipérez (Salamanca)' },
    { id: 'urraca-miguel', nombre: 'Urraca-Miguel (Ávila)' },
    { id: 'jarilla', nombre: 'Jarilla (Cáceres)' }
];
const familias = [
    { id: 'pendiente', nombre: 'Pendiente', nota: 'Códigos originales. Unidad y umbrales de pendiente sin documentar.' },
    { id: 'orientacion', nombre: 'Orientacion', grupo: 'Orientación',
        nota: 'Códigos originales. Equivalencia direccional sin documentar.' }
];
const opacidadInicial = 0.72;

async function descargar(url) {
    const respuesta = await fetch(url);
    if (respuesta.status === 404) throw new Error('El archivo no está incluido en esta instalación.');
    if (!respuesta.ok) throw new Error('HTTP ' + respuesta.status);
    return respuesta;
}

function cargarImagen(url) {
    const imagen = new Image();
    imagen.decoding = 'async';
    imagen.src = url;
    return imagen.decode().then(() => imagen);
}

export function valorCeldaTerreno(metadatos, datos, este, norte) {
    const [x, dx, , y, , dy] = metadatos.transformacion;
    const columna = Math.floor((este - x) / dx);
    const fila = Math.floor((norte - y) / dy);
    if (columna < 0 || columna >= metadatos.ancho || fila < 0 || fila >= metadatos.alto) return undefined;
    return datos[fila * metadatos.ancho + columna];
}

function crearLeyendaTerreno(capa) {
    const seccion = document.createElement('details');
    const nombre = document.createElement('summary');
    nombre.textContent = capa.nombre;
    const descripcion = document.createElement('small');
    descripcion.className = 'nota-raster-gis';
    descripcion.textContent = capa.nota;
    const clases = document.createElement('ul');
    clases.className = 'clases-raster-gis';
    for (const { codigo, color } of capa.metadatos.clases) {
        const entrada = document.createElement('li');
        const muestra = document.createElement('span');
        muestra.className = 'muestra-mfe';
        muestra.style.backgroundColor = color;
        muestra.setAttribute('aria-hidden', 'true');
        entrada.append(muestra, 'Código ' + codigo);
        clases.append(entrada);
    }
    seccion.append(nombre, descripcion, clases);
    return seccion;
}

export function iniciarTerreno({
    mapa, registrarCapaTematica, prepararConsulta, limpiarAvisoConsulta, abrirFichaRaster, cerrarFichaRaster
}) {
    const pane = mapa.createPane('mapaRasterTerreno');
    pane.style.zIndex = '350';
    const leyenda = document.getElementById('contenidoLeyendaGIS');
    const capas = [];
    let orden = 0;
    let seleccionada;
    let consultaSolicitada;

    function mostrarCelda(capa, punto, valor) {
        seleccionada = capa;
        let lectura = valor;
        if (valor === undefined) lectura = 'Fuera de la extensión original';
        else if (valor === capa.metadatos.noData) lectura = 'NoData (' + valor + ')';
        abrirFichaRaster({ nombre: capa.nombre, zona: capa.zona, nota: capa.nota, lectura }, punto);
    }

    function deseleccionar() {
        const habiaConsulta = Boolean(seleccionada || consultaSolicitada);
        seleccionada = undefined;
        consultaSolicitada = undefined;
        if (habiaConsulta) cerrarFichaRaster();
        return habiaConsulta;
    }

    function consultar(punto, dirigida = false) {
        const solicitada = consultaSolicitada;
        if (dirigida !== Boolean(solicitada) || typeof proj4 !== 'function') return false;
        const visibles = solicitada ? [solicitada] : capas.filter(capa =>
            capa.imagen && capa.opacidad > 0 && mapa.hasLayer(capa.grupo) && capa.imagen.getBounds().contains(punto)
        ).sort((a, b) => b.orden - a.orden);
        if (!visibles.length) return false;

        const [este, norte] = proj4('EPSG:4326', 'EPSG:25830', [punto.lng, punto.lat]);
        for (const capa of visibles) {
            const valor = valorCeldaTerreno(capa.metadatos, capa.datos, este, norte);
            if (solicitada || (valor !== undefined && valor !== capa.metadatos.noData)) {
                consultaSolicitada = undefined;
                mostrarCelda(capa, punto, valor);
                return true;
            }
        }
        return false;
    }

    async function cargar(capa) {
        capa.estado.textContent = 'Cargando ráster…';
        try {
            const base = './datos/raster-web/' + capa.id;
            const metadatos = await (await descargar(new URL(base + '.json', import.meta.url))).json();
            const [valores, imagen] = await Promise.all([
                descargar(new URL(base + '.bin', import.meta.url)).then(respuesta => respuesta.arrayBuffer()),
                cargarImagen(new URL(base + '.png', import.meta.url))
            ]);
            if (metadatos.crsOrigen !== 'EPSG:25830' || metadatos.crsWeb !== 'EPSG:3857' ||
                valores.byteLength !== metadatos.ancho * metadatos.alto) {
                throw new Error('Los derivados de visualización y consulta no coinciden.');
            }
            capa.metadatos = metadatos;
            capa.datos = new Uint8Array(valores);
            capa.imagen = L.imageOverlay(imagen, metadatos.limitesWeb, {
                pane: 'mapaRasterTerreno', opacity: capa.opacidad, zIndex: capa.orden,
                interactive: false, alt: capa.nombre, className: 'imagen-raster-gis'
            }).addTo(capa.grupo);
            capa.leyenda = crearLeyendaTerreno(capa);
            capa.leyenda.hidden = !mapa.hasLayer(capa.grupo);
            leyenda.append(capa.leyenda);
            capa.botonConsulta.disabled = typeof proj4 !== 'function';
            capa.estado.textContent = '';
        } catch (error) {
            capa.carga = undefined;
            capa.estado.textContent = 'No se pudo cargar el ráster. ' + error.message;
        }
    }

    for (const familia of familias) {
        for (const zona of zonas) {
            const capa = {
                id: familia.id + '-' + zona.id, nombre: familia.nombre + '_' + zona.nombre,
                zona: zona.nombre, nota: familia.nota, grupo: L.layerGroup(),
                opacidad: opacidadInicial, orden: 0
            };
            capas.push(capa);
            const ajustes = document.createElement('div');
            ajustes.className = 'ajustes-raster-gis';
            const etiqueta = document.createElement('label');
            const opacidad = document.createElement('input');
            opacidad.type = 'range';
            opacidad.min = '0';
            opacidad.max = '100';
            opacidad.value = String(opacidadInicial * 100);
            opacidad.setAttribute('aria-label', 'Opacidad de ' + capa.nombre);
            const porcentaje = document.createElement('output');
            porcentaje.textContent = opacidad.value + ' %';
            opacidad.addEventListener('input', () => {
                capa.opacidad = Number(opacidad.value) / 100;
                porcentaje.textContent = opacidad.value + ' %';
                capa.imagen?.setOpacity(capa.opacidad);
            });
            etiqueta.append('Opacidad', opacidad, porcentaje);

            const frente = document.createElement('button');
            frente.type = 'button';
            frente.textContent = 'Al frente';
            frente.setAttribute('aria-label', 'Traer al frente ' + capa.nombre);
            frente.addEventListener('click', () => {
                capa.orden = ++orden;
                capa.imagen?.setZIndex(capa.orden);
            });
            const botonConsulta = document.createElement('button');
            botonConsulta.type = 'button';
            botonConsulta.textContent = 'Consultar píxel';
            botonConsulta.setAttribute('aria-label', 'Consultar píxel de ' + capa.nombre);
            botonConsulta.disabled = true;
            botonConsulta.addEventListener('click', () => {
                consultaSolicitada = capa;
                prepararConsulta(capa.nombre);
            });
            capa.botonConsulta = botonConsulta;
            ajustes.append(etiqueta, frente, botonConsulta);
            capa.estado = registrarCapaTematica(familia.grupo ?? familia.nombre, capa.nombre, capa.grupo, ajustes);
            capa.grupo.on('add', () => {
                capa.orden = ++orden;
                capa.imagen?.setZIndex(capa.orden);
                if (capa.leyenda) capa.leyenda.hidden = false;
                capa.carga ??= cargar(capa);
            });
            capa.grupo.on('remove', () => {
                if (capa.leyenda) capa.leyenda.hidden = true;
                if (consultaSolicitada === capa) {
                    consultaSolicitada = undefined;
                    limpiarAvisoConsulta();
                }
                if (seleccionada === capa) {
                    seleccionada = undefined;
                    cerrarFichaRaster();
                }
            });
        }
    }

    return { consultar, deseleccionar };
}
