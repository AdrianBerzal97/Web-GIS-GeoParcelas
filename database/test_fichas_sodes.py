"""Ensayos sin abrir Access ni conectar con PostgreSQL."""
import unittest
from unittest.mock import patch, MagicMock

import fichas_sodes as fs
from revision_sodes import intervalos, ausente


def ejemplo():
    filas = []
    horizontes = []
    for i,(codigo,(localidad,(lon,lat))) in enumerate(fs.puntos().items()):
        cantidad = 4 if i < 15 else 3
        filas.append((codigo,localidad,lon,lat,{"PROF_CODE":codigo,"NB_OF_HORIZON":cantidad},
                      {"PROF_CODE":codigo},{"PROF_CODE":codigo,"REF_CODE":"demo"},"demo","a","b"))
        for j in reversed(range(cantidad)):
            hor = f"{codigo}-{j}"
            horizontes.append((codigo,hor,dict(HOR_CODE=hor,PROF_CODE=codigo,HOR_ORDER_NB=str(j+1),
                HOR_NAME="Ejemplo",M_DEPTH_UPP=j*10,M_THICKNESS=None if i == 0 else 10,A_PH=None,A_EC=0)))
    meta = {"relaciones":[dict(padre="REFERENCE SOURCE",hija=fs.R,campo="REF_CODE",clave="REF_CODE")],
            "tablas":{t:{"campos":[{"nombre":k,"tipo_dao":"Text"} for k in obj]} for t,obj in
                      [(fs.P,filas[0][4]),(fs.H,horizontes[0][2]),(fs.A,filas[0][5]),(fs.R,filas[0][6])]}}
    respuestas = iter([None,("on",),filas,(meta,),horizontes,[("REFERENCE SOURCE","demo",{"REF_CODE":"demo"})]])
    statements = []

    def consulta(sql,*args):
        statements.append(sql.strip())
        cursor = MagicMock()
        resultado = next(respuestas)
        cursor.fetchone.return_value = cursor.fetchall.return_value = resultado
        cursor.__iter__.return_value = resultado or []
        return cursor

    with patch("psycopg.connect") as conectar, patch.object(fs,"solicitar",return_value=object()):
        conectar.return_value.__enter__.return_value.execute.side_effect = consulta
        datos = fs.obtener(False)
    return datos, statements


class PruebasFichas(unittest.TestCase):
    def test_solo_lectura(self):
        (datos,meta),sql = ejemplo()
        fs.verificar(datos,meta)
        self.assertIn("READ ONLY",sql[0])
        self.assertTrue(all(s.startswith(("SHOW","SELECT")) for s in sql[1:]))
        self.assertEqual(len(datos),50)
        self.assertEqual(sum(len(d["horizontes"]) for d in datos.values()),165)
        self.assertTrue(all(f["horizontes"][0]["HOR_ORDER_NB"]=="1" for f in datos.values()))

    def test_claves(self):
        (datos,meta),_ = ejemplo()
        next(iter(datos.values()))["horizontes"][0]["PROF_CODE"]="xx"
        with self.assertRaises(ValueError):
            fs.verificar(datos,meta)

    def test_ausencias(self):
        self.assertTrue(ausente(None))
        self.assertTrue(ausente(" "))
        self.assertFalse(ausente(0))

    def test_intervalos(self):
        hs = [dict(M_DEPTH_UPP=0,M_THICKNESS=3),dict(M_DEPTH_UPP=3,M_THICKNESS=4)]
        self.assertEqual(intervalos(hs),[(0,3),(3,7)])
        for espesor in [None,0,-1,2,4,"3"]:
            hs[0]["M_THICKNESS"]=espesor
            self.assertIsNone(intervalos(hs))


if __name__ == "__main__":
    unittest.main()
