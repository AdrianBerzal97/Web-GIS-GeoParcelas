"""Servidor local limitado a los recursos web permitidos explícitamente."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

RAIZ = Path(__file__).resolve().parent
# Solo entradas literales ya aprobadas para el visor. No recorrer directorios.
PUBLICOS = {
    linea[2:] for linea in (RAIZ / ".gitignore").read_text(encoding="utf-8").splitlines()
    if linea.startswith("!/") and "*" not in linea and (
        ("/" not in linea[2:] and linea.endswith((".js", ".css", ".html"))) or
        (linea.startswith(("!/datos/", "!/Exportacion_GeoParcelas/")) and
         linea.endswith((".geojson", ".json", ".png", ".bin", ".geojson.gz"))))
}


VEGETACION = "datos/vegetacion/especies_localidades.json"


class Servidor(ThreadingHTTPServer):
    request_queue_size = 64


class Visor(SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    def send_head(self):
        try:
            ruta = unquote(urlsplit(self.path).path, errors="strict")
            nombre = "index.html" if ruta == "/" else ruta[1:]
            archivo = RAIZ / nombre
            if nombre == VEGETACION and not archivo.exists():
                self.send_response(204)
                self.end_headers()
                return None
            if (not ruta.startswith("/") or (nombre not in PUBLICOS and nombre != VEGETACION) or
                    archivo.resolve(strict=True) != archivo or not archivo.is_file()):
                raise ValueError()
        except (ValueError, OSError):
            self.send_error(404)
            return None
        self.archivo = archivo
        return super().send_head()

    def translate_path(self, path):
        return str(self.archivo)

    def list_directory(self, path):
        self.send_error(404)
        return None


if __name__ == "__main__":
    import argparse
    import webbrowser
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sodes-local", action="store_true", help="Abrir el selector privado en el navegador")
    args = parser.parse_args()
    with Servidor(("127.0.0.1", 8010), Visor) as servidor:
        if args.sodes_local:
            url = "http://127.0.0.1:8010/#sodes-local"
            print(url)
            webbrowser.open(url)
        servidor.serve_forever()
