import { prepararRevision, mostrarFicha } from './ficha-sodes.js';
const normal = texto => texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
const analisis = ['A_PH', 'A_EC', 'A_CACO3', 'A_BDENSITY', 'A_SAND_TOT', 'A_SILT', 'A_CLAY',
    'A_OM', 'A_CEC', 'A_BASE_SAT_V'];
const morfologia = ['HOR_CODE', 'HOR_ORDER_NB', 'HOR_NAME', 'M_DEPTH_UPP', 'M_THICKNESS',
    'M_COLOUR', 'M_BOUNDARY', 'M_TEXTURE', 'M_STRUCT', 'M_CONSIST', 'M_ROOTS', 'M_INFILT'];

// Solo se solicitan códigos revisados. La fase de puntos no autoriza ninguna ficha.
const fichasPublicadas = new Set();

function nodo(padre, tipo, texto, clase) {
    const el = document.createElement(tipo);
    if (texto != null) el.textContent = texto;
    if (clase) el.className = clase;
    padre.append(el);
    return el;
}

function campos(padre, pares) {
    const dl = nodo(padre, 'dl', '', 'ficha-entidad-datos');
    for (const [nombre, valor] of pares) {
        const fila = nodo(dl, 'div');
        nodo(fila, 'dt', nombre);
        nodo(fila, 'dd', valor === '' || valor == null ? 'Sin dato' : String(valor));
    }
}

async function fichaCientifica(panel, codigo, privada, punto) {
    if (privada) {
        const abrir = nodo(panel, 'button', 'Consultar ficha privada', 'boton-secundario');
        abrir.type = 'button';
        abrir.onclick = () => mostrarFicha(privada, punto);
        abrir.click();
        return;
    }
    if (!fichasPublicadas.has(codigo)) {
        nodo(panel, 'p', 'Ficha científica pendiente de publicación.', 'sodes-pendiente');
        return;
    }
    const zona = nodo(panel, 'section', 'Cargando ficha…');
    try {
        const respuesta = await fetch('datos/sodes/fichas/' + encodeURIComponent(codigo) + '.json');
        if (!respuesta.ok) throw Error();
        const d = await respuesta.json();
        if (d.codigo !== codigo || !Array.isArray(d.horizontes)) throw Error();
        zona.replaceChildren();
        nodo(zona, 'h4', 'Descripción general');
        campos(zona, [['Referencia del perfil', d.referenciaPerfil], ['Descripción', d.descripcion],
            ['Clasificación', d.clasificacion], ['Uso del suelo', d.uso], ['Observaciones', d.observaciones]]);
        nodo(zona, 'h4', 'Horizontes y propiedades analíticas');
        nodo(zona, 'p', 'Valores originales. Puede haber análisis sin dato.');
        // El JSON revisado fija el orden científico, sin reinterpretar los códigos.
        for (const h of d.horizontes) {
            const bloque = nodo(zona, 'details');
            nodo(bloque, 'summary', [h.HOR_CODE, h.HOR_NAME].filter(Boolean).join(' · ') || 'Horizonte');
            campos(bloque, morfologia.map(k => [k, h[k]]));
            nodo(bloque, 'h4', 'Propiedades analíticas');
            campos(bloque, analisis.map(k => [k, h[k]]));
        }
        nodo(zona, 'h4', 'Referencias y metadatos');
        campos(zona, [['Referencia', d.referencia], ['Metadatos', d.metadatos]]);
    } catch {
        zona.textContent = 'No se ha podido cargar la ficha revisada.';
    }
}

