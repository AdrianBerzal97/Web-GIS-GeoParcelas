
/* ==========================================
   GeoParcelas Estudios
   Archivo: mapa.js
   ========================================== */


import { anilloValido, segmentos } from './geometria-gis.js';
import { iniciarGeoportal } from './geoportal.js';
import { iniciarCapaForestal, usoMFE, coberturaCopasMFE } from './forestal-gis.js';
import { iniciarComparacionForestal } from './forestal-comparativo.js';
import { iniciarAnalisisIncendios } from './analisis-incendios.js';
import { iniciarSigpac, atributosSigpac } from './sigpac-gis.js';
import { iniciarControlTematico } from './control-tematico-gis.js';
import { iniciarSodes } from './sodes-gis.js?v=veg2';
import { iniciarPerimetrosIncendios, avisoDatumIncendios, creditoIncendios } from './incendios-gis.js';
import { iniciarTerreno } from './terreno-gis.js';
import { iniciarVerticesParcelas } from './parcelas-gis.js';
import { configuracion } from './configuracion.js';

// ==========================================
// 1. COORDENADAS
// ==========================================

document.getElementById('modoGeoportal').textContent = configuracion.etiqueta;
document.title = configuracion.titulo + ' | Geoportal GIS';
document.getElementById('tituloGeoportal').textContent = configuracion.titulo;
document.getElementById('tipoDatosGeoportal').textContent = 'Zonas de estudio';

// ==========================================
// 2. CREAR MAPA
// ==========================================

const mapa = L.map('mapa', { doubleClickZoom: false }).setView(configuracion.centro, 9);

// Actualizar dimensiones del mapa
setTimeout(function () {
    mapa.invalidateSize();
}, 500);


// ==========================================
// 3. CAPAS BASE
// ==========================================

const { topografico, satelite } = configuracion.mapasBase;
const urlTopografico = topografico.url;
const urlSatelite = satelite?.url;
const mapaTopografico = L.tileLayer(urlTopografico, {
    attribution: topografico.atribucion, maxZoom: 19
}).addTo(mapa);
const mapaSatelite = satelite ? L.tileLayer(urlSatelite, {
    attribution: satelite.atribucion, maxZoom: 19
}) : L.layerGroup();
const nombresMapasBase = [topografico.nombre, satelite?.nombre ?? 'Sin mapa base'];

// Selector de capas

const mapasBase = {
    [nombresMapasBase[0]]: mapaTopografico,
    [nombresMapasBase[1]]: mapaSatelite
};
if (satelite) mapasBase['Sin mapa base'] = L.layerGroup();

const selectorCapasGIS = L.control.layers(
    mapasBase,
    {},
    {
        collapsed: true,
        position: "topright"
    }
);


// ==========================================
// 4. VARIABLES DE LA PARCELA
// ==========================================

// Capa donde dibujaremos el contorno simplificado
const capaSimplificada = L.layerGroup().addTo(mapa);
const capaEtiquetasDistancia = L.layerGroup().addTo(mapa);

// Marcador para destacar el vértice seleccionado
let marcadorVerticeSeleccionado = null;
let verticeDestino = null;
let numeroVerticeDestino = null;
let lineaDestinoGPS = null;
let posicionDestinoGPS = null;


// ==========================================
// 5. FUNCIONES DE LOS BOTONES
// ==========================================


// ==========================================
// 11. CONSULTAR COORDENADAS EN EL MAPA
// ==========================================

const fichaEntidad = document.getElementById('fichaEntidad');
const botonCerrarFichaEntidad = document.getElementById('cerrarFichaEntidad');

L.DomEvent.disableClickPropagation(fichaEntidad);
L.DomEvent.disableScrollPropagation(fichaEntidad);

function cerrarFichaEntidad() {
    if (fichaEntidad.dataset.fuente === 'sodes') sodes.deseleccionar();
    fichaEntidad.hidden = true;
    mapa.getContainer().focus({ preventScroll: true });
}

function cerrarDesplegableMapa(id) {
    mapa.getContainer().querySelector('[aria-controls="' + id + '"][aria-expanded="true"]')?.click();
}

botonCerrarFichaEntidad.addEventListener('click', cerrarFichaEntidad);

fichaEntidad.addEventListener('keydown', evento => {
    if (evento.key !== 'Escape') evento.stopPropagation();
});

function abrirFichaForestal(feature, nombre, punto) {
    abrirFichaEntidad({ feature, nombre, fuente: 'mfe' }, punto);
}

function cerrarFichaForestal() {
    if (!fichaEntidad.hidden && fichaEntidad.dataset.fuente === 'mfe') cerrarFichaEntidad();
}

function cerrarFichaEstudio() {
    if (!fichaEntidad.hidden && fichaEntidad.dataset.fuente === 'estudio') cerrarFichaEntidad();
}

function abrirFichaSigpac(feature, nombre, punto) {
    abrirFichaEntidad({ feature, nombre, fuente: 'sigpac' }, punto);
}

function cerrarFichaSigpac() {
    if (!fichaEntidad.hidden && fichaEntidad.dataset.fuente === 'sigpac') cerrarFichaEntidad();
}

function abrirFichaIncendio(feature, nombre, punto) {
    abrirFichaEntidad({ feature, nombre, fuente: 'incendio' }, punto);
}

function cerrarFichaIncendio() {
    if (!fichaEntidad.hidden && fichaEntidad.dataset.fuente === 'incendio') cerrarFichaEntidad();
}

function limpiarAvisoConsultaRaster() {
    document.getElementById('estadoConsultaRasterGIS').textContent = '';
}

function abrirFichaRaster(celdaRaster, punto) {
    limpiarAvisoConsultaRaster();
    abrirFichaEntidad({ nombre: celdaRaster.nombre, celdaRaster, fuente: 'raster' }, punto);
}

function cerrarFichaRaster() {
    limpiarAvisoConsultaRaster();
    if (!fichaEntidad.hidden && fichaEntidad.dataset.fuente === 'raster') cerrarFichaEntidad();
}

