# Calicatas SODES en local

## Fichas privadas desde PostGIS

Este flujo presupone que los perfiles ya están importados en Geoparcelas_Estudios. No requiere abrir Access ni Excel. Desde la raíz en PowerShell, usa Python 3.13 y psycopg 3. Ejecuta la primera línea solo para regenerar desde PostgreSQL y la segunda para cotejar un lote ya generado.

~~~powershell
python database/fichas_sodes.py
python database/fichas_sodes.py --comprobar
python servidor_local.py --sodes-local
~~~

La exportación solicita la contraseña de postgres por terminal o mediante --ventana. La transacción es de solo lectura y usa una instantánea consistente. Se comprueban los códigos y las posiciones frente al GeoJSON autorizado. Se conservan las filas originales, nulos, identificadores y tipos documentados. Se ordenan los horizontes por el valor numérico de HOR_ORDER_NB sin modificar la cadena original. Las referencias y los diccionarios se recuperan solo por coincidencia literal en los registros seleccionados. Los casos sin correspondencia quedan señalados.

La carpeta ignorada Calicatas/fichas_generadas contiene los JSON por perfil, manifiesto.json con recuentos y huellas SHA-256, y esquema.json con el diccionario de estructura. La revisión local genera Calicatas/diccionario_sodes.csv y Calicatas/revision_publicacion_sodes.md. El análisis automático de texto no acredita anonimización ni derechos de uso. Revisa antes de reemplazar un lote local. No compartas la carpeta, informes, capturas ni archivos privados.

Si ya hay un servidor en el puerto 8010, ciérralo antes de iniciar la versión actual. En http://127.0.0.1:8010/#sodes-local pulsa **Seleccionar fichas_generadas** encima del mapa y elige exclusivamente esa subcarpeta. El diálogo del navegador puede indicar «Subir» al conceder acceso a los archivos. El selector usa la API local de archivos y comprueba el manifiesto en memoria. El servidor no entrega esos JSON. No se guardan en el almacenamiento web. Abre una calicata desde el mapa o el buscador y usa **Cerrar sesión privada** al terminar. Las teselas externas pueden revelar el área del mapa consultada. El selector queda desactivado en GitHub Pages y fuera del origen y fragmento locales indicados.

El gráfico usa longitudes relativas y colores decorativos. Solo aparece con espesores positivos y sucesión continua de límites. El extremo inferior calculado se obtiene sumando el espesor al límite superior para la representación, bajo la hipótesis de escala común. No se añade al JSON como dato medido. No se asignan unidades a los análisis ni se normalizan códigos. Si el espesor falta, no es positivo o hay discontinuidades, la ficha presenta una secuencia sin escala.

Selecciona un tramo o su etiqueta exterior con el ratón, Intro o Espacio. El foco pasa al horizonte y su panel muestra identificación, morfología, propiedades físicas y químicas, otras mediciones y observaciones. Al abrir un panel se marca también su etiqueta. Usa **Volver al perfil vertical** para regresar al gráfico y Escape para cerrar la ficha. En escritorio las columnas se desplazan por separado. En móvil se recorren de arriba abajo.

Cada etiqueta conserva el código de campo original. «Sin dato» distingue la ausencia de un cero. Los códigos sin correspondencia literal y los intervalos por validar llevan avisos. En modo esquemático las etiquetas muestran el inicio y el espesor registrados, sin calcular límites inferiores.

La validación técnica se puede ensayar con `python database/test_fichas_sodes.py`. Las fichas privadas no son una entrada válida para la publicación. Se necesita una proyección independiente con registros y campos expresamente autorizados.

Los scripts leen exclusivamente las copias autorizadas en Calicatas. Git ignora esa carpeta, pero un servidor HTTP iniciado en la raíz podría servirla. Mantén el proyecto privado fuera de directorios compartidos y sirve solo un árbol web sin Calicatas. No incluyas esa carpeta en despliegues, sincronizaciones públicas ni paquetes.

## Ensayo en Windows

Con Python 3.13, Windows PowerShell y Microsoft Access Database Engine (DAO) de la arquitectura instalada, coloca SODES_v1_Final.accdb y coordenadas_puntos_mapa.xlsx en Calicatas. No abras la base para editarla mientras se audita. Desde la raíz:

~~~powershell
python -m pip install openpyxl==3.1.5 pyproj==3.8.0 shapely==2.2.0 "psycopg[binary]==3.3.10"
python database/test_sodes.py
python database/sodes.py
~~~

El lector usa DAO de 32 bits desde Windows de 64 bits. Con ACE de 64 bits añade --ace 64. La prueba de sintaxis opcional requiere pglast. El lector solicita acceso de solo lectura y comprueba Updatable y SHA-256 antes y después. Solo admite tablas locales de tipos revisados, sin abrir objetos de interfaz, vínculos ni consultas guardadas. Si cambia el esquema hay que revisar el lector. No se asignan unidades ausentes ni se interpretan códigos compuestos.

La hoja Puntos del mapa delimita la selección. Se exige una clave PROF_CODE única y se mantiene cada HOR_CODE. Una ficha estructuralmente completa tiene perfil, referencia, armonización y el número declarado de horizontes positivos. Esto no implica que todos los análisis estén informados. El informe separa nulos, vacíos, comentarios y enlaces textuales aparentes. No certifica la inexistencia de imágenes externas.

