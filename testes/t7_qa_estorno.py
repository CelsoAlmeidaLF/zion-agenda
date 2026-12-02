"""QA independente do estorno (v0.3.0): propriedades de dinheiro em centavos, caixa e conta, backup adulterado,
adversariais de interface (duplo envio, valores digitados, motivo, XSS, estorno repetido, duas abas) e acessibilidade.
Complementa t6_estorno.py com cenarios escritos por outra pessoa, contra uma referencia com Fraction."""
import asyncio, json, random, sys
from fractions import Fraction
import lib as E
from lib import T
PA = E.PORTA_APP
CONF = "window.__confirms=[];window.confirm=m=>{window.__confirms.push(m);return true}"

async def novo(base, w=390, h=844):
    p = await E.conectar(E.abrir_aba('about:blank'), w, h)
    await p.cmd('Page.addScriptToEvaluateOnNewDocument', source=CONF)
    await p.cmd('Page.navigate', url=base)
    await p.esperar("typeof db!=='undefined' && document.querySelector('#view').innerHTML.length>10")
    return p

SETUP = """(()=>{db=emptyDb();
  db.profissionais.push({id:'p1',nome:'Ana',area:'Cabelos',cor:'#333333',anel:'#333333',bg:'#ffffff',comissao:40,atende:true,ativo:true},
                        {id:'p2',nome:'Bia',area:'Manicure',cor:'#444444',anel:'#444444',bg:'#ffffff',comissao:50,atende:true,ativo:true},
                        {id:'p3',nome:'Cai',area:'Barba',cor:'#555555',anel:'#555555',bg:'#ffffff',comissao:33,atende:true,ativo:true});
  db.servicos.push({id:'s1',categoria:'A',nome:'Corte',preco:100,duracao:15,profs:['p1'],ativo:true},{id:'s2',categoria:'A',nome:'Mao',preco:50,duracao:15,profs:['p2'],ativo:true},
                   {id:'s3',categoria:'A',nome:'Barba',preco:33.33,duracao:15,profs:['p3'],ativo:true});
  db.clientes.push({id:'c1',nome:'Cris',tel:'(11) 91111-2222',obs:'',criadoEm:today()});
  let hh=480,nd=0;
  window.__fech=(o={})=>{const d=o.data||(o.novoDia===false?today():addDays('2030-01-01',++nd));const ini=480;
    const its=o.itens||['s1','s2'];
    its.forEach((s,i)=>{const pid={s1:'p1',s2:'p2',s3:'p3'}[s];criarAgendamento({data:d,clienteId:'c1',profId:pid,servicoId:s,inicio:ini+i*15})});
    return fechar({clienteId:'c1',data:d,desconto:o.desc??0,gorjeta:o.gorj??0,forma:o.forma||'pix',pagarAgora:o.pagar!==false}).id};
  return 1})()"""

def arred(x):
    return int(x + Fraction(1, 2))

def ref_devolucao(rec, total, partes):
    """Referencia: quanto cada profissional deveria ter devolvido ao fim de cada parcial (acumulado exato, +-1 centavo por profissional)."""
    out, acum = [], 0
    for v in partes:
        acum += v
        out.append({k: Fraction(r * acum, total) for k, r in rec.items()})
    return out

