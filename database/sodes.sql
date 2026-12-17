-- Instalación local manual en una base con PostGIS. No modifica public.
BEGIN;
CREATE SCHEMA IF NOT EXISTS sodes;
REVOKE ALL ON SCHEMA sodes FROM PUBLIC;
CREATE TABLE IF NOT EXISTS sodes.fuentes (
    access_sha256 text NOT NULL, excel_sha256 text NOT NULL,
    metadatos jsonb NOT NULL, transformacion jsonb NOT NULL,
    PRIMARY KEY (access_sha256,excel_sha256)
);
CREATE TABLE IF NOT EXISTS sodes.catalogos (
    tabla text NOT NULL, codigo text NOT NULL, atributos jsonb NOT NULL,
    PRIMARY KEY (tabla,codigo)
);
CREATE TABLE IF NOT EXISTS sodes.perfiles (
    codigo text PRIMARY KEY, localidad text NOT NULL,
    latitud double precision NOT NULL CHECK (latitud BETWEEN -90 AND 90),
    longitud double precision NOT NULL CHECK (longitud BETWEEN -180 AND 180),
    x_utm double precision NOT NULL, y_utm double precision NOT NULL,
    sistema text NOT NULL, error_m double precision NOT NULL CHECK (error_m BETWEEN 0 AND 0.02),
    diferencia_access_m double precision NOT NULL CHECK (diferencia_access_m BETWEEN 0 AND 0.01),
    fuera_huso boolean NOT NULL, fila_excel integer NOT NULL,
    atributos jsonb NOT NULL CHECK ((atributos->>'PROF_CODE') IS NOT DISTINCT FROM codigo),
    access_sha256 text NOT NULL, excel_sha256 text NOT NULL,
    FOREIGN KEY (access_sha256,excel_sha256) REFERENCES sodes.fuentes,
    geom geometry(Point,4326) NOT NULL CHECK (ST_IsValid(geom) AND NOT ST_IsEmpty(geom))
);
CREATE INDEX IF NOT EXISTS perfiles_gist ON sodes.perfiles USING gist(geom);
CREATE TABLE IF NOT EXISTS sodes.horizontes (
    hor_codigo text PRIMARY KEY, codigo text NOT NULL REFERENCES sodes.perfiles,
    atributos jsonb NOT NULL,
    CHECK ((atributos->>'HOR_CODE') IS NOT DISTINCT FROM hor_codigo
       AND (atributos->>'PROF_CODE') IS NOT DISTINCT FROM codigo)
);
CREATE INDEX IF NOT EXISTS horizontes_perfil ON sodes.horizontes(codigo);
CREATE TABLE IF NOT EXISTS sodes.armonizacion (
    codigo text PRIMARY KEY REFERENCES sodes.perfiles,
    atributos jsonb NOT NULL CHECK ((atributos->>'PROF_CODE') IS NOT DISTINCT FROM codigo)
);
CREATE TABLE IF NOT EXISTS sodes.referencias (
    codigo text PRIMARY KEY REFERENCES sodes.perfiles,
    ref_codigo text NOT NULL, tabla text NOT NULL DEFAULT 'REFERENCE SOURCE' CHECK (tabla='REFERENCE SOURCE'),
    atributos jsonb NOT NULL CHECK ((atributos->>'PROF_CODE') IS NOT DISTINCT FROM codigo),
    FOREIGN KEY (tabla,ref_codigo) REFERENCES sodes.catalogos
);
COMMIT;