El ensayo escribe auditoria_sodes.md y auditoria_sodes.json solo en Calicatas y crea puntos_verificados.geojson si el lote supera los controles. Revisa las huellas y fecha de los resultados antes de reutilizarlos. Las salidas son privadas aun cuando contengan pocos campos. No existe una ruta de publicación automática.

## Coordenadas y almacenamiento

Se conservan los grados y las UTM originales, fila, sistema y procedencia. PROJ trabaja sin red, con orden X,Y y sin operaciones aproximadas de sustitución. Se transforma EPSG:25830 a EPSG:4326 y se contrasta con los grados mediante distancia geodésica en GRS80. Los umbrales de coherencia elegidos son 0,02 m frente al redondeo de grados y 0,01 m frente a las UTM de Access. No estiman precisión de campo. Se señala toda longitud fuera del intervalo de −6° a 0° para revisión, sin cambiar de huso. Los GeoJSON usan longitud antes que latitud.

Tras autorizar y revisar la carga, ejecutar sodes.sql manualmente en Geoparcelas_Estudios con PostGIS activo. El esquema separado incluye fuentes, perfiles, horizontes, referencias, armonizacion y catalogos. Las claves y posiciones tienen columnas propias. Los atributos originales, incluidos comentarios, mediciones y nulos, se guardan por fila en JSONB. El diccionario DAO conserva los tipos originales, tamaños, relaciones e índices. Los catálogos sin integridad exigida se mantienen sin imponer equivalencias. El esquema no concede acceso a PUBLIC. Restringe también las cuentas de la base y las copias de seguridad.

Solo después de la revisión local, --importar activa la transacción y --comprobar coteja el lote en modo de lectura. Ambos modos vuelven a auditar los archivos y solicitan la contraseña interactivamente para postgres en localhost, puerto 5432. Las discrepancias hacen fallar el lote sin sobrescribir filas. Para cambiar una fuente o la operación de transformación revisa antes las versiones. GitHub no sincroniza la base ni los originales.

## Puntos públicos y fichas pendientes

La primera edición se ha construido con las posiciones del lote validado antes de su importación, cotejadas con el Excel y las UTM de Access. Se ha creado un documento nuevo con los campos permitidos. El archivo privado de auditoría no se sirve. El visor usa exclusivamente datos/sodes/perfiles.geojson. Cada Feature contiene una geometría Point de dos dimensiones en EPSG:4326 y las propiedades codigo, localidad y capa (SODES). La advertencia geográfica se calcula al presentar el punto. No se incluyen las UTM ni metadatos de la ficha privada.

Desde la raíz, ejecuta `python database/exportar_sodes.py` para comprobar el lote autorizado sin conexión. Tras instalar psycopg 3 puedes ejecutar `python database/exportar_sodes.py --exportar` para regenerarlo desde sodes.perfiles. La conexión local a Geoparcelas_Estudios solicita la contraseña de postgres y abre una transacción de solo lectura. La consulta recupera únicamente los campos públicos y el resultado de controles geométricos. Las filas se ordenan por código y se contrasta la huella SHA-256 del documento canónico antes de reemplazarlo. Si falla, revisa las diferencias en privado. Cambiar la huella requiere una nueva revisión de registros, coordenadas y permisos. Para los ensayos usa `python database/test_exportar_sodes.py`.

El servidor `python servidor_local.py` limita las peticiones a nombres concretos de recursos web incluidos en las excepciones de .gitignore. Reinícialo tras actualizar el proyecto. No compartas la raíz con Live Server ni con http.server.

Para una ficha futura, revisa cada registro y cada campo antes de generar datos/sodes/fichas/CODIGO.json. La raíz debe tener codigo y horizontes en orden científico. Los campos opcionales del panel son referenciaPerfil, descripcion, clasificacion, uso, observaciones, referencia y metadatos. Cada horizonte conserva los identificadores, el orden, la designación, los campos morfológicos y los análisis aprobados que enumera sodes-gis.js. Los nulos se muestran como «Sin dato». No se deducen unidades. Solo después de validar contenido y derechos añade el código a fichasPublicadas y autoriza la ruta exacta del JSON en .gitignore. Todo archivo desplegado es público aunque el panel no lo muestre.

Mantén la base local separada del visor. Una publicación requiere seleccionar explícitamente los perfiles autorizados y aprobar por separado los campos de los puntos, fichas, observaciones y mediciones. Genera un GeoJSON mínimo y JSON de fichas revisadas, unidos por código. No vuelques atributos completos. Revisa derechos, personas y metadatos de cada fotografía. No expongas la base local a GitHub Pages. Una API futura deberá usar un rol de lectura limitado a vistas aprobadas, autenticación cuando proceda y respuestas con campos expresamente permitidos.

## Ensayo sin base de datos

Ejecuta `python servidor_local.py` y abre http://127.0.0.1:8010/prueba-sodes.html. El ejemplo A, Bt1 y Bt2 debe ocupar el 20 %, 30 % y 50 % de la barra. Comprueba también dos y seis horizontes. Los tramos finos mantienen su proporción y se pueden seleccionar por su etiqueta. Los otros cinco casos deben mostrar «Secuencia sin escala». El pH nulo debe indicar «Sin dato».

Usa ↑, ↓, Inicio y Fin en etiquetas o encabezados. Intro o Espacio activa el control. Anterior y Siguiente cambian el horizonte seleccionado y permiten dejar varios abiertos. Gráfico devuelve el foco a su etiqueta.
