const servicioCartociudad = 'https://www.cartociudad.es/geocoder/api/geocoder/';

export function interpretarCoordenadas(texto, tipo, proyectar) {
    const consulta = texto.trim();
    const numero = /^[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/;
    let partes = consulta.includes(';') ? consulta.split(/\s*;\s*/) : consulta.split(/\s+/);
    if (!consulta.includes(';') && (partes.length !== 2 || !partes.every(p => numero.test(p)))) {
        partes = consulta.split(/\s*,\s*/);
    }
    if (partes.length !== 2 || !partes.every(p => numero.test(p))) {
        throw new Error('Introduce dos números separados por espacio o punto y coma.');
    }

    let [lat, lng] = partes.map(p => Number(p.replace(',', '.')));
    if (tipo === 'utm') {
        if (lat < 100000 || lat > 900000 || lng <= 0 || lng > 9400000) {
            throw new Error('Introduce Este y Norte en metros para UTM 30N.');
        }
        [lng, lat] = proyectar('EPSG:25830', 'EPSG:4326', [lat, lng]);
        if (!(lat >= 0 && lat <= 84)) {
            throw new Error('La latitud queda fuera del intervalo UTM norte.');
        }
    }
    if (!coordenadasValidas(lat, lng)) throw new Error('Latitud o longitud fuera de rango.');
    return { lat, lng };
}

function coordenadasValidas(lat, lng) {
    return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
}

async function consultarCartociudad(recurso, parametros, signal) {
    const url = new URL(recurso, servicioCartociudad);
    url.search = new URLSearchParams(parametros);
    const respuesta = await fetch(url, { signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (!respuesta.ok) throw new Error('CartoCiudad no está disponible en este momento.');
    return respuesta.json();
}

function puntoCartociudad(resultado) {
    if (resultado?.lat == null || resultado.lng == null ||
        String(resultado.lat).trim() === '' || String(resultado.lng).trim() === '') return null;
    const lat = Number(resultado.lat);
    const lng = Number(resultado.lng);
    return coordenadasValidas(lat, lng) && (lat !== 0 || lng !== 0) ? { lat, lng } : null;
}

export function iniciarBusqueda({ mapa, buscarParcela, mostrarEntidad, buscarSodes }) {
    const buscador = document.getElementById('buscadorMapaGIS');
    const formulario = document.getElementById('busquedaGIS');
    const tipo = document.getElementById('tipoBusquedaGIS');
    const consulta = document.getElementById('consultaGIS');
    const ayuda = document.getElementById('ayudaBusquedaGIS');
    const estado = document.getElementById('estadoBusquedaGIS');
    const lista = document.getElementById('resultadosBusquedaGIS');
    const cerrar = document.getElementById('cerrarResultadosBusquedaGIS');
    tipo.add(new Option('Calicatas SODES', 'sodes'));
    const placeholder = consulta.placeholder;
    const ayudas = {
        sodes: 'Busca por código de perfil o localidad. Consulta local de los 50 puntos SODES.',
        lugar: 'Busca una zona de estudio o un lugar público de España. Las búsquedas de lugares se envían al IGN (CartoCiudad).',
        geografica: 'Latitud y longitud en grados. Ejemplo: 40,62 -3,77.',
        utm: 'Este y Norte en metros, separados por un espacio. Sistema EPSG:25830.',
        referencia: 'Introduce el nombre o identificador de una zona, por ejemplo, Colmenar Viejo.'
    };
    let peticion;
    let marcador;

    L.DomEvent.disableClickPropagation(buscador);
    L.DomEvent.disableScrollPropagation(buscador);
    buscador.addEventListener('click', evento => evento.stopPropagation());
    cerrar.addEventListener('click', cerrarResultados);
    buscador.addEventListener('keydown', evento => {
        evento.stopPropagation();
        if (evento.key === 'Escape' && estado.textContent) cerrarResultados();
    });

    function vaciarRespuesta() {
        peticion?.abort();
        peticion = null;
        lista.replaceChildren();
        estado.textContent = '';
    }

    function cerrarResultados() {
        vaciarRespuesta();
        formulario.querySelector('[type="submit"]').focus({ preventScroll: true });
    }

    function limpiarResultados() {
        vaciarRespuesta();
        marcador?.remove();
        marcador = null;
    }

    function mostrarPunto(punto, etiqueta, zoom) {
        marcador?.remove();
        const texto = document.createElement('span');
        texto.textContent = etiqueta;
        marcador = L.marker(punto).addTo(mapa).bindPopup(texto, { autoPan: false });
        mapa.setView(punto, zoom, { animate: false });
        marcador.openPopup();
        mapa.getContainer().scrollIntoView({ block: 'nearest' });
    }

    tipo.addEventListener('change', () => {
        limpiarResultados();
        consulta.value = '';
        ayuda.textContent = ayudas[tipo.value];
        consulta.placeholder = tipo.value === 'sodes' ? 'Código o localidad…' : placeholder;
    });

    formulario.addEventListener('submit', async evento => {
        evento.preventDefault();
        limpiarResultados();
        const texto = consulta.value.trim();
        if (!texto) return;
        if (tipo.value === 'sodes' ||
            (['lugar', 'referencia'].includes(tipo.value) && /^(SS|NA|HU|L)\d{3}$/i.test(texto))) {
            const actual = new AbortController();
            peticion = actual;
            estado.textContent = 'Buscando perfiles…';
            try {
                const resultados = await buscarSodes(texto);
                if (actual.signal.aborted) return;
                if (resultados.length === 1) {
                    vaciarRespuesta();
                    resultados[0].abrir();
                    return;
                }
                estado.textContent = resultados.length ? resultados.length + ' perfiles SODES' : 'Sin perfiles coincidentes.';
                for (const resultado of resultados) {
                    const fila = document.createElement('li');
                    const boton = document.createElement('button');
                    boton.type = 'button';
                    boton.textContent = resultado.nombre;
                    boton.onclick = () => { vaciarRespuesta(); resultado.abrir(); };
                    fila.append(boton);
                    lista.append(fila);
                }
            } catch {
                if (!actual.signal.aborted) estado.textContent = 'No se pudo consultar la capa SODES.';
            }
            return;
        }
        if (tipo.value === 'referencia' || tipo.value === 'lugar') {
            const encontrada = buscarParcela(texto);
            if (encontrada) {
                mostrarEntidad(encontrada);
                estado.textContent = 'Entidad localizada. ' + encontrada.nombre;
                return;
            }
        }
        if (tipo.value === 'referencia') {
            estado.textContent = 'No se encontró una zona o entidad con ese nombre o identificador.';
            return;
        }

        if (tipo.value !== 'lugar') {
            try {
                const punto = interpretarCoordenadas(texto, tipo.value, globalThis.proj4);
                mostrarPunto(punto, 'Coordenadas de búsqueda (WGS84)', 17);
                estado.textContent = punto.lat.toFixed(6) + ', ' + punto.lng.toFixed(6) + ' · EPSG:4326';
            } catch (error) {
                estado.textContent = tipo.value === 'utm' && !globalThis.proj4 ?
                    'Proj4js no está disponible.' : error.message;
            }
            return;
        }

        if (/\d/.test(texto)) {
            estado.textContent = 'Para CartoCiudad, escribe solo el nombre público del lugar o municipio. Usa su modo específico si tienes coordenadas o una referencia.';
            return;
        }
        const actual = new AbortController();
        peticion = actual;
        const signal = AbortSignal.any([actual.signal, AbortSignal.timeout(10000)]);
        estado.textContent = 'Buscando en CartoCiudad…';
        try {
            const resultados = await consultarCartociudad('candidates', { q: texto, limit: 8 }, signal);
            if (actual.signal.aborted) return;
            if (!Array.isArray(resultados)) throw new Error('CartoCiudad devolvió una respuesta inesperada.');
            estado.textContent = resultados.length ? 'Resultados de CartoCiudad (IGN)' : 'No se encontraron lugares.';
            for (const resultado of resultados) {
                const etiqueta = [resultado.address || resultado.muni || resultado.poblacion || texto,
                    resultado.province].filter(Boolean).join(' · ');
                const fila = document.createElement('li');
                const boton = document.createElement('button');
                boton.type = 'button';
                boton.textContent = etiqueta;
                boton.addEventListener('click', async () => {
                    peticion?.abort();
                    const seleccion = new AbortController();
                    peticion = seleccion;
                    try {
                        estado.textContent = 'Localizando ' + etiqueta + '…';
                        const punto = puntoCartociudad(resultado) || puntoCartociudad(
                            await consultarCartociudad('find', {
                                q: resultado.address || texto,
                                id: resultado.id ?? '',
                                type: resultado.type ?? '',
                                portal: resultado.portalNumber ?? 0
                            }, AbortSignal.any([seleccion.signal, AbortSignal.timeout(10000)]))
                        );
                        if (seleccion.signal.aborted) return;
                        if (!punto) throw new Error('El servicio no facilitó una posición para este resultado.');
                        mostrarPunto(punto, etiqueta, 14);
                        lista.replaceChildren();
                        estado.textContent = etiqueta + ' · CartoCiudad (IGN)';
                    } catch (error) {
                        if (!seleccion.signal.aborted) estado.textContent = error.message;
                    }
                });
                fila.append(boton);
                lista.append(fila);
            }
        } catch {
            if (!actual.signal.aborted) estado.textContent = 'No se pudo consultar CartoCiudad. Comprueba la conexión o vuelve a intentarlo.';
        }
    });
}
