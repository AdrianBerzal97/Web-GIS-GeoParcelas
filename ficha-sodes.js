// Las fichas privadas solo se leen tras una selección explícita de archivos locales.
const etiquetas = {
    PROF_CODE:'Código de perfil', DB_PROF_ID_NB:'Identificador original', PROF_PROV_NB:'Número provincial',
    PROV_CODE:'Código de provincia', PROV_NAME:'Provincia', NB_OF_HORIZON:'Número de horizontes',
    PROF_ID_NB_REF:'Identificador en la referencia', MUN_NAME:'Municipio', LOCATION:'Descripción geográfica',
    MTN_SHEET:'Hoja MTN', X_UTM_ETRS:'Coordenada este UTM', Y_UTM_ETRS:'Coordenada norte UTM',
    LANDUSE:'Uso del suelo', SLOPE:'Pendiente', ALTITUDE:'Altitud', PROF_COMMENTS:'Observaciones del perfil',
    FAO74_NAME_ES:'Clasificación FAO74', FAO74_CODE:'Código FAO74', FAO74_NAME_EN:'Nombre FAO74 en inglés',
    USDA75_NAME:'Clasificación USDA75', USDA75_ORDER:'Orden USDA75', USDA75_SUBORDER:'Suborden USDA75',
    USDA75_GGROUP:'Gran grupo USDA75', HOR_ID_NB:'Identificador original del horizonte',
    HOR_CODE:'Código del horizonte', HOR_NAME:'Designación', HOR_ORDER_NB:'Orden del horizonte',
    M_DEPTH_UPP:'Profundidad superior', M_THICKNESS:'Espesor', M_COLOUR:'Color registrado',
    M_BOUNDARY:'Límite del horizonte', M_TEXTURE:'Textura', M_STRUCT:'Estructura', M_Structure:'Código de estructura',
    M_CONSIST:'Consistencia', M_ROOTS:'Raíces', M_INFILT:'Infiltración', HOR_COMMENTS:'Observaciones',
    A_PH:'pH', A_EC:'Conductividad eléctrica del extracto de saturación', A_CACO3:'Carbonato cálcico', A_BDENSITY:'Densidad aparente',
    A_COARSEEL:'Elementos gruesos (> 2 mm)', A_COARSE_SAND:'Arena gruesa', A_FINE_SAND:'Arena fina',
    A_SAND_TOT:'Arena total', A_SILT:'Limo', A_CLAY:'Arcilla', 'A_C/N':'Relación carbono/nitrógeno',
    A_OM:'Materia orgánica', A_EXCH_CA:'Calcio de intercambio', A_EXCH_MG:'Magnesio de intercambio',
    A_EXCH_NA:'Sodio de intercambio', A_EXCH_K:'Potasio de intercambio', A_SUM_BASES_S:'Suma de bases',
    A_CEC:'Capacidad de intercambio catiónico', A_BASE_SAT_V:'Saturación de bases',
    HARMONI_CODES:'Código de armonización', HARMONI_DESCRIPTION:'Descripción de armonización',
    REFERENCE:'Referencia original', REF_CODE:'Código de referencia', REF_SOURCE_TXT:'Fuente bibliográfica',
    'ISO 3166-2_ES':'Identificador territorial ISO 3166-2'
};
const grupos = [
    ['Identificación y profundidad', ['HOR_CODE','HOR_NAME','HOR_ORDER_NB','M_DEPTH_UPP','M_THICKNESS','HOR_ID_NB','PROF_CODE']],
    ['Morfología', ['M_COLOUR','M_BOUNDARY','M_TEXTURE','M_STRUCT','M_CONSIST','M_ROOTS']],
    ['Propiedades físicas', ['A_BDENSITY','A_COARSEEL','A_COARSE_SAND','A_FINE_SAND','A_SAND_TOT','A_SILT','A_CLAY']],
    ['Propiedades químicas', ['A_PH','A_EC','A_CACO3','A_C/N','A_OM','A_EXCH_CA','A_EXCH_MG','A_EXCH_NA',
        'A_EXCH_K','A_SUM_BASES_S','A_CEC','A_BASE_SAT_V']],
    ['Otras mediciones', ['M_INFILT']],
    ['Observaciones', ['HOR_COMMENTS']]
];
const catalogos = {M_COLOUR:'M_COLOUR', M_BOUNDARY:'M_BOUNDARY', M_TEXTURE:'M_TEXTURE',
    M_STRUCT:'M_STRUCTURE', M_CONSIST:'M_CONSIST', M_ROOTS:'M_ROOTS', HARMONI_CODES:'HARMONI DESCRIP',
    FAO74_CODE:'FAO74 LEGEND', PROV_CODE:'PROV_CODE'};
