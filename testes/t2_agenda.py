"""Agenda, cadastros, financeiro, datas, volume e layout (casos 1, 9-14, 16-19, 21, 23, 24 da secao 6). Chave nova: zion-agenda.v1."""
import asyncio, json, sys
import lib as E
from lib import T, BASE
PA = E.PORTA_APP

async def novo(base, w=390, h=844):
    p = await E.conectar(E.abrir_aba('about:blank'), w, h)
    await p.cmd('Page.addScriptToEvaluateOnNewDocument', source=E.PRE_PADRAO)
    await p.cmd('Page.navigate', url=base)
    await p.esperar("typeof db!=='undefined' && document.querySelector('#view').innerHTML.length>10")
    return p

FILL = """(vals)=>{const f=dlg.querySelector('form');for(const [k,v] of Object.entries(vals)){const el=f.elements[k];if(!el)throw new Error('sem campo '+k);el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));}return true}"""
async def dlg_submit(p, vals, extra=''):
    await p.js(f"({FILL})({json.dumps(vals)})")
    if extra: await p.js(extra)
    await p.js("dlg.querySelector('form').requestSubmit()")
    await asyncio.sleep(0.15)
    return await p.js("({open:dlg.open, err:(dlg.querySelector('.err')||{}).textContent||'', toast:document.querySelector('#toast').textContent})")

