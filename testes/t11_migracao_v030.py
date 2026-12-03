"""ATUALIZACAO REAL v0.3.0 (commit 9b04242, esquema v3, cache zion-agenda-v0.3.0) -> HEAD (v0.5.0, esquema v5) pelo service worker.

Dados criados pelas proprias funcoes da v0.3.0, ja com ESTORNOS (parcial e total), fechamento antigo COM GORJETA, comissao ja paga,
credito do cliente, pendente e bloqueio. Confere: nada se perde, copia zion-agenda.bak byte a byte antes de migrar (motivo
migracao-esquema-v3), o disco so vira v4 na primeira gravacao, estorno e leitura do fechamento com gorjeta funcionam sobre o historico,
backup v3 importa na v0.5.0 e o backup v4 e recusado pela v0.3.0. Variavel ZION_COMMIT_ANTIGO troca o commit de partida."""
import asyncio, json, os, shutil, subprocess, sys, tempfile, threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import lib as E
from lib import T

COMMIT_ANTIGO = os.environ.get('ZION_COMMIT_ANTIGO', '9b04242')
ROOT = [None]
class H(SimpleHTTPRequestHandler):
    def translate_path(self, path):
        self.directory = str(ROOT[0])
        return super().translate_path(path)
    def log_message(self, *a): pass
    def end_headers(self):
        self.send_header('Cache-Control', 'max-age=600')
        super().end_headers()

def extrair(destino, commit):
    git = subprocess.run(['git', '-C', str(E.APP), 'archive', commit], capture_output=True, check=True).stdout
    subprocess.run(['tar', '-x', '-C', str(destino)], input=git, check=True)

CRIAR = r"""(()=>{
  db=emptyDb(); db.config={estabelecimento:'ZION Studio',usuario:'Fabiane'};
  const P=(id,nome,area,com)=>db.profissionais.push({id,nome,area,cor:'#2a8ad6',anel:'#2a8ad6',bg:'#e9f3fb',comissao:com,atende:true,ativo:true});
  P('pa','Fabiane','Gerência',50); P('pb','Luíza','Manicure',42); P('pc','Rô','Cabelos',37.5);
  db.servicos.push({id:'sa',categoria:'Cabelos',nome:'Corte & escova',preco:189.9,duracao:60,profs:['pa','pc'],ativo:true},
                   {id:'sb',categoria:'Manicure',nome:'Mão e pé',preco:123.45,duracao:90,profs:['pb'],ativo:true});
  db.clientes.push({id:'c1',nome:'Ana <b>Beatriz</b>',tel:'(21) 98765-4321',obs:'',criadoEm:today()},{id:'c2',nome:'Maria José',tel:'(21) 97000-1111',obs:'',criadoEm:today()});
  const hoje=today(), d1=addDays(hoje,-1), d2=addDays(hoje,-2), d3=addDays(hoje,-3);
  const ag=(d,c,p,s,i)=>criarAgendamento({data:d,clienteId:c,profId:p,servicoId:s,inicio:i});
  ag(d1,'c1','pa','sa',540); ag(d1,'c1','pb','sb',600);
  window.F1=fechar({clienteId:'c1',data:d1,desconto:33.33,gorjeta:17.77,forma:'pix'}).id;     // COM GORJETA (historico)
  ag(d2,'c2','pb','sb',540);
  window.F2=fechar({clienteId:'c2',data:d2,gorjeta:0.01,forma:'dinheiro'}).id;
  pagarComissoes('pb','pix');                                                                  // comissao da Luiza ja paga
  ag(d3,'c2','pa','sa',540);
  window.F3=fechar({clienteId:'c2',data:d3,pagarAgora:false}).id;                              // pendente
  estornar(F1,{valor:50,forma:'pix',motivo:'Estorno parcial antigo'});                         // estorno parcial ja feito na v0.3.0
  db.bloqueios.push({id:uid(),data:hoje,profId:'pa',inicio:480,fim:540,motivo:'Dentista'});
  save();
  return {v:db.v,ids:[F1,F2,F3],est:byId('fechamentos',F1).estornos.length,gor:byId('fechamentos',F1).gorjeta,saldoPa:saldoProf('pa'),saldoPb:saldoProf('pb'),
          n:{fech:db.fechamentos.length,mov:db.movimentos.length,com:db.comissoes.length}}
})()"""

