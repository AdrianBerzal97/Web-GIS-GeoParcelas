// Las fichas privadas solo se leen tras una selección explícita de archivos locales.
const grupos = [
    ['Profundidad y morfología', ['M_DEPTH_UPP','M_THICKNESS','M_COLOUR','M_BOUNDARY','M_TEXTURE',
        'M_STRUCT','M_CONSIST','M_ROOTS','M_INFILT']],
    ['Propiedades físicas', ['A_BDENSITY','A_COARSEEL','A_COARSE_SAND','A_FINE_SAND','A_SAND_TOT','A_SILT','A_CLAY']],
    ['Propiedades químicas', ['A_PH','A_EC','A_CACO3','A_C/N','A_OM','A_EXCH_CA','A_EXCH_MG','A_EXCH_NA',
        'A_EXCH_K','A_SUM_BASES_S','A_CEC','A_BASE_SAT_V']],
    ['Identificadores y observaciones', ['HOR_ID_NB','HOR_CODE','PROF_CODE','HOR_ORDER_NB','HOR_NAME','HOR_COMMENTS']]
];
const texto = v => v == null || String(v).trim() === '' ? 'Sin dato' : String(v);

function el(padre, tipo, valor, clase) {
    const n = document.createElement(tipo);
    if (valor != null) n.textContent = valor;
    if (clase) n.className = clase;
    padre.append(n);
    return n;
}

function campos(padre, registro, claves) {
    const dl = el(padre, 'dl', '', 'suelo-datos');
    for (const k of claves) {
        const fila = el(dl, 'div');
        el(fila, 'dt', k);
        const v = texto(registro[k]);
        el(fila, 'dd', v, v === 'Sin dato' ? 'suelo-nulo' : '');
    }
}

function seguro(f, codigo, item, cantidad) {
    const hs = f.horizontes;
    return f.codigo === codigo && f.localidad === item.localidad && f.perfil.PROF_CODE === codigo &&
        f.armonizacion.PROF_CODE === codigo && f.referencia.PROF_CODE === codigo &&
        Array.isArray(f.catalogos) && Array.isArray(hs) && hs.length === cantidad &&
        cantidad === f.perfil.NB_OF_HORIZON && new Set(hs.map(h => h.HOR_CODE)).size === cantidad &&
        hs.every((h,i) => h.PROF_CODE === codigo && h.HOR_CODE && Number.isInteger(Number(h.HOR_ORDER_NB)) &&
            (!i || Number(h.HOR_ORDER_NB) > Number(hs[i-1].HOR_ORDER_NB)));
}

export function prepararRevision(cargar, limpiar) {
    const fichas = new Map();
    if (location.origin !== 'http://127.0.0.1:8010' || location.hash !== '#sodes-local') return fichas;
    const caja = document.createElement('section');
    caja.className = 'suelo-local';
    document.getElementById('mapa').before(caja);
    el(caja, 'strong', 'SODES · Revisión privada');
    const label = el(caja, 'label', 'Seleccionar fichas_generadas');
    const entrada = el(label, 'input');
    entrada.type = 'file';
    entrada.multiple = true;
    entrada.setAttribute('webkitdirectory', '');
    const estado = el(caja, 'span', 'Selecciona solo la subcarpeta de fichas, sin la base de origen.');
    estado.setAttribute('role','status');
    const salir = el(caja, 'button', 'Cerrar sesión privada');
    salir.type = 'button';
    salir.disabled = true;
    salir.onclick = () => {
        document.querySelector('.suelo-dialogo')?.close();
        limpiar();
        fichas.clear();
        entrada.value = '';
        estado.textContent = 'Sesión privada cerrada.';
        salir.disabled = true;
    };
    entrada.onchange = async () => {
        const archivos = new Map(Array.from(entrada.files, f => [f.webkitRelativePath, f]));
        const archivo = nombre => archivos.get('fichas_generadas/' + nombre);
        salir.onclick();
        entrada.disabled = true;
        try {
            const indice = JSON.parse(await archivo('manifiesto.json').text());
            const items = await cargar();
            const lote = new Map();
            let total = 0;
            if (indice.length !== 50) throw Error();
            for (const m of indice) {
                const item = items.find(i => i.codigo === m.codigo);
                if (!item || lote.has(m.codigo)) throw Error();
                const bytes = await archivo(m.codigo + '.json').arrayBuffer();
                const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
                if (Array.from(hash, b => b.toString(16).padStart(2,'0')).join('') !== m.sha256) throw Error();
                const f = JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
                if (!seguro(f,m.codigo,item,m.horizontes)) throw Error();
                total += m.horizontes;
                lote.set(m.codigo,f);
            }
            if (total !== 165) throw Error();
            lote.forEach((v,k) => fichas.set(k,v));
            estado.textContent = '50 fichas · 165 horizontes. Busca un código o pulsa una calicata.';
            salir.disabled = false;
        } catch {
            estado.textContent = 'No se cargaron fichas. Revisa la carpeta, los códigos y el manifiesto.';
        } finally { entrada.disabled = false; }
    };
    return fichas;
}

function intervalos(hs) {
    if (hs.length < 2) return null;
    const tramos = [];
    for (const h of hs) {
        const x = h.M_DEPTH_UPP, e = h.M_THICKNESS;
        if (!Number.isFinite(x) || !Number.isFinite(e) || x < 0 || e <= 0 ||
            (tramos.length && Math.abs(tramos.at(-1).fin - x) > 1e-10)) return null;
        tramos.push({inicio:x, espesor:e, fin:Number((x+e).toPrecision(15))});
    }
    return tramos;
}

