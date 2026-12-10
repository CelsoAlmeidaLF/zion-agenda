"""ZION Agenda v0.5.0 (rodada do cadastro do profissional, 02/12/2026, RN-47): "Serviços que faz" no lugar de Área e almoço com
horários da grade de Configurações. Conduzido pela INTERFACE no Chrome real, em 360 e 1440 px.
Cobre: vínculo nos dois sentidos (profissional <-> serviço), serviço inativo preservado, sem Área na tela, backup antigo com
área abrindo, lista/ficha/agendamento mostrando os serviços, aviso de "sem serviços", filtro e Marcar todos, almoço com as
opções da grade (15, 30 e 60), padrão vindo do estúdio, valor fora da grade preservado, "Sem almoço", atomicidade (tx),
texto do card Instalar (B-50-04), a11y (rótulos, foco por teclado, contraste AA, sem rolagem horizontal, sem emoji)."""
import asyncio, json, sys
import lib as E
from lib import T
PA = E.PORTA_APP
BASE = f'http://localhost:{PA}/'
BOOT = "typeof db!=='undefined' && document.querySelector('#view').innerHTML.length>10"
EMOJI = r"[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\u{2B55}]"
AREA = 'AreaAntiga'   # texto de area de proposito reconhecivel: nunca pode aparecer na tela

# Estudio: passo 30, domingo fechado, segunda a sabado 09:00-18:00 com almoco 12:00-13:00.
# Ana (p1): Corte e Escova; Bia (p2): Mao e Escova; Cai (p3): nenhum servico. "Antigo" esta INATIVO e a Ana continua nele.
SETUP = """(()=>{db=emptyDb(); db.config.estabelecimento='Studio Zion';
  const P=(id,nome,area,com)=>db.profissionais.push({id,nome,area,cor:'#333333',anel:'#333333',bg:'#ffffff',comissao:com,atende:true,ativo:true,folgaDias:[],almoco:null});
  P('p1','Ana','AreaAntiga Cabelos',40); P('p2','Bia','AreaAntiga Manicure',50); P('p3','Cai','AreaAntiga Gerencia',30);
  db.servicos.push({id:'s1',categoria:'Cabelos',nome:'Corte',preco:100,duracao:30,profs:['p1'],ativo:true},
    {id:'s2',categoria:'Unhas',nome:'Mao',preco:50,duracao:60,profs:['p2'],ativo:true},
    {id:'s3',categoria:'Cabelos',nome:'Escova',preco:80,duracao:30,profs:['p1','p2'],ativo:true},
    {id:'s4',categoria:'Unhas',nome:'Antigo',preco:40,duracao:30,profs:['p1'],ativo:false},
    {id:'s5',categoria:'Unhas',nome:'Pe',preco:60,duracao:60,profs:['p2'],ativo:true});
  db.clientes.push({id:'c1',nome:'Cris',tel:'(11) 91111-2222',obs:'',criadoEm:today()});
  const dias=[{aberto:false,entrada:480,saida:1200,almoco:null}];
  for(let i=1;i<=6;i++)dias.push({aberto:true,entrada:540,saida:1080,almoco:[720,780]});
  salvarHorario({passo:30,dias});
  window.tenta=fn=>{const a=JSON.stringify(db);try{const r=fn();return {ok:true,r}}catch(e){return {ok:false,msg:e.message,igual:a===JSON.stringify(db)}}};
  filtroProfs=null; deferredPrompt=null; save(); return 1})()"""

# Horario por JS (so a fixture; as acoes do criterio sao feitas na tela)
def horario(passo, dias):
    return f"(()=>{{salvarHorario({{passo:{passo},dias:{json.dumps(dias)}}});save();return 1}})()"

def semana(entrada=540, saida=1080, almoco=(720, 780), dom=False, sab=None):
    d = [{'aberto': dom, 'entrada': 360, 'saida': 1380, 'almoco': None}]
    for i in range(1, 7):
        d.append({'aberto': True, 'entrada': entrada, 'saida': saida, 'almoco': list(almoco) if almoco else None})
    if sab: d[6] = {'aberto': True, **sab}
    return d

def grade(a, b, passo):
    return [f'{m // 60:02d}:{m % 60:02d}' for m in range(a, b + 1, passo)]

async def novo(w):
    p = await E.conectar(E.abrir_aba('about:blank'), w, 800 if w < 600 else 900)
    await p.cmd('Page.addScriptToEvaluateOnNewDocument', source=E.PRE_PADRAO)
    await p.cmd('Page.navigate', url=BASE)
    await p.esperar(BOOT)
    await p.js("(()=>{window.__toasts=[];const t0=toast;toast=m=>{window.__toasts.push(m);t0(m)};return 1})()")
    return p

async def zera(p, setup=SETUP):
    await p.js("localStorage.clear();sessionStorage.clear()")
    await p.cmd('Page.reload'); await asyncio.sleep(0.2); await p.esperar(BOOT)
    await p.js("(()=>{window.__toasts=[];const t0=toast;toast=m=>{window.__toasts.push(m);t0(m)};return 1})()")
    await p.js(setup); await p.js("location.hash='#/agenda';render()")

async def abre_prof(p, pid=None):
    """Abre o dialogo pela tela: ficha > Editar (existente) ou Equipe > + (novo)."""
    if pid:
        await p.ir(f'#/profissional/{pid}'); await p.js('render()'); await asyncio.sleep(0.1)
        await p.clicar('[data-act=edit-prof]')
    else:
        await p.ir('#/equipe'); await p.js('render()'); await asyncio.sleep(0.1)
        await p.clicar('[data-act=new-prof]')
    await p.esperar("document.querySelector('dialog[open] form[data-form=prof]')")

async def salva(p):
    await p.js("document.querySelector('dialog form[data-form=prof]').requestSubmit()"); await asyncio.sleep(0.2)

async def fechado(p): return not await p.js("document.querySelector('dialog').open")
async def erro(p): return await p.js("(document.querySelector('dialog[open] .err')||{}).textContent||''")
async def marca(p, sid, v=True):
    await p.js(f"(()=>{{const c=document.querySelector('dialog input[name=servicos][value=\"{sid}\"]');if(c.checked!=={json.dumps(v)})c.click()}})()")
async def opts(p, sel):
    return await p.js(f"[...document.querySelectorAll('dialog {sel} option')].map(o=>o.value)")