function abrirFichaEntidad({ feature, area, perimetro, nombre, celdaRaster, fuente = 'estudio' }, punto) {
    if (fuente !== 'sodes') sodes.deseleccionar();
    if (fuente !== 'estudio') geoportal.deseleccionarEntidad();
    if (fuente !== 'mfe') seleccionForestal.deseleccionar();
    if (fuente !== 'sigpac') seleccionSigpac.deseleccionar();
    if (fuente !== 'incendio') seleccionIncendios.deseleccionar();
    if (fuente !== 'raster') terrenoGIS.deseleccionar();
    controlTematico.cerrar();
    cancelarClicsFondo();
    selectorCapasGIS.collapse();
    cerrarDesplegableMapa('sistemasCoordenadasGIS');
    cerrarDesplegableMapa('contenidoLeyendaGIS');
    const atributos = feature?.properties ?? {};
    fichaEntidad.querySelector('#tituloFichaEntidad').textContent = nombre;
    const cambioFuente = fichaEntidad.dataset.fuente !== fuente;
    fichaEntidad.dataset.fuente = fuente;
    fichaEntidad.querySelector('#camposFichaEstudio').hidden = fuente !== 'estudio';
    fichaEntidad.querySelector('#camposFichaMFE').hidden = fuente !== 'mfe';
    fichaEntidad.querySelector('#camposFichaSigpac').hidden = fuente !== 'sigpac';
    fichaEntidad.querySelector('#camposFichaIncendio').hidden = fuente !== 'incendio';
    fichaEntidad.querySelector('#camposFichaRaster').hidden = fuente !== 'raster';
    const avisoDatum = fichaEntidad.querySelector('#avisoDatumFichaGIS');
    avisoDatum.hidden = fuente !== 'incendio';
    avisoDatum.textContent = avisoDatumIncendios + ' ' + creditoIncendios;
    const porcentaje = atributos.PORC_ARB;
    const areaRecortada = atributos.area_interseccion_m2;
    const fcc = coberturaCopasMFE(atributos);
    const utm = punto && typeof proj4 === 'function' ?
        proj4('EPSG:4326', 'EPSG:25830', [punto.lng, punto.lat]) : null;
    fichaEntidad.querySelectorAll('[data-punto-ficha]').forEach(fila => { fila.hidden = !punto; });
    const campos = {
        coordenadas: punto ? formatearNumeroGIS(punto.lat, 7) + '° lat. · ' +
            formatearNumeroGIS(punto.lng, 7) + '° lon.' : '',
        coordenadasUTM: utm ? formatearNumeroGIS(utm[0]) + ' m E · ' +
            formatearNumeroGIS(utm[1]) + ' m N' : 'Sin dato',
        coberturaArborea: Number.isFinite(porcentaje) ? formatearNumeroGIS(porcentaje, 4) + ' %' : 'Sin dato',
        zonaMFE: atributos.zona_estudio ?? 'Sin dato',
        usoMFE: usoMFE(atributos),
        estructuraMFE: atributos.DesTipEstr ?? atributos.nb_tipestr ?? 'Sin dato',
        especieMFE: atributos.Especie1 ?? atributos.nom_sp1 ?? 'Sin dato',
        formacionMFE: atributos.FormArbol ?? atributos.descr_forarb ?? 'Sin dato',
        fccMFE: Number.isFinite(fcc) ? formatearNumeroGIS(fcc, 0) + ' %' : fcc ?? 'Sin dato',
        areaMFE: Number.isFinite(areaRecortada) ? formatearNumeroGIS(areaRecortada) + ' m²' : 'Sin dato',
        superficieCalculada: fuente !== 'estudio' ? '' : formatearNumeroGIS(area) + ' m² (' +
            formatearNumeroGIS(area / 10000, 4) + ' ha)',
        perimetro: fuente !== 'estudio' ? '' : formatearNumeroGIS(perimetro) + ' m',
        ...(fuente === 'sigpac' ? atributosSigpac(atributos) : {}),
        provinciaIncendio: atributos.PROVINCE,
        municipioIncendio: atributos.COMMUNE,
        inicioIncendio: atributos.FIREDATE,
        finIncendio: atributos.FINALDATE,
        superficieIncendio: atributos.AREA_HA,
        zonaRaster: celdaRaster?.zona,
        valorRaster: celdaRaster?.lectura,
        notaRaster: celdaRaster?.nota
    };

    fichaEntidad.querySelectorAll('[data-campo]').forEach(function (elemento) {
        elemento.textContent = campos[elemento.dataset.campo] ?? 'Sin dato';
    });
    const propiedades = fichaEntidad.querySelector('#atributosAdicionalesGIS');
    const resumen = propiedades.querySelector('summary');
    propiedades.replaceChildren(resumen);
    const { atributos_estudio_sin_validar: pendientes, ...originales } = atributos;
    propiedades.hidden = !Object.keys(originales).length && !pendientes;
    propiedades.open = fuente === 'estudio';
    const pintarAtributos = datos => {
        const lista = document.createElement('dl');
        lista.className = 'ficha-entidad-datos';
        for (const [clave, valor] of Object.entries(datos)) {
            const fila = document.createElement('div');
            const termino = document.createElement('dt');
            const detalle = document.createElement('dd');
            termino.textContent = clave;
            detalle.textContent = typeof valor === 'object' ? JSON.stringify(valor) : String(valor);
            fila.append(termino, detalle);
            lista.append(fila);
        }
        return lista;
    };
    if (Object.keys(originales).length) propiedades.append(pintarAtributos(originales));
    if (pendientes && typeof pendientes === 'object') {
        const apartado = document.createElement('details');
        const titulo = document.createElement('summary');
        titulo.textContent = 'Atributos científicos pendientes de validación';
        apartado.append(titulo, pintarAtributos(pendientes));
        propiedades.append(apartado);
    }

    if (fichaEntidad.hidden || cambioFuente) {
        fichaEntidad.hidden = false;
        fichaEntidad.scrollTop = 0;
        botonCerrarFichaEntidad.focus({ preventScroll: true });
    }
}

function procesarHerramientaMapa(coordenadas) {
    if (medicionEnEdicionGIS) return true;
    if (procesarClicMarcadorGIS(coordenadas)) return true;
    if (modoMedicion !== null) {
        registrarPuntoMedicion(coordenadas);
        return true;
    }
    return terrenoGIS.consultar(coordenadas, true);
}

let popupMapa;
mapa.on('popupopen', ({ popup }) => { popupMapa = popup; });
mapa.on('popupclose', ({ popup }) => {
    if (popupMapa === popup) popupMapa = null;
});

const clicsFondo = new Map();
function cancelarClicsFondo(ejecutar = false) {
    for (const [temporizador, accion] of clicsFondo) {
        clearTimeout(temporizador);
        clicsFondo.delete(temporizador);
        if (ejecutar) accion();
    }
}

mapa.on('click', evento => {
    const original = evento.originalEvent;
    if (original && (original.button > 0 || original.detail > 1)) return;
    const modo = modoMedicion;
    const marcador = modoMarcadorCoordenadas;
    const accion = () => {
        if (modo !== modoMedicion || marcador !== modoMarcadorCoordenadas) return;
        if (medicionEnEdicionGIS || procesarHerramientaMapa(evento.latlng)) return;
        if (!terrenoGIS.consultar(evento.latlng)) mostrarCoordenadasPunto(evento.latlng);
    };
    // Esperar al posible dblclick antes de abrir un popup o registrar un punto en el fondo.
    const temporizador = setTimeout(() => {
        clicsFondo.delete(temporizador);
        accion();
    }, 500);
    clicsFondo.set(temporizador, accion);
});

function mostrarCoordenadasPunto(punto) {

    const { lat, lng: lon } = punto;

    L.popup()
        .setLatLng(evento.latlng)
        .setContent(
            "<b>COORDENADAS DEL PUNTO</b><br><br>" +
            "<b>Latitud:</b> " + lat.toFixed(6) + "°<br>" +
            "<b>Longitud:</b> " + lon.toFixed(6) + "°<br>" +
            "<b>Sistema:</b> EPSG:4326"
        )
        .openOn(mapa);
}

 // ==========================================
 // 12. MOSTRAR MI UBICACIÓN GPS
 // ==========================================

 // Guardar el marcador de ubicación
 let marcadorGPS = null;

 function mostrarMiUbicacion() {

     // Comprobar si el navegador permite geolocalización
     if (!navigator.geolocation) {
         alert("Tu navegador no admite geolocalización.");
         return;
     }

     // Solicitar la posición actual
     navigator.geolocation.getCurrentPosition(

         // Si conseguimos la ubicación
         function (posicion) {

             const lat = posicion.coords.latitude;
             const lon = posicion.coords.longitude;
             const precision = posicion.coords.accuracy;

             // Eliminar marcador anterior
             if (marcadorGPS) {
                 mapa.removeLayer(marcadorGPS);
             }

             // Crear marcador de ubicación
             marcadorGPS = L.circleMarker([lat, lon], {
                 radius: 9,
                 color: 'white',
                 weight: 3,
                 fillColor: '#2563eb',
                 fillOpacity: 1
             }).addTo(mapa);

             // Mostrar información
             marcadorGPS.bindPopup(
                 "<b>MI UBICACIÓN GPS</b><br><br>" +
                 "<b>Latitud:</b> " + lat.toFixed(6) + "<br>" +
                 "<b>Longitud:</b> " + lon.toFixed(6) + "<br>" +
                 "<b>Precisión estimada:</b> " +
                 precision.toFixed(1) + " metros"
             ).openPopup();

             posicionDestinoGPS = { coordenadas: L.latLng(lat, lon), precision };
             actualizarDistanciaDestino();

             // Centrar mapa en mi posición
             mapa.setView([lat, lon], 17);

         },

         // Si ocurre algún error
         function (error) {
             alert(
                 "No se pudo obtener tu ubicación: " +
                 error.message
             );
         },

         // Opciones de geolocalización
         {
             enableHighAccuracy: true,
             timeout: 15000,
             maximumAge: 0
         }

     );

 }

/* ==========================================
   SEGUIMIENTO GPS CONTINUO
   ========================================== */

// Variables para controlar el seguimiento
let idSeguimientoGPS = null;
let marcadorSeguimientoGPS = null;
let circuloSeguimientoGPS = null;


// INICIAR SEGUIMIENTO
function iniciarSeguimientoGPS() {

    if (!navigator.geolocation) {
        alert("Este navegador no admite geolocalización.");
        return;
    }

    if (!window.isSecureContext) {
        alert(
            "Para utilizar el GPS necesitamos HTTPS " +
            "o abrir la página desde localhost."
        );
        return;
    }

    if (idSeguimientoGPS !== null) {
        alert("El seguimiento GPS ya está iniciado.");
        return;
    }

    idSeguimientoGPS = navigator.geolocation.watchPosition(

        function (posicion) {

            const lat = posicion.coords.latitude;
            const lon = posicion.coords.longitude;
            const precision = posicion.coords.accuracy;

            // Crear o actualizar el punto azul
            if (marcadorSeguimientoGPS === null) {

                marcadorSeguimientoGPS = L.circleMarker(
                    [lat, lon],
                    {
                        radius: 9,
                        color: "white",
                        weight: 3,
                        fillColor: "#2563eb",
                        fillOpacity: 1
                    }
                ).addTo(mapa);

            } else {
                marcadorSeguimientoGPS.setLatLng([lat, lon]);
            }

            // Crear o actualizar el círculo de precisión
            if (circuloSeguimientoGPS === null) {

                circuloSeguimientoGPS = L.circle(
                    [lat, lon],
                    {
                        radius: precision,
                        color: "#2563eb",
                        weight: 1,
                        fillColor: "#2563eb",
                        fillOpacity: 0.12
                    }
                ).addTo(mapa);

            } else {

                circuloSeguimientoGPS.setLatLng([lat, lon]);
                circuloSeguimientoGPS.setRadius(precision);
            }

            // Información al pulsar el punto azul
            marcadorSeguimientoGPS.bindPopup(
                "<b>Mi ubicación GPS</b><br>" +
                "Latitud: " + lat.toFixed(6) + "<br>" +
                "Longitud: " + lon.toFixed(6) + "<br>" +
                "Precisión estimada: " +
                precision.toFixed(1) + " m"
            );

            posicionDestinoGPS = { coordenadas: L.latLng(lat, lon), precision };
            actualizarDistanciaDestino();

            console.log(
                "GPS actualizado:",
                lat,
                lon,
                precision
            );
        },

        function (error) {

            console.error("Error GPS:", error.message);

            if (error.code === 1) {
                alert(
                    "No se ha concedido permiso " +
                    "para utilizar la ubicación."
                );
                detenerSeguimientoGPS();
            } else {
                console.warn(
                    "No se pudo obtener una posición GPS: " +
                    error.message
                );
            }
        },

        {
            enableHighAccuracy: true,
            maximumAge: 0,
            timeout: 15000
        }
    );

}