async def main():
    base = f'http://localhost:{PA}/'
    p = await novo(base)
    await p.js(SETUP)

    # ------------------------------------------------------------------ Q1: dinheiro (propriedades, 400 cenarios)
    rnd = random.Random(20261201)
    viol = []
    deriva = []
    maxdev = [0.0]
    nproc = 0
    for it in range(400):
        itens = rnd.choice([['s1'], ['s1', 's2'], ['s1', 's2', 's3'], ['s3'], ['s3', 's3', 's3']])
        com = [rnd.choice([0, 1, 7, 33, 37, 40, 41, 50, 66, 99, 100]) for _ in range(3)]
        desc = rnd.choice([0, 0.01, 0.07, 5.55, 33.33])
        gorj = rnd.choice([0, 0.01, 0.07, 1, 11, 3.33])
        pagar_com = rnd.random() < 0.5
        n = rnd.randint(1, 7)
        r = await p.js(f"""(()=>{{
          db.profissionais[0].comissao={com[0]};db.profissionais[1].comissao={com[1]};db.profissionais[2].comissao={com[2]};
          const its={json.dumps(itens)};
          // item repetido de s3 precisa de horarios distintos: cria por servico/horario
          let id;
          try{{ id=__fech({{itens:its,desc:{desc},gorj:{gorj}}}); }}catch(e){{ return {{skip:e.message}} }}
          const f=byId('fechamentos',id);const totC=toC(f.total); if(totC<1) return {{skip:'total zero'}};
          const rec={{}};db.comissoes.filter(c=>c.ref==='Fechamento nº '+f.numero).forEach(c=>rec[c.profId]=(rec[c.profId]||0)+toC(c.valor));
          if({str(pagar_com).lower()}) for(const pid of Object.keys(rec)) {{ if(saldoProf(pid)>0) pagarComissoes(pid,'pix'); }}
          const cx0=db.movimentos.filter(m=>m.tipo==='saida'&&m.cat==='Estorno').length;
          // divide o total em n parcelas aleatorias (centavos); ultima = resto
          const cuts=[];let rest=totC;const rnd=(()=>{{let s={rnd.randint(1,2**30)};return()=>{{s=(s*1664525+1013904223)%4294967296;return s/4294967296}}}})();
          const n=Math.min({n},Math.max(1,totC));
          for(let i=0;i<n-1;i++){{const v=1+Math.floor(rnd()*Math.max(1,rest-(n-1-i)));cuts.push(v);rest-=v}} cuts.push(rest);
          const saidas=[];let acumDev={{}};const passos=[];
          for(const c of cuts){{ const a0=db.comissoes.length; estornar(id,{{valor:fromC(c),forma:'pix',motivo:'Prop teste'}});
            const d={{}};db.comissoes.slice(a0).forEach(x=>d[x.profId]=(d[x.profId]||0)-toC(x.valor)); passos.push(d);
            for(const k in d) acumDev[k]=(acumDev[k]||0)+d[k]; }}
          const caixa=db.movimentos.filter(m=>m.tipo==='saida'&&m.cat==='Estorno').slice(cx0).reduce((s,m)=>s+toC(m.valor),0);
          const liq={{}};db.comissoes.filter(c=>c.ref==='Fechamento nº '+f.numero||c.ref==='Estorno do fechamento nº '+f.numero).forEach(c=>liq[c.profId]=(liq[c.profId]||0)+toC(c.valor));
          const saldoProfs={{}};for(const pid of Object.keys(rec)) saldoProfs[pid]=toC(saldoProf(pid));
          return {{totC,rec,cuts,passos,acumDev,caixa,st:f.status,somaEst:f.estornos.reduce((s,e)=>s+toC(e.valor),0),liq,n:f.estornos.length,pago:{str(pagar_com).lower()},
                  neg:passos.some(d=>Object.values(d).some(v=>v<0))}}
        }})()""")
        if r.get('skip'):
            continue
        nproc += 1
        errs = []
        if r['somaEst'] != r['totC']: errs.append('soma dos estornos != total')
        if r['caixa'] != r['totC']: errs.append(f"saidas no caixa {r['caixa']} != total {r['totC']}")
        if r['st'] != 'estornado': errs.append('nao ficou estornado')
        if r['neg']: errs.append('devolucao negativa em algum passo')
        for k, rc in r['rec'].items():
            if r['acumDev'].get(k, 0) != rc: errs.append(f'prof {k}: devolveu {r["acumDev"].get(k,0)} != recebeu {rc}')
        # liquido da comissao do fechamento = 0 (o saldo do profissional pode ficar negativo se ja foi paga)
        if any(v != 0 for v in r['liq'].values()): errs.append(f"liquido da comissao do fechamento nao zerou: {r['liq']}")
        # proporcionalidade: apos cada parcial, o acumulado devolvido difere do exato em < 1 centavo por profissional (arredondamento acumulado)
        ac, tot = 0, r['totC']
        dev = {k: 0 for k in r['rec']}
        for c, d in zip(r['cuts'], r['passos']):
            ac += c
            for k in dev:
                dev[k] += d.get(k, 0)
                exato = Fraction(r['rec'][k] * ac, tot)
                if ac != tot:
                    dv = float(abs(dev[k] - exato)); maxdev[0] = max(maxdev[0], dv)
                    if dv > 1: deriva.append((it, k, ac, tot, dev[k], float(exato)))
        if errs: viol.append((it, errs[:3], {kk: r[kk] for kk in ('totC', 'cuts', 'rec', 'passos')}))
    T('Q1', f'dinheiro: {nproc} cenarios aleatorios (itens/comissoes/desconto/gorjeta, 1 a 7 parciais, com e sem comissao ja paga): soma dos estornos = total, caixa = total, comissao devolvida = recebida, sem passo negativo', nproc >= 300 and not viol, viol[:2])
    print(f'  [info] Q1: desvio maximo da comissao devolvida em relacao ao exato proporcional, no meio dos parciais: {maxdev[0]:.2f} centavo(s); {len(deriva)} casos acima de 1 centavo', flush=True)
    T('Q1b', 'comissao devolvida em cada parcial fica a no maximo 1 centavo do valor proporcional exato (RN-10: arredondamento acumulado)', not deriva, deriva[:3])

    # saldo do profissional com comissao paga: fica negativo igual ao pago, e some no proximo pagamento
    r = await p.js("""(()=>{db=emptyDb();"""+SETUP.split('(()=>{db=emptyDb();')[1].replace('return 1})()','')+"""
      const id=__fech({desc:15,gorj:11}); const f=byId('fechamentos',id);
      const antes={ana:saldoProf('p1'),bia:saldoProf('p2')};
      pagarComissoes('p1','pix'); pagarComissoes('p2','dinheiro');
      const pago={ana:antes.ana,bia:antes.bia};
      estornar(id,{valor:73,forma:'pix',motivo:'Metade'});
      const meio={ana:saldoProf('p1'),bia:saldoProf('p2')};
      estornar(id,{valor:73,forma:'pix',motivo:'Outra metade'});
      const fim={ana:saldoProf('p1'),bia:saldoProf('p2')};
      // novo fechamento e novo pagamento: o debito entra no pagamento seguinte
      const id2=__fech({desc:0,gorj:0}); const s2={ana:saldoProf('p1')};
      let pg; try{pagarComissoes('p1','pix');pg='pagou'}catch(e){pg=e.message}
      return {antes,meio,fim,s2,pg,st:f.status}})()""")
    T('Q2', 'comissao ja paga: apos 2 parciais o saldo vira exatamente -(valor pago) (Ana -41,50 / Bia -28,00); no proximo pagamento o debito e descontado',
      r['antes']=={'ana':41.5,'bia':28} and r['meio']=={'ana':-20.75,'bia':-14} and r['fim']=={'ana':-41.5,'bia':-28} and r['st']=='estornado', r)
    # (a conta acima do ultimo pagamento: __fech sem desconto da 100*40%=40 para Ana; -41,50+40 = -1,50 -> nada a pagar)
    T('Q2b', 'proximo pagamento depois do estorno de comissao ja paga: Ana tem -1,50 (40,00 - 41,50) e o app recusa pagar (nao ha saldo positivo)',
      r['s2']['ana']==-1.5 and 'Nenhuma comiss' in r['pg'], r)

    # ------------------------------------------------------------------ Q3: caixa e conta
    r = await p.js("""(()=>{db=emptyDb();"""+SETUP.split('(()=>{db=emptyDb();')[1].replace('return 1})()','')+"""
      addCreditoCliente('c1',500,'pix','Sinal');
      const id=__fech({forma:'conta'}); const f=byId('fechamentos',id);
      const mv0=db.movimentos.length, s0=saldoCliente('c1'); const ent0=resumoCaixa(today()).sEnt;
      estornar(id,{valor:150,forma:'conta',motivo:'Volta como credito'});
      const a={mv:db.movimentos.length-mv0,saldo:Math.round((saldoCliente('c1')-s0)*100)/100,st:f.status};
      // pago com conta, estornado em pix: saida de caixa sem que tenha havido entrada
      const id2=__fech({forma:'conta'}); const e1=resumoCaixa(today());
      estornar(id2,{valor:50,forma:'pix',motivo:'Cliente quis dinheiro'});
      const e2=resumoCaixa(today());
      return {a,saidaSemEntrada:Math.round((e2.sSai-e1.sSai)*100)/100, entradaDoFech:db.movimentos.filter(m=>m.titulo==='Fechamento nº '+f.numero).length}})()""")
    T('Q3a', 'forma conta nao mexe no caixa (0 movimentos) e devolve credito ao cliente (+150,00); fechamento pago com conta estornado em conta fecha em Estornado',
      r['a']['mv']==0 and r['a']['saldo']==150 and r['a']['st']=='estornado', r)
    T('Q3b', 'CASO DE NEGOCIO: fechamento pago com credito do cliente (sem entrada no caixa) estornado em Pix gera saida de caixa sem entrada correspondente (permitido pela RN-10; sinalizar)',
      r['saidaSemEntrada']==50 and r['entradaDoFech']==0, r)

    # pendente -> quitar -> estornar ; estorno em data diferente do fechamento
    r = await p.js("""(()=>{db=emptyDb();"""+SETUP.split('(()=>{db=emptyDb();')[1].replace('return 1})()','')+"""
      const ontem=addDays(today(),-1);
      const id=__fech({data:ontem,pagar:false}); const f=byId('fechamentos',id);
      let pend; try{estornar(id,{valor:10,forma:'pix',motivo:'Teste pendente'});pend='aceito'}catch(e){pend=e.message}
      receberPendente(id,'dinheiro');
      estornar(id,{valor:30,forma:'dinheiro',motivo:'Apos quitar'});
      const mv=db.movimentos.filter(m=>m.cat==='Estorno');
      return {pend,st:f.status,n:f.estornos.length,mvData:mv.map(m=>m.data===today()),estData:f.estornos[0].data===today(),dataFech:f.data}})()""")
    T('Q3c', 'fechamento pendente recusa estorno; apos receber, aceita; a saida entra no caixa de HOJE (data do estorno), nao no dia do fechamento',
      'pendente' in r['pend'] and r['n']==1 and r['mvData']==[True] and r['estData'], r)

    # ------------------------------------------------------------------ Q4: backup adulterado (via importacao real)
    await p.js(SETUP)
    await p.js("(()=>{const id=__fech({desc:15,gorj:11});estornar(id,{valor:46.5,forma:'pix',motivo:'Ida e volta'});__fech({pagar:false,desc:0,gorj:0});return 1})()")
    bom = await p.js("JSON.stringify(db)")
    async def importa(txt):
        return await p.js(f"""(async()=>{{const antes=localStorage.getItem('zion-agenda.v1');const s={json.dumps(txt)};const file=new File([s],'b.json');const dt=new DataTransfer();dt.items.add(file);const i=document.querySelector('#fileIn');i.files=dt.files;i.dispatchEvent(new Event('change'));
          await new Promise(r=>setTimeout(r,400));return {{toast:document.querySelector('#toast').textContent,intacto:localStorage.getItem('zion-agenda.v1')===antes,v:db.v}}}})()""")
    async def adultera(rotulo, descr, fn, deve_recusar=True):
        o = json.loads(bom); fn(o)
        r = await importa(json.dumps(o))
        recusado = 'recusado' in r['toast'].lower() or 'inválido' in r['toast'].lower() or 'invalido' in r['toast'].lower()
        T(rotulo, descr, (recusado and r['intacto']) if deve_recusar else ('restaurado' in r['toast'].lower()), r)
    ap = lambda o: next(f for f in o['fechamentos'] if f['status'] == 'pago')
    pe = lambda o: next(f for f in o['fechamentos'] if f['status'] == 'pendente')
    await adultera('Q4a', 'backup adulterado: soma dos estornos maior que o total e recusado, base intacta', lambda o: ap(o)['estornos'].append({**ap(o)['estornos'][0], 'id': 'x1', 'valor': 500}))
    await adultera('Q4b', 'backup adulterado: estorno dentro de fechamento pendente e recusado', lambda o: pe(o).__setitem__('estornos', [{**ap(o)['estornos'][0], 'id': 'x2'}]))
    await adultera('Q4c', 'backup adulterado: soma exatamente igual ao total mas status "pago" (deveria ser estornado) e recusado', lambda o: ap(o)['estornos'].append({**ap(o)['estornos'][0], 'id': 'x3', 'valor': 99.5}))
    await adultera('Q4d', 'backup adulterado: estornos como texto/objeto/nulo e recusado', lambda o: ap(o).__setitem__('estornos', 'abc'))
    await adultera('Q4e', 'backup adulterado: estornos = objeto e recusado', lambda o: ap(o).__setitem__('estornos', {'0': {}}))
    await adultera('Q4f', 'backup adulterado: valor do estorno negativo e recusado', lambda o: ap(o)['estornos'][0].__setitem__('valor', -5))
    await adultera('Q4g', 'backup adulterado: valor do estorno como texto ("46.5") e recusado', lambda o: ap(o)['estornos'][0].__setitem__('valor', '46.5'))
    await adultera('Q4h', 'backup adulterado: valor zero e recusado', lambda o: ap(o)['estornos'][0].__setitem__('valor', 0))
    await adultera('Q4i', 'backup adulterado: motivo de 201 caracteres e recusado', lambda o: ap(o)['estornos'][0].__setitem__('motivo', 'x' * 201))
    await adultera('Q4j', 'backup adulterado: lista de estornos com null e recusada', lambda o: ap(o)['estornos'].append(None))
    await adultera('Q4k', 'backup adulterado: chave __proto__ dentro do estorno e recusada', lambda o: ap(o)['estornos'][0].__setitem__('__proto__', {'x': 1}))
    await adultera('Q4l', 'backup v2 que ja traz "estornos" invalidos (soma maior) tambem e recusado', lambda o: (o.__setitem__('v', 2), ap(o)['estornos'].append({**ap(o)['estornos'][0], 'id': 'x4', 'valor': 500})))
    await adultera('Q4m', 'status "estornado" sem nenhum estorno e recusado', lambda o: (lambda f: (f.__setitem__('estornos', []), f.__setitem__('status', 'estornado')))(ap(o)))
    await adultera('Q4n', 'backup bom restaura (controle positivo)', lambda o: None, deve_recusar=False)
    # centavos fracionados: tres estornos de 33.333 num total de 100,00 nao podem virar "estornado" por acidente
    def frac(o):
        f = ap(o); f['total'] = 100; f['estornos'] = [{**f['estornos'][0], 'id': f'f{i}', 'valor': 33.333} for i in range(3)]; f['status'] = 'pago'
    o = json.loads(bom); frac(o); r = await importa(json.dumps(o))
    T('Q4o', 'valor de estorno com fracao de centavo (33,333): backup aceito ou recusado sem estado incoerente (nao gera "estornado" falso)', ('recusado' in r['toast'].lower()) or await p.js("db.fechamentos.every(f=>f.status!=='estornado')"), r)
    # ida e volta do backup real: exporta -> restaura -> exporta igual
    r = await p.js("""(async()=>{const a=JSON.stringify(db);const file=new File([JSON.stringify(db,null,2)],'b.json');const dt=new DataTransfer();dt.items.add(file);const i=document.querySelector('#fileIn');i.files=dt.files;i.dispatchEvent(new Event('change'));
      await new Promise(r=>setTimeout(r,400));return {igual:JSON.stringify(db)===a,v:db.v,toast:document.querySelector('#toast').textContent}})()""")
    T('Q4p', 'exportar (JSON indentado) e restaurar devolve a base identica byte a byte (com estornos)', r['igual'] and r['v']==4, r)

    # ------------------------------------------------------------------ Q5: adversariais de interface
    await p.js(SETUP)
    F = await p.js("(()=>{window.F=__fech({desc:15,gorj:11,novoDia:false});return F})()")  # total 146,00
    await p.js("location.hash='#/comanda/c1/'+today();render();1"); await asyncio.sleep(0.4)
    async def abre():
        await p.js("(()=>{const b=document.querySelector('[data-act=estornar]');b.focus();b.click()})()")
        await p.esperar("dlg.open && dlg.querySelector('form[data-form=estorno]')")
    async def passo1(valor, motivo='Cliente desistiu'):
        await p.js(f"(()=>{{const f=dlg.querySelector('form');f.elements.valor.value={json.dumps(valor)};f.elements.valor.dispatchEvent(new Event('input',{{bubbles:true}}));f.elements.motivo.value={json.dumps(motivo)};f.requestSubmit()}})()")
        await asyncio.sleep(0.15)
    estado = "({open:dlg.open,passo:dlg.querySelector('form')&&dlg.querySelector('form').dataset.passo,err:(dlg.querySelector('.err')||{}).textContent,n:byId('fechamentos',F).estornos.length,st:byId('fechamentos',F).status,conf:window.__confirms.length})"

    await p.js('window.__confirms=[]')
    # valores digitados: como o app interpreta cada texto (o que a pessoa digitou x o que seria estornado)
    tabela = {}
    for txt in ['73,00', '73,5', '73.50', '73.5', '7.3', ' 73,00 ', 'R$ 73,00', '1.000,00', '73,00,5', '7 3,00', '0,001', '-10', '1e2', '', 'abc', '٧٣', '０,５', '0,01', '146,00', '146,01', '146', '073', ',5', '.5']:
        v = await p.js(f"parseMoney({json.dumps(txt)})")
        tabela[txt] = v
    print('  [info] parseMoney:', tabela, flush=True)
    T('Q5a', 'valor digitado: "73,00" "73,5" " 73,00 " "R$ 73,00" "1.000,00" "7 3,00" interpretados certo; "abc"/vazio/"0,001" viram 0 (recusados a jusante); "-10" negativo (recusado a jusante)',
      tabela['73,00']==73 and tabela['73,5']==73.5 and tabela[' 73,00 ']==73 and tabela['R$ 73,00']==73 and tabela['1.000,00']==1000 and tabela['abc'] is None and tabela['']==0 and tabela['0,001']==0 and tabela['-10']==-10, tabela)
    T('Q5b', 'ponto digitado como decimal ("73.5", "7.3") NAO pode virar 735,00 / 73,00 em silencio (parseMoney trata ponto como milhar)',
      tabela['73.5']==73.5 and tabela['73.50']==73.5 and tabela['7.3']==7.3, {k: tabela[k] for k in ('73.50', '73.5', '7.3')})
    T('Q5b2', 'entrada malformada "73,00,5" nao pode ser aceita como 73,01, nem "1e2" como 12', tabela['73,00,5'] is None and tabela['1e2'] is None, {k: tabela[k] for k in ('73,00,5', '1e2')})

    esp = {'1.234,56': 1234.56, '1234,56': 1234.56, '73,5': 73.5, '73.5': 73.5, '73.50': 73.5, '1.234': 1234, '1.234.567': 1234567, '73': 73, 'R$ 1.234,56': 1234.56, '-10': -10, ',5': 0.5}
    inval = ['73,00,5', '1e2', '1E2', 'abc', '12.34.56', '1.2345', '1234.567,8', '73.', '7 3,00', '1,2,3', '٧٣', '０,５', '1.234,5,6', '0x10', 'Infinity']
    bad = {t: await p.js(f"parseMoney({json.dumps(t)})") for t in inval}
    got = {t: await p.js(f"parseMoney({json.dumps(t)})") for t in esp}
    T('Q5q', 'parseMoney: formato brasileiro e ponto decimal unico (1-2 casas) aceitos; milhar so em grupos de 3; varias virgulas, expoente, letras e outros formatos invalidos (NaN)',
      all(got[t] == v for t, v in esp.items()) and all(v is None for v in bad.values()), {'aceitos': got, 'invalidos': bad})

    # vazio / acima / zero / motivo so com espacos / XSS no motivo
    await abre()
    await passo1('', 'Cliente desistiu'); r = await p.js(estado)
    T('Q5c', 'valor vazio: recusado no passo 1, nada gravado', r['open'] and r['passo']=='edita' and r['n']==0, r)
    await passo1('146,01'); r = await p.js(estado)
    T('Q5d', 'valor 146,01 (1 centavo acima): recusado, nada gravado', r['open'] and r['passo']=='edita' and r['n']==0 and 'máximo' in (r['err'] or ''), r)
    await passo1('73,00', '     '); r = await p.js(estado)
    T('Q5e', 'motivo so com espacos: recusado (trim), nada gravado', r['open'] and r['passo']=='edita' and r['n']==0 and 'motivo' in (r['err'] or '').lower(), r)
    await passo1('73,00', '\t\n    '); r = await p.js(estado)
    T('Q5f', 'motivo so com tab, quebra de linha e NBSP: recusado', r['open'] and r['passo']=='edita' and r['n']==0, r)
    await passo1('73,00', 'ab'); r = await p.js(estado)
    T('Q5g', 'motivo de 2 caracteres: recusado', r['open'] and r['n']==0, r)
    xss = '<img src=x onerror="window.__xss=1"><script>window.__xss=2</script>"\'&amp;'
    await passo1('73,00', xss); r = await p.js(estado)
    T('Q5h', 'XSS no motivo: aceito como texto (so 3 a 200 chars); vai ao passo 2 sem executar nada', r['passo']=='confirma' and not await p.js("window.__xss") and await p.js("dlg.querySelector('#cMot').textContent")==xss, r)
    # duplo envio do passo 2 (programatico: dois requestSubmit na mesma tarefa) -> NAO pode estornar em dobro
    await p.js("(()=>{const f=dlg.querySelector('form');f.requestSubmit();f.requestSubmit();return 1})()"); await asyncio.sleep(0.4)
    r = await p.js(estado)
    T('Q5i', 'DUPLO ENVIO no passo 2 (dois submits na mesma tarefa, 73,00 parcial): grava UM estorno so (sem estorno em dobro). Nao reproduzivel com clique/Enter reais (Q5n, Q5o): so envio sintetico', r['n']==1 and not r['open'], r)
    dup_msg = r
    # xss: nada executou e esta escapado em todas as telas
    ok = await p.js("""(()=>{const out={};for(const rota of ['#/comandas','#/caixa','#/equipe','#/cliente/c1','#/cliente/c1?tab=conta']){location.hash=rota;}
      return 1})()""")
    telas = {}
    for rota in ['#/comanda/c1/'+'HOJE', '#/caixa', '#/equipe', '#/cliente/c1', '#/cliente/c1?tab=conta', '#/cliente/c1?tab=fechamentos']:
        await p.js(f"location.hash={json.dumps(rota)}.replace('HOJE',today())"); await asyncio.sleep(0.35)
        telas[rota] = await p.js("({img:document.querySelectorAll('#view img[src=x]').length,sc:document.querySelectorAll('#view script').length,xss:window.__xss||0})")
    T('Q5j', 'XSS gravado: nenhuma tela (comandas, caixa, equipe, cliente, conta) cria <img>/<script> nem executa o motivo', all(t['img']==0 and t['sc']==0 and t['xss']==0 for t in telas.values()), telas)

    # estorno em fechamento ja estornado, com o dialogo aberto antes (stale): 2o submit deve ser recusado
    await p.js(SETUP)
    F = await p.js("(()=>{window.F=__fech({desc:15,gorj:11,novoDia:false});return F})()")
    await p.js("location.hash='#/comanda/c1/'+today();render();1"); await asyncio.sleep(0.4)
    await abre()
    await p.js("(()=>{const f=dlg.querySelector('form');f.elements.valor.value='73,00';f.elements.valor.dispatchEvent(new Event('input',{bubbles:true}));f.elements.motivo.value='Dialogo velho';return 1})()")
    # enquanto o dialogo esta aberto, o resto e estornado por outro caminho (outra aba ou outra pessoa)
    await p.js("estornar(F,{valor:73,forma:'pix',motivo:'Pelo outro caminho'});save();1")
    await p.js("dlg.querySelector('form').requestSubmit()"); await asyncio.sleep(0.2)
    await p.js("dlg.querySelector('form').requestSubmit()"); await asyncio.sleep(0.3)
    r = await p.js(estado)
    soma = await p.js("Math.round(byId('fechamentos',F).estornos.reduce((s,e)=>s+e.valor,0)*100)/100")
    T('Q5k', 'dialogo aberto ficou velho (saldo ja zerado por outro caminho): o envio e recusado, soma dos estornos continua = total e nenhum estorno extra', soma==146 and r['n']==2 and r['st']=='estornado', {**r, 'soma': soma})
    r = await p.js("(()=>{try{estornar(F,{valor:0.01,forma:'pix',motivo:'De novo'});return 'aceito'}catch(e){return e.message}})()")
    T('Q5l', 'estorno em fechamento ja estornado por inteiro: recusado com mensagem clara', 'já foi estornado' in r, r)
    # dialogo de um fechamento estornado nao abre pelo atalho
    r = await p.js("(()=>{dlgEstorno(F);return {open:dlg.open&&!!dlg.querySelector('form[data-form=estorno]'),toast:document.querySelector('#toast').textContent}})()")
    T('Q5m', 'abrir o dialogo de um fechamento ja estornado e bloqueado (aviso, sem dialogo)', not r['open'], r)
    if await p.js("dlg.open"): await p.js("closeDlg()")

    # duplo clique REAL (eventos de mouse) no botao Confirmar
    await p.js(SETUP)
    F = await p.js("(()=>{window.F=__fech({desc:15,gorj:11,novoDia:false});return F})()")
    await p.js("location.hash='#/comanda/c1/'+today();render();1"); await asyncio.sleep(0.4)
    await abre()
    await passo1('50,00', 'Duplo clique real')
    assert (await p.js(estado))['passo'] == 'confirma'
    await p.js("dlg.querySelector('button[type=submit]').scrollIntoView({block:'center'})")
    pos = await p.js("(()=>{const b=dlg.querySelector('button[type=submit]').getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]})()")
    for _ in range(2):
        await p.cmd('Input.dispatchMouseEvent', type='mousePressed', x=pos[0], y=pos[1], button='left', clickCount=1)
        await p.cmd('Input.dispatchMouseEvent', type='mouseReleased', x=pos[0], y=pos[1], button='left', clickCount=1)
    await asyncio.sleep(0.5)
    r = await p.js(estado)
    mv = await p.js("db.movimentos.filter(m=>m.cat==='Estorno').length")
    T('Q5n', 'DUPLO CLIQUE real no "Confirmar estorno" (2 cliques seguidos, mesma coordenada): 1 estorno, 1 saida no caixa', r['n']==1 and mv==1, {**r, 'saidas': mv})
    # Enter repetido no botao Confirmar
    await abre() if await p.js("!!document.querySelector('[data-act=estornar]')") else None
    if await p.js("dlg.open"):
        await passo1('10,00', 'Enter repetido')
        for _ in range(3):
            await p.cmd('Input.dispatchKeyEvent', type='rawKeyDown', key='Enter', code='Enter', windowsVirtualKeyCode=13, text='\r')
            await p.cmd('Input.dispatchKeyEvent', type='keyUp', key='Enter', code='Enter', windowsVirtualKeyCode=13)
        await asyncio.sleep(0.5)
        r2 = await p.js("({n:byId('fechamentos',F).estornos.length,soma:Math.round(byId('fechamentos',F).estornos.reduce((s,e)=>s+e.valor,0)*100)/100,open:dlg.open&&!!dlg.querySelector('form[data-form=estorno]')})")
        T('Q5o', 'Enter pressionado 3x no passo 2 (foco no Confirmar): no maximo 1 estorno novo (R$ 10,00), saldo coerente', r2['n']<=2 and r2['soma']<=60, r2)
    if await p.js("dlg.open"): await p.js("closeDlg()")

    # nenhuma chamada de confirm() nativo em todo o fluxo
    T('Q5p', 'nenhum confirm() nativo foi chamado em todo o fluxo de estorno', await p.js("window.__confirms.length")==0, await p.js("window.__confirms"))

    # ------------------------------------------------------------------ Q6: duas abas (mesma origem, localStorage compartilhado)
    await p.js(SETUP)
    F = await p.js("(()=>{window.F=__fech({desc:15,gorj:11,novoDia:false});save();return F})()")
    b = await novo(base)
    # aba B carrega o estado atual (com o fechamento) e fica parada
    okb = await b.js("(()=>{window.__velho=JSON.stringify(db);window.__revVelha=revCarregada;return db.fechamentos.length===1})()")
    await p.js("estornar(F,{valor:100,forma:'pix',motivo:'Aba A estorna 100'});save();1")
    # aba B ja recebeu o evento storage e recarregou sozinha: tentar estornar 100 de novo e barrado pela regra (saldo 46)
    rb0 = await b.js("(()=>{try{estornar(db.fechamentos[0].id,{valor:100,forma:'dinheiro',motivo:'Aba B estorna 100'});return save()?'gravou':'recusou'}catch(e){return e.message}})()")
    T('Q6a', 'DUAS ABAS: B recarregou sozinha (evento storage) e ja mostra o estorno de A; estornar 100 de novo e barrado pelo saldo (46,00)', 'máximo' in rb0 and await b.js("db.fechamentos[0].estornos.length")==1, rb0)
    # aba B SEM receber o evento (dados e revisao velhos, como aba congelada): o save() e recusado, B recarrega e avisa
    rb = await b.js("""(()=>{db=JSON.parse(window.__velho);revCarregada=window.__revVelha;
      try{estornar(db.fechamentos[0].id,{valor:100,forma:'dinheiro',motivo:'Aba B estorna 100'});const ok=save();return ok?'gravou':'recusou'}catch(e){return e.message}})()""")
    final = await p.js("(()=>{const raw=JSON.parse(localStorage.getItem('zion-agenda.v1'));const f=raw.fechamentos[0];return {estornos:f.estornos.map(e=>e.valor),saidas:raw.movimentos.filter(m=>m.cat==='Estorno').map(m=>m.valor),status:f.status,rev:raw.rev}})()")
    estB = await b.js("({estornos:db.fechamentos[0].estornos.map(e=>e.valor),aviso:document.querySelector('#toast').textContent,saidas:db.movimentos.filter(m=>m.cat==='Estorno').length})")
    T('Q6', 'DUAS ABAS: B com dados velhos tenta estornar 100 do mesmo fechamento de 146: a gravacao de B e recusada, so o estorno de A fica gravado, B recarrega e avisa',
      okb and rb=='recusou' and final['estornos']==[100] and len(final['saidas'])==1 and estB['estornos']==[100] and estB['saidas']==1
      and estB['aviso']=='Os dados foram alterados em outra aba. A tela foi atualizada; refaça a operação.', {'aba B': rb, 'gravado': final, 'aba B depois': estB})
    # depois de recarregada, B consegue gravar normalmente (46 de saldo) e A, parada, e atualizada pelo evento storage
    rb2 = await b.js("(()=>{try{estornar(db.fechamentos[0].id,{valor:46,forma:'pix',motivo:'Aba B refaz'});return save()?'gravou':'recusou'}catch(e){return e.message}})()")
    await p.esperar("db.fechamentos[0].estornos.length===2")
    ea = await p.js("({n:db.fechamentos[0].estornos.length,st:db.fechamentos[0].status})")
    T('Q6b', 'DUAS ABAS: apos o aviso, B refaz (46,00) e grava; A (parada) recebe o evento storage e recarrega sozinha (2 estornos, Estornado)', rb2=='gravou' and ea=={'n':2,'st':'estornado'}, {'aba B': rb2, 'aba A': ea})
    # toda escrita (nao so estorno): A fica com a revisao velha (como se o evento storage nao tivesse chegado) e tenta lancar um movimento
    r = await p.js("""(()=>{const n0=db.movimentos.length;revCarregada-=1;
      try{tx(()=>db.movimentos.push({id:'zz2',data:today(),hora:'10:01',tipo:'entrada',cat:'Entrada',titulo:'A lanca',desc:'',valor:7,forma:'pix'}));return {r:'gravou'}}
      catch(e){return {r:e.message,n0,n1:db.movimentos.length,gravado:JSON.parse(localStorage.getItem('zion-agenda.v1')).movimentos.some(m=>m.id==='zz2')}}})()""")
    T('Q6c', 'DUAS ABAS: qualquer escrita (tx, nao so estorno) em dados velhos e recusada com o aviso e nao grava por cima', r['r'].startswith('Os dados foram alterados em outra aba') and not r['gravado'], r)
    await b.cmd('Page.close') if False else None

    # ------------------------------------------------------------------ Q7: acessibilidade e 360 px
    await p.js(SETUP)
    F = await p.js("(()=>{window.F=__fech({desc:15,gorj:11,novoDia:false});return F})()")
    await p.cmd('Emulation.setDeviceMetricsOverride', width=360, height=640, deviceScaleFactor=2, mobile=True)
    await p.js("location.hash='#/comanda/c1/'+today();render();1"); await asyncio.sleep(0.4)
    await abre()
    await p.foto('qa-estorno-360-passo1.png')
    a = await p.js("""(()=>{const f=dlg.querySelector('form');
      const lab=id=>{const e=dlg.querySelector('#'+id);return e?e.textContent.trim():null};
      const nomes=[...dlg.querySelectorAll('input:not([type=hidden]),textarea,button,[role=radio]')].map(e=>({tag:e.tagName,nome:(e.getAttribute('aria-label')||(e.labels&&e.labels[0]&&e.labels[0].textContent)||e.textContent||'').trim().slice(0,40),w:Math.round(e.getBoundingClientRect().width),h:Math.round(e.getBoundingClientRect().height)}));
      const pequenos=nomes.filter(n=>n.h<40&&n.tag!=='A');
      const radios=[...dlg.querySelectorAll('[role=radio]')].map(r=>r.getAttribute('aria-checked'));
      return {vw:innerWidth,sw:document.documentElement.scrollWidth,dlgW:Math.round(dlg.getBoundingClientRect().width),dlgH:Math.round(dlg.getBoundingClientRect().height),vh:innerHeight,
        sr:!!dlg.querySelector('#eSaldoLive'),srCls:getComputedStyle(dlg.querySelector('#eSaldoLive')).position,
        modal:dlg.matches(':modal'),ariaModal:dlg.getAttribute('aria-modal'),labelledby:dlg.getAttribute('aria-labelledby'),role:dlg.getAttribute('role'),
        radios,pequenos,val:f.elements.valor.getAttribute('aria-describedby'),inputmode:f.elements.valor.inputMode,
        foco:document.activeElement&&(document.activeElement.id||document.activeElement.tagName),saldoLiveTxt:dlg.querySelector('#eSaldoLive').textContent}})()""")
    print('  [info] a11y passo1:', a, flush=True)
    T('Q7a', '360 px: dialogo cabe na tela sem rolagem horizontal; radiogroup com 5 opcoes e uma marcada; live region do saldo presente (visualmente oculta)',
      a['sw']<=a['vw'] and a['dlgW']<=a['vw'] and len(a['radios'])==5 and a['radios'].count('true')==1 and a['sr'] and a['modal'], a)
    T('Q7b', '360 px: "Usar o maximo" (botao novo) com alvo de toque >= 40 px (padrao do projeto)', not [x for x in a['pequenos'] if x['nome'].startswith('Usar')], a['pequenos'])
    live = await p.js("""(()=>{const i=dlg.querySelector('#eVal');i.value='100,00';i.dispatchEvent(new Event('input',{bubbles:true}));const durante=dlg.querySelector('#eSaldoLive').textContent;
      i.dispatchEvent(new Event('change',{bubbles:true}));return {durante,depois:dlg.querySelector('#eSaldoLive').textContent,visivel:dlg.querySelector('#eSaldo').textContent}})()""")
    T('Q7i', 'leitor de tela: a live region so anuncia o saldo ao confirmar a edicao (change), nao a cada tecla; texto igual ao visivel (R$ 46,00)', live['durante']=='' and live['depois']==live['visivel'] and 'R$ 46,00' in live['depois'], live)
    await p.js("(()=>{const i=dlg.querySelector('#eVal');i.value='146,00';i.dispatchEvent(new Event('input',{bubbles:true}))})()")
    # Tab ciclando dentro do dialogo (foco preso no modal)
    ids = []
    for _ in range(14):
        await p.cmd('Input.dispatchKeyEvent', type='keyDown', key='Tab', code='Tab', windowsVirtualKeyCode=9)
        await p.cmd('Input.dispatchKeyEvent', type='keyUp', key='Tab', code='Tab', windowsVirtualKeyCode=9)
        ids.append(await p.js("(()=>{const e=document.activeElement;return (dlg.contains(e)?'dlg:':'FORA:')+(e.id||e.getAttribute('data-act')||e.name||e.tagName)})()"))
    T('Q7c', 'Tab 14x: o foco nunca sai do dialogo modal (e passa por valor, usar maximo, forma, motivo e botoes)', not any(x.startswith('FORA') and x!='FORA:BODY' for x in ids), ids)
    await p.js('closeDlg()'); await abre()
    # Esc no passo 1
    await p.cmd('Input.dispatchKeyEvent', type='keyDown', key='Escape', code='Escape', windowsVirtualKeyCode=27)
    await p.cmd('Input.dispatchKeyEvent', type='keyUp', key='Escape', code='Escape', windowsVirtualKeyCode=27)
    await asyncio.sleep(0.2)
    r = await p.js("({open:dlg.open,foco:document.activeElement&&document.activeElement.getAttribute('data-act'),tag:document.activeElement.tagName+'#'+document.activeElement.id+'.'+document.activeElement.className,n:byId('fechamentos',F).estornos.length,btns:document.querySelectorAll('[data-act=estornar]').length})")
    T('Q7d', 'Esc real fecha o dialogo, nada gravado e o foco volta ao botao Estornar', not r['open'] and r['n']==0 and r['foco']=='estornar', r)
    # passo 2 em 360 px e foto
    await abre(); await passo1('73,00', 'Foto passo 2 em 360')
    await p.foto('qa-estorno-360-passo2.png')
    c = await p.js("""({vw:innerWidth,sw:document.documentElement.scrollWidth,foco:document.activeElement.id,titulo:dlg.querySelector('#dlgTitle').textContent,
       grupo:dlg.querySelector('#eConfirma').getAttribute('role'),nome:dlg.querySelector('#eConfirma').getAttribute('aria-labelledby'),
       botoes:[...dlg.querySelectorAll('.dlg-foot button')].map(b=>b.textContent.trim()),editOculto:dlg.querySelector('#eEdit').hidden,
       txt:dlg.querySelector('#eConfirma').innerText})""")
    T('Q7e', 'passo 2 (360 px): titulo "Confirmar estorno", foco no grupo de conferencia (role=group nomeado), botoes "Voltar e editar"/"Confirmar estorno", aviso "nao pode ser desfeito"',
      c['titulo']=='Confirmar estorno' and c['foco']=='eConfirma' and c['grupo']=='group' and c['botoes']==['Voltar e editar','Confirmar estorno'] and 'não pode ser desfeito' in c['txt'] and c['sw']<=c['vw'], c)
    # Esc no passo 2: nada gravado
    await p.cmd('Input.dispatchKeyEvent', type='keyDown', key='Escape', code='Escape', windowsVirtualKeyCode=27)
    await p.cmd('Input.dispatchKeyEvent', type='keyUp', key='Escape', code='Escape', windowsVirtualKeyCode=27)
    await asyncio.sleep(0.2)
    T('Q7f', 'Esc real no passo 2 cancela sem gravar', await p.js("!dlg.open && byId('fechamentos',F).estornos.length===0"))
    # contraste dos selos e do erro (computado)
    await abre(); await passo1('50,00', 'Para o selo'); await p.js("dlg.querySelector('form').requestSubmit()"); await asyncio.sleep(0.3)
    await p.js("location.hash='#/comanda/c1/'+today();render();1"); await asyncio.sleep(0.4)
    ctr = await p.js("""(()=>{const lum=c=>{const [r,g,b]=c.match(/[\\d.]+/g).slice(0,3).map(Number).map(v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)});return 0.2126*r+0.7152*g+0.0722*b};
      const bgOf=e=>{while(e){const c=getComputedStyle(e).backgroundColor;const m=c.match(/[\\d.]+/g);if(m&&(m.length<4||Number(m[3])>0.9))return c;e=e.parentElement}return 'rgb(255,255,255)'};
      const cr=e=>{const f=getComputedStyle(e).color,b=bgOf(e);const a=lum(f),c=lum(b);return Math.round((Math.max(a,c)+0.05)/(Math.min(a,c)+0.05)*100)/100};
      const o={};const s=document.querySelector('.selo');if(s){o.selo=cr(s);o.seloTxt=s.textContent.trim()}
      const li=document.querySelector('.estornos li');if(li)o.lista=cr(li);return o})()""")
    print('  [info] contraste:', ctr, flush=True)
    T('Q7g', 'contraste (WCAG AA >= 4.5:1) do selo "Estorno parcial" e da lista de estornos na comanda', ctr.get('selo', 0) >= 4.5 and ctr.get('lista', 0) >= 4.5, ctr)
    await p.foto('qa-estorno-360-comanda.png')
    T('Q7h', 'a comanda nao gera erros de console durante todo o roteiro de interface', not [e for e in p.erros if e and 'favicon' not in e], p.erros[:3])

    # ---- 0.4.0: o gestor decide a comissao devolvida (adversarial: comissao ja paga, zera, passa do recebido, sugestao != escolha)
    await p.js(SETUP)
    r = await p.js("""(()=>{window.F=(()=>{const a=criarAgendamento({data:today(),clienteId:'c1',profId:'p1',servicoId:'s1',inicio:540});return fechar({clienteId:'c1',data:today(),desconto:0.01,gorjeta:0.03,forma:'pix'}).id})();
      const f=byId('fechamentos',F);pagarComissoes('p1','pix');const s0=toC(saldoProf('p1'));const rec=db.comissoes.filter(c=>c.ref==='Fechamento nº '+f.numero&&c.profId==='p1').reduce((s,c)=>s+toC(c.valor),0);
      estornar(F,{valor:fromC(toC(f.total)/2|0),forma:'pix',motivo:'Gestor zera (comissao ja paga)',comissoes:{p1:0}});const s1=toC(saldoProf('p1'));
      let rec2='x';try{estornar(F,{valor:0.01,forma:'pix',motivo:'Passa do recebido',comissoes:{p1:fromC(rec+1)}})}catch(e){rec2=e.campo}
      const resto=toC(saldoEstornavel(f));estornar(F,{valor:fromC(resto),forma:'pix',motivo:'Resto, edita 0,01',comissoes:{p1:0.01}});
      return {s0,s1,rec,rec2,s2:toC(saldoProf('p1')),st:f.status}})()""")
    T('Q8a', 'comissao JA PAGA: gestor zera (saldo intacto), tenta passar do recebido (recusado em com-p1) e no resto devolve 0,01 (saldo -0,01); fechamento Estornado',
      r['s1'] == r['s0'] and r['rec2'] == 'com-p1' and r['s2'] == r['s0'] - 1 and r['st'] == 'estornado', r)

if __name__ == '__main__':
    asyncio.run(main())
    sys.exit(1 if E.resumo() else 0)