async def sel_txt(p, sel):
    return await p.js(f"(()=>{{const s=document.querySelector('dialog {sel}');return s.selectedOptions[0].textContent}})()")
async def val(p, sel): return await p.js(f"document.querySelector('dialog {sel}').value")
async def txt(p): return await p.js("document.querySelector('#view').innerText")
async def vinc(p, sid): return await p.js(f"byId('servicos','{sid}').profs.slice().sort()")
async def tecla(p, key, code, vk, text=None):
    kw = dict(key=key, code=code, windowsVirtualKeyCode=vk)
    if text: kw['text'] = text
    await p.cmd('Input.dispatchKeyEvent', type='keyDown', **kw)
    await p.cmd('Input.dispatchKeyEvent', type='keyUp', key=key, code=code, windowsVirtualKeyCode=vk)

async def bloco(w, R):
    p = await novo(w)
    await zera(p)

    # ================= A: Servicos no lugar de Area =================
    await abre_prof(p, 'p1')
    r = await p.js("""({area:!!document.querySelector('dialog [name=area],dialog #pArea'),rotulo:/Área/.test(document.querySelector('dialog').innerText),
      legenda:[...document.querySelectorAll('dialog legend')].map(l=>l.textContent.trim()),
      chips:[...document.querySelectorAll('dialog input[name=servicos]')].map(c=>c.value),
      marcados:[...document.querySelectorAll('dialog input[name=servicos]:checked')].map(c=>c.value),
      grupos:[...document.querySelectorAll('dialog .serv-cat')].map(c=>c.textContent),
      ferr:!!document.querySelector('dialog .serv-ferr'),
      nota:(document.querySelector('dialog #pServ').innerText.match(/desativado[^.]*\\./)||[''])[0]})""")
    T(f'{R}-A01', 'cadastro sem o campo Area; "Servicos que faz" lista so os servicos ATIVOS, agrupados por categoria',
      not r['area'] and not r['rotulo'] and 'Serviços que faz' in r['legenda'] and sorted(r['chips']) == ['s1', 's2', 's3', 's5'] and r['grupos'] == ['Cabelos', 'Unhas'], r)
    T(f'{R}-A02', 'abre com os servicos da Ana marcados (Corte, Escova) e avisa do servico desativado que continua vinculado; com poucos servicos nao ha filtro',
      sorted(r['marcados']) == ['s1', 's3'] and 'continua' in r['nota'] and not r['ferr'], r)

    # vinculo profissional -> servico (nos dois sentidos de dados, gravado de uma vez)
    await marca(p, 's2', True); await marca(p, 's1', False)
    c = await p.js("document.querySelector('dialog #pServCont').textContent")
    await salva(p)
    r = await p.js("({p1:byId('servicos','s1').profs,s2:byId('servicos','s2').profs,s3:byId('servicos','s3').profs,s4:byId('servicos','s4').profs,area:byId('profissionais','p1').area})")
    T(f'{R}-A03', 'marcar Mao e desmarcar Corte na Ana grava nos servicos (Mao ganha a Ana, Corte perde, Escova intacta)',
      await fechado(p) and 'p1' in r['s2'] and 'p2' in r['s2'] and r['p1'] == [] and sorted(r['s3']) == ['p1', 'p2'] and c == '2 de 4 marcados', (r, c))
    T(f'{R}-A04', 'servico INATIVO em que a Ana ja estava continua vinculado ao salvar (nada removido em silencio)', r['s4'] == ['p1'], r)
    T(f'{R}-A05', 'a area antiga continua gravada e nao e alterada ao editar o profissional', r['area'] == AREA + ' Cabelos', r)

    # sentido contrario: marcar a Cai no servico (Quem executa) aparece como servico dela no cadastro
    await p.ir('#/servicos'); await p.js("render()"); await asyncio.sleep(0.1)
    await p.js("document.querySelector('[data-act=edit-serv][data-id=s5]').click()"); await p.esperar("document.querySelector('dialog form[data-form=serv]')")
    await p.js("document.querySelector('dialog input[name=profs][value=p3]').click()")
    await p.js("document.querySelector('dialog form[data-form=serv]').requestSubmit()"); await asyncio.sleep(0.2)
    await abre_prof(p, 'p3')
    ms = await p.js("[...document.querySelectorAll('dialog input[name=servicos]:checked')].map(c=>c.value)")
    T(f'{R}-A06', 'vinculo no sentido contrario: marcar a Cai em "Quem executa" do servico Pe aparece marcado no cadastro dela', ms == ['s5'], ms)
    await marca(p, 's5', False); await marca(p, 's1', True); await salva(p)
    r = await p.js("[byId('servicos','s5').profs,byId('servicos','s1').profs]")
    T(f'{R}-A07', 'e desmarcar no cadastro do profissional tira a Cai do servico (os dois sentidos)', r == [['p2'], ['p3']], r)

    # atomicidade: falha ao gravar nao deixa meio-caminho (tx)
    antes = await p.js("JSON.stringify(db)")
    await abre_prof(p, 'p2'); await marca(p, 's1', True); await marca(p, 's3', False)
    await p.js("window.__save0=save;save=()=>false")
    await salva(p)
    await p.js("save=window.__save0")
    depois = await p.js("JSON.stringify(db)")
    T(f'{R}-A08', 'falha de gravacao desfaz tudo (profissional e servicos juntos, na mesma transacao): nada muda e o dialogo segue aberto', depois == antes and not await fechado(p), await erro(p))
    await p.js("(document.querySelector('dialog [data-act=close-dlg]')||{click(){}}).click()")

    # nao grava servicos se a validacao do formulario recusar
    await zera(p)
    await abre_prof(p, 'p2'); await marca(p, 's1', True)
    await p.js("document.querySelector('dialog #pCom').value='150'"); await salva(p)
    r = await p.js("byId('servicos','s1').profs")
    T(f'{R}-A09', 'comissao invalida recusa o formulario inteiro: o vinculo marcado nao e gravado', not await fechado(p) and r == ['p1'] and 'Comissão' in await erro(p), r)
    await p.js("document.querySelector('dialog [data-act=close-dlg]').click()")

    # ================= B: sem servico => aviso, mas salva =================
    await zera(p)
    await abre_prof(p)
    await p.js("(()=>{const n=document.querySelector('dialog #pNome');n.value='Duda';n.dispatchEvent(new Event('input',{bubbles:true}))})()")
    await salva(p)
    av = await p.js("document.querySelector('dialog #dlgAviso').innerText")
    r = await p.js("({n:db.profissionais.length,btn:document.querySelector('dialog button[type=submit]').textContent})")
    T(f'{R}-B01', 'profissional novo sem servico: o 1o envio mostra "Sem servicos, ele nao aparece ao agendar" e NAO salva ainda',
      not await fechado(p) and 'Sem serviços, ele não aparece ao agendar' in av and r['n'] == 3 and r['btn'] == 'Salvar mesmo assim', (av, r))
    await marca(p, 's1', True)
    av2 = await p.js("document.querySelector('dialog #dlgAviso').innerText")
    await marca(p, 's1', False); await salva(p); await salva(p)
    r = await p.js("({n:db.profissionais.length,d:db.profissionais.find(x=>x.nome==='Duda'),toast:window.__toasts.slice(-1)[0]})")
    T(f'{R}-B02', 'marcar um servico limpa o aviso; salvar mesmo assim cria o profissional (sem servicos, area vazia, anel = cor escolhida)',
      av2.strip() == '' and await fechado(p) and r['n'] == 4 and r['d']['area'] == '' and r['d']['anel'] == r['d']['cor'] and r['toast'] == 'Profissional salvo', r)
    await p.ir('#/equipe'); await asyncio.sleep(0.1)
    t = await txt(p)
    T(f'{R}-B03', 'a Duda aparece na Equipe com "Nenhum servico" em tom muted',
      'Duda' in t and await p.js("[...document.querySelectorAll('#view .li')].some(l=>l.textContent.includes('Duda')&&l.querySelector('.muted')&&l.querySelector('.muted').textContent==='Nenhum serviço')"), t[:200])
    # novo com servico: salva direto, com os vinculos
    await abre_prof(p)
    await p.js("(()=>{const n=document.querySelector('dialog #pNome');n.value='Edu'})()")
    await marca(p, 's2', True); await marca(p, 's5', True); await salva(p)
    r = await p.js("({f:db.profissionais.find(x=>x.nome==='Edu'),s2:byId('servicos','s2').profs,s5:byId('servicos','s5').profs})")
    T(f'{R}-B04', 'profissional novo com servicos salva direto e entra em "Quem executa" dos servicos marcados',
      await fechado(p) and r['f'] and r['f']['id'] in r['s2'] and r['f']['id'] in r['s5'] and r['f']['area'] == '', r)

    # ================= C: onde aparecia a area, agora os servicos =================
    await zera(p, SETUP + ";" + "db.servicos.push({id:'s6',categoria:'Cabelos',nome:'Zebra',preco:10,duracao:30,profs:['p1'],ativo:true});save()")
    # Ana: Corte, Escova, Zebra (Antigo inativo nao conta) -> "Corte, Escova +1"; Cai: nenhum
    await p.ir('#/equipe'); await asyncio.sleep(0.15)
    li = await p.js("Object.fromEntries([...document.querySelectorAll('#view .li')].map(l=>[l.querySelector('b').textContent,l.querySelector('small').textContent]))")
    t = await txt(p)
    T(f'{R}-C01', 'lista da Equipe: ate 2 servicos e "+N" (Ana: "Corte, Escova +1"), "Nenhum servico" para quem nao tem, e nenhuma area',
      li['Ana'].startswith('Corte, Escova +1 · 40% comissão') and li['Cai'].startswith('Nenhum serviço') and li['Bia'].startswith('Escova, Mao +1') and AREA not in t, (li, t[:200]))
    await p.ir('#/profissional/p1'); await asyncio.sleep(0.15)
    t = await txt(p)
    T(f'{R}-C02', 'ficha do profissional mostra os servicos (e nao a area)', 'Corte, Escova +1 · 40%' in t and AREA not in t, t[:200])
    await p.ir('#/profissional/p3'); await asyncio.sleep(0.15)
    t = await txt(p)
    T(f'{R}-C03', 'ficha de quem nao tem servico mostra "Nenhum servico"', 'Nenhum serviço · 30%' in t and AREA not in t, t[:200])
    await p.ir('#/agenda'); await asyncio.sleep(0.15)
    await p.clicar('[data-act=new-ag]'); await p.esperar("document.querySelector('dialog form[data-form=agendar]')")
    r = await p.js("({prof:[...document.querySelectorAll('#aProf option')].map(o=>o.textContent),txt:document.querySelector('dialog').innerText,serv:[...document.querySelectorAll('#aServ option')].map(o=>o.textContent)})")
    T(f'{R}-C04', 'no agendamento o select de profissional mostra so o nome (sem area); quem nao tem servico nao e oferecido',
      r['prof'] == ['Ana', 'Bia'] and AREA not in r['txt'], r)
    T(f'{R}-C05', 'o select de Servico acompanha o profissional (Ana: Corte, Escova, Zebra)', [x.split(' ')[0] for x in r['serv']] == ['Corte', 'Escova', 'Zebra'], r['serv'])
    await p.js("document.querySelector('dialog [data-act=close-dlg]').click()")
    # edicao: o profissional do atendimento aparece mesmo sem servico (inativo/sem agenda), so o nome
    await p.js("criarAgendamento({data:addDays(today(),1),clienteId:'c1',profId:'p1',servicoId:'s1',inicio:600});save()")
    await p.ir(f'#/comanda/c1/' + await p.js("addDays(today(),1)")); await asyncio.sleep(0.15)
    await p.clicar('[data-act=edit-ag]'); await p.esperar("document.querySelector('dialog form[data-form=editar-ag]')")
    r = await p.js("({prof:[...document.querySelectorAll('#eProf option')].map(o=>o.textContent),txt:document.querySelector('dialog').innerText})")
    T(f'{R}-C06', 'na edicao do agendamento o select de profissional mostra so o nome e nao a area', 'Ana' in r['prof'] and AREA not in r['txt'], r)
    await p.js("document.querySelector('dialog [data-act=close-dlg]').click()")

    # ================= D: backup antigo com area =================
    await zera(p)
    antigo = await p.js("JSON.stringify(JSON.parse(serializarBackup(db)))")
    obj = json.loads(antigo)
    # forma da 0.4.0: area preenchida, sem nenhum vinculo "novo"; e um profissional sem folgaDias/almoco (v3)
    obj['profissionais'][0]['area'] = 'Gerência'
    obj['profissionais'].append({'id': 'p9', 'nome': 'Velha', 'area': 'Estética', 'cor': '#112233', 'anel': '#112233', 'bg': '#ffffff', 'comissao': 20, 'atende': True, 'ativo': True})
    await p.js("window.__arq=" + json.dumps(json.dumps(obj)))
    r = await p.js("""(async()=>{const f=new File([window.__arq],'b.json');const dt=new DataTransfer();dt.items.add(f);const i=document.querySelector('#fileIn');i.files=dt.files;i.dispatchEvent(new Event('change'));
      await new Promise(r=>setTimeout(r,500));return {toast:document.querySelector('#toast').textContent,n:db.profissionais.length,area:db.profissionais[0].area,v:db.profissionais.find(x=>x.id==='p9').area,locked:!!locked}})()""")
    T(f'{R}-D01', 'backup antigo (com area) importa pela tela: restaurado, a area segue gravada nos dados', 'restaurado' in r['toast'].lower() and r['n'] == 4 and r['area'] == 'Gerência' and r['v'] == 'Estética' and not r['locked'], r)
    await p.ir('#/equipe'); await asyncio.sleep(0.15)
    t = await txt(p)
    T(f'{R}-D02', 'com a area nos dados, a Equipe nao a exibe (a Velha, sem servicos, mostra "Nenhum servico")', 'Gerência' not in t and 'Estética' not in t and 'Velha' in t and 'Nenhum serviço' in t, t[:250])
    await abre_prof(p, 'p9')
    r = await p.js("({area:!!document.querySelector('dialog [name=area]'),txt:/Gerência|Estética/.test(document.querySelector('dialog').innerText)})")
    T(f'{R}-D03', 'editar profissional vindo de backup antigo: sem campo de area e sem texto de area; salvar (com aviso) preserva a area',
      not r['area'] and not r['txt'], r)
    await salva(p); await salva(p)
    r = await p.js("byId('profissionais','p9')")
    T(f'{R}-D04', 'salvar a Velha mantem a area "Estetica" e grava comissao e cor', await fechado(p) and r['area'] == 'Estética' and r['comissao'] == 20, r)
    r = await p.js("(()=>{const o=JSON.parse(serializarBackup(db));o.profissionais.forEach(x=>x.area='Qualquer');return validarDb(o).profissionais.every(x=>x.area==='Qualquer')})()")
    T(f'{R}-D05', 'o validador do backup continua aceitando o campo area (texto de ate 60 caracteres)', r, r)

    # ================= E: filtro e Marcar todos (combo box personalizado) =================
    await zera(p, SETUP + ";[...Array(5)].forEach((_,i)=>db.servicos.push({id:'x'+i,categoria:i%2?'Unhas':'Cabelos',nome:'Extra '+i,preco:10,duracao:30,profs:[],ativo:true}));save()")
    await abre_prof(p, 'p3')
    fech0 = await p.js("({exp:document.querySelector('dialog #pServBtn').getAttribute('aria-expanded'),hid:document.querySelector('dialog #pServDrop').hidden,res:document.querySelector('dialog #pServResumo').textContent,chips:document.querySelectorAll('dialog #pServ .chip').length,itens:document.querySelectorAll('dialog #pServ .serv-item').length})")
    await p.clicar('dialog #pServBtn')
    r = await p.js("({exp:document.querySelector('dialog #pServBtn').getAttribute('aria-expanded'),hid:document.querySelector('dialog #pServDrop').hidden,busca:!!document.querySelector('dialog #pServBusca'),btn:[...document.querySelectorAll('dialog .serv-ferr .btn')].map(b=>b.textContent.trim()),n:document.querySelectorAll('dialog input[name=servicos]').length,cont:document.querySelector('dialog #pServCont').textContent})")
    T(f'{R}-E01', 'combo box abre fechado sem chips (lista .serv-item), e ao abrir com 9 ativos mostra filtro, "Marcar todos" e "Limpar"',
      fech0['exp'] == 'false' and fech0['hid'] and fech0['chips'] == 0 and fech0['itens'] == 9 and 'Selecionar' in fech0['res']
      and r['exp'] == 'true' and not r['hid'] and r['busca'] and r['btn'] == ['Marcar todos', 'Limpar'] and r['n'] == 9 and r['cont'] == '0 de 9 marcados', (fech0, r))
    await p.preencher('dialog #pServBusca', 'extra')
    r = await p.js("({vis:[...document.querySelectorAll('dialog [data-serv-nome]:not([hidden])')].length,grupos:[...document.querySelectorAll('dialog [data-grupo]:not([hidden])')].length})")
    T(f'{R}-E02', 'filtrar por "extra" deixa so os 5 servicos Extra (dois grupos continuam, o filtro e por nome)', r['vis'] == 5 and r['grupos'] == 2, r)
    await p.preencher('dialog #pServBusca', 'zzz')
    r = await p.js("({vis:[...document.querySelectorAll('dialog [data-serv-nome]:not([hidden])')].length,msg:!document.querySelector('dialog .serv-vazio').hidden})")
    T(f'{R}-E03', 'filtro sem resultado mostra "Nenhum servico com esse nome"', r['vis'] == 0 and r['msg'], r)
    await p.preencher('dialog #pServBusca', 'extra')
    await p.clicar('dialog [data-act=prof-serv-todos]')
    r = await p.js("({m:[...document.querySelectorAll('dialog input[name=servicos]:checked')].map(c=>c.value),cont:document.querySelector('dialog #pServCont').textContent})")
    T(f'{R}-E04', 'Marcar todos age so sobre os listados no filtro (os 5 Extra; Corte e demais ficam desmarcados) e o contador atualiza',
      sorted(r['m']) == ['x0', 'x1', 'x2', 'x3', 'x4'] and r['cont'] == '5 de 9 marcados', r)
    await p.preencher('dialog #pServBusca', '')
    await p.clicar('dialog [data-act=prof-serv-nenhum]')
    r = await p.js("document.querySelectorAll('dialog input[name=servicos]:checked').length")
    T(f'{R}-E05', 'Limpar desmarca todos os servicos listados', r == 0, r)
    await p.clicar('dialog [data-act=prof-serv-todos]'); await salva(p)
    r = await p.js("db.servicos.filter(s=>s.ativo).every(s=>s.profs.includes('p3'))&&byId('servicos','s4').profs.includes('p1')")
    T(f'{R}-E06', 'Marcar todos + Salvar vincula a Cai a todos os servicos ativos', r, r)

    # ================= F: almoco com valores pre-definidos =================
    for passo in (15, 30, 60):
        await zera(p)
        await p.js(horario(passo, semana()))
        await abre_prof(p, 'p1')
        o1, o2 = await opts(p, '#pAlI'), await opts(p, '#pAlF')
        tipo = await p.js("[document.querySelector('dialog #pAlI').tagName,document.querySelector('dialog #pAlF').tagName,document.querySelectorAll('dialog input[type=time]').length]")
        esperado = [''] + grade(540, 1080, passo)
        T(f'{R}-F0{ {15: 1, 30: 2, 60: 3}[passo] }', f'almoco: selects (nao ha input time) com "Sem almoco" + a grade de {passo} min de 09:00 a 18:00 ({len(esperado) - 1} horarios), nos dois campos',
          tipo == ['SELECT', 'SELECT', 0] and o1 == esperado and o2 == esperado and await p.js("document.querySelector('dialog #pAlI').options[0].textContent") == 'Sem almoço', (passo, tipo, len(o1), o1[:4]))
        await p.js("document.querySelector('dialog [data-act=close-dlg]').click()")
    # limites: menor entrada e maior fechamento entre os dias ABERTOS (dia fechado nao conta)
    await zera(p)
    await p.js(horario(30, semana(sab={'entrada': 480, 'saida': 1200, 'almoco': None})))   # sabado 08:00-20:00; domingo fechado 06:00-23:00
    await abre_prof(p, 'p1')
    o = await opts(p, '#pAlI')
    T(f'{R}-F04', 'limites da grade: menor entrada (08:00, sabado) ao maior fechamento (20:00); o domingo fechado nao alarga', o == [''] + grade(480, 1200, 30), (o[:3], o[-2:]))
    await p.js("document.querySelector('dialog [data-act=close-dlg]').click()")

    # padrao vindo do estudio (profissional novo)
    await zera(p)
    await abre_prof(p)
    r = [await val(p, '#pAlI'), await val(p, '#pAlF')]
    T(f'{R}-F05', 'profissional novo: almoco vem preenchido com o do estudio (12:00 a 13:00), como selects', r == ['12:00', '13:00'], r)
    await p.js("(()=>{document.querySelector('dialog #pNome').value='Nova'})()")
    await marca(p, 's1', True)
    await p.preencher('dialog #pAlI', '12:30'); await p.preencher('dialog #pAlF', '13:30'); await salva(p)
    r = await p.js("byId('profissionais',db.profissionais.at(-1).id).almoco")
    T(f'{R}-F06', 'o almoco padrao pode ser mudado e a escolha e gravada (12:30 a 13:30 = [750,810])', await fechado(p) and r == [750, 810], r)
    # dias com almocos diferentes: vale o do primeiro dia aberto (segunda a domingo)
    await p.js(horario(30, [{'aberto': False, 'entrada': 540, 'saida': 1080, 'almoco': None}] + [{'aberto': i != 1, 'entrada': 540, 'saida': 1080, 'almoco': [780, 840] if i == 2 else [720, 780]} for i in range(1, 7)]))
    await abre_prof(p)
    r = [await val(p, '#pAlI'), await val(p, '#pAlF')]
    T(f'{R}-F07', 'almocos diferentes entre os dias: usa o do primeiro dia aberto (segunda fechada, entao a terca: 13:00 a 14:00)', r == ['13:00', '14:00'], r)
    await p.js("document.querySelector('dialog [data-act=close-dlg]').click()")
    await p.js(horario(30, semana(almoco=None)))
    await abre_prof(p)
    r = [await val(p, '#pAlI'), await val(p, '#pAlF'), await sel_txt(p, '#pAlI')]
    T(f'{R}-F08', 'estudio sem almoco: o profissional novo vem com "Sem almoco"', r == ['', '', 'Sem almoço'], r)
    await p.js("document.querySelector('dialog [data-act=close-dlg]').click()")

    # valor fora da grade preservado
    await zera(p)
    await p.js("byId('profissionais','p1').almoco=[725,785];byId('profissionais','p2').almoco=[1140,1200];save()")   # 12:05 (nao multiplo de 30); 19:00 (fora de 09:00-18:00)
    await abre_prof(p, 'p1')
    r = [await val(p, '#pAlI'), await sel_txt(p, '#pAlI'), await val(p, '#pAlF'), await sel_txt(p, '#pAlF')]
    T(f'{R}-F09', 'almoco salvo fora da grade (12:05 a 13:05, passo 30): aparece como opcao marcada "(fora da grade)", nao se perde',
      r == ['12:05', '12:05 (fora da grade)', '13:05', '13:05 (fora da grade)'], r)
    await salva(p)
    pr = await p.js("byId('profissionais','p1').almoco")
    T(f'{R}-F10', 'salvar sem mexer no almoco mantem o valor fora da grade (a validacao do multiplo vale so para valor novo)', await fechado(p) and pr == [725, 785], pr)
    await abre_prof(p, 'p1')
    await p.preencher('dialog #pAlI', '12:10'); await p.preencher('dialog #pAlF', '13:00')
    r = await val(p, '#pAlI')
    T(f'{R}-F11', 'so se escolhe o que o select oferece: um horario fora da lista nao entra no campo', r == '', r)
    await p.js("(()=>{const s=document.querySelector('dialog #pAlI');s.insertAdjacentHTML('beforeend','<option value=\"12:10\">x</option>');s.value='12:10'})()")
    await p.preencher('dialog #pAlF', '13:00'); await salva(p)
    e = await erro(p)
    T(f'{R}-F12', 'forcar um valor novo fora da grade (12:10) segue recusado: "multiplos de 30 min"', not await fechado(p) and '30 min' in e, e)
    await p.js("document.querySelector('dialog [data-act=close-dlg]').click()")
    await abre_prof(p, 'p2')
    r = [await sel_txt(p, '#pAlI'), await sel_txt(p, '#pAlF')]
    T(f'{R}-F13', 'almoco multiplo da grade mas depois do fechamento (19:00 a 20:00) tambem aparece "(fora da grade)"', r == ['19:00 (fora da grade)', '20:00 (fora da grade)'], r)
    await p.js("document.querySelector('dialog [data-act=close-dlg]').click()")

    # Sem almoco
    await zera(p)
    await p.js("byId('profissionais','p1').almoco=[720,780];save()")
    await abre_prof(p, 'p1')
    await p.preencher('dialog #pAlI', '')
    r = [await val(p, '#pAlI'), await val(p, '#pAlF')]
    T(f'{R}-G01', 'escolher "Sem almoco" no inicio zera tambem o fim (os dois campos andam juntos)', r == ['', ''], r)
    await salva(p)
    pr = await p.js("byId('profissionais','p1').almoco")
    await p.ir('#/profissional/p1'); await asyncio.sleep(0.15)
    t = await txt(p)
    T(f'{R}-G02', 'salvar com "Sem almoco" grava almoco nulo e a ficha nao mostra almoco', pr is None and 'almoço' not in t.lower(), (pr, t[:160]))
    await p.js("byId('profissionais','p1').almoco=null;save()")
    await abre_prof(p, 'p1')
    await p.preencher('dialog #pAlI', '12:00')
    await salva(p)
    e = await erro(p)
    T(f'{R}-G03', 'so o inicio escolhido (fim em "Sem almoco"): recusado com a mensagem para escolher os dois ou Sem almoco', not await fechado(p) and 'Sem almoço' in e, e)
    await p.preencher('dialog #pAlF', '12:00'); await salva(p)
    e = await erro(p)
    T(f'{R}-G04', 'fim igual ao inicio continua recusado (fim depois do inicio)', not await fechado(p) and 'depois do início' in e, e)
    await p.preencher('dialog #pAlF', '11:00'); await salva(p)
    e = await erro(p)
    T(f'{R}-G05', 'fim antes do inicio continua recusado', not await fechado(p) and 'depois do início' in e, e)
    await p.preencher('dialog #pAlI', '12:00'); await p.preencher('dialog #pAlF', '13:30'); await salva(p)
    pr = await p.js("byId('profissionais','p1').almoco")
    T(f'{R}-G06', 'almoco valido da grade (12:00 a 13:30) salva e a ficha mostra "almoco 12:00-13:30"', await fechado(p) and pr == [720, 810], pr)
    await p.ir('#/profissional/p1'); await asyncio.sleep(0.15)
    t = await txt(p)
    T(f'{R}-G07', 'ficha mostra o almoco gravado', 'almoço 12:00–13:30' in t, t[:200])

    # nenhum horario livre sobrando no cadastro do profissional
    await abre_prof(p, 'p1')
    r = await p.js("({time:document.querySelectorAll('dialog input[type=time],dialog input[type=text][name*=almoco]').length,folga:document.querySelectorAll('dialog input[name=folga]').length})")
    T(f'{R}-G08', 'no cadastro do profissional nao ha mais horario digitado livre (so a folga por dia da semana, ja pre-definida)', r == {'time': 0, 'folga': 7}, r)

    # ================= H: a11y, 360 px, teclado =================
    await zera(p, SETUP + ";[...Array(5)].forEach((_,i)=>db.servicos.push({id:'x'+i,categoria:'Cabelos',nome:'Servico com nome comprido numero '+i,preco:10,duracao:30,profs:[],ativo:true}));save()")
    await abre_prof(p, 'p1')
    await p.clicar('dialog #pServBtn')
    r = await p.js("""(()=>{const d=document.querySelector('dialog'),corpo=d.querySelector('.dlg-body')||d;
      const sem=[...d.querySelectorAll('input:not([type=hidden]),select,textarea')].filter(e=>{const l=(e.labels&&e.labels.length)||e.getAttribute('aria-label')||e.closest('label');return !l}).map(e=>e.name||e.id);
      return {horiz:d.scrollWidth<=d.clientWidth+1&&corpo.scrollWidth<=corpo.clientWidth+1,semRotulo:sem,emoji:new RegExp(%s,'u').test(d.innerText),
        pequeno:[...d.querySelectorAll('.chip,.serv-trigger,.serv-item,.serv-ferr .btn,select,input:not([type=checkbox]):not([type=hidden])')].filter(e=>e.getBoundingClientRect().height>0&&e.getBoundingClientRect().height<44).map(e=>(e.name||e.textContent).slice(0,20))}})()""" % json.dumps(EMOJI))
    T(f'{R}-H01', f'dialogo do cadastro em {w} px: sem rolagem horizontal, todo campo com rotulo, sem emoji e alvos de toque com 44 px', r['horiz'] and not r['semRotulo'] and not r['emoji'] and not r['pequeno'], r)
    ic = await p.js("[...document.querySelectorAll('dialog .serv-ferr svg')].map(s=>[s.getAttribute('aria-hidden'),!!s.querySelector('circle,path')])")
    T(f'{R}-H02', 'icone da busca e SVG com aria-hidden (nenhum emoji como icone)', ic == [['true', True]], ic)
    # teclado: Tab chega no combo box, busca, botoes e itens da lista; Espaco marca; Enter no botao; Escape fecha so a lista
    await p.js("document.querySelector('dialog #pNome').focus()")
    ordem = []
    for _ in range(7):  # 0.11.0: celular e aniversario do profissional entram antes do combo
        await tecla(p, 'Tab', 'Tab', 9)
        ordem.append(await p.js("(()=>{const e=document.activeElement;return e.id||e.name||e.textContent.trim().slice(0,14)})()"))
    T(f'{R}-H03', 'Tab percorre nome, celular, aniversario, gatilho do combo, busca, Marcar todos, Limpar e o primeiro servico, nessa ordem', ordem[:7] == ['pTel', 'pAniv', 'pServBtn', 'pServBusca', 'Marcar todos', 'Limpar', 'servicos'], ordem)
    antes = await p.js("document.activeElement.checked")
    await tecla(p, ' ', 'Space', 32, text=' ')
    depois = await p.js("document.activeElement.checked")
    T(f'{R}-H04', 'a barra de espaco marca o servico focado e o contador + resumo do combo acompanham',
      antes != depois and await p.js("document.querySelector('dialog #pServCont').textContent.startsWith('%d de')" % (3 if depois else 1))
      and ('Corte' in await p.js("document.querySelector('dialog #pServResumo').textContent")) == depois, (antes, depois))
    await p.js("document.querySelector('dialog #pServBusca').focus()")
    await p.js("document.querySelector('dialog [data-act=prof-serv-todos]').focus()")
    await tecla(p, 'Enter', 'Enter', 13, text='\r')
    r = await p.js("document.querySelectorAll('dialog input[name=servicos]:not(:checked)').length")
    T(f'{R}-H05', 'Enter no botao Marcar todos marca tudo (acionavel por teclado)', r == 0, r)
    r = await p.js(CONTRASTE)
    T(f'{R}-H06', 'contraste AA (4.5:1) nos textos do dialogo e da lista personalizada do combo box', not r, r)
    await tecla(p, 'Escape', 'Escape', 27)
    esc_r = await p.js("({dlg:document.querySelector('dialog').open,hid:document.querySelector('dialog #pServDrop').hidden,foco:document.activeElement&&document.activeElement.id})")
    T(f'{R}-H06b', 'Escape fecha apenas a lista do combo box (sem fechar o dialogo) e devolve o foco ao gatilho', esc_r == {'dlg': True, 'hid': True, 'foco': 'pServBtn'}, esc_r)
    await p.js("document.querySelector('dialog [data-act=close-dlg]').click()")
    await p.ir('#/equipe'); await asyncio.sleep(0.15)
    r = await p.js("({h:document.documentElement.scrollWidth<=innerWidth,view:document.querySelector('#view').scrollWidth<=document.querySelector('#view').clientWidth,emoji:new RegExp(%s,'u').test(document.querySelector('#view').innerText)})" % json.dumps(EMOJI))
    T(f'{R}-H07', f'Equipe em {w} px com os servicos na linha: sem rolagem horizontal nem emoji', r['h'] and r['view'] and not r['emoji'], r)
    T(f'{R}-ZZ', 'nenhum erro de console', not [e for e in p.erros if e], p.erros[:3])

