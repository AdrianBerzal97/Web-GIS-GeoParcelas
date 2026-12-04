// Operaciones compartidas por el dibujo, la importación y la exportación.
export function segmentos(puntos, cerrar) {
    return puntos.slice(0, cerrar ? puntos.length : -1).map(
        (punto, i) => [punto, puntos[(i + 1) % puntos.length]]
    );
}

function cruz(a, b, c) {
    return (b.lng - a.lng) * (c.lat - a.lat) - (b.lat - a.lat) * (c.lng - a.lng);
}

function entre(a, b, c) {
    return c.lng >= Math.min(a.lng, b.lng) && c.lng <= Math.max(a.lng, b.lng) &&
        c.lat >= Math.min(a.lat, b.lat) && c.lat <= Math.max(a.lat, b.lat);
}

function intersecan([a, b], [c, d]) {
    const abC = Math.sign(cruz(a, b, c));
    const abD = Math.sign(cruz(a, b, d));
    const cdA = Math.sign(cruz(c, d, a));
    const cdB = Math.sign(cruz(c, d, b));
    return (abC * abD < 0 && cdA * cdB < 0) ||
        (!abC && entre(a, b, c)) || (!abD && entre(a, b, d)) ||
        (!cdA && entre(c, d, a)) || (!cdB && entre(c, d, b));
}

export function anilloValido(puntos) {
    if (puntos.length < 3 || new Set(puntos.map(p => p.lng + ',' + p.lat)).size !== puntos.length ||
        !puntos.every(p => posicionValida([p.lng, p.lat]))) {
        return false;
    }

    const lados = segmentos(puntos, true);
    if (lados.some(([a, b]) => Math.abs(a.lng - b.lng) >= 180) ||
        Math.abs(lados.reduce((suma, [a, b]) => suma + cruz(puntos[0], a, b), 0)) < 1e-16) {
        return false;
    }

    return lados.every(([a, b], i) => {
        const c = lados[(i + 1) % lados.length][1];
        if (cruz(a, b, c) === 0 && (entre(a, b, c) || entre(b, c, a))) {
            return false;
        }
        return lados.slice(i + 2).every((lado, j) =>
            (i === 0 && j === lados.length - 3) || !intersecan([a, b], lado)
        );
    });
}

function contiene(punto, anillo) {
    let dentro = false;
    for (const [a, b] of segmentos(anillo, true)) {
        if ((a.lat > punto.lat) !== (b.lat > punto.lat) &&
            punto.lng < a.lng + (b.lng - a.lng) * (punto.lat - a.lat) / (b.lat - a.lat)) {
            dentro = !dentro;
        }
    }
    return dentro;
}

function anillosSeTocan(a, b) {
    const ladosB = segmentos(b, true);
    return segmentos(a, true).some(lado => ladosB.some(otro => intersecan(lado, otro)));
}

export function leerPoligonos(geometry) {
    const coleccion = geometry?.type === 'Polygon' ? [geometry.coordinates] : geometry?.coordinates;
    if (!['Polygon', 'MultiPolygon'].includes(geometry?.type) ||
        !Array.isArray(coleccion) || !coleccion.length) {
        throw new Error('Se requieren geometrías Polygon o MultiPolygon.');
    }

    const poligonos = coleccion.map(poligono => {
        if (!Array.isArray(poligono) || !poligono.length) {
            throw new Error('El polígono carece de anillo exterior.');
        }
        const anillos = poligono.map(anillo => {
            if (!Array.isArray(anillo) || anillo.length < 4 || !anillo.every(posicionValida) ||
                anillo[0][0] !== anillo.at(-1)[0] || anillo[0][1] !== anillo.at(-1)[1]) {
                throw new Error('Los anillos deben estar cerrados y usar longitud y latitud válidas.');
            }
            const puntos = anillo.slice(0, -1).map(([lng, lat]) => ({ lng, lat }));
            if (!anilloValido(puntos)) {
                throw new Error('Hay un anillo degenerado o autointersecado.');
            }
            return puntos;
        });

        const [exterior, ...huecos] = anillos;
        if (huecos.some((hueco, i) => !contiene(hueco[0], exterior) ||
            anillosSeTocan(exterior, hueco) || huecos.slice(0, i).some(otro =>
                contiene(hueco[0], otro) || contiene(otro[0], hueco) || anillosSeTocan(hueco, otro)))) {
            throw new Error('Hay huecos fuera del contorno, superpuestos o en contacto.');
        }
        return anillos;
    });

    for (const [i, poligono] of poligonos.entries()) {
        for (const otro of poligonos.slice(0, i)) {
            const dentro = (punto, [exterior, ...huecos]) =>
                contiene(punto, exterior) && !huecos.some(hueco => contiene(punto, hueco));
            if (dentro(poligono[0][0], otro) || dentro(otro[0][0], poligono) ||
                poligono.some(anillo => otro.some(anilloOtro => anillosSeTocan(anillo, anilloOtro)))) {
                throw new Error('Hay componentes de un MultiPolygon superpuestos o en contacto.');
            }
        }
    }
    return poligonos;
}

function posicionValida(posicion) {
    return Array.isArray(posicion) && posicion.length >= 2 && posicion.every(Number.isFinite) &&
        Math.abs(posicion[0]) <= 180 && Math.abs(posicion[1]) <= 90;
}

export function metricasPoligonos(poligonos, distancia, superficie) {
    let area = 0;
    let perimetro = 0;
    const tramos = poligonos.map(anillos => anillos.map((anillo, indice) => {
        area += (indice === 0 ? 1 : -1) * superficie(anillo);
        const longitudes = segmentos(anillo, true).map(([a, b]) => distancia(a, b));
        perimetro += longitudes.reduce((suma, longitud) => suma + longitud, 0);
        return longitudes;
    }));
    return { area, perimetro, tramos };
}

export function serializarCsv(filas, separador = ';') {
    return filas.map(fila => fila.map(valor => {
        let texto = String(valor ?? '');
        if (typeof valor === 'string' && /^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(texto)) {
            texto = "'" + texto;
        }
        return '"' + texto.replaceAll('"', '""') + '"';
    }).join(separador)).join('\r\n');
}
