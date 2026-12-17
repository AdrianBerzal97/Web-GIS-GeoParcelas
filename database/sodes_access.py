"""DAO local en modo de lectura. Sin macros, consultas guardadas ni tablas vinculadas."""
from hashlib import file_digest
import json
import os
from pathlib import Path
import subprocess

LOCAL = Path(__file__).resolve().parents[1] / "Calicatas"
ACCESS = LOCAL / "SODES_v1_Final.accdb"
EXCEL = LOCAL / "coordenadas_puntos_mapa.xlsx"


def huella(path):
    with path.open("rb") as f:
        return file_digest(f, "sha256").hexdigest()


DAO = r"""
$ErrorActionPreference="Stop"
$ProgressPreference="SilentlyContinue"
[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false)
$engine=New-Object -ComObject DAO.DBEngine.120
$db=$engine.OpenDatabase((Resolve-Path "SODES_v1_Final.accdb").Path,$false,$true)
try {
    if ($db.Updatable) {throw "Modo no permitido"}
    $tablas=@{}
    foreach ($t in $db.TableDefs) {
        if ($t.Name -like "MSys*" -or $t.Name -like "~*") {continue}
        if ($t.Connect -or $t.SourceTableName) {throw "Tabla vinculada"}
        $campos=@(foreach ($f in $t.Fields) {
            if ($f.Type -notin 7,10,12) {throw "Tipo no auditado"}
            @{nombre=$f.Name;tipo=$f.Type;tamano=$f.Size;requerido=$f.Required}
        })
        $indices=@(foreach ($i in $t.Indexes) {
            @{nombre=$i.Name;primaria=$i.Primary;unico=$i.Unique;campos=@($i.Fields|ForEach-Object {$_.Name})}
        })
        $r=$db.OpenRecordset($t.Name,4)
        try {
            $filas=[Collections.ArrayList]::new()
            while (!$r.EOF) {
                $a=$r.GetRows(500)
                if (!$a.GetLength(1)) {throw "Lectura incompleta"}
                for ($j=0;$j -lt $a.GetLength(1);$j++) {
                    $fila=[object[]]::new($campos.Count)
                    for ($k=0;$k -lt $campos.Count;$k++) {
                        if ($a[$k,$j] -isnot [DBNull]) {$fila[$k]=$a[$k,$j]}
                    }
                    [void]$filas.Add($fila)
                }
            }
            $tablas[$t.Name]=@{campos=$campos;indices=$indices;filas=$filas}
        } finally {$r.Close()}
    }
    $relaciones=@(foreach ($rel in $db.Relations) {
        foreach ($f in $rel.Fields) {
            @{nombre=$rel.Name;padre=$rel.Table;hija=$rel.ForeignTable;clave=$f.Name;
              campo=$f.ForeignName;atributos=$rel.Attributes}
        }
    })
    $objetos=@{}
    foreach ($nombre in "Forms","Reports") {
        $objetos[$nombre]=@($db.Containers.Item($nombre).Documents|ForEach-Object {$_.Name})
    }
    $salida=@{tablas=$tablas;relaciones=$relaciones;objetos=$objetos}
    [Console]::WriteLine((ConvertTo-Json -InputObject $salida -Depth 10 -Compress))
} finally {$db.Close()}
"""


def leer(bits="32"):
    carpeta = "SysWOW64" if bits == "32" else "System32"
    exe = Path(os.environ["SystemRoot"]) / carpeta / "WindowsPowerShell/v1.0/powershell.exe"
    antes = huella(ACCESS)
    try:
        proc = subprocess.run([exe, "-NoProfile", "-NonInteractive", "-Command", DAO],
                              cwd=LOCAL, capture_output=True, timeout=180)
        if proc.returncode:
            raise RuntimeError("DAO no pudo leer SODES. Comprueba ACE, arquitectura y bloqueo del archivo.")
        datos = json.loads(proc.stdout.decode("utf-8-sig"))
    finally:
        if huella(ACCESS) != antes:
            raise RuntimeError("Cambió la base de origen durante la auditoría")
    datos["sha256_access"] = antes
    for tabla in datos["tablas"].values():
        campos = [c["nombre"] for c in tabla["campos"]]
        tabla["filas"] = [dict(zip(campos, fila, strict=True)) for fila in tabla["filas"]]
    return datos
