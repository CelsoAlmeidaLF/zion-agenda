"""ZA-SEC-02 de ponta a ponta: producao e /hom/ na MESMA origem (mesmo localStorage e mesmo Cache Storage).
Gera a pasta hom/ com tools/publicar-hom.mjs numa copia temporaria do app e serve as duas no mesmo servidor.
Cobre: dados e PIN separados, cada PIN so abre o seu ambiente, "Esqueci o PIN" e "Apagar tudo" da hom nao tocam a producao (e vice-versa),
caches/service workers separados, a chave legada studioAgenda.v1 (HOM-01, pendente) e o titulo da hom (HOM-02, pendente);
mais o tools/publicar-hom.mjs: gera OK e FALHA se um literal de producao for plantado."""
import asyncio, json, shutil, subprocess, sys, tempfile
from pathlib import Path
import lib as E

R = []
def t(i, d, ok, ob='', conhecido=''):
    E.T(i, d, ok, ob, conhecido)

BOOT = "typeof db!=='undefined' && document.querySelector('#view').innerHTML.length>10"
async def aba(url, pre=None):
    pre = pre or E.PRE_PADRAO
    p = await E.conectar(E.abrir_aba('about:blank'), 390, 844)
    await p.cmd('Page.addScriptToEvaluateOnNewDocument', source=pre)
    await p.cmd('Page.navigate', url=url)
    await p.esperar(BOOT)
    return p
async def chaves(p): return sorted(await p.js("Object.keys(localStorage)"))
async def pin_ui(p, pin):
    e = await E.criar_pin(p, pin)
    return e
