"""Comprobaciones del inventario público sin depender del documento privado."""
import json
import unittest
from pathlib import Path

DATOS = Path(__file__).resolve().parents[1] / 'datos'
FILAS = json.loads((DATOS / 'vegetacion/especies_localidades.json').read_bytes())['registros']
PUNTOS = json.loads((DATOS / 'sodes/perfiles.geojson').read_bytes())['features']


class Vegetacion(unittest.TestCase):
    def test_alcance(self):
        localidades = {p['properties']['codigo']: p['properties']['localidad'] for p in PUNTOS}
        self.assertEqual(len(localidades), 50)
        self.assertEqual(len(FILAS), 31)
        self.assertEqual(len({r['id'] for r in FILAS}), 31)
        self.assertEqual(len({r['localidad'] for r in FILAS}), 30)
        torla = {'HU108', 'HU109', 'HU110', 'HU111', 'HU117'}
        self.assertCountEqual([c for r in FILAS for c in r['codigos']], set(localidades) - torla)
        self.assertCountEqual([r['grupo'] for r in FILAS if r['localidad'] == 'Torla'],
                              ['puntos alpinos', 'prados montanos'])
        for r in FILAS:
            grupo = r['localidad'] == 'Torla'
            self.assertEqual(r['precision'], 'grupo' if grupo else 'localidad')
            self.assertEqual(bool(r['codigos']), not grupo)
            self.assertCountEqual(r['contextoLocalidad'], torla if grupo else [])
            for c in r['codigos'] + r['contextoLocalidad']:
                self.assertEqual(localidades[c], r['localidad'].replace('Linás', 'Linas'))
            for k in ('G1', 'G2', 'L1', 'L2'):
                self.assertTrue(r[k].strip())

    def test_destacadas(self):
        por_codigo = {c: r for r in FILAS for c in r['codigos']}
        self.assertIs(por_codigo['NA017'], por_codigo['NA019'])
        for codigo, nombres in {
            'HU009': ['Bromopsis erecta', 'Festuca rubra', 'Lotus corniculatus', 'Trifolium repens'],
            'HU029': ['Bromopsis erecta', 'Brachypodium rupestre', 'Lotus corniculatus', 'Trifolium montanum'],
            'NA017': ['Festuca rubra', 'Bromopsis erecta', 'Lotus corniculatus', 'Trifolium montanum'],
            'NA043': ['Brachypodium retusum', 'Lygeum spartum', 'Medicago spp.', 'Ononis spp.'],
        }.items():
            r = por_codigo[codigo]
            self.assertEqual([r['nombresCompletos'].get(k, r[k]) for k in ('G1','G2','L1','L2')], nombres)
