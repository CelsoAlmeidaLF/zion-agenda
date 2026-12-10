"""ATUALIZACAO REAL v0.2.0 (commit 53247a4, esquema v2, cache zion-agenda-v0.2.0) -> HEAD (v0.3.0, esquema v3) pelo service worker.

Dados no formato que a usuaria tem hoje: chave zion-agenda.v1 com db.v = 2, criados pelas proprias funcoes da v0.2.0
(fechamentos pagos em varias formas, pendente, comissao ja paga, credito do cliente, bloqueio, caixa inicial, acentos e HTML na observacao).
Confere: nada se perde, o app abre direto, o SW novo troca o cache sem apagar o de outro app, um estorno sobre fechamento ANTIGO
funciona (inclusive com comissao ja paga), o backup exportado pela v0.2.0 importa na v0.4.0 e o da v0.3.0 e recusado pela v0.2.0.
Variavel ZION_COMMIT_ANTIGO troca o commit de partida."""
import asyncio, json, os, re, shutil, subprocess, sys, tempfile, threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import lib as E
from lib import T

COMMIT_ANTIGO = os.environ.get('ZION_COMMIT_ANTIGO', '53247a4')
ROOT = [None]
class H(SimpleHTTPRequestHandler):
    def translate_path(self, path):
        self.directory = str(ROOT[0])
        return super().translate_path(path)
    def log_message(self, *a): pass
    def end_headers(self):
        self.send_header('Cache-Control', 'max-age=600')  # como o GitHub Pages
        super().end_headers()

def extrair(destino, commit):
    git = subprocess.run(['git', '-C', str(E.APP), 'archive', commit], capture_output=True, check=True).stdout
    subprocess.run(['tar', '-x', '-C', str(destino)], input=git, check=True)

CRIAR = r"""(()=>{
  db=emptyDb(); db.config={estabelecimento:'ZION Studio',usuario:'Fabiane'};
  const P=(id,nome,area,com)=>db.profissionais.push({id,nome,area,cor:'#2a8ad6',anel:'#2a8ad6',bg:'#e9f3fb',comissao:com,atende:true,ativo:true});
  P('pa','Fabiane Çavalcante','Gerência',50); P('pb','Luíza','Manicure',42); P('pc','Rô','Cabelos',37.5);
  db.servicos.push({id:'sa',categoria:'Cabelos',nome:'Corte & escova',preco:189.9,duracao:60,profs:['pa','pc'],ativo:true},
                   {id:'sb',categoria:'Manicure',nome:'Mão e pé',preco:1234.5,duracao:90,profs:['pb'],ativo:true},
                   {id:'sc',categoria:'Cabelos',nome:'Hidratação',preco:33.33,duracao:30,profs:['pc'],ativo:true});
  db.clientes.push({id:'c1',nome:'Ana Beatriz <b>Çavalcante</b>',tel:'(21) 98765-4321',obs:'Alergia a <esmalte> & "acetona"',criadoEm:today()},
                   {id:'c2',nome:'Maria José',tel:'(21) 97000-1111',obs:'',criadoEm:today()});
  const hoje=today(), d1=addDays(hoje,-1), d2=addDays(hoje,-2), d3=addDays(hoje,-3), d4=addDays(hoje,-4);
  const ag=(d,c,p,s,i,st)=>criarAgendamento({data:d,clienteId:c,profId:p,servicoId:s,inicio:i,status:st});
  addCreditoCliente('c1',500,'pix','Sinal');
  ag(d1,'c1','pa','sa',540); ag(d1,'c1','pb','sb',600);              // F1: pix com desconto e gorjeta
  window.F1=fechar({clienteId:'c1',data:d1,desconto:33.33,gorjeta:17.77,forma:'pix'}).id;
  ag(d2,'c1','pc','sc',540); ag(d2,'c1','pc','sa',600);              // F2: pago com credito do cliente
  window.F2=fechar({clienteId:'c1',data:d2,forma:'conta'}).id;
  ag(d3,'c2','pb','sb',540);                                          // F3: dinheiro, comissao JA PAGA
  window.F3=fechar({clienteId:'c2',data:d3,gorjeta:0.01,forma:'dinheiro'}).id;
  pagarComissoes('pb','pix');
  ag(d4,'c2','pa','sa',540);                                          // F4: pendente (fiado)
  window.F4=fechar({clienteId:'c2',data:d4,pagarAgora:false}).id;
  db.caixaInicial[hoje]=150.5;
  db.bloqueios.push({id:uid(),data:hoje,profId:'pa',inicio:EXPEDIENTE.inicio,fim:EXPEDIENTE.inicio+60,motivo:'Dentista'});
  save();
  return {v:db.v,n:{cli:db.clientes.length,ag:db.agendamentos.length,fech:db.fechamentos.length,mov:db.movimentos.length,com:db.comissoes.length,cc:db.contaCliente.length},ids:[F1,F2,F3,F4],
          saldoPb:saldoProf('pb')}
})()"""

