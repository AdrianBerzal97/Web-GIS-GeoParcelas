const demostracion = {
    modo: 'demo',
    centro: [43.95, -4.62],
    vistaInicial: [[43.05, -6.45], [44.86, -2.80]],
    proyectos: [
        { id: 'simpast', nombre: 'Demo A', archivo: 'demo/zonas-a.geojson', cantidad: 2 },
        { id: 'incendios', nombre: 'Demo B', archivo: 'demo/zonas-b.geojson', cantidad: 2 }
    ],
    mapasBase: {
        topografico: {
            nombre: 'Mapa topográfico · IGN',
            url: 'https://tms-ign-base.idee.es/1.0.0/IGNBaseTodo/{z}/{x}/{-y}.jpeg',
            atribucion: 'Mapa Base de España &copy; <a href="https://www.scne.es/">CC BY 4.0 scne.es</a>'
        },
        satelite: {
            nombre: 'Fotografía aérea · PNOA',
            url: 'https://tms-pnoa-ma.idee.es/1.0.0/pnoa-ma/{z}/{x}/{-y}.jpeg',
            atribucion: 'PNOA y Sentinel-2 &copy; <a href="https://www.scne.es/">CC BY 4.0 scne.es</a>'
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
        return { ...demostracion, modo: 'local', centro, proyectos, mfe, vistaInicial: undefined, mapasBase: mapasBase ?? demostracion.mapasBase, etiqueta: 'Cuadrículas de investigación · modo local' };
    } catch (error) {
        return { ...demostracion, etiqueta: 'Configuración local no disponible. Demostración con datos ficticios.' };
    }
}