async def main():
    base = f'http://localhost:{PA}/'
    p = await novo(base)
    d = await p.js("({cli:db.clientes.length, ag:db.agendamentos.length, mov:db.movimentos.length, fech:db.fechamentos.length, prof:db.profissionais.map(x=>x.nome), me:document.querySelector('.who').textContent})")
    T('Z01', 'primeiro acesso abre vazio (sem dados ficticios)', d['cli']==0 and d['ag']==0, d)
    # --- cliente
    await p.js("db=emptyDb();save();filtroProfs=null;render()")
    await p.js("location.hash='#/clientes'"); await asyncio.sleep(0.2)
    await p.js("document.querySelector('[data-act=new-cli]').click()")
    r = await dlg_submit(p, {'nome':'Jo','tel':'(11) 91234-5678'}); T('Z02a','cliente: nome curto recusado', r['open'] and 'ao menos 3' in r['err'], r)
    r = await dlg_submit(p, {'nome':'Joana Teste','tel':'1199'}); T('Z02b','cliente: celular invalido recusado', r['open'] and 'Celular inválido' in r['err'], r)
    r = await dlg_submit(p, {'nome':'Joana Teste','tel':'(11) 98888-7777','obs':'<img src=x onerror=window.__xss=1>'}); T('Z02c','cliente valido cadastrado', not r['open'], r)
    T('Z02d','XSS em observacao nao executa', not await p.js("!!window.__xss"))
    await p.js("location.hash='#/clientes'"); await asyncio.sleep(0.2)
    await p.js("document.querySelector('[data-act=new-cli]').click()")
    r = await dlg_submit(p, {'nome':'Outra Pessoa','tel':'(11) 98888-7777'}); T('Z02e','cliente: celular duplicado recusado', r['open'] and 'já cadastrado' in r['err'], r)
    await p.js("closeDlg()")
    r = await p.js("(()=>{db.clientes.push({id:'cx',nome:'Maria Silva',tel:'(11) 97777-0000',obs:'',criadoEm:today(),aniversario:''});return db.clientes.length})()")
    # homonimo/mesmo tel formatado diferente nao testavel pela mascara
    # --- profissional + servico
    await p.js("location.hash='#/equipe'"); await asyncio.sleep(0.2)
    await p.js("document.querySelector('[data-act=new-prof]').click()")
    r = await dlg_submit(p, {'nome':'Ana Prof','comissao':'40','atende':'1'})   # v0.5.0 (RN-47): sem Area; sem servico marcado o 1o envio avisa e o 2o salva
    T('Z03a0','profissional novo sem servico: o 1o envio avisa "Sem servicos" e nao salva', r['open'] and await p.js("dlg.querySelector('#dlgAviso').textContent.includes('Sem serviços')") and await p.js("db.profissionais.length")==0, r)
    r = await dlg_submit(p, {}); T('Z03a','profissional criado', not r['open'], r)
    r = await p.js("db.profissionais.length"); 
    await p.js("location.hash='#/servicos'"); await asyncio.sleep(0.2)
    await p.js("document.querySelector('[data-act=new-serv]').click()")
    pid = await p.js("db.profissionais[0].id")
    chk = f"dlg.querySelector('input[name=profs]').checked=true"
    r = await dlg_submit(p, {'nome':'Mao simples','categoria':'Manicure','preco':'abc','duracao':'60'}, chk); T('Z03b','servico: preco texto recusado', r['open'], r)
    r = await dlg_submit(p, {'nome':'Mao simples','categoria':'Manicure','preco':'0','duracao':'60'}, chk); T('Z03c','servico: preco zero recusado', r['open'], r)
    r = await dlg_submit(p, {'nome':'Mao simples','categoria':'Manicure','preco':'1.234,50','duracao':'60'}, chk); T('Z03d','servico valido (1.234,50) criado', not r['open'], r)
    pr = await p.js("db.servicos[0].preco"); T('Z03e','preco 1.234,50 -> 1234.5', pr==1234.5, pr)
    await p.js("location.hash='#/servicos'"); await asyncio.sleep(0.2)
    await p.js("document.querySelector('[data-act=new-serv]').click()")
    r = await dlg_submit(p, {'nome':'Mao simples','categoria':'Manicure','preco':'50','duracao':'60'}, chk); T('Z03f','servico duplicado (mesmo nome+categoria) recusado', r['open'], 'aceitou duplicado', conhecido='regra omissa')
    await p.js("db.servicos.pop();save()")
    # servico 120 min p/ limites
    await p.js("db.servicos.push({id:'s120',categoria:'X',nome:'Longo',preco:100,duracao:120,profs:[db.profissionais[0].id],ativo:true});db.servicos[0].duracao=60;save()")
    # --- agendamento via UI
    amanha = await p.js("addDays(today(),1)")
    cid = await p.js("db.clientes[0].id"); pid = await p.js("db.profissionais[0].id"); sid = await p.js("db.servicos[0].id")
    async def agendar(inicio, data=None, cli=None, serv=None, extra_vals=None):
        await p.js(f"location.hash='#/agenda?d={data or amanha}'"); await asyncio.sleep(0.2)
        await p.js("document.querySelector('[data-act=new-ag]').click()")
        v = {'cliente': cli or cid, 'prof': pid, 'servico': serv or sid, 'data': data or amanha, 'inicio': str(inicio), 'status':'marcado'}
        if extra_vals: v.update(extra_vals)
        return await dlg_submit(p, v)
    n0 = await p.js("db.agendamentos.length")
    r = await agendar(600); T('Z04a','agendar 10:00 amanha', not r['open'] and await p.js("db.agendamentos.length")==n0+1, r)
    r = await agendar(630); T('Z04b','conflito de horario (10:30 dentro de 10:00-11:00) recusado', r['open'] and 'Conflito' in r['err'], r)
    r = await agendar(660); T('Z04c','encaixe colado (11:00 logo apos 10:00-11:00) aceito', not r['open'], r)
    r = await agendar(570); T('Z04d','sobreposicao de cauda (09:30-10:30) recusada', r['open'] and 'Conflito' in r['err'], r)
    await p.js("closeDlg()")
    r = await agendar(1140, serv='s120'); T('Z04e','servico 120min as 19:00 (estoura 20:00) recusado', r['open'] and 'expediente' in r['err'], r)
    await p.js("closeDlg()")
    r = await agendar(1140); T('Z04f','servico 60min as 19:00 (termina 20:00 exato) aceito', not r['open'], r)
    # conflito com cliente novo: cliente orfao
    nc = await p.js("db.clientes.length")
    await p.js(f"location.hash='#/agenda?d={amanha}'"); await asyncio.sleep(0.2)
    await p.js("document.querySelector('[data-act=new-ag]').click()")
    r = await dlg_submit(p, {'cliente':'__novo','novoNome':'Cliente Orfa','novoTel':'(11) 95555-4444','prof':pid,'servico':sid,'data':amanha,'inicio':'600','status':'marcado'})
    nc2 = await p.js("db.clientes.length"); await p.js("closeDlg()"); await p.js("save()")
    T('Z04g','conflito com cliente novo nao deve deixar cliente orfao', r['open'] and nc2==nc, f"erro={r['err']!r}; clientes {nc}->{nc2}")
    # data passada
    ontem = await p.js("addDays(today(),-1)")
    await p.js("location.hash='#/agenda'"); await asyncio.sleep(0.2)
    await p.js("document.querySelector('[data-act=new-ag]').click()")
    r = await dlg_submit(p, {'cliente':cid,'prof':pid,'servico':sid,'data':ontem,'inicio':'600','status':'marcado'}); T('Z04h','agendar em data passada e PERMITIDO (0.4.0; a tela pede confirmacao)', not r['open'] and 'Agendado' in r['toast'], r)
    await p.js("closeDlg()")
    # hoje, horario ja passado
    h = await p.js("nowMin()")
    if h > 8*60+30:
        mp = max(8*60, (h//15)*15 - 15 - 45) if h<20*60 else 8*60
        mp = (mp//15)*15
        r = await agendar(mp, data=await p.js("today()")); cf = await p.js("__confirms.filter(m=>m.includes('já passou')).length"); T('Z04i','hoje em horario ja passado: pede confirmacao', cf>=1, cf)
        await p.js("closeDlg()")
    # --- editar/remarcar
    ui = await p.js(f"(()=>{{location.hash='#/comanda/{cid}/{amanha}';render();return [...document.querySelectorAll('#view [data-act]')].map(e=>e.dataset.act)}})()")
    T('Z05a','existe acao de editar/remarcar agendamento', any('edit-ag' in a or 'remarc' in a for a in ui), f'acoes na comanda: {sorted(set(ui))}')
    # cancelar
    aid = await p.js("db.agendamentos.find(a=>a.inicio==600).id")
    await p.js(f"mudarStatus('{aid}','cancelado');save()")
    r = await agendar(600); T('Z05b','cancelado libera o horario para novo agendamento', not r['open'], r)
    await p.js("closeDlg()")
    # excluir
    n1 = await p.js("db.agendamentos.length")
    await p.js(E.PRE_PADRAO)
    await p.js(f"location.hash='#/comanda/{cid}/{amanha}';render()")
    await p.js("document.querySelector('[data-act=del-ag]').click()"); await asyncio.sleep(0.1)
    T('Z05c','excluir item da comanda', await p.js("db.agendamentos.length")==n1-1)
    # bloqueio: criar via UI?
    await p.js("location.hash='#/agenda';render()")
    T('Z05d','existe acao de criar bloqueio de agenda', await p.js("document.documentElement.innerHTML.includes('new-blk')"), 'sem botao Bloquear horario na agenda')
    # --- fechamento / comissao centavos
    await p.js("""(()=>{db.agendamentos=[];db.fechamentos=[];db.movimentos=[];db.comissoes=[];db.contaCliente=[];const pr=db.profissionais[0];pr.comissao=40;const d=today();
      for(const h of [540,600,660]) db.agendamentos.push({id:uid(),data:d,clienteId:db.clientes[0].id,profId:pr.id,servicoId:db.servicos[0].id,inicio:h,duracao:30,preco:33.33,status:'marcado',obs:''});
      return 1})()""")
    f = await p.js(f"(()=>{{const f=fechar({{clienteId:db.clientes[0].id,data:today(),desconto:0,gorjeta:10,forma:'pix'}});return {{tot:f.total,gor:f.gorjeta,com:db.comissoes.map(c=>c.valor),soma:Math.round(db.comissoes.reduce((s,c)=>s+c.valor,0)*100)/100,esperado:Math.round((33.33*3*.4+10)*100)/100}}}})()")
    T('Z06a','gorjeta 10,00 em 3 itens: comissoes somam 3x33,33x40% + 10,00 (sem perder centavo)', abs(f['soma']-f['esperado'])<0.001, f)
    r = await p.js("(()=>{try{fechar({clienteId:db.clientes[0].id,data:today()});return 'ok'}catch(e){return e.message}})()"); T('Z06b','fechar comanda ja fechada recusa', 'Não há itens' in r, r)
    # --- backup
    rt = await p.js("""(async()=>{const s=JSON.stringify(db);const bak=JSON.parse(s);const file=new File([s],'b.json',{type:'application/json'});const dt=new DataTransfer();dt.items.add(file);const i=document.querySelector('#fileIn');i.files=dt.files;i.dispatchEvent(new Event('change'));await new Promise(r=>setTimeout(r,300));const canon=o=>JSON.stringify(o,(k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.entries(v).sort()):v);return {igual:canon(db)===canon(JSON.parse(s)),toast:document.querySelector('#toast').textContent}})()""")
    T('Z07a','restaurar backup exportado devolve exatamente a base', rt['igual'], rt)
    async def importa(obj):
        return await p.js(f"""(async()=>{{const s={json.dumps(json.dumps(obj))};const file=new File([s],'b.json');const dt=new DataTransfer();dt.items.add(file);const i=document.querySelector('#fileIn');i.files=dt.files;i.dispatchEvent(new Event('change'));await new Promise(r=>setTimeout(r,300));return {{toast:document.querySelector('#toast').textContent,hasProf:Array.isArray(db.profissionais)}}}})()""")
    bak = json.loads(await p.js("JSON.stringify(db)"))
    r = await importa({'v':1,'agendamentos':[]}); T('Z07b','backup parcial ({v:1,agendamentos:[]}) deve ser recusado', 'recusado' in r['toast'].lower() or 'inválido' in r['toast'].lower(), r)
    # recuperacao: o que ficou persistido
    ls = await p.js("localStorage.getItem('zion-agenda.v1').slice(0,80)")
    await p.cmd('Page.reload')
    try: await p.esperar("typeof db!=='undefined' && Array.isArray(db.profissionais) && document.querySelector('#view').innerHTML.length>10", 20)  # espera de estado (nao de tempo): o boot carrega ~140 modulos
    except Exception: pass  # se nao abrir, a asserção abaixo registra a falha
    st = await p.js("(()=>{try{return {v:document.querySelector('#view').innerHTML.length, dbp:typeof db, prof:Array.isArray(db&&db.profissionais)}}catch(e){return 'erro '+e.message}})()")
    T('Z07c','apos backup parcial o app ainda abre depois de F5', isinstance(st,dict) and st.get('prof') is True, st)
    # restaura base boa via localStorage p/ proximos testes
    await p.js(f"localStorage.setItem('zion-agenda.v1', {json.dumps(json.dumps(bak))})"); await p.cmd('Page.reload'); await asyncio.sleep(1)
    # --- JSON corrompido sobrescreve
    await p.js("localStorage.setItem('zion-agenda.v1','{corrompido')"); await p.cmd('Page.reload'); await asyncio.sleep(1.5)
    after = await p.js("({cli:db.clientes.length, ls:localStorage.getItem('zion-agenda.v1').length})")
    T('Z08','JSON corrompido no localStorage nao deve virar dados de exemplo e sobrescrever a chave', after['cli']==0, after)
    # --- hash malformado
    await p.js(f"localStorage.setItem('zion-agenda.v1', {json.dumps(json.dumps(bak))})"); await p.cmd('Page.reload'); await asyncio.sleep(1)
    p.erros.clear()
    await p.js("location.hash='#/cliente/%E0%A4%A'"); await asyncio.sleep(0.4)
    T('Z09a','hash com % invalido nao gera excecao', not any('URI' in (e or '') for e in p.erros), p.erros[:2])
    p.erros.clear()
    await p.js("location.hash='#/agenda?d=abc'"); await asyncio.sleep(0.4)
    tx = await p.js("document.querySelector('.daybar .date')?.textContent||document.querySelector('#view').textContent.slice(0,80)")
    T('Z09b','agenda com ?d=abc nao mostra NaN', 'NaN' not in tx and not p.erros, (tx, p.erros[:1]))
    await p.js("location.hash='#/agenda'")
    # --- armazenamento cheio
    await p.js("localStorage.setItem('zion-agenda.v1', %s)" % json.dumps(json.dumps(bak))); await p.cmd('Page.reload'); await asyncio.sleep(1)
    await p.js("Storage.prototype.setItem=function(){throw new DOMException('Quota','QuotaExceededError')}")
    await p.js("location.hash='#/clientes'"); await asyncio.sleep(0.2)
    await p.js("document.querySelector('[data-act=new-cli]').click()")
    r = await dlg_submit(p, {'nome':'Sem Espaco','tel':'(11) 94444-3333'})
    T('Z10a','armazenamento cheio: usuario e avisado do erro de gravacao','salvar' in r['toast'].lower(), r)
    T('Z10b','armazenamento cheio: tela nao deve anunciar "Cliente cadastrado" quando a gravacao falhou', 'cadastrado' not in r['toast'].lower(), r)
    rr = await importa(bak)
    T('Z10c','armazenamento cheio: restauracao nao anuncia sucesso se nao gravou', 'restaurado' not in rr['toast'], rr)
    # --- datas
    dd = await p.js("""({a:addDays('2026-12-31',1),b:addDays('2027-03-01',-1),c:addDays('2028-02-28',1),d:addDays('2026-01-31',30),e:addDays('2026-03-07',1),f:addDays('2026-03-08',1),g:addDays('2026-11-01',1),h:addDays('2026-10-31',1),lbl:dayLabel('2026-12-31').rest, w:dayLabel('2028-02-29').strong})""")
    esp = {'a':'2027-01-01','b':'2027-02-28','c':'2028-02-29','d':'2026-03-02','e':'2026-03-08','f':'2026-03-09','g':'2026-11-02','h':'2026-11-01'}
    T('Z11a','addDays: virada de mes/ano/bissexto', all(dd[k]==v for k,v in esp.items()), dd)
    for tz in ('America/New_York','Pacific/Auckland','America/Sao_Paulo'):
        await p.cmd('Emulation.setTimezoneOverride', timezoneId=tz)
        dd = await p.js("({e:addDays('2026-03-07',1),f:addDays('2026-03-08',1),g:addDays('2026-03-28',1),h:addDays('2026-04-04',1),i:addDays('2026-09-26',1),j:addDays('2026-09-27',1),k:addDays('2026-10-31',2)})")
        ok = dd=={'e':'2026-03-08','f':'2026-03-09','g':'2026-03-29','h':'2026-04-05','i':'2026-09-27','j':'2026-09-28','k':'2026-11-02'}
        T('Z11b-'+tz,'addDays atravessando troca de horario de verao em '+tz, ok, dd)
    await p.cmd('Emulation.setTimezoneOverride', timezoneId='America/Sao_Paulo')
    # fuso: a data de hoje depende do fuso do aparelho (viagem)
    # nowMin: relogio
    # --- volume
    t = await p.js("""(()=>{db=emptyDb();const pr={id:'p1',nome:'P1',area:'Cabelos',cor:'#333',anel:'#333',bg:'#fff',comissao:40,atende:true,ativo:true};db.profissionais.push(pr);
      db.servicos.push({id:'s1',categoria:'A',nome:'S',preco:50,duracao:30,profs:['p1'],ativo:true});
      for(let i=0;i<3000;i++)db.clientes.push({id:'c'+i,nome:'Cliente '+i,tel:'(11) 9'+String(10000000+i).slice(0,4)+'-'+String(1000+i%9000),obs:'',criadoEm:today(),aniversario:''});
      const d=today();let n=0;for(let day=-400;day<=0;day++){const dt=addDays(d,day);for(let h=480;h<1200;h+=30){db.agendamentos.push({id:'a'+(n++),data:dt,clienteId:'c'+(n%3000),profId:'p1',servicoId:'s1',inicio:h,duracao:30,preco:50,status:'pago',obs:''});}}
      let t0=performance.now();const sz=JSON.stringify(db).length;save();const tSave=performance.now()-t0;
      t0=performance.now();location.hash='#/clientes';render();const tCli=performance.now()-t0;
      t0=performance.now();location.hash='#/agenda';render();const tAg=performance.now()-t0;
      t0=performance.now();try{criarAgendamento({data:addDays(d,1),clienteId:'c1',profId:'p1',servicoId:'s1',inicio:600})}catch(e){}const tCr=performance.now()-t0;
      return {ag:db.agendamentos.length,kb:Math.round(sz/1024),saveMs:Math.round(tSave),cliMs:Math.round(tCli),agMs:Math.round(tAg),criarMs:Math.round(tCr), saved:!!localStorage.getItem('zion-agenda.v1')}})()""")
    T('Z12a','volume 3000 clientes + ~12 mil agendamentos: render clientes < 1s e agenda < 300ms', t['cliMs']<1000 and t['agMs']<300, t)
    # --- layout 320
    await p.cmd('Emulation.setDeviceMetricsOverride', width=320, height=640, deviceScaleFactor=1, mobile=True)
    await p.js("db=emptyDb();seed();render()")
    for rota in ('agenda','comandas','caixa','clientes','equipe','servicos'):
        await p.js(f"location.hash='#/{rota}'"); await asyncio.sleep(0.3)
        sw = await p.js("document.documentElement.scrollWidth")
        T('Z13-'+rota,f'320px sem rolagem horizontal da pagina em {rota}', sw<=320, sw)

if __name__ == '__main__':
    asyncio.run(main())
    sys.exit(1 if E.resumo() else 0)