const simples = new Set(['Localidad','Latitud','Longitud','Sistema','Procedencia']);
// Tabla 4 del manual. Los calificadores de horizonte permanecen en el texto original.
const armonizacion = {
    A:'Designación normalizada', B:'Densidad aparente estimada', C:'Ca de intercambio revisado',
    D:'Capacidad de intercambio catiónico estimada', E:'Saturación de bases estimada',
    F:'Suma de bases estimada', G:'C/N estimado', H:'Materia orgánica estimada',
    I:'Textura normalizada', J:'Textura determinada', K:'Suelo salino',
    L:'Distribución granulométrica revisada', M:'pH estimado'
};
const texto = v => v == null || String(v).trim() === '' ? 'Sin dato' : String(v);

function el(padre, tipo, valor, clase) {
    const n = document.createElement(tipo);
    if (valor != null) n.textContent = valor;
    if (clase) n.className = clase;
    padre.append(n);
    return n;
}

function campos(padre, registro, claves, ficha, revisar = false) {
    const dl = el(padre, 'dl', '', 'suelo-datos');
    for (const k of claves) {
        const fila = el(dl, 'div');
        const simple = simples.has(k);
        const descripcion = /^(Colour|Boundary|Texture|Struct|Consist|Roots) de(?:s)?crip_(ES|EN)$/.exec(k);
        const nombre = etiquetas[k] || (descripcion && 'Descripción en ' + (descripcion[2]==='ES'?'español':'inglés'));
        const termino = el(fila, 'dt', simple ? k : nombre || k);
        if (nombre) el(termino, 'code', '(' + k + ')');
        const v = texto(registro[k]);
        const vacio = v === 'Sin dato';
        const valor = el(fila, 'dd', null, vacio ? 'suelo-nulo' : '');
        el(valor, 'span', v);
        const unidad = ficha?.unidades?.[k];
        if (unidad) el(valor,'small',unidad);
        else if (ficha?.fuente && (k.startsWith('A_') || ['M_DEPTH_UPP','M_THICKNESS','M_INFILT','SLOPE','ALTITUDE'].includes(k)))
            el(valor,'small','Unidad no documentada');
        if (vacio) continue;
        const tabla = catalogos[k];
        if (!simple && !nombre) {
            el(valor, 'small', 'Descripción pendiente de interpretación');
        } else if (tabla && !ficha?.catalogos.some(c => c.tabla === tabla && c.codigo === v && c.atributos)) {
            el(valor, 'small', 'Código sin interpretar');
        } else if (revisar && ['M_DEPTH_UPP','M_THICKNESS'].includes(k)) {
            el(valor, 'small', 'Intervalo por validar');
        } else if (!ficha?.fuente && ['SLOPE','ALTITUDE'].includes(k)) {
            el(valor, 'small', 'Unidad sin confirmar');
        }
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

// Comparar decimales originales sin redondear una discontinuidad para ajustar la escala.
function unidades(v) {
    const [base, exponente = '0'] = String(v).split('e');
    const [entero, fraccion = ''] = base.split('.');
    return { n: BigInt(entero + fraccion), escala: fraccion.length - Number(exponente) };
}

function intervalos(hs) {
    if (hs.length < 2 || hs.some(h => !Number.isFinite(h.M_DEPTH_UPP) || h.M_DEPTH_UPP < 0 ||
        !Number.isFinite(h.M_THICKNESS) || h.M_THICKNESS <= 0)) return null;
    const pares = hs.map(h => [unidades(h.M_DEPTH_UPP), unidades(h.M_THICKNESS)]);
    const escala = Math.max(0, ...pares.flat().map(d => d.escala));
    const entero = d => d.n * 10n ** BigInt(escala - d.escala);
    const tramos = [];
    let fin;
    for (const [x, e] of pares) {
        const inicio = entero(x);
        if (fin !== undefined && inicio !== fin) return null;
        fin = inicio + entero(e);
        const inferior = Number(fin + 'e-' + escala);
        if (!Number.isFinite(inferior)) return null;
        tramos.push({ fin: inferior });
    }
    return tramos;
}

function boton(padre, clase, etiqueta) {
    const b = el(padre, 'button', null, clase);
    b.type = 'button';
    b.setAttribute('aria-label', etiqueta);
    return b;
}

function perfilVertical(lateral, hs, tramos, unidad) {
    el(lateral, 'h3', 'Representación vertical');
    el(lateral, 'p', tramos ? 'Escala relativa al espesor' : 'Secuencia sin escala', 'suelo-modo');
    if (!tramos) el(lateral, 'p',
        'Representación esquemática: las profundidades o los espesores requieren revisión.', 'suelo-alerta');
    const grafico = el(lateral, 'div', '', 'suelo-grafico');
    const barra = el(grafico, 'div', '', tramos ? 'suelo-barra' : 'suelo-secuencia');
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 100 100');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('aria-hidden', 'true');
    grafico.append(svg);
    const indice = el(grafico, 'div', '', 'suelo-indice');
    const total = tramos ? hs.reduce((s,h) => s + h.M_THICKNESS, 0) : hs.length;
    let inicio = 0;
    const controles = hs.map((h,i) => {
        const peso = tramos ? h.M_THICKNESS : 1;
        const altura = peso / total * 100;
        const superior = inicio / total * 100;
        const centro = superior + altura / 2;
        const destino = 100 * (i + 0.5) / hs.length;
        const nombre = texto(h.HOR_NAME);
        const intervalo = tramos ? h.M_DEPTH_UPP + ' – ' + tramos[i].fin :
            'Inicio: ' + texto(h.M_DEPTH_UPP) + ' · Espesor: ' + texto(h.M_THICKNESS);
        const etiqueta = 'Horizonte ' + h.HOR_ORDER_NB + ' · ' + nombre + ' · ' + intervalo;
        const segmento = boton(barra, 'suelo-tramo', etiqueta);
        segmento.style.top = superior + '%';
        segmento.style.height = altura + '%';
        // El rótulo ofrece el mismo control incluso para segmentos subpíxel.
        segmento.tabIndex = -1;
        segmento.title = etiqueta;
        inicio += peso;
        const linea = document.createElementNS(ns, 'path');
        linea.setAttribute('d', 'M0 ' + centro + ' C40 ' + centro + ' 60 ' + destino + ' 100 ' + destino);
        linea.setAttribute('vector-effect', 'non-scaling-stroke');
        svg.append(linea);
        const rotulo = boton(indice, 'suelo-rotulo', etiqueta);
        el(rotulo, 'strong', h.HOR_ORDER_NB + ' · ' + nombre);
        el(rotulo, 'span', intervalo);
        if (tramos) el(rotulo, 'small', 'Espesor · ' + h.M_THICKNESS);
        for (const b of [segmento,rotulo]) {
            b.setAttribute('aria-controls', 'suelo-h-' + i);
            b.setAttribute('aria-expanded', 'false');
            b.setAttribute('aria-pressed', 'false');
        }
        return { segmento, rotulo, linea };
    });
    el(lateral, 'p', (tramos ? 'Límite inferior calculado con profundidad superior y espesor. ' : '') +
        unidad + '. Colores decorativos, sin significado edafológico.', 'suelo-nota');
    el(lateral,'p','Usa ↑ y ↓ para recorrer las etiquetas e Intro para ver los datos.');
    return controles;
}

function enlazar(controles, bloques, lateral) {
    let activo = -1;
    const estado = el(lateral, 'p', 'Elige un horizonte para consultar sus propiedades.', 'suelo-estado');
    estado.setAttribute('role','status');
    function marcar(indice) {
        activo = indice;
        controles.forEach(({ segmento, rotulo, linea }, i) => {
            const seleccionado = i === indice;
            for (const b of [segmento,rotulo]) {
                b.setAttribute('aria-pressed', String(seleccionado));
                b.setAttribute('aria-expanded', String(bloques[i].open));
            }
            linea.classList.toggle('suelo-marcado', seleccionado);
            bloques[i].classList.toggle('suelo-marcado', seleccionado);
        });
        estado.textContent = indice < 0 ? 'Elige un horizonte para consultar sus propiedades.' :
            'Seleccionado: ' + controles[indice].rotulo.querySelector('strong').textContent;
    }
    function abrir(i) {
        const bloque = bloques[i];
        bloque.open = true;
        marcar(i);
        bloque.querySelector('summary').focus({preventScroll:true});
        bloque.scrollIntoView({block:'start',inline:'nearest'});
    }
    bloques.forEach((bloque,i) => {
        const { segmento, rotulo } = controles[i];
        const resumen = bloque.querySelector('summary');
        segmento.onclick = rotulo.onclick = () => abrir(i);
        for (const control of [rotulo, resumen]) {
            control.onkeydown = e => {
                if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
                const ultimo = bloques.length - 1;
                const destino = {ArrowUp:Math.max(0,i-1), ArrowDown:Math.min(ultimo,i+1),
                    Home:0, End:ultimo}[e.key];
                if (!Number.isInteger(destino)) return;
                e.preventDefault();
                const siguiente = control === rotulo ? controles[destino].rotulo :
                    bloques[destino].querySelector('summary');
                siguiente.focus();
            };
        }
        bloque.ontoggle = () => {
            if (bloque.open) marcar(i);
            else marcar(activo === i ? bloques.findIndex(b => b.open) : activo);
        };
        const nav = el(bloque,'div','','suelo-nav');
        resumen.after(nav);
        for (const [destino, nombre] of [[i-1,'Anterior'],[i+1,'Siguiente']]) {
            const paso = boton(nav,'suelo-paso',nombre + ' horizonte');
            paso.textContent = nombre;
            paso.disabled = !bloques[destino];
            paso.onclick = () => abrir(destino);
        }
        const regresar = () => { marcar(i); rotulo.focus(); rotulo.scrollIntoView({block:'center'}); };
        const grafico = boton(nav,'suelo-paso','Volver al gráfico');
        grafico.textContent = 'Gráfico';
        grafico.onclick = regresar;
        const volver = boton(bloque, 'suelo-volver', 'Volver al perfil vertical');
        volver.textContent = '↑ Volver al perfil vertical';
        volver.onclick = regresar;
    });
}

function codigoVegetacion(valor) {
    if (typeof valor !== 'string') throw Error();
    const codigo = valor.trim().toUpperCase();
    if (!/^[A-Z]{1,2}\d{3}$/.test(codigo)) throw Error();
    return codigo;
}

async function inventarios(valor) {
    const codigo = codigoVegetacion(valor);
    const url = new URL('./datos/vegetacion/especies_localidades.json', import.meta.url);
    const respuesta = await fetch(url, {cache:'no-cache'});
    if (!respuesta.ok) throw Error();
    const {registros} = await respuesta.json();
    if (!Array.isArray(registros)) throw Error();
    const filas = [];
    for (const r of registros) {
        if (!Array.isArray(r.codigos) || !Array.isArray(r.contextoLocalidad)) throw Error();
        const asociado = r.codigos.map(codigoVegetacion).includes(codigo);
        const contexto = r.contextoLocalidad.map(codigoVegetacion).includes(codigo);
        if (asociado || contexto) filas.push({registro:r, contexto});
    }
    return filas;
}

function consultaVegetal(principal, ficha) {
    const zona = el(principal,'div','','suelo-vegetacion');
    const etiqueta = 'Consultar especies vegetales';
    const abrir = boton(zona,'',etiqueta);
    abrir.textContent = etiqueta;
    const panel = el(zona,'section');
    panel.id = 'especiesSuelo';
    panel.hidden = true;
    abrir.setAttribute('aria-controls',panel.id);
    abrir.setAttribute('aria-expanded','false');
    const titulo = el(panel,'h3','Especies vegetales · '+ficha.localidad);
    titulo.tabIndex = -1;
    const contenido = el(panel,'div');
    contenido.setAttribute('aria-live','polite');
    const volver = boton(panel,'','Volver a la ficha edafológica');
    volver.textContent = 'Volver a la ficha edafológica';
    function cerrar() {
        panel.hidden = true;
        abrir.setAttribute('aria-expanded','false');
        abrir.focus();
    }
    volver.onclick = cerrar;
    abrir.onclick = async () => {
        if (!panel.hidden) return cerrar();
        panel.hidden = false;
        abrir.setAttribute('aria-expanded','true');
        titulo.focus();
        contenido.textContent = 'Consultando…';
        try {
            const filas = await inventarios(ficha.codigo);
            contenido.replaceChildren();
            if (!filas.length) {
                contenido.textContent = 'No hay información de especies asociada a este perfil.';
                return;
            }
            el(contenido,'p','Las especies se atribuyen a la localidad o al grupo indicado en el documento. No se confirma su presencia en la coordenada exacta de esta calicata.','suelo-alerta');
            for (const {registro:r, contexto} of filas) {
                el(contenido,'h4',[r.localidad,r.grupo].filter(Boolean).join(' · '));
                if (contexto) el(contenido,'p','Grupo sin asignar a este perfil. Se muestra solo como contexto de la localidad.','suelo-alerta');
                const lista = el(contenido,'dl','','suelo-datos');
                for (const [nombre,prefijo] of [['Gramíneas','G'],['Leguminosas','L']]) {
                    const fila = el(lista,'div');
                    el(fila,'dt',nombre);
                    const valores = el(fila,'dd');
                    for (const clave of [prefijo+'1',prefijo+'2']) {
                        const linea = el(valores,'div',clave+' · ');
                        const nombre = r.nombresCompletos?.[clave];
                        el(linea,'i',nombre || r[clave] || 'Sin dato');
                        if (nombre && r[clave] && nombre !== r[clave])
                            el(linea,'small','Original: '+r[clave]);
                    }
                }
                el(contenido,'p','Fuente de vegetación · '+r.fuente+' · Alcance de la asociación · '+r.precision);
                if (r.notas) el(contenido,'p',r.notas);
            }
            el(contenido,'p','1 indica la especie principal y 2 la secundaria. El orden no expresa porcentajes.');
        } catch {
            contenido.textContent = 'No se pudo cargar o validar el inventario de especies. Cierra la sección y vuelve a intentarlo.';
        }
    };
}

export function mostrarFicha(f, punto) {
    document.querySelector('.suelo-dialogo')?.remove();
    const modal = el(document.fullscreenElement || document.body, 'dialog', '', 'suelo-dialogo');
    modal.setAttribute('aria-labelledby','tituloSuelo');
    modal.addEventListener('close', () => modal.remove(), {once:true});
    const cab = el(modal,'header');
    const titulo = el(cab,'div');
    el(titulo,'small',f.fuente ? 'SODES   /   FICHA CIENTÍFICA' : 'SODES   /   REVISIÓN PRIVADA');
    el(titulo,'h2',f.codigo+' · '+f.localidad).id = 'tituloSuelo';
    const cerrar = boton(cab, 'suelo-cerrar', 'Cerrar ficha');
    cerrar.textContent = 'Cerrar ×';
    cerrar.onclick = () => modal.close();
    const cuerpo = el(modal,'div','','suelo-cuerpo');
    const lateral = el(cuerpo,'aside','','suelo-lateral');
    const hs = f.horizontes;
    const tramos = intervalos(hs);
    const unidad = f.unidades?.M_DEPTH_UPP && f.unidades.M_DEPTH_UPP === f.unidades.M_THICKNESS ?
        f.unidades.M_THICKNESS : 'Unidad no documentada';
    const controles = perfilVertical(lateral, hs, tramos, unidad);
    if (f.fuente && f.codigo === 'HU018' && !tramos)
        el(lateral,'p','Discontinuidad de profundidades entre horizontes. Se mantiene el orden original.', 'suelo-alerta');
    const principal = el(cuerpo,'div','','suelo-principal');
    principal.tabIndex = 0;
    principal.setAttribute('role','region');
    principal.setAttribute('aria-label','Información científica del perfil');
    consultaVegetal(principal,f);
    const provincia = f.catalogos.find(c => c.tabla === 'PROV_CODE' && c.codigo === f.perfil.PROV_CODE);
    el(principal,'h3','Identificación del perfil');
    campos(principal,{...f.perfil, Localidad:f.localidad, PROV_NAME:provincia?.atributos?.PROV_NAME},
        ['PROF_CODE','Localidad','PROV_NAME','PROV_CODE','NB_OF_HORIZON','DB_PROF_ID_NB','PROF_PROV_NB','PROF_ID_NB_REF'],f);
    el(principal,'h3','Localización');
    campos(principal,{...f.perfil, Latitud:punto.lat, Longitud:punto.lng, Sistema:'EPSG:4326'},
        ['Latitud','Longitud','Sistema','MUN_NAME','LOCATION','MTN_SHEET'],f);
    el(principal,'h4','ETRS89 / UTM 30N · EPSG:25830 · metros');
    campos(principal,f.perfil,['X_UTM_ETRS','Y_UTM_ETRS'],f);
    if (punto.lng > 0) el(principal,'p','Al este del ámbito habitual del huso 30. Se mantiene el origen.', 'suelo-alerta');
    el(principal,'h3','Clasificación edafológica');
    campos(principal,f.perfil,['FAO74_CODE','FAO74_NAME_ES','USDA75_NAME',
        'USDA75_ORDER','USDA75_SUBORDER','USDA75_GGROUP'],f);
    el(principal,'h3','Descripción general');
    campos(principal,f.perfil,['LANDUSE','ALTITUDE','SLOPE','PROF_COMMENTS'],f);
    el(principal,'h3','Horizontes y morfología · '+hs.length);
    if (f.fuente) {
        el(principal,'p','Unidades del diccionario SODES. Puede haber estimaciones y armonizaciones. Consulta las observaciones y la tabla 4 del manual. Los métodos individuales no están confirmados.');
        campos(principal,f.armonizacion,['HARMONI_CODES'],f);
        const codigos = f.armonizacion.HARMONI_CODES?.match(/\b[A-M]\b/g) || [];
        if (codigos.length) {
            const leyenda = el(principal,'details');
            el(leyenda,'summary','Armonización del perfil · tabla 4');
            el(leyenda,'p','Respeta las restricciones de horizonte indicadas en el código original.');
            for (const k of new Set(codigos)) el(leyenda,'p',k+' · '+armonizacion[k]);
        }
        if (/\bppm\b/i.test(f.perfil.PROF_COMMENTS)) el(principal,'p',
            'La fuente expresa los cationes en ppm. Se muestran las unidades armonizadas del diccionario SODES. No se ha comprobado la conversión de cada valor.', 'suelo-alerta');
    } else el(principal,'p','Valores originales. Las unidades y los métodos analíticos están pendientes de confirmación.');
    const bloques = hs.map((h,i) => {
        const bloque = el(principal,'details','','suelo-horizonte');
        bloque.id = 'suelo-h-' + i;
        const resumen = el(bloque,'summary');
        el(resumen,'strong',h.HOR_ORDER_NB+' · '+texto(h.HOR_NAME));
        el(resumen,'span',h.HOR_CODE);
        for (const [titulo,claves] of grupos) {
            const grupo = el(bloque,'details');
            grupo.open = true;
            el(grupo,'summary',titulo);
            campos(grupo,h,claves,f,!tramos);
            if (tramos && claves.includes('M_DEPTH_UPP')) {
                el(grupo,'p','Profundidad inferior calculada: ' + tramos[i].fin + ' · ' + unidad);
            }
        }
        return bloque;
    });
    enlazar(controles,bloques,lateral);
    el(principal,'h3','Referencias y procedencia');
    if (f.fuente && f.perfil.REFERENCE?.split(',')[0] !== f.referencia.REF_CODE)
        el(principal,'p','La referencia del perfil y el código bibliográfico no coinciden. Se conservan ambos.', 'suelo-alerta');
    campos(principal,{...f.perfil,...f.referencia,...f.armonizacion, Procedencia:f.fuente ? 'SODES · Zenodo (2020)' : f.sintetica === true ?
        'Simulación sin datos reales' : 'SODES · PostgreSQL local'},
        ['Procedencia','REFERENCE','REF_CODE','HARMONI_CODES'],f);
    for (const c of f.catalogos) {
        const bloque = el(principal,'details');
        el(bloque,'summary',(c.tabla === 'REFERENCE SOURCE' ? 'Fuente bibliográfica' : c.tabla)+' · '+c.codigo);
        if (c.atributos) campos(bloque,c.atributos,Object.keys(c.atributos),f);
        else el(bloque,'p','Sin coincidencia literal en el catálogo.');
    }
    if (f.fuente) {
        el(principal,'h3','Fuente y licencia');
        el(principal,'p',f.fuente.cita);
        el(principal,'p',f.fuente.cambios);
        for (const [nombre,url] of [['Zenodo · DOI 10.5281/zenodo.5094759','https://doi.org/10.5281/zenodo.5094759'],
            ['Manual técnico SODES','https://doi.org/10.5281/zenodo.5094729'],
            ['Creative Commons Attribution 4.0 International · CC BY 4.0','https://creativecommons.org/licenses/by/4.0/']]) {
            el(el(principal,'p'),'a',nombre).href = url;
        }
    } else el(principal,'p','Revisión privada. Sin permiso de redistribución.');
    modal.showModal();
}
