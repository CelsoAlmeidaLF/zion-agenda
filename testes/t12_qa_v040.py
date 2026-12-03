"""QA independente (Thiago) da v0.4.0: criterios 1-10 conduzidos pela INTERFACE (cliques e digitacao no Chrome real), em 360 px e em desktop.
Fixtures (profissionais, servicos, clientes) entram por JS; toda ACAO do criterio e feita clicando nos controles da tela."""
import asyncio, json, re, sys
from pathlib import Path
import lib as E
from lib import T
PA = E.PORTA_APP
URL = f'http://localhost:{PA}/'

SETUP = """(()=>{db=emptyDb();
  db.profissionais.push({id:'p1',nome:'Ana',area:'Cabelos',cor:'#333333',anel:'#333333',bg:'#ffffff',comissao:40,atende:true,ativo:true,folgaDias:[],almoco:null},
                        {id:'p2',nome:'Bia',area:'Manicure',cor:'#444444',anel:'#444444',bg:'#ffffff',comissao:50,atende:true,ativo:true,folgaDias:[],almoco:null});
  db.servicos.push({id:'s1',categoria:'A',nome:'Corte',preco:100,duracao:30,profs:['p1','p2'],ativo:true},{id:'s2',categoria:'A',nome:'Mao',preco:50,duracao:60,profs:['p2','p1'],ativo:true});
  db.clientes.push({id:'c1',nome:'Cris',tel:'(11) 91111-2222',obs:'',criadoEm:today()},{id:'c2',nome:'Duda',tel:'(11) 92222-3333',obs:'',criadoEm:today()});
  window.prox=n=>{let d=addDays(today(),1);while(dateObj(d).getDay()!==n)d=addDays(d,1);return d};
  filtroProfs=null;save();location.hash='#/agenda';render();return 1})()"""

async def novo(w=360, h=800):
    p = await E.conectar(E.abrir_aba('about:blank'), w, h)
    await p.cmd('Page.addScriptToEvaluateOnNewDocument', source="window.__confirms=[];window.__conf=true;window.confirm=m=>{window.__confirms.push(m);return window.__conf}")
    await p.cmd('Page.navigate', url=URL)
    await p.esperar("typeof db!=='undefined' && document.querySelector('#view').innerHTML.length>10")
    return p

async def reset(p, extra=''):
    await p.js(SETUP + ';' + extra if False else SETUP)
    if extra: await p.js(extra)
    await p.js("render()")

async def dlg_aberto(p): await p.esperar("document.querySelector('dialog').open")
async def salvar(p, rot=None):
    await p.js("(()=>{const b=[...document.querySelectorAll('dialog button[type=submit]')].find(x=>!%s||x.textContent.includes(%s));b.click()})()" % (json.dumps(bool(rot)).lower(), json.dumps(rot or '')))
    await asyncio.sleep(0.25)
async def dlg_fechado(p): return not await p.js("document.querySelector('dialog').open")
async def erro_dlg(p): return await p.js("document.querySelector('dialog .err')?.textContent||''")
async def opcoes(p, sel): return await p.js(f"[...document.querySelectorAll({json.dumps(sel)}+' option')].map(o=>o.textContent.trim())")
async def txt(p): return await p.js("document.querySelector('#view').innerText")
async def sem_estouro(p, rot, w):
    r = await p.js("({sw:document.documentElement.scrollWidth,iw:innerWidth,dlgw:(document.querySelector('dialog[open]')||{getBoundingClientRect:()=>({right:0})}).getBoundingClientRect().right})")
    T(f'LAY-{rot}', f'{rot} sem rolagem horizontal em {w}px (scrollWidth {r["sw"]}, dialogo ate {round(r["dlgw"])})', r['sw'] <= r['iw'] + 1 and r['dlgw'] <= r['iw'] + 1, r)

