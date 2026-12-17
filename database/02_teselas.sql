-- Opcional. Ejecutar después de 01_tablas.sql si hay soporte ráster.
BEGIN;
CREATE EXTENSION IF NOT EXISTS postgis_raster;
CREATE TABLE IF NOT EXISTS public.raster_teselas (
    fuente text REFERENCES public.raster_catalogo(fuente),
    col_px integer CHECK (col_px>=0 AND col_px%256=0),
    fila_px integer CHECK (fila_px>=0 AND fila_px%256=0),
    rast raster NOT NULL,
    PRIMARY KEY (fuente,col_px,fila_px),
    CHECK (ST_SRID(rast)=25830 AND ST_NumBands(rast)=1
           AND ST_ScaleX(rast)=5 AND ST_ScaleY(rast)=-5
           AND ST_Width(rast) BETWEEN 1 AND 256 AND ST_Height(rast) BETWEEN 1 AND 256)
);
CREATE INDEX IF NOT EXISTS idx_teselas_geom ON public.raster_teselas USING gist (ST_ConvexHull(rast));
COMMIT;
