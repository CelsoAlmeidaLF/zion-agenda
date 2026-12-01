"""Reteste adversarial (v0.3.0 corrigida): (1) revisao `rev` entre abas nao pode dar falso positivo com uma aba so
(gravar, F5, importar backup, comecar vazio, demo, migracoes) nem atrapalhar abas legitimas; (2) o parseMoney estrito
nos campos de dinheiro (fechamento, desconto, gorjeta, servico, lancamento, caixa inicial, credito, estorno)."""
import asyncio, json, sys, time
import lib as E
from lib import T
PA = E.PORTA_APP
BASE = f'http://localhost:{PA}/'
CONF = "window.__confirms=[];window.confirm=m=>{window.__confirms.push(m);return true}"

async def aba(url=BASE, w=390, h=844):
    p = await E.conectar(E.abrir_aba('about:blank'), w, h)
    await p.cmd('Page.addScriptToEvaluateOnNewDocument', source=CONF)
    await p.cmd('Page.navigate', url=url)
    await p.esperar("typeof db!=='undefined' && document.querySelector('#view').innerHTML.length>10")
    return p

async def reabrir(p, url=BASE):
    await p.cmd('Page.navigate', url=url)
    await p.esperar("typeof db!=='undefined' && document.querySelector('#view').innerHTML.length>10")

ESC = "(n)=>{try{tx(()=>db.movimentos.push({id:'m'+n+'_'+Date.now(),data:today(),hora:'10:00',tipo:'entrada',cat:'Entrada',titulo:'Lanc '+n,desc:'',valor:1,forma:'pix'}));return 'ok'}catch(e){return e.message}}"
RAW = "(()=>{const r=JSON.parse(localStorage.getItem('zion-agenda.v1'));return {rev:r.rev,v:r.v,nmov:r.movimentos.length}})()"
AVISO = "Os dados foram alterados em outra aba"