CONTRASTE = """(()=>{const L=c=>{const [r,g,b]=c.match(/\\d+(\\.\\d+)?/g).slice(0,3).map(Number).map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*r+.7152*g+.0722*b};
  const cr=(a,b)=>{const x=L(a),y=L(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
  const fundo=e=>{while(e){const c=getComputedStyle(e).backgroundColor;if(!/rgba?\\(\\s*0,\\s*0,\\s*0,\\s*0\\)|transparent/.test(c))return c;e=e.parentElement}return 'rgb(255,255,255)'};
  const ruins=[];
  document.querySelectorAll('dialog :is(p,span,small,li,label,b,h2,legend,button,a,select,.hint)').forEach(e=>{
    if(![...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()))return;
    const cs=getComputedStyle(e);if(cs.visibility==='hidden'||cs.display==='none')return;
    const r=cr(cs.color,fundo(e));if(r<4.5)ruins.push([e.textContent.trim().slice(0,30),+r.toFixed(2)])});
  return ruins})()"""

async def texto_instalar():
    """B-50-04: texto do card Instalar o app (com o prompt de instalacao disponivel)."""
    p = await novo(390)
    await zera(p)
    await p.js("deferredPrompt={prompt(){},userChoice:Promise.resolve({outcome:'dismissed'})};render()")
    await p.ir('#/config'); await p.js("render()"); await asyncio.sleep(0.2)
    t = await p.js("document.querySelector('#view').innerText")
    T('I01', 'B-50-04: o card "Instalar o app" e limpo (apenas o botao Instalar, sem textos explicativos longos nem "mais seguranca")',
      await p.js("!!document.querySelector('#cfgInstalar [data-act=install]')") and 'mais segurança' not in t, t[:500])

