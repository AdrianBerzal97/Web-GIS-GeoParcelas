import { prepararRevision, mostrarFicha, emplazamientosSimpast } from './ficha-sodes.js';
const normal = texto => texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
// SHA-256 de los bytes aprobados para cada perfil.
const huellasPublicas = new Map([
    ['HU006', 'cae66ed1b947a4aa9bc97a953ad87e0b2b8d830e3b3d410dd64cdf588c91c03d'],
    ['HU007', 'bd4509afc3c0f900f763c244f36b6eaa80ba2f51d74194ead05c884f3ae7c4fc'],
    ['HU008', 'b59ab9a2bdf50f3f40c460da557f991f960fd2d7700fac6d343367b9aec3e413'],
    ['HU009', '51958298f298a1378e9395e8f923791a650d592669d23bb6386206f1e6226861'],
    ['HU010', '2865ba2f36288ced457dbec1ba559b8039d59f450d733d7c0a5131e274d5093f'],
    ['HU018', '7575b1b060d90b9ddb285e72bafc0c2e52f5ef9cb1dc42b8e25d4660144c718f'],
    ['HU019', 'f30061574041e0d63cbda8f29c16c90bf54c17ed25d2c5ee90de79f2e07d278e'],
    ['HU022', '56f760861d1fb7f857bdf9598a7acb6da93238594255e363f5cd7225cdb438c4'],
    ['HU023', '55956e8dfcf520b05056520dd07dad13bdc4b23b86a898f21f572a90f39d199b'],
    ['HU029', '5f765b6e099d3590767aad71c3ba520e8205efd79845225360d38b1a1088b4e1'],
    ['HU030', 'dac3c208232ea1c52aabbd065db039a662452790ca7e4aa816f4a61ad7c4c2b8'],
    ['HU031', '18af5f3d5a8a17c0e4d33b8f82ae9ca23a1b262b3d80028839b06a51f96de533'],
    ['HU041', '3e22c639eb21e9148cb38dc941b5feb3727372127bf24c9f6763e47cddf2a759'],
    ['HU042', 'cabea8d6d2886dc65293656dca6647bfa56faa9fa38162132dbc4d021cada458'],
    ['HU056', '1d212c090b59066298ad6dd4f656f0aebafb6e4b4e30c2c46dea64c5a78753af'],
    ['HU057', '69bc7dec1726bcd437bf271e2a2d6a71384ea0e80297ff3938b53244fa32bd61'],
    ['HU058', 'ec79091931c20763f574467fcd668bb4cce7be7624f0a466857f1456c1da3c68'],
    ['HU060', '3af95951c4ab8359df8bac17a224cd09a6fd54557e468018bca8fe8948c342f0'],
    ['HU061', '842fa8332febbb13dab04dc8bfcf3a2acafd6110adf855d3a25fd84a68c08457'],
    ['HU062', 'cdaabb4214d38b83c5290aa95f649e4a7e68f34f5f16104706b20b752d135373'],
    ['HU063', '9a4c5e07258bc08d3d18027c669834ee075867ff1b7d4dbcbf8431f50ed6ef5c'],
    ['HU065', 'a7bbb88d8d618426c65562d6e17b0c5cfcec705d2ff03fb9862b10631a760804'],
    ['HU066', 'd5dc3dfe0d311dc7b62a1b8e56f54c34ccb4d8103273dbd3d280a8e23bdad2b8'],
    ['HU103', '8c4d0f0359c9d6467f5f19e040d93b3e097790720c3b19da3791f3b47f2f8ff3'],
    ['HU108', 'e33788cb494c08fb1961d7ea23e3fa7d48477a531bfea8e774e484e109e937ed'],
    ['HU109', 'ff0e9c980180e0b358e2e656aea10d0d7ac711ec1d5cc7ab5056cae5683ca01e'],
    ['HU110', '9453af44425fdde58d0181306fd4ae73f4a3e972c09987727b255893530f7ffd'],
    ['HU111', 'ad199a71c3480570066adacc0f653f1ebd312b0f250b54d8c83d3e7001cc3aeb'],
    ['HU116', '155038701d306a4179cac0d3c69075e4e8316aa43984e2738e66b930d4c15063'],
    ['HU117', 'b4508fd40a24d816d0070d3ab9bb344bfb0b9c47d5888a2b712b81cf00f0c858'],
    ['HU118', 'da7c64cec3f4eea68d930fc9f6b91619fe087ab10758e69099712517816199eb'],
    ['L001', '243412e68099abcc8b9223ff0a5d9b5be2eee5ffacaf2f123b15773e6a97e2dc'],
    ['L002', '3be2e0c859aff5df1de272b13817c17e0d9a72cc818d83e18c4cf3adb15c1ded'],
    ['L003', 'ea3f0a71956f016228ac94d30e7406077ecbb2656b63385a695707c092820e64'],
    ['L004', 'a5608b622c1c9fe86b143f36917c4ce0c5401eea5f678ef420d3d86dcb31c5ec'],
    ['L026', 'e6201a0ee1614dab730478ba24e1e0015223268f83fff922c5f5a77c9e6c2d6e'],
    ['L050', '125c8d806b5fd1baeced3ae6f82968ac8b163ce61937b8fedd1e1cdad3fa8631'],
    ['NA003', 'b1b57a32afb3b2e9cb85100d8a8ad524273aec335e4f1698451f0a0f70106dda'],
    ['NA005', '956a4db20f8f7e19ffc534074faafedef6f414eef1849855ff9c1acb4cf11939'],
    ['NA006', 'cf6328ce2bcc9ade19db2879c700d5a294631ae1c92f8b96a1d2a99172f60836'],
    ['NA007', 'e44faba113d1a5320b2ab6b232f714958019de5bd0b1e2f703391240f24d613b'],
    ['NA008', '9a805f4f08f87abcaece4588fab1807c883116b1d5024196c06566452d55c44b'],
    ['NA012', 'a34c59c94da439e7b50d0d67636920f63335c6a629c6e9fee3841b27da0b23f8'],
    ['NA014', '92bcaeb607344ff77f873f8d01481e09d1704b19096ce1403918ddcdea240865'],
    ['NA017', 'b46901602fde1e17ccbdd8164a1c0086d37ff4366df4f9daf7be558507b45602'],
    ['NA018', '23ed42c7f96ff5170bfaee5e5fb26ceaf268a0607b0324f8073614a46f75b0a5'],
    ['NA019', 'f6eea84d4426e7e9b7e141b81ee4889ded180ffd5547948635295c8058994e3e'],
    ['NA043', '31ae60c804e82de9eeab0a637522dcda0120abac9ad4d52d63cf484b7641dc44'],
    ['SS010', '7f351195f0874d8d1956858ae56406be7e27d1370cf036259d609689db90d592'],
    ['SS012', 'a0bf2b72c405b1ea0e7a4e7e81f5cb9aa8f6e48e6924ad2849e6746346a9c30a'],
]);

