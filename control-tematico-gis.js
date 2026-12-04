export function iniciarControlTematico(mapa, alAbrir, categoriasPendientes = []) {
    const control = L.control({ position: 'topright' });
    const contenedor = L.DomUtil.create('div', 'leaflet-bar control-tematico-gis');
    const boton = document.createElement('button');
    boton.type = 'button';
    boton.className = 'boton-tematico-gis';
    boton.title = 'Capas temáticas';
    boton.setAttribute('aria-label', boton.title);
    boton.setAttribute('aria-controls', 'panelTematicoGIS');
    boton.setAttribute('aria-expanded', 'false');
    boton.textContent = '🗺️';

    const panel = document.createElement('section');
    panel.id = 'panelTematicoGIS';
    panel.className = 'panel-tematico-gis';
    panel.setAttribute('aria-labelledby', 'tituloTematicoGIS');
    panel.hidden = true;
    const cabecera = document.createElement('header');
    const titulo = document.createElement('h3');
    titulo.id = 'tituloTematicoGIS';
    titulo.textContent = boton.title;
    const cierre = document.createElement('button');
    cierre.type = 'button';
    cierre.textContent = '×';
    cierre.setAttribute('aria-label', 'Cerrar capas temáticas');
    cabecera.append(titulo, cierre);
    const nota = document.createElement('p');
    nota.className = 'aviso';
    nota.textContent = 'Las capas se cargan al activarlas. Las capas pendientes de redistribución requieren sus archivos autorizados.';
    panel.append(cabecera, nota);
    contenedor.append(boton, panel);

    function cerrar(devolverFoco = false) {
        if (panel.hidden) return;
        panel.hidden = true;
        boton.setAttribute('aria-expanded', 'false');
        if (devolverFoco) boton.focus({ preventScroll: true });
    }

    boton.addEventListener('click', () => {
        if (!panel.hidden) {
            cerrar();
            return;
        }
        alAbrir();
        panel.hidden = false;
        boton.setAttribute('aria-expanded', 'true');
    });
    cierre.addEventListener('click', () => cerrar(true));
    contenedor.addEventListener('keydown', evento => {
        evento.stopPropagation();
        if (evento.key === 'Escape' && !panel.hidden) {
            evento.preventDefault();
            cerrar(true);
        }
    });
    L.DomEvent.disableClickPropagation(contenedor);
    L.DomEvent.disableScrollPropagation(contenedor);
    control.onAdd = () => contenedor;
    control.addTo(mapa);

    const grupos = new Map();
    const capas = new Map();
    function registrar(categoria, nombre, capa, ajustes) {
        if (capas.has(capa)) return capas.get(capa);
        if (!grupos.has(categoria)) {
            const grupo = document.createElement('fieldset');
            const leyenda = document.createElement('legend');
            leyenda.textContent = categoria;
            grupo.append(leyenda);
            panel.append(grupo);
            grupos.set(categoria, grupo);
        }
        const etiqueta = document.createElement('label');
        const casilla = document.createElement('input');
        casilla.type = 'checkbox';
        const texto = document.createElement('span');
        texto.textContent = nombre;
        const estado = document.createElement('small');
        estado.className = 'estado-capa-tematica';
        estado.setAttribute('role', 'status');
        etiqueta.append(casilla, texto);
        if (categoriasPendientes.includes(categoria)) {
            const notaCapa = document.createElement('small');
            notaCapa.className = 'estado-capa-tematica';
            notaCapa.textContent = 'Archivo no incluido en la publicación.';
            etiqueta.append(notaCapa);
        }
        etiqueta.append(estado);
        grupos.get(categoria).append(etiqueta);
        if (ajustes) grupos.get(categoria).append(ajustes);
        const sincronizar = () => {
            casilla.checked = mapa.hasLayer(capa);
            if (ajustes) ajustes.hidden = !casilla.checked;
        };
        casilla.addEventListener('change', () => {
            if (casilla.checked) mapa.addLayer(capa);
            else mapa.removeLayer(capa);
        });
        capa.on('add remove', sincronizar);
        sincronizar();
        capas.set(capa, estado);
        return estado;
    }

    return { contenedor, registrar, cerrar };
}
