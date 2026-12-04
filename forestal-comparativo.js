import { colorUso, usosForestales } from './forestal-gis.js';

const ausente = 'Dato no disponible';

function elemento(tag, texto, clase) {
    const nodo = document.createElement(tag);
    if (texto != null) nodo.textContent = texto;
    if (clase) nodo.className = clase;
    return nodo;
}

function exportarCsv(filas) {
    const texto = filas.map(fila => fila.map(valor =>
        '"' + String(valor ?? ausente).replaceAll('"', '""') + '"').join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\uFEFF', texto], { type: 'text/csv;charset=utf-8' }));
    const enlace = elemento('a');
    enlace.href = url;
    enlace.download = 'analisis-forestal-comparativo.csv';
    enlace.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
}

function indicadores(zona) {
    const porcentaje = area => area / zona.areaTotal * 100;
    const uso = nombre => zona.usos.get(nombre) ?? 0;
    const total = usosForestales.reduce((suma, nombre) => suma + uso(nombre), 0);
    const validos = [...zona.fccArbolado].filter(([valor]) => typeof valor === 'number');
    const areaFcc = validos.reduce((suma, [, area]) => suma + area, 0);
    return {
        superficie: zona.areaTotal / 10000,
        forestal: total / 10000,
        forestalPorcentaje: porcentaje(total),
        arbolado: uso('Arbolado') / 10000,
        arboladoPorcentaje: porcentaje(uso('Arbolado')),
        ralo: uso('Arbolado ralo') / 10000,
        raloPorcentaje: porcentaje(uso('Arbolado ralo')),
        disperso: uso('Arbolado disperso') / 10000,
        dispersoPorcentaje: porcentaje(uso('Arbolado disperso')),
        sinClasificar: zona.areaSinClasificar / 10000,
        fragmentos: zona.fragmentos,
        fragmentosForestales: zona.fragmentosForestales,
        fcc: areaFcc ? validos.reduce((suma, [valor, area]) => suma + valor * area, 0) / areaFcc : null,
        fccValida: areaFcc / 10000
    };
}

const columnas = [
    ['superficie', 'Superficie total', 'ha'], ['forestal', 'Uso forestal', 'ha'],
    ['forestalPorcentaje', 'Uso forestal', '%'], ['arbolado', 'Arbolado', 'ha'],
    ['arboladoPorcentaje', 'Arbolado', '%'], ['ralo', 'Arbolado ralo', 'ha'],
    ['raloPorcentaje', 'Arbolado ralo', '%'], ['disperso', 'Arbolado disperso', 'ha'],
    ['dispersoPorcentaje', 'Arbolado disperso', '%'], ['fragmentos', 'Fragmentos MFE', ''],
    ['fragmentosForestales', 'Fragmentos de uso forestal', ''], ['sinClasificar', 'Sin clasificación MFE', 'ha'],
    ['fcc', 'FCCARB media ponderada', '%'], ['fccValida', 'Superficie con FCCARB válido', 'ha']
];

function detalleZona(zona) {
    const usos = [...zona.usos].filter(([nombre]) => nombre !== 'Sin dato');
    if (zona.areaSinClasificar > 0) usos.push(['Sin clasificación MFE', zona.areaSinClasificar]);
    const fcc = [...zona.fccArbolado].sort(([a], [b]) =>
        (typeof a === 'number' ? a : Infinity) - (typeof b === 'number' ? b : Infinity))
        .map(([clase, area]) => [typeof clase === 'number' ? clase + ' %' : clase, area, '#287098']);
    return [
        ['Usos del suelo', usos.map(([nombre, area]) => [nombre, area, colorUso(nombre)])],
        ['Especies principales en teselas arboladas', [...zona.especies].sort((a, b) => b[1] - a[1])],
        ['Distribución de FCCARB en teselas arboladas', fcc]
    ];
}

export function iniciarComparacionForestal({ fuentes, cargarAnalisis, encuadrarZona, formatear }) {
    const panel = document.getElementById('panelComparacionMFE');
    const selector = panel.querySelector('select');
    const estado = document.getElementById('estadoComparacionMFE');
    const tabla = document.getElementById('tablaComparacionMFE');
    const graficos = document.getElementById('graficosComparacionMFE');
    const resumen = document.getElementById('resumenComparacionMFE');
    const detalle = document.getElementById('detalleComparacionMFE');
    const reintentar = document.getElementById('reintentarComparacionMFE');
    const descargar = document.getElementById('exportarComparacionMFE');
    const zonas = fuentes.flatMap(fuente => Object.keys(fuente.auditoria.zonas).map(clave => ({
        clave, nombre: clave === 'Piñuecar' ? 'Piñuécar' : clave.replace(/ \(.+\)$/, ''),
        proyecto: fuente.proyecto === 'simpast' ? 'SIMPAST' : 'Incendios', fuente
    })));
    selector.append(...zonas.map(zona => new Option(zona.nombre, zona.clave)));
    const datos = new Map();
    const errores = new Map();
    let activa;
    let carga;

    function mostrarActiva() {
        panel.querySelectorAll('[data-zona]').forEach(nodo => {
            if (nodo.dataset.zona === activa) nodo.setAttribute('aria-current', 'true');
            else nodo.removeAttribute('aria-current');
        });
    }

    function sincronizar(nombre) {
        const zona = zonas.find(zona => zona.clave === nombre || zona.nombre === nombre);
        if (!zona || activa === zona.clave) return;
        activa = zona.clave;
        if (!panel.open) return;
        if (selector.value && selector.value !== activa) {
            selector.value = activa;
            renderizar();
        } else {
            renderizarDetalle();
            mostrarActiva();
        }
    }

    function ir(zona) {
        sincronizar(zona.nombre);
        encuadrarZona(zona.nombre);
    }

    function etiquetaValor(valor, unidad = '') {
        return valor == null ? ausente : formatear(valor, unidad ? 2 : 0) + (unidad ? ' ' + unidad : '');
    }

    function grafico(titulo, barras, unidad, maximo) {
        const seccion = elemento('section', null, 'mfe-grafico');
        seccion.append(elemento('h4', titulo + ' (' + unidad + ')'));
        if (!barras.length) seccion.append(elemento('p', ausente));
        const lista = elemento('ul');
        for (const { zona, etiqueta, valor, color } of barras) {
            const item = elemento('li');
            const boton = elemento('button', null, 'mfe-barra');
            boton.type = 'button';
            boton.dataset.zona = zona.clave;
            boton.setAttribute('aria-label', etiqueta + ', ' + etiquetaValor(valor, unidad) + '. Encuadrar ' + zona.nombre);
            boton.addEventListener('click', () => ir(zona));
            boton.append(elemento('span', etiqueta), elemento('strong', etiquetaValor(valor, unidad)));
            const pista = elemento('span', null, 'mfe-pista');
            pista.setAttribute('aria-hidden', 'true');
            const relleno = elemento('span');
            relleno.style.width = (valor == null ? 0 : Math.min(100, valor / maximo * 100)) + '%';
            relleno.style.backgroundColor = color ?? '#236447';
            pista.append(relleno);
            boton.append(pista);
            item.append(boton);
            lista.append(item);
        }
        seccion.append(lista);
        return seccion;
    }

    function renderizar() {
        const visibles = zonas.filter(zona => !selector.value || selector.value === zona.clave);
        const cabecera = elemento('tr');
        for (const titulo of ['Zona', 'Proyecto', ...columnas.map(([, nombre, unidad]) =>
            nombre + (unidad ? ' (' + unidad + ')' : ''))]) {
            const th = elemento('th', titulo); th.scope = 'col'; cabecera.append(th);
        }
        tabla.tHead.replaceChildren(cabecera);
        tabla.tBodies[0].replaceChildren(...visibles.map(zona => {
            const fila = elemento('tr');
            const th = elemento('th');
            th.scope = 'row';
            const boton = elemento('button', zona.nombre, 'boton-secundario');
            boton.type = 'button';
            boton.dataset.zona = zona.clave;
            boton.addEventListener('click', () => ir(zona));
            th.append(boton);
            fila.append(th, elemento('td', zona.proyecto));
            const metricas = datos.has(zona.clave) ? indicadores(datos.get(zona.clave)) : {};
            for (const [clave, , unidad] of columnas) fila.append(elemento('td', etiquetaValor(metricas[clave], unidad)));
            return fila;
        }));
        const graficosResumen = [
            ['Superficie de uso forestal', 'forestalPorcentaje', '#236447'],
            ['Superficie clasificada como arbolada', 'arboladoPorcentaje', colorUso('Arbolado')],
            ['FCCARB media ponderada en teselas arboladas', 'fcc', '#287098']
        ];
        graficos.replaceChildren(...graficosResumen.map(([titulo, clave, color]) => grafico(titulo, visibles.map(zona => ({
            zona, etiqueta: zona.nombre, color,
            valor: datos.has(zona.clave) ? indicadores(datos.get(zona.clave))[clave] : null
        })), '%', 100)));
        renderizarDetalle();
        mostrarActiva();
    }

    function renderizarDetalle() {
        const elegida = zonas.find(zona => zona.clave === (selector.value || activa)) ?? zonas[0];
        const resultado = datos.get(elegida.clave);
        resumen.textContent = resultado ? elegida.nombre + ' · ' +
            etiquetaValor(indicadores(resultado).forestal, 'ha') + ' de uso forestal · ' +
            etiquetaValor(indicadores(resultado).arbolado, 'ha') + ' de arbolado' : elegida.nombre + ' · ' + ausente;
        detalle.replaceChildren();
        if (resultado) {
            detalle.append(...detalleZona(resultado).map(([titulo, clases]) => grafico(titulo + ' · ' + elegida.nombre,
                clases.map(([etiqueta, area, color]) => ({ zona: elegida, etiqueta, valor: area / 10000, color })),
                'ha', resultado.areaTotal / 10000)));
        }
    }

    function cargar() {
        if (carga || datos.size === zonas.length) return;
        reintentar.hidden = true;
        panel.setAttribute('aria-busy', 'true');
        const informar = () => {
            estado.textContent = datos.size + ' de ' + zonas.length + ' zonas auditadas.' +
                (errores.size ? ' ' + [...errores.values()].join(' ') : '');
            descargar.disabled = !datos.size;
        };
        informar();
        carga = Promise.all(fuentes.filter(fuente =>
            zonas.some(zona => zona.fuente === fuente && !datos.has(zona.clave))).map(async fuente => {
            errores.delete(fuente);
            try {
                for (const [clave, zona] of await cargarAnalisis(fuente)) datos.set(clave, zona);
            } catch (error) {
                errores.set(fuente, fuente.nombre + ': ' + error.message);
            }
            informar();
            renderizar();
        })).finally(() => {
            carga = undefined;
            panel.removeAttribute('aria-busy');
            reintentar.hidden = !errores.size;
        });
    }

    panel.addEventListener('toggle', () => {
        if (panel.open) { renderizar(); cargar(); }
    });
    selector.addEventListener('change', () => {
        if (selector.value) activa = selector.value;
        renderizar();
    });
    reintentar.addEventListener('click', cargar);
    descargar.addEventListener('click', () => {
        const fecha = new Date().toISOString();
        const filas = [['Zona', 'Proyecto', 'Indicador', 'Unidad', 'Valor', 'Fuente MFE', 'Procedencia', 'SHA-256', 'Fecha UTC']];
        for (const zona of zonas) {
            const resultado = datos.get(zona.clave);
            const metricas = resultado ? indicadores(resultado) : {};
            const agregar = (nombre, unidad, valor) => filas.push([
                zona.nombre, zona.proyecto, nombre, unidad, valor == null ? ausente : Number(valor.toFixed(2)),
                zona.fuente.nombre, zona.fuente.nota, zona.fuente.auditoria.shaForestal, fecha
            ]);
            for (const [clave, nombre, unidad] of columnas) agregar(nombre, unidad, metricas[clave]);
            if (resultado) {
                for (const [titulo, clases] of detalleZona(resultado)) {
                    for (const [etiqueta, area] of clases) agregar(titulo + ' · ' + etiqueta, 'ha', area / 10000);
                }
            }
        }
        exportarCsv(filas);
    });
    return { sincronizar };
}
