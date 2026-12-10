"""Dados, seguranca e persistencia (B-01..B-13, S-01, S-02, S-04, T-04, N-01, N-03). Casos 1-8, 15, 17, 18, 20-22 da secao 6."""
import asyncio, json, sys
import lib as E
from lib import T, BASE

PRE = E.PRE_PADRAO + """window.__csp=[];
document.addEventListener('securitypolicyviolation',e=>window.__csp.push(e.violatedDirective+':'+e.blockedURI));
try{const _p=navigator.storage&&navigator.storage.persist;if(_p){navigator.storage.persist=function(){window.__persist=(window.__persist||0)+1;return _p.call(this)}}}catch(e){}"""

async def abrir(url=BASE, pre=''):
    p = await E.conectar(E.abrir_aba('about:blank'), 390, 844)
    await p.cmd('Page.addScriptToEvaluateOnNewDocument', source=PRE + pre)
    await p.cmd('Page.navigate', url=url)
    await p.esperar("typeof db!=='undefined' && document.querySelector('#view').innerHTML.length>10")
    return p
async def recarregar(p, url=None):
    if url: await p.cmd('Page.navigate', url=url)
    else: await p.cmd('Page.reload')
    await asyncio.sleep(0.8)
    await p.esperar("typeof db!=='undefined' && document.querySelector('#view').innerHTML.length>10")

SEED_COM_DADOS = "(()=>{seed();save();filtroProfs=null;render();return db.clientes.length})()"