async def bateria(w):
    p = await novo(w, 800 if w < 600 else 900)
    W = f'[{w}] '
    await reset(p)
    seg, ter, qua, qui, sex, sab, dom = [await p.js(f"prox({n})") for n in (1, 2, 3, 4, 5, 6, 0)]
    erros0 = len(p.erros)

    # ================= C1: horario por dia da semana (Configuracoes) =================
    await p.ir('#/config'); await sem_estouro(p, 'config', w)
    await p.clicar('[data-act=horario]'); await dlg_aberto(p); await sem_estouro(p, 'dlg-horario', w)
    await p.js("document.querySelector('dialog [data-hz=aberto][data-dia=\"0\"]').click()")  # domingo fechado
    await p.preencher('#hz1e', '09:00'); await p.preencher('#hz1s', '18:00')
    await p.js("document.querySelector('dialog [data-hz=almoco][data-dia=\"1\"]').click()")  # almoco segunda 12-13
    await salvar(p)
    h = await p.js("db.config.horario")
    T(W + 'C1a', 'Configuracoes: segunda 09:00-18:00 com almoco 12-13 e domingo fechado gravados pela tela', await dlg_fechado(p) and h['dias'][1] == {'aberto': True, 'entrada': 540, 'almoco': [720, 780], 'saida': 1080} and h['dias'][0]['aberto'] is False, h['dias'][:2])
    t = await txt(p)
    T(W + 'C1b', 'card de Configuracoes mostra o horario novo (segunda 09:00 as 18:00, almoco, domingo fechado)', '09:00' in t and '18:00' in t and 'Fechado' in t and '12:00' in t, t[:500])
    await p.ir(f'#/agenda?d={seg}'); await asyncio.sleep(0.3)
    r = await p.js("({off:document.querySelectorAll('.ag-col .off').length, aviso:!!document.querySelector('.dia-fechado'), h:document.querySelector('.ag-hours').innerText.replace(/\\s+/g,' ')})")
    T(W + 'C1c', 'agenda de segunda: grade 09-18 com a faixa do almoco marcada como fechada em cada coluna', r['off'] >= 2 and r['h'].startswith('09') and r['h'].endswith('17'), r)
    await p.clicar('[data-act=new-ag]'); await dlg_aberto(p)
    ops = await opcoes(p, '#aHora')
    T(W + 'C1d', 'dialogo de agendar em segunda: horarios 09:00..17:45, sem 12:xx', ops and ops[0] == '09:00' and ops[-1] == '17:45' and not any(o.startswith('12:') for o in ops), ops[:3] + ops[-3:])
    await p.clicar('[data-act=close-dlg]')
    # agendar no almoco pela tela (forca o horario por JS no select: a lista nao oferece)
    await p.clicar('[data-act=new-ag]'); await dlg_aberto(p)
    await p.js("(()=>{const s=document.querySelector('#aHora');s.insertAdjacentHTML('beforeend','<option value=\"750\">12:30</option>');s.value='750';document.querySelector('#aCli').value='c1'})()")
    await salvar(p, 'Agendar')
    T(W + 'C1e', 'forcar 12:30 (almoco do estudio) e recusado com "Fora do expediente"', 'expediente' in await erro_dlg(p), await erro_dlg(p))
    await p.clicar('[data-act=close-dlg]')
    # dia fechado
    await p.ir(f'#/agenda?d={dom}'); await asyncio.sleep(0.4)
    t = await txt(p)
    T(W + 'C1f', 'agenda de um dia FECHADO abre com aviso "Fechado neste dia" (sem tela de erro)', 'Fechado neste dia' in t and 'Não foi possível exibir' not in t, (t[:120], p.erros[-1:] ))
    await p.ir(f'#/agenda?d={seg}')
    # horario invalido pela tela
    await p.ir('#/config'); await p.clicar('[data-act=horario]'); await dlg_aberto(p)
    await p.preencher('#hz2e', '18:00'); await p.preencher('#hz2s', '09:00'); await salvar(p)
    T(W + 'C1g', 'entrada depois do fechamento e recusada com mensagem e o dialogo continua aberto', not await dlg_fechado(p) and 'depois da entrada' in await erro_dlg(p), await erro_dlg(p))
    await p.clicar('[data-act=close-dlg]')
    await p.cmd('Page.reload'); await p.esperar("typeof db!=='undefined' && document.querySelector('#view').innerHTML.length>10")
    h2 = await p.js("db.config.horario.dias[1]")
    T(W + 'C1h', 'F5: horario persiste', h2['entrada'] == 540 and h2['almoco'] == [720, 780], h2)

    # ================= C2: intervalo da grade =================
    for passo in (30, 60, 15):
        await p.ir('#/config'); await p.clicar('[data-act=horario]'); await dlg_aberto(p)
        await p.preencher('#hzPasso', str(passo)); await salvar(p)
        ok = await dlg_fechado(p)
        await p.ir(f'#/agenda?d={ter}'); await p.clicar('[data-act=new-ag]'); await dlg_aberto(p)
        ops = await opcoes(p, '#aHora')
        mins = [int(o[:2]) * 60 + int(o[3:5]) for o in ops]
        T(W + f'C2-{passo}', f'grade de {passo} min: dialogo de agendar oferece so multiplos de {passo} ({len(ops)} horarios)', ok and mins and all(m % passo == 0 for m in mins) and (passo == 15) == any(m % 30 for m in mins), ops[:5])
        await p.clicar('[data-act=close-dlg]')
    await p.ir('#/config'); await p.clicar('[data-act=horario]'); await dlg_aberto(p)
    await p.preencher('#hzPasso', '30'); await p.preencher('#hz2e', '08:15'); await salvar(p)
    T(W + 'C2b', 'passo 30 com entrada 08:15 recusado (nao multiplo)', not await dlg_fechado(p) and 'múltiplos' in await erro_dlg(p), await erro_dlg(p))
    await p.clicar('[data-act=close-dlg]')
    # atendimento ja gravado fora da nova grade continua visivel e editavel
    await p.js(f"db.config.horario.passo=15;db.agendamentos.push({{id:'ax',data:'{ter}',clienteId:'c1',profId:'p1',servicoId:'s1',inicio:8*60+15,duracao:30,preco:100,status:'marcado',obs:'',fechamentoId:null,comissaoPct:null}});save()")
    await p.ir('#/config'); await p.clicar('[data-act=horario]'); await dlg_aberto(p)
    await p.preencher('#hzPasso', '60'); await salvar(p)
    await p.ir(f'#/agenda?d={ter}'); await asyncio.sleep(0.3)
    vis = await p.js("[...document.querySelectorAll('.ap')].some(e=>e.innerText.includes('Cris'))")
    await p.ir('#/comanda/c1/' + ter); await p.clicar('[data-act=edit-ag]'); await dlg_aberto(p)
    ops = await opcoes(p, '#eHora')
    T(W + 'C2c', 'trocar a grade para 60 min nao esconde nem quebra atendimento das 08:15 (visivel na agenda e editavel, "fora do horario")', vis and any('08:15' in o for o in ops), ops[:4])
    await p.clicar('[data-act=close-dlg]')

    # ================= C3: folga e almoco fixos do profissional =================
    await reset(p); await p.js("db.config.horario.passo=15;save()")
    await p.ir('#/profissional/p1'); await p.clicar('[data-act=edit-prof]'); await dlg_aberto(p); await sem_estouro(p, 'dlg-prof', w)
    q = await p.js(f"dateObj('{qua}').getDay()")
    await p.js(f"document.querySelector('dialog input[name=folga][value=\"{q}\"]').click()")  # folga na quarta
    await p.preencher('dialog [name=almocoIni]', '12:00'); await p.preencher('dialog [name=almocoFim]', '13:00')
    await salvar(p)
    pr = await p.js("byId('profissionais','p1')")
    T(W + 'C3a', 'tela do profissional grava folga (quarta) e almoco 12:00-13:00', await dlg_fechado(p) and pr['folgaDias'] == [3] and pr['almoco'] == [720, 780], pr)
    t = await txt(p)
    T(W + 'C3b', 'ficha do profissional mostra a folga e o almoco', 'folga' in t.lower() and 'almoço' in t.lower(), t[:200])
    await p.ir(f'#/agenda?d={qua}'); await asyncio.sleep(0.3)
    f = await p.js("[...document.querySelectorAll('.ag-col')].map(c=>[c.getAttribute('aria-label'),[...c.querySelectorAll('.off.fixo')].map(x=>x.innerText)])")
    T(W + 'C3c', 'na quarta a coluna da Ana mostra "Folga (fixo)" e a da Bia nao', f[0][1] and 'Folga' in f[0][1][0] and not f[1][1], f)
    await p.ir(f'#/agenda?d={qui}'); await asyncio.sleep(0.3)
    f = await p.js("[...document.querySelectorAll('.ag-col')].map(c=>[c.getAttribute('aria-label'),[...c.querySelectorAll('.off.fixo')].map(x=>x.innerText)])")
    T(W + 'C3d', 'na quinta a Ana mostra "Almoco (fixo)"', f[0][1] and 'Almoço' in f[0][1][0], f)
    # tentar agendar na folga e no almoco, pela tela
    async def agendar(dia, prof, ini, srv='s1', cli='c1', extra=''):
        await p.ir(f'#/agenda?d={dia}'); await p.clicar('[data-act=new-ag]'); await dlg_aberto(p)
        await p.js(f"(()=>{{document.querySelector('#aCli').value='{cli}';document.querySelector('#aProf').value='{prof}';document.querySelector('#aProf').dispatchEvent(new Event('change',{{bubbles:true}}));document.querySelector('#aServ').value='{srv}';const s=document.querySelector('#aHora');if(![...s.options].some(o=>o.value=='{ini}'))s.insertAdjacentHTML('beforeend','<option value=\"{ini}\">x</option>');s.value='{ini}';{extra}}})()")
        await salvar(p, 'Agendar')
        return await erro_dlg(p), await dlg_fechado(p)
    e, fechou = await agendar(qua, 'p1', 600)
    T(W + 'C3e', 'agendar com a Ana na folga (quarta 10:00) e recusado: "folga fixa"', not fechou and 'folga' in e, e)
    await p.clicar('[data-act=close-dlg]')
    e, fechou = await agendar(qui, 'p1', 12 * 60 + 30)
    T(W + 'C3f', 'agendar com a Ana no almoco (quinta 12:30) e recusado: "almoco"', not fechou and 'almoço' in e, e)
    await p.clicar('[data-act=close-dlg]')
    e, fechou = await agendar(qui, 'p2', 12 * 60 + 30)
    T(W + 'C3g', 'a Bia (sem almoco fixo) agenda normalmente 12:30 na quinta', fechou, e)
    # bloqueio de um dia continua existindo
    await p.ir(f'#/agenda?d={sex}'); await p.clicar('[data-act=new-blk]'); await dlg_aberto(p)
    await p.preencher('#bMot', 'Curso'); await salvar(p)
    n = await p.js("db.bloqueios.length"); vis = await p.js("document.querySelectorAll('.blk').length")
    T(W + 'C3h', 'bloqueio de um dia pela tela continua existindo (cria e aparece na grade)', n == 1 and vis == 1, (n, vis))
    # folga/almoco nao pode estar fora da grade
    await p.ir('#/profissional/p1'); await p.clicar('[data-act=edit-prof]'); await dlg_aberto(p)
    await p.preencher('dialog [name=almocoIni]', '13:00'); await p.preencher('dialog [name=almocoFim]', '12:00'); await salvar(p)
    T(W + 'C3i', 'almoco invertido na tela do profissional e recusado', not await dlg_fechado(p) and 'depois do início' in await erro_dlg(p), await erro_dlg(p))
    await p.clicar('[data-act=close-dlg]')

    # ================= C4: cliente novo no agendamento, so nome e celular =================
    await reset(p)
    await p.ir(f'#/agenda?d={ter}'); await p.clicar('[data-act=new-ag]'); await dlg_aberto(p)
    ops = await opcoes(p, '#aCli')
    T(W + 'C4a', 'seletor de cliente: so "Escolher", "+ Novo cliente" e cadastrados (nao existe "sem cadastro")', ops[0].startswith('Escolher') and ops[1].startswith('+ Novo') and set(ops[2:]) == {'Cris', 'Duda'}, ops)
    await p.preencher('#aCli', '__novo')
    campos = await p.js("[...document.querySelectorAll('#aNovoWrap input')].map(i=>i.name)")
    T(W + 'C4b', 'cadastro rapido pede so nome e celular', campos == ['novoNome', 'novoTel'] and not await p.js("document.querySelector('#aNovoWrap').hidden"), campos)
    await p.preencher('#aNovoNome', 'Ma'); await p.preencher('#aNovoTel', '11988887777'); await salvar(p, 'Agendar')
    e1 = await erro_dlg(p)
    await p.preencher('#aNovoNome', 'Maria Silva'); await p.preencher('#aNovoTel', '1198'); await salvar(p, 'Agendar')
    e2 = await erro_dlg(p)
    T(W + 'C4c', 'nome curto e celular incompleto recusados, sem criar cliente', 'nome' in e1.lower() and 'elular' in e2 and await p.js("db.clientes.length") == 2, (e1, e2))
    await p.preencher('#aNovoTel', '(11) 91111-2222'); await salvar(p, 'Agendar')
    T(W + 'C4d', 'celular ja cadastrado recusado, sem duplicar', 'já cadastrado' in await erro_dlg(p) and await p.js("db.clientes.length") == 2, await erro_dlg(p))
    await p.preencher('#aNovoTel', '11988887777'); await salvar(p, 'Agendar')
    cl = await p.js("db.clientes.find(c=>c.nome==='Maria Silva')"); ag = await p.js("db.agendamentos.length")
    T(W + 'C4e', 'nome + celular: cliente criado ja com mascara (11) 98888-7777 e agendamento feito na mesma acao', await dlg_fechado(p) and cl and cl['tel'] == '(11) 98888-7777' and ag == 1, (cl, ag))
    # conflito: nao cria cliente orfao
    await p.clicar('[data-act=new-ag]'); await dlg_aberto(p)
    await p.js(f"(()=>{{document.querySelector('#aProf').value='p1';document.querySelector('#aProf').dispatchEvent(new Event('change',{{bubbles:true}}));document.querySelector('#aHora').value=document.querySelector('#aHora').value}})()")
    ini = await p.js("db.agendamentos[0].inicio"); pid = await p.js("db.agendamentos[0].profId")
    await p.js(f"(()=>{{document.querySelector('#aProf').value='{pid}';document.querySelector('#aProf').dispatchEvent(new Event('change',{{bubbles:true}}));document.querySelector('#aHora').value='{ini}'}})()")
    await p.preencher('#aCli', '__novo'); await p.preencher('#aNovoNome', 'Joana Souza'); await p.preencher('#aNovoTel', '11977776666'); await salvar(p, 'Agendar')
    T(W + 'C4f', 'conflito de horario com cliente novo: erro e NENHUM cliente orfao criado', 'Conflito' in await erro_dlg(p) and not await p.js("db.clientes.some(c=>c.nome==='Joana Souza')"), await erro_dlg(p))
    await p.clicar('[data-act=close-dlg]')

    # ================= C5: data passada com confirmacao =================
    await reset(p)
    ontem = await p.js("addDays(today(),-1)")
    async def passado(conf):
        await p.js(f"window.__conf={json.dumps(conf)};window.__confirms=[]")
        await p.ir('#/agenda'); await p.clicar('[data-act=new-ag]'); await dlg_aberto(p)
        await p.preencher('#aCli', 'c1'); await p.preencher('#aData', ontem)
        await p.js("document.querySelector('#aHora').value=document.querySelector('#aHora option').value")
        await salvar(p, 'Agendar')
        return await p.js("({n:db.agendamentos.length,conf:window.__confirms,aberto:document.querySelector('dialog').open,q:db.agendamentos[0]&&db.agendamentos[0].data})")
    r = await passado(False)
    T(W + 'C5a', 'data de ontem + "Cancelar" na confirmacao: nada gravado, dialogo continua aberto', r['n'] == 0 and r['aberto'] and any('já passou' in m for m in r['conf']), r)
    r = await passado(True)
    T(W + 'C5b', 'data de ontem + "OK": agendamento gravado em ontem, com a confirmacao exibida', r['n'] == 1 and r['q'] == ontem and not r['aberto'] and any('já passou' in m for m in r['conf']), r)

    # ================= C6: bloquear horario com cliente marcada =================
    await reset(p)
    await p.js(f"db.agendamentos.push({{id:'a1',data:prox(2),clienteId:'c1',profId:'p1',servicoId:'s1',inicio:600,duracao:30,preco:100,status:'confirmado',obs:'',fechamentoId:null,comissaoPct:null}},{{id:'a2',data:prox(2),clienteId:'c2',profId:'p1',servicoId:'s1',inicio:630,duracao:30,preco:100,status:'marcado',obs:'',fechamentoId:null,comissaoPct:null}});save();render()")
    await p.ir(f'#/agenda?d={ter}'); await p.clicar('[data-act=new-blk]'); await dlg_aberto(p)
    await p.js("(()=>{document.querySelector('#bProf').value='p1';document.querySelector('#bIni').value='570';document.querySelector('#bFim').value='690'})()")
    await salvar(p, 'Salvar')
    r = await p.js("({aviso:document.querySelector('#dlgAviso')?.innerText||'',btn:document.querySelector('#bSalvar').textContent,n:db.bloqueios.length,aberto:document.querySelector('dialog').open})")
    T(W + 'C6a', '1o envio: avisa e lista as 2 clientes (Cris 10:00 e Duda 10:30), botao vira "Bloquear mesmo assim", nada gravado', 'Cris' in r['aviso'] and 'Duda' in r['aviso'] and '2 atendimentos' in r['aviso'] and 'mesmo assim' in r['btn'] and r['n'] == 0 and r['aberto'], r)
    await salvar(p, 'mesmo assim')
    r = await p.js("({n:db.bloqueios.length,ags:db.agendamentos.map(a=>a.status),aberto:document.querySelector('dialog').open})")
    T(W + 'C6b', '2o envio: horario bloqueado e as clientes CONTINUAM marcadas (status preservado)', r['n'] == 1 and r['ags'] == ['confirmado', 'marcado'] and not r['aberto'], r)
    await asyncio.sleep(0.2)
    r = await p.js("({blk:document.querySelectorAll('.blk').length,ap:document.querySelectorAll('.ap').length})")
    T(W + 'C6c', 'na agenda o bloqueio e os 2 atendimentos aparecem juntos', r['blk'] == 1 and r['ap'] == 2, r)
    # mudar campo apos o aviso cancela o aviso; bloqueio em horario vazio nao avisa
    await p.clicar('[data-act=new-blk]'); await dlg_aberto(p)
    await p.js("(()=>{document.querySelector('#bProf').value='p1';document.querySelector('#bIni').value='600';document.querySelector('#bFim').value='660'})()")
    await salvar(p, 'Salvar')
    com = await p.js("!!document.querySelector('#dlgAviso .aviso')")
    await p.preencher('#bIni', '720'); await p.preencher('#bFim', '780')
    sem = await p.js("!document.querySelector('#dlgAviso .aviso')")
    await salvar(p, 'Salvar')
    T(W + 'C6d', 'mudar o horario depois do aviso limpa o aviso; horario vazio grava direto', com and sem and await p.js("db.bloqueios.length") == 2, (com, sem))
    # editar e remover bloqueio pela tela
    await p.clicar('.blk'); await dlg_aberto(p)
    tit = await p.js("document.querySelector('#dlgTitle').textContent")
    await p.clicar('[data-act=del-blk]')
    T(W + 'C6e', 'bloqueio: abrir pela grade ("Editar bloqueio") e remover', 'Editar bloqueio' in tit and await p.js("db.bloqueios.length") == 1, tit)
    # cancelado nao conta como atendimento marcado
    await p.js("db.agendamentos[0].status='cancelado';save()")
    r = await p.js("agendamentosNoBloqueio({profId:'p1',data:prox(2),inicio:570,fim:690}).length")
    T(W + 'C6f', 'agendamento cancelado nao entra no aviso do bloqueio', r == 1, r)

    # ================= C7: periodicidade e pagamento livre =================
    await reset(p)
    await p.js("db.agendamentos.push({id:'f1',data:today(),clienteId:'c1',profId:'p1',servicoId:'s1',inicio:600,duracao:30,preco:100,status:'confirmado',obs:'',fechamentoId:null,comissaoPct:null});save();render()")
    await p.ir(f'#/fechamento/c1/{await p.js("today()")}')
    t = await txt(p)
    T(W + 'C7pre', 'tela de fechamento: sem campo de gorjeta (RN-37)', 'gorjeta' not in t.lower() and not await p.js("!!document.querySelector('[name=gorjeta],#fGorj')"), t[:200])
    await p.clicar('[data-act=forma][data-k=pix]'); await p.clicar('button[type=submit]'); await asyncio.sleep(0.3)
    fz = await p.js("({f:db.fechamentos[0],c:db.comissoes.map(c=>c.valor)})")
    T(W + 'C7pre2', 'fechamento novo grava gorjeta 0 e comissao so do % (40,00)', fz['f']['gorjeta'] == 0 and fz['c'] == [40], fz)
    hoje = await p.js("today()")
    exp = {'semanal': await p.js("periodoComissao(today(),'semanal')"), 'quinzenal': await p.js("periodoComissao(today(),'quinzenal')"), 'mensal': await p.js("periodoComissao(today(),'mensal')")}
    for tipo, nome in (('semanal', 'Semanal'), ('quinzenal', 'Quinzenal'), ('mensal', 'Mensal')):
        await p.ir('#/config'); await p.clicar('[data-act=periodo-comissao]'); await dlg_aberto(p)
        if tipo == 'semanal': await sem_estouro(p, 'dlg-periodo', w)
        await p.preencher('#cpPer', tipo); await salvar(p)
        cfg = (await txt(p))
        await p.ir('#/profissional/p1'); t = await txt(p)
        fim = exp[tipo]['fim']; ini = exp[tipo]['ini']
        dia_fim = int(fim[8:])
        T(W + f'C7-{tipo}', f'{nome}: Config mostra "{nome}"; ficha mostra "Comissoes do periodo ({tipo})", saldo R$ 40,00 e vencimento {fim}', nome in cfg and f'período ({tipo})' in t and 'R$\xa040,00' in t.replace('R$ 40,00', 'R$\xa040,00') and 'Próximo pagamento' in t and str(dia_fim) in t.split('Próximo pagamento')[1][:60], (exp[tipo], t.split('Próximo pagamento')[1][:80] if 'Próximo pagamento' in t else t[:150]))
    # pagamento livre
    await p.ir('#/profissional/p1'); await p.clicar('[data-act=pay-comm]'); await dlg_aberto(p); await sem_estouro(p, 'dlg-pagar', w)
    pre = await p.js("document.querySelector('#pcVal').value")
    await p.preencher('#pcVal', '10,00'); await salvar(p)
    s1 = await p.js("saldoProf('p1')")
    await p.clicar('[data-act=pay-comm]'); await dlg_aberto(p)
    await p.preencher('#pcVal', '50,00'); aviso = await p.js("document.querySelector('#pcSaldoDepois').textContent")
    await salvar(p)
    s2 = await p.js("saldoProf('p1')")
    T(W + 'C7a', 'pagar: sugere o saldo (40,00); pagar menos (10) deixa 30; pagar mais (50) vira adiantamento com aviso e saldo -20', pre == '40,00' and s1 == 30 and s2 == -20 and 'Adiantamento' in aviso, (pre, s1, s2, aviso))
    t = await txt(p)
    per = await p.js("comissaoDoPeriodo('p1',periodoComissao())")
    neg = [l for l in t.replace('\xa0', ' ').split('\n') if '20,00' in l]
    print('   [info] C7b linhas com 20,00:', neg[:3], flush=True)
    T(W + 'C7b', 'saldo do periodo nao e afetado pelos pagamentos (continua 40,00 gerado) e a ficha mostra o saldo negativo (20,00)', per == 40 and any('-' in l or '−' in l for l in neg), (per, neg[:3]))
    await p.clicar('[data-act=pay-comm]'); await dlg_aberto(p)
    rs = []
    for v in ('0', 'abc', '', '1e2', '2000000000'):
        await p.preencher('#pcVal', v); await salvar(p); rs.append(await erro_dlg(p))
    T(W + 'C7c', 'valores invalidos (0, abc, vazio, 1e2, acima do limite) recusados com mensagem', all(rs), rs)
    await p.clicar('[data-act=close-dlg]')
    mv = await p.js("db.movimentos.filter(m=>m.cat==='Comissão').map(m=>m.valor)")
    T(W + 'C7d', 'cada pagamento lancou saida no caixa (10 e 50)', mv == [10, 50], mv)
    # periodo semanal: confere contra calendario
    r = await p.js("[periodoComissao('2026-12-02','semanal'),periodoComissao('2026-12-16','quinzenal'),periodoComissao('2028-02-10','mensal'),periodoComissao('2026-12-06','semanal'),periodoComissao('2026-12-07','semanal')]")
    T(W + 'C7e', 'calendario: 02/12 semanal 30/11-06/12; 16/12 quinzenal 16-31; fev/2028 mensal 01-29; domingo 06/12 e segunda 07/12 caem em semanas diferentes',
      r[0] == {'ini': '2026-11-30', 'fim': '2026-12-06'} and r[1] == {'ini': '2026-12-16', 'fim': '2026-12-31'} and r[2] == {'ini': '2028-02-01', 'fim': '2028-02-29'} and r[3]['fim'] == '2026-12-06' and r[4]['ini'] == '2026-12-07', r)

    # ================= C8: gorjeta nao existe =================
    await reset(p)
    await p.js("""(()=>{db.agendamentos.push({id:'g1',data:addDays(today(),-3),clienteId:'c1',profId:'p1',servicoId:'s1',inicio:600,duracao:30,preco:100,status:'pago',obs:'',fechamentoId:'F1',comissaoPct:null});
      db.fechamentos.push({id:'F1',numero:'000001',data:addDays(today(),-3),hora:'10:30',clienteId:'c1',dataAtendimento:addDays(today(),-3),itens:['g1'],subtotal:100,desconto:0,gorjeta:17.77,total:117.77,forma:'pix',status:'pago',estornos:[]});
      db.comissoes.push({id:'cm1',profId:'p1',data:addDays(today(),-3),hora:'10:30',desc:'Corte',ref:'Fechamento nº 000001',cliente:'Cris',valor:57.77});save();render()})()""")
    d3 = await p.js("addDays(today(),-3)")
    await p.ir(f'#/comanda/c1/{d3}'); t = await txt(p)
    T(W + 'C8a', 'fechamento antigo com gorjeta: aparece SO como consulta ("Gorjeta lancada na epoca: R$ 17,77"), total preservado', 'Gorjeta lançada na época' in t and '17,77' in t and '117,77' in t, t[:400])
    await p.ir('#/cliente/c1?tab=fechamentos'); t = await txt(p)
    T(W + 'C8b', 'ficha do cliente (Fechamentos) mostra o fechamento antigo, valor 117,77', '117,77' in t, t[:300])
    await p.js("db.agendamentos.push({id:'g2',data:today(),clienteId:'c2',profId:'p2',servicoId:'s1',inicio:660,duracao:30,preco:100,status:'marcado',obs:'',fechamentoId:null,comissaoPct:null});save()")
    await p.ir(f'#/comanda/c2/{await p.js("today()")}'); t1 = await txt(p)
    await p.ir(f'#/fechamento/c2/{await p.js("today()")}'); t2 = await txt(p)
    tudo = await p.js("document.body.innerText")
    novas = await p.js("document.querySelectorAll('[name=gorjeta],[id*=orj],[data-act*=orj]').length")
    T(W + 'C8c', 'comanda e fechamento de cliente com atendimento novo: nenhuma ocorrencia de "gorjeta"/campo de gorjeta', 'gorjeta' not in (t1 + t2).lower() and novas == 0, (novas,))
    fonte = ''.join(f.read_text(encoding='utf-8') + '\n' for f in sorted(Path('../src').rglob('*.js')))
    linhas = [l.strip()[:120] for l in fonte.splitlines() if re.search(r'[Gg]orjeta', l) and ('<' in l and '`' in l)]
    T(W + 'C8d', 'nenhuma linha de template de tela em src/**/*.js oferece lancar gorjeta (so a consulta do historico)', all('lançada na época' in l or 'fech.gorjeta' in l or 'f.gorjeta' in l for l in linhas), linhas)

    # ================= C9: % de comissao por servico =================
    await reset(p)
    await p.js(f"db.agendamentos.push({{id:'r1',data:today(),clienteId:'c1',profId:'p1',servicoId:'s1',inicio:600,duracao:30,preco:100,status:'marcado',obs:'',fechamentoId:null,comissaoPct:null}},{{id:'r2',data:today(),clienteId:'c1',profId:'p1',servicoId:'s2',inicio:660,duracao:60,preco:50,status:'marcado',obs:'',fechamentoId:null,comissaoPct:null}});save()")
    await p.ir('#/profissional/p1'); await p.clicar('[data-act=new-regra]'); await dlg_aberto(p); await sem_estouro(p, 'dlg-regra', w)
    await p.preencher('#rServ', 's1'); await p.preencher('#rPct', '101'); await salvar(p); e1 = await erro_dlg(p)
    await p.preencher('#rPct', '12,555'); await salvar(p); e2 = await erro_dlg(p)
    await p.preencher('#rPct', '60'); await salvar(p)
    t = await txt(p)
    T(W + 'C9a', 'regra Corte=60% criada pela tela da Ana; 101 e 12,555 recusados; lista mostra "Corte 60%"', e1 and e2 and await dlg_fechado(p) and 'Corte' in t and '60%' in t, (e1, e2))
    await p.clicar('[data-act=new-regra]'); await dlg_aberto(p)
    ops = await opcoes(p, '#rServ')
    T(W + 'C9b', 'nova regra nao oferece o servico que ja tem regra (sem duplicar)', not any('Corte' in o for o in ops) and any('Mao' in o for o in ops), ops)
    await p.clicar('[data-act=close-dlg]')
    await p.ir(f'#/fechamento/c1/{await p.js("today()")}'); await p.clicar('[data-act=forma][data-k=pix]'); await p.clicar('button[type=submit]'); await asyncio.sleep(0.3)
    cm = await p.js("({v:db.comissoes.map(c=>c.valor),pct:db.agendamentos.map(a=>a.comissaoPct)})")
    T(W + 'C9c', 'fechamento: Corte 100 x 60% = 60,00 (regra) + Mao 50 x 40% (padrao da Ana) = 20,00; % congelado [60,40]', cm['v'] == [60, 20] and cm['pct'] == [60, 40], cm)
    await p.ir('#/profissional/p1'); await p.clicar('[data-act=edit-regra]'); await dlg_aberto(p)
    await p.preencher('#rPct', '10'); await salvar(p)
    cm = await p.js("({v:db.comissoes.map(c=>c.valor),pct:db.agendamentos.map(a=>a.comissaoPct)})")
    T(W + 'C9d', 'editar a regra para 10% depois do fechamento NAO altera o fechamento ja feito', cm['v'] == [60, 20] and cm['pct'] == [60, 40], cm)
    await p.clicar('[data-act=del-regra]'); await asyncio.sleep(0.2)
    T(W + 'C9e', 'excluir a regra: some da lista e o padrao volta a valer (pctEfetivo=40)', await p.js("db.regrasComissao.length") == 0 and await p.js("pctEfetivo('p1','s1')") == 40, await p.js("db.regrasComissao"))
    await p.js("pctEfetivo")  # noqa

    # ================= C10: comissao no estorno =================
    await reset(p)
    await p.js(f"db.agendamentos.push({{id:'e1',data:today(),clienteId:'c1',profId:'p1',servicoId:'s1',inicio:600,duracao:30,preco:100,status:'marcado',obs:'',fechamentoId:null,comissaoPct:null}},{{id:'e2',data:today(),clienteId:'c1',profId:'p2',servicoId:'s2',inicio:660,duracao:60,preco:50,status:'marcado',obs:'',fechamentoId:null,comissaoPct:null}});save()")
    await p.ir(f'#/fechamento/c1/{await p.js("today()")}'); await p.clicar('[data-act=forma][data-k=pix]'); await p.clicar('button[type=submit]'); await asyncio.sleep(0.3)
    com = await p.js("db.comissoes.map(c=>[c.profId,c.valor])")
    T(W + 'C10pre', 'fechamento 150,00 com 2 profissionais: Ana 40,00 e Bia 25,00', com == [['p1', 40], ['p2', 25]], com)
    # Ana ja recebeu a comissao: pagar 40 pela tela
    await p.ir('#/profissional/p1'); await p.clicar('[data-act=pay-comm]'); await dlg_aberto(p); await salvar(p)
    await p.ir(f'#/comanda/c1/{await p.js("today()")}'); await p.clicar('[data-act=estornar]'); await dlg_aberto(p); await sem_estouro(p, 'dlg-estorno', w)
    await p.preencher('#eVal', '75,00')
    v = await p.js("({ana:document.querySelector('[name=com-p1]').value,bia:document.querySelector('[name=com-p2]').value,av:[...document.querySelectorAll('.est-com-aviso')].map(x=>x.textContent),sug:[...document.querySelectorAll('.est-com-sug')].map(x=>x.textContent)})")
    T(W + 'C10a', 'estorno de 75,00 (metade): sugestao proporcional Ana 20,00 e Bia 12,50, mostrada por profissional', v['ana'] == '20,00' and v['bia'] == '12,50' and 'Sugerido' in v['sug'][0], v)
    T(W + 'C10b', 'Ana ja recebeu (saldo 0): aviso "saldo ficara negativo em R$ 20,00 e sera descontado no proximo pagamento"; Bia (nao paga) so informa saldo', 'negativo' in v['av'][0] and '20,00' in v['av'][0] and 'descontado' in v['av'][0] and 'negativo' not in v['av'][1], v['av'])
    await p.clicar('[data-act=est-com-zero][data-prof=p1]')
    v = await p.js("({ana:document.querySelector('[name=com-p1]').value,av:document.querySelectorAll('.est-com-aviso')[0].textContent})")
    T(W + 'C10c', '"Nao devolver" zera a comissao da Ana e o aviso diz "nao devolve comissao"', v['ana'] == '0,00' and 'não devolve' in v['av'], v)
    await p.preencher('[name=com-p2]', '10,00'); await p.preencher('#eMot', 'cliente desistiu')
    await salvar(p, 'Revisar')
    cf = await p.js("({c:document.querySelector('#cComs').textContent,tit:document.querySelector('#dlgTitle').textContent})")
    T(W + 'C10d', 'revisao mostra a comissao editada: "Ana: nao devolve · Bia: R$ 10,00"', 'Ana: não devolve' in cf['c'] and 'Bia: R$' in cf['c'] and '10,00' in cf['c'], cf)
    await salvar(p, 'Confirmar')
    est = await p.js("({e:db.fechamentos[0].estornos[0],neg:db.comissoes.filter(c=>c.valor<0&&c.desc!=='Pagamento de comissões'),sB:saldoProf('p2'),sA:saldoProf('p1'),st:db.fechamentos[0].status,cx:db.movimentos.filter(m=>m.cat==='Estorno').map(m=>m.valor)})")
    T(W + 'C10e', 'estorno gravado: so a Bia devolve 10,00 (editado), Ana 0; saldo Ana 0 / Bia 15,00; caixa saiu 75,00; fechamento segue Pago (parcial)',
      est['e']['valor'] == 75 and est['e']['comissoes'] == [{'profId': 'p2', 'valor': 10}] and [c['valor'] for c in est['neg']] == [-10] and est['sB'] == 15 and est['sA'] == 0 and est['st'] == 'pago' and est['cx'] == [75], est)
    # segundo estorno (zera): sugestao devolve o que falta
    await p.ir(f'#/comanda/c1/{await p.js("today()")}'); await p.clicar('[data-act=estornar]'); await dlg_aberto(p)
    v = await p.js("({v:document.querySelector('#eVal').value,ana:document.querySelector('[name=com-p1]').value,bia:document.querySelector('[name=com-p2]').value,meta:[...document.querySelectorAll('.est-com-meta')].map(x=>x.textContent)})")
    T(W + 'C10f', '2o estorno (restante 75,00): sugestao = o que falta devolver (Ana 40,00 e Bia 15,00)', v['v'] == '75,00' and v['ana'] == '40,00' and v['bia'] == '15,00', v)
    await p.preencher('[name=com-p2]', '16,00')
    av = await p.js("document.querySelectorAll('.est-com-aviso')[1].textContent")
    await p.preencher('#eMot', 'resto'); await salvar(p, 'Revisar'); err = await erro_dlg(p); abertoRev = await p.js("document.querySelector('dialog form').dataset.passo")
    T(W + 'C10g', 'comissao acima do que falta devolver (Bia 16,00 > 15,00) e sinalizada e bloqueada na revisao', 'Passa do máximo' in av and abertoRev != 'confirma', (av, err, abertoRev))
    await p.clicar('[data-act=close-dlg]')