// DETENER SEGUIMIENTO
function detenerSeguimientoGPS() {

    if (idSeguimientoGPS !== null) {
        navigator.geolocation.clearWatch(idSeguimientoGPS);
        idSeguimientoGPS = null;
    }

    if (marcadorSeguimientoGPS !== null) {
        mapa.removeLayer(marcadorSeguimientoGPS);
        marcadorSeguimientoGPS = null;
    }

    if (circuloSeguimientoGPS !== null) {
        mapa.removeLayer(circuloSeguimientoGPS);
        circuloSeguimientoGPS = null;
    }

    quitarLineaDestinoGPS();

    posicionDestinoGPS = null;
    actualizarDistanciaDestino();

    console.log("Seguimiento GPS detenido.");
}


/* ==========================================
   13. MOSTRAR Y OCULTAR DISTANCIAS
   ========================================== */

function alternarDistancias() {

    // Comprobar si las etiquetas están visibles
    if (mapa.hasLayer(capaEtiquetasDistancia)) {

        // Ocultar solamente las etiquetas
        mapa.removeLayer(capaEtiquetasDistancia);

    } else {

        // Volver a mostrar las etiquetas
        mapa.addLayer(capaEtiquetasDistancia);

    }
}

/* ==========================================
   14. SELECCIONAR VÉRTICE DESDE LA TABLA
   ========================================== */

function quitarLineaDestinoGPS() {
    lineaDestinoGPS?.remove();
    lineaDestinoGPS = null;
}

function limpiarDestinoParcela() {
    marcadorVerticeSeleccionado?.remove();
    marcadorVerticeSeleccionado = null;
    verticeDestino = null;
    numeroVerticeDestino = null;
    quitarLineaDestinoGPS();
    document.getElementById('informacionDestino').textContent =
        'Selecciona un vértice de la zona o entidad activa para establecer un destino GPS.';
}

function seleccionarVertice(vertice, numero) {

    // Guardar el vértice como destino GPS
    verticeDestino = vertice;
    numeroVerticeDestino = numero;

    actualizarDistanciaDestino();

    // Centrar el mapa en el vértice
    mapa.setView(vertice, 19);

    // Eliminar el círculo de selección anterior
    if (marcadorVerticeSeleccionado !== null) {
        mapa.removeLayer(marcadorVerticeSeleccionado);
    }

    // Dibujar un círculo para destacar el vértice
    marcadorVerticeSeleccionado = L.circleMarker(vertice, {
        radius: 13,
        color: '#16a34a',
        weight: 4,
        fillColor: '#22c55e',
        fillOpacity: 0.35,
        bubblingMouseEvents: false
    }).addTo(mapa);

    // Mostrar información
    marcadorVerticeSeleccionado.bindPopup(
        '<b>VÉRTICE SELECCIONADO: V' + numero + '</b><br>' +
        'Latitud: ' + vertice.lat.toFixed(6) + '<br>' +
        'Longitud: ' + vertice.lng.toFixed(6) + '<br><br>' +
        'Punto del contorno simplificado'
    ).openPopup();

}

/* ==========================================
   DISTANCIA Y LÍNEA GPS HASTA EL DESTINO
   ========================================== */

function actualizarDistanciaDestino() {

    if (!verticeDestino) {
        return;
    }

    const panelDestino = document.getElementById('informacionDestino');
    const mensajeDestino = '🎯 Destino seleccionado: V' + numeroVerticeDestino;

    if (!posicionDestinoGPS) {
        if (panelDestino) {
            panelDestino.textContent =
                mensajeDestino + '. Activa el GPS para calcular la distancia.';
        }
        return;
    }

    const { coordenadas, precision } = posicionDestinoGPS;
    if (panelDestino) {
        const distancia = mapa.distance(coordenadas, verticeDestino);
        panelDestino.textContent =
            mensajeDestino +
            ' · Distancia en línea recta: ' + formatearNumeroGIS(distancia) + ' m' +
            ' · Precisión GPS estimada: ' + formatearNumeroGIS(precision, 1) + ' m';
    }

    actualizarLineaDestino(coordenadas);
}

function actualizarLineaDestino(coordenadas) {

    // Crear los extremos de la línea
    const puntosLinea = [
        coordenadas,
        verticeDestino
    ];

    if (lineaDestinoGPS === null) {

        lineaDestinoGPS = L.polyline(puntosLinea, {
            color: '#16a34a',
            weight: 4,
            dashArray: '8, 8',
            opacity: 0.9,
            interactive: false
        }).addTo(mapa);

    } else {

        // Actualizar la línea cuando cambia el GPS
        lineaDestinoGPS.setLatLngs(puntosLinea);

    }
}

/* ==========================================
   15. CALCULAR SUPERFICIE GEOGRÁFICA
   ========================================== */

function calcularSuperficieGeografica(vertices) {

    // Radio medio aproximado de la Tierra en metros
    const radioTierra = 6371008.8;

    // Convertir grados a radianes
    const radianes = Math.PI / 180;

    let suma = 0;

    // Recorrer todos los lados del polígono
    for (let i = 0; i < vertices.length; i++) {

        const actual = vertices[i];

        // El último vértice conecta con el primero
        const siguiente =
            vertices[(i + 1) % vertices.length];

        const lat1 = actual.lat * radianes;
        const lat2 = siguiente.lat * radianes;

        const lon1 = actual.lng * radianes;
        const lon2 = siguiente.lng * radianes;

        // Diferencia de longitud en radianes
        let diferenciaLon = lon2 - lon1;

        // Ajustar por si se cruza el meridiano 180°
        if (diferenciaLon > Math.PI) {
            diferenciaLon -= 2 * Math.PI;
        }

        if (diferenciaLon < -Math.PI) {
            diferenciaLon += 2 * Math.PI;
        }

        // Acumular el área esférica
        suma += diferenciaLon *
            (2 + Math.sin(lat1) + Math.sin(lat2));
    }

    // Superficie aproximada en metros cuadrados
    const superficie =
        Math.abs(suma * radioTierra * radioTierra / 2);

    return superficie;
}


/* ==========================================
   16. MEDICIÓN, DIBUJO Y AJUSTE A VÉRTICES
   ========================================== */

// Configuración
const RADIO_AJUSTE_PIXELES = 16;

// Estado de las herramientas
let modoMedicion = null;
let puntosMedicion = [];

// Capas de dibujo
const capaMediciones = L.layerGroup().addTo(mapa);

// Indicador visual de proximidad
const indicadorAjuste = L.circleMarker([0, 0], {
    radius: 10,
    color: "#16a34a",
    weight: 3,
    fillColor: "#22c55e",
    fillOpacity: 0.25,
    interactive: false
});


// ------------------------------------------
// MOSTRAR INFORMACIÓN
// ------------------------------------------

function mostrarResultadoMedicion(mensaje) {

    const panel = document.getElementById(
        "resultadoMedicion"
    );

    if (panel) {
        panel.textContent = mensaje;
    }
}


// ------------------------------------------
// BUSCAR VÉRTICES CERCANOS
// ------------------------------------------

function buscarVerticeCercano(coordenadas) {

    const puntoCursor = mapa.latLngToContainerPoint(
        coordenadas
    );

    let mejorVertice = null;
    let menorDistancia = RADIO_AJUSTE_PIXELES;

    function comprobarVertice(vertice) {

        const puntoPantalla =
            mapa.latLngToContainerPoint(vertice);

        const distanciaPixeles =
            puntoCursor.distanceTo(puntoPantalla);

        if (distanciaPixeles <= menorDistancia) {
            menorDistancia = distanciaPixeles;
            mejorVertice = L.latLng(vertice);
        }
    }

    // 1. Vértices que estamos dibujando
    puntosMedicion.forEach(comprobarVertice);

    // 2. Vértices simplificados de la parcela
    capaSimplificada.eachLayer(function (capa) {

        if (capa instanceof L.CircleMarker) {
            comprobarVertice(capa.getLatLng());
        }
    });

    // 3. Anillos visibles de las zonas de estudio.
    function recorrerVertices(elemento) {
        if (Array.isArray(elemento)) elemento.forEach(recorrerVertices);
        else comprobarVertice(elemento);
    }
    for (const grupo of geoportal.gruposProyecto) {
        if (mapa.hasLayer(grupo)) grupo.eachLayer(capa => recorrerVertices(capa.getLatLngs()));
    }

    return mejorVertice;
}


