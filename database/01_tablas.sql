-- Ejecutar en Geoparcelas_Estudios con PostGIS activo.
BEGIN;
CREATE TABLE IF NOT EXISTS public.sigpac (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    provincia integer NOT NULL, municipio integer NOT NULL,
    agregado integer NOT NULL, zona integer NOT NULL,
    poligono integer NOT NULL, parcela integer NOT NULL, recinto integer NOT NULL,
    uso_sigpac text, superficie_origen numeric, campo_superficie text NOT NULL,
    referencia text, id_origen bigint, feature_id bigint NOT NULL,
    fuente text NOT NULL, atributos jsonb NOT NULL CHECK (jsonb_typeof(atributos)='object'),
    geom geometry(MultiPolygon,4326) NOT NULL CHECK (NOT ST_IsEmpty(geom) AND ST_IsValid(geom)),
    geom_original geometry(MultiPolygon,4326), incidencia text,
    CHECK ((geom_original IS NULL) = (incidencia IS NULL)),
    UNIQUE (provincia, municipio, agregado, zona, poligono, parcela, recinto)
);
CREATE INDEX IF NOT EXISTS idx_sigpac_geom ON public.sigpac USING gist (geom);

CREATE TABLE IF NOT EXISTS public.incendios_effis (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_effis text NOT NULL UNIQUE, nombre text NOT NULL,
    municipio text, provincia text, fecha timestamp, fecha_fin timestamp,
    superficie_ha numeric, feature_id bigint NOT NULL,
    fuente text NOT NULL, estado_crs text NOT NULL,
    atributos jsonb NOT NULL CHECK (jsonb_typeof(atributos)='object'),
    geom geometry(MultiPolygon,4326) NOT NULL CHECK (NOT ST_IsEmpty(geom) AND ST_IsValid(geom))
);
CREATE INDEX IF NOT EXISTS idx_effis_geom ON public.incendios_effis USING gist (geom);

CREATE TABLE IF NOT EXISTS public.raster_catalogo (
    fuente text PRIMARY KEY, sha256 text NOT NULL CHECK (sha256 ~ '^[0-9a-f]{64}$'),
    zona text NOT NULL, variable text NOT NULL, srid integer NOT NULL CHECK (srid=25830),
    ancho integer NOT NULL CHECK (ancho>0), alto integer NOT NULL CHECK (alto>0),
    bandas integer NOT NULL CHECK (bandas=1), tipo text NOT NULL, nodata double precision NOT NULL,
    transformacion double precision[] NOT NULL CHECK (cardinality(transformacion)=6),
    geom geometry(Polygon,25830) NOT NULL CHECK (NOT ST_IsEmpty(geom) AND ST_IsValid(geom)),
    UNIQUE(zona,variable)
);
CREATE INDEX IF NOT EXISTS idx_catalogo_geom ON public.raster_catalogo USING gist (geom);
COMMIT;
