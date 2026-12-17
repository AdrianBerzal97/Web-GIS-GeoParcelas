-- Solo tras 02_teselas.sql. Los bordes tienen dimensiones parciales.
SELECT c.fuente, count(t.rast) AS teselas,
       ((c.ancho+255)/256)*((c.alto+255)/256) AS previstas,
       bool_and(ST_SRID(t.rast)=c.srid AND ST_NumBands(t.rast)=c.bandas
            AND ST_BandNoDataValue(t.rast,1)=c.nodata
            AND ST_BandPixelType(t.rast,1)=CASE WHEN c.tipo='uint8' THEN '8BUI' ELSE '32BF' END
            AND ST_UpperLeftX(t.rast)=c.transformacion[1]+5*t.col_px
            AND ST_UpperLeftY(t.rast)=c.transformacion[4]-5*t.fila_px
            AND ST_Width(t.rast)=least(256,c.ancho-t.col_px)
            AND ST_Height(t.rast)=least(256,c.alto-t.fila_px)
            AND ST_SkewX(t.rast)=0 AND ST_SkewY(t.rast)=0) AS coherentes
FROM public.raster_catalogo c LEFT JOIN public.raster_teselas t USING(fuente)
GROUP BY c.fuente ORDER BY c.fuente;