async def ambientes(PROD, HOM):
    # ---- producao: dados + PIN
    pr = await aba(PROD)
    await pr.js("localStorage.clear()")
    await pr.cmd('Page.reload'); await pr.esperar(BOOT)
    await pr.js("(()=>{const d=emptyDb();d.config.usuario='DonaProd';d.config.estabelecimento='Producao';d.clientes.push({id:'cp1',nome:'Cliente PRODUCAO',tel:'',obs:'',criadoEm:today(),aniversario:''});localStorage.setItem('zion-agenda.v1',JSON.stringify(d));return 1})()")
    await pr.cmd('Page.reload'); await pr.esperar(BOOT)
    e = await E.criar_pin(pr, '482917')
    kp = await chaves(pr)
    t('S01', 'producao: PIN criado e dados gravados so com o prefixo zion-agenda.', e == '' and 'zion-agenda.seg' in kp and 'zion-agenda.v1' in kp and not [k for k in kp if 'hom' in k], kp)
    cache_prod = await pr.js("navigator.serviceWorker.ready.then(()=>caches.keys())")
    # ---- hom na mesma origem
    ho = await aba(HOM)
    st = await ho.js("({pl:!!document.querySelector('#lockScr'),cli:db.clientes.length,usr:db.config.usuario||'',onb:!!document.querySelector('#onbScr'),t:document.title,seg:localStorage.getItem('zion-agenda.seg')!==null})")
    t('S02', 'hom abre SEM o PIN e SEM os dados da producao (base vazia, primeiro acesso, sem tela de bloqueio)', not st['pl'] and st['cli'] == 0 and st['usr'] == '' and st['onb'], st)
    t('S02b', 'hom identifica o ambiente no titulo da aba (document.title), nao so no index.html', 'HOMOLOGA' in st['t'], st['t'])
    await ho.js("(()=>{const d=emptyDb();d.config.usuario='DonoHom';d.config.estabelecimento='Homologacao';d.clientes.push({id:'ch1',nome:'Cliente HOM',tel:'',obs:'',criadoEm:today(),aniversario:''});localStorage.setItem('zion-agenda-hom.v1',JSON.stringify(d));localStorage.setItem('zion-agenda-hom.meta','{\"onboardingFeito\":true}');return 1})()")
    await ho.cmd('Page.reload'); await ho.esperar(BOOT)
    e = await E.criar_pin(ho, '735190')
    k = await chaves(ho)
    t('S03', 'hom: PIN e dados gravados com o prefixo zion-agenda-hom.; producao intacta', e == '' and 'zion-agenda-hom.seg' in k and 'zion-agenda-hom.v1' in k and 'zion-agenda.seg' in k and 'zion-agenda.v1' in k, k)
    prod_v1 = await ho.js("localStorage.getItem('zion-agenda.v1')"); prod_seg = await ho.js("localStorage.getItem('zion-agenda.seg')")
    # cada um so abre com o seu PIN
    await ho.cmd('Page.reload'); await ho.esperar("document.querySelector('#lockPin')", 15)
    e = await E.destravar(ho, '482917')
    fh = await ho.js("JSON.parse(localStorage.getItem('zion-agenda-hom.seg')).falhas")
    t('S04', 'hom: o PIN da PRODUCAO nao destranca a hom', 'incorreto' in e and await ho.js("!!document.querySelector('#lockScr')"), e)
    e = await E.destravar(ho, '735190')
    t('S05', 'hom: o PIN da hom destranca e mostra so o cliente da hom', e == '' and await ho.js("db.clients?0:db.clientes.map(c=>c.nome)") == ['Cliente HOM'], e)
    await pr.cmd('Page.reload'); await pr.esperar("document.querySelector('#lockPin')", 15)
    e = await E.destravar(pr, '735190')
    fp = await pr.js("JSON.parse(localStorage.getItem('zion-agenda.seg')).falhas")
    t('S06', 'producao: o PIN da HOM nao destranca a producao', 'incorreto' in e and await pr.js("!!document.querySelector('#lockScr')"), e)
    e = await E.destravar(pr, '482917')
    t('S07', 'producao: o PIN da producao destranca e mostra so o cliente da producao', e == '' and await pr.js("db.clientes.map(c=>c.nome)") == ['Cliente PRODUCAO'], e)
    # contagem de falhas separada
    t('S08', 'contador de PIN errado e separado (1 erro em cada, sem somar)', fp == 1 and fh == 1, [fp, fh])
    # ---- SW/cache
    await ho.js("navigator.serviceWorker.ready.then(()=>1)")
    await asyncio.sleep(2)
    cp = await pr.js("caches.keys()"); ch = await ho.js("caches.keys()")
    regs = await ho.js("navigator.serviceWorker.getRegistrations().then(r=>r.map(x=>x.scope))")
    print('  caches:', ch, 'regs:', regs, flush=True)
    t('S09', 'caches separados: zion-agenda-v0.13.1 (producao) e zionhom-v0.13.1 (hom); um SW nao apaga o cache do outro', any(c.startswith('zion-agenda-v') for c in ch) and any(c.startswith('zionhom-v') for c in ch), ch)
    t('S09b', 'dois service workers com escopos distintos (/ e /hom/)', len(regs) == 2, regs)
    # ---- hom: Esqueci o PIN
    await ho.cmd('Page.reload'); await ho.esperar("document.querySelector('#lockPin')", 15)
    before_prod = {k: await ho.js(f"localStorage.getItem('{k}')") for k in ('zion-agenda.v1', 'zion-agenda.seg', 'zion-agenda.meta')}
    await ho.js("document.querySelector('[data-act=seg-esqueci]').click()"); await ho.esperar("document.querySelector('#dlg').open", 10)
    await ho.js("document.querySelector('#dlg [name=ciente]').click()"); await ho.preencher('#esqTxt', 'APAGAR')
    await ho.js("document.querySelector('#dlg form').requestSubmit()"); await asyncio.sleep(2)
    await ho.esperar(BOOT, 20)
    kh = await chaves(ho)
    t('S10', 'hom "Esqueci o PIN": apaga SO as chaves da hom (zion-agenda-hom.*)', not [k for k in kh if k.startswith('zion-agenda-hom.') and k != 'zion-agenda-hom.meta'], kh)
    after_prod = {k: await ho.js(f"localStorage.getItem('{k}')") for k in before_prod}
    t('S11', 'hom "Esqueci o PIN": dados, PIN e meta da PRODUCAO intactos (byte a byte)', before_prod == after_prod and all(after_prod[k] for k in ('zion-agenda.v1', 'zion-agenda.seg')), kh)
    await pr.cmd('Page.reload'); await pr.esperar("document.querySelector('#lockPin')", 15)
    e = await E.destravar(pr, '482917')
    t('S12', 'producao ainda abre com o PIN depois do "Esqueci o PIN" da hom, com os dados', e == '' and await pr.js("db.clientes.length") == 1)
    # ---- hom: recriar dados e "Apagar tudo"
    await ho.cmd('Page.reload'); await ho.esperar(BOOT)
    await ho.js("(()=>{const d=emptyDb();d.config.usuario='DonoHom2';d.clientes.push({id:'ch2',nome:'Cliente HOM 2',tel:'',obs:'',criadoEm:today(),aniversario:''});localStorage.setItem('zion-agenda-hom.v1',JSON.stringify(d));localStorage.setItem('zion-agenda-hom.meta','{\"onboardingFeito\":true}');return 1})()")
    await ho.cmd('Page.reload'); await ho.esperar(BOOT)
    await ho.cmd('Page.bringToFront'); await ho.ir('#/config'); await asyncio.sleep(0.3)
    await ho.js("document.querySelector('#apagarBtn').click()"); await ho.esperar("document.querySelector('#dlg').open", 10)
    await ho.js("document.querySelector('#dlg [name=jaTenho]').click()"); await ho.preencher('#dlg [name=confirma]', 'APAGAR')
    await ho.js("document.querySelector('#dlg form').requestSubmit()"); await asyncio.sleep(2)
    await ho.esperar(BOOT, 20)
    kh = await chaves(ho)
    t('S13', 'hom "Apagar tudo": apaga os dados da hom e nada da producao', await ho.js("db.clientes.length") == 0 and 'zion-agenda.v1' in kh and 'zion-agenda.seg' in kh and await ho.js("localStorage.getItem('zion-agenda.v1')") == before_prod['zion-agenda.v1'], kh)
    # ---- producao "Apagar tudo" nao toca hom
    await ho.js("(()=>{const d=emptyDb();d.clientes.push({id:'ch3',nome:'H3',tel:'',obs:'',criadoEm:today(),aniversario:''});localStorage.setItem('zion-agenda-hom.v1',JSON.stringify(d));return 1})()")
    hom_v1 = await ho.js("localStorage.getItem('zion-agenda-hom.v1')")
    await pr.cmd('Page.bringToFront'); await pr.ir('#/config'); await asyncio.sleep(0.3)
    await pr.js("document.querySelector('#apagarBtn').click()"); await pr.esperar("document.querySelector('#dlg').open", 10)
    await pr.js("document.querySelector('#dlg [name=jaTenho]').click()"); await pr.preencher('#dlg [name=confirma]', 'APAGAR')
    await pr.js("document.querySelector('#dlg form').requestSubmit()"); await asyncio.sleep(2)
    kp = await chaves(pr)
    t('S14', 'producao "Apagar tudo": nao toca nas chaves da hom', await pr.js("localStorage.getItem('zion-agenda-hom.v1')") == hom_v1 and 'zion-agenda-hom.v1' in kp, kp)
    # ---- chave legada compartilhada
    await pr.js("localStorage.clear()")
    await pr.js("(()=>{const d=emptyDb();d.config.usuario='Legado';d.clientes.push({id:'cl1',nome:'Legado Prod',tel:'',obs:'',criadoEm:'2026-01-01',aniversario:''});localStorage.setItem('studioAgenda.v1',JSON.stringify(d));return 1})()")
    await ho.cmd('Page.bringToFront'); await ho.cmd('Page.reload'); await ho.esperar(BOOT); await asyncio.sleep(1)
    k = await chaves(ho)
    h_cli = await ho.js("db.clientes.map(c=>c.nome)")
    t('S15', 'chave legada de PRODUCAO (studioAgenda.v1) nao e lida nem removida pela hom', 'studioAgenda.v1' in k and 'Legado Prod' not in h_cli, {'chaves': k, 'hom_clientes': h_cli})
    t('S16', 'nenhum erro de console na hom e na producao', not [x for x in pr.erros + ho.erros if 'favicon' not in str(x)], (pr.erros + ho.erros)[:3])


