"""Pruebas sin servidor. pglast es opcional, solo para analizar la sintaxis."""
import gzip
from hashlib import sha256
import json
import unittest
from unittest.mock import Mock
from pathlib import Path

from fuentes import ROOT, catalogo, vector
from importar_estudios import consultas, procesar


class Pruebas(unittest.TestCase):
    def test_derivados(self):
        base = ROOT / "datos/analisis-incendios"
        resumen = json.loads((base / "resumen.json").read_bytes())
        for zona in resumen["zonas"]:
            for tipo, ficha in zona["mapas"].items():
                datos = (base / ficha["archivo"]).read_bytes()
                self.assertEqual(sha256(datos).hexdigest(), ficha["sha256"])
                esperado = 1 if tipo == "perimetro" else zona[tipo]["positivos"]
                self.assertEqual(len(json.loads(gzip.decompress(datos))["features"]), esperado)

    def test_discrepancia(self):
        db = Mock()
        db.execute.return_value.fetchone.return_value = (0,)
        with self.assertRaisesRegex(ValueError, "discrepancia"):
            procesar(db, False, "incendios_effis", vector("effis"))
        db.execute.assert_called_once()
        self.assertNotIn("INSERT", db.execute.call_args.args[0])

    def test_sql(self):
        try:
            from pglast import parse_sql
        except ImportError:
            self.skipTest("Instalar pglast para validar sintaxis PostgreSQL")
        for path in Path(__file__).parent.glob("*.sql"):
            parse_sql(path.read_text(encoding="utf8"))
        for tabla, campos in [
            ("sigpac", [*next(vector("sigpac"))[0], "atributos", "superficie_origen"]),
            ("incendios_effis", [*next(vector("effis"))[0], "atributos"]),
            ("raster_catalogo", list(next(catalogo()))),
            ("raster_teselas", ["fuente", "col_px", "fila_px", "rast"]),
        ]:
            for sql in consultas(tabla, campos):
                parse_sql(sql.replace("%s", "$1"))


if __name__ == "__main__":
    unittest.main()