export function mostrarFicha(f, punto) {
    document.querySelector('.suelo-dialogo')?.remove();
    const modal = el(document.fullscreenElement || document.body, 'dialog', '', 'suelo-dialogo');
    modal.setAttribute('aria-labelledby','tituloSuelo');
    modal.addEventListener('close', () => modal.remove(), {once:true});
    const cab = el(modal,'header');
    const titulo = el(cab,'div');
    el(titulo,'small','SODES   /   REVISIÓN PRIVADA');
    el(titulo,'h2',f.codigo+' · '+f.localidad).id = 'tituloSuelo';
    const cerrar = el(cab,'button','Cerrar ×');
    cerrar.type = 'button';
    cerrar.onclick = () => modal.close();
    const cuerpo = el(modal,'div','','suelo-cuerpo');
    const lateral = el(cuerpo,'div','','suelo-lateral');
    const hs = f.horizontes;
    const tramos = intervalos(hs);
    el(lateral,'h3','Perfil vertical');
    el(lateral,'p',hs.length+' horizontes · Orden de origen');
    const barra = el(lateral,'div','',tramos ? 'suelo-barra' : 'suelo-secuencia');
    const indice = tramos ? el(lateral,'div','','suelo-indice') : null;
    const botones = hs.map((h,i) => {
        const b = el(barra,'button');
        b.type = 'button';
        if (tramos) {
            b.style.flexGrow = String(tramos[i].espesor);
            b.title = texto(h.HOR_NAME)+' · '+tramos[i].inicio+' – '+tramos[i].fin;
        }
        b.setAttribute('aria-label','Abrir horizonte '+h.HOR_CODE);
        const etiqueta = h.HOR_ORDER_NB+' · '+texto(h.HOR_NAME);
        if (tramos) {
            const proporcion = tramos[i].espesor / (tramos.at(-1).fin - tramos[0].inicio);
            if (proporcion >= 0.1) el(b,'strong',etiqueta);
            const enlace = el(indice,'button');
            enlace.type = 'button';
            el(enlace,'span',etiqueta);
            el(enlace,'span',tramos[i].inicio+' – '+tramos[i].fin);
            enlace.onclick = () => b.click();
        } else el(b,'strong',etiqueta);
        return b;
    });
    el(lateral,'p',tramos ?
        'Escala relativa. Límite inferior calculado como inicio + espesor. Unidad sin confirmar. Colores decorativos.' :
        'Lista sin escala. Faltan intervalos completos o las profundidades no son continuas.');
    const principal = el(cuerpo,'div','','suelo-principal');
    el(principal,'h3','Identificación');
    campos(principal,f.perfil,['PROF_CODE','DB_PROF_ID_NB','PROV_CODE','PROF_PROV_NB','PROF_ID_NB_REF','NB_OF_HORIZON']);
    el(principal,'h3','Localización');
    campos(principal,{'Localidad':f.localidad,'Latitud':punto.lat,'Longitud':punto.lng,'Sistema':'EPSG:4326'},
        ['Localidad','Latitud','Longitud','Sistema']);
    if (punto.lng>0) el(principal,'p','Al este del ámbito habitual del huso 30. Se mantiene el origen.');
    campos(principal,f.perfil,['MUN_NAME','LOCATION','MTN_SHEET','X_UTM_ETRS','Y_UTM_ETRS']);
    el(principal,'h3','Descripción del perfil');
    campos(principal,f.perfil,['LANDUSE','SLOPE','ALTITUDE','FAO74_CODE','FAO74_NAME_ES','USDA75_NAME',
        'USDA75_ORDER','USDA75_SUBORDER','USDA75_GGROUP','PROF_COMMENTS']);
    el(principal,'h3','Horizontes');
    el(principal,'p','Datos originales. Las unidades y los métodos analíticos no están confirmados.');
    hs.forEach((h,i) => {
        const bloque = el(principal,'details','','suelo-horizonte');
        el(bloque,'summary',h.HOR_ORDER_NB+' · '+texto(h.HOR_NAME)+'   /   '+h.HOR_CODE);
        for (const [titulo,claves] of grupos) {
            el(bloque,'h4',titulo);
            campos(bloque,h,claves);
        }
        botones[i].onclick = () => {
            bloque.open = true;
            bloque.scrollIntoView({block:'start'});
            bloque.querySelector('summary').focus({preventScroll:true});
        };
        bloque.ontoggle = () => botones[i].setAttribute('aria-expanded',String(bloque.open));
    });
    el(principal,'h3','Referencias y procedencia');
    el(principal,'p','SODES · Copia local de PostgreSQL. Revisión privada, sin permiso de redistribución.');
    campos(principal,f.perfil,['REFERENCE']);
    campos(principal,f.referencia,['REF_CODE']);
    campos(principal,f.armonizacion,['HARMONI_CODES']);
    for (const c of f.catalogos) {
        const bloque = el(principal,'details');
        el(bloque,'summary',c.tabla+' · '+c.codigo);
        if (c.atributos) campos(bloque,c.atributos,Object.keys(c.atributos));
        else el(bloque,'p','Sin coincidencia literal en el catálogo.');
    }
    modal.showModal();
}
