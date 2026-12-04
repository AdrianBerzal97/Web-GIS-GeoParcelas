const provincias = [
    { id: 'salamanca', nombre: 'Salamanca', archivo: 'SIGPAC_Salamanca.geojson' },
    { id: 'avila', nombre: 'Ávila', archivo: 'SIGPAC_Avila.geojson' },
    { id: 'caceres', nombre: 'Cáceres', archivo: 'SIGPAC_Caceres.geojson' }
];
const estilo = { color: '#0e666d', weight: 1, opacity: 0.85, fillOpacity: 0.10 };
const estiloSeleccion = { color: '#087788', weight: 3, opacity: 1, fillOpacity: 0.25 };

export function atributosSigpac(atributos) {
    const campos = Object.fromEntries(Object.entries(atributos).map(([clave, valor]) => [clave.toLowerCase(), valor]));
    return {
        provinciaSigpac: campos.provincia,
        municipioSigpac: campos.municipio,
        poligonoSigpac: campos.poligono,
        parcelaSigpac: campos.parcela,
        recintoSigpac: campos.recinto,
        usoSigpac: campos.uso_sigpac,
        superficieSigpac: campos.superficie ?? campos.dn_surface,
        perimetroSigpac: campos.perimetro ?? campos.dn_perimet
    };
}

