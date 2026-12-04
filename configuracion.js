export const configuracion = {
    centro: [40.62, -3.58],
    proyectos: [
        {
            id: 'simpast', nombre: 'SIMPAST', archivo: 'datos/cuadriculas_estudio.geojson', cantidad: 3,
            nombres: { 'Piñuecar': 'Piñuécar' }
        },
        { id: 'incendios', nombre: 'Incendios', archivo: 'datos/cuadriculas_estudio_incendio.geojson', cantidad: 3 }
    ],
    mfe: {
        archivo: 'datos/MFE_Madrid_zonas_estudio.geojson',
        // Áreas originales calculadas en EPSG:25830 y huellas de los dos archivos auditados.
        auditoria: {
            shaForestal: '0de8e1bfb938a6be1088fbc49ba96d38447b00c33b67fa7793c35cf1152507bd',
            shaCuadriculas: '3225cb0afeb62998115769556c09bb9852ea78a9d2f5aa63293bbcc7bf0e8da5',
            zonas: {
                'Tielmes': 23610371.631836265,
                'Colmenar Viejo': 23474601.050836556,
                'Piñuecar': 23334753.68633802
            }
        }
    },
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
    categoriasPendientes: ['Mapa forestal', 'SIGPAC', 'Perímetros de incendios', 'Pendiente', 'Orientación'],
    titulo: 'GeoParcelas Estudios',
    etiqueta: 'Cuadrículas de investigación'
};
