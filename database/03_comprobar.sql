-- Ejecutar las consultas individualmente en pgAdmin.
SELECT *, filas = previsto AS coincide FROM (
    SELECT 'zonas' AS conjunto, count(*) AS filas, 6 AS previsto FROM public.zonas_estudio
    UNION ALL SELECT 'mfe', count(*), 807 FROM public.mfe
    UNION ALL SELECT 'sigpac', count(*), 12944 FROM public.sigpac
    UNION ALL SELECT 'effis', count(*), 3 FROM public.incendios_effis
    UNION ALL SELECT 'terreno', count(*), 6 FROM public.raster_catalogo
        WHERE variable IN ('pendiente','orientacion')
) c;

WITH capas AS (
    SELECT 'zonas' AS capa, geom, 4326 AS esperado FROM public.zonas_estudio
    UNION ALL SELECT 'mfe', geom, 4326 FROM public.mfe
    UNION ALL SELECT 'sigpac', geom, 4326 FROM public.sigpac
    UNION ALL SELECT 'effis', geom, 4326 FROM public.incendios_effis
    UNION ALL SELECT 'huellas', geom, 25830 FROM public.raster_catalogo
)
SELECT capa, ST_SRID(geom) AS srid, GeometryType(geom) AS tipo, count(*) AS filas,
       count(*) FILTER (WHERE geom IS NULL OR ST_IsEmpty(geom) OR NOT ST_IsValid(geom)
                          OR ST_SRID(geom) <> esperado) AS problemas
FROM capas GROUP BY 1,2,3 ORDER BY 1;

SELECT 'zonas' AS capa, count(*)-count(DISTINCT (proyecto,nombre)) AS duplicados FROM public.zonas_estudio
UNION ALL SELECT 'mfe', count(*)-count(DISTINCT (zona,coalesce(atributos->>'Poligon',atributos->>'poligon'))) FROM public.mfe
UNION ALL SELECT 'sigpac', count(*)-count(DISTINCT (provincia,municipio,agregado,zona,poligono,parcela,recinto)) FROM public.sigpac
UNION ALL SELECT 'effis', count(*)-count(DISTINCT id_effis) FROM public.incendios_effis
UNION ALL SELECT 'raster', count(*)-count(DISTINCT (zona,variable)) FROM public.raster_catalogo;

SELECT provincia, fuente, count(*) AS recintos, campo_superficie,
       count(geom_original) AS originales_con_incidencia
FROM public.sigpac GROUP BY 1,2,4 ORDER BY 1;

SELECT id_origen, incidencia, ST_IsValidReason(geom_original) AS motivo,
       ST_IsValid(geom) AS analisis_valido FROM public.sigpac WHERE incidencia IS NOT NULL;

SELECT id_effis,nombre,municipio,provincia,fecha,superficie_ha,estado_crs,fuente
FROM public.incendios_effis ORDER BY id_effis;

-- Intersecciones espaciales, incluidos contactos de borde. EFFIS provisional.
SELECT z.nombre,
       (SELECT count(*) FROM public.mfe m WHERE m.zona=z.nombre) AS mfe_por_nombre,
       (SELECT count(*) FROM public.sigpac s WHERE ST_Intersects(s.geom,z.geom)) AS recintos,
       (SELECT count(*) FROM public.incendios_effis e WHERE ST_Intersects(e.geom,z.geom)) AS incendios,
       (SELECT count(*) FROM public.raster_catalogo r WHERE r.zona=z.nombre) AS raster
FROM public.zonas_estudio z ORDER BY z.nombre;

SELECT zona, variable, fuente, sha256, srid, ancho, alto, bandas, tipo, nodata, transformacion
FROM public.raster_catalogo ORDER BY zona, variable;

SELECT name, default_version, installed_version FROM pg_available_extensions
WHERE name IN ('postgis','postgis_raster');