function fuente(padre) {
    nodo(padre,'p','Trueba, C., Garcia-Puerta, B., Millan, R., Schmid, T., Lago, C., & Montero, M. (2020). Georeferenced Spanish Soil Profile Database (SODES), versión 1.0. Zenodo.');
    nodo(padre,'a','SODES · DOI 10.5281/zenodo.5094759').href = 'https://doi.org/10.5281/zenodo.5094759';
    nodo(padre,'span',' · ');
    nodo(padre,'a','CC BY 4.0').href = 'https://creativecommons.org/licenses/by/4.0/';
    nodo(padre,'p','Datos originales SODES (2020). Selección de 50 perfiles y adaptación de su estructura para visualización interactiva en GeoParcelas Estudios.');
}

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

async function fichaCientifica(panel, {codigo, localidad}, privada, punto) {
    if (privada) {
        const abrir = nodo(panel, 'button', 'Consultar ficha privada', 'boton-secundario');
        abrir.type = 'button';
        abrir.onclick = () => mostrarFicha(privada, punto);
        abrir.click();
        return;
    }
    if (!huellasPublicas.has(codigo)) {
        nodo(panel, 'p', 'Ficha científica pendiente de publicación.', 'sodes-pendiente');
        return;
    }
    const zona = nodo(panel, 'section', 'Cargando ficha…');
    try {
        const respuesta = await fetch('datos/sodes/fichas/' + encodeURIComponent(codigo) + '.json');
        if (!respuesta.ok) throw Error();
        const bytes = await respuesta.arrayBuffer();
        const digest = new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
        const sha = Array.from(digest,b=>b.toString(16).padStart(2,'0')).join('');
        if (sha !== huellasPublicas.get(codigo)) throw Error();
        const d = JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
        if (d.codigo !== codigo || d.localidad !== localidad || !d.fuente || !d.unidades ||
            d.perfil.PROF_CODE !== codigo || d.horizontes.length !== d.perfil.NB_OF_HORIZON ||
            !d.horizontes.every(h=>h.PROF_CODE === codigo)) throw Error();
        if (!zona.isConnected || panel.parentElement.hidden) return;
        zona.replaceChildren();
        const abrir = nodo(zona,'button','Consultar ficha científica','boton-secundario');
        abrir.type = 'button';
        abrir.onclick = () => mostrarFicha(d,punto);
        abrir.click();
    } catch {
        zona.textContent = 'No se ha podido cargar la ficha revisada.';
    }
}

