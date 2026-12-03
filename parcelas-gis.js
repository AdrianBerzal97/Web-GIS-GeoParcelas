import { leerPoligonos, metricasPoligonos } from './geometria-gis.js';

export function simplificarParcela(poligonos) {
    const proyeccion = L.CRS.EPSG3857;
    const candidatos = poligonos.map(anillos => anillos.map(anillo => {
        const puntos = anillo.map(punto => proyeccion.project(punto));
        const limites = L.bounds(puntos);
        const tolerancia = Math.min(3, Math.max(0.2, limites.getSize().distanceTo([0, 0]) * 0.012));
        const cerrado = L.LineUtil.simplify([...puntos, puntos[0]], tolerancia);
        return cerrado.map(punto => {
            const original = anillo[puntos.indexOf(punto)];
            return [original.lng, original.lat];
        });
    }));

    try {
        return { poligonos: leerPoligonos({ type: 'MultiPolygon', coordinates: candidatos }), reserva: false };
    } catch {
        // Mantener los anillos completos si la simplificación altera su topología.
        return { poligonos, reserva: true };
    }
}

export function iniciarVerticesParcelas({
    mapa, capaSimplificada, capaEtiquetasDistancia, calcularSuperficieGeografica,
    formatearNumeroGIS, seleccionarVertice, procesarHerramientaMapa, limpiarDestino
}) {
    const tabla = document.getElementById('tablaVertices');
    const titulo = document.getElementById('tituloVerticesGIS');
    const resumen = document.getElementById('resultadoPerimetro');
    const distancia = (a, b) => mapa.distance(a, b);
    const simplificaciones = new WeakMap();
    const formatoArea = area => formatearNumeroGIS(area) + ' m²' +
        (Math.abs(area) >= 10000 ? ' (' + formatearNumeroGIS(area / 10000, 4) + ' ha)' : '');
    const formatoPerimetro = longitud => formatearNumeroGIS(longitud) + ' m';

    return function mostrarVertices(entidad) {
        limpiarDestino();
        tabla.replaceChildren();
        capaSimplificada.clearLayers();
        capaEtiquetasDistancia.clearLayers();

        const atributos = entidad.feature.properties ?? {};
        const referencia = atributos.id ?? entidad.feature.id ?? atributos.referencia_catastral ?? atributos.referencia_parcela ?? '—';
        if (!simplificaciones.has(entidad)) {
            const simplificada = simplificarParcela(entidad.poligonos);
            simplificaciones.set(entidad, {
                ...simplificada,
                ...metricasPoligonos(simplificada.poligonos, distancia, calcularSuperficieGeografica)
            });
        }
        const simplificada = simplificaciones.get(entidad);
        const { poligonos, reserva, tramos } = simplificada;
        const geo = poligonos.map(anillos => anillos.map(anillo => anillo.map(p => L.latLng(p))));
        const compleja = geo.length > 1 || geo[0].length > 1;
        titulo.textContent = entidad.nombre + ' · ' + referencia;
        L.polygon(geo, {
            color: '#2563eb', weight: 3, dashArray: '8 6', fill: false, interactive: false
        }).addTo(capaSimplificada);

        let numero = 0;
        const filas = document.createDocumentFragment();
        geo.forEach((anillos, parte) => anillos.forEach((anillo, indiceAnillo) => {
            anillo.forEach((punto, indice) => {
                const siguiente = anillo[(indice + 1) % anillo.length];
                const metros = formatearNumeroGIS(tramos[parte][indiceAnillo][indice]);
                const vertice = ++numero;
                const codigo = 'V' + vertice;
                const ambito = compleja ? ' · Parte ' + (parte + 1) + ', anillo ' + (indiceAnillo + 1) : '';
                const boton = document.createElement('button');
                boton.type = 'button';
                boton.textContent = codigo;
                boton.setAttribute('aria-label', 'Seleccionar vértice ' + codigo + ' de ' + entidad.nombre);
                const seleccionar = () => {
                    tabla.querySelector('[aria-current="true"]')?.removeAttribute('aria-current');
                    boton.setAttribute('aria-current', 'true');
                    seleccionarVertice(punto, vertice);
                };
                const circulo = L.circleMarker(punto, {
                    radius: 5, color: '#2563eb', weight: 2, fillColor: '#fff', fillOpacity: 1,
                    bubblingMouseEvents: false
                }).addTo(capaSimplificada);
                circulo.bindTooltip(codigo, { direction: 'top', permanent: true, className: 'numero-vertice-gis' });
                circulo.on('click', evento => {
                    L.DomEvent.stopPropagation(evento.originalEvent);
                    if (!procesarHerramientaMapa(punto)) seleccionar();
                });
                const medio = L.latLng((punto.lat + siguiente.lat) / 2, (punto.lng + siguiente.lng) / 2);
                L.tooltip({ permanent: true, direction: 'center', className: 'longitud-vertice-gis' })
                    .setLatLng(medio).setContent(metros + ' m').addTo(capaEtiquetasDistancia);

                const utm = typeof proj4 === 'function' ?
                    proj4('EPSG:4326', 'EPSG:25830', [punto.lng, punto.lat]) : [];
                const fila = document.createElement('tr');
                fila.addEventListener('click', seleccionar);
                fila.insertCell().textContent = entidad.nombre;
                fila.insertCell().textContent = referencia;
                const celda = fila.insertCell();
                celda.append(boton, ambito);
                [formatearNumeroGIS(punto.lat, 7), formatearNumeroGIS(punto.lng, 7),
                    ...[0, 1].map(i => Number.isFinite(utm[i]) ? formatearNumeroGIS(utm[i]) : '—'),
                    metros].forEach(valor => { fila.insertCell().textContent = valor; });
                filas.append(fila);
            });
        }));
        tabla.append(filas);

        const datos = [
            ['Superficie original calculada', formatoArea(entidad.area)],
            ['Superficie simplificada calculada', formatoArea(simplificada.area)],
            ['Diferencia de superficie (original − simplificada)', formatoArea(entidad.area - simplificada.area)],
            ['Perímetro original', formatoPerimetro(entidad.perimetro)],
            ['Perímetro simplificado', formatoPerimetro(simplificada.perimetro)],
            ['Diferencia de perímetro (original − simplificado)', formatoPerimetro(entidad.perimetro - simplificada.perimetro)]
        ];
        resumen.replaceChildren();
        for (const [etiqueta, valor] of datos) {
            const termino = document.createElement('dt');
            termino.textContent = etiqueta;
            const detalle = document.createElement('dd');
            detalle.textContent = valor;
            resumen.append(termino, detalle);
        }
        document.getElementById('avisoVerticesGIS').textContent =
            (reserva ? 'Se conservan los anillos completos para mantener una geometría válida. ' : '') +
            'Resultados orientativos. No sustituyen un levantamiento topográfico.';
    };
}
