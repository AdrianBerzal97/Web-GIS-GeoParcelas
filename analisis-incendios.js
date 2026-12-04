import { serializarCsv } from './geometria-gis.js';
import { avisoDatumIncendios, creditoIncendios } from './incendios-gis.js';
import { usosForestales } from './forestal-gis.js';

const ruta = new URL('./datos/analisis-incendios/', import.meta.url);
const estilos = {
    perimetro: { nombre: 'EFFIS × cuadrícula', color: '#b54816', fillOpacity: 0.19, weight: 3 },
    mfe: { nombre: 'Teselas MFE dentro del perímetro', color: '#25714c', fillOpacity: 0.28, weight: 1.5 },
    sigpac: { nombre: 'Recintos SIGPAC dentro del perímetro', color: '#156482', fillOpacity: 0.25, weight: 1.5 }
};

function elemento(tag, texto, clase) {
    const nodo = document.createElement(tag);
    if (texto != null) nodo.textContent = texto;
    if (clase) nodo.className = clase;
    return nodo;
}

async function cargarBytes(archivo, sha) {
    const respuesta = await fetch(new URL(archivo, ruta));
    if (!respuesta.ok) throw new Error('HTTP ' + respuesta.status + ' al abrir ' + archivo);
    const bytes = await respuesta.arrayBuffer();
    if (sha) {
        const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
        const huella = Array.from(digest, b => b.toString(16).padStart(2, '0')).join('');
        if (huella !== sha) throw new Error('La geometría publicada no coincide con el resumen auditado.');
    }
    return bytes;
}

function abrirMapaComprimido(bytes) {
    const flujo = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Response(flujo).json();
}

function exportarCsv(filas, nombre) {
    const blob = new Blob(['\uFEFF', serializarCsv(filas)], { type: 'text/csv;charset=utf-8' });
    const enlace = elemento('a');
    enlace.href = URL.createObjectURL(blob);
    enlace.download = 'analisis-incendios-' + nombre + '.csv';
    enlace.click();
    setTimeout(() => URL.revokeObjectURL(enlace.href), 30000);
}

