# Calicatas SODES en local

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

## Publicación futura

Mantén la base local separada del visor. Una publicación requiere seleccionar explícitamente los perfiles autorizados y aprobar por separado los campos de los puntos, fichas, observaciones y mediciones. Genera un GeoJSON mínimo y JSON de fichas revisadas, unidos por código. No vuelques atributos completos. Revisa derechos, personas y metadatos de cada fotografía. No expongas la base local a GitHub Pages. Una API futura deberá usar un rol de lectura limitado a vistas aprobadas, autenticación cuando proceda y respuestas con campos expresamente permitidos.
