# Opcional. Ejecutar en la terminal actual para localizar las herramientas de PostGIS.
# Si la instalación está en otra carpeta, usar --raster2pgsql con la ruta correspondiente.
$binPostgis = Join-Path $env:ProgramFiles 'PostgreSQL\18\bin'
if (Test-Path -LiteralPath (Join-Path $binPostgis 'raster2pgsql.exe')) {
    $env:Path = "$binPostgis;$env:Path"
}