async def extras(w):
    p = await novo(w, 800 if w < 600 else 900)
    W = f'[{w}] '
    await reset(p)
    seg, ter, qua = [await p.js(f"prox({n})") for n in (1, 2, 3)]
    AG = lambda id, d, cid, pid, sid, ini, dur, preco, st='marcado': f"{{id:'{id}',data:'{d}',clienteId:'{cid}',profId:'{pid}',servicoId:'{sid}',inicio:{ini},duracao:{dur},preco:{preco},status:'{st}',obs:'',fechamentoId:null,comissaoPct:null}}"

    # --- B-40-01: salvar Identificacao nao pode apagar o resto da configuracao ---
    await p.ir('#/config'); await p.clicar('[data-act=config]'); await dlg_aberto(p)
    await p.preencher('dialog [name=usuario]', 'Fabiane'); await salvar(p)
    cfg = await p.js("Object.keys(JSON.parse(localStorage.getItem('zion-agenda.v1')).config).sort()")
    T(W + 'X01', 'salvar "Identificacao" preserva horario e periodicidade e o dialogo fecha sem erro', await dlg_fechado(p) and cfg == ['comissaoPeriodo', 'estabelecimento', 'horario', 'lembreteBackupDias', 'seguranca', 'usuario'], (cfg, await erro_dlg(p)))
    await p.cmd('Page.reload'); await p.esperar("typeof db!=='undefined' && document.querySelector('#view').innerHTML.length>10")
    t = await p.js("document.body.innerText")
    await p.ir('#/config'); await p.clicar('[data-act=horario]'); await dlg_aberto(p); await p.preencher('#hzPasso', '30'); await salvar(p)
    await p.clicar('[data-act=periodo-comissao]'); await dlg_aberto(p); await p.preencher('#cpPer', 'quinzenal'); await salvar(p)
    c = await p.js("({p:db.config.horario.passo,c:db.config.comissaoPeriodo,u:db.config.usuario})")
    T(W + 'X01b', 'Identificacao salva, F5 sem tela de recuperacao, e depois horario (30 min) e comissoes (quinzenal) editaveis e gravados', 'Recuperação' not in t and c == {'p': 30, 'c': 'quinzenal', 'u': 'Fabiane'}, (c, t[:60]))
    await reset(p)

    # --- editar / remarcar ---
    await p.js(f"db.agendamentos.push({AG('a1', ter, 'c1', 'p1', 's1', 600, 30, 100, 'confirmado')},{AG('a2', ter, 'c2', 'p1', 's1', 660, 30, 100)});save()")
    await p.ir(f'#/comanda/c1/{ter}'); await p.clicar('[data-act=edit-ag]'); await dlg_aberto(p); await sem_estouro(p, 'dlg-editar', w)
    await p.preencher('#ePreco', '120,00'); await salvar(p)
    a = await p.js("byId('agendamentos','a1')")
    T(W + 'X02', 'editar so o preco (120,00): grava, mantem horario e o status Confirmado', a['preco'] == 120 and a['status'] == 'confirmado' and a['inicio'] == 600, a)
    await p.clicar('[data-act=edit-ag]'); await dlg_aberto(p)
    await p.preencher('#eHora', '690'); await salvar(p)
    a = await p.js("byId('agendamentos','a1')")
    T(W + 'X03', 'remarcar 10:00 -> 11:30: grava e Confirmado volta para Marcado (RN-21)', a['inicio'] == 690 and a['status'] == 'marcado', a)
    await p.clicar('[data-act=edit-ag]'); await dlg_aberto(p)
    await p.preencher('#eHora', '660'); await salvar(p)
    T(W + 'X04', 'remarcar para cima da Duda (11:00 da mesma profissional): "Conflito" e nada muda', 'Conflito' in await erro_dlg(p) and await p.js("byId('agendamentos','a1').inicio") == 690, await erro_dlg(p))
    await p.preencher('#eServ', 's2'); await p.js("document.querySelector('#eServ').dispatchEvent(new Event('change',{bubbles:true}))")
    pv = await p.js("document.querySelector('#ePreco').value")
    await p.preencher('#eHora', '690'); await salvar(p)
    a = await p.js("byId('agendamentos','a1')")
    T(W + 'X05', 'trocar para Mao: preco acompanha o servico (50,00) e duracao vira 60 min', pv == '50,00' and a['servicoId'] == 's2' and a['duracao'] == 60 and a['preco'] == 50, (pv, a))
    await p.clicar('[data-act=edit-ag]'); await dlg_aberto(p)
    await p.preencher('#eData', qua); await salvar(p)
    h = await p.js("location.hash")
    T(W + 'X06', 'remarcar para outro dia: vai para a comanda do novo dia', qua in h and await p.js("byId('agendamentos','a1').data") == qua, h)
    await p.js("window.__conf=false"); await p.clicar('[data-act=edit-ag]'); await dlg_aberto(p)
    ont = await p.js("addDays(today(),-2)"); await p.preencher('#eData', ont); await salvar(p)
    T(W + 'X07', 'remarcar para data passada pede confirmacao; "Cancelar" nao grava', await p.js("byId('agendamentos','a1').data") == qua and any('já passou' in m for m in await p.js("window.__confirms")), await p.js("window.__confirms"))
    await p.js("window.__conf=true"); await salvar(p)
    T(W + 'X08', 'remarcar para data passada com "OK" grava', await p.js("byId('agendamentos','a1').data") == ont, await p.js("byId('agendamentos','a1').data"))
    # item pago nao edita
    await p.js("(()=>{const a=byId('agendamentos','a2');fechar({clienteId:'c2',data:a.data,forma:'pix'});render()})()")
    await p.ir(f'#/comanda/c2/{ter}')
    T(W + 'X09', 'item ja fechado/pago nao oferece "editar"', await p.js("document.querySelectorAll('[data-act=edit-ag]').length") == 0, '')

    # --- exclusao de item (del-ag) nao deve abrir outra tela ---
    await reset(p); await p.js(f"db.agendamentos.push({AG('d1', ter, 'c1', 'p1', 's1', 600, 30, 100)});save()")
    await p.ir(f'#/comanda/c1/{ter}')
    if await p.js("!!document.querySelector('[data-act=del-ag]')"):
        await p.clicar('[data-act=del-ag]'); await asyncio.sleep(0.3)
        r = await p.js("({n:db.agendamentos.length,dlg:document.querySelector('dialog').open,tit:document.querySelector('dialog #dlgTitle')?.textContent})")
        T(W + 'X10', 'excluir item da comanda: exclui e NAO abre o dialogo "Bloquear horario"', r['n'] == 0 and not r['dlg'], r)
        await p.js("document.querySelector('dialog').open&&document.querySelector('dialog').close()")
    else: T(W + 'X10', 'botao excluir item existe', False, 'nao achei')

    # --- inativar profissional ---
    await reset(p); await p.js(f"db.agendamentos.push({AG('i1', ter, 'c1', 'p2', 's1', 600, 30, 100)},{AG('i2', seg, 'c2', 'p2', 's1', 600, 30, 100)});save()")
    await p.ir('#/profissional/p2'); await p.clicar('[data-act=inativar-prof]'); await dlg_aberto(p)
    t = await p.js("document.querySelector('dialog .dlg-body').innerText")
    T(W + 'X11', 'inativar: dialogo lista os 2 atendimentos futuros antes de confirmar', '2 atendimentos futuros' in t and 'Cris' in t and 'Duda' in t, t[:200])
    await p.clicar('[data-act=confirm-inativar]'); await asyncio.sleep(0.3)
    await p.ir('#/equipe'); t = await txt(p)
    await p.ir(f'#/agenda?d={ter}'); cols = await p.js("[...document.querySelectorAll('.ag-col')].map(c=>c.getAttribute('aria-label'))")
    await p.clicar('[data-act=new-ag]'); await dlg_aberto(p); pops = await opcoes(p, '#aProf'); await p.clicar('[data-act=close-dlg]')
    T(W + 'X12', 'profissional inativo: aparece em "Inativos (1)", some da agenda e do novo agendamento; atendimentos antigos preservados', 'inativos (1)' in t.lower() and cols == ['Ana'] and not any('Bia' in o for o in pops) and await p.js("db.agendamentos.length") == 2, (cols, pops))
    await p.ir('#/profissional/p2'); await p.clicar('[data-act=reativar-prof]'); await asyncio.sleep(0.2)
    T(W + 'X13', 'reativar: volta para a agenda', await p.js("byId('profissionais','p2').ativo") is True, '')

    # --- servicos: duracao livre, desativar/excluir ---
    await reset(p); await p.js(f"db.agendamentos.push({AG('v1', ter, 'c1', 'p1', 's1', 600, 30, 100)});save()")
    await p.ir('#/servicos'); await p.clicar('[data-act=new-serv]'); await dlg_aberto(p); await sem_estouro(p, 'dlg-servico', w)
    res = {}
    for dur in ('5', '720', '45', '0', '725', '37', '4'):
        await p.preencher('#sNome', f'Svc{dur}'); await p.preencher('#sCat', 'T'); await p.preencher('#sPreco', '10,00'); await p.preencher('#sDur', dur)
        await p.js("document.querySelectorAll('dialog [name=profs]').forEach(c=>{if(!c.checked)c.click()})")
        await salvar(p, 'Salvar')
        ok = await dlg_fechado(p); res[dur] = ok
        if ok: await p.clicar('[data-act=new-serv]'); await dlg_aberto(p)
    T(W + 'X14', 'duracao de servico: 5, 45 e 720 aceitas; 0, 4, 37 e 725 recusadas', res['5'] and res['720'] and res['45'] and not res['0'] and not res['725'] and not res['37'] and not res['4'], res)
    await p.js("document.querySelector('dialog')?.open&&document.querySelector('dialog').close()")
    await p.ir('#/servicos'); await p.clicar('[data-act=edit-serv]', 'Corte'); await dlg_aberto(p)
    bt = await p.js("[...document.querySelectorAll('dialog .dlg-foot button')].map(b=>b.textContent.trim())")
    T(W + 'X15', 'servico JA usado: so oferece Desativar (sem Excluir)', 'Desativar' in bt and 'Excluir' not in bt, bt)
    await p.clicar('[data-act=desativar-serv]'); await asyncio.sleep(0.3)
    await p.ir(f'#/agenda?d={ter}'); await p.clicar('[data-act=new-ag]'); await dlg_aberto(p); sops = await opcoes(p, '#aServ'); await p.clicar('[data-act=close-dlg]')
    await p.ir(f'#/comanda/c1/{ter}'); t = await txt(p)
    T(W + 'X16', 'servico desativado: some do novo agendamento, mas o nome continua no agendamento antigo', not any('Corte' in o for o in sops) and 'Corte' in t, sops)


    # --- capturas para inspecao visual ---
    await reset(p)
    await p.js(f"db.config.horario.dias[1]={{aberto:true,entrada:540,almoco:[720,780],saida:1080}};db.profissionais[0].folgaDias=[3];db.profissionais[0].almoco=[720,780];db.agendamentos.push({AG('z1', ter, 'c1', 'p1', 's1', 600, 30, 100, 'confirmado')},{AG('z2', ter, 'c2', 'p2', 's2', 660, 60, 50)});db.bloqueios.push({{id:'b1',profId:'p2',data:'{ter}',inicio:840,fim:900,motivo:'Curso'}});save()")
    await p.ir(f'#/agenda?d={ter}'); await asyncio.sleep(0.4); await p.foto(f'qa_{w}_agenda.png')
    await p.ir(f'#/agenda?d={qua}'); await asyncio.sleep(0.4); await p.foto(f'qa_{w}_agenda_folga.png')
    await p.ir('#/config'); await asyncio.sleep(0.3); await p.foto(f'qa_{w}_config.png')
    await p.clicar('[data-act=horario]'); await dlg_aberto(p); await p.foto(f'qa_{w}_horario.png'); await p.clicar('[data-act=close-dlg]')
    await p.ir('#/profissional/p1'); await asyncio.sleep(0.3); await p.foto(f'qa_{w}_prof.png')
    await p.clicar('[data-act=edit-prof]'); await dlg_aberto(p); await p.foto(f'qa_{w}_prof_dlg.png'); await p.clicar('[data-act=close-dlg]')
    await p.ir(f'#/agenda?d={ter}'); await p.clicar('[data-act=new-blk]'); await dlg_aberto(p)
    await p.js("(()=>{document.querySelector('#bProf').value='p1';document.querySelector('#bIni').value='570';document.querySelector('#bFim').value='690'})()")
    await salvar(p, 'Salvar'); await p.foto(f'qa_{w}_bloqueio_aviso.png')

    # --- dia fechado: outros caminhos que passam por janelaDoDia ---
    await reset(p)
    await p.js(f"db.config.horario.dias[dateObj('{ter}').getDay()].aberto=false;db.agendamentos.push({AG('k1', ter, 'c1', 'p1', 's1', 600, 30, 100)});save()")
    await p.ir(f'#/agenda?d={qua}'); await p.clicar('[data-act=new-blk]'); await dlg_aberto(p)
    n0 = len(p.erros)
    await p.preencher('#bData', ter)
    await asyncio.sleep(0.3)
    T(W + 'X18', 'Bloquear horario: escolher uma data de dia FECHADO no dialogo nao gera erro de script', len(p.erros) == n0, p.erros[n0:][:1])
    await p.clicar('[data-act=close-dlg]')
    await p.ir(f'#/agenda?d={ter}'); await asyncio.sleep(0.3)
    t = await txt(p)
    T(W + 'X19', 'dia fechado COM atendimento ja marcado ainda abre e mostra o atendimento ("continuam aparecendo")', 'Cris' in t and 'Fechado neste dia' in t, t[:120])
    await p.js(f"location.hash='#/agenda?d={qua}'")
    await p.js("db.config.horario.dias[dateObj(today()).getDay()].aberto=false;save()")
    await p.cmd('Page.reload'); await asyncio.sleep(1.2)
    t = await p.js("document.querySelector('#view').innerText")
    T(W + 'X20', 'abrir o app (agenda de HOJE) num dia em que o estudio esta fechado: mostra a agenda com aviso, nao a tela de erro', 'Não foi possível exibir' not in t, t[:100])

    # --- duas abas ---
    await reset(p)
    p2 = await novo(w, 800 if w < 600 else 900)
    await p.cmd('Page.bringToFront'); await p.js("location.hash='#/config'"); await asyncio.sleep(0.5)
    await p.clicar('[data-act=periodo-comissao]'); await dlg_aberto(p); await p.preencher('#cpPer', 'semanal'); await salvar(p)
    await p2.cmd('Page.bringToFront'); await p2.js("location.hash='#/config'"); await asyncio.sleep(0.8)
    # p2 pode ter sido recarregada pelo evento storage; forcar uma gravacao com dados velhos
    await p2.js("revCarregada=revCarregada-1")
    await p2.clicar('[data-act=periodo-comissao]'); await dlg_aberto(p2); await p2.preencher('#cpPer', 'quinzenal'); await salvar(p2)
    r = await p2.js("({toast:document.querySelector('#toast').textContent,per:db.config.comissaoPeriodo,disco:JSON.parse(localStorage.getItem('zion-agenda.v1')).config.comissaoPeriodo})")
    T(W + 'X17', 'duas abas: gravacao com dados velhos e recusada com aviso "alterados em outra aba" e a tela recarrega o que ja estava gravado (semanal)', 'outra aba' in r['toast'] and r['per'] == 'semanal' and r['disco'] == 'semanal', r)

async def principal():
    for w in (360, 1440):
        await bateria(w)
        await extras(w)
    # emoji como icone: varre fontes e telas
    fontes = ''.join(f.read_text(encoding='utf-8') for f in sorted(Path('../src').rglob('*.js'))) + ''.join(open(f'../{f}', encoding='utf-8').read() for f in ('index.html', 'app.css', 'sw.js'))
    emo = re.findall(r'[\U0001F300-\U0001FAFF☀-➿⭐⬆✅❌]', fontes)
    T('EMO', 'nenhum emoji nos fontes da aplicacao (src/**/*.js, index.html, app.css, sw.js)', not emo, emo[:10])
    sys.exit(1 if E.resumo() else 0)

asyncio.run(principal())
