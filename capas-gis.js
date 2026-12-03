function aplicarOpacidad(capa, opacidad) {
    if (capa.setOpacity) {
        capa.setOpacity(opacidad);
    } else if (capa.eachLayer) {
        capa.eachLayer(hija => aplicarOpacidad(hija, opacidad));
    } else if (capa.getElement?.()?.style) {
        capa.getElement().style.opacity = opacidad;
    }
}

export function iniciarCapas({ mapa, mapaTopografico, mapaSatelite, urlTopografico, urlSatelite, nombresMapasBase }) {
    const gestor = document.getElementById('gestorCapasGIS');
    const comparar = document.getElementById('compararGIS');
    comparar.closest('label').hidden = !urlSatelite;
    const ajuste = document.getElementById('ajusteComparadorGIS');
    const cortina = document.getElementById('cortinaGIS');
    const estado = document.getElementById('estadoCapasGIS');
    L.DomEvent.disableClickPropagation(ajuste);
    L.DomEvent.disableScrollPropagation(ajuste);
    ajuste.addEventListener('keydown', evento => evento.stopPropagation());
    const grupos = new Map();
    const capas = new Map();
    const panel = mapa.createPane('cortinaCartograficaGIS');
    panel.style.zIndex = '210';
    panel.style.pointerEvents = 'none';
    let complemento = null;
    let muestraAerea = true;
    let actualizacion;

    function registrarCapa(grupo, nombre, capa, conVisibilidad = false) {
        if (!grupos.has(grupo)) {
            const contenedor = document.createElement('fieldset');
            const titulo = document.createElement('legend');
            titulo.textContent = grupo;
            contenedor.append(titulo);
            gestor.append(contenedor);
            grupos.set(grupo, contenedor);
        }
        const fila = document.createElement(conVisibilidad ? 'div' : 'label');
        fila.className = 'opacidad-capa-gis';
        const texto = document.createElement('span');
        texto.textContent = nombre;
        const control = document.createElement('input');
        control.type = 'range';
        control.min = '0';
        control.max = '100';
        control.value = '100';
        control.setAttribute('aria-label', 'Opacidad de ' + nombre);
        const nivel = document.createElement('output');
        nivel.textContent = '100 %';
        if (conVisibilidad) {
            const etiqueta = document.createElement('label');
            const visible = document.createElement('input');
            visible.type = 'checkbox';
            visible.setAttribute('aria-label', 'Mostrar ' + nombre);
            const sincronizar = () => { visible.checked = mapa.hasLayer(capa); };
            capa.on('add remove', sincronizar);
            visible.addEventListener('change', () => {
                if (visible.checked) mapa.addLayer(capa);
                else mapa.removeLayer(capa);
            });
            sincronizar();
            etiqueta.append(visible, texto);
            fila.append(etiqueta, control, nivel);
        } else {
            fila.append(texto, control, nivel);
        }
        grupos.get(grupo).append(fila);
        capas.set(capa, control);
        control.addEventListener('input', () => {
            nivel.textContent = control.value + ' %';
            aplicarOpacidad(capa, Number(control.value) / 100);
            if (complemento) {
                const alternativa = muestraAerea ? mapaSatelite : mapaTopografico;
                complemento.setOpacity(Number(capas.get(alternativa).value) / 100);
            }
        });
    }

    function posicionarCortina() {
        if (!complemento) return;
        const origen = mapa.containerPointToLayerPoint([0, 0]);
        const tamano = mapa.getSize();
        const division = origen.x + tamano.x * Number(cortina.value) / 100;
        const izquierda = muestraAerea ? division : origen.x;
        const derecha = muestraAerea ? origen.x + tamano.x : division;
        const abajo = origen.y + tamano.y;
        panel.style.clipPath = 'polygon(' +
            izquierda + 'px ' + origen.y + 'px,' + derecha + 'px ' + origen.y + 'px,' +
            derecha + 'px ' + abajo + 'px,' + izquierda + 'px ' + abajo + 'px)';
    }

    function actualizarComparacion() {
        complemento?.remove();
        complemento = null;
        const hayMapaBase = mapa.hasLayer(mapaTopografico) || mapa.hasLayer(mapaSatelite);
        ajuste.hidden = !comparar.checked || !hayMapaBase;
        mapa.getContainer().querySelector('.cortina-mapa-gis')?.remove();
        if (!comparar.checked || !hayMapaBase) {
            estado.textContent = '';
            return;
        }

        muestraAerea = mapa.hasLayer(mapaTopografico);
        const alternativa = muestraAerea ? mapaSatelite : mapaTopografico;
        complemento = L.tileLayer(muestraAerea ? urlSatelite : urlTopografico, {
            pane: 'cortinaCartograficaGIS',
            opacity: Number(capas.get(alternativa).value) / 100,
            attribution: alternativa.getAttribution(),
            maxZoom: alternativa.options.maxZoom
        }).addTo(mapa);
        const marca = document.createElement('div');
        marca.className = 'cortina-mapa-gis';
        marca.setAttribute('aria-hidden', 'true');
        marca.style.left = cortina.value + '%';
        mapa.getContainer().append(marca);
        estado.textContent = 'Comparación activa. El deslizador está en la parte superior del mapa.';
        mapa.getContainer().scrollIntoView({ block: 'nearest' });
        posicionarCortina();
    }

    registrarCapa('Mapas base', nombresMapasBase[0], mapaTopografico);
    if (urlSatelite) registrarCapa('Mapas base', nombresMapasBase[1], mapaSatelite);
    comparar.addEventListener('change', actualizarComparacion);
    cortina.addEventListener('input', () => {
        const marca = mapa.getContainer().querySelector('.cortina-mapa-gis');
        if (marca) marca.style.left = cortina.value + '%';
        posicionarCortina();
    });
    mapa.on('move zoom resize', posicionarCortina);
    mapa.on('baselayerchange', () => {
        if (comparar.checked) actualizarComparacion();
    });
    mapa.on('layeradd', () => {
        // Los grupos pueden incorporar geometrías mientras se dibuja o se importa.
        cancelAnimationFrame(actualizacion);
        actualizacion = requestAnimationFrame(() => {
            for (const [capa, control] of capas) {
                if (control.value !== '100' && mapa.hasLayer(capa)) {
                    aplicarOpacidad(capa, Number(control.value) / 100);
                }
            }
        });
    });
    return registrarCapa;
}