async def main():
    p = await abrir()
    # ---- B-01 / N-01 / B-13: primeira abertura
    r = await p.js("({cli:db.clientes.length,ag:db.agendamentos.length,prof:db.profissionais.length,v:db.v,ver:document.querySelector('#ver').textContent,side:document.querySelector('.side').textContent,reset:!!document.querySelector('[data-act=reset]'),meta:!!document.querySelector('meta[http-equiv=Content-Security-Policy]'),ls:Object.keys(localStorage)})")
    T('B-01', 'primeira abertura vazia, sem seed, sem Patricia', r['cli']==0 and r['ag']==0 and r['prof']==0 and 'Patrícia' not in r['side'] and 'Gerência' not in r['side'], r)
    T('B-02', 'menu sem "Dados de exemplo" / reset', not r['reset'] and 'exemplo' not in r['side'].lower(), r)
    T('B-13a', f'rodape = v{E.VERSAO} e esquema v5', r['ver']==f'ZION Agenda v{E.VERSAO}' and r['v']==5, r)
    T('N-01a', 'nome do estabelecimento ZION no menu', 'ZION' in r['side'], r['side'][:120])
    T('T-04a', 'primeira abertura nao grava a chave antiga', 'studioAgenda.v1' not in r['ls'], r['ls'])
    T('T-04b', 'navigator.storage.persist() chamado', await p.js("window.__persist||0")>=1)
    # agenda vazia: orienta
    txt = await p.js("document.querySelector('#view').textContent")
    # ---- demo
    await recarregar(p, BASE + '?demo=1'); await asyncio.sleep(0.5)
    r = await p.js("({cli:db.clientes.length,url:location.href,bak:localStorage.getItem('zion-agenda.bak')!==null,conf:__confirms})")
    T('B-02b', '?demo=1 em base vazia carrega exemplo sem pedir confirmacao e limpa o parametro', r['cli']==15 and 'demo=1' not in r['url'] and not r['conf'], r)
    await p.js("db.clientes.find(c=>c.id==='c1').nome='Cliente Real'; save()")
    await recarregar(p, BASE + '?demo=1'); await asyncio.sleep(0.5)
    r = await p.js("({conf:__confirms.filter(m=>m.includes('DEMONSTRA')).length,bak:JSON.parse(localStorage.getItem('zion-agenda.bak')),nome:db.clientes.find(c=>c.id==='c1').nome})")
    T('B-02c', '?demo=1 com dados pede confirmacao e guarda copia automatica antes', r['conf']==1 and 'Cliente Real' in r['bak']['dados'] and r['bak']['motivo']=='antes-da-demo' and r['nome']!='Cliente Real', {k:(v if k!='bak' else r['bak']['motivo']) for k,v in r.items()})
    # ---- CSP: percorre telas e dialogos sem violacao
    await p.js("window.__csp.length=0")
    for rota in ['agenda','comandas','caixa','clientes','equipe','servicos']:
        await p.js(f"location.hash='#/{rota}'"); await asyncio.sleep(0.2)
    await p.js("location.hash='#/cliente/c1?tab=conta'"); await asyncio.sleep(0.2)
    await p.js("dlgCliente('c1');closeDlg();dlgProf('p1');closeDlg();dlgServ('s1');closeDlg();dlgConfig();closeDlg();dlgMov(today());closeDlg();dlgAgendamento({});closeDlg()")
    csp = await p.js("window.__csp")
    T('B-12a', 'CSP ativa sem violacoes ao percorrer telas e dialogos', csp==[], csp)
    ext = await p.js("performance.getEntriesByType('resource').map(r=>r.name).filter(n=>!n.startsWith(location.origin))")
    fnt = await p.js("performance.getEntriesByType('resource').map(r=>r.name).filter(n=>n.includes('woff2'))")
    T('B-12b', 'sem requisicao externa e fonte local carregada', ext==[] and any('fonts/nunito-sans-latin.woff2' in n for n in fnt), (ext, fnt))
    T('B-12c', 'Nunito Sans disponivel (document.fonts)', await p.js("document.fonts.check('16px \"Nunito Sans\"')"))
    inline = await p.js("({scripts:[...document.scripts].filter(s=>!s.src).length, styleTags:document.querySelectorAll('style').length})")
    T('B-12d', 'sem script/style inline no HTML', inline=={'scripts':0,'styleTags':0}, inline)

    # ---- S-01: XSS por rota
    await p.js("window.__x=0")
    payloads = ['#/agenda?d=%22%3E%3Cimg%20src=x%20onerror=window.__x=1%3E', '#/comandas?d=%22%3E%3Csvg%20onload=window.__x=1%3E',
      '#/caixa?d=%22%20onfocus=%22window.__x=1', '#/comanda/%22%3E%3Cimg%20src=x%20onerror=window.__x=1%3E/%22%3E%3Cimg%20src=x%20onerror=window.__x=1%3E',
      '#/fechamento/c1/%22%3E%3Cimg%20src=x%20onerror=window.__x=1%3E', '#/cliente/%22%3E%3Cimg%20src=x%20onerror=window.__x=1%3E',
      '#/profissional/%22%3E%3Cimg%20src=x%20onerror=window.__x=1%3E', '#/constructor', '#/__proto__', '#/toString', '#/cliente/%E0%A4%A', '#/agenda?d=abc', '#/agenda?d=2026-13-45']
    bad = []
    for h in payloads:
        await p.js(f"location.hash={json.dumps(h)}"); await asyncio.sleep(0.25)
        s = await p.js("({img:document.querySelectorAll('#view img, #acts img, #back img, #view svg[onload], #detail img').length, on:[...document.querySelectorAll('*')].some(e=>[...e.attributes].some(a=>/^on/i.test(a.name))), x:window.__x, nan:document.body.textContent.includes('NaN'), und:document.querySelector('#view').textContent.includes('undefined'), len:document.querySelector('#view').innerHTML.length})")
        if s['img'] or s['on'] or s['x'] or s['nan'] or s['und'] or s['len']<20: bad.append((h, s))
    T('S-01', 'parametro d / ids na rota: sem injecao, sem NaN, datas invalidas caem em hoje', not bad, bad[:3])
    ver = await p.js("(()=>{location.hash='#/agenda?d=abc';return new Promise(r=>setTimeout(()=>r([document.querySelector('.daybar .date').textContent, today()]),300))})()")
    T('B-10', '?d=abc mostra hoje', ver[0].startswith('Hoje'), ver)

    # ---- S-02: dados com payload no db (sem passar pela validacao) nao viram HTML
    mut = """(()=>{
      const P='"><img src=x onerror=window.__x=1>', Q='" onmouseover="window.__x=1" x="';
      const idk=new Set(['id','clienteId','profId','servicoId','fechamentoId']);
      const mapId=v=>v==null?v:v+P;
      const walk=(o,key)=>{ if(Array.isArray(o)) return o.map(x=>(key==='itens'||key==='profs')?mapId(x):walk(x,key));
        if(o&&typeof o==='object'){const r={};for(const k of Object.keys(o)){const v=o[k];
          if(idk.has(k)) r[k]=mapId(v);
          else if(k==='cor'||k==='anel'||k==='bg') r[k]='red;'+Q;
          else if(k==='hora'||k==='numero'||k==='forma'||k==='cat'||k==='por'||k==='ref'||k==='cliente'||k==='titulo'||k==='desc'||k==='motivo'||k==='nome'||k==='obs'||k==='tel'||k==='area'||k==='categoria') r[k]=(typeof v==='string')?v+P:v;
          else r[k]=walk(v,k);}return r;} return o;};
      const novo=walk(JSON.parse(JSON.stringify(db)),'');
      db=novo; filtroProfs=null; return 1})()"""
    await p.js(mut)
    bad = []
    d0 = await p.js("today()")
    cid = await p.js("db.agendamentos.find(a=>a.data===today()).clienteId"); pid = await p.js("db.profissionais[0].id")
    rotas = [f'#/agenda?d={d0}', f'#/agenda?d={await p.js("addDays(today(),1)")}', f'#/comandas?d={d0}', f'#/caixa?d={d0}', '#/clientes', '#/equipe', '#/servicos']
    for tab in ['geral','agendamentos','conta','fechamentos']: rotas.append(f'#/cliente/{cid}?tab={tab}')
    rotas += [f'#/profissional/{pid}', f'#/comanda/{cid}/{d0}', f'#/fechamento/{cid}/{d0}']
    for h in rotas:
        await p.js(f"location.hash={json.dumps(h)}"); await asyncio.sleep(0.25)
        s = await p.js("({img:document.querySelectorAll('img').length,on:[...document.querySelectorAll('*')].filter(e=>[...e.attributes].some(a=>/^on/i.test(a.name))).length,x:window.__x,len:document.querySelector('#view').innerHTML.length})")
        if s['img'] or s['on'] or s['x'] or s['len']<20: bad.append((h[:60], s))
    for fn in ["dlgCliente(db.clientes[0].id)", "dlgProf(db.profissionais[0].id)", "dlgServ(db.servicos[0].id)", "dlgAgendamento({})", "dlgStatus(db.agendamentos[0].id)", "dlgMov(today())", "dlgConfig()", "dlgValor('t','l','x','data-id=\"a\"',true)"]:
        await p.js(f"{fn}"); await asyncio.sleep(0.1)
        s = await p.js("({img:document.querySelectorAll('img').length,on:[...document.querySelectorAll('*')].filter(e=>[...e.attributes].some(a=>/^on/i.test(a.name))).length,x:window.__x})")
        await p.js("closeDlg()")
        if s['img'] or s['on'] or s['x']: bad.append((fn, s))
    ctrl = await p.js("(()=>{location.hash='#/clientes';render();return document.querySelector('#view').innerHTML.includes('&lt;img src=x onerror')})()")
    T('S-02-ctrl', 'controle: o payload aparece escapado no HTML (o teste exercita o caminho)', ctrl)
    T('S-02a', 'todos os campos com payload (cor, id, hora, numero, forma...) renderizam sem injetar elemento/handler', not bad, bad[:3])

    # ---- S-02b/B-04/S-04: validacao do backup importado
    await p.js("seed();save();filtroProfs=null;location.hash='#/agenda';render()")
    base = json.loads(await p.js("JSON.stringify(db)"))
    async def importa(obj, raw=None):
        txt = raw if raw is not None else json.dumps(obj)
        antes = await p.js("localStorage.getItem('zion-agenda.v1')")
        r = await p.js(f"""(async()=>{{const s={json.dumps(txt)};__confirms.length=0;const file=new File([s],'b.json');const dt=new DataTransfer();dt.items.add(file);const i=document.querySelector('#fileIn');i.files=dt.files;i.dispatchEvent(new Event('change'));await new Promise(r=>setTimeout(r,400));return {{toast:document.querySelector('#toast').textContent,confirms:__confirms.length,same:localStorage.getItem('zion-agenda.v1')==={json.dumps(antes)}}}}})()""")
        return r
    import copy
    def mut(f):
        o = copy.deepcopy(base); f(o); return o
    casos = {
      'parcial {v:1,agendamentos:[]}': {'v':1,'agendamentos':[]},
      'cor com injecao': mut(lambda o: o['profissionais'][0].__setitem__('cor','red" onmouseover="x')),
      'bg invalido': mut(lambda o: o['profissionais'][0].__setitem__('bg','#12')),
      'id com aspas': mut(lambda o: o['clientes'][0].__setitem__('id','a"b')),
      'hora invalida': mut(lambda o: o['movimentos'][0].__setitem__('hora','<b>')),
      'numero string em campo numerico': mut(lambda o: o['servicos'][0].__setitem__('preco','50')),
      'status desconhecido': mut(lambda o: o['agendamentos'][0].__setitem__('status','hacked')),
      'ref inexistente': mut(lambda o: o['agendamentos'][0].__setitem__('clienteId','zzz')),
      'versao futura': mut(lambda o: o.__setitem__('v',99)),
      'sem versao': mut(lambda o: o.pop('v')),
    }
    for nome, obj in casos.items():
        r = await importa(obj)
        T('S-04/'+nome, 'backup recusado sem tocar na base', 'recusado' in r['toast'].lower() and r['same'] and r['confirms']==0, r)
    r = await importa(None, raw='{"v":2,"seq":0,"profissionais":[],"servicos":[],"clientes":[],"agendamentos":[],"__proto__":{"x":1}}'); T('S-02b/proto', '__proto__ no JSON recusado', 'recusado' in r['toast'].lower() and r['same'], r)
    r = await importa(None, raw='{"v":2,"seq":0,"profissionais":[],"servicos":[],"clientes":[],"agendamentos":[{"constructor":{"prototype":1}}]}'); T('S-02b/ctor', 'constructor no JSON recusado', 'recusado' in r['toast'].lower() and r['same'], r)
    r = await importa(None, raw='nao eh json'); T('S-04/naojson', 'texto que nao e JSON recusado', 'inválido' in r['toast'].lower() or 'recusado' in r['toast'].lower(), r)
    # valido (v1 antigo) -> migra para v2, confirma, faz copia automatica
    v1 = copy.deepcopy(base); v1['v']=1; v1.pop('config',None); v1['clientes'][0]['nome']='Restaurada Silva'
    await p.js("localStorage.removeItem('zion-agenda.bak')")
    r = await importa(v1)
    st = await p.js("({v:db.v,n:db.clientes[0].nome,cfg:db.config,conf:__confirms.length,bak:JSON.parse(localStorage.getItem('zion-agenda.bak')||'null'),ls:JSON.parse(localStorage.getItem('zion-agenda.v1')).v})")
    T('S-04/ok', 'backup v1 valido restaura, migra p/ v5, pede confirmacao e guarda copia da base anterior', 'restaurado' in r['toast'].lower() and st['v']==5 and st['n']=='Restaurada Silva' and st['conf']==1 and st['bak'] and st['bak']['motivo']=='antes-de-restaurar' and st['ls']==5, (r, st['conf'], st['v']))
    # render falha -> reverte
    ok_antes = await p.js("JSON.stringify(db)")
    await p.js("window.__r=render;window.render=function(){throw new Error('boom')}")
    r = await importa(base)
    await p.js("window.render=window.__r")
    dep = await p.js("JSON.stringify(db)")
    T('B-04b', 'se o render falhar apos restaurar, a base anterior e revertida', 'não pôde ser exibido' in r['toast'] and dep==ok_antes and r['toast'], (r, dep==ok_antes))
    # quota: nao anuncia sucesso
    ok_antes = await p.js("JSON.stringify(db)")
    await p.js("window.__si=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw new DOMException('q','QuotaExceededError')}")
    r = await importa(base)
    await p.js("Storage.prototype.setItem=window.__si")
    T('B-06b', 'restaurar com disco cheio nao anuncia sucesso e mantem a base', 'restaurado' not in r['toast'].lower() and await p.js("JSON.stringify(db)")==ok_antes, r)

    # ---- B-06: falha de gravacao: banner fixo, tx reverte
    await p.js("window.__si=Storage.prototype.setItem;Storage.prototype.setItem=function(k){if(k==='zion-agenda.v1')throw new DOMException('q','QuotaExceededError');return window.__si.apply(this,arguments)}")
    n0 = await p.js("db.clientes.length")
    await p.js("location.hash='#/clientes'"); await asyncio.sleep(0.2)
    await p.js("document.querySelector('[data-act=new-cli]').click()")
    await p.js("""(()=>{const f=dlg.querySelector('form');f.elements.nome.value='Fulana Teste';f.elements.tel.value='(11) 93333-2222';f.requestSubmit()})()""")
    await asyncio.sleep(0.2)
    r = await p.js("({n:db.clientes.length,banner:document.querySelector('#alertas .alerta.erro')?.textContent||'',toast:document.querySelector('#toast').textContent,open:dlg.open,err:dlg.querySelector('.err')?.textContent})")
    T('B-06c', 'falha ao gravar: alteracao revertida, banner fixo, sem toast de sucesso', r['n']==n0 and 'Não foi possível salvar' in r['banner'] and 'cadastrado' not in r['toast'].lower() and r['open'], r)
    await p.js("closeDlg();Storage.prototype.setItem=window.__si")
    await p.js("save()")
    T('B-06d', 'banner some quando a gravacao volta a funcionar', await p.js("!document.querySelector('#alertas .alerta.erro')"))

    # ---- B-03: leitura corrompida nao semeia
    for rot, raw in [('texto corrompido', '{corrompido'), ('JSON de outro formato', '{"v":1,"agendamentos":[]}'), ('esquema invalido', json.dumps({**base, 'profissionais':[{'id':'p1'}]}))]:
        await p.js("Object.keys(localStorage).filter(k=>k.startsWith('zion-agenda.corrompido')).forEach(k=>localStorage.removeItem(k))")
        await p.js(f"localStorage.setItem('zion-agenda.v1',{json.dumps(raw)})")
        await recarregar(p)
        r = await p.js("({locked:!!locked,cli:db.clientes.length,key:localStorage.getItem('zion-agenda.v1'),resg:Object.keys(localStorage).filter(k=>k.startsWith('zion-agenda.corrompido')).map(k=>localStorage.getItem(k)),view:document.querySelector('#view').textContent,save:save(),acts:[...document.querySelectorAll('[data-act=rescue-export]')].length})")
        T('B-03/'+rot, 'nao semeia, preserva o bruto (chave original + resgate), avisa e bloqueia gravacao', r['locked'] and r['cli']==0 and r['key']==raw and r['resg']==[raw] and 'não puderam ser lidos' in r['view'] and r['save'] is False and r['acts']==1, r)
    # tx bloqueada
    r = await p.js("(()=>{try{tx(()=>db.clientes.push({id:'zz'}));return 'gravou'}catch(e){return e.message}})()")
    T('B-03b', 'em recuperacao nenhuma gravacao e aceita', 'gravou' != r and await p.js("localStorage.getItem('zion-agenda.v1')")==json.dumps({**base, 'profissionais':[{'id':'p1'}]}), r)
    # importar backup bom a partir da recuperacao
    r = await importa(base)
    st = await p.js("({locked:!!locked,cli:db.clientes.length,resg:Object.keys(localStorage).filter(k=>k.startsWith('zion-agenda.corrompido')).length})")
    T('B-03c', 'importar backup valido na recuperacao destrava e mantem o resgate', st['locked'] is False and st['cli']==15 and st['resg']==1, (r, st))
    # comecar vazio
    await p.js("localStorage.setItem('zion-agenda.v1','{x')"); await recarregar(p)
    await p.js("document.querySelector('[data-act=rescue-empty]').click()"); await asyncio.sleep(0.3)
    st = await p.js("({locked:!!locked,key:JSON.parse(localStorage.getItem('zion-agenda.v1')).clientes.length,resg:Object.keys(localStorage).filter(k=>k.startsWith('zion-agenda.corrompido')).map(k=>localStorage.getItem(k))})")
    T('B-03d', 'comecar vazio exige confirmacao, grava base vazia e o original continua guardado', st['locked'] is False and st['key']==0 and '{x' in st['resg'], st)
    # storage bloqueado
    p2 = await abrir(BASE, pre="Storage.prototype.getItem=function(){throw new DOMException('blocked','SecurityError')};")
    r = await p2.js("({locked:!!locked,m:locked&&locked.motivo,view:document.querySelector('#view').textContent.slice(0,60),cli:db.clientes.length})")
    T('B-03e', 'localStorage inacessivel: bloqueia, sem seed e sem gravar', r['locked'] and r['m']=='storage' and r['cli']==0 and 'Armazenamento indisponível' in r['view'], r)

    # ---- T-04: migracao de chave
    await p.js("Object.keys(localStorage).forEach(k=>localStorage.removeItem(k))")
    antigo = copy.deepcopy(base); antigo['v']=1; antigo.pop('config',None); antigo['clientes'][0]['nome']='Da Chave Antiga'
    await p.js(f"localStorage.setItem('studioAgenda.v1',{json.dumps(json.dumps(antigo))})")
    await recarregar(p)
    st = await p.js("({keys:Object.keys(localStorage).sort(),nome:db.clientes[0].nome,v:JSON.parse(localStorage.getItem('zion-agenda.v1')).v,bak:JSON.parse(localStorage.getItem('zion-agenda.bak')||'null')?.motivo})")
    T('T-04c', 'migra studioAgenda.v1 -> zion-agenda.v1 (esquema v5), remove a antiga so depois e guarda copia', 'studioAgenda.v1' not in st['keys'] and 'zion-agenda.v1' in st['keys'] and st['nome']=='Da Chave Antiga' and st['v']==5 and st['bak']=='migracao-chave-antiga', st)
    # antiga invalida: nao remove
    await p.js("Object.keys(localStorage).forEach(k=>localStorage.removeItem(k));localStorage.setItem('studioAgenda.v1','{lixo')")
    await recarregar(p)
    st = await p.js("({locked:!!locked,old:localStorage.getItem('studioAgenda.v1'),nw:localStorage.getItem('zion-agenda.v1')})")
    T('T-04d', 'chave antiga ilegivel: nao migra, nao apaga, entra em recuperacao', st['locked'] and st['old']=='{lixo' and st['nw'] is None, st)
    # as duas existem: a nova vence, a antiga fica
    await p.js("Object.keys(localStorage).forEach(k=>localStorage.removeItem(k))")
    await p.js(f"localStorage.setItem('studioAgenda.v1',{json.dumps(json.dumps(antigo))});localStorage.setItem('zion-agenda.v1',{json.dumps(json.dumps(base))})")
    await recarregar(p)
    st = await p.js("({n:db.clientes[0].nome,old:localStorage.getItem('studioAgenda.v1')!==null})")
    T('T-04e', 'se as duas chaves existem, a nova vence e a antiga nao e tocada', st['n']!='Da Chave Antiga' and st['old'], st)

    # ---- B-09 / dinheiro
    await p.js("Object.keys(localStorage).forEach(k=>localStorage.removeItem(k));")
    await recarregar(p)
    r = await p.js("""(()=>{db=emptyDb();db.config.usuario='';db.profissionais.push({id:'p',nome:'P',area:'A',cor:'#333333',anel:'#333333',bg:'#ffffff',comissao:40,atende:true,ativo:true});
      db.servicos.push({id:'s',categoria:'c',nome:'S',preco:33.33,duracao:30,profs:['p'],ativo:true});db.clientes.push({id:'c',nome:'Cli',tel:'(11) 91111-1111',obs:'',criadoEm:today()});
      const out={};
      const mk=(n,preco)=>{db.agendamentos=db.agendamentos.filter(a=>a.fechamentoId);for(let i=0;i<n;i++)db.agendamentos.push({id:uid(),data:today(),clienteId:'c',profId:'p',servicoId:'s',inicio:480+i*30,duracao:30,preco,status:'marcado',obs:'',fechamentoId:null})};
      mk(3,33.33);const f=fechar({clienteId:'c',data:today(),gorjeta:10,forma:'pix'});out.a=[db.comissoes.map(c=>c.valor),saldoProf('p'),f.total];
      db.comissoes=[];db.profissionais[0].comissao=0;db.agendamentos=[];mk(3,33.33);db.agendamentos.forEach(a=>{a.data=addDays(today(),1)});fechar({clienteId:'c',data:addDays(today(),1),gorjeta:10,forma:'pix'});out.b=[db.comissoes.map(c=>c.valor),saldoProf('p')];
      out.c=[somaC([0.1,0.2],x=>x),saldoCliente('c')];
      // propriedade: soma das comissoes == round(soma exata) + gorjeta, em centavos
      let falhas=0;for(let t=0;t<400;t++){db.comissoes=[];db.agendamentos=[];db.fechamentos=[];const d=addDays(today(),2+t);const n=1+Math.floor(Math.random()*5);db.profissionais[0].comissao=[0,10,33,40,42.5,50][t%6];
        let sub=0;for(let i=0;i<n;i++){const pr=Math.round((5+Math.random()*300)*100)/100;sub+=Math.round(pr*100);db.agendamentos.push({id:uid(),data:d,clienteId:'c',profId:'p',servicoId:'s',inicio:480+i*30,duracao:30,preco:pr,status:'marcado',obs:'',fechamentoId:null})}
        const desc=Math.floor(Math.random()*Math.min(sub,5000))/100, g=Math.floor(Math.random()*3000)/100;
        const f=fechar({clienteId:'c',data:d,desconto:desc,gorjeta:g,forma:'pix'});
        const somaC2=db.comissoes.reduce((s,c)=>s+Math.round(c.valor*100),0);
        const exato=(sub-Math.round(desc*100))*db.profissionais[0].comissao/100; const esp=Math.round(exato+1e-9)+Math.round(g*100);
        if(Math.abs(somaC2-esp)>1 || Math.round(f.total*100)!==sub-Math.round(desc*100)+Math.round(g*100)) falhas++;}
      out.falhas=falhas;return out})()""")
    T('B-09a', '3x33,33 @40% + gorjeta 10,00: comissoes somam 50,00 (resto no ultimo item)', abs(r['a'][1]-50)<1e-9 and r['a'][2]==109.99 and r['a'][0][2]>=r['a'][0][0], r['a'])
    T('B-09b', 'gorjeta 10,00 em 3 itens (comissao 0): 3,33 + 3,33 + 3,34', r['b'][0]==[3.33,3.33,3.34] and abs(r['b'][1]-10)<1e-9, r['b'])
    T('T-xx', 'soma em centavos inteiros (0,1+0,2 = 0,30) e propriedade em 400 fechamentos aleatorios', r['c'][0]==30 and r['falhas']==0, r)

    # ---- N-01 / config / autor
    await p.js("location.hash='#/caixa'"); await asyncio.sleep(0.2)
    await p.js("document.querySelector('[data-act=new-mov]').click()")
    await p.js("""(()=>{const f=dlg.querySelector('form');f.elements.titulo.value='Compra teste';f.elements.valor.value='10,00';f.requestSubmit()})()""")
    await asyncio.sleep(0.2)
    d1 = await p.js("db.movimentos.at(-1).desc")
    await p.js("document.querySelector('[data-act=config]').click()")
    await p.js("""(()=>{const f=dlg.querySelector('form');f.elements.estabelecimento.value='ZION Studio';f.elements.usuario.value='Fabiane';f.requestSubmit()})()""")
    await asyncio.sleep(0.2)
    await p.js("document.querySelector('[data-act=new-mov]').click()")
    await p.js("""(()=>{const f=dlg.querySelector('form');f.elements.titulo.value='Compra dois';f.elements.valor.value='5,00';f.requestSubmit()})()""")
    await asyncio.sleep(0.2)
    r = await p.js("({d2:db.movimentos.at(-1).desc,side:document.querySelector('#studioNome').textContent,who:document.querySelector('#whoNome').textContent,cfg:JSON.parse(localStorage.getItem('zion-agenda.v1')).config})")
    T('N-01b', 'identificacao editavel: "Por:" usa o estabelecimento (vazio) ou o nome de quem usa', d1=='Por: ZION' and r['d2']=='Por: Fabiane' and r['side']=='ZION Studio' and r['who']=='Fabiane' and r['cfg']['usuario']=='Fabiane', (d1, r))

    # ---- N-03 lembrete de backup
    async def lembrete(meta, dados=True):
        await p.js(f"localStorage.setItem('zion-agenda.meta',{json.dumps(json.dumps(meta))});{'seed();save();' if dados else 'db=emptyDb();save();'}lembreteAdiado=false;location.hash='#/agenda';render()")
        await asyncio.sleep(0.2)
        return await p.js("document.querySelector('#alertas').textContent")
    a = await lembrete({'since':'2020-01-01'}); T('N-03a', 'sem backup ha mais de 7 dias: mostra lembrete', 'backup' in a.lower() and 'Exportar' in a, a)
    d8 = await p.js("addDays(today(),-8)"); d6 = await p.js("addDays(today(),-6)")
    a = await lembrete({'since':'2020-01-01','lastBackup':d6+'T10:00:00.000Z'}); T('N-03b', 'backup ha 6 dias: sem lembrete', a=='', a)
    a = await lembrete({'since':'2020-01-01','lastBackup':d8+'T10:00:00.000Z'}); T('N-03c', 'backup ha 8 dias: lembrete', 'backup' in a.lower(), a)
    a = await lembrete({'since':'2020-01-01'}, dados=False); T('N-03d', 'base vazia: sem lembrete', a=='', a)
    await lembrete({'since':'2020-01-01'})
    await p.js("document.querySelector('#alertas [data-act=export]').click()"); await asyncio.sleep(0.3)
    r = await p.js("({alert:document.querySelector('#alertas').textContent,lb:JSON.parse(localStorage.getItem('zion-agenda.meta')).lastBackup})")
    T('N-03e', 'exportar pelo aviso registra o backup e some com o aviso', r['alert']=='' and r['lb'], r)

    # ---- B-07 via UI ja coberto em Z04g; B-11 aqui
    await p.js("db=emptyDb();seed();save();")
    r = await p.js("""(async()=>{const hoje=today();const c=db.clientes[5].id;__confirms.length=0;
       const ini=Math.max(480,Math.floor(nowMin()/15)*15-15);if(nowMin()<495) return 'cedo';
       dlgAgendamento({d:hoje});const f=dlg.querySelector('form');f.elements.cliente.value=c;f.elements.prof.value='p2';f.elements.prof.dispatchEvent(new Event('change',{bubbles:true}));
       f.elements.servico.value='s1';f.elements.data.value=hoje;f.elements.inicio.value=String(480);f.requestSubmit();
       await new Promise(r=>setTimeout(r,300));  /* dlgConfirmar e assincrono (0.12.0) */
       return {conf:__confirms.filter(m=>m.includes('já passou')).length}})()""")
    T('B-11', 'agendar hoje em horario passado pede confirmacao', r=='cedo' or r['conf']==1, r)


if __name__ == '__main__':
    asyncio.run(main())
    sys.exit(1 if E.resumo() else 0)