// ------------------------------------------
// MOSTRAR EL INDICADOR DE PROXIMIDAD
// ------------------------------------------

mapa.on("mousemove", function (evento) {

    if (modoMedicion === null) {

        mapa.removeLayer(indicadorAjuste);
        return;
    }

    const verticeCercano =
        buscarVerticeCercano(evento.latlng);

    if (verticeCercano) {

        indicadorAjuste.setLatLng(verticeCercano);

        if (!mapa.hasLayer(indicadorAjuste)) {
            indicadorAjuste.addTo(mapa);
        }

    } else {

        mapa.removeLayer(indicadorAjuste);
    }
});


// ------------------------------------------
// CREAR ETIQUETAS EN EL MAPA
// ------------------------------------------

function crearEtiquetaMedicion(
    posicion,
    texto,
    grupo,
    color = "#7c3aed",
    destacada = false
) {

    const icono = L.divIcon({
        className: "",
        iconSize: [1, 1],
        html:
            '<div style="' +
            'position:absolute;' +
            'transform:translate(-50%,-50%);' +
            'background:' +
            (destacada ? "#ede9fe" : "white") + ';' +
            'border:1px solid ' + color + ';' +
            'border-radius:6px;' +
            'padding:4px 7px;' +
            'color:' + color + ';' +
            'font-size:12px;' +
            'font-weight:bold;' +
            'white-space:nowrap;' +
            'box-shadow:0 1px 5px #0002;' +
            'text-align:center;' +
            '">' +
            texto +
            '</div>'
    });

    return L.marker(posicion, {
        icon: icono,
        interactive: false,
        keyboard: false
    }).addTo(grupo);
}


// ------------------------------------------
// DIBUJAR UN VÉRTICE
// ------------------------------------------

function dibujarPuntoMedicion(coordenadas, grupo) {

    L.circleMarker(coordenadas, {
        radius: 6,
        color: "#7c3aed",
        weight: 2,
        fillColor: "white",
        fillOpacity: 1,
        interactive: false
    }).addTo(grupo);
}


const medicionesGIS = new Map();
const listadoMedicionesGIS = document.getElementById("listaMedicionesGIS");
const botonEditarMedicionGIS = document.getElementById("editarMedicionGIS");
const botonBorrarMedicionGIS = document.getElementById("borrarMedicionGIS");
const capaBorradorGIS = L.layerGroup().addTo(capaMediciones);
let siguienteMedicionGIS = 1;
let medicionEnEdicionGIS = null;

function actualizarGestionMediciones(seleccion = listadoMedicionesGIS.value) {
    listadoMedicionesGIS.replaceChildren(new Option("Selecciona una medición", ""));
    for (const [id, medicion] of medicionesGIS) {
        listadoMedicionesGIS.add(new Option(medicion.nombre, id));
    }
    listadoMedicionesGIS.value = medicionesGIS.has(seleccion) ? seleccion : "";
    const disponible = medicionesGIS.has(listadoMedicionesGIS.value);
    listadoMedicionesGIS.disabled = medicionesGIS.size === 0;
    botonEditarMedicionGIS.disabled = !disponible;
    botonBorrarMedicionGIS.disabled = !disponible;
    botonEditarMedicionGIS.textContent = medicionEnEdicionGIS ? "Terminar edición" : "Editar vértices";
}

function actualizarModoMedicion() {
    mapa.getContainer().querySelectorAll('[data-modo-medicion]').forEach(boton => {
        const activo = boton.dataset.modoMedicion === modoMedicion;
        boton.classList.toggle('activo', activo);
        boton.setAttribute('aria-pressed', String(activo));
    });
}

function activarMedicion(modo, texto) {
    if (modoMarcadorCoordenadas) alternarMarcadorCoordenadasGIS();
    terminarEdicionMedicion();
    modoMedicion = modo;
    actualizarModoMedicion();
    puntosMedicion = [];
    capaBorradorGIS.clearLayers();
    mapa.removeLayer(indicadorAjuste);
    mapa.addLayer(capaMediciones);
    mostrarResultadoMedicion(texto);
}

function activarMedicionDistancia() {
    activarMedicion("distancia", "Marca dos puntos. El cursor se ajusta a vértices cercanos.");
}

function activarDibujoLinea() {
    activarMedicion("linea", "Marca al menos dos vértices y pulsa Finalizar dibujo.");
}

function activarDibujoPoligono() {
    activarMedicion("poligono", "Marca al menos tres vértices y pulsa Finalizar dibujo o pulsa cerca del primer vértice.");
}

function registrarPuntoMedicion(coordenadas) {
    if (modoMedicion === null) return;

    const puntoOriginal = L.latLng(coordenadas);
    if (modoMedicion === "poligono" && puntosMedicion.length >= 3 &&
        mapa.latLngToContainerPoint(puntosMedicion[0]).distanceTo(
            mapa.latLngToContainerPoint(puntoOriginal)
        ) <= RADIO_AJUSTE_PIXELES) {
        finalizarMedicion();
        return;
    }

    const punto = buscarVerticeCercano(puntoOriginal) || puntoOriginal;
    if (Math.abs(punto.lng) > 180) {
        mostrarResultadoMedicion("Marca el punto dentro del intervalo de longitud de −180° a 180°.");
        return;
    }
    if (puntosMedicion.length && mapa.distance(puntosMedicion.at(-1), punto) < 0.01) return;

    puntosMedicion.push(punto);
    if (modoMedicion === "distancia" && puntosMedicion.length === 2) {
        finalizarMedicion();
        return;
    }

    capaBorradorGIS.clearLayers();
    dibujarMedicion(puntosMedicion, false, capaBorradorGIS);
    mostrarResultadoMedicion("Vértices marcados: " + puntosMedicion.length +
        (modoMedicion === "distancia" ? ". Marca el segundo punto." : ". Pulsa Finalizar dibujo cuando esté listo."));
}

function dibujarMedicion(puntos, cerrar, grupo) {
    const forma = cerrar ? L.polygon : L.polyline;
    const geometria = forma(puntos, {
        color: "#7c3aed",
        weight: 3,
        fillColor: "#a78bfa",
        fillOpacity: 0.25,
        interactive: false
    }).addTo(grupo);
    let longitud = 0;
    for (const [a, b] of segmentos(puntos, cerrar)) {
        const distancia = mapa.distance(a, b);
        longitud += distancia;
        const medio = L.latLng((a.lat + b.lat) / 2, (a.lng + b.lng) / 2);
        crearEtiquetaMedicion(medio, formatearNumeroGIS(distancia) + " m", grupo);
    }
    puntos.forEach(punto => dibujarPuntoMedicion(punto, grupo));

    const area = cerrar ? calcularSuperficieGeografica(puntos) : null;
    if (cerrar) {
        crearEtiquetaMedicion(geometria.getCenter(), "Área: " + formatearNumeroGIS(area) + " m²",
            grupo, "#6d28d9", true);
    }
    return { longitud, area };
}

function redibujarMedicion(medicion) {
    medicion.visual.clearLayers();
    medicion.metricas = dibujarMedicion(medicion.puntos, medicion.poligono, medicion.visual);
}

function resumenMedicion(medicion) {
    const { longitud, area } = medicion.metricas;
    return medicion.nombre + (medicion.poligono ?
        " · Área aproximada: " + formatearNumeroGIS(area) + " m² · Perímetro aproximado: " :
        " · Longitud aproximada: ") + formatearNumeroGIS(longitud) + " m";
}

function cancelarBorradorMedicion() {
    modoMedicion = null;
    actualizarModoMedicion();
    puntosMedicion = [];
    capaBorradorGIS.clearLayers();
    mapa.removeLayer(indicadorAjuste);
}

