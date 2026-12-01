"""Estorno de fechamento (RN-10, v0.3.0): regras de dominio (valor editavel, parcial/total, forma, comissao, caixa),
validacao do esquema v3 (backup antigo sem `estornos` importa) e o dialogo (foco, Esc, 360 px, escape de HTML)."""
import asyncio, json, sys
from fractions import Fraction
import lib as E
from lib import T
PA = E.PORTA_APP

async def novo(base, w=390, h=844):
    p = await E.conectar(E.abrir_aba('about:blank'), w, h)
    await p.cmd('Page.addScriptToEvaluateOnNewDocument', source="window.__confirms=[];window.confirm=m=>{window.__confirms.push(m);return true}")
    await p.cmd('Page.navigate', url=base)
    await p.esperar("typeof db!=='undefined' && document.querySelector('#view').innerHTML.length>10")
    return p

# Base de teste: Ana (40%) e Bia (50%), cliente Cris, dois servicos. Devolve o id do fechamento criado.
SETUP = """(()=>{db=emptyDb();
  db.profissionais.push({id:'p1',nome:'Ana',area:'Cabelos',cor:'#333333',anel:'#333333',bg:'#ffffff',comissao:40,atende:true,ativo:true},
                        {id:'p2',nome:'Bia',area:'Manicure',cor:'#444444',anel:'#444444',bg:'#ffffff',comissao:50,atende:true,ativo:true});
  db.servicos.push({id:'s1',categoria:'A',nome:'Corte',preco:100,duracao:30,profs:['p1'],ativo:true},{id:'s2',categoria:'A',nome:'Mao',preco:50,duracao:30,profs:['p2'],ativo:true});
  db.clientes.push({id:'c1',nome:'Cris',tel:'(11) 91111-2222',obs:'',criadoEm:today()});
  window.__novoFech=(o={})=>{const d=o.data||today();
    const a=criarAgendamento({data:d,clienteId:'c1',profId:'p1',servicoId:'s1',inicio:o.h||540});
    const b=criarAgendamento({data:d,clienteId:'c1',profId:'p2',servicoId:'s2',inicio:o.h||540});
    return fechar({clienteId:'c1',data:d,desconto:o.desc??15,gorjeta:o.gorj??11,forma:o.forma||'pix',pagarAgora:o.pagar!==false}).id};
  return 1})()"""

def com(fid_expr="F"):
    return f"""(()=>{{const f=byId('fechamentos',{fid_expr});const out={{}};
      for(const c of db.comissoes.filter(c=>c.ref==='Fechamento nº '+f.numero||c.ref==='Estorno do fechamento nº '+f.numero)) out[c.profId]=Math.round(((out[c.profId]||0)+c.valor)*100)/100;
      return out}})()"""

def ref_rateio(recebido, total, estornos):
    """Referencia independente (Fraction + arredondamento half-up) do que cada profissional devolve em cada estorno.
    Regra RN-10: devolvido acumulado de cada profissional = round(recebido x estornado acumulado / total), menos o ja devolvido.
    recebido: {prof: centavos}; total e estornos em centavos. Devolve lista de {prof: centavos} por estorno."""
    def arred(x): return int(x + Fraction(1, 2)) if x >= 0 else -int(-x + Fraction(1, 2))
    saldo, estornado, dev, out = total, 0, {k: 0 for k in recebido}, []
    for v in estornos:
        estornado += v
        passo = {}
        for k, r in recebido.items():
            d = r - dev[k] if v == saldo else arred(Fraction(r * estornado, total)) - dev[k]
            d = min(d, r - dev[k]); passo[k] = d; dev[k] += d
        saldo -= v; out.append(passo)
    return out

