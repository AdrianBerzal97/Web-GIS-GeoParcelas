import { leerPoligonos } from './geometria-gis.js';

const directorio = './Exportacion_GeoParcelas/Perimetros_Incendios/';
const incendios = [
    { id: 'caceres', nombre: 'Jarilla (Cáceres)', archivo: 'Incendio_Jarilla_Caceres.geojson' },
    { id: 'salamanca', nombre: 'Cipérez (Salamanca)', archivo: 'Incendio_Ciperez_Salamanca.geojson' },
    { id: 'avila', nombre: 'Urraca-Miguel (Ávila)', archivo: 'Incendio_Urraca_Miguel_Avila.geojson' }
];
export const avisoDatumIncendios = 'Datum original sin validar (GCS_unknown). Visualización provisional en EPSG:4326. Las superposiciones tienen carácter exploratorio.';
const estilo = { color: '#c2410c', fillColor: '#f97316', weight: 2, opacity: 0.9, fillOpacity: 0.22 };
const estiloActivo = { ...estilo, color: '#9a3412', weight: 4, fillOpacity: 0.36 };

export function iniciarPerimetrosIncendios({
    mapa, registrarCapaTematica, renderer, retirarRendererVacio, abrirFichaIncendio,
    cerrarFichaIncendio, procesarHerramientaMapa, demostracion = false
}) {
    const grupoControl = demostracion ? 'Demostración' : 'Perímetros de incendios';
    const aviso = demostracion ? 'Geometría sintética para probar la visualización y selección.' : avisoDatumIncendios;
    const registros = demostracion ?
        [{ id: 'demo', nombre: 'Perímetro ficticio', archivo: './demo/perimetro-ficticio.geojson' }] :
        incendios.map(incendio => ({ ...incendio, nombre: 'Incendio ' + incendio.nombre, archivo: directorio + incendio.archivo }));
    let seleccionada;
    const capas = [];
    const leyenda = document.createElement('div');
    leyenda.hidden = true;
    const muestra = document.createElement('span');
    muestra.style.color = estilo.color;
    muestra.textContent = '━━ ';
    const nombres = document.createElement('span');
    const nota = document.createElement('small');
    nota.className = 'aviso-datum-gis';
    nota.textContent = aviso;
    leyenda.append(muestra, nombres, nota);
    document.getElementById('contenidoLeyendaGIS').append(leyenda);

    function deseleccionar() {
        if (!seleccionada) return false;
        seleccionada.poligono.setStyle(estilo);
        seleccionada = undefined;
        cerrarFichaIncendio();
        return true;
    }

    function actualizarVisibilidad() {
        const activos = capas.filter(({ grupo, capa }) => capa && mapa.hasLayer(grupo));
        leyenda.hidden = !activos.length;
        nombres.textContent = activos.map(({ nombre }) => nombre).join(', ');
        for (const { id, grupo, capa } of capas) {
            mapa.getContainer().classList.toggle('incendio-' + id + '-visible', !!capa && mapa.hasLayer(grupo));
        }
    }

    async function cargar(registro, estado) {
        const { nombre, grupo, archivo } = registro;
        estado.textContent = 'Cargando perímetro…';
        try {
            const respuesta = await fetch(new URL(archivo, import.meta.url));
            if (!respuesta.ok) throw new Error('HTTP ' + respuesta.status);
            const datos = await respuesta.json();
            if (datos?.type !== 'FeatureCollection' || datos.crs ||
                !Array.isArray(datos.features) || datos.features.length !== 1 ||
                datos.features[0]?.type !== 'Feature') {
                throw new Error('Se esperaba un GeoJSON con un perímetro poligonal.');
            }
            leerPoligonos(datos.features[0].geometry);
            registro.capa = L.geoJSON(datos, {
                renderer, bubblingMouseEvents: false, style: estilo,
                onEachFeature: (feature, poligono) => poligono.on('click', evento => {
                    if (!mapa.hasLayer(grupo)) return;
                    L.DomEvent.stopPropagation(evento.originalEvent);
                    if (procesarHerramientaMapa(evento.latlng)) return;
                    deseleccionar();
                    seleccionada = { grupo, poligono };
                    poligono.setStyle(estiloActivo).bringToFront();
                    abrirFichaIncendio(feature, nombre, evento.latlng);
                })
            }).addTo(grupo);
            estado.textContent = aviso;
            actualizarVisibilidad();
        } catch (error) {
            registro.carga = undefined;
            estado.textContent = 'No se pudo cargar el perímetro. ' + error.message +
                '. Desactiva y vuelve a activar la capa para reintentar.';
        }
    }

    for (const incendio of registros) {
        const grupo = L.featureGroup();
        const registro = { ...incendio, grupo };
        capas.push(registro);
        const estado = registrarCapaTematica(grupoControl, (demostracion ? '' : '🔥 ') + incendio.nombre, grupo);
        grupo.on('add', () => {
            registro.carga ??= cargar(registro, estado);
            actualizarVisibilidad();
        });
        grupo.on('remove', () => {
            if (seleccionada?.grupo === grupo) deseleccionar();
            actualizarVisibilidad();
            retirarRendererVacio();
        });
    }
    return { deseleccionar };
}