export function iniciarAnalisisIncendios({ mapa, formatear, procesarHerramientaMapa }) {
    const panel = document.getElementById('panelAnalisisIncendiosGIS');
    const vista = id => document.getElementById(id);
    const selector = vista('zonaAnalisisIncendios');
    const controlMapa = vista('mostrarResultadosIncendios');
    const tipoMapa = vista('tipoResultadosIncendios');
    const estado = vista('estadoAnalisisIncendios');
    const estadoMapa = vista('estadoMapaIncendios');
    const reintentar = vista('reintentarAnalisisIncendios');
    const exportar = vista('exportarAnalisisIncendios');
    const salida = vista('resultadosAnalisisIncendios');
    const capaResultado = L.featureGroup();
    const pane = mapa.createPane('resultadosAnalisisIncendios');
    pane.style.zIndex = '405';
    const renderer = L.canvas({ pane: 'resultadosAnalisisIncendios' });
    const leyenda = elemento('div');
    leyenda.hidden = true;
    document.getElementById('contenidoLeyendaGIS').append(leyenda);
    const cacheMapas = new Map();
    let geometriaActiva;
    let informe;
    let cargando;
    let serieMapa = 0;

    const aproximar = valor => valor > 0 && valor < 0.05 ? '< ' + formatear(0.1, 1) : formatear(valor, 1);
    const area = valor => aproximar(valor / 10000);
    const proporcion = (a, b) => b > 0 ? aproximar(a / b * 100) : 'Dato no disponible';
    const cantidad = valor => valor == null ? 'No aplicable' : formatear(valor, 0);
    const activa = () => informe?.zonas.find(zona => zona.clave === selector.value);

    function tabla(cabeceras, filas) {
        const contenedor = elemento('div', null, 'contenedor-tabla');
        contenedor.tabIndex = 0;
        contenedor.setAttribute('role', 'region');
        contenedor.setAttribute('aria-label', cabeceras.join(', '));
        const table = elemento('table');
        const head = table.createTHead().insertRow();
        for (const texto of cabeceras) {
            const th = elemento('th', texto);
            th.scope = 'col';
            head.append(th);
        }
        const body = table.createTBody();
        for (const [titulo, valores, accion] of filas) {
            const tr = body.insertRow();
            const th = elemento('th');
            th.scope = 'row';
            if (accion) {
                const boton = elemento('button', titulo, 'boton-secundario');
                boton.type = 'button';
                boton.addEventListener('click', accion);
                th.append(boton);
            } else {
                th.textContent = titulo;
            }
            tr.append(th);
            for (const valor of valores) tr.append(elemento('td', valor));
        }
        contenedor.append(table);
        return contenedor;
    }

    function grafico(titulo, barras, maximo, unidad, format, color) {
        const section = elemento('section', null, 'mfe-grafico');
        section.append(elemento('h4', titulo + ' · PROVISIONAL (' + unidad + ')'));
        if (!barras.length) section.append(elemento('p', 'Dato no disponible'));
        const lista = elemento('ul');
        for (const [etiqueta, valor] of barras) {
            const li = elemento('li');
            const fila = elemento('div', null, 'mfe-barra');
            fila.append(elemento('span', etiqueta), elemento('strong', format(valor) + ' ' + unidad));
            const pista = elemento('span', null, 'mfe-pista');
            pista.setAttribute('aria-hidden', 'true');
            const barra = elemento('span');
            barra.style.width = (maximo ? Math.min(100, valor / maximo * 100) : 0) + '%';
            barra.style.backgroundColor = color;
            pista.append(barra);
            fila.append(pista);
            li.append(fila);
            lista.append(li);
        }
        section.append(lista);
        return section;
    }

    function datosGenerales(zona) {
        const forestal = clave => zona.mfe.filas.filter(fila => clave.includes(fila.categoria))
            .reduce((suma, fila) => suma + fila.superficie, 0);
        return [
            ['Municipio registrado por EFFIS', zona.municipio, ''],
            ['Provincia', zona.provincia, ''],
            ['Identificador EFFIS', zona.idEffis, ''],
            ['Fecha inicial registrada', zona.inicio, ''],
            ['Superficie declarada por EFFIS', cantidad(zona.areaDeclaradaHa), 'ha'],
            ['Superficie geométrica del perímetro', area(zona.perimetro), 'ha'],
            ['Superficie de la cuadrícula', area(zona.cuadricula), 'ha'],
            ['Perímetro dentro de la cuadrícula', area(zona.dentro), 'ha'],
            ['Cuadrícula comprendida en el perímetro', proporcion(zona.dentro, zona.cuadricula), '%'],
            ['Área de uso forestal dentro del perímetro', area(forestal(usosForestales)), 'ha'],
            ['Área clasificada como arbolada', area(forestal(['Arbolado'])), 'ha'],
            ['Área clasificada como arbolado ralo', area(forestal(['Arbolado ralo'])), 'ha'],
            ['Área clasificada como arbolado disperso', area(forestal(['Arbolado disperso'])), 'ha'],
            ['Superficie SIGPAC única en la máscara', area(zona.sigpac.superficie), 'ha'],
            ['Superficie de la máscara sin recinto SIGPAC', area(Math.max(0, zona.dentro - zona.sigpac.superficie)), 'ha'],
            ['Recintos SIGPAC con área', cantidad(zona.sigpac.positivos), 'recintos'],
            ['Recintos SIGPAC de solo contacto', cantidad(zona.sigpac.contactos), 'recintos']
        ];
    }

    function mostrarVector(zona, clave) {
        const bloque = zona[clave];
        const esMfe = clave === 'mfe';
        const contenedor = elemento('section');
        contenedor.append(elemento('h3', esMfe ? 'MFE dentro de la máscara · PROVISIONAL' : 'SIGPAC dentro de la máscara · PROVISIONAL'));
        contenedor.append(elemento('p', esMfe
            ? 'Las clases describen usos cartografiados. FCCARB es un atributo de copas y queda fuera de este cálculo.'
            : 'Los valores de uso son códigos originales. Los recintos SIGPAC identifican unidades de referencia agraria.', 'aviso'));
        contenedor.append(tabla(['Categoría', 'Superficie (ha)', '% de la máscara', 'Con área', 'Solo contacto'],
            bloque.filas.map(fila => [fila.categoria,
                [area(fila.superficie), proporcion(fila.superficie, zona.dentro), cantidad(fila.positivos), cantidad(fila.contactos)],
                fila.positivos ? () => encuadrar(clave, fila.categoria) : null])));
        if (esMfe) {
            contenedor.append(elemento('h4', 'Especie principal registrada en teselas forestales'));
            contenedor.append(tabla(['Especie', 'Superficie de teselas (ha)'],
                Object.entries(bloque.especies).map(([nombre, valor]) => [nombre, [area(valor)]])));
        } else {
            contenedor.append(elemento('p', 'La unión elimina doble recuento de superficie. ' +
                'Solapamiento entre usos: ' + area(bloque.solapamientoUsos) + ' ha. ' +
                'Copias geométricas descartadas: ' + cantidad(bloque.duplicados) +
                '. Geometrías SIGPAC reparadas en memoria: ' + cantidad(bloque.reparados) + '.', 'aviso'));
        }
        return contenedor;
    }

    function filasTerreno(terreno) {
        return [...Object.entries(terreno.codigos).map(([codigo, n]) => ['Código ' + codigo, n]),
            ['NoData (' + terreno.noData + ')', terreno.sinDatos]];
    }

    function mostrarTerreno(zona, clave, titulo) {
        const datos = zona[clave];
        const filas = filasTerreno(datos);
        const section = elemento('section');
        section.append(elemento('h3', titulo + ' · PROVISIONAL'));
        section.append(elemento('p', datos.archivoOrigen + ' · ' + datos.resolucion +
            ' m · EPSG:25830. Unidades y equivalencias de clases sin verificar.', 'aviso'));
        section.append(tabla(['Clase original', 'Celdas (centro dentro)', 'Área representada (ha)'],
            filas.map(([codigo, n]) => [codigo, [cantidad(n), area(n * datos.resolucion ** 2)]])));
        section.append(grafico(titulo, filas, Math.max(...filas.map(([, n]) => n)), 'celdas', cantidad, '#77509c'));
        return section;
    }

    function renderizar() {
        const zona = activa();
        if (!zona) return;
        const otras = informe.zonas;
        const graficos = elemento('div', null, 'mfe-graficos');
        graficos.append(
            grafico('Usos MFE en el perímetro', zona.mfe.filas.map(f => [f.categoria, f.superficie]),
                zona.dentro, 'ha', area, estilos.mfe.color),
            grafico('Recintos SIGPAC con área por código', zona.sigpac.filas.filter(f => f.positivos != null)
                .map(f => [f.categoria, f.positivos]), zona.sigpac.positivos, 'recintos', cantidad, estilos.sigpac.color),
            grafico('Perímetro dentro de la cuadrícula', otras.map(z => [z.nombre, z.dentro]),
                Math.max(...otras.map(z => z.dentro)), 'ha', area, estilos.perimetro.color)
        );
        salida.replaceChildren(
            elemento('h3', 'Datos y superficies · PROVISIONAL'),
            tabla(['Indicador', 'Valor', 'Unidad'], datosGenerales(zona).map(([nombre, valor, unidad]) =>
                [nombre, [valor, unidad], nombre === 'Perímetro dentro de la cuadrícula' ? () => encuadrar('perimetro') : null])),
            elemento('h3', 'Comparación de las tres zonas · PROVISIONAL'),
            tabla(['Zona', 'Perímetro total (ha)', 'Dentro de la cuadrícula (ha)', 'Cuadrícula (%)', 'MFE (ha)', 'SIGPAC (ha)'],
                otras.map(z => [z.nombre, [area(z.perimetro), area(z.dentro), proporcion(z.dentro, z.cuadricula),
                    area(z.mfe.superficie), area(z.sigpac.superficie)], () => {
                    selector.value = z.clave;
                    renderizar();
                    encuadrar('perimetro');
                }])),
            graficos, mostrarVector(zona, 'mfe'), mostrarVector(zona, 'sigpac'),
            mostrarTerreno(zona, 'pendiente', 'Pendiente'), mostrarTerreno(zona, 'orientacion', 'Orientación')
        );
    }

    function limpiarMapa() {
        capaResultado.clearLayers();
        capaResultado.removeFrom(mapa);
        mapa.removeLayer(renderer);
        leyenda.hidden = true;
    }

    async function actualizarMapa(categoria, ajustar = false) {
        const peticion = ++serieMapa;
        limpiarMapa();
        estadoMapa.textContent = '';
        const zona = activa();
        if (!panel.open || !controlMapa.checked || !zona) {
            geometriaActiva = undefined;
            return;
        }
        const tipo = tipoMapa.value;
        estadoMapa.textContent = 'Cargando geometrías provisionales…';
        const especificacion = zona.mapas?.[tipo];
        if (!especificacion?.archivo || !especificacion.sha256) {
            estadoMapa.textContent = 'Geometría auditada no disponible para esta selección.';
            controlMapa.checked = false;
            return;
        }
        const { archivo, sha256 } = especificacion;
        if (!cacheMapas.has(archivo)) {
            cacheMapas.set(archivo, cargarBytes(archivo, sha256).catch(error => {
                cacheMapas.delete(archivo);
                throw error;
            }));
        }
        if (geometriaActiva?.archivo !== archivo) {
            const carga = { archivo };
            carga.promesa = cacheMapas.get(archivo).then(abrirMapaComprimido).catch(error => {
                if (geometriaActiva === carga) geometriaActiva = undefined;
                throw error;
            });
            geometriaActiva = carga;
        }
        try {
            const datos = await geometriaActiva.promesa;
            if (peticion !== serieMapa) return;
            const estilo = estilos[tipo];
            const geojson = L.geoJSON(datos, {
                renderer, bubblingMouseEvents: false,
                filter: ({ properties }) => properties.tipo === tipo && (!categoria || properties.categoria === categoria),
                style: () => ({ ...estilo, fillColor: estilo.color }),
                onEachFeature(feature, capa) {
                    capa.on('click', evento => {
                        if (procesarHerramientaMapa(evento.latlng)) return;
                        const p = feature.properties;
                        const ficha = elemento('div');
                        ficha.append(elemento('strong', p.categoria + ' · PROVISIONAL'));
                        if (p.referencia != null) ficha.append(elemento('p', 'Referencia: ' + p.referencia));
                        ficha.append(elemento('p', area(p.m2) + ' ha de intersección'));
                        L.popup().setLatLng(evento.latlng).setContent(ficha).openOn(mapa);
                    });
                }
            });
            if (!geojson.getLayers().length) {
                estadoMapa.textContent = 'Sin geometría de superficie positiva para esta selección.';
                return;
            }
            capaResultado.addLayer(geojson).addTo(mapa);
            leyenda.replaceChildren(elemento('span', '━━ '), estilo.nombre + ' · PROVISIONAL');
            leyenda.firstElementChild.style.color = estilo.color;
            leyenda.hidden = false;
            const numero = geojson.getLayers().length;
            estadoMapa.textContent = numero === 1 ? '1 geometría provisional en el mapa.' :
                cantidad(numero) + ' geometrías provisionales en el mapa.';
            if (ajustar) mapa.fitBounds(geojson.getBounds(), { padding: [30, 30], maxZoom: 18 });
        } catch (error) {
            if (peticion === serieMapa) {
                estadoMapa.textContent = 'No se pudo cargar el resultado. ' + error.message + '. Vuelve a activar la capa para reintentar.';
                controlMapa.checked = false;
            }
        }
    }

    function encuadrar(tipo, categoria) {
        controlMapa.checked = true;
        tipoMapa.value = tipo;
        actualizarMapa(categoria, true);
    }

    function cargar() {
        if (informe || cargando) return;
        estado.textContent = 'Cargando análisis precalculado…';
        reintentar.hidden = true;
        cargando = cargarBytes('resumen.json').then(bytes => JSON.parse(new TextDecoder().decode(bytes))).then(datos => {
            if (datos?.version !== 1 || datos.estado !== 'B · PROVISIONAL' || datos.zonas?.length !== 3) {
                throw new Error('El informe no tiene una versión o referencia espacial admitida.');
            }
            informe = datos;
            selector.replaceChildren(...informe.zonas.map(z => new Option(z.nombre, z.clave)));
            selector.disabled = false;
            controlMapa.disabled = false;
            tipoMapa.disabled = false;
            exportar.disabled = false;
            estado.textContent = 'Tres zonas · ' + informe.estado + ' · Procesamiento: ' + informe.fecha;
            renderizar();
        }).catch(error => {
            estado.textContent = 'No se pudo abrir el análisis. ' + error.message;
            reintentar.hidden = false;
        }).finally(() => { cargando = undefined; });
    }

    panel.addEventListener('toggle', () => {
        if (panel.open) cargar();
        actualizarMapa();
    });
    reintentar.addEventListener('click', cargar);
    selector.addEventListener('change', () => { renderizar(); actualizarMapa(); });
    controlMapa.addEventListener('change', () => actualizarMapa());
    tipoMapa.addEventListener('change', () => actualizarMapa());
    exportar.addEventListener('click', () => {
        const zona = activa();
        const filas = [['Incendio', 'Municipio EFFIS', 'Provincia', 'ID EFFIS', 'Bloque', 'Indicador',
            'Valor', 'Unidad', 'CRS de entrada', 'CRS de cálculo', 'Validación', 'Advertencia', 'Procesamiento', 'Revisión fuentes']];
        const agregar = (bloque, indicador, valor, unidad) => filas.push([
            zona.nombre, zona.municipio, zona.provincia, zona.idEffis, bloque, indicador, valor, unidad,
            informe.crsEntrada, informe.crsCalculo, informe.estado, informe.aviso, informe.fecha, informe.revisionFuentes
        ]);
        for (const [nombre, valor, unidad] of datosGenerales(zona)) agregar('General', nombre, valor, unidad);
        for (const clave of ['mfe', 'sigpac']) {
            const bloque = zona[clave];
            for (const f of bloque.filas) {
                agregar(clave, f.categoria, area(f.superficie), 'ha');
                agregar(clave, f.categoria, proporcion(f.superficie, zona.dentro), '% de la máscara');
                agregar(clave, f.categoria, cantidad(f.positivos), 'con área');
                agregar(clave, f.categoria, cantidad(f.contactos), 'solo contacto');
            }
            for (const [nombre, superficie] of Object.entries(bloque.especies)) agregar('Especie principal MFE', nombre, area(superficie), 'ha');
        }
        for (const clave of ['pendiente', 'orientacion']) {
            for (const [codigo, n] of filasTerreno(zona[clave])) {
                agregar(clave, codigo, cantidad(n), 'celdas');
                agregar(clave, codigo, area(n * zona[clave].resolucion ** 2), 'ha');
            }
            agregar(clave, 'Método', informe.metodoRaster, '');
        }
        agregar('SIGPAC', 'Solapamiento entre usos', area(zona.sigpac.solapamientoUsos), 'ha');
        agregar('SIGPAC', 'Copias geométricas descartadas', cantidad(zona.sigpac.duplicados), 'recintos');
        agregar('SIGPAC', 'Geometrías reparadas en memoria', cantidad(zona.sigpac.reparados), 'recintos');
        agregar('Fuentes', 'EFFIS', creditoIncendios, '');
        agregar('Fuentes', 'Datum', avisoDatumIncendios, '');
        for (const [archivo, sha] of Object.entries(zona.fuentes)) agregar('Fuentes', archivo, sha, 'SHA-256');
        for (const { archivo, sha256 } of Object.values(zona.mapas)) agregar('Fuentes', archivo, sha256, 'SHA-256 del mapa derivado');
        exportarCsv(filas, zona.clave);
    });
}