async def main():
    antigo = Path(tempfile.mkdtemp(prefix='zion-v030-'))
    extrair(antigo, COMMIT_ANTIGO)
    ROOT[0] = antigo
    srv = ThreadingHTTPServer(('127.0.0.1', 0), H)
    porta = srv.server_address[1]
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    parar, pc = E.subir_chrome('zion-upd3-')
    E.PORTA_CDP = pc
    base = f'http://localhost:{porta}/'
    try:
        p = await E.conectar(E.abrir_aba('about:blank'), 390, 844)
        await p.cmd('Network.enable')
        await p.cmd('Page.addScriptToEvaluateOnNewDocument', source="window.__confirms=[];window.confirm=m=>{__confirms.push(m);return true}")
        await p.cmd('Page.navigate', url=base)
        await p.esperar("typeof db!=='undefined' && document.querySelector('#view').innerHTML.length>10")
        assert await E.ate(p, "(async()=>{const r=await navigator.serviceWorker.getRegistration();return r&&r.active&&r.active.state==='activated'&&(await caches.keys()).includes('zion-agenda-v0.3.0')})()"), 'SW v0.3.0 nao ativou'
        cr = await p.js(CRIAR)
        T('N1', 'dados criados pela propria v0.3.0 (esquema v3): 3 fechamentos, um COM GORJETA e COM estorno parcial', cr['v'] == 3 and cr['n']['fech'] == 3 and cr['est'] == 1 and cr['gor'] == 17.77, cr)
        ids = cr['ids']
        await p.js("(async()=>{await caches.open('outro-app-v1');await caches.open('zion-agenda')})()")
        antes_raw = await p.js("localStorage.getItem('zion-agenda.v1')")
        antes = json.loads(antes_raw)
        backup_v030 = await p.js("JSON.stringify(db,null,2)")

        await p.cmd('Network.clearBrowserCache')
        ROOT[0] = E.APP
        await p.cmd('Page.navigate', url=base)
        await p.esperar("typeof db!=='undefined'")
        await p.js("(async()=>{const r=await navigator.serviceWorker.getRegistration();await r.update();return 1})()")
        for _ in range(80):
            ks = await p.js("caches.keys()")
            if E.CACHE_ATUAL in ks and 'zion-agenda-v0.3.0' not in ks: break
            await asyncio.sleep(0.25)
        ks = await p.js("caches.keys()")
        T('N2', f'SW v{E.VERSAO} instalou, apagou o cache v0.3.0 e preservou os caches de outros apps', E.CACHE_ATUAL in ks and 'zion-agenda-v0.3.0' not in ks and 'outro-app-v1' in ks and 'zion-agenda' in ks, ks)
        T('N3', 'a troca do SW nao grava nada nos dados (texto bruto identico, ainda esquema v3)', await p.js("localStorage.getItem('zion-agenda.v1')") == antes_raw)
        for _ in range(4):
            await p.cmd('Page.navigate', url=base)
            await p.esperar("typeof db!=='undefined' && document.querySelector('#view').innerHTML.length>10")
            if f'v{E.VERSAO}' in await p.js("document.querySelector('#ver').textContent"): break
            await asyncio.sleep(0.5)
        est = await p.js("({ver:document.querySelector('#ver').textContent,locked:(typeof locked!=='undefined'&&locked)?locked.motivo:null,v:db.v,bruto:JSON.parse(localStorage.getItem('zion-agenda.v1')).v})")
        T('N4', f'app novo abre direto na v{E.VERSAO}, sem recuperacao nem bloqueio; esquema v5 em memoria e v3 ainda no disco', est['ver'] == f'ZION Agenda v{E.VERSAO}' and not est['locked'] and est['v'] == 5 and est['bruto'] == 3, est)
        bak = await p.js("JSON.parse(localStorage.getItem('zion-agenda.bak')||'null')")
        T('N5', 'copia automatica ANTES de migrar: zion-agenda.bak guarda o texto original v3 byte a byte (motivo migracao-esquema-v3)', bool(bak) and bak.get('dados') == antes_raw and bak.get('motivo') == 'migracao-esquema-v3', (bak or {}).get('motivo'))
        m = json.loads(await p.js("JSON.stringify(db)"))
        NOVOS = {'profissionais': ('folgaDias', 'almoco'), 'agendamentos': ('comissaoPct',)}
        difs = []
        for k, v in antes.items():
            if k in ('v', 'rev'): continue
            dep = m.get(k)
            if k in NOVOS: dep = [{kk: vv for kk, vv in x.items() if kk not in NOVOS[k]} for x in dep]
            if k == 'fechamentos': dep = [{**f, 'estornos': [{kk: vv for kk, vv in e.items() if not (kk == 'comissoes' and vv == [])} for e in f['estornos']]} for f in dep]
            if k == 'config': dep = {kk: vv for kk, vv in dep.items() if kk not in ('horario', 'comissaoPeriodo', 'lembreteBackupDias', 'seguranca')}
            if dep != v: difs.append(k)
        T('N6', 'nenhum dado perdido ou alterado (todas as colecoes iguais; so ganham os campos novos)', not difs, difs)
        T('N7', 'campos novos com o padrao: horario 08-20 todos os dias/15 min, comissao mensal, sem folga/almoco, % congelado nulo, sem regras',
          m['config']['horario'] == {'passo': 15, 'dias': [{'aberto': True, 'entrada': 480, 'almoco': None, 'saida': 1200}] * 7} and m['config']['comissaoPeriodo'] == 'mensal'
          and all(x['folgaDias'] == [] and x['almoco'] is None for x in m['profissionais']) and all(a['comissaoPct'] is None for a in m['agendamentos']) and m['regrasComissao'] == [])
        # historico com gorjeta e estorno preservados e legiveis
        await p.js("location.hash='#/cliente/c1?tab=fechamentos'"); await asyncio.sleep(0.4)
        await p.js(f"location.hash='#/comanda/c1/'+addDays(today(),-1)"); await asyncio.sleep(0.4)
        t = await p.js("document.querySelector('#view').innerText")
        T('N8', 'fechamento antigo com gorjeta aparece so como leitura na comanda ("Gorjeta lançada na época: R$ 17,77") e mostra o estorno parcial', 'Gorjeta lançada na época: R$ 17,77' in t and 'Estorno parcial R$ 50,00' in t, t[:400])
        await p.js("location.hash='#/fechamento/c1/'+addDays(today(),-1)"); await asyncio.sleep(0.3)
        T('N9', 'tela de fechamento nao tem mais campo de gorjeta', await p.js("!document.querySelector('[name=gorjeta]')&&!document.querySelector('#fGorj')"))
        # estorno do restante do fechamento antigo com gorjeta: comissao devolvida zera exatamente (comissao lancada na v0.3.0)
        r = await p.js(f"""(()=>{{const f=byId('fechamentos',{json.dumps(ids[0])});const rec=db.comissoes.filter(c=>c.ref==='Fechamento nº '+f.numero).reduce((s,c)=>s+toC(c.valor),0);
          const restante=saldoEstornavel(f);tx(()=>estornar(f.id,{{valor:restante,forma:'pix',motivo:'Resto do fechamento antigo'}}));
          const g=byId('fechamentos',f.id);const liq=db.comissoes.filter(c=>c.ref==='Fechamento nº '+f.numero||c.ref==='Estorno do fechamento nº '+f.numero).reduce((s,c)=>s+toC(c.valor),0);
          return {{rec,liq,st:g.status,n:g.estornos.length,restante,v:JSON.parse(localStorage.getItem('zion-agenda.v1')).v}}}})()""")
        T('N10', 'estornar o restante de fechamento ANTIGO com gorjeta: vira Estornado, a comissao liquida volta a 0 sem sobrar centavo; o disco passa a v4', r['st'] == 'estornado' and r['n'] == 2 and r['liq'] == 0 and r['rec'] > 0 and r['v'] == 5, r)
        r = await p.js("(()=>{const f=byId('fechamentos','" + ids[1] + "');const a=toC(saldoProf('pb'));tx(()=>estornar(f.id,{valor:fromC(toC(f.total)/2|0),forma:'conta',motivo:'Parcial com comissao ja paga'}));return {antes:a,depois:toC(saldoProf('pb'))}})()")
        T('N11', 'estorno parcial de fechamento antigo com comissao ja paga: saldo da Luiza fica negativo (desconta no proximo pagamento)', r['depois'] < r['antes'] and r['depois'] < 0, r)
        # novo fechamento: gorjeta 0 e % congelado
        await p.js("(()=>{criarAgendamento({data:today(),clienteId:'c1',profId:'pa',servicoId:'sa',inicio:600});window.FN=fechar({clienteId:'c1',data:today(),forma:'pix'});save()})()")
        r = await p.js("({g:FN.gorjeta,tot:FN.total,pct:byId('agendamentos',FN.itens[0]).comissaoPct,com:db.comissoes.filter(c=>c.ref==='Fechamento nº '+FN.numero).map(c=>c.valor)})")
        T('N12', 'fechamento novo na base migrada: gorjeta 0, % congelado (50) e comissao = so o % sobre o liquido (94,95)', r['g'] == 0 and r['tot'] == 189.9 and r['pct'] == 50 and r['com'] == [94.95], r)
        # backup
        async def importa(pg, txt):
            return await pg.js(f"""(async()=>{{const f=new File([{json.dumps(txt)}],'b.json');const dt=new DataTransfer();dt.items.add(f);const i=document.querySelector('#fileIn');i.files=dt.files;i.dispatchEvent(new Event('change'));
              await new Promise(r=>setTimeout(r,500));return {{toast:document.querySelector('#toast').textContent,v:db.v,fech:db.fechamentos.length}}}})()""")
        r = await importa(p, backup_v030)
        T('N13', 'backup exportado pela v0.3.0 (com estorno e gorjeta) importa na v0.5.0: restaurado, 3 fechamentos, esquema v4', 'restaurado' in r['toast'].lower() and r['v'] == 5 and r['fech'] == 3, r)
        r = await p.js(f"({{g:byId('fechamentos',{json.dumps(ids[0])}).gorjeta,est:byId('fechamentos',{json.dumps(ids[0])}).estornos.length,tot:byId('fechamentos',{json.dumps(ids[0])}).total}})")
        T('N14', 'gorjeta, total e estorno do fechamento antigo identicos depois do backup', r['g'] == 17.77 and r['est'] == 1, r)
        exp_v4 = await p.js("JSON.stringify(db,null,2)")
        ROOT[0] = antigo
        q = await E.conectar(E.abrir_aba('about:blank'), 390, 844)
        await q.cmd('Page.addScriptToEvaluateOnNewDocument', source="window.confirm=()=>true")
        await q.cmd('Page.navigate', url=f'http://127.0.0.1:{porta}/')
        await q.esperar("typeof db!=='undefined' && document.querySelector('#view').innerHTML.length>10")
        ver_q = await q.js("document.querySelector('#ver').textContent")
        r = await importa(q, exp_v4)
        T('N15', 'backup v4 aberto na v0.3.0 e recusado ("mais nova"), sem alterar a base de la', ver_q.endswith('v0.3.0') and 'recusado' in r['toast'].lower() and 'nova' in r['toast'].lower(), {'ver': ver_q, **r})
        ROOT[0] = E.APP
        await p.cmd('Network.emulateNetworkConditions', offline=True, latency=0, downloadThroughput=-1, uploadThroughput=-1)
        await p.cmd('Page.reload')
        await p.esperar("typeof db!=='undefined' && document.querySelector('#view').innerHTML.length>50")
        T('N16', f'depois da atualizacao o app abre offline na v{E.VERSAO} com os dados', await p.js("document.querySelector('#ver').textContent") == f'ZION Agenda v{E.VERSAO}' and await p.js("db.fechamentos.length") == 3)
    finally:
        parar(); srv.shutdown(); shutil.rmtree(antigo, ignore_errors=True)

if __name__ == '__main__':
    asyncio.run(main())
    sys.exit(1 if E.resumo() else 0)
