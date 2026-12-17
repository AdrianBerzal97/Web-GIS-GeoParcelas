"""Ensayos sintéticos sin Access, PostgreSQL ni acceso a red."""
from pathlib import Path
import unittest

from sodes import SISTEMA, coordenadas, sentencias, preparar


class Pruebas(unittest.TestCase):
    def setUp(self):
        self.p = {"X_UTM_ETRS": 500000, "Y_UTM_ETRS": 4500000}
        self.fila = ["Ejemplo", "XX000", 40.6508565, -3, 500000, 4500000, SISTEMA]

    def test_signo(self):
        self.fila[3] = 3
        self.assertGreater(coordenadas(self.fila, self.p, 2)["error_m"], 100000)

    def test_ejes(self):
        self.fila[4:6] = self.fila[4:6][::-1]
        with self.assertRaises(ValueError):
            coordenadas(self.fila, self.p, 2)

    def test_datum(self):
        self.fila[6] = "desconocido"
        with self.assertRaises(ValueError):
            coordenadas(self.fila, self.p, 2)

    def test_conflicto(self):
        with self.assertRaises(ValueError):
            list(preparar({}, {"errores": ["duplicado"]}))

    def test_posicion(self):
        p = coordenadas(self.fila, self.p, 2)
        self.assertLess(p["error_m"], .02)
        self.assertEqual(p["diferencia_access_m"], 0)
        self.assertFalse(p["fuera_huso"])

    def test_sintaxis(self):
        try:
            from pglast import parse_sql
        except ImportError:
            self.skipTest("Instala pglast para comprobar las sentencias")
        parse_sql(Path(__file__).with_name("sodes.sql").read_text(encoding="utf8"))
        for sql in sentencias("perfiles", ["codigo", "geom", "atributos"]):
            parse_sql(sql.replace("%s", "$1"))


if __name__ == "__main__":
    unittest.main()
