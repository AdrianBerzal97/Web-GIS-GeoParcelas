"""Ensayos sin servidor PostgreSQL."""
import json
import unittest
from unittest.mock import patch
from exportar_sodes import DESTINO, construir, validar, exportar


class Publicacion(unittest.TestCase):
    def setUp(self):
        self.datos = json.loads(DESTINO.read_bytes())
        self.filas = [(f["properties"]["codigo"], f["properties"]["localidad"],
                       *f["geometry"]["coordinates"], True) for f in self.datos["features"]]

    def test_reproducible(self):
        self.assertEqual(validar(construir(reversed(self.filas))), validar(self.datos))

    def test_consulta_lectura(self):
        with patch("psycopg.connect") as conectar, patch("exportar_sodes.getpass", return_value=object()), \
                patch("exportar_sodes.escribir") as escribir:
            db = conectar.return_value.__enter__.return_value
            db.execute.return_value.fetchall.return_value = self.filas
            exportar()
            self.assertIn("READ ONLY", db.execute.call_args_list[0].args[0])
            self.assertNotIn("atributos", db.execute.call_args.args[0])
            escribir.assert_called_once_with(self.datos)

    def test_campos_no_autorizados(self):
        f = self.datos["features"][0]
        for objeto in [self.datos, f, f["properties"], f["geometry"]]:
            objeto["extra"] = None
            with self.assertRaises(ValueError):
                validar(self.datos)
            del objeto["extra"]

    def test_discrepancias(self):
        codigo, localidad, lon, lat, _ = self.filas[0]
        for fila in [(codigo, localidad, lat, lon, True), (codigo, localidad, lon, lat, False),
                     (codigo, localidad, lon + .00001, lat, True), self.filas[1]]:
            with self.assertRaises(ValueError):
                validar(construir([fila] + self.filas[1:]))
        with self.assertRaises(ValueError):
            validar(construir(self.filas[:-1]))


if __name__ == "__main__":
    unittest.main()