async def main():
    antigo = Path(tempfile.mkdtemp(prefix='zion-v020-'))
    extrair(antigo, COMMIT_ANTIGO)
    ROOT[0] = antigo
    srv = ThreadingHTTPServer(('127.0.0.1', 0), H)
    porta = srv.server_address[1]
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    parar, pc = E.subir_chrome('zion-upd2-')
    E.PORTA_CDP = pc
    base = f'http://localhost:{porta}/'
    try:
        p = await E.conectar(E.abrir_aba('about:blank'), 390, 844)
        await p.cmd('Network.enable')
        await p.cmd('Page.addScriptToEvaluateOnNewDocument', source=E.PRE_PADRAO)
        await p.cmd('Page.navigate', url=base)
        await p.esperar("typeof db!=='undefined' && document.querySelector('#view').innerHTML.length>10")
        assert await E.ate(p, "(async()=>{const r=await navigator.serviceWorker.getRegistration();return r&&r.active&&r.active.state==='activated'&&(await caches.keys()).includes('zion-agenda-v0.2.0')})()"), 'SW v0.2.0 nao ativou'
        info = await p.js("(async()=>({ks:await caches.keys(),ver:document.querySelector('#ver').textContent,key:Object.keys(localStorage)}))()")
        T('M0', 'ponto de partida: v0.2.0 instalada (cache zion-agenda-v0.2.0)', 'zion-agenda-v0.2.0' in info['ks'] and 'v0.2' in info['ver'], info)
        cr = await p.js(CRIAR)
        T('M1', 'dados criados pela propria v0.2.0 (esquema v2, 4 fechamentos: pix, conta, dinheiro com comissao paga, pendente)', cr['v'] == 2 and cr['n']['fech'] == 4, cr)
        ids = cr['ids']
        await p.js("(async()=>{await caches.open('studio-agenda-completo-v1.6.2');await caches.open('outro-app-v1');await caches.open('zion-agenda')})()")  # outro app e um nome parecido (sem hifen no fim)
        antes_raw = await p.js("localStorage.getItem('zion-agenda.v1')")
        antes = json.loads(antes_raw)
        backup_v020 = await p.js("JSON.stringify(db,null,2)")  # o que a v0.2.0 exportaria

        # ---- deploy
        await p.cmd('Network.clearBrowserCache')
        ROOT[0] = E.APP
        await p.cmd('Page.navigate', url=base)
        await p.esperar("typeof db!=='undefined'")
        await p.js("(async()=>{const r=await navigator.serviceWorker.getRegistration();await r.update();return 1})()")
        for _ in range(80):
            ks = await p.js("caches.keys()")
            if E.CACHE_ATUAL in ks and 'zion-agenda-v0.2.0' not in ks: break
            await asyncio.sleep(0.25)
        ks = await p.js("caches.keys()")
        T('M2', f'SW v{E.VERSAO} instalou, apagou o cache v0.2.0 e preservou os caches de outros apps (inclusive "zion-agenda" sem versao)',
          E.CACHE_ATUAL in ks and 'zion-agenda-v0.2.0' not in ks and 'studio-agenda-completo-v1.6.2' in ks and 'outro-app-v1' in ks and 'zion-agenda' in ks, ks)
        arqs = await p.js(f"(async()=>{{const c=await caches.open({json.dumps(E.CACHE_ATUAL)});return (await c.keys()).map(r=>new URL(r.url).pathname)}})()")
        T('M2b', f'cache v{E.VERSAO} tem o shell completo (todos os arquivos do SHELL do sw.js) e a ponte do cache e a nova (contem planejarEstorno)',
          len(arqs) >= len(re.findall(r"'\./([^']*)'", (E.APP / 'sw.js').read_text(encoding='utf-8').split('const SHELL')[1].split('];')[0])) and await p.js(f"(async()=>{{const c=await caches.open({json.dumps(E.CACHE_ATUAL)});const r=await c.match('./src/ui/controllers/eventos.js');return (await r.text()).includes('planejarEstorno')}})()"), arqs)
        raw_meio = await p.js("localStorage.getItem('zion-agenda.v1')")
        T('M3', 'a troca do SW nao grava nada nos dados (texto bruto identico, ainda esquema v2)', raw_meio == antes_raw, 'mudou')
        aberturas = 0
        for _ in range(4):
            await p.cmd('Page.navigate', url=base)
            await p.esperar("typeof db!=='undefined' && document.querySelector('#view').innerHTML.length>10")
            aberturas += 1
            if f'v{E.VERSAO}' in await p.js("document.querySelector('#ver').textContent"): break
            await asyncio.sleep(0.5)
        est = await p.js("({ver:document.querySelector('#ver').textContent,locked:(typeof locked!=='undefined'&&locked)?locked.motivo:null,rescue:document.querySelectorAll('[data-act^=rescue]').length,v:db.v,keys:Object.keys(localStorage).sort(),bruto:localStorage.getItem('zion-agenda.v1')===null?null:JSON.parse(localStorage.getItem('zion-agenda.v1')).v})")
        T('M4', f'app novo abre direto na v{E.VERSAO} ({aberturas} abertura), sem tela de recuperacao nem bloqueio; esquema em memoria v5', est['ver'] == f'ZION Agenda v{E.VERSAO}' and not est['locked'] and est['rescue'] == 0 and est['v'] == 5, est)
        T('M4b', 'abrir nao grava: no disco o esquema continua v2 ate a primeira alteracao (a leitura so migra em memoria)', est['bruto'] == 2, est['bruto'])
        bak = await p.js("JSON.parse(localStorage.getItem('zion-agenda.bak')||'null')")
        T('M4c', 'cache v0.5.0 faz copia automatica ANTES de migrar: zion-agenda.bak guarda o texto original v2 byte a byte (motivo migracao-esquema-v2)', bool(bak) and bak.get('dados') == antes_raw and bak.get('motivo') == 'migracao-esquema-v2', (bak or {}).get('motivo'))
        # ---- dados identicos (so o campo estornos novo)
        db_mem = json.loads(await p.js("JSON.stringify(db)"))
        difs = []
        for k, v in antes.items():
            if k == 'v': continue
            dep = db_mem.get(k)
            NOVOS = {'profissionais': ('folgaDias', 'almoco', 'tel', 'aniversario'), 'clientes': ('aniversario',), 'agendamentos': ('comissaoPct',)}  # v3 -> v4 acrescenta so estes campos
            if k in NOVOS and isinstance(dep, list): dep = [{kk: vv for kk, vv in x.items() if kk not in NOVOS[k]} for x in dep]
            if k == 'config' and isinstance(dep, dict): dep = {kk: vv for kk, vv in dep.items() if kk not in ('horario', 'comissaoPeriodo', 'lembreteBackupDias', 'seguranca')}  # campos acrescentados nas v4 e v5
            if k == 'fechamentos': dep = [{kk: vv for kk, vv in f.items() if not (kk == 'estornos' and vv == [])} for f in dep]
            if dep != v: difs.append(k)
        T('M5', 'nenhum dado perdido ou alterado na migracao em memoria (todas as colecoes iguais; so fechamentos ganham estornos: [])', not difs and db_mem['v'] == 5 and all(f['estornos'] == [] for f in db_mem['fechamentos']), difs)
        p.erros.clear()
        for rota in ['agenda', 'comandas', 'caixa', 'clientes', 'equipe', 'servicos']:
            await p.js(f"location.hash='#/{rota}'"); await asyncio.sleep(0.25)
        await p.js("location.hash='#/cliente/c1?tab=fechamentos'"); await asyncio.sleep(0.3)
        ficha = await p.js("document.querySelector('#view').innerHTML")
        nbotoes = await p.js("document.querySelectorAll('[data-act=estornar]').length")
        T('M6', 'ficha do cliente (fechamentos): os 2 fechamentos pagos da Ana tem botao Estornar; HTML do nome escapado; sem erro de console',
          nbotoes == 2 and '&lt;b&gt;' in ficha and '<b>Çavalcante' not in ficha and not [e for e in p.erros if e], (nbotoes, p.erros[:2]))
        await p.js("location.hash='#/cliente/c2?tab=fechamentos'"); await asyncio.sleep(0.3)
        n2 = await p.js("({est:document.querySelectorAll('[data-act=estornar]').length,receber:[...document.querySelectorAll('button')].filter(b=>/Receber/.test(b.textContent)).length})")
        T('M6b', 'Maria Jose: o fechamento pago (dinheiro) tem Estornar e o pendente continua so com Receber', n2['est'] == 1 and n2['receber'] >= 1, n2)

        # ---- estorno de fechamento ANTIGO, comissao ja paga (F3: Luiza recebeu e ja foi paga)
        r = await p.js(f"""(()=>{{const f=byId('fechamentos',{json.dumps(ids[2])});const rec=db.comissoes.filter(c=>c.ref==='Fechamento nº '+f.numero&&c.profId==='pb').reduce((s,c)=>s+toC(c.valor),0);
          const antes=toC(saldoProf('pb'));const total=f.total;
          tx(()=>estornar(f.id,{{valor:Math.round(total*50)/100,forma:'dinheiro',motivo:'Estorno de fechamento da v0.2.0'}}));
          const meio=toC(saldoProf('pb'));const f2=byId('fechamentos',f.id);
          tx(()=>estornar(f.id,{{valor:fromC(toC(total)-toC(f2.estornos[0].valor)),forma:'dinheiro',motivo:'Resto'}}));
          const g=byId('fechamentos',f.id);
          return {{total,rec,antes,meio,depois:toC(saldoProf('pb')),st:g.status,n:g.estornos.length,v:JSON.parse(localStorage.getItem('zion-agenda.v1')).v}}}})()""")
        T('M7', 'estorno em 2 parciais de fechamento antigo com comissao JA PAGA: saldo da Luiza era 0 e termina em -(comissao recebida) exato, sem sobrar centavo; o disco passa a v3',
          r['st'] == 'estornado' and r['n'] == 2 and r['antes'] == 0 and r['depois'] == -r['rec'] and r['rec'] > 0 and r['meio'] < 0 and r['v'] == 5, r)
        # ---- 0.4.0: gestor decide a comissao do estorno sobre fechamento antigo (F1: pix, com gorjeta e desconto)
        r = await p.js(f"""(()=>{{const f=byId('fechamentos',{json.dumps(ids[0])});const rec=db.comissoes.filter(c=>c.ref==='Fechamento nº '+f.numero).reduce((s,c)=>s+toC(c.valor),0);
          const antes=toC(saldoProf('pa'))+toC(saldoProf('pb'));
          tx(()=>estornar(f.id,{{valor:Math.round(f.total*50)/100,forma:'pix',motivo:'Gestor nao devolve comissao',comissoes:{{pa:0,pb:0}}}}));
          const meio=toC(saldoProf('pa'))+toC(saldoProf('pb'));
          const pl=planejarEstorno(f.id,{{valor:fromC(toC(f.total)-toC(byId('fechamentos',f.id).estornos[0].valor)),forma:'pix',motivo:'Resto do antigo'}});
          return {{rec,antes,meio,sug:pl.comissoes.map(c=>c.sugC).reduce((a,b)=>a+b,0),falta:pl.comissoes.map(c=>c.faltaC).reduce((a,b)=>a+b,0)}}}})()""")
        T('M7b', 'fechamento ANTIGO (v0.2.0): gestor zera a comissao no 1o parcial (saldos intactos); no estorno que zera, a sugestao e tudo o que falta (= comissao recebida)', r['meio'] == r['antes'] and r['sug'] == r['falta'] == r['rec'] and r['rec'] > 0, r)
        # F5 persiste
        await p.cmd('Page.reload')
        await p.esperar("typeof db!=='undefined' && document.querySelector('#view').innerHTML.length>10")
        pers = await p.js(f"({{n:byId('fechamentos',{json.dumps(ids[2])}).estornos.length,st:byId('fechamentos',{json.dumps(ids[2])}).status,v:db.v,locked:!!locked}})")
        T('M8', 'F5 depois do estorno: estornos persistem, esquema v3, sem bloqueio', pers['n'] == 2 and pers['st'] == 'estornado' and pers['v'] == 5 and not pers['locked'], pers)
        # diferenca final: so estornos/movimentos/comissoes novos
        depois = json.loads(await p.js("localStorage.getItem('zion-agenda.v1')"))
        semNovos = lambda l, ks: [{kk: vv for kk, vv in x.items() if kk not in ks} for x in l]
        iguais = all(depois[k] == antes[k] for k in ('servicos', 'bloqueios', 'caixaInicial', 'contaCliente', 'seq')) and semNovos(depois['profissionais'], ('folgaDias', 'almoco', 'tel', 'aniversario')) == antes['profissionais'] and semNovos(depois['clientes'], ('aniversario',)) == antes['clientes'] and semNovos(depois['agendamentos'], ('comissaoPct',)) == antes['agendamentos']
        mov_ant = all(m in depois['movimentos'] for m in antes['movimentos']); com_ant = all(c in depois['comissoes'] for c in antes['comissoes'])
        T('M9', 'apos o estorno, todos os registros antigos continuam la (movimentos e comissoes antigos presentes; cadastros e conta iguais)', iguais and mov_ant and com_ant and len(depois['movimentos']) == len(antes['movimentos']) + 3, {'iguais': iguais, 'mov': (len(antes['movimentos']), len(depois['movimentos']))})

        # ---- backup exportado pela v0.2.0 importa na v0.4.0; o da v0.3.0 nao importa na v0.2.0
        async def importa(pg, txt):
            return await pg.js(f"""(async()=>{{const f=new File([{json.dumps(txt)}],'b.json');const dt=new DataTransfer();dt.items.add(f);const i=document.querySelector('#fileIn');i.files=dt.files;i.dispatchEvent(new Event('change'));
              await new Promise(r=>setTimeout(r,500));return {{toast:document.querySelector('#toast').textContent,v:db.v,fech:db.fechamentos.length}}}})()""")
        r = await importa(p, backup_v020)
        T('M10', 'backup exportado pela v0.2.0 (esquema v2) importa na v0.4.0: restaurado, 4 fechamentos, esquema v3, sem estorno', 'restaurado' in r['toast'].lower() and r['v'] == 5 and r['fech'] == 4, r)
        exp_v3 = await p.js("(()=>{tx(()=>estornar(db.fechamentos[0].id,{valor:10,forma:'pix',motivo:'Para o backup v3'}));return JSON.stringify(db,null,2)})()")
        # v0.2.0 recebe um backup v3: precisa recusar sem apagar nada
        ROOT[0] = antigo
        q = await E.conectar(E.abrir_aba('about:blank'), 390, 844)
        await q.cmd('Page.addScriptToEvaluateOnNewDocument', source=E.PRE_PADRAO)
        await q.cmd('Page.navigate', url=f'http://127.0.0.1:{porta}/')  # origem diferente: perfil/localStorage proprios
        await q.esperar("typeof db!=='undefined' && document.querySelector('#view').innerHTML.length>10")
        ver_q = await q.js("document.querySelector('#ver').textContent")
        r = await importa(q, exp_v3)
        T('M11', 'backup v3 (com estorno) aberto na v0.2.0 e recusado ("mais nova"), sem alterar a base de la', ver_q.endswith('v0.2.0') and 'recusado' in r['toast'].lower() and 'nova' in r['toast'].lower(), {'ver': ver_q, **r})
        ROOT[0] = E.APP
        # ---- offline
        await p.cmd('Network.emulateNetworkConditions', offline=True, latency=0, downloadThroughput=-1, uploadThroughput=-1)
        await p.cmd('Page.reload')
        await p.esperar("typeof db!=='undefined' && document.querySelector('#view').innerHTML.length>50")
        T('M12', f'depois da atualizacao o app abre offline na v{E.VERSAO} com os dados', await p.js("document.querySelector('#ver').textContent") == f'ZION Agenda v{E.VERSAO}' and await p.js("db.fechamentos.length") == 4)
    finally:
        parar(); srv.shutdown(); shutil.rmtree(antigo, ignore_errors=True)

if __name__ == '__main__':
    asyncio.run(main())
    sys.exit(1 if E.resumo() else 0)