export function iniciarSigpac({
    mapa, registrarCapaTematica, renderer, retirarRendererVacio, abrirFichaSigpac, cerrarFichaSigpac, procesarHerramientaMapa
}) {
    const estado = document.getElementById('estadoSigpacGIS');
    const leyenda = document.createElement('div');
    leyenda.hidden = true;
    document.getElementById('contenidoLeyendaGIS').append(leyenda);
    let worker;
    let seleccionada;
    const capas = new Map(provincias.map(provincia => [provincia.id, {
        ...provincia, grupo: L.featureGroup(), recintos: new Map(), peticion: 0, visible: false
    }]));

    function actualizarLeyenda() {
        const visibles = [...capas.values()].filter(c => c.visible && c.cantidad);
        leyenda.hidden = !visibles.length;
        const muestra = document.createElement('span');
        muestra.style.color = estilo.color;
        muestra.textContent = '━━ ';
        const credito = document.createElement('small');
        credito.className = 'nota-raster-gis';
        credito.textContent = 'Fuente: SIGPAC (FEGA y comunidades autónomas). Campañas de los recortes sin confirmar.';
        leyenda.replaceChildren(muestra, 'SIGPAC · ' + visibles.map(c => c.nombre).join(', '), credito);
    }

    function informar() {
        for (const capa of capas.values()) {
            capa.estadoControl.textContent = capa.visible ?
                capa.error ?? (!capa.cantidad ? 'Cargando recintos…' : '') : '';
        }
        const mensajes = [...capas.values()].filter(c => c.visible).map(c => {
            const nombre = 'SIGPAC ' + c.nombre + ' · ';
            if (c.error) return nombre + c.error + ' Desactiva y vuelve a activar la capa para reintentar.';
            if (!c.cantidad) return nombre + 'cargando recintos…';
            if (c.enVista == null) return nombre + c.cantidad + ' recintos cargados. Preparando la vista…';
            const aviso = c.enVista < c.candidatos ? ' Acerca el mapa para consultar más recintos.' : '';
            return nombre + c.cantidad + ' recintos cargados, ' + c.enVista + ' en la vista.' + aviso;
        });
        estado.textContent = mensajes.join(' ');
    }

    function solicitarVista(capa) {
        if (!capa.visible || !capa.cantidad) return;
        const vista = mapa.getBounds();
        worker.postMessage({
            tipo: 'vista', provincia: capa.id, peticion: ++capa.peticion,
            limites: [vista.getWest(), vista.getSouth(), vista.getEast(), vista.getNorth()],
            gradosPorPixel: 360 / mapa.options.crs.scale(mapa.getZoom()),
            conocidos: [...capa.recintos.keys()]
        });
    }

    function quitarRecinto(capa, id) {
        capa.grupo.removeLayer(capa.recintos.get(id));
        capa.recintos.delete(id);
    }

    function deseleccionar() {
        if (!seleccionada) return false;
        const { recinto } = seleccionada;
        seleccionada = undefined;
        recinto.setStyle(estilo);
        cerrarFichaSigpac();
        return true;
    }

    function representar(capa, { ids, nuevos, candidatos, peticion }) {
        const previstos = new Set(ids);
        for (const [id, recinto] of capa.recintos) {
            if (!previstos.has(id) && recinto !== seleccionada?.recinto) quitarRecinto(capa, id);
        }

        let indice = 0;
        function dibujarLote() {
            if (!capa.visible || capa.peticion !== peticion) return;
            const hasta = performance.now() + 8;
            do {
                const entrada = nuevos[indice++];
                if (!entrada) break;
                const [id, feature] = entrada;
                const recinto = L.geoJSON(feature, {
                    renderer, bubblingMouseEvents: false, smoothFactor: 0, style: estilo
                }).getLayers()[0];
                recinto.on('click', evento => {
                    if (!capa.visible) return;
                    L.DomEvent.stopPropagation(evento.originalEvent);
                    if (procesarHerramientaMapa(evento.latlng)) return;
                    deseleccionar();
                    seleccionada = { capa, recinto, id };
                    recinto.setStyle(estiloSeleccion).bringToFront();
                    abrirFichaSigpac(feature, 'SIGPAC ' + capa.nombre, evento.latlng);
                });
                capa.recintos.set(id, recinto);
                capa.grupo.addLayer(recinto);
            } while (indice < nuevos.length && performance.now() < hasta);
            if (indice < nuevos.length) {
                requestAnimationFrame(dibujarLote);
            } else {
                capa.enVista = ids.length;
                capa.candidatos = candidatos;
                informar();
            }
        }
        requestAnimationFrame(dibujarLote);
    }

    function recibir({ data }) {
        const capa = capas.get(data.provincia);
        if (data.tipo === 'cargada') {
            capa.cantidad = data.cantidad;
            capa.cargando = false;
            mapa.getContainer().classList.toggle('sigpac-' + capa.id + '-visible', capa.visible);
            solicitarVista(capa);
            actualizarLeyenda();
        } else if (data.tipo === 'vista' && capa.visible && capa.peticion === data.peticion) {
            representar(capa, data);
        } else if (data.tipo === 'error' && (data.peticion == null || data.peticion === capa.peticion)) {
            capa.cargando = false;
            capa.error = 'No se pudo preparar la capa. ' + data.mensaje;
        }
        informar();
    }

    function cambiarVisibilidad(capa) {
        capa.visible = mapa.hasLayer(capa.grupo);
        mapa.getContainer().classList.toggle('sigpac-' + capa.id + '-visible', Boolean(capa.visible && capa.cantidad));
        if (!capa.visible) {
            capa.peticion++;
            if (seleccionada?.capa === capa) deseleccionar();
            capa.grupo.clearLayers();
            capa.recintos.clear();
            capa.enVista = undefined;
            retirarRendererVacio();
        } else if (capa.cantidad) {
            capa.error = undefined;
            solicitarVista(capa);
        } else if (!capa.cargando) {
            try {
                capa.error = undefined;
                if (!worker) {
                    worker = new Worker(new URL('./sigpac-worker.js', import.meta.url));
                    worker.onmessage = recibir;
                    worker.onerror = () => {
                        worker.terminate();
                        worker = undefined;
                        deseleccionar();
                        for (const c of capas.values()) {
                            c.peticion++;
                            c.grupo.clearLayers();
                            c.recintos.clear();
                            c.cargando = false;
                            c.cantidad = undefined;
                            c.enVista = undefined;
                            c.candidatos = undefined;
                            mapa.getContainer().classList.remove('sigpac-' + c.id + '-visible');
                            c.error = 'No se pudo completar el procesamiento en segundo plano.';
                        }
                        retirarRendererVacio();
                        actualizarLeyenda();
                        informar();
                    };
                }
                capa.cargando = true;
                const url = new URL('./Exportacion_GeoParcelas/SIGPAC/' + capa.archivo, import.meta.url).href;
                worker.postMessage({ tipo: 'cargar', provincia: capa.id, url });
            } catch (error) {
                capa.cargando = false;
                capa.error = 'No se pudo iniciar la carga. ' + error.message;
            }
        }
        actualizarLeyenda();
        informar();
    }

    for (const capa of capas.values()) {
        capa.estadoControl = registrarCapaTematica('SIGPAC', 'SIGPAC ' + capa.nombre, capa.grupo);
        capa.grupo.on('add remove', () => cambiarVisibilidad(capa));
    }
    mapa.on('moveend', () => capas.forEach(solicitarVista));
    return { deseleccionar };
}
