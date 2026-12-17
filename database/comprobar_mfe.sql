-- Resumen de la tabla. Otras filas pueden aumentar los conteos.
WITH origen(provincia, codigo, esperado) AS (
    VALUES ('Madrid', '28', 511), ('Salamanca', '37', 90),
           ('Ávila', '5', 61), ('Cáceres', '10', 145)
)
SELECT provincia, esperado, count(m.id) AS filas,
       count(m.id) = esperado AS coincide,
       sum(count(m.id)) OVER () AS total
FROM origen o LEFT JOIN public.mfe m
  ON coalesce(atributos->>'PRO_F', atributos->>'cd_pro_ine') = o.codigo
GROUP BY provincia, esperado ORDER BY provincia;

SELECT zona, ST_SRID(geom) AS srid, GeometryType(geom) AS tipo,
       count(*) AS filas,
       count(*) FILTER (WHERE geom IS NULL OR ST_IsEmpty(geom)
                        OR NOT ST_IsValid(geom) OR ST_SRID(geom) <> 4326
                        OR GeometryType(geom) <> 'MULTIPOLYGON') AS problemas
FROM public.mfe GROUP BY 1, 2, 3 ORDER BY 1;

SELECT zona, uso_forestal, especie, count(*) AS fragmentos,
       min(fccarb) AS fccarb_min, max(fccarb) AS fccarb_max
FROM public.mfe GROUP BY 1, 2, 3 ORDER BY 1, 2, 3;

-- Suma de superficies de fragmentos, sin disolver solapes.
SELECT zona, count(*) AS fragmentos,
       round((sum(ST_Area(ST_Transform(geom, 25830))) / 10000)::numeric, 4) AS ha
FROM public.mfe GROUP BY zona ORDER BY zona;
