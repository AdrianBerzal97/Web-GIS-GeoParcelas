-- Una fila por clave esperada. Cada cantidad debe ser 1 y el total 6.
WITH esperadas(proyecto, nombre) AS (
    VALUES ('SIMPAST','Tielmes'), ('SIMPAST','Colmenar Viejo'), ('SIMPAST','Piñuecar'),
           ('Incendios','Cipérez (Salamanca)'), ('Incendios','Urraca-Miguel (Ávila)'),
           ('Incendios','Jarilla (Cáceres)')
)
SELECT e.proyecto, e.nombre, count(z.nombre) AS cantidad,
       sum(count(z.nombre)) OVER () AS total,
       bool_and(ST_SRID(z.geom) = 4326 AND ST_IsValid(z.geom)
                AND NOT ST_IsEmpty(z.geom) AND GeometryType(z.geom) = 'MULTIPOLYGON'
                AND z.geom IS NOT NULL) AS correcta
FROM esperadas e LEFT JOIN public.zonas_estudio z USING (proyecto, nombre)
GROUP BY e.proyecto, e.nombre ORDER BY 1, 2;

-- De metros cuadrados a hectáreas. Redondear solo al presentar.
SELECT proyecto, nombre, ST_SRID(geom) AS srid, ST_IsValidReason(geom) AS diagnostico,
       CASE WHEN ST_SRID(geom) = 4326 AND ST_IsValid(geom) AND NOT ST_IsEmpty(geom)
            THEN round((ST_Area(ST_Transform(geom, 25830)) / 10000.0)::numeric, 4)
       END AS hectareas
FROM public.zonas_estudio
WHERE (proyecto = 'SIMPAST' AND nombre IN ('Tielmes','Colmenar Viejo','Piñuecar'))
   OR (proyecto = 'Incendios' AND nombre IN
       ('Cipérez (Salamanca)','Urraca-Miguel (Ávila)','Jarilla (Cáceres)'))
ORDER BY proyecto, nombre;