function finalizarMedicion() {
    if (modoMedicion === null) return;
    const poligono = modoMedicion === "poligono";
    if (puntosMedicion.length < (poligono ? 3 : 2)) {
        mostrarResultadoMedicion(poligono ? "Marca al menos tres vértices." : "Marca al menos dos vértices.");
        return;
    }
    if (poligono && !anilloValido(puntosMedicion)) {
        mostrarResultadoMedicion("El polígono tiene cruces, vértices repetidos o área nula. Usa Deshacer último vértice para corregirlo.");
        return;
    }

    const id = String(siguienteMedicionGIS++);
    const tipo = poligono ? "Polígono" : modoMedicion === "distancia" ? "Distancia" : "Línea";
    const medicion = {
        nombre: tipo + " " + id,
        puntos: puntosMedicion.slice(),
        poligono,
        visual: L.layerGroup().addTo(capaMediciones),
        edicion: L.layerGroup().addTo(capaMediciones)
    };
    medicionesGIS.set(id, medicion);
    cancelarBorradorMedicion();
    redibujarMedicion(medicion);
    actualizarGestionMediciones(id);
    mostrarResultadoMedicion(resumenMedicion(medicion));
    if (poligono) mapa.fitBounds(L.latLngBounds(medicion.puntos), { padding: [40, 40] });
}

function deshacerVerticeMedicion() {
    if (modoMedicion === null || !puntosMedicion.length) return;
    puntosMedicion.pop();
    capaBorradorGIS.clearLayers();
    if (puntosMedicion.length) dibujarMedicion(puntosMedicion, false, capaBorradorGIS);
    mostrarResultadoMedicion("Vértices marcados: " + puntosMedicion.length);
}

function terminarEdicionMedicion() {
    if (!medicionEnEdicionGIS) return;
    medicionEnEdicionGIS.edicion.clearLayers();
    medicionEnEdicionGIS = null;
    actualizarGestionMediciones();
}

function editarMedicion() {
    if (medicionEnEdicionGIS) {
        terminarEdicionMedicion();
        return;
    }

    const medicion = medicionesGIS.get(listadoMedicionesGIS.value);
    if (!medicion) return;
    if (modoMarcadorCoordenadas) alternarMarcadorCoordenadasGIS();
    cancelarBorradorMedicion();
    mapa.addLayer(capaMediciones);
    medicionEnEdicionGIS = medicion;
    mapa.fitBounds(L.latLngBounds(medicion.puntos), { padding: [40, 40], maxZoom: 19 });

    medicion.puntos.forEach((punto, indice) => {
        const pin = L.marker(punto, {
            draggable: true,
            title: "Desplazar vértice " + (indice + 1),
            icon: L.divIcon({ className: "vertice-edicion-gis", iconSize: [24, 24] })
        }).addTo(medicion.edicion);
        pin.on("dragend", function () {
            const anterior = medicion.puntos[indice];
            medicion.puntos[indice] = pin.getLatLng();
            if (Math.abs(medicion.puntos[indice].lng) > 180 ||
                (medicion.poligono && !anilloValido(medicion.puntos)) ||
                segmentos(medicion.puntos, medicion.poligono).some(([a, b]) => mapa.distance(a, b) < 0.01)) {
                medicion.puntos[indice] = anterior;
                pin.setLatLng(anterior);
                mostrarResultadoMedicion("El desplazamiento no es válido. Se ha conservado el vértice anterior.");
                return;
            }
            redibujarMedicion(medicion);
            mostrarResultadoMedicion(resumenMedicion(medicion));
        });
    });

    actualizarGestionMediciones();
    mostrarResultadoMedicion(resumenMedicion(medicion) + ". Arrastra los vértices verdes.");
    mapa.getContainer().scrollIntoView({ block: "nearest" });
}

function borrarMedicionSeleccionada() {
    const id = listadoMedicionesGIS.value;
    const medicion = medicionesGIS.get(id);
    if (!medicion) return;
    terminarEdicionMedicion();
    capaMediciones.removeLayer(medicion.visual);
    capaMediciones.removeLayer(medicion.edicion);
    medicionesGIS.delete(id);
    actualizarGestionMediciones();
    mostrarResultadoMedicion(medicion.nombre + " eliminada.");
}

function borrarMediciones() {
    terminarEdicionMedicion();
    cancelarBorradorMedicion();
    for (const medicion of medicionesGIS.values()) {
        capaMediciones.removeLayer(medicion.visual);
        capaMediciones.removeLayer(medicion.edicion);
    }
    medicionesGIS.clear();
    actualizarGestionMediciones();
    mostrarResultadoMedicion("Mediciones borradas. Selecciona una herramienta.");
}

function exportarMediciones() {
    return Array.from(medicionesGIS.values(), medicion => {
        const coordinates = medicion.puntos.map(punto => [punto.lng, punto.lat]);
        if (medicion.poligono) coordinates.push(coordinates[0]);
        return {
            type: "Feature",
            geometry: medicion.poligono ? { type: "Polygon", coordinates: [coordinates] } :
                { type: "LineString", coordinates },
            properties: {
                nombre: medicion.nombre,
                ...(medicion.poligono ? {
                    superficie_aproximada_m2: medicion.metricas.area,
                    perimetro_aproximado_m: medicion.metricas.longitud
                } : { longitud_aproximada_m: medicion.metricas.longitud })
            }
        };
    });
}

listadoMedicionesGIS.addEventListener("change", function () {
    terminarEdicionMedicion();
    actualizarGestionMediciones();
    const medicion = medicionesGIS.get(listadoMedicionesGIS.value);
    if (medicion) mostrarResultadoMedicion(resumenMedicion(medicion));
});
botonEditarMedicionGIS.addEventListener("click", editarMedicion);
botonBorrarMedicionGIS.addEventListener("click", borrarMedicionSeleccionada);
actualizarGestionMediciones();

/* ==========================================
   17. BARRA DE NAVEGACIÓN PROFESIONAL
   ========================================== */

// Historial de posiciones y niveles de zoom
let historialVistas = [];
let indiceHistorial = -1;
let navegandoPorHistorial = false;

// Botones de navegación
let botonAtrasMapa = null;
let botonAdelanteMapa = null;


// Guardar la vista inicial
function guardarVistaMapa() {

    if (navegandoPorHistorial) {
        return;
    }

    const centro = mapa.getCenter();

    const vista = {
        lat: centro.lat,
        lng: centro.lng,
        zoom: mapa.getZoom()
    };

    // Evitar duplicar la misma vista
    if (indiceHistorial >= 0) {

        const anterior = historialVistas[indiceHistorial];

        if (
            Math.abs(anterior.lat - vista.lat) < 0.0000001 &&
            Math.abs(anterior.lng - vista.lng) < 0.0000001 &&
            anterior.zoom === vista.zoom
        ) {
            return;
        }
    }

    // Si retrocedimos, descartar vistas futuras
    historialVistas = historialVistas.slice(
        0,
        indiceHistorial + 1
    );

    historialVistas.push(vista);

    // Limitar el historial a 100 vistas
    if (historialVistas.length > 100) {
        historialVistas.shift();
    }

    indiceHistorial = historialVistas.length - 1;

    actualizarBotonesHistorial();
}


// Activar o desactivar las flechas
function actualizarBotonesHistorial() {

    if (botonAtrasMapa) {
        botonAtrasMapa.disabled = indiceHistorial <= 0;
    }

    if (botonAdelanteMapa) {
        botonAdelanteMapa.disabled =
            indiceHistorial >= historialVistas.length - 1;
    }
}


// Retroceder una vista
function retrocederVistaMapa() {

    if (indiceHistorial <= 0) {
        return;
    }

    indiceHistorial--;

    recuperarVistaMapa(historialVistas[indiceHistorial]);
}


// Avanzar una vista
function avanzarVistaMapa() {

    if (indiceHistorial >= historialVistas.length - 1) {
        return;
    }

    indiceHistorial++;

    recuperarVistaMapa(historialVistas[indiceHistorial]);
}


// Recuperar una posición del historial
function recuperarVistaMapa(vista) {

    navegandoPorHistorial = true;

    mapa.stop();

    mapa.setView(
        [vista.lat, vista.lng],
        vista.zoom,
        { animate: false }
    );

    navegandoPorHistorial = false;

    actualizarBotonesHistorial();
}


// Registrar cambios de vista
mapa.on("moveend", guardarVistaMapa);

// Registrar la posición inicial
guardarVistaMapa();


// Centrar en mi ubicación puntual
function irMiUbicacionDesdeMapa() {

    if (typeof mostrarMiUbicacion === "function") {
        mostrarMiUbicacion();
    } else {
        alert("La función de ubicación no está disponible.");
    }
}


// Activar o detener seguimiento continuo
function alternarSeguimientoDesdeMapa() {

    if (idSeguimientoGPS === null) {
        iniciarSeguimientoGPS();
    } else {
        detenerSeguimientoGPS();
    }
}


// Entrar o salir de pantalla completa
async function alternarPantallaCompletaMapa() {

    const elementoMapa = mapa.getContainer();

    try {

        if (document.fullscreenElement) {

            await document.exitFullscreen();

        } else {

            await elementoMapa.requestFullscreen();

        }

    } catch (error) {

        console.error("Error de pantalla completa:", error);

        alert(
            "No se pudo activar la pantalla completa."
        );
    }
}


// Reajustar dimensiones del mapa
document.addEventListener(
    "fullscreenchange",
    function () {

        setTimeout(function () {
            mapa.invalidateSize();
        }, 100);
    }
);


