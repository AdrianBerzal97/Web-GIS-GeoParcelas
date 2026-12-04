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
        nombre: 'MFE_Madrid', proyecto: 'simpast', claseMapa: 'mfe-visible',
        nota: 'Recorte MFE25. Edición del recorte sin confirmar.',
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
    mfeIncendios: [
        {
            nombre: 'MFE Salamanca — Cipérez', proyecto: 'incendios', claseMapa: 'mfe-salamanca-visible',
            archivo: 'datos/MFE_salamanca_zona_estudio.geojson',
            nota: 'MFE25/IFN4, WFS de IEPNB, proceso 37. Intersección en EPSG:25830.',
            auditoria: {
                shaForestal: 'f079537872883dae3073df4faad10202dfe5d5d5513bea78c0804c675256c6d3',
                shaCuadriculas: 'e1a0aea47bdd8fdb0ba0062470275fc721f255d0bf08eb04c8907c76ee4059a0',
                zonas: { 'Cipérez (Salamanca)': 23334753.74269791 }
            }
        },
        {
            nombre: 'MFE Ávila — Urraca-Miguel', proyecto: 'incendios', claseMapa: 'mfe-avila-visible',
            archivo: 'datos/MFE_avila_zona_estudio.geojson',
            nota: 'MFE25/IFN4, WFS de IEPNB, proceso 05. Intersección en EPSG:25830.',
            auditoria: {
                shaForestal: 'fe3608a8500d473e4fd95b2c37f17eec3256865277f2961cdc08bffc37ed9327',
                shaCuadriculas: 'e1a0aea47bdd8fdb0ba0062470275fc721f255d0bf08eb04c8907c76ee4059a0',
                zonas: { 'Urraca-Miguel (Ávila)': 23474600.843500625 }
            }
        },
        {
            nombre: 'MFE Cáceres — Jarilla', proyecto: 'incendios', claseMapa: 'mfe-caceres-visible',
            archivo: 'datos/MFE_caceres_zona_estudio.geojson',
            nota: 'MFE25/IFN4, WFS de IEPNB, proceso 72. Intersección en EPSG:25830.',
            auditoria: {
                shaForestal: '0b49d0e181f2d2342688952db65efccc87dec3cad2d2ae15c31b0d0679172f87',
                shaCuadriculas: 'e1a0aea47bdd8fdb0ba0062470275fc721f255d0bf08eb04c8907c76ee4059a0',
                zonas: { 'Jarilla (Cáceres)': 23610371.937482014 }
            }
        }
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
    etiqueta: 'Cuadrículas de investigación'
};