async def main():
    p = await aba()
    # ---------------- R: uma aba so, sem falso positivo
    rs = await p.js(f"(()=>{{const w={ESC};const out=[];for(let i=0;i<8;i++)out.push(w(i));return out}})()")
    raw = await p.js(RAW)
    T('R1', 'uma aba, base nova: 8 gravacoes seguidas sem aviso de outra aba; revisao no disco = 8', rs == ['ok'] * 8 and raw['rev'] == 8 and raw['nmov'] == 8, {'rs': rs, 'raw': raw})
    await reabrir(p)
    rs = await p.js(f"(()=>{{const w={ESC};return [w(100),w(101)]}})()")
    raw = await p.js(RAW)
    T('R2', 'F5 e gravar: a revisao continua de onde parou (8 -> 10), sem conflito', rs == ['ok', 'ok'] and raw['rev'] == 10, {'rs': rs, 'raw': raw})
    exp = await p.js("JSON.stringify(db)")
    T('R3', 'o campo rev nunca entra no db em memoria nem no backup exportado', 'rev' not in json.loads(exp) and 'rev' not in await p.js("Object.keys(db)"), None)
    # abrir, F5 varias vezes sem gravar nao muda nada
    antes = await p.js("localStorage.getItem('zion-agenda.v1')")
    for _ in range(3): await reabrir(p)
    T('R4', 'abrir e dar F5 sem alterar nao grava nada (texto bruto identico)', await p.js("localStorage.getItem('zion-agenda.v1')") == antes)

    # importar backup (de varias origens) e gravar em seguida
    async def importa(txt):
        return await p.js(f"""(async()=>{{const f=new File([{json.dumps(txt)}],'b.json');const dt=new DataTransfer();dt.items.add(f);const i=document.querySelector('#fileIn');i.files=dt.files;i.dispatchEvent(new Event('change'));
          await new Promise(r=>setTimeout(r,500));return document.querySelector('#toast').textContent}})()""")
    t = await importa(exp)
    w = await p.js(f"({ESC})('apos-import')")
    T('R5', 'importar backup e gravar em seguida: restaurado, sem aviso de outra aba', 'restaurado' in t.lower() and w == 'ok', (t, w))
    for rotulo, rev in [('rev gigante', 999999), ('rev negativo', -5), ('rev texto', 'x'), ('rev nulo', None)]:
        o = json.loads(exp); o['rev'] = rev
        t = await importa(json.dumps(o))
        w = await p.js(f"({ESC})('imp-{rotulo[:3]}')")
        T('R5-' + rotulo.split()[1], f'backup que traz "rev" adulterado ({rotulo}) importa e a gravacao seguinte funciona (rev do arquivo e ignorado)', 'restaurado' in t.lower() and w == 'ok', (t, w))
    # tab B nunca e alterada por import da mesma aba: sem toast de outra aba
    # comecar vazio a partir de dados corrompidos, com e sem rev
    for rotulo, bruto in [('JSON quebrado', '{"v":3,"clientes":['), ('esquema invalido com rev=7', json.dumps({'v': 3, 'rev': 7, 'clientes': 'x'})), ('esquema invalido sem rev', json.dumps({'v': 3, 'clientes': 'x'}))]:
        await p.js(f"localStorage.setItem('zion-agenda.v1', {json.dumps(bruto)})")
        await reabrir(p)
        bloq = await p.js("!!locked")
        await p.js("window.__confirms=[];comecarVazio();1")
        await asyncio.sleep(0.3)
        w = await p.js(f"({ESC})('vazio')")
        T('R6-' + rotulo[:6], f'dados corrompidos ({rotulo}): abre bloqueado, "comecar vazio" e a gravacao seguinte funcionam sem falso conflito', bloq and w == 'ok' and not await p.js("!!locked"), (bloq, w))
    # demo
    await p.js("localStorage.clear()")
    await reabrir(p, BASE + '?demo=1')
    await asyncio.sleep(0.5)
    n = await p.js("({cli:db.clientes.length,toast:document.querySelector('#toast').textContent})")
    w = await p.js(f"({ESC})('demo')")
    T('R7', 'demo (?demo=1) em base vazia: carrega os exemplos e a gravacao seguinte funciona', n['cli'] > 0 and w == 'ok', (n, w))
    await reabrir(p, BASE + '?demo=1')   # com dados: pede confirmacao (stub devolve true) e refaz
    await asyncio.sleep(0.5)
    w = await p.js(f"({ESC})('demo2')")
    T('R8', 'demo sobre base com dados (confirmado): troca os dados e a gravacao seguinte funciona', w == 'ok' and not await p.js("!!locked"), w)
    await reabrir(p)

    # ---------------- duas abas legitimas
    a = p
    b = await aba()
    await a.js(f"({ESC})('A1')")
    await b.esperar("db.movimentos.some(m=>m.titulo==='Lanc A1')")
    T('R9', 'duas abas: B recebe o evento storage e recarrega sozinha apos a gravacao de A', True)
    toast_b = await b.js("document.querySelector('#toast').textContent")
    T('R9b', 'B avisa "Dados atualizados: outra aba fez uma alteracao."', 'outra aba' in toast_b, toast_b)
    # ping-pong: A grava 30x; B nao pode gravar de volta nem entrar em laco
    rev0 = (await a.js(RAW))['rev']
    for i in range(30): await a.js(f"({ESC})('P{i}')")
    await asyncio.sleep(0.6)
    raw = await a.js(RAW)
    T('R10', 'A grava 30 vezes seguidas: revisao sobe exatamente 30, B apenas acompanha (nao grava de volta, sem laco)', raw['rev'] == rev0 + 30 and await b.js("db.movimentos.length") == raw['nmov'], {'rev0': rev0, 'raw': raw})
    # B grava depois de recarregada: funciona; A acompanha
    w = await b.js(f"({ESC})('B1')")
    await a.esperar("db.movimentos.some(m=>m.titulo==='Lanc B1')")
    T('R11', 'B (recarregada) grava normalmente e A acompanha; sem conflito', w == 'ok', w)
    # escrita em aba velha (sem evento): recusada, recarrega, sem perder o que A gravou
    await b.js("window.__velho=JSON.stringify(db);window.__rv=revCarregada;1")
    await a.js(f"({ESC})('A2')")
    await b.esperar("db.movimentos.some(m=>m.titulo==='Lanc A2')")
    await b.js("db=JSON.parse(window.__velho);revCarregada=window.__rv;1")
    w = await b.js(f"({ESC})('B-velha')")
    final = await a.js(RAW)
    tem = await a.js("localStorage.getItem('zion-agenda.v1').includes('Lanc A2')")
    T('R12', 'B com revisao velha: escrita recusada com o aviso, o lancamento de A permanece e o de B nao entra', w.startswith(AVISO) and tem and not await a.js("localStorage.getItem('zion-agenda.v1').includes('Lanc B-velha')"), w)
    # dialogo aberto em B enquanto A grava: nao pode estornar sobre dados velhos
    await a.js("(()=>{window.__fech=null;1})()")
    # outra aba limpou o armazenamento: nao pode travar
    await a.js("localStorage.removeItem('zion-agenda.v1')")
    await asyncio.sleep(0.4)
    w = await b.js(f"({ESC})('apos-clear')")
    T('R13', 'outra aba apagou a chave (limpar dados do site): B nao trava e grava de novo', w == 'ok', w)
    # B bloqueada (locked) ignora o evento e nao recarrega por cima
    await b.js("localStorage.setItem('zion-agenda.v1','{\"v\":3,\"clientes\":[')")
    await reabrir(b)
    bl = await b.js("!!locked")
    await a.js("localStorage.setItem('zion-agenda.v1', JSON.stringify({v:3,rev:50,seq:0,config:{estabelecimento:'ZION',usuario:''},clientes:[],profissionais:[],servicos:[],agendamentos:[],bloqueios:[],fechamentos:[],movimentos:[],contaCliente:[],comissoes:[],caixaInicial:{}}))")
    await asyncio.sleep(0.4)
    T('R14', 'aba bloqueada por dados corrompidos ignora o evento storage (continua bloqueada, sem sobrescrever)', bl and await b.js("!!locked"), bl)

    # ---------------- migracao: .bak e rev
    await a.js("localStorage.clear()")
    q = await aba()
    # base v2 sem rev, como a da usuaria, e uma copia anterior no .bak (antes-de-restaurar)
    base = await q.js("""(()=>{db=emptyDb();db.clientes.push({id:'c1',nome:'Ana',tel:'(21) 98765-4321',obs:'',criadoEm:today()});const o=JSON.parse(JSON.stringify(db));o.v=2;delete o.fechamentos;o.fechamentos=[];return JSON.stringify(o)})()""")
    await q.js(f"localStorage.setItem('zion-agenda.v1',{json.dumps(base)});localStorage.setItem('zion-agenda.bak',JSON.stringify({{em:'2026-11-30T10:00:00Z',motivo:'antes-de-restaurar',dados:'COPIA-ANTERIOR'}}))")
    await reabrir(q)
    bak = await q.js("JSON.parse(localStorage.getItem('zion-agenda.bak'))")
    T('R15', 'v2 sem rev abre normal (rev 0), nao grava ao abrir, e a 1a gravacao vira v3 com rev 1', await q.js("db.v")==3 and await q.js("JSON.parse(localStorage.getItem('zion-agenda.v1')).v")==2 and await q.js(f"({ESC})('mig')")=='ok' and (await q.js(RAW))['rev']==1 and (await q.js(RAW))['v']==3)
    T('R16', 'migracao v2->v3 guarda o texto v2 em zion-agenda.bak byte a byte', bak['dados'] == base and bak['motivo'] == 'migracao-esquema-v2', bak['motivo'])
    print('  [info] R17: a copia da migracao substitui o .bak anterior (antes-de-restaurar):', bak['dados'] != 'COPIA-ANTERIOR', flush=True)
    # desempenho do save com a leitura extra do disco
    await q.js("""(()=>{const d=emptyDb();d.profissionais.push({id:'p',nome:'P',area:'x',cor:'#333333',anel:'#333333',bg:'#ffffff',comissao:10,atende:true,ativo:true});d.servicos.push({id:'s',categoria:'a',nome:'n',preco:10,duracao:15,profs:['p'],ativo:true});d.clientes.push({id:'c',nome:'C',tel:'(21) 98765-4321',obs:'',criadoEm:'2026-01-01'});
      for(let i=0;i<8000;i++)d.agendamentos.push({id:'a'+i,data:'2026-01-01',clienteId:'c',profId:'p',servicoId:'s',inicio:480,duracao:15,preco:10,status:'marcado',obs:'',fechamentoId:null});
      for(let i=0;i<8000;i++)d.movimentos.push({id:'m'+i,data:'2026-01-01',hora:'10:00',tipo:'entrada',cat:'E',titulo:'t'+i,desc:'',valor:1,forma:'pix'});
      db=d;revCarregada=revDe(localStorage.getItem('zion-agenda.v1'));return save()})()""")
    ms = await q.js("(()=>{const t=performance.now();for(let i=0;i<5;i++)tx(()=>db.movimentos.push({id:'z'+i,data:today(),hora:'10:00',tipo:'entrada',cat:'E',titulo:'z',desc:'',valor:1,forma:'pix'}));return (performance.now()-t)/5})()")
    T('R18', f'desempenho: 1 gravacao com 8 mil agendamentos + 8 mil movimentos leva {ms:.0f} ms (limite aceitavel < 400 ms)', ms < 400, ms)
    await q.js("localStorage.clear()")

    # ---------------- parseMoney nos campos de dinheiro
    await reabrir(q)
    await q.js("""(()=>{db=emptyDb();
      db.profissionais.push({id:'p1',nome:'Ana',area:'Cabelos',cor:'#333333',anel:'#333333',bg:'#ffffff',comissao:40,atende:true,ativo:true});
      db.servicos.push({id:'s1',categoria:'A',nome:'Corte',preco:100,duracao:30,profs:['p1'],ativo:true});
      db.clientes.push({id:'c1',nome:'Cris',tel:'(11) 91111-2222',obs:'',criadoEm:today()});
      criarAgendamento({data:today(),clienteId:'c1',profId:'p1',servicoId:'s1',inicio:540});save();location.hash='#/comanda/c1/'+today();render();return 1})()""")
    await asyncio.sleep(0.4)
    res = {}
    for txt in ['abc', '', '1e2', '73,00,5', '1.234,50', '73.5']:
        r = await q.js(f"""(()=>{{dlgServ();const f=dlg.querySelector('form');f.elements.nome.value='Serv {txt or "vazio"}';f.elements.categoria.value='Z';f.elements.preco.value={json.dumps(txt)};f.querySelector('input[name=profs]').checked=true;
          const n0=db.servicos.length;f.requestSubmit();const r={{err:(dlg.querySelector('.err')||{{}}).textContent,n:db.servicos.length-n0,preco:db.servicos.length>n0?db.servicos[db.servicos.length-1].preco:null}};if(dlg.open)closeDlg();return r}})()""")
        res[txt] = r
    T('P1', 'servico: "abc", vazio, "1e2" e "73,00,5" recusados com mensagem (nada gravado); "1.234,50" = 1234,50 e "73.5" = 73,50 gravados',
      all(res[t]['n'] == 0 and res[t]['err'] for t in ['abc', '', '1e2', '73,00,5']) and res['1.234,50']['preco'] == 1234.5 and res['73.5']['preco'] == 73.5, res)
    # lancamento no caixa
    res = {}
    for txt in ['abc', '', '12,3,4', 'R$ 1.000,00', '5,5']:
        r = await q.js(f"""(()=>{{dlgMov(today());const f=dlg.querySelector('form');f.elements.titulo.value='Lancamento T';f.elements.valor.value={json.dumps(txt)};f.elements.tipo.value='entrada';f.elements.forma.value='pix';
          const n0=db.movimentos.length;f.requestSubmit();const r={{err:(dlg.querySelector('.err')||{{}}).textContent,n:db.movimentos.length-n0,valor:db.movimentos.length>n0?db.movimentos[db.movimentos.length-1].valor:null}};if(dlg.open)closeDlg();return r}})()""")
        res[txt] = r
    T('P2', 'lancamento: "abc", vazio e "12,3,4" recusados; "R$ 1.000,00" = 1000 e "5,5" = 5,50',
      all(res[t]['n'] == 0 and res[t]['err'] for t in ['abc', '', '12,3,4']) and res['R$ 1.000,00']['valor'] == 1000 and res['5,5']['valor'] == 5.5, res)
    # caixa inicial (vazio = 0)
    res = {}
    for txt in ['abc', '', '150,5', '-3']:
        r = await q.js(f"""(()=>{{dlgValor('Valor inicial do caixa','V','inicial','data-d="'+today()+'"',false,'');const f=dlg.querySelector('form');f.elements.valor.value={json.dumps(txt)};const antes=db.caixaInicial[today()];
          f.requestSubmit();const r={{err:(dlg.querySelector('.err')||{{}}).textContent,antes,depois:db.caixaInicial[today()],aberto:dlg.open}};if(dlg.open)closeDlg();return r}})()""")
        res[txt] = r
    T('P3', 'caixa inicial: "abc" e "-3" recusados (valor anterior mantido); vazio = 0; "150,5" = 150,50',
      res['abc']['aberto'] and res['-3']['aberto'] and res['150,5']['depois'] == 150.5 and res['']['depois'] == 0, res)
    # prefill do caixa inicial "150,5" volta a parsear igual
    pref = await q.js("(()=>{db.caixaInicial[today()]=150.5;const s=String(db.caixaInicial[today()]||'').replace('.',',');return [s,parseMoney(s)]})()")
    T('P3b', 'ida e volta do valor pre-preenchido do caixa inicial (150,5 -> "150,5" -> 150,50)', pref == ['150,5', 150.5], pref)
    # credito
    res = {}
    for txt in ['abc', '', '0', '200,00']:
        r = await q.js(f"""(()=>{{dlgValor('Adicionar credito','V','credito','data-id="c1"',true);const f=dlg.querySelector('form');f.elements.valor.value={json.dumps(txt)};const n0=db.contaCliente.length;f.requestSubmit();
          const r={{err:(dlg.querySelector('.err')||{{}}).textContent,n:db.contaCliente.length-n0}};if(dlg.open)closeDlg();return r}})()""")
        res[txt] = r
    T('P4', 'credito do cliente: "abc", vazio e "0" recusados; "200,00" grava', all(res[t]['n'] == 0 and res[t]['err'] for t in ['abc', '', '0']) and res['200,00']['n'] == 1, res)
    # fechamento: desconto/gorjeta, pagar agora e continuar sem pagamento
    res = {}
    for desc, gorj in [('abc', ''), ('', 'abc'), ('1e1', ''), ('10,5', '3.5')]:
        r = await q.js("(()=>{location.hash='#/fechamento/c1/'+today();render();return 1})()")
        await asyncio.sleep(0.2)
        r = await q.js(f"""(()=>{{const f=document.querySelector('form[data-form=fechar]');f.elements.desconto.value={json.dumps(desc)};f.elements.gorjeta.value={json.dumps(gorj)};f.elements.desconto.dispatchEvent(new Event('input',{{bubbles:true}}));
          const live=document.querySelector('#fErr').textContent,tot=document.querySelector('#fTot').textContent;const n0=db.fechamentos.length;
          document.querySelector('[data-act=forma]').click();f.requestSubmit();
          return {{live,tot,err:document.querySelector('#fErr').textContent,n:db.fechamentos.length-n0,total:db.fechamentos.length>n0?db.fechamentos[db.fechamentos.length-1].total:null}}}})()""")
        res[f'{desc}|{gorj}'] = r
        if r['n']: break
    T('P5', 'fechamento (pagar): desconto "abc"/gorjeta "abc"/"1e1" mostram "Valor invalido" ao vivo e recusam; "10,5" e "3.5" => total 100 - 10,50 + 3,50 = 93,00',
      all(res[k]['n'] == 0 and 'inválido' in res[k]['err'].lower() for k in ['abc|', '|abc', '1e1|']) and res['10,5|3.5']['total'] == 93, res)
    # fechar sem pagamento com valor invalido
    await q.js("db.fechamentos=[];db.agendamentos.forEach(a=>{a.fechamentoId=null;a.status='marcado'});db.contaCliente=[];db.comissoes=[];db.movimentos=[];save();location.hash='#/fechamento/c1/'+today();render();1")
    await asyncio.sleep(0.2)
    r = await q.js("""(()=>{document.querySelector('#fDesc').value='abc';const n0=db.fechamentos.length;document.querySelector('[data-act=fechar-pendente]').click();return {n:db.fechamentos.length-n0,err:document.querySelector('#fErr').textContent}})()""")
    T('P6', 'fechar SEM pagamento com desconto "abc": recusado com mensagem, nada gravado', r['n'] == 0 and r['err'] != '', r)
    # estorno: "abc" vira NaN e e recusado; o campo ao vivo (estCalc) nao quebra
    await q.js("""(()=>{document.querySelector('#fDesc').value='';document.querySelector('[data-act=forma]').click();document.querySelector('form[data-form=fechar]').requestSubmit();return 1})()""")
    await asyncio.sleep(0.3)
    await q.js("location.hash='#/comanda/c1/'+today();render();1"); await asyncio.sleep(0.2)
    q.erros.clear()
    r = await q.js("""(()=>{const b=document.querySelector('[data-act=estornar]');b.focus();b.click();const f=dlg.querySelector('form');
      f.elements.valor.value='abc';f.elements.valor.dispatchEvent(new Event('input',{bubbles:true}));const live=dlg.querySelector('#eSaldo').textContent;
      f.elements.motivo.value='Motivo valido';f.requestSubmit();
      return {live,passo:f.dataset.passo,err:dlg.querySelector('.err').textContent,n:db.fechamentos[0].estornos.length}})()""")
    T('P7', 'estorno com valor "abc": a previa ao vivo pede um valor, o envio e recusado no passo 1 e nada e gravado; sem erro de console', r['n'] == 0 and r['passo'] == 'edita' and r['err'] and not [e for e in q.erros if e], {**r, 'console': q.erros[:2]})
    # ida e volta do pre-preenchimento do servico (precos com centavos quebrados)
    pr = await q.js("""(()=>{const out={};for(const pr of [0.1,33.33,1234.5,100,99999.99,1e6]){const s=String(pr).replace('.',',');out[pr]=parseMoney(s)}return out})()""")
    T('P8', 'ida e volta de precos pre-preenchidos (0,1 / 33,33 / 1234,5 / 100 / 99999,99 / 1000000) iguais ao original', all(float(k) == v for k, v in pr.items()), pr)
    # valor gigante nao pode corromper a base (limite do validador e 1e9)
    r = await q.js("""(()=>{dlgMov(today());const f=dlg.querySelector('form');f.elements.titulo.value='Gigante';f.elements.valor.value='99999999999,00';f.elements.tipo.value='entrada';f.elements.forma.value='pix';
      f.requestSubmit();const err=(dlg.querySelector('.err')||{}).textContent;if(dlg.open)closeDlg();const gravou=db.movimentos.some(m=>m.titulo==='Gigante');
      let reabre='?';try{validarDb(JSON.parse(JSON.stringify(db)));reabre='valido'}catch(e){reabre=e.message}
      return {err,gravou,reabre}})()""")
    T('P9', 'lancamento de R$ 99.999.999.999,00: ou recusado, ou a base continua valida ao reabrir (senao o app trava na tela de recuperacao)', (not r['gravou']) and r['reabre'] == 'valido' and 'R$ 1.000.000.000,00' in (r['err'] or ''), r)
    T('P10', 'nenhum erro de console no reteste', not [e for e in q.erros if e], q.erros[:3])

if __name__ == '__main__':
    asyncio.run(main())
    sys.exit(1 if E.resumo() else 0)