// CREAR LOS BOTONES LEAFLET

const ControlNavegacionProfesional = L.Control.extend({

    options: {
        position: "topleft"
    },

    onAdd: function () {

        const contenedor = L.DomUtil.create(
            "div",
            "barra-mapa-profesional leaflet-bar"
        );
        contenedor.setAttribute("role", "group");
        contenedor.setAttribute("aria-label", "Navegación y GPS");

        // Evitar que los clics en los botones
        // se interpreten como clics sobre el mapa
        L.DomEvent.disableClickPropagation(contenedor);

        L.DomEvent.disableScrollPropagation(contenedor);

        function crearBoton(simbolo, titulo, funcion) {

            const boton = L.DomUtil.create(
                "button",
                "boton-mapa-profesional",
                contenedor
            );

            boton.type = "button";
            boton.innerHTML = simbolo;
            boton.title = titulo;
            boton.setAttribute("aria-label", titulo);

            L.DomEvent.on(
                boton,
                "click",
                function (evento) {

                    L.DomEvent.stop(evento);

                    funcion();
                }
            );

            return boton;
        }

        // Botón ubicación puntual
        crearBoton(
            "⊙",
            "Mostrar mi ubicación",
            irMiUbicacionDesdeMapa
        );

        // Botón seguimiento continuo
        crearBoton(
            "⌖",
            "Iniciar o detener seguimiento GPS",
            alternarSeguimientoDesdeMapa
        );

        // Botón pantalla completa
        crearBoton(
            "⛶",
            "Pantalla completa",
            alternarPantallaCompletaMapa
        );

        // Botón atrás
        botonAtrasMapa = crearBoton(
            "←",
            "Vista anterior",
            retrocederVistaMapa
        );

        // Botón adelante
        botonAdelanteMapa = crearBoton(
            "→",
            "Vista siguiente",
            avanzarVistaMapa
        );

        actualizarBotonesHistorial();

        return contenedor;
    }
});


// Añadir la barra al mapa
mapa.addControl(new ControlNavegacionProfesional());

/* ==========================================
   18. COORDENADAS, ESCALA Y MARCADORES
   ========================================== */

// Sistema de referencia activo
let sistemaCoordenadasGIS = "EPSG:25830";

// Modo de colocación de marcadores
let modoMarcadorCoordenadas = false;

// Última posición del cursor
let ultimaPosicionCursorGIS = null;

// Elementos de la barra
let textoCoordenadasGIS = null;
let botonMarcadorGIS = null;

// Capa de marcadores de coordenadas
const capaMarcadoresGIS = L.layerGroup().addTo(mapa);


// DEFINIR ETRS89 / UTM ZONA 30N

if (typeof proj4 !== "undefined") {

    proj4.defs(
        "EPSG:25830",
        "+proj=utm +zone=30 +ellps=GRS80 " +
        "+units=m +no_defs +type=crs"
    );
}


// FORMATEAR UN NÚMERO

function formatearNumeroGIS(valor, decimales = 2) {

    return Number(valor).toLocaleString("es-ES", {
        minimumFractionDigits: decimales,
        maximumFractionDigits: decimales
    });
}


// CONVERTIR COORDENADAS

function convertirCoordenadasGIS(coordenadas) {

    const lat = coordenadas.lat;
    const lon = coordenadas.lng;

    // WGS84: latitud y longitud en grados
    if (sistemaCoordenadasGIS === "EPSG:4326") {

        return (
            "Lat: " + lat.toFixed(6) + "°" +
            " | Lon: " + lon.toFixed(6) + "°"
        );
    }

    // Web Mercator: metros proyectados
    if (sistemaCoordenadasGIS === "EPSG:3857") {

        const punto = L.CRS.EPSG3857.project(
            coordenadas
        );

        return (
            "X: " + formatearNumeroGIS(punto.x) +
            " m | Y: " + formatearNumeroGIS(punto.y) +
            " m"
        );
    }

    // ETRS89 / UTM 30N
    if (sistemaCoordenadasGIS === "EPSG:25830") {

        if (typeof proj4 === "undefined") {
            return "Proj4js no está disponible";
        }

        const resultado = proj4(
            "EPSG:4326",
            "EPSG:25830",
            [lon, lat]
        );

        return (
            "E: " + formatearNumeroGIS(resultado[0]) +
            " | N: " + formatearNumeroGIS(resultado[1]) +
            " m"
        );
    }

    return "Sistema de coordenadas desconocido";
}


// ACTUALIZAR TEXTO DE LA BARRA

function actualizarTextoCoordenadasGIS(coordenadas) {

    if (!textoCoordenadasGIS) {
        return;
    }

    textoCoordenadasGIS.textContent =
        convertirCoordenadasGIS(coordenadas);

    textoCoordenadasGIS.title =
        convertirCoordenadasGIS(coordenadas);
}


// ACTUALIZAR CON EL MOVIMIENTO DEL CURSOR

mapa.on("mousemove", function (evento) {

    ultimaPosicionCursorGIS = evento.latlng;

    actualizarTextoCoordenadasGIS(
        evento.latlng
    );
});


// ACTIVAR O DESACTIVAR MARCADOR

function alternarMarcadorCoordenadasGIS() {

    // No combinar la herramienta con el dibujo activo
    if (
        !modoMarcadorCoordenadas &&
        modoMedicion !== null
    ) {
        alert(
            "Finaliza o borra primero la medición " +
            "que estás dibujando."
        );
        return;
    }

    modoMarcadorCoordenadas =
        !modoMarcadorCoordenadas;

    if (botonMarcadorGIS) {

        botonMarcadorGIS.classList.toggle(
            "activo",
            modoMarcadorCoordenadas
        );

        botonMarcadorGIS.title =
            modoMarcadorCoordenadas
                ? "Desactivar marcador"
                : "Colocar marcador de coordenadas";
        botonMarcadorGIS.setAttribute("aria-label", botonMarcadorGIS.title);
        botonMarcadorGIS.setAttribute("aria-pressed", String(modoMarcadorCoordenadas));
    }

    mapa.getContainer().style.cursor =
        modoMarcadorCoordenadas
            ? "crosshair"
            : "";
}


// COLOCAR LA CHINCHETA EN EL MAPA

function colocarMarcadorCoordenadasGIS(coordenadas) {

    // Limpiar la chincheta anterior.
    // Si después queremos varias, cambiaremos esto.
    capaMarcadoresGIS.clearLayers();

    const iconoMarcador = L.divIcon({
        className: "",
        html: '<div class="marcador-coordenadas-gis"></div>',
        iconSize: [23, 23],
        iconAnchor: [11, 23],
        popupAnchor: [0, -24]
    });

    const marcador = L.marker(coordenadas, {
        icon: iconoMarcador
    }).addTo(capaMarcadoresGIS);

    marcador.bindPopup(
        "<b>📍 Punto marcado</b><br><br>" +
        "<b>Sistema:</b> " +
        sistemaCoordenadasGIS + "<br>" +
        convertirCoordenadasGIS(coordenadas)
    ).openPopup();

    // El modo marcador queda desactivado
    alternarMarcadorCoordenadasGIS();
}


// REGISTRAR UN CLIC PARA COLOCAR MARCADOR

function procesarClicMarcadorGIS(coordenadas) {

    if (!modoMarcadorCoordenadas) {
        return false;
    }

    colocarMarcadorCoordenadasGIS(
        L.latLng(coordenadas)
    );

    return true;
}


// CREAR CONTROL INFERIOR

