"""Service worker: cache do app, cache de outros apps preservado, offline, dados mantidos (casos 7 e 8 da secao 6).
Perfil e aba limpos (runner sobe um Chrome novo por arquivo); espera por ESTADO (SW activated), nao por tempo."""
import asyncio, re, sys
import lib as E
from lib import T, BASE

ESPERA_SW = "(async()=>{const r=await navigator.serviceWorker.getRegistration();return r&&r.active&&r.active.state==='activated'&&!r.installing&&!r.waiting})()"

async def sw_pronto(p, timeout=20):
    assert await E.ate(p, ESPERA_SW, timeout), 'SW nao chegou a activated'

async def main():
    sw_src = (E.APP / 'sw.js').read_text()
    versao = re.search(r"VERSION\s*=\s*(?:PREFIXO\s*\+\s*)?'([^']+)'", sw_src).group(1)
    atual = versao if versao.startswith('zion-agenda-') else 'zion-agenda-' + versao
    shell = re.findall(r"'(\./[^']*)'", sw_src.split('SHELL')[1].split(']')[0])
    p = await E.conectar(E.abrir_aba('about:blank'), 390, 844)
    await p.cmd('Page.addScriptToEvaluateOnNewDocument', source="window.__confirms=[];window.confirm=m=>{__confirms.push(m);return true}")
    await p.cmd('Page.navigate', url=BASE)
    await p.esperar("typeof db!=='undefined' && document.querySelector('#view').innerHTML.length>10")
    await sw_pronto(p)
    ks = await p.js("caches.keys()")
    T('Z14a', f'SW instala o cache {atual} (perfil e aba limpos)', atual in ks, ks)
    urls = await p.js(f"(async()=>(await (await caches.open({atual!r})).keys()).map(r=>new URL(r.url).pathname))()")
    esperado = {('/' + s[2:]) if s != './' else '/' for s in shell}
    T('Z14f', 'cache do shell contem todos os arquivos listados no SW', esperado <= set(urls), (sorted(esperado - set(urls)), urls))
    # cache de OUTRO app (mesma origem no GitHub Pages) + cache antigo do proprio ZION
    await p.js("(async()=>{await caches.open('studio-agenda-completo-v1.6.2');await caches.open('zion-agenda-v0.1.3');await caches.open('outro-app-v1');const r=await navigator.serviceWorker.getRegistration();await r.unregister()})()")
    await p.cmd('Page.reload')
    await p.esperar("typeof db!=='undefined'")
    await sw_pronto(p)
    # a ativacao limpa os antigos de forma assincrona: espera pelo estado (cache antigo some) em vez de dormir
    for _ in range(40):
        if 'zion-agenda-v0.1.3' not in await p.js("caches.keys()"): break
        await asyncio.sleep(0.25)
    ks = await p.js("caches.keys()")
    T('Z14b', 'ativar o SW do ZION nao apaga cache de outro app da mesma origem', 'studio-agenda-completo-v1.6.2' in ks and 'outro-app-v1' in ks, ks)
    T('Z14c', 'ativar o SW remove o cache antigo do proprio ZION', 'zion-agenda-v0.1.3' not in ks and atual in ks, ks)
    # offline
    await p.cmd('Network.enable'); await p.cmd('Network.emulateNetworkConditions', offline=True, latency=0, downloadThroughput=-1, uploadThroughput=-1)
    await p.cmd('Page.reload')
    await p.esperar("typeof db!=='undefined' && document.querySelector('#view').innerHTML.length>50")
    off = await p.js("({len:document.querySelector('#view').innerHTML.length, font:document.fonts.check('16px \"Nunito Sans\"')})")
    T('Z14d', 'abre offline (sem rede) a partir do cache', off['len'] > 50, off)
    await p.cmd('Network.emulateNetworkConditions', offline=False, latency=0, downloadThroughput=-1, uploadThroughput=-1)
    # dados sobrevivem a reinstalacao do SW
    await p.js("localStorage.setItem('zion-agenda.v1', JSON.stringify(Object.assign(emptyDb(),{clientes:[{id:'k1',nome:'Guardada',tel:'(11) 90000-0000',obs:'',criadoEm:'2026-01-01'}]})))")
    await p.js("(async()=>{const r=await navigator.serviceWorker.getRegistration();await r.unregister();for(const k of await caches.keys())await caches.delete(k)})()")
    await p.cmd('Page.reload')
    await p.esperar("typeof db!=='undefined'")
    await sw_pronto(p)
    T('Z14e', 'dados de usuario sobrevivem a reinstalacao do SW', await p.js("db.clientes.length")==1 and await p.js("db.clientes[0].nome")=='Guardada')
    reqs = await p.js("performance.getEntriesByType('resource').map(r=>r.name).filter(n=>!n.startsWith(location.origin))")
    T('Z15', 'app nao faz requisicoes externas (Zero-Knowledge/local-first)', not reqs, reqs)

if __name__ == '__main__':
    asyncio.run(main())
    sys.exit(1 if E.resumo() else 0)