async def main():
    base = f'http://localhost:{PA}/'
    p = await novo(base)
    await p.js(SETUP)
    F = await p.js("(()=>{window.F=__novoFech();return F})()")
    f0 = await p.js("(()=>{const f=byId('fechamentos',F);return {tot:f.total,st:f.status,est:f.estornos,forma:f.forma,com:"+com()+"}})()")
    T('E00', 'base de teste: fechamento pago de R$ 146,00, comissoes Ana 41,50 e Bia 28,00, sem estornos', f0['tot']==146 and f0['st']=='pago' and f0['est']==[] and f0['com']=={'p1':41.5,'p2':28}, f0)

    # --- recusas (nada pode mudar no banco)
    async def tenta(expr):
        return await p.js(f"(()=>{{const antes=JSON.stringify(db);try{{{expr};return {{ok:true}}}}catch(e){{return {{ok:false,msg:e.message,campo:e.campo||null,igual:antes===JSON.stringify(db)}}}}}})()")
    ok_forma = "forma:'pix',motivo:'Cliente desistiu'"
    r = await tenta(f"estornar(F,{{valor:146.01,{ok_forma}}})"); T('E01', 'valor acima do saldo recusado, sem alterar nada', not r['ok'] and r['campo']=='valor' and r['igual'], r)
    r = await tenta(f"estornar(F,{{valor:0,{ok_forma}}})"); T('E02a', 'valor zero recusado', not r['ok'] and r['campo']=='valor' and r['igual'], r)
    r = await tenta(f"estornar(F,{{valor:-5,{ok_forma}}})"); T('E02b', 'valor negativo recusado', not r['ok'] and r['campo']=='valor' and r['igual'], r)
    r = await tenta(f"estornar(F,{{valor:0.004,{ok_forma}}})"); T('E02c', 'valor menor que 1 centavo recusado', not r['ok'] and r['igual'], r)
    r = await tenta(f"estornar(F,{{valor:NaN,{ok_forma}}})"); T('E02d', 'valor NaN recusado', not r['ok'] and r['igual'], r)
    r = await tenta("estornar(F,{valor:10,forma:'pix',motivo:''})"); T('E03a', 'motivo vazio recusado', not r['ok'] and r['campo']=='motivo' and r['igual'], r)
    r = await tenta("estornar(F,{valor:10,forma:'pix',motivo:'  ab  '})"); T('E03b', 'motivo com menos de 3 caracteres (apos trim) recusado', not r['ok'] and r['campo']=='motivo' and r['igual'], r)
    r = await tenta("estornar(F,{valor:10,forma:'pix',motivo:'x'.repeat(201)})"); T('E03c', 'motivo com mais de 200 caracteres recusado', not r['ok'] and r['campo']=='motivo' and r['igual'], r)
    r = await tenta("estornar(F,{valor:10,forma:'cheque',motivo:'Cliente desistiu'})"); T('E04', 'forma inexistente recusada', not r['ok'] and r['campo']=='forma' and r['igual'], r)
    r = await tenta("estornar('nao-existe',{valor:10,forma:'pix',motivo:'Cliente desistiu'})"); T('E05a', 'fechamento inexistente recusado', not r['ok'], r)
    P = await p.js("__novoFech({pagar:false,h:600})")
    r = await p.js(f"(()=>{{const antes=JSON.stringify(db);try{{estornar('{P}',{{valor:10,forma:'pix',motivo:'Cliente desistiu'}});return {{ok:true}}}}catch(e){{return {{ok:false,msg:e.message,igual:antes===JSON.stringify(db)}}}}}})()")
    T('E05b', 'fechamento PENDENTE nao tem estorno', not r['ok'] and 'pendente' in r['msg'] and r['igual'], r)

    S0 = await p.js("({a:saldoProf('p1'),b:saldoProf('p2')})")  # inclui a comissao do fechamento pendente criado acima
    # --- estorno parcial (metade): saida no caixa, comissao proporcional, status continua pago
    r = await p.js("""(()=>{const e=estornar(F,{valor:73,forma:'pix',motivo:'Metade devolvida'});const f=byId('fechamentos',F);
      const mv=db.movimentos.filter(m=>m.cat==='Estorno');
      return {st:f.status,n:f.estornos.length,e:f.estornos[0],saldo:saldoEstornavel(f),mv:mv.map(m=>({tipo:m.tipo,titulo:m.titulo,desc:m.desc,valor:m.valor,forma:m.forma,data:m.data})),
              hoje:today(),com:"""+com()+""",saldoAna:saldoProf('p1'),saldoBia:saldoProf('p2')}})()""")
    r['dAna']=round(r.pop('saldoAna')-S0['a'],2); r['dBia']=round(r.pop('saldoBia')-S0['b'],2)
    T('E10a', 'parcial R$ 73,00: fechamento segue pago, saldo estornavel R$ 73,00, registro com data/hora/valor/forma/motivo/por',
      r['st']=='pago' and r['n']==1 and r['saldo']==73 and r['e']['valor']==73 and r['e']['forma']=='pix' and r['e']['motivo']=='Metade devolvida' and r['e']['por'] and r['e']['data']==r['hoje'], r)
    T('E10b', 'parcial: saida no caixa com categoria Estorno, titulo "Estorno do fechamento nº X" e motivo na descricao',
      len(r['mv'])==1 and r['mv'][0]['tipo']=='saida' and r['mv'][0]['valor']==73 and r['mv'][0]['titulo'].startswith('Estorno do fechamento nº ') and r['mv'][0]['desc']=='Metade devolvida' and r['mv'][0]['forma']=='pix', r['mv'])
    T('E10c', 'parcial: comissao proporcional (Ana devolve 20,75 e Bia 14,00); saldos caem 20,75 e 14,00',
      r['com']=={'p1':20.75,'p2':14} and r['dAna']==-20.75 and r['dBia']==-14, r)

    # --- varios parciais ate zerar (em centavos), incluindo um valor que gera dizima
    r = await p.js("""(()=>{const f=byId('fechamentos',F);const seq=[];
      estornar(F,{valor:33.33,forma:'dinheiro',motivo:'Segundo parcial'});seq.push(f.status);
      estornar(F,{valor:39.67,forma:'debito',motivo:'Terceiro, zera'});seq.push(f.status);
      return {seq,n:f.estornos.length,soma:Math.round(f.estornos.reduce((s,e)=>s+e.valor,0)*100)/100,saldo:saldoEstornavel(f),com:"""+com()+""",sa:saldoProf('p1'),sb:saldoProf('p2'),ags:db.agendamentos.filter(a=>a.fechamentoId===F).map(a=>a.status)}})()""")
    T('E11a', 'varios parciais: 73,00 + 33,33 + 39,67 = 146,00; status vira estornado so no ultimo; saldo zero',
      r['seq']==['pago','estornado'] and r['n']==3 and r['soma']==146 and r['saldo']==0, r)
    T('E11b', 'estorno total acumulado zera a comissao de cada profissional, sem sobrar nem faltar centavo',
      r['com']=={'p1':0,'p2':0} and round(r['sa']-(S0['a']-41.5),2)==0 and round(r['sb']-(S0['b']-28),2)==0, r)
    T('E11c', 'agendamentos mantem o status (pago) depois do estorno', r['ags'] and all(s=='pago' for s in r['ags']), r['ags'])
    r = await tenta(f"estornar(F,{{valor:0.01,{ok_forma}}})"); T('E11d', 'fechamento totalmente estornado nao aceita novo estorno', not r['ok'] and 'estornado' in r['msg'] and r['igual'], r)

    # --- estorno total de uma vez
    F2 = await p.js("(()=>{window.F2=__novoFech({h:660});return F2})()")
    r = await p.js("""(()=>{estornar(F2,{valor:146,forma:'credito',motivo:'Servico nao realizado'});const f=byId('fechamentos',F2);
      return {st:f.status,n:f.estornos.length,com:"""+com('F2')+"""}})()""")
    T('E12', 'estorno total de uma vez: status estornado e comissao zerada', r['st']=='estornado' and r['n']==1 and r['com']=={'p1':0,'p2':0}, r)

    # --- comissao proporcional exata em centavos (contra uma referencia independente com Fraction)
    casos = [(40, 50, [33.33, 10.01, 0.01, 106.71]), (37, 41, [0.01, 0.01, 150.04]), (33, 66, [50, 100.05, 0.01])]
    for i, (c1, c2, parts) in enumerate(casos):
        g = f"""(()=>{{db.profissionais[0].comissao={c1};db.profissionais[1].comissao={c2};
          const id=__novoFech({{h:{700+30*i},desc:0.01,gorj:0.07}});const f=byId('fechamentos',id);
          const rec={{}};db.comissoes.filter(c=>c.ref==='Fechamento nº '+f.numero).forEach(c=>rec[c.profId]=(rec[c.profId]||0)+toC(c.valor));
          const passos=[];for(const v of {json.dumps(parts)}){{const antes=db.comissoes.length;estornar(id,{{valor:v,forma:'pix',motivo:'Parcial {i}'}});
            const p={{}};db.comissoes.slice(antes).forEach(c=>p[c.profId]=(p[c.profId]||0)-toC(c.valor));passos.push(p)}}
          return {{tot:toC(f.total),rec,passos,st:f.status,liq:"""+com('id')+"""}})()"""
        r = await p.js(g)
        total = r['tot']; esp = ref_rateio(r['rec'], total, [round(v * 100) for v in parts])
        T(f'E13-{i}', f'comissao proporcional exata em centavos ({c1}%/{c2}%, parciais {parts}): igual a referencia e soma devolvida = recebida',
          r['passos'] == [{k: v for k, v in s.items() if v} for s in esp] and r['st']=='estornado' and r['liq']=={'p1':0,'p2':0}, {'obtido': r['passos'], 'esperado': esp, 'tot': total})

    # --- forma "conta" (Credito do cliente): nao mexe no caixa, lanca credito positivo
    r = await p.js("""(()=>{const id=__novoFech({h:840});const f=byId('fechamentos',id);const mv0=db.movimentos.length,s0=saldoCliente('c1'),cc0=db.contaCliente.length;
      estornar(id,{valor:50,forma:'conta',motivo:'Credito para proxima visita'});
      const l=db.contaCliente[db.contaCliente.length-1];
      return {mv:db.movimentos.length-mv0,cc:db.contaCliente.length-cc0,l,saldo:Math.round((saldoCliente('c1')-s0)*100)/100,st:f.status}})()""")
    T('E14', 'forma conta: nao gera movimento no caixa; lanca credito positivo em contaCliente e o saldo do cliente sobe',
      r['mv']==0 and r['cc']==1 and r['l']['valor']==50 and r['l']['forma']=='conta' and 'Estorno do fechamento nº' in r['l']['desc'] and r['saldo']==50 and r['st']=='pago', r)

    # --- caixa do dia reflete as saidas
    r = await p.js("""(()=>{const h=today();const a=resumoCaixa(h);const sai=db.movimentos.filter(m=>m.data===h&&m.tipo==='saida'&&m.cat==='Estorno');
      const soma=Math.round(sai.reduce((s,m)=>s+m.valor,0)*100)/100;
      db.caixaInicial[h]=0;const b=resumoCaixa(h);
      return {nSai:b.nSai,sSai:b.sSai,soma,nEstorno:sai.length,final:b.final,ent:b.sEnt,porPix:b.porForma.pix,porCred:b.porForma.credito}})()""")
    T('E15', 'resumoCaixa conta as saidas de estorno: saidas = soma dos estornos (sem credito do cliente), saldo final = entradas - saidas',
      r['nSai']==r['nEstorno'] and abs(r['sSai']-r['soma'])<1e-9 and abs(r['final']-(r['ent']-r['sSai']))<1e-9 and r['sSai']>0, r)

    # --- backup antigo (sem estornos) e esquema v3
    async def importa(txt):
        return await p.js(f"""(async()=>{{const s={json.dumps(txt)};const file=new File([s],'b.json');const dt=new DataTransfer();dt.items.add(file);const i=document.querySelector('#fileIn');i.files=dt.files;i.dispatchEvent(new Event('change'));
          await new Promise(r=>setTimeout(r,500));return {{toast:document.querySelector('#toast').textContent,v:db.v,n:db.fechamentos.length,estornos:db.fechamentos.map(f=>f.estornos),st:db.fechamentos.map(f=>f.status)}}}})()""")
    await p.js(SETUP)
    fid = await p.js("(()=>{window.F=__novoFech();return F})()")
    antigo = json.loads(await p.js("JSON.stringify(db)"))
    antigo['v'] = 2
    for f in antigo['fechamentos']: f.pop('estornos', None)
    r = await importa(json.dumps(antigo))
    T('E20a', 'backup antigo v2 (fechamento sem `estornos`) importa normalmente, migra para v3 com lista vazia', 'restaurado' in r['toast'].lower() and r['v']==3 and r['n']==1 and r['estornos']==[[]], r)
    antigo['v'] = 1; antigo.pop('config', None)
    r = await importa(json.dumps(antigo))
    T('E20b', 'backup antigo v1 (sem config nem estornos) importa e chega a v3', 'restaurado' in r['toast'].lower() and r['v']==3 and r['estornos']==[[]], r)
    # backup v3 com estornos faz ida e volta sem perda
    await p.js("estornar(db.fechamentos[0].id,{valor:20,forma:'pix',motivo:'Ida e volta'})")
    exportado = await p.js("JSON.stringify(db)")
    r = await importa(exportado)
    T('E20c', 'backup v3 com estorno: exportar e restaurar devolve exatamente os mesmos estornos', 'restaurado' in r['toast'].lower() and json.dumps(r['estornos'])==json.dumps([json.loads(exportado)['fechamentos'][0]['estornos']]), r)
    # validador: o que tem que ser recusado
    async def valida(mut):
        return await p.js(f"""(()=>{{const o=JSON.parse({json.dumps(exportado)});({mut})(o);try{{validarDb(o);return 'aceito'}}catch(e){{return e.message}}}})()""")
    r = await valida("o=>{o.fechamentos[0].estornos[0].valor=500}"); T('E21a', 'validador recusa estornos que somam mais que o total', r!='aceito', r)
    r = await valida("o=>{o.fechamentos[0].status='estornado'}"); T('E21b', 'validador recusa status estornado que nao confere com a soma', r!='aceito', r)
    r = await valida("o=>{o.fechamentos[0].status='pendente'}"); T('E21c', 'validador recusa fechamento pendente com estorno', r!='aceito', r)
    r = await valida("o=>{o.fechamentos[0].estornos[0].motivo='ab'}"); T('E21d', 'validador recusa motivo curto demais', r!='aceito', r)
    r = await valida("o=>{o.fechamentos[0].estornos[0].forma='cheque'}"); T('E21e', 'validador recusa forma inexistente', r!='aceito', r)
    r = await valida("o=>{o.fechamentos[0].estornos[0].hora='25:99'}"); T('E21f', 'validador recusa hora invalida', r!='aceito', r)
    r = await valida("o=>{o.fechamentos[0].estornos.push({...o.fechamentos[0].estornos[0]})}"); T('E21g', 'validador recusa ids de estorno repetidos', r!='aceito', r)
    r = await valida("o=>{o.fechamentos[0].estornos=[{id:'e1',data:'2026-12-01',hora:'10:00',valor:1,forma:'pix',motivo:'abc',por:'x',extra:'lixo'}]}")
    T('E21h', 'validador aceita estorno bem formado e descarta campo desconhecido', r=='aceito', r)
    r = await valida("o=>{o.fechamentos[0].status='estornado';o.fechamentos[0].estornos=[{id:'e1',data:'2026-12-01',hora:'10:00',valor:o.fechamentos[0].total,forma:'pix',motivo:'abc',por:'x'}]}")
    T('E21i', 'validador aceita fechamento estornado por inteiro', r=='aceito', r)
    r = await valida("o=>{o.v=99}"); T('E21j', 'esquema futuro continua recusado', r!='aceito', r)

    # --- interface: botao, dialogo, foco, Esc, 360 px, escape de HTML
    await p.js(SETUP)
    await p.js("""(()=>{window.F=__novoFech();db.clientes[0].nome='Cris <img src=x onerror=window.__xss=1>';save();location.hash='#/comanda/c1/'+today();render();return 1})()""")
    await asyncio.sleep(0.4)
    r = await p.js("""(()=>{const b=document.querySelector('[data-act=estornar]');return {has:!!b,txt:b&&b.textContent.trim(),svg:!!(b&&b.querySelector('svg[aria-hidden=true]')),emoji:/\\p{Extended_Pictographic}/u.test(document.querySelector('#view').textContent),h:b&&b.getBoundingClientRect().height}})()""")
    T('E30a', 'comanda mostra o botao "Estornar" com icone SVG (sem emoji) e alvo >= 40px', r['has'] and r['txt']=='Estornar' and r['svg'] and not r['emoji'] and r['h']>=40, r)
    await p.cmd('Emulation.setDeviceMetricsOverride', width=360, height=740, deviceScaleFactor=1, mobile=True)
    await p.js("window.__c0=__confirms.length");  await p.js("document.querySelector('[data-act=estornar]').focus();document.querySelector('[data-act=estornar]').click()"); await asyncio.sleep(0.4)
    r = await p.js("""(()=>{const f=dlg.querySelector('form'),v=f.elements.valor;return {open:dlg.open,titulo:dlg.querySelector('h2').textContent,valor:v.value,forma:f.elements.forma.value,motivoReq:f.elements.motivo.required,max:f.elements.motivo.maxLength,
      resumo:document.querySelector('#eResumo').textContent,aria:dlg.getAttribute('aria-labelledby')||dlg.getAttribute('aria-label')||'',scrollW:dlg.scrollWidth,clientW:dlg.clientWidth,vw:innerWidth,docW:document.documentElement.scrollWidth,
      dentro:dlg.contains(document.activeElement),modal:dlg.matches(':modal'),sel:[...dlg.querySelectorAll('[role=radio]')].map(o=>o.dataset.k)}})()""")
    dlg_dentro = r['dentro']
    T('E31a', 'dialogo abre com valor = saldo estornavel (146,00), forma original (pix), motivo obrigatorio com maxlength 200, modal e foco dentro dele',
      r['open'] and r['valor']=='146,00' and r['forma']=='pix' and r['motivoReq'] and r['max']==200 and dlg_dentro and r['modal'], r)
    T('E31b', 'resumo "Total R$ 146,00 · ja estornado R$ 0,00 · maximo R$ 146,00" e todas as formas (inclui Credito do cliente)',
      r['resumo']=='Total R$ 146,00 · já estornado R$ 0,00 · máximo R$ 146,00' and set(r['sel'])=={'pix','dinheiro','credito','debito','conta'}, r)
    T('E31c', 'dialogo em 360 px sem estourar a largura', r['scrollW']<=r['clientW'] and r['docW']<=360 and r['vw']==360, r)  # 360 literal: com estouro o innerWidth do emulador cresce junto
    # clareza do valor editavel: maximo perto do campo, saldo recalculado a cada tecla, "usar o maximo"
    async def digita(txt):
        await p.js(f"(()=>{{const i=dlg.querySelector('[name=valor]');i.value={json.dumps(txt)};i.dispatchEvent(new Event('input',{{bubbles:true}}));return 1}})()")
        return await p.js("({saldo:document.querySelector('#eSaldo').textContent,over:document.querySelector('#eSaldo').classList.contains('over')})")
    r = await p.js("({aj:document.querySelector('#eValAjuda').textContent,sd:document.querySelector('#eSaldo').textContent,desc:dlg.querySelector('[name=valor]').getAttribute('aria-describedby'),max:!!document.querySelector('[data-act=est-max]')})")
    T('E31d', 'valor editavel obvio: ajuda cita o maximo (R$ 146,00), saldo ja informado (estorno total), botao "Usar o maximo" e campo descrito por ajuda+saldo',
      'Você pode editar' in r['aj'] and 'R$ 146,00' in r['aj'] and 'Estorno total' in r['sd'] and r['max'] and r['desc']=='eValAjuda eSaldo', r)
    r1 = await digita('50,00'); r2 = await digita('999'); r3 = await digita('')
    T('E31e', 'ao editar, mostra o saldo que fica (R$ 96,00), avisa quando passa do maximo (R$ 853,00 acima) e quando esta vazio',
      r1['saldo']=='Saldo depois deste estorno: R$ 96,00' and not r1['over'] and r2['over'] and 'R$ 853,00' in r2['saldo'] and 'a partir de R$ 0,01' in r3['saldo'], [r1, r2, r3])
    await p.js("document.querySelector('[data-act=est-max]').click()")
    r = await p.js("({v:dlg.querySelector('[name=valor]').value,foco:document.activeElement.name,sd:document.querySelector('#eSaldo').textContent})")
    T('E31f', '"Usar o maximo" volta o valor a 146,00, atualiza o saldo e devolve o foco ao campo', r['v']=='146,00' and r['foco']=='valor' and 'Estorno total' in r['sd'], r)
    # forma: radiogroup acessivel (roving tabindex, setas) e ajuda do "Credito do cliente"
    r = await p.js("""(()=>{const g=dlg.querySelector('[role=radiogroup]'),rs=[...g.querySelectorAll('[role=radio]')];return {nome:g.getAttribute('aria-labelledby'),n:rs.length,tab0:rs.filter(x=>x.tabIndex===0).length,chk:rs.filter(x=>x.getAttribute('aria-checked')==='true').map(x=>x.dataset.k),tabMarcado:rs.find(x=>x.tabIndex===0).dataset.k,
      orig:rs.filter(x=>/Forma do pagamento/.test(x.textContent)).map(x=>x.dataset.k),ajuda:document.querySelector('#eFormaAjuda').textContent}})()""")
    T('E31g', 'forma e radiogroup rotulado: 5 opcoes, so a marcada (pix = original) esta no tab order, original sinalizada', r['nome']=='eFormaLbl' and r['n']==5 and r['tab0']==1 and r['chk']==['pix'] and r['tabMarcado']=='pix' and r['orig']==['pix'], r)
    await p.js("dlg.querySelector('[role=radio][tabindex=\"0\"]').focus()")
    await p.cmd('Input.dispatchKeyEvent', type='keyDown', key='ArrowDown', code='ArrowDown', windowsVirtualKeyCode=40); await p.cmd('Input.dispatchKeyEvent', type='keyUp', key='ArrowDown', code='ArrowDown', windowsVirtualKeyCode=40)
    r = await p.js("({foco:document.activeElement.dataset.k,chk:[...dlg.querySelectorAll('[role=radio][aria-checked=true]')].map(x=>x.dataset.k),oculto:dlg.querySelector('[name=forma]').value,tab0:[...dlg.querySelectorAll('[role=radio]')].filter(x=>x.tabIndex===0).length})")
    T('E31h', 'seta move foco e selecao juntos (pix -> dinheiro), atualiza o campo oculto e mantem um unico item no tab order', r['foco']=='dinheiro' and r['chk']==['dinheiro'] and r['oculto']=='dinheiro' and r['tab0']==1, r)
    await p.js("dlg.querySelector('[data-k=conta]').click()")
    r = await p.js("({aj:document.querySelector('#eFormaAjuda').textContent,oculto:dlg.querySelector('[name=forma]').value})")
    T('E31i', 'Credito do cliente: ajuda diz que devolve como saldo e nao sai do caixa', r['oculto']=='conta' and 'saldo' in r['aj'] and 'não sai do caixa' in r['aj'], r)
    await p.js("dlg.querySelector('[data-k=pix]').click()")
    # recusas pela interface: foco no campo com aria-invalid, nada gravado
    async def envia(vals, fim=False):
        # passo 1 (revisar); com fim=True, o passo 2 (confirmar) tambem e enviado
        await p.js(f"(()=>{{const f=dlg.querySelector('form');for(const [k,v] of Object.entries({json.dumps(vals)})){{if(k==='forma')dlg.querySelector('[data-k='+v+']').click();else f.elements[k].value=v}};f.requestSubmit();return 1}})()"); await asyncio.sleep(0.25)
        if fim:
            await p.js("(()=>{const f=dlg.querySelector('form');if(f&&f.dataset.passo==='confirma')f.requestSubmit();return 1})()"); await asyncio.sleep(0.25)
        return await p.js("({open:dlg.open,err:dlg.querySelector('.err')?.textContent,foco:document.activeElement.name,inv:document.activeElement.getAttribute('aria-invalid'),conf:__confirms.length-window.__c0,n:db.fechamentos[0].estornos.length})")
    r = await envia({'valor':'200,00','motivo':'Cliente desistiu'}); T('E32a', 'valor acima do saldo: erro no dialogo, foco e aria-invalid no valor, sem confirmacao', r['open'] and 'máximo' in r['err'] and r['foco']=='valor' and r['inv']=='true' and r['conf']==0 and r['n']==0, r)
    r = await envia({'valor':'0,00','motivo':'Cliente desistiu'}); T('E32b', 'valor zero: recusado com foco no valor', r['open'] and r['foco']=='valor' and r['n']==0, r)
    r = await envia({'valor':'50,00','motivo':''}); T('E32c', 'motivo vazio: recusado com foco no motivo', r['open'] and r['foco']=='motivo' and r['inv']=='true' and r['n']==0, r)
    # Esc fecha e devolve o foco ao botao
    await p.cmd('Input.dispatchKeyEvent', type='keyDown', key='Escape', code='Escape', windowsVirtualKeyCode=27); await p.cmd('Input.dispatchKeyEvent', type='keyUp', key='Escape', code='Escape', windowsVirtualKeyCode=27); await asyncio.sleep(0.3)
    r = await p.js("({open:dlg.open,foco:document.activeElement.dataset.act||document.activeElement.tagName})")
    T('E33', 'Esc fecha o dialogo e o foco volta ao botao Estornar', not r['open'] and r['foco']=='estornar', r)
    # fluxo completo: valor editado, outra forma, confirmacao final com texto, gravacao
    await p.js("document.querySelector('[data-act=estornar]').click()"); await asyncio.sleep(0.3)
    await envia({'valor':'46,5','forma':'conta','motivo':'Cliente pediu <b>credito</b>'})
    r1 = await p.js("""(()=>{const f=dlg.querySelector('form');return {open:dlg.open,passo:f.dataset.passo,tit:dlg.querySelector('#dlgTitle').textContent,painel:document.querySelector('#eConfirma').innerText,edit:document.querySelector('#eEdit').hidden,
      foco:document.activeElement.id,botoes:[...dlg.querySelectorAll('.dlg-foot .btn')].map(b=>b.textContent.trim()),n:db.fechamentos[0].estornos.length,conf:__confirms.length-window.__c0,docW:document.documentElement.scrollWidth,dlgW:dlg.scrollWidth,dlgC:dlg.clientWidth}})()""")
    T('E34p', 'confirmacao dentro do dialogo (sem confirm() nativo): painel cita valor, forma, motivo e irreversibilidade; nada gravado ainda; foco no painel; 360 px sem estouro',
      r1['open'] and r1['passo']=='confirma' and r1['tit']=='Confirmar estorno' and 'R$ 46,50' in r1['painel'] and 'Crédito do cliente' in r1['painel'] and 'não sai do caixa' in r1['painel'] and 'Cliente pediu <b>credito</b>' in r1['painel'] and 'R$ 99,50' in r1['painel'] and 'não pode ser desfeito' in r1['painel']
      and r1['edit'] and r1['foco']=='eConfirma' and r1['botoes']==['Voltar e editar','Confirmar estorno'] and r1['n']==0 and r1['conf']==0 and r1['dlgW']<=r1['dlgC'] and r1['docW']<=360, r1)
    await p.js("dlg.querySelector('[data-act=est-voltar]').click()"); await asyncio.sleep(0.2)
    r = await p.js("(()=>{const f=dlg.querySelector('form');return {passo:f.dataset.passo,v:f.elements.valor.value,fm:f.elements.forma.value,m:f.elements.motivo.value,hid:document.querySelector('#eConfirma').hidden,tit:dlg.querySelector('#dlgTitle').textContent,foot:[...dlg.querySelectorAll('.dlg-foot .btn')].map(b=>b.textContent.trim())}})()")
    T('E34q', '"Voltar e editar" reabre o passo 1 com os valores digitados preservados', r['passo']=='edita' and r['v']=='46,5' and r['fm']=='conta' and 'credito' in r['m'] and r['hid'] and r['foot']==['Cancelar','Revisar estorno'], r)
    await p.js("dlg.querySelector('form').requestSubmit()"); await asyncio.sleep(0.2)
    await p.cmd('Input.dispatchKeyEvent', type='keyDown', key='Escape', code='Escape', windowsVirtualKeyCode=27); await p.cmd('Input.dispatchKeyEvent', type='keyUp', key='Escape', code='Escape', windowsVirtualKeyCode=27); await asyncio.sleep(0.3)
    r = await p.js("({open:dlg.open,n:db.fechamentos[0].estornos.length})")
    T('E34r', 'Esc no passo de confirmacao cancela sem gravar nada', not r['open'] and r['n']==0, r)
    await p.js("document.querySelector('[data-act=estornar]').click()"); await asyncio.sleep(0.3)
    await envia({'valor':'46,5','forma':'conta','motivo':'Cliente pediu <b>credito</b>'}, fim=True); await asyncio.sleep(0.3)
    r2 = await p.js("""({open:dlg.open,conf:__confirms.length-window.__c0,f:byId('fechamentos',F),cc:db.contaCliente.length,toast:document.querySelector('#toast').textContent,
      card:document.querySelector('#view').innerText,html:document.querySelector('#view').innerHTML,xss:!!window.__xss})""")
    T('E34a', 'valor editado (46,50) gravado so apos o segundo passo, na forma escolhida, sem usar confirm() nativo; dialogo fecha',
      not r2['open'] and r2['conf']==0 and r2['f']['estornos'][0]['valor']==46.5 and r2['f']['estornos'][0]['forma']=='conta' and r2['cc']==1, r2['conf'])
    T('E34b', 'comanda mostra "Estorno parcial R$ 46,50" e o botao Estornar continua (saldo R$ 99,50)', 'Estorno parcial R$ 46,50' in r2['card'] and 'Estornar' in r2['card'], r2['card'][-300:])
    T('E34c', 'motivo e nome do cliente com HTML aparecem como texto (escapados), sem executar', '<b>credito</b>' not in r2['html'] and '&lt;b&gt;credito&lt;/b&gt;' in r2['html'] and not r2['xss'], r2['xss'])
    # estorna o resto pelo dialogo e confere o rotulo/botao
    await p.js("document.querySelector('[data-act=estornar]').click()"); await asyncio.sleep(0.3)
    pre = await p.js("dlg.querySelector('form').elements.valor.value + '|' + document.querySelector('#eResumo').textContent")
    T('E35a', 'segundo dialogo vem com o novo saldo (99,50) e o resumo atualizado', pre=='99,50|Total R$ 146,00 · já estornado R$ 46,50 · máximo R$ 99,50', pre)
    await envia({'motivo':'Resto devolvido'}, fim=True); await asyncio.sleep(0.3)
    r = await p.js("({st:db.fechamentos[0].status,card:document.querySelector('#view').innerText,btn:!!document.querySelector('[data-act=estornar]'),open:dlg.open})")
    T('E35b', 'estorno do resto: fechamento Estornado, comanda mostra "Estornado" e some o botao', r['st']=='estornado' and 'Estornado' in r['card'] and not r['btn'] and not r['open'], r)
    # ficha do cliente: aba Fechamentos
    novo_f = await p.js("(()=>{const id=__novoFech({h:900});return id})()")
    await p.js("location.hash='#/cliente/c1?tab=fechamentos';render()"); await asyncio.sleep(0.4)
    r = await p.js("""(()=>{const li=[...document.querySelectorAll('#view .li')];return {n:li.length,botoes:document.querySelectorAll('[data-act=estornar]').length,txt:li.map(x=>x.innerText.replace(/\\s+/g,' ')),docW:document.documentElement.scrollWidth,vw:innerWidth}})()""")
    T('E36', 'ficha > Fechamentos: estornado sem botao (rotulo Estornado), pago com botao Estornar; sem rolagem horizontal em 360 px',
      r['n']==2 and r['botoes']==1 and any('Estornado' in t for t in r['txt']) and r['docW']<=r['vw'], r)
    await p.js("""(()=>{const id=__novoFech({h:930,pagar:false});location.hash='#/cliente/c1?tab=fechamentos';render();return 1})()"""); await asyncio.sleep(0.4)
    r = await p.js("({rec:document.querySelectorAll('[data-act=receber]').length,est:document.querySelectorAll('[data-act=estornar]').length})")
    T('E37', 'fechamento pendente continua com "Receber" e sem "Estornar"', r['rec']==1 and r['est']==1, r)  # 1 pago (E36) + 1 pendente
    # persistencia: recarregar mantem estornos
    await p.cmd('Page.reload'); await asyncio.sleep(1.2)
    r = await p.js("({ok:typeof db!=='undefined'&&!locked,n:db.fechamentos.map(f=>f.estornos.length),v:db.v})")
    T('E40', 'depois do F5 os estornos continuam gravados (esquema v3) e o app abre sem tela de recuperacao', r['ok'] and r['n'][0]==2 and r['v']==3, r)

if __name__ == '__main__':
    asyncio.run(main())
    sys.exit(1 if E.resumo() else 0)