const ControlCoordenadasGIS = L.Control.extend({

    options: {
        position: "bottomleft"
    },

    onAdd: function () {

        const contenedor = L.DomUtil.create(
            "div",
            "barra-coordenadas-gis"
        );

        L.DomEvent.disableClickPropagation(
            contenedor
        );

        L.DomEvent.disableScrollPropagation(
            contenedor
        );

        // Fila principal
        const fila = L.DomUtil.create(
            "div",
            "fila-coordenadas-gis",
            contenedor
        );

        // Botón para colocar marcador
        botonMarcadorGIS = L.DomUtil.create(
            "button",
            "boton-coordenadas-gis",
            fila
        );

        botonMarcadorGIS.type = "button";
        botonMarcadorGIS.textContent = "📍";
        botonMarcadorGIS.title =
            "Colocar marcador de coordenadas";
        botonMarcadorGIS.setAttribute("aria-label", botonMarcadorGIS.title);
        botonMarcadorGIS.setAttribute("aria-pressed", "false");

        L.DomEvent.on(
            botonMarcadorGIS,
            "click",
            function (evento) {
                L.DomEvent.stop(evento);
                alternarMarcadorCoordenadasGIS();
            }
        );

        // Texto de coordenadas
        textoCoordenadasGIS = L.DomUtil.create(
            "span",
            "valor-coordenadas-gis",
            fila
        );

        textoCoordenadasGIS.textContent =
            "Mueve el cursor por el mapa";

        // Flecha desplegable
        const botonSistemas = L.DomUtil.create(
            "button",
            "boton-coordenadas-gis",
            fila
        );

        botonSistemas.type = "button";
        botonSistemas.textContent = "⌃";
        botonSistemas.title =
            "Seleccionar sistema de coordenadas";
        botonSistemas.setAttribute("aria-label", botonSistemas.title);

        botonSistemas.setAttribute(
            "aria-expanded",
            "false"
        );

        // Panel de sistemas
        const panelSistemas = L.DomUtil.create(
            "div",
            "selector-sistemas-gis",
            contenedor
        );
        panelSistemas.id = "sistemasCoordenadasGIS";
        botonSistemas.setAttribute("aria-controls", panelSistemas.id);

        const opciones = [
            {
                codigo: "EPSG:25830",
                nombre: "ETRS89 / UTM 30N"
            },
            {
                codigo: "EPSG:4326",
                nombre: "WGS84 geográficas"
            },
            {
                codigo: "EPSG:3857",
                nombre: "WGS84 / Web Mercator"
            }
        ];

        opciones.forEach(function (opcion) {

            const etiqueta = L.DomUtil.create(
                "label",
                "",
                panelSistemas
            );

            const radio = L.DomUtil.create(
                "input",
                "",
                etiqueta
            );

            radio.type = "radio";
            radio.name = "sistemaGIS";
            radio.value = opcion.codigo;

            radio.checked =
                opcion.codigo === sistemaCoordenadasGIS;

            etiqueta.appendChild(
                document.createTextNode(
                    opcion.nombre +
                    " (" + opcion.codigo + ")"
                )
            );

            radio.addEventListener(
                "change",
                function () {

                    sistemaCoordenadasGIS =
                        opcion.codigo;

                    actualizarTextoCoordenadasGIS(
                        ultimaPosicionCursorGIS ||
                        mapa.getCenter()
                    );
                }
            );
        });

        // Mostrar y ocultar el selector
        L.DomEvent.on(
            botonSistemas,
            "click",
            function (evento) {

                L.DomEvent.stop(evento);

                const visible =
                    panelSistemas.classList.toggle(
                        "visible"
                    );

                if (visible) {
                    fichaEntidad.hidden = true;
                    cerrarDesplegableMapa('contenidoLeyendaGIS');
                }

                botonSistemas.textContent =
                    visible ? "⌄" : "⌃";

                botonSistemas.setAttribute(
                    "aria-expanded",
                    String(visible)
                );
            }
        );

        return contenedor;
    }
});


// AÑADIR EL CONTROL AL MAPA

mapa.addControl(
    new ControlCoordenadasGIS()
);


// ESCALA GRÁFICA AUTOMÁTICA

L.control.scale({
    position: "bottomleft",
    metric: true,
    imperial: false,
    maxWidth: 110,
    updateWhenIdle: false
}).addTo(mapa);


// MOSTRAR COORDENADAS INICIALES

actualizarTextoCoordenadasGIS(
    mapa.getCenter()
);


/* ==========================================
   19. BARRA LATERAL DE HERRAMIENTAS GIS
   ========================================== */

const ControlHerramientasGIS = L.Control.extend({

    options: {
        position: "topright"
    },

    onAdd: function () {

        const contenedor = L.DomUtil.create(
            "div",
            "barra-herramientas-gis"
        );
        contenedor.setAttribute("role", "group");
        contenedor.setAttribute("aria-label", "Medición y dibujo");

        // Evitar que los clics sobre la barra
        // activen las herramientas del mapa
        L.DomEvent.disableClickPropagation(contenedor);
        L.DomEvent.disableScrollPropagation(contenedor);

        // Función auxiliar para crear botones
        function crearBoton(simbolo, titulo, funcion, modo) {

            const boton = L.DomUtil.create(
                "button",
                "boton-herramienta-gis",
                contenedor
            );

            boton.type = "button";
            boton.textContent = simbolo;
            boton.title = titulo;
            boton.setAttribute("aria-label", titulo);

            if (modo) {
                boton.dataset.modoMedicion = modo;
                boton.setAttribute("aria-pressed", "false");
            }

            L.DomEvent.on(
                boton,
                "click",
                function (evento) {

                    L.DomEvent.stop(evento);

                    funcion();

                }
            );

            return boton;
        }

        // MEDIR DISTANCIA
        crearBoton(
            "📏",
            "Medir distancia",
            activarMedicionDistancia,
            "distancia"
        );

        // DIBUJAR POLÍGONO
        crearBoton(
            "🔷",
            "Dibujar polígono",
            activarDibujoPoligono,
            "poligono"
        );

        crearBoton("╱", "Dibujar línea", activarDibujoLinea, "linea");
        crearBoton("↶", "Deshacer último vértice", deshacerVerticeMedicion);

        // FINALIZAR DIBUJO
        crearBoton(
            "✅",
            "Finalizar dibujo",
            () => {
                cancelarClicsFondo(true);
                finalizarMedicion();
            }
        );

        // BORRAR MEDICIONES
        crearBoton(
            "🗑️",
            "Borrar mediciones",
            borrarMediciones
        );

        // SEPARADOR VISUAL
        L.DomUtil.create(
            "div",
            "separador-herramientas-gis",
            contenedor
        );

        // MOSTRAR / OCULTAR DISTANCIAS
        crearBoton(
            "👁️",
            "Mostrar u ocultar distancias",
            alternarDistancias
        );

        return contenedor;
    }
});


// Añadir la barra lateral al mapa
selectorCapasGIS.addTo(mapa);
const herramientasGIS = new ControlHerramientasGIS().addTo(mapa);
const controlTematico = iniciarControlTematico(mapa, () => {
    selectorCapasGIS.collapse();
    cerrarDesplegableMapa('sistemasCoordenadasGIS');
    cerrarDesplegableMapa('contenidoLeyendaGIS');
});
const controlCapasMapa = selectorCapasGIS.getContainer();
const iconoCapasMapa = controlCapasMapa.querySelector('.leaflet-control-layers-toggle');
iconoCapasMapa.title = 'Capas';
iconoCapasMapa.setAttribute('aria-label', 'Capas');
iconoCapasMapa.addEventListener('focus', () => controlTematico.cerrar());
iconoCapasMapa.addEventListener('click', () => controlTematico.cerrar());

// El listado se abre por clic o teclado y queda accesible fuera del icono.
L.DomEvent.off(controlCapasMapa, 'mouseenter mouseleave');
controlCapasMapa.addEventListener('click', evento => evento.stopPropagation());
controlCapasMapa.addEventListener('keydown', evento => {
    evento.stopPropagation();
    if (evento.key === 'Escape') {
        selectorCapasGIS.collapse();
        iconoCapasMapa.focus({ preventScroll: true });
        selectorCapasGIS.collapse();
    }
});
const zonaSuperiorMapa = mapa.getContainer().querySelector('.zona-superior-mapa-gis');
const barraNavegacionMapa = mapa.getContainer().querySelector('.barra-mapa-profesional');
const barraCoordenadasMapa = mapa.getContainer().querySelector('.barra-coordenadas-gis');
const barraHerramientasMapa = herramientasGIS.getContainer();

function ajustarListadoCapas() {
    const control = controlCapasMapa.getBoundingClientRect();
    const herramientas = barraHerramientasMapa.getBoundingClientRect();
    const derecha = herramientas.left - 8;
    const izquierda = barraNavegacionMapa.getBoundingClientRect().right + 8;
    const superior = Math.max(zonaSuperiorMapa.getBoundingClientRect().bottom + 6, control.top);
    const inferior = barraCoordenadasMapa.getBoundingClientRect().top - 8;
    controlCapasMapa.style.setProperty('--capas-derecha', (control.right - derecha) + 'px');
    controlCapasMapa.style.setProperty('--capas-superior', (superior - control.top) + 'px');
    controlCapasMapa.style.setProperty('--capas-ancho', Math.max(80, derecha - izquierda) + 'px');
    controlCapasMapa.style.setProperty('--capas-alto', Math.max(44, inferior - superior) + 'px');
    const tematico = controlTematico.contenedor.getBoundingClientRect();
    const raizTematica = controlTematico.contenedor.style;
    raizTematica.setProperty('--tematicas-arriba', (superior - tematico.top) + 'px');
    raizTematica.setProperty('--tematicas-derecha', (tematico.right - derecha) + 'px');
    raizTematica.setProperty('--tematicas-ancho', Math.max(80, derecha - izquierda) + 'px');
    raizTematica.setProperty('--tematicas-alto', Math.max(48, inferior - superior) + 'px');
    barraHerramientasMapa.style.setProperty('--herramientas-alto',
        Math.max(48, inferior - herramientas.top - tematico.height - 6) + 'px');
}

