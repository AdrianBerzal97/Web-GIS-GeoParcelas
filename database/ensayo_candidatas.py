"""Ensayo de las fichas aprobadas con el servidor del visor y sin teselas externas."""
import json
import sys
import threading
from playwright.sync_api import sync_playwright
from candidatas_sodes import ROOT, OUT, SOURCE
from hashlib import sha256

sys.path.insert(0,str(ROOT))
from servidor_local import Visor, Servidor


class Quiet(Visor):
    def log_message(self,*args):
        pass


def run():
    manifest = (OUT/'huellas.json').read_bytes()
    if sha256(manifest).hexdigest() != '11d73290820686385f332a6d2f54de34db599eafd70af899ddb9889b6dc4cc7a':
        raise ValueError('Manifiesto no aprobado')
    hashes = {k[:-5]:v for k,v in json.loads(manifest).items()}
    public = ROOT/'datos/sodes/fichas'
    assert {p.name for p in public.iterdir()} == {k+'.json' for k in hashes}
    for code,digest in hashes.items():
        name = code+'.json'
        for folder in (public, OUT/'datos/sodes/fichas'):
            assert sha256((folder/name).read_bytes()).hexdigest()==digest
    with Servidor(('127.0.0.1',0),Quiet) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever,daemon=True).start()
        base = f'http://127.0.0.1:{server.server_port}/'
        browser = pw.chromium.launch(channel='chrome',headless='--visual' not in sys.argv)
        page = browser.new_page()
        errors = []
        page.on('pageerror',lambda e: errors.append(str(e)))
        page.set_default_timeout(8000)

        def route(r):
            url = r.request.url
            if url.startswith(base) or url in (
                'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',
                'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
                'https://cdnjs.cloudflare.com/ajax/libs/proj4js/2.15.0/proj4.min.js'):
                return r.continue_()
            return r.abort()

        page.route('**/*',route)
        page.goto(base,wait_until='domcontentloaded',timeout=45000)
        page.wait_for_selector('#tipoBusquedaGIS option[value=sodes]',state='attached')
        assert page.locator('.estado-capa-tematica').count()==17
        assert page.request.get(base+'Calicatas/revision_sodes/huellas.json').status==404
        assert page.request.get(base+'datos/sodes/fichas/'+next(iter(hashes))+'.json').status==200
        if '--visual' in sys.argv:
            page.pause()
            return
        resultados = []
        for width in [1300,390,320]:
            page.set_viewport_size(dict(width=width,height=840))
            scale = count = 0
            for code in hashes:
                f = json.loads((SOURCE/(code+'.json')).read_bytes())
                page.evaluate("""code=>{
                    document.querySelector('#tipoBusquedaGIS').value='sodes';
                    document.querySelector('#consultaGIS').value=code;
                    document.querySelector('#busquedaGIS').requestSubmit();
                }""",code)
                page.wait_for_selector('dialog.suelo-dialogo[open]')
                assert page.locator('#tituloSuelo').inner_text()==code+' · '+f['localidad']
                assert page.locator('.suelo-horizonte').count()==len(f['horizontes'])
                assert page.locator('dialog a[href*="creativecommons"]').count()==1
                warnings = {'HU018':'Discontinuidad de profundidades', 'HU110':'no coinciden',
                            'HU111':'no coinciden', 'SS010':'cationes en ppm'}
                if code in warnings:
                    assert warnings[code] in page.locator('dialog.suelo-dialogo').inner_text()
                scale += page.locator('.suelo-barra').count()
                count += len(f['horizontes'])
                page.locator('.suelo-rotulo').first.click()
                if width==1300:
                    page.locator('.suelo-horizonte > summary').last.click()
                    page.wait_for_selector('.suelo-rotulo:last-child[aria-pressed=true]')
                issues = page.evaluate("""f=>{
                    const q=s=>[...document.querySelectorAll(s)];
                    const bad=[];
                    const blocks=q('.suelo-horizonte');
                    blocks.forEach(b=>b.open=true);
                    const check=(parent,obj)=>{
                        for(const [k,v] of Object.entries(obj)){
                            const dt=[...parent.querySelectorAll('dt code')].find(n=>n.textContent==='('+k+')');
                            const dd=dt?.parentElement.nextElementSibling;
                            if(dd?.querySelector('span').textContent!==(v==null||!String(v).trim()?'Sin dato':String(v))) bad.push(k);
                        }
                    };
                    check(document.querySelector('dialog'),f.perfil);
                    blocks.forEach((b,i)=>check(b,f.horizontes[i]));
                    for(const n of q('dialog,.suelo-cuerpo,.suelo-lateral,.suelo-principal,.suelo-rotulo,.suelo-datos'))
                        if(n.clientWidth && n.scrollWidth>n.clientWidth+1)bad.push(n.className);
                    return bad;
                }""",f)
                assert not issues,(width,code,issues)
                page.locator('.suelo-rotulo').last.click()
                assert page.locator('.suelo-rotulo').last.get_attribute('aria-pressed')=='true'
                if code=='HU029':
                    page.locator('.suelo-rotulo').nth(1).click()
                    page.locator('dialog').screenshot(path=OUT/f'ejemplo-{width}.png')
                    page.locator('.suelo-marcado .suelo-paso').nth(1).click()
                    assert page.locator('.suelo-rotulo').last.get_attribute('aria-pressed')=='true'
                page.keyboard.press('Escape')
                page.wait_for_selector('dialog.suelo-dialogo',state='detached')
            assert count==165 and not errors,errors
            msg=f'{width} px · 50 fichas · {count} horizontes · {scale} proporcionales · {50-scale} secuenciales · 17 capas registradas · sin errores JS'
            resultados.append(msg)
            print(msg,flush=True)
        page.locator('.sodes-marca').first.dispatch_event('click')
        page.wait_for_selector('dialog.suelo-dialogo[open]')
        page.keyboard.press('Escape')
        page.wait_for_selector('dialog.suelo-dialogo',state='detached')
        page.route('**/datos/sodes/fichas/*.json',lambda r:r.fulfill(body='{}'))
        page.locator('.sodes-marca').first.dispatch_event('click')
        page.get_by_text('No se ha podido cargar la ficha revisada.').wait_for(state='attached')
        assert not page.locator('dialog.suelo-dialogo').count()
        assert not errors,errors
        (OUT/'pruebas.txt').write_text('\n'.join(resultados)+'\nApertura desde marcador correcta.',encoding='utf8')
        browser.close()
        server.shutdown()


if __name__=='__main__':
    run()
