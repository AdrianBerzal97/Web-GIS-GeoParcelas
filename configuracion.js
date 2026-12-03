const demostracion = {
    modo: 'demo',
    centro: [44.66, -4.50],
    proyectos: [
        { id: 'simpast', nombre: 'Demo A', archivo: 'demo/zonas-a.geojson', cantidad: 2 },
        { id: 'incendios', nombre: 'Demo B', archivo: 'demo/zonas-b.geojson', cantidad: 2 }
    ],
    mapasBase: {
        topografico: {
            nombre: 'OpenStreetMap',
            url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
            atribucion: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        }
    },
    titulo: 'GeoParcelas Estudios',
    etiqueta: 'Demostración con datos ficticios'
};

export async function cargarConfiguracion() {
    if (new URLSearchParams(location.search).get('modo') !== 'local') return demostracion;
    try {
        const respuesta = await fetch('configuracion.local.json');
        if (!respuesta.ok) throw new Error('HTTP ' + respuesta.status);
        const { centro, proyectos, mfe, mapasBase } = await respuesta.json();
        if (!Array.isArray(centro) || centro.length !== 2 || !centro.every(Number.isFinite) ||
            !Array.isArray(proyectos) || proyectos.length !== 2 ||
            ['simpast', 'incendios'].some(id => !proyectos.some(p =>
                p.id === id && typeof p.nombre === 'string' &&
                typeof p.archivo === 'string' && Number.isInteger(p.cantidad) && p.cantidad > 0
            ))) {
            throw new Error('Configuración local incompleta.');
        }
        return { ...demostracion, modo: 'local', centro, proyectos, mfe, mapasBase: mapasBase ?? demostracion.mapasBase, etiqueta: 'Cuadrículas de investigación · modo local' };
    } catch (error) {
        return { ...demostracion, etiqueta: 'Configuración local no disponible. Demostración con datos ficticios.' };
    }
}