export function iniciarSodes({ mapa, control, abrirFichaEntidad, procesarHerramientaMapa }) {
    const capa = L.featureGroup();
    const ajustes = document.createElement('div');
    ajustes.className = 'sodes-ajustes';
    const fuentes = nodo(ajustes,'details');
    nodo(fuentes,'summary','Fuente y licencia SODES');
    fuente(fuentes);
    const lista = document.querySelector('a[href*="effis.jrc"], a[href*="forest-fire.emergency"]')?.closest('ul');
    if (lista) fuente(nodo(lista,'li'));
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
    let carga, actual;
    const sim = nodo(ajustes,'section',null,'simpast');
    sim.setAttribute('aria-labelledby','tituloSimpast');
    nodo(sim,'h4','EMPLAZAMIENTOS SIMPAST').id = 'tituloSimpast';
    const opcion = nodo(sim,'label');
    const resaltar = nodo(opcion,'input');
    resaltar.type = 'checkbox';
    resaltar.checked = true;
    nodo(opcion,'span','Resaltar candidatos');
    const clave = nodo(leyenda.parentElement,'div','★ Emplazamiento SIMPAST','simpast-clave');
    clave.hidden = true;
    const candidatos = new Map();

    function actualizarMarca(item) {
        const destacada = resaltar.checked && candidatos.has(item.codigo);
        item.marca.getElement()?.classList.toggle('simpast-marca',destacada);
        item.marca.setZIndexOffset(item === actual ? 2000 : destacada ? 1000 : 0);
    }
    function actualizarResaltado() {
        clave.hidden = !resaltar.checked || !mapa.hasLayer(capa);
        candidatos.forEach(actualizarMarca);
    }
    resaltar.onchange = actualizarResaltado;

    function accion(padre,texto,ejecutar,nombre) {
        const b = nodo(padre,'button',texto);
        b.type = 'button';
        if (nombre) b.setAttribute('aria-label',texto+' · '+nombre);
        b.onclick = () => {
            control.cerrar(true);
            deseleccionar();
            ejecutar();
        };
        return b;
    }
    const conjunto = accion(sim,'Encuadrar los tres',() => {
        const puntos = Array.from(candidatos.values(),item => item.marca.getLatLng());
        const margen = mapa.getSize().x <= 800 ? [82,104] : [64,80];
        mapa.fitBounds(puntos,{padding:margen,maxZoom:14,animate:false});
    });
    conjunto.disabled = true;
    const filas = nodo(sim,'div',null,'simpast-filas');
    nodo(sim,'small','Arce · Pendiente en revisión. Según SODES supera el límite propuesto.','simpast-aviso');
    const info = nodo(sim,'details');
    nodo(info,'summary','Criterios y discrepancias');
    nodo(info,'p','Tres perfiles SODES seleccionados como emplazamientos candidatos para un estudio de pastizales en el marco de SIMPAST, siguiendo criterios de uso del suelo, pendiente y gradiente altitudinal.');
    nodo(info,'p','Criterios propuestos en Candidate grassland locations · Pradera o pastizal, pendiente inferior al 10 % y altitud inferior a 1.300 m.');
    nodo(info,'p','Altitud y pendiente según el resumen del documento y las fichas SODES.');
    nodo(info,'p','Saqués · Resumen 1.140 m y 1 %. SODES 1.140 m y 0 %.');
    nodo(info,'p','Arce · Resumen 600 m y 5 %. SODES 700 m y 25 %. Su elegibilidad sigue sin confirmar.');
    nodo(info,'p','Mélida · Resumen y SODES coinciden en 330 m y 5 %.');

    function prepararCandidatos(items) {
        for (const codigo of emplazamientosSimpast) {
            const item = items.find(i => i.codigo === codigo);
            if (!item) continue;
            candidatos.set(codigo,item);
            const nombre = codigo+' — '+item.localidad;
            const fila = nodo(filas,'div',null,'simpast-fila');
            nodo(fila,'strong',nombre);
            accion(fila,'Centrar',() => {
                mapa.setView(item.marca.getLatLng(),15,{animate:false});
                item.marca.getElement()?.focus({preventScroll:true});
            },nombre);
            accion(fila,'Ficha',() => seleccionar(item),nombre);
            item.marca.on('add',() => actualizarMarca(item));
        }
        conjunto.disabled = candidatos.size !== emplazamientosSimpast.length;
    }

    function deseleccionar() {
        const habia = !!actual;
        if (actual) {
            actual.marca.getElement()?.classList.remove('sodes-activo');
            const anterior = actual;
            actual.popup.remove();
            actual = null;
            actualizarMarca(anterior);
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
        if (!mapa.hasLayer(capa)) capa.addTo(mapa);
        const { codigo, localidad, marca, popup } = item;
        actual = item;
        actualizarMarca(item);
        marca.getElement()?.classList.add('sodes-activo');
        const punto = marca.getLatLng();
        abrirFichaEntidad({ nombre: codigo + ' · ' + localidad, fuente: 'sodes' });
        panel.hidden = false;
        ficha.scrollTop = 0;
        nodo(panel, 'div', 'Calicatas · Perfiles SODES', 'sodes-origen');
        fichaCientifica(panel, item, privadas.get(codigo), punto);
        nodo(panel, 'h4', 'Localización');
        campos(panel, [['Latitud', punto.lat.toFixed(7) + '°'], ['Longitud', punto.lng.toFixed(7) + '°'],
            ['Sistema', 'EPSG:4326']]);
        if (punto.lng > 0) nodo(panel, 'p',
            'Al este del ámbito habitual del huso 30. Se conserva el sistema de origen.', 'sodes-aviso');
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
        const titulo = codigo + ' · ' + localidad +
            (emplazamientosSimpast.includes(codigo) ? ' · Emplazamiento SIMPAST' : '');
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
                prepararCandidatos(items);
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
            actualizarResaltado();
        } catch { capa.remove(); }
    });
    capa.on('remove', () => { clave.hidden = leyenda.hidden = true; deseleccionar(); });
    async function buscar(texto) {
        const q = normal(texto);
        const items = await cargar();
        return items.filter(i => normal(i.codigo).includes(q) || normal(i.localidad).includes(q))
            .map(i => ({ nombre: i.codigo + ' · ' + i.localidad, abrir: () => seleccionar(i) }));
    }
    const privadas = prepararRevision(cargar, deseleccionar);
    const codigoInicial = location.hash.match(/^#sodes=([A-Z]{1,2}\d{3})$/)?.[1];
    if (huellasPublicas.has(codigoInicial)) {
        cargar().then(items => {
            const item = items.find(i => i.codigo === codigoInicial);
            if (item && !actual) seleccionar(item);
        }).catch(() => { estado.textContent = 'No se pudo abrir el perfil SODES.'; });
    }
    return { buscar, deseleccionar };
}