def ferramenta(raiz):
    """tools/publicar-hom.mjs: gera OK; falha com literal de producao plantado; deixa de ser seguro se o prefixo for renomeado."""
    def roda(r, destino):
        p = subprocess.run(['node', str(r / 'tools' / 'publicar-hom.mjs'), str(destino)], capture_output=True, text=True)
        return p.returncode, (p.stdout + p.stderr).strip()
    tmp = Path(tempfile.mkdtemp(prefix='zion-hom-'))
    try:
        rc, out = roda(raiz, tmp / 'ok')
        t('H01', 'publicar-hom gera a copia (exit 0) e informa que nada foi publicado', rc == 0 and 'Nada foi publicado' in out, out[:160])
        pref = (tmp / 'ok' / 'src/infrastructure/persistencia/prefixo-armazenamento.js').read_text(encoding='utf-8')
        t('H02', "na copia, PREFIXO_PRODUCAO vira 'zion-agenda-hom.' e o index.html leva HOMOLOGACAO no titulo", "PREFIXO_PRODUCAO = 'zion-agenda-hom.'" in pref and 'HOMOLOGAÇÃO' in (tmp / 'ok' / 'index.html').read_text(encoding='utf-8'))
        casos = [('H03', 'literal em modulo do src', 'src/domain/catalogos.js', "\nconst X = 'zion-agenda.v1';\n"),
                 ('H04', 'literal em aspas duplas em modulo da UI', 'src/ui/controllers/pwa.js', '\nconst X = "zion-agenda.bak";\n'),
                 ('H05', 'literal em template string', 'src/domain/catalogos.js', "\nconst X = `zion-agenda.${1}`;\n"),
                 ('H06', 'literal no sw.js', 'sw.js', "\n// zion-agenda.seg\n"),
                 ('H07', 'literal no index.html', 'index.html', "\n<!-- zion-agenda.v1 -->\n")]
        for i, desc, arq, extra in casos:
            c = tmp / ('c_' + i); shutil.copytree(raiz, c, ignore=shutil.ignore_patterns('.git', 'saida', '__pycache__', 'hom'))
            with open(c / arq, 'a', encoding='utf-8') as f: f.write(extra)
            rc, out = roda(c, tmp / ('o_' + i))
            t(i, f'publicar-hom FALHA (exit 1, nomeia o arquivo) com {desc}', rc == 1 and arq in out and 'NÃO gerado' in out, out[:160])
        c = tmp / 'c_ren'; shutil.copytree(raiz, c, ignore=shutil.ignore_patterns('.git', 'saida', '__pycache__', 'hom'))
        pf = c / 'src/infrastructure/persistencia/prefixo-armazenamento.js'; pf.write_text(pf.read_text(encoding='utf-8').replace("PREFIXO_PRODUCAO = 'zion-agenda.'", "PREFIXO_PRODUCAO = 'zion-agenda:'"), encoding='utf-8')
        rc, out = roda(c, tmp / 'o_ren')
        t('H08', 'publicar-hom FALHA se PREFIXO_PRODUCAO for renomeado (o script nao fica silenciosamente inutil)', rc == 1, out[:160])
        # falha NAO pode deixar uma pasta publicavel com o literal de producao
        sobra = (tmp / 'o_H03' / 'src/domain/catalogos.js').exists() and "'zion-agenda.v1'" in (tmp / 'o_H03' / 'src/domain/catalogos.js').read_text(encoding='utf-8')
        t('H09', 'quando o publicar-hom falha, a pasta de destino NAO fica com os arquivos inseguros (ou nem e criada)', not sobra, 'a pasta de destino ficou com o literal de producao')
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