async def fluxo_servico_sem_prof():
    """Fluxo do gestor: cadastrar servico sem profissional (base vazia ou com equipe) e depois vincular ao cadastrar o profissional."""
    p = await novo(390)
    await p.ir('#/servicos'); await p.js("db=emptyDb();save();render()"); await asyncio.sleep(0.15)
    # 1. Cadastrar servico sem nenhum profissional na base
    await p.js("document.querySelector('[data-act=new-serv]').click()"); await p.esperar("document.querySelector('dialog form[data-form=serv]')")
    dlg_txt = await p.js("document.querySelector('dialog').innerText")
    await p.js("(()=>{const s=(id,v)=>{document.querySelector(id).value=v};s('#sNome','Design de Sobrancelha');s('#sCat','Estetica');s('#sPreco','55,00');s('#sDur','30')})()")
    await p.js("document.querySelector('dialog form[data-form=serv]').requestSubmit()"); await asyncio.sleep(0.2)
    sv = await p.js("db.servicos.find(s=>s.nome==='Design de Sobrancelha')")
    view_txt = await p.js("document.querySelector('#view').innerText")
    T('J01', 'base sem profissionais: cadastra servico com "Quem executa (opcional)" vazio e mostra "Sem profissional" em Servicos',
      'Quem executa (opcional)' in dlg_txt and 'Nenhum profissional ativo' in dlg_txt
      and await fechado(p) and sv and sv['profs'] == [] and 'Sem profissional' in view_txt, (dlg_txt[:200], sv, view_txt[:200]))

    # 2. Cadastrar profissional selecionando o servico na lista
    await abre_prof(p)
    await p.js("document.querySelector('dialog #pNome').value='Lucas'")
    await marca(p, sv['id'], True)
    await salva(p)
    pr = await p.js("db.profissionais.find(x=>x.nome==='Lucas')")
    sv_apos = await p.js(f"byId('servicos','{sv['id']}')")
    await p.ir('#/servicos'); await asyncio.sleep(0.1)
    view_apos = await p.js("document.querySelector('#view').innerText")
    T('J02', 'ao cadastrar profissional novo, seleciona o servico na lista: servico ganha vinculo e fica disponivel ao agendar',
      await fechado(p) and pr and sv_apos and sv_apos['profs'] == [pr['id']]
      and 'Sem profissional' not in view_apos
      and await p.js(f"servicosDoProf('{pr['id']}').some(s=>s.id==='{sv['id']}')"), (pr, sv_apos, view_apos[:200]))

    # 3. Mesmo com profissionais cadastrados, criar novo servico sem marcar ninguem e opcional
    await p.js("document.querySelector('[data-act=new-serv]').click()"); await p.esperar("document.querySelector('dialog form[data-form=serv]')")
    cb0 = await p.js("({exp:document.querySelector('dialog #sProfsBtn').getAttribute('aria-expanded'),hid:document.querySelector('dialog #sProfsDrop').hidden,chips:document.querySelectorAll('dialog #sProfs .chip').length,itens:document.querySelectorAll('dialog #sProfs .serv-item').length,res:document.querySelector('dialog #sProfsResumo').textContent})")
    await p.js("(()=>{const s=(id,v)=>{document.querySelector(id).value=v};s('#sNome','Limpeza de Pele');s('#sCat','Estetica');s('#sPreco','120,00');s('#sDur','60')})()")
    await p.js("document.querySelector('dialog form[data-form=serv]').requestSubmit()"); await asyncio.sleep(0.2)
    sv2 = await p.js("db.servicos.find(s=>s.nome==='Limpeza de Pele')")
    ok_db = await p.js("(()=>{try{validarDb(JSON.parse(localStorage.getItem(KEY)));return true}catch{return false}})()")
    T('J03', 'com profissionais existentes, relacionar profissional no servico continua opcional e base valida em validarDb()',
      await fechado(p) and sv2 and sv2['profs'] == [] and ok_db, (sv2, ok_db))

    # 4. Combo box personalizado de Quem executa (opcional) no dialogo de Servicos
    await p.js(f"document.querySelector('[data-act=edit-serv][data-id=\"{sv2['id']}\"]').click()"); await p.esperar("document.querySelector('dialog form[data-form=serv]')")
    await p.clicar('dialog #sProfsBtn')
    cb1 = await p.js("({exp:document.querySelector('dialog #sProfsBtn').getAttribute('aria-expanded'),hid:document.querySelector('dialog #sProfsDrop').hidden,dot:document.querySelectorAll('dialog #sProfs .serv-item .dot').length})")
    await p.js("document.querySelector('dialog #sProfs input[name=profs]').click()")
    cb2 = await p.js("({res:document.querySelector('dialog #sProfsResumo').textContent,cont:document.querySelector('dialog #sProfsCont').textContent})")
    await tecla(p, 'Escape', 'Escape', 27)
    cb3 = await p.js("({dlg:document.querySelector('dialog').open,hid:document.querySelector('dialog #sProfsDrop').hidden,foco:document.activeElement&&document.activeElement.id})")
    T('J04', 'Quem executa (opcional) usa combo box personalizado (sem chips): abre/fecha, atualiza resumo/contador e Escape fecha so a lista',
      cb0['exp'] == 'false' and cb0['hid'] and cb0['chips'] == 0 and cb0['itens'] == 1 and 'Selecionar' in cb0['res']
      and cb1['exp'] == 'true' and not cb1['hid'] and cb1['dot'] == 1
      and cb2['res'] == 'Lucas' and cb2['cont'] == '1 de 1 marcado'
      and cb3 == {'dlg': True, 'hid': True, 'foco': 'sProfsBtn'}, (cb0, cb1, cb2, cb3))
    await p.js("document.querySelector('dialog [data-act=close-dlg]').click()")

    # 5. Com > 6 profissionais: filtro, Marcar todos, Limpar, contraste AA e 44px em 360px
    p360 = await novo(360)
    await p360.ir('#/servicos'); await p360.js("""(()=>{db=emptyDb();
      for(let i=1;i<=8;i++)db.profissionais.push({id:'pr'+i,nome:(i<=3?'Estetica ':'Cabelo ')+i,area:'',cor:'#2f9a83',anel:'#2f9a83',bg:'#f7f7f9',comissao:40,atende:true,ativo:true,folgaDias:[],almoco:null});
      save();render()})()"""); await asyncio.sleep(0.15)
    await p360.js("document.querySelector('[data-act=new-serv]').click()"); await p360.esperar("document.querySelector('dialog form[data-form=serv]')")
    await p360.clicar('dialog #sProfsBtn')
    await p360.preencher('dialog #sProfsBusca', 'estetica')
    await p360.clicar('dialog [data-act=serv-prof-todos]')
    r_filt = await p360.js("({m:[...document.querySelectorAll('dialog #sProfs input[name=profs]:checked')].map(c=>c.value).sort(),res:document.querySelector('dialog #sProfsResumo').textContent,cont:document.querySelector('dialog #sProfsCont').textContent})")
    r_a11y = await p360.js("""(()=>{const d=document.querySelector('dialog'),corpo=d.querySelector('.dlg-body')||d;
      return {horiz:d.scrollWidth<=d.clientWidth+1&&corpo.scrollWidth<=corpo.clientWidth+1,emoji:new RegExp(%s,'u').test(d.innerText),
        pequeno:[...d.querySelectorAll('#sProfs .serv-trigger,#sProfs .serv-item,#sProfs .serv-ferr .btn,#sProfsBusca')].filter(e=>e.getBoundingClientRect().height>0&&e.getBoundingClientRect().height<44).length}})()""" % json.dumps(EMOJI))
    ruins = await p360.js(CONTRASTE)
    await p360.js("(()=>{const s=(id,v)=>{document.querySelector(id).value=v};s('#sNome','Peeling');s('#sCat','Estetica');s('#sPreco','150,00');s('#sDur','45')})()")
    await p360.js("document.querySelector('dialog form[data-form=serv]').requestSubmit()"); await asyncio.sleep(0.2)
    sv3 = await p360.js("db.servicos.find(s=>s.nome==='Peeling')")
    T('J05', 'combo box de Servicos com >6 profissionais filtra, marca so os filtrados e salva o vinculo',
      r_filt['m'] == ['pr1', 'pr2', 'pr3'] and '+1' in r_filt['res'] and r_filt['cont'] == '3 de 8 marcados'
      and sv3 and sorted(sv3['profs']) == ['pr1', 'pr2', 'pr3'], (r_filt, sv3))
    T('J06', 'combo box de Servicos em 360 px: sem rolagem horizontal, sem emoji, alvos >= 44 px e contraste AA',
      r_a11y['horiz'] and not r_a11y['emoji'] and r_a11y['pequeno'] == 0 and not ruins, (r_a11y, ruins))

async def main():
    await bloco(360, 'W360')
    await bloco(1440, 'W1440')
    await texto_instalar()
    await fluxo_servico_sem_prof()

asyncio.run(main())
sys.exit(1 if E.resumo() else 0)
