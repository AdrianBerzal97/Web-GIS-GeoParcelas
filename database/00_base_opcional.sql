-- Solo en una base nueva. Las dos tablas existentes no se reemplazan.
BEGIN;
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE TABLE IF NOT EXISTS public.zonas_estudio (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nombre text NOT NULL, proyecto text NOT NULL,
    geom geometry(MultiPolygon,4326) NOT NULL CHECK (ST_IsValid(geom) AND NOT ST_IsEmpty(geom)),
    UNIQUE(nombre, proyecto)
);
CREATE INDEX IF NOT EXISTS idx_zonas_geom ON public.zonas_estudio USING gist(geom);
CREATE TABLE IF NOT EXISTS public.mfe (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    zona varchar(100) NOT NULL, uso_forestal varchar(100), especie varchar(150),
    fccarb double precision, atributos jsonb, geom geometry(MultiPolygon,4326)
);
CREATE INDEX IF NOT EXISTS idx_mfe_geom ON public.mfe USING gist(geom);
COMMIT;