async def main():
    raiz = Path(tempfile.mkdtemp(prefix='zion-amb-'))
    try:
        shutil.copytree(E.APP, raiz / 'app', ignore=shutil.ignore_patterns('.git', 'saida', '__pycache__', 'hom'))
        app = raiz / 'app'
        ferramenta(app)
        out = subprocess.run(['node', str(app / 'tools' / 'publicar-hom.mjs'), str(app / 'hom')], capture_output=True, text=True)
        assert out.returncode == 0, out.stdout + out.stderr
        (app / 'hom' / 'testes').mkdir(); shutil.copy(app / 'testes' / 'ponte-e2e.js', app / 'hom' / 'testes' / 'ponte-e2e.js')  # a ponte e2e da copia hom (a copia hom so tem o SHELL)
        porta = E.porta_livre()
        srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(porta), '--bind', '127.0.0.1'], cwd=str(app), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        try:
            E.esperar_http(f'http://127.0.0.1:{porta}/', 15)
            await ambientes(f'http://localhost:{porta}/', f'http://localhost:{porta}/hom/')
        finally:
            srv.terminate()
    finally:
        shutil.rmtree(raiz, ignore_errors=True)
    sys.exit(1 if E.resumo() else 0)


if __name__ == '__main__':
    asyncio.run(main())
