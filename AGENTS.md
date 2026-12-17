# Instrucciones de GeoParcelas Estudios

Estas reglas se aplican al proyecto `E:\GALICIA\GeoParcelasEstudios`. El destino autorizado es `https://github.com/AdrianBerzal97/Web-GIS-GeoParcelas.git`, rama `main`. El visor público está en `https://adrianberzal97.github.io/Web-GIS-GeoParcelas/`.

## A. Publicación automática

Para cada modificación solicitada y terminada, guarda los cambios, ejecuta las pruebas disponibles, comprueba los resultados y actualiza la documentación cuando corresponda. Revisa el diff y verifica que el índice carece de información privada. Prepara únicamente los archivos de la tarea, crea un commit descriptivo y ejecuta `git push origin main`. Comprueba el commit en GitHub y verifica el despliegue de GitHub Pages cuando corresponda. Comunica el resultado.

Esta autorización se aplica a futuras tareas de este proyecto sin necesidad de repetirla. Respeta las restricciones específicas que indique el usuario para una tarea posterior. Agrupa el trabajo por tareas terminadas y verificadas. Deja fuera las ediciones intermedias.

## B. Sincronización

Antes de editar, comprueba `git status`, la rama activa, el remoto autorizado y el estado de `origin/main`. Conserva las modificaciones locales e integra los cambios remotos sin sobrescribir trabajo. Resuelve conflictos preservando los cambios correctos. Nunca uses `git reset --hard` ni `git push --force`.

## C. Protección de datos

Trabaja exclusivamente dentro de GeoParcelas Estudios. Nunca modifiques, copies ni publiques contenido de GeoParcelasBaralla, GeoParcelas Covas ni otros proyectos privados. Excluye credenciales, tokens, contraseñas, configuración privada, datos personales ajenos al proyecto autorizado, archivos temporales, copias de seguridad, cachés y geodatabases privadas ajenas al proyecto. El usuario autoriza la publicación de los datos científicos de GeoParcelas Estudios conforme a las atribuciones y condiciones aplicables.

## D. Funcionalidades

Conserva las seis cuadrículas y las 16 capas temáticas. Mantén el análisis forestal comparativo y el análisis integrado de incendios, SIGPAC, MFE, EFFIS, pendiente y orientación, medición, dibujo y edición, búsqueda, GPS, exportaciones, mapas IGN y PNOA, y la compatibilidad con escritorio y móvil. Mantén las herramientas existentes al implementar funciones nuevas.

## E. Rigor científico

No inventes resultados, unidades, clasificaciones, sistemas de coordenadas ni metadatos. Mantén visibles el datum EFFIS sin confirmar, la interpretación provisional de EPSG:4326, las limitaciones de procedencia y edición de MFE, las campañas SIGPAC pendientes y los códigos de pendiente y orientación sin equivalencia documentada. Modifica un archivo científico original únicamente con justificación técnica y auditoría reproducible.

## F. Documentación

Actualiza `README.md` en inglés y `README_ES.md` en español cuando corresponda. Mantén ambos coherentes y documenta nuevas funciones, metodologías, fuentes, limitaciones y resultados.

## G. Errores y bloqueos

Si falla una prueba, diagnostica e intenta corregirla. Deja fuera de publicación los cambios que rompan funciones existentes y explica lo pendiente. Si falla la autenticación, informa del paso necesario para recuperarla. Confirma la publicación únicamente tras verificar el push. Ante un riesgo concreto de seguridad, privacidad, derechos o pérdida irreversible, detén la acción afectada y solicita autorización.

## H. Informe final

Indica brevemente los cambios, las pruebas realizadas, los archivos publicados, el SHA del commit, el estado de GitHub y GitHub Pages, y los errores o limitaciones pendientes.

## I. Access y calicatas SODES

Estas reglas se aplican en todas las copias del proyecto. Mantén /Calicatas/ y los patrones *.accdb, *.mdb, *.laccdb y *.ldb excluidos. Lee Access solo en modo de lectura, sin ejecutar macros, formularios ni vínculos externos. Guarda auditorías, posiciones, adjuntos y exportaciones locales dentro de Calicatas. Nunca publiques bases Access, bloqueos, secretos, .env, copias, informes sensibles ni fichas sin revisar. Las autorizaciones generales de publicación científica no incluyen SODES. Para difundir datos se requiere aprobación expresa de registros y lista positiva de campos, y para imágenes o adjuntos también revisión de derechos y contenido. No modifiques las coordenadas originales.

Antes de cada commit y envío comprueba git check-ignore -v Calicatas/SODES_v1_Final.accdb, git ls-files Calicatas y git ls-files "*.accdb" "*.mdb" "*.laccdb" "*.ldb". Revisa historial, rutas y diff del índice. Usa rutas explícitas, nunca git add -f ni git add . Si hay archivos privados seguidos retíralos solo del índice conservando el original. Si hubo exposición detén la publicación relacionada y avisa. Gitignore no elimina el historial. No lo reescribas sin autorización.