export function iniciarSodes({ mapa, control, abrirFichaEntidad, procesarHerramientaMapa }) {
    const capa = L.featureGroup();
    const ajustes = document.createElement('div');
    ajustes.className = 'sodes-ajustes';
    const todos = nodo(ajustes, 'button', 'Encuadrar 50 perfiles');
    todos.type = 'button';
    nodo(ajustes, 'small', 'Busca por código o localidad en «Calicatas SODES».');
    const estado = control.registrar('CALICATAS — PERFILES SODES', 'Perfiles SODES · 50', capa, ajustes);
    estado.parentElement.classList.add('sodes-control');
    const leyenda = nodo(document.getElementById('contenidoLeyendaGIS'), 'div', 'Calicata SODES', 'sodes-leyenda');
    leyenda.hidden = true;
    const ficha = document.getElementById('fichaEntidad');
    const panel = document.createElement('section');
    panel.id = 'camposFichaSodes';
    panel.hidden = true;
    ficha.querySelector('.ficha-entidad-cabecera').after(panel);
    let carga, actual, enfocar = true;

    function deseleccionar() {
        const habia = !!actual;
        if (actual) {
            actual.marca.getElement()?.classList.remove('sodes-activo');
            actual.marca.setZIndexOffset(0);
            actual.popup.remove();
            actual = null;
        }
        panel.hidden = true;
        panel.replaceChildren();
        if (ficha.dataset.fuente === 'sodes') ficha.hidden = true;
        return habia;
    }

    function situar(marca, zoom) {
        const punto = marca.getLatLng();
        const tam = mapa.getSize();
        const origen = mapa.getContainer().getBoundingClientRect();
        const borde = ficha.getBoundingClientRect();
        const x = tam.x <= 800 ? tam.x / 2 : Math.min(tam.x / 2, borde.left - origen.left - 120);
        const y = tam.x <= 800 ? borde.top - origen.top - 26 : tam.y / 2;
        const centro = mapa.project(punto, zoom).add([tam.x / 2 - x, tam.y / 2 - y]);
        mapa.setView(mapa.unproject(centro, zoom), zoom, { animate: false });
    }
    function seleccionar(item, zoom = true) {
        deseleccionar();
        enfocar = false;
        if (!mapa.hasLayer(capa)) capa.addTo(mapa);
        const { codigo, localidad, marca, popup } = item;
        actual = item;
        marca.setZIndexOffset(1000);
        marca.getElement()?.classList.add('sodes-activo');
        const punto = marca.getLatLng();
        abrirFichaEntidad({ nombre: codigo + ' · ' + localidad, fuente: 'sodes' });
        panel.hidden = false;
        ficha.scrollTop = 0;
        nodo(panel, 'div', 'Calicatas · Perfiles SODES', 'sodes-origen');
        if (!fichasPublicadas.has(codigo)) fichaCientifica(panel, codigo, privadas.get(codigo), punto);
        nodo(panel, 'h4', 'Localización');
        campos(panel, [['Latitud', punto.lat.toFixed(7) + '°'], ['Longitud', punto.lng.toFixed(7) + '°'],
            ['Sistema', 'EPSG:4326']]);
        if (punto.lng > 0) nodo(panel, 'p',
            'Al este del ámbito habitual del huso 30. Se conserva el sistema de origen.', 'sodes-aviso');
        if (fichasPublicadas.has(codigo)) fichaCientifica(panel, codigo);
        const ampliar = nodo(panel, 'button', 'Acercar al perfil', 'boton-secundario');
        ampliar.type = 'button';
        ampliar.onclick = () => situar(marca, 17);
        situar(marca, zoom ? 15 : mapa.getZoom());
        popup.setLatLng(punto).openOn(mapa);
        mapa.getContainer().scrollIntoView({ block: 'nearest' });
    }

    function crear(f, usados) {
        const { codigo, localidad, capa: origen } = f.properties;
        const [lon, lat] = f.geometry.coordinates;
        if (f.type !== 'Feature' || f.geometry.type !== 'Point' || f.geometry.coordinates.length !== 2 ||
            !Number.isFinite(lat) || !Number.isFinite(lon) || lat < 40 || lat > 44 || lon < -6 || lon > 3 ||
            !/^[A-Z]{1,2}\d{3}$/.test(codigo) || usados.has(codigo) || typeof localidad !== 'string' ||
            !localidad.trim() || origen !== 'SODES' || Object.keys(f.properties).length !== 3) throw Error();
        usados.add(codigo);
        const titulo = codigo + ' · ' + localidad;
        const marca = L.marker([lat, lon], {
            title: titulo, alt: titulo, riseOnHover: true,
            icon: L.divIcon({ className: 'sodes-marca', iconSize: [26, 26], html: '<span></span>' })
        });
        const cuerpo = document.createElement('div');
        nodo(cuerpo, 'strong', titulo);
        const abrir = nodo(cuerpo, 'button', 'Ver ficha', 'sodes-abrir');
        abrir.type = 'button';
        const popup = L.popup({ className: 'sodes-popup', offset: [0, -9], autoPan: false, maxWidth: 180 }).setContent(cuerpo);
        const item = { codigo, localidad, marca, popup };
        abrir.onclick = () => seleccionar(item, false);
        marca.on('click', evento => {
            if (!procesarHerramientaMapa(evento.latlng)) seleccionar(item, false);
        });
        return item;
    }

    function cargar() {
        if (!carga) {
            estado.textContent = 'Cargando…';
            carga = fetch('datos/sodes/perfiles.geojson').then(async respuesta => {
                if (!respuesta.ok) throw Error();
                const datos = await respuesta.json();
                if (datos.type !== 'FeatureCollection' || datos.features.length !== 50) throw Error();
                const usados = new Set();
                const items = datos.features.map(f => crear(f, usados));
                if (items.filter(i => i.marca.getLatLng().lng > 0).length !== 21) throw Error();
                for (const item of items) capa.addLayer(item.marca);
                estado.textContent = '50 perfiles disponibles';
                return items;
            }).catch(error => {
                carga = null;
                estado.textContent = 'No se pudo cargar SODES. Vuelve a activar la capa.';
                throw error;
            });
        }
        return carga;
    }
    function encuadrar() {
        if (mapa.hasLayer(capa) && capa.getBounds().isValid()) {
            mapa.fitBounds(capa.getBounds(), { padding: [32, 32], maxZoom: 14, animate: false });
        }
    }
    todos.onclick = () => { deseleccionar(); control.cerrar(); encuadrar(); };
    capa.on('add', async () => {
        leyenda.hidden = false;
        try {
            await cargar();
            if (enfocar && !actual) encuadrar();
        } catch { capa.remove(); }
    });
    capa.on('remove', () => { enfocar = true; leyenda.hidden = true; deseleccionar(); });
    async function buscar(texto) {
        const q = normal(texto);
        const items = await cargar();
        return items.filter(i => normal(i.codigo).includes(q) || normal(i.localidad).includes(q))
            .map(i => ({ nombre: i.codigo + ' · ' + i.localidad, abrir: () => seleccionar(i) }));
    }
    const privadas = prepararRevision(cargar, deseleccionar);
    return { buscar, deseleccionar };
}
