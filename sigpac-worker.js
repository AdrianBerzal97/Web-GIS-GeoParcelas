const datosProvincia = new Map();
const maxRecintos = 1200;
const maxVertices = 160000;

function prepararRecinto(feature, provincia) {
    const { geometry, properties } = feature;
    if (feature.type !== 'Feature' || !properties || !['Polygon', 'MultiPolygon'].includes(geometry?.type)) {
        throw new Error('El archivo contiene un recinto sin geometría poligonal o atributos.');
    }
    const poligonos = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
    // OBJECTID 1 incluye una componente de área nula con solo dos posiciones distintas.
    const validos = provincia === 'caceres' && properties.OBJECTID === 1 && geometry.type === 'MultiPolygon'
        ? poligonos.filter(anillos => anillos.length !== 1 || new Set(anillos[0].map(p => p.join(','))).size >= 3)
        : poligonos;
    let oeste = 180, sur = 90, este = -180, norte = -90, vertices = 0;
    for (const anillos of validos) {
        if (!anillos.length) throw new Error('Hay un polígono sin anillos.');
        for (const anillo of anillos) {
            if (anillo.length < 4 || anillo[0][0] !== anillo.at(-1)[0] || anillo[0][1] !== anillo.at(-1)[1]) {
                throw new Error('Hay un anillo poligonal sin cerrar.');
            }
            vertices += anillo.length;
            for (const [lon, lat] of anillo) {
                if (!Number.isFinite(lon) || !Number.isFinite(lat) || Math.abs(lon) > 180 || Math.abs(lat) > 90) {
                    throw new Error('Hay coordenadas fuera de EPSG:4326.');
                }
                oeste = Math.min(oeste, lon);
                este = Math.max(este, lon);
                sur = Math.min(sur, lat);
                norte = Math.max(norte, lat);
            }
        }
    }
    if (!vertices) throw new Error('Hay un recinto sin superficie representable.');
    const recinto = validos.length === poligonos.length ? feature : {
        ...feature, geometry: { type: 'MultiPolygon', coordinates: validos }
    };
    return { recinto, oeste, sur, este, norte, vertices };
}

async function cargar(provincia, url) {
    const respuesta = await fetch(url);
    if (respuesta.status === 404) throw new Error('El archivo no está incluido en esta instalación.');
    if (!respuesta.ok) throw new Error('HTTP ' + respuesta.status + ' al abrir el GeoJSON.');
    const datos = await respuesta.json();
    if (datos?.type !== 'FeatureCollection' || datos.crs || !Array.isArray(datos.features) || !datos.features.length) {
        throw new Error('Se esperaba una colección GeoJSON en EPSG:4326.');
    }
    return datos.features.map(feature => prepararRecinto(feature, provincia));
}

function buscarVista(recintos, [oeste, sur, este, norte], gradosPorPixel, conocidos) {
    const incluidos = new Set(conocidos);
    const candidatos = [];
    let vertices = 0;
    for (const [id, r] of recintos.entries()) {
        if (r.oeste > este || r.este < oeste || r.sur > norte || r.norte < sur) continue;
        candidatos.push({ id, tamano: Math.max(r.este - r.oeste, r.norte - r.sur), ...r });
        vertices += r.vertices;
    }
    let visibles = candidatos;
    if (candidatos.length > maxRecintos || vertices > maxVertices) {
        candidatos.sort((a, b) => b.tamano - a.tamano || a.id - b.id);
        visibles = [];
        let totalVertices = 0;
        for (const r of candidatos) {
            if (visibles.length && (r.tamano < gradosPorPixel || visibles.length >= maxRecintos)) break;
            if (visibles.length && totalVertices + r.vertices > maxVertices) continue;
            visibles.push(r);
            totalVertices += r.vertices;
        }
    }
    return {
        ids: visibles.map(r => r.id),
        nuevos: visibles.filter(r => !incluidos.has(r.id)).map(r => [r.id, r.recinto]),
        candidatos: candidatos.length
    };
}

self.onmessage = async ({ data: { tipo, provincia, url, peticion, limites, gradosPorPixel, conocidos } }) => {
    try {
        if (tipo === 'cargar') {
            if (!datosProvincia.has(provincia)) {
                datosProvincia.set(provincia, cargar(provincia, url));
            }
            const datos = await datosProvincia.get(provincia);
            self.postMessage({ tipo: 'cargada', provincia, cantidad: datos.length });
        } else {
            const datos = await datosProvincia.get(provincia);
            self.postMessage({ tipo: 'vista', provincia, peticion, ...buscarVista(datos, limites, gradosPorPixel, conocidos) });
        }
    } catch (error) {
        if (tipo === 'cargar') datosProvincia.delete(provincia);
        self.postMessage({ tipo: 'error', provincia, peticion, mensaje: error.message });
    }
};