const observarEspacioCapas = new ResizeObserver(ajustarListadoCapas);
for (const elemento of [mapa.getContainer(), zonaSuperiorMapa, barraNavegacionMapa,
    barraHerramientasMapa, barraCoordenadasMapa, controlTematico.contenedor]) {
    observarEspacioCapas.observe(elemento);
}
ajustarListadoCapas();

/* ==========================================
   20. CAPAS DEL GEOPORTAL GIS
   ========================================== */

/* ==========================================
   21. LEYENDA CARTOGRÁFICA
   ========================================== */

const ControlLeyendaGIS = L.Control.extend({

    options: {
        position: "bottomright"
    },

    onAdd: function () {

        const leyenda = L.DomUtil.create(
            "div",
            "leyenda-geoparcelas"
        );

        const contenido = L.DomUtil.create(
            "div",
            "leyenda-geoparcelas-contenido",
            leyenda
        );
        contenido.id = "contenidoLeyendaGIS";
        contenido.hidden = true;

        contenido.innerHTML =
            '<div data-leyenda-proyecto="0" hidden><span style="color:#b91c1c;">━━</span> </div>' +
            '<div data-leyenda-proyecto="1" hidden><span style="color:#b91c1c;">━━</span> </div>' +

            '<div id="leyendaContornoGIS"><span style="color:blue;">┄┄</span> Contorno simplificado</div>' +
            '<div id="leyendaMedicionesGIS"><span style="color:#7c3aed;">━━</span> Mediciones y dibujos</div>' +

            '<span style="color:#16a34a;">●</span> ' +
            'Vértice seleccionado<br>' +
            '<span style="color:#f59e0b;">■</span> Zona o entidad seleccionada';

        configuracion.proyectos.forEach(({ nombre }, indice) => {
            contenido.querySelector('[data-leyenda-proyecto="' + indice + '"]').append('Zonas de estudio ' + nombre);
        });

        const boton = L.DomUtil.create(
            "button",
            "leyenda-geoparcelas-boton",
            leyenda
        );
        boton.type = "button";
        boton.textContent = "📋 Leyenda";
        boton.setAttribute("aria-controls", contenido.id);
        boton.setAttribute("aria-expanded", "false");

        boton.addEventListener("click", function () {
            contenido.hidden = !contenido.hidden;
            if (!contenido.hidden) {
                controlTematico.cerrar();
                fichaEntidad.hidden = true;
                cerrarDesplegableMapa('sistemasCoordenadasGIS');
            }
            boton.setAttribute("aria-expanded", String(!contenido.hidden));
        });

        L.DomEvent.disableClickPropagation(leyenda);
        L.DomEvent.disableScrollPropagation(leyenda);

        return leyenda;
    }
});

mapa.addControl(new ControlLeyendaGIS());
for (const [capa, id] of [[capaSimplificada, 'leyendaContornoGIS'], [capaMediciones, 'leyendaMedicionesGIS']]) {
    const entrada = document.getElementById(id);
    const sincronizar = () => { entrada.hidden = !mapa.hasLayer(capa); };
    capa.on('add remove', sincronizar);
    sincronizar();
}
observarEspacioCapas.observe(mapa.getContainer().querySelector('.leyenda-geoparcelas'));

const mostrarVertices = iniciarVerticesParcelas({
    mapa, capaSimplificada, capaEtiquetasDistancia, calcularSuperficieGeografica,
    formatearNumeroGIS, seleccionarVertice, procesarHerramientaMapa, limpiarDestino: limpiarDestinoParcela
});
let comparacionForestal;
const sodes = iniciarSodes({ mapa, control: controlTematico, abrirFichaEntidad, procesarHerramientaMapa });
const geoportal = iniciarGeoportal({
    buscarSodes: sodes.buscar,
    alSeleccionarZona: nombre => comparacionForestal?.sincronizar(nombre),
    mapa, mapaTopografico, mapaSatelite, urlTopografico, urlSatelite, nombresMapasBase,
    selectorCapasGIS, capaSimplificada, capaEtiquetasDistancia,
    capaMediciones, capaMarcadoresGIS, abrirFichaEntidad, cerrarFichaEstudio, procesarHerramientaMapa, configuracion,
    calcularSuperficieGeografica, formatearNumeroGIS, exportarMediciones, mostrarVertices,
    limpiarVertices() {
        capaSimplificada.clearLayers();
        capaEtiquetasDistancia.clearLayers();
        limpiarDestinoParcela();
        document.getElementById('tablaVertices').replaceChildren();
        document.getElementById('tituloVerticesGIS').textContent = 'Ninguna zona seleccionada';
        document.getElementById('resultadoPerimetro').replaceChildren();
        document.getElementById('avisoVerticesGIS').textContent = '';
    }
});

const paneTematico = mapa.createPane('mapaVectoresTematicos');
paneTematico.style.zIndex = '390';
// Un único Canvas permite consultar cualquier capa temática aunque haya varias visibles.
const renderer = L.canvas({ pane: 'mapaVectoresTematicos', padding: 0.15 });
function retirarRendererVacio() {
    let enUso = false;
    mapa.eachLayer(capa => { if (capa.options?.renderer === renderer) enUso = true; });
    if (!enUso) mapa.removeLayer(renderer);
}

const capasTematicas = { mapa, registrarCapaTematica: controlTematico.registrar, renderer, retirarRendererVacio, procesarHerramientaMapa };
const fuentesMFE = [configuracion.mfe, ...configuracion.mfeIncendios].map(fuente => ({
    ...fuente,
    archivoCuadriculas: configuracion.proyectos.find(proyecto => proyecto.id === fuente.proyecto).archivo
}));
const { seleccion: seleccionForestal, cargarAnalisis } = iniciarCapaForestal({
    ...capasTematicas, abrirFichaForestal, cerrarFichaForestal, formatearNumeroGIS, fuentes: fuentesMFE
});
comparacionForestal = iniciarComparacionForestal({
    fuentes: fuentesMFE, cargarAnalisis, encuadrarZona: geoportal.encuadrarZona, formatear: formatearNumeroGIS
});
const seleccionSigpac = iniciarSigpac({ ...capasTematicas, abrirFichaSigpac, cerrarFichaSigpac });
const seleccionIncendios = iniciarPerimetrosIncendios({
    ...capasTematicas, abrirFichaIncendio, cerrarFichaIncendio
});
iniciarAnalisisIncendios({ mapa, formatear: formatearNumeroGIS, procesarHerramientaMapa });
const terrenoGIS = iniciarTerreno({
    mapa, registrarCapaTematica: controlTematico.registrar, abrirFichaRaster, cerrarFichaRaster,
    limpiarAvisoConsulta: limpiarAvisoConsultaRaster,
    prepararConsulta(nombre) {
        controlTematico.cerrar();
        document.getElementById('estadoConsultaRasterGIS').textContent = 'Pulsa el mapa para consultar ' + nombre + '.';
        mapa.getContainer().focus({ preventScroll: true });
    }
});

mapa.on('layeradd layerremove', ({ layer }) => {
    const indice = geoportal.gruposProyecto.indexOf(layer);
    if (indice !== -1) {
        document.querySelector('[data-leyenda-proyecto="' + indice + '"]').hidden = !mapa.hasLayer(layer);
    }
});
geoportal.cargarProyecto();

function quitarSeleccionMapa() {
    const perfil = sodes.deseleccionar();
    const estudio = geoportal.deseleccionarEntidad();
    const forestal = seleccionForestal.deseleccionar();
    const sigpac = seleccionSigpac.deseleccionar();
    const incendio = seleccionIncendios.deseleccionar();
    return terrenoGIS.deseleccionar() || perfil || incendio || sigpac || forestal || estudio;
}

mapa.on('dblclick', evento => {
    const original = evento.originalEvent;
    if (original?.button > 0) return;
    cancelarClicsFondo();
    if (modoMedicion !== null || medicionEnEdicionGIS || modoMarcadorCoordenadas || quitarSeleccionMapa()) return;
    const zoom = mapa.getZoom() + (original?.shiftKey ? -1 : 1) * mapa.options.zoomDelta;
    mapa.setZoomAround(evento.containerPoint, zoom);
});

mapa.getContainer().addEventListener('keydown', evento => {
    if (evento.key !== 'Escape' || evento.defaultPrevented ||
        evento.target.closest('input, textarea, select, [contenteditable], [role="dialog"]')) return;
    cancelarClicsFondo();
    if (popupMapa && popupMapa !== marcadorVerticeSeleccionado?.getPopup()) {
        mapa.closePopup();
    } else if (modoMedicion !== null) {
        cancelarBorradorMedicion();
        mostrarResultadoMedicion('Dibujo o medición en curso cancelados.');
    } else if (medicionEnEdicionGIS) {
        terminarEdicionMedicion();
    } else if (modoMarcadorCoordenadas) {
        alternarMarcadorCoordenadasGIS();
    } else if (!quitarSeleccionMapa()) {
        return;
    }
    evento.preventDefault();
    evento.stopPropagation();
});
