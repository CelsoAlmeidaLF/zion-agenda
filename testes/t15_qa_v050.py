"""QA independente (Thiago) da v0.5.0 completa (partes 1 e 2), conduzido pela INTERFACE no Chrome real, em 360 e 1440 px.
Foco: integracao entre telas e sequencias que t13 (Joao) e t14 (Pedro) nao fazem, e falhas do tipo B-40-01/B-40-02
(configuracao nova x telas antigas). Fixtures entram por JS; toda ACAO do criterio e feita clicando e digitando na tela.
Cenarios: PIN (ativar, recarregar, 5 erros, recarregar na espera, acertar), backup cifrado (exportar, apagar tudo, importar,
config volta), senha errada e arquivo adulterado, backups v3/v4 sem senha, tranca com dialogo aberto, base 0.4.0 REAL -> 0.5.0
(service worker), standalone, lembrete desligado, apagar tudo sem backup, olho/emoji/contraste, PIN e senha nunca em claro."""
import asyncio, json, os, re, shutil, subprocess, sys, tempfile, threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import lib as E
from lib import T
PA = E.PORTA_APP
BASE = f'http://localhost:{PA}/'
PIN = '482916'
ERRADO = '135792'
SENHA = 'Café-da-manhã 2026'   # acentos (NFKC) e espaco de proposito
APP = E.APP

SETUP = """(()=>{db=emptyDb(); db.config.estabelecimento='Studio Zion'; db.config.usuario='Fabiane';
  db.profissionais.push({id:'p1',nome:'Ana',area:'Cabelos',cor:'#333333',anel:'#333333',bg:'#ffffff',comissao:40,atende:true,ativo:true,folgaDias:[],almoco:null,tel:'',aniversario:''},
                        {id:'p2',nome:'Bia',area:'Manicure',cor:'#444444',anel:'#444444',bg:'#ffffff',comissao:50,atende:true,ativo:true,folgaDias:[],almoco:null,tel:'',aniversario:''});
  db.servicos.push({id:'s1',categoria:'A',nome:'Corte',preco:100,duracao:30,profs:['p1','p2'],ativo:true},{id:'s2',categoria:'A',nome:'Mao',preco:50,duracao:60,profs:['p2','p1'],ativo:true});
  db.clientes.push({id:'c1',nome:'Cris Segredo',tel:'(11) 91111-2222',obs:'',criadoEm:today(),aniversario:''},{id:'c2',nome:'Duda Sigilo',tel:'(11) 92222-3333',obs:'',criadoEm:today(),aniversario:''});
  const ontem=addDays(today(),-1);
  criarAgendamento({data:ontem,clienteId:'c1',profId:'p1',servicoId:'s1',inicio:600});
  fechar({clienteId:'c1',data:ontem,forma:'pix'});
  salvarRegraComissao({profId:'p1',servicoId:'s1',pct:60});
  const dias=[{aberto:false,entrada:480,saida:1200,almoco:null}];
  for(let i=1;i<=6;i++)dias.push({aberto:true,entrada:540,saida:1080,almoco:i===1?[720,780]:null});
  salvarHorario({passo:30,dias}); salvarPeriodoComissao('semanal'); salvarLembreteBackup(15);
  filtroProfs=null; deferredPrompt=null; save(); return 1})()"""
INSTR = """(()=>{window.__baixados=[];window.__toasts=[];baixar=(t,n)=>{window.__baixados.push({n,t})};
  const t0=toast;toast=m=>{window.__toasts.push(m);t0(m)};return 1})()"""
BOOT = "typeof db!=='undefined' && document.querySelector('#view').innerHTML.length>10"
LOCK = "document.querySelector('#lockScr') && document.querySelector('#lockPin')"
EMOJI = r"[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\u{2B55}\u{2190}-\u{21FF}\u{2705}\u{274C}]"
CONTRASTE = """((raiz)=>{const L=c=>{const [r,g,b]=c.match(/\\d+(\\.\\d+)?/g).slice(0,3).map(Number).map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*r+.7152*g+.0722*b};
  const cr=(a,b)=>{const x=L(a),y=L(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
  const fundo=e=>{while(e){const c=getComputedStyle(e).backgroundColor;if(!/rgba?\\(\\s*0,\\s*0,\\s*0,\\s*0\\)|transparent/.test(c))return c;e=e.parentElement}return 'rgb(255,255,255)'};
  const ruins=[];
  document.querySelectorAll(raiz+' :is(p,span,small,li,label,b,h1,h2,h3,button,a,dt,dd,select,option)').forEach(e=>{
    if(![...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()))return;
    if(e.disabled)return;
    const cs=getComputedStyle(e);if(cs.visibility==='hidden'||cs.display==='none')return;
    const r=cr(cs.color,fundo(e));if(r<4.5)ruins.push([e.textContent.trim().slice(0,30),+r.toFixed(2)])});
  return ruins})"""


# ------------------------------------------------------------------ infra
async def novo(w=360, h=800, url=BASE):
    p = await E.conectar(E.abrir_aba('about:blank'), w, h)
    await p.cmd('Page.addScriptToEvaluateOnNewDocument', source=E.PRE_PADRAO)
    await p.cmd('Page.navigate', url=url)
    await p.esperar(BOOT)
    await p.js(INSTR)
    return p

async def recarrega(p, url=None):
    if url: await p.cmd('Page.navigate', url=url)
    else: await p.cmd('Page.reload')
    await asyncio.sleep(0.2)
    await p.esperar(BOOT)
    await p.js(INSTR)

async def zera(p, setup=SETUP):
    await p.js("localStorage.clear(); sessionStorage.clear()")
    await recarrega(p)
    await p.js(setup)

async def submete(p):
    await p.js("document.querySelector('dialog form[data-form]').requestSubmit()")

async def espera_dlg(p, parte, t=25):
    await p.esperar(f"document.querySelector('dialog[open] h2') && document.querySelector('dialog[open] h2').textContent.includes({json.dumps(parte)})", t)

async def erro_dlg(p):
    return await p.js("(document.querySelector('dialog[open] .err')||{}).textContent||''")

async def toasts(p):
    return await p.js("window.__toasts.join(' | ')")

async def espera_toast(p, parte, t=30):
    await p.esperar(f"window.__toasts.some(x=>x.toLowerCase().includes({json.dumps(parte.lower())}))", t)

async def abre_config(p):
    await p.ir('#/config'); await p.js("render()"); await asyncio.sleep(0.15)

async def p_tela(p, parte, t=25):
    await espera_tela(p, parte, t)

async def espera_tela(p, parte, t=25):
    """0.12.0: PIN em tela dedicada (#/pin/...), dentro de .pin-screen (nao e mais <dialog>)."""
    await p.esperar(f"document.querySelector('.pin-screen h2') && document.querySelector('.pin-screen h2').textContent.includes({json.dumps(parte)})", t)

async def submete_tela(p):
    await p.js("document.querySelector('.pin-screen form').requestSubmit()")

async def ativa_pin_ui(p, pin=PIN):
    await p.js("document.querySelector('#blocoBloqueio [data-act=seguranca-config]').click()")
    await espera_tela(p, 'Antes de ativar')
    await p.js("document.querySelectorAll('.pin-screen input[name=ciente]').forEach(c=>c.click())")
    await submete_tela(p)
    await espera_tela(p, 'Criar PIN')
    await p.preencher('.pin-screen input[name=pin]', pin); await p.preencher('.pin-screen input[name=pin2]', pin)
    await submete_tela(p)
    await p.esperar("!document.querySelector('.pin-screen')", 30)
    await asyncio.sleep(0.3)

async def liga_backup_senha_ui(p):
    await p.js("document.querySelector('#bakSenhaBtn').click()")
    await espera_dlg(p, 'Ligar o backup com senha')
    await p.js("document.querySelector('dialog input[name=ciente]').click()")
    await submete(p)
    await p.esperar("!document.querySelector('dialog[open]')", 15)
    await asyncio.sleep(0.3)   # o evento "close" do dialogo anterior chega tarde: abrir outro dialogo em < 50 ms cancela a exportacao pendente (achado Q-corrida)

async def exporta_cifrado_ui(p, senha=SENHA):
    await asyncio.sleep(0.3)
    n0 = await p.js("window.__baixados.length")
    await p.js("document.querySelector('[data-act=export]').click()")
    await espera_dlg(p, 'Exportar backup com senha')
    await p.preencher('dialog input[name=senha]', senha); await p.preencher('dialog input[name=senha2]', senha)
    await submete(p)
    await p.esperar(f"window.__baixados.length>{n0}", 40)
    return await p.js("window.__baixados[window.__baixados.length-1]")

async def importar(p, texto):
    await asyncio.sleep(0.3)
    await p.js("window.__toasts=[];window.__confirms=[]")
    await p.js(f"""(()=>{{const f=new File([{json.dumps(texto)}],'b.json');const dt=new DataTransfer();dt.items.add(f);const i=document.querySelector('#fileIn');
      i.files=dt.files;i.dispatchEvent(new Event('change'));return 1}})()""")

async def apaga_tudo_ui(p, ja_tenho=True, texto='APAGAR'):
    await p.js("document.querySelector('#apagarBtn').click()")
    await espera_dlg(p, 'Apagar todos os dados')
    if ja_tenho: await p.js("document.querySelector('dialog input[name=jaTenho]').click()")
    await p.preencher('dialog input[name=confirma]', texto)
    await submete(p)
    await asyncio.sleep(0.3)

async def varre_armazenamento(p):
    """Todo o texto guardado pelo navegador para esta origem (localStorage, sessionStorage, cookies, nomes de cache, IndexedDB)."""
    return await p.js("""(async()=>{const o={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);o['ls:'+k]=localStorage.getItem(k)}
      for(let i=0;i<sessionStorage.length;i++){const k=sessionStorage.key(i);o['ss:'+k]=sessionStorage.getItem(k)}
      o.cookie=document.cookie;o.caches=(await caches.keys()).join(',');o.idb=indexedDB.databases?JSON.stringify(await indexedDB.databases()):'';
      return JSON.stringify(o)})()""")



# ------------------------------------------------------------------ Q1: PIN, recarregar, 5 erros, recarregar na espera, acertar
async def q_pin(w):
    R = f'[{w}] '
    p = await novo(w, 800 if w < 600 else 900)
    await zera(p); await abre_config(p)
    base_db = await p.js("JSON.stringify(db)")
    await ativa_pin_ui(p)
    T(R + 'Q01', 'PIN ativado pela tela; verificador gravado em zion-agenda.seg, db.config.seguranca continua {ativo:false}',
      await p.js("segurancaAtiva()") and await p.js("JSON.stringify(db.config.seguranca)") == '{"ativo":false}', await p.js("localStorage.getItem('zion-agenda.seg')"))
    await recarrega(p)
    T(R + 'Q02', 'recarregar: o app abre trancado, sem expor a tela de dados (.app oculto, sem texto do cliente no que e visivel)',
      await p.js(f"!!({LOCK})") and await p.js("getComputedStyle(document.querySelector('.app')).visibility") == 'hidden' and 'Cris' not in await p.js("document.querySelector('#lockScr').innerText"))
    # 5 erros pela tela
    msgs = []
    for i in range(5):
        await p.preencher('#lockPin', ERRADO)
        await p.esperar("!pinEmConferencia && document.querySelector('#lockErr').textContent.length>0", 30)
        msgs.append(await p.js("document.querySelector('#lockErr').textContent"))
    T(R + 'Q03a', 'erros 1 a 4 informam as tentativas restantes; 5o erro impoe espera', 'Mais 4' in msgs[0] and 'Mais 1' in msgs[3] and 'incorreto' in msgs[4] and 'Aguarde' not in msgs[4], msgs)
    r = await p.js("({dis:document.querySelector('#lockPin').disabled,btn:document.querySelector('#lockOk').disabled,esp:document.querySelector('#lockEspera').textContent,seg:JSON.parse(localStorage.getItem('zion-agenda.seg'))})")
    T(R + 'Q03b', 'espera na tela: campo e botao desabilitados, contagem regressiva visivel, falhas=5 gravadas', r['dis'] and r['btn'] and 'Tente de novo em' in r['esp'] and r['seg']['falhas'] == 5 and r['seg']['ate'] > 0, r)
    await p.foto(f'q15-espera-{w}.png')
    ov = await p.js("document.documentElement.scrollWidth<=innerWidth && document.querySelector('.lock-card').getBoundingClientRect().right<=innerWidth")
    T(R + 'Q03c', 'tela de espera sem rolagem horizontal', ov)
    await recarrega(p)
    r = await p.js("({lock:!!document.querySelector('#lockScr'),dis:document.querySelector('#lockPin').disabled,esp:document.querySelector('#lockEspera').textContent,falhas:JSON.parse(localStorage.getItem('zion-agenda.seg')).falhas})")
    T(R + 'Q04', 'recarregar DURANTE a espera: continua trancado, campo desabilitado, espera preservada, falhas nao zeram', r['lock'] and r['dis'] and 'Tente de novo' in r['esp'] and r['falhas'] == 5, r)
    r = await p.js(f"(async()=>{{const a=await segConferirPin({json.dumps(PIN)});return {{ok:a.ok,msg:a.msg,falhas:JSON.parse(localStorage.getItem('zion-agenda.seg')).falhas}}}})()")
    T(R + 'Q05', 'durante a espera nem o PIN CERTO e aceito (conferencia direta), e a tentativa nao e contada', not r['ok'] and 'Aguarde' in r['msg'] and r['falhas'] == 5, r)
    # forca o envio do formulario com o campo reabilitado a mao (atacante mexendo no DOM)
    await p.js(f"(()=>{{const i=document.querySelector('#lockPin');i.disabled=false;i.value={json.dumps(PIN)};i.form.requestSubmit()}})()")
    await asyncio.sleep(1.2)
    T(R + 'Q06', 'reabilitar o campo pelo DOM e mandar o PIN certo durante a espera nao destranca', await p.js("!!document.querySelector('#lockScr')") and await p.js("bloqueado"))
    if w < 600:
        await p.esperar("!document.querySelector('#lockPin').disabled", 50)   # espera real de 30 s
        T(R + 'Q07a', 'passada a espera (30 s reais) o campo volta a funcionar, sem mensagem velha', await p.js("document.querySelector('#lockErr').textContent") == '')
    else:
        await p.js("(()=>{const e=segLer();e.ate=Date.now()-1;segGravar(e)})()"); await recarrega(p)   # atalho no desktop: o relogio real ja foi exercitado em 360 px
    await p.preencher('#lockPin', PIN)
    await p.esperar("!document.querySelector('#lockScr')", 30)
    r = await p.js("({falhas:JSON.parse(localStorage.getItem('zion-agenda.seg')).falhas,ate:JSON.parse(localStorage.getItem('zion-agenda.seg')).ate,db:JSON.stringify(db),vis:getComputedStyle(document.querySelector('.app')).visibility,inert:document.querySelector('.app').inert})")
    T(R + 'Q07b', 'PIN certo depois da espera destranca; falhas e espera zeradas; app visivel e sem inert; dados intactos', r['falhas'] == 0 and r['ate'] == 0 and r['vis'] == 'visible' and not r['inert'] and r['db'] == base_db, {k: r[k] for k in ('falhas', 'ate', 'vis', 'inert')})
    # 3 erros + recarregar + 2 erros: o contador atravessa o recarregamento
    await recarrega(p)
    for i in range(3):
        await p.preencher('#lockPin', ERRADO); await p.esperar("!pinEmConferencia && document.querySelector('#lockErr').textContent.length>0", 30)
        await p.js("document.querySelector('#lockErr').textContent=''")
    await recarrega(p)
    for i in range(2):
        await p.preencher('#lockPin', ERRADO); await p.esperar("!pinEmConferencia && document.querySelector('#lockErr').textContent.length>0", 30)
        await p.js("document.querySelector('#lockErr').textContent=''") if i == 0 else None
    T(R + 'Q08', '3 erros, recarregar, 2 erros: o contador atravessa o recarregamento e a 5a falha impoe a espera', await p.js("document.querySelector('#lockPin').disabled") and await p.js("JSON.parse(localStorage.getItem('zion-agenda.seg')).falhas") == 5)
    # relogio do aparelho adiantado/atrasado: teto de 30 min
    await p.js("(()=>{const e=segLer();e.falhas=9;e.ate=Date.now()+86400000*30;segGravar(e)})()")
    r = await p.js("segEsperaMs(segLer())")
    T(R + 'Q09', 'espera gravada absurda (relogio adiantado 30 dias) e limitada a 30 min', r <= 1800000 + 5, r)
    await p.js("(()=>{const e=segLer();e.falhas=0;e.ate=0;segGravar(e)})()"); await recarrega(p)
    await p.preencher('#lockPin', PIN); await p.esperar("!document.querySelector('#lockScr')", 30)
    return p


# ------------------------------------------------------------------ Q2: backup cifrado, apagar tudo, importar, config volta
async def q_backup_cifrado(w):
    R = f'[{w}] '
    p = await novo(w, 800 if w < 600 else 900)
    await zera(p); await abre_config(p)
    ref = await p.js("JSON.stringify({c:db.config,p:db.profissionais,s:db.servicos,cl:db.clientes,ag:db.agendamentos,f:db.fechamentos,r:db.regrasComissao,m:db.movimentos,co:db.comissoes})")
    await liga_backup_senha_ui(p)
    T(R + 'Q10', 'backup com senha ligado pela tela (caixa "entendi" exigida antes)', await p.js("senhaBackupLigada()") and 'ligado' in (await toasts(p)).lower(), await toasts(p))
    # recusas de senha fraca / diferente
    await p.js("document.querySelector('[data-act=export]').click()"); await espera_dlg(p, 'Exportar backup com senha')
    await p.preencher('dialog input[name=senha]', '1234567890'); await p.preencher('dialog input[name=senha2]', '1234567890'); await submete(p)
    await p.esperar("document.querySelector('dialog[open] .err').textContent.length>0", 10)
    e1 = await erro_dlg(p)
    await p.preencher('dialog input[name=senha]', SENHA); await p.preencher('dialog input[name=senha2]', SENHA + 'x'); await submete(p)
    await p.esperar("document.querySelector('dialog[open] .err').textContent.includes('não são iguais')", 10)
    T(R + 'Q11', 'senha so numeros e senhas diferentes sao recusadas, e nada e baixado', 'números' in e1 and not await p.js("window.__baixados.length"), e1)
    await p.js("document.querySelector('dialog [data-act=close-dlg]').click()")
    T(R + 'Q12', 'cancelar a senha na exportacao NAO atualiza "Ultimo backup" (nao conta como backup feito)', 'nenhum ainda' in await p.js("document.querySelector('#ultBackup').textContent"), await p.js("document.querySelector('#ultBackup').textContent"))
    arq = await exporta_cifrado_ui(p)
    env = json.loads(arq['t'])
    bruto = arq['t']
    T(R + 'Q13', 'arquivo baixado e cifrado (formato v1, PBKDF2 1.000.000, AES-256-GCM) com nome -cifrado.json',
      env['formato'] == 'zion-agenda-backup-cifrado' and env['versao'] == 1 and env['kdf']['iteracoes'] == 1000000 and env['cifra']['alg'] == 'AES-256-GCM' and arq['n'].endswith('-cifrado.json'), {k: env[k] for k in ('formato', 'versao')} | {'n': arq['n']})
    T(R + 'Q14', 'o arquivo cifrado nao revela nomes, telefone, contagens, a senha nem a palavra "horario"/"profissionais"',
      not any(x in bruto for x in ('Cris', 'Segredo', 'Duda', '91111', 'Studio Zion', 'Fabiane', 'profissionais', 'horario', 'comissaoPeriodo', SENHA, 'Café')), bruto[:200])
    arq2 = await exporta_cifrado_ui(p)
    e2 = json.loads(arq2['t'])
    T(R + 'Q15', 'duas exportacoes do mesmo conteudo: sal, IV e texto cifrado diferentes (nada de IV reutilizado)', e2['kdf']['sal'] != env['kdf']['sal'] and e2['cifra']['iv'] != env['cifra']['iv'] and e2['dados'] != env['dados'])
    T(R + 'Q16', '"Ultimo backup" atualiza para hoje depois da exportacao concluida e a tela de config nao exibe a senha', 'hoje' in await p.js("document.querySelector('#ultBackup').textContent") and SENHA not in await p.js("document.body.innerText"))
    # PIN + senha de backup nunca em claro
    await ativa_pin_ui(p)
    arm = await varre_armazenamento(p)
    T(R + 'Q17', 'PIN e senha do backup nao aparecem em NENHUM armazenamento (localStorage, sessionStorage, cookie, IndexedDB); o PIN nao esta no db',
      PIN not in arm and SENHA not in arm and 'Café' not in arm and PIN not in await p.js("localStorage.getItem('zion-agenda.v1')"), None)
    T(R + 'Q18', 'o campo "seguranca" do db so tem {ativo:false} e o backup em claro (exportado sem senha) nao leva PIN, hash, sal nem biometria',
      await p.js("JSON.stringify(serializarBackup(db)).includes('\"pin\"')") is False and await p.js("JSON.stringify(db.config.seguranca)") == '{"ativo":false}' and 'salt' not in await p.js("serializarBackup(db)") and 'hash' not in await p.js("serializarBackup(db)"))
    # apagar tudo (backup cifrado exportado pela propria janela de apagar)
    await recarrega(p); await p.esperar(LOCK); await p.preencher('#lockPin', PIN); await p.esperar("!document.querySelector('#lockScr')", 30)
    await abre_config(p)
    await p.js("document.querySelector('#apagarBtn').click()"); await espera_dlg(p, 'Apagar todos os dados')
    await p.js("document.querySelector('[data-act=apagar-exportar]').click()"); await espera_dlg(p, 'Exportar backup com senha')
    await p.preencher('dialog input[name=senha]', SENHA); await p.preencher('dialog input[name=senha2]', SENHA); await submete(p)
    await espera_dlg(p, 'Apagar todos os dados', 40)
    r = await p.js("({marcado:document.querySelector('dialog form[data-form=apagar]').dataset.exportado,hint:document.querySelector('#apagarBk').textContent,baixados:window.__baixados.length})")
    T(R + 'Q19', 'apagar tudo: exportar com senha de dentro da janela de apagar reabre a janela ja marcada como "exportado"', r['marcado'] == '1' and 'exportado' in r['hint'].lower() and r['baixados'] >= 1, r)
    arq3 = await p.js("window.__baixados[window.__baixados.length-1]")
    await p.preencher('dialog input[name=confirma]', 'APAGAR'); await submete(p); await asyncio.sleep(0.4)
    r = await p.js("({cli:db.clientes.length,ag:db.agendamentos.length,f:db.fechamentos.length,est:db.config.estabelecimento,usu:db.config.usuario,hor:JSON.stringify(db.config.horario)===JSON.stringify(horarioPadrao()),per:db.config.comissaoPeriodo,lem:db.config.lembreteBackupDias,bak:JSON.parse(localStorage.getItem('zion-agenda.bak')||'null')&&JSON.parse(localStorage.getItem('zion-agenda.bak')).motivo})")
    T(R + 'Q20', 'apagar tudo: base vazia e configuracao volta ao padrao (nome, horario, periodicidade, lembrete 7); copia automatica antes-de-apagar-tudo guardada',
      r['cli'] == 0 and r['ag'] == 0 and r['f'] == 0 and r['est'] == 'ZION' and r['usu'] == '' and r['hor'] and r['per'] == 'mensal' and r['lem'] == 7 and r['bak'] == 'antes-de-apagar-tudo', r)
    await recarrega(p); await p.esperar(LOCK); await p.preencher('#lockPin', PIN); await p.esperar("!document.querySelector('#lockScr')", 30)
    T(R + 'Q21', 'apagar tudo mantem o PIN e o backup com senha ligados no aparelho (a tranca nao e apagada); depois de recarregar o app continua vazio e sem dados de exemplo',
      await p.js("db.clientes.length===0 && senhaBackupLigada() && segurancaAtiva()"), None)
    # importar com a senha certa, pela tela
    await abre_config(p)
    await importar(p, arq3['t'])
    await espera_dlg(p, 'Backup com senha')
    ruins = await p.js(f"({CONTRASTE})('dialog[open]')")
    T(R + 'Q22a', 'dialogo de senha da importacao: contraste AA e olho presente', not ruins and await p.js("!!document.querySelector('dialog[open] .pw-eye svg')"), ruins)
    await p.foto(f'q15-importa-senha-{w}.png')
    await p.preencher('dialog input[name=senha]', SENHA); await submete(p)
    await espera_toast(p, 'restaurado', 40)
    novo_ref = await p.js("JSON.stringify({c:db.config,p:db.profissionais,s:db.servicos,cl:db.clientes,ag:db.agendamentos,f:db.fechamentos,r:db.regrasComissao,m:db.movimentos,co:db.comissoes})")
    T(R + 'Q22', 'importar o cifrado com a senha certa: TODOS os dados e a configuracao voltam identicos (horario, periodicidade, lembrete, regra de comissao, fechamento)', novo_ref == ref, 'diferente' if novo_ref != ref else '')
    t = await p.js("document.querySelector('#view').innerText")
    r = await p.js("({hor:db.config.horario.dias[1].almoco,dom:db.config.horario.dias[0].aberto,per:db.config.comissaoPeriodo,lem:db.config.lembreteBackupDias,passo:db.config.horario.passo,regra:db.regrasComissao.length})")
    T(R + 'Q23', 'tela de Configuracoes reflete o que voltou: "Semanal", "A cada 15 dias", segunda 09:00 as 18:00 com almoco, domingo Fechado',
      'Semanal' in t and 'A cada 15' in await p.js("document.querySelector('#lembDias').selectedOptions[0].textContent") and '09:00' in t and 'Fechado' in t and r['hor'] == [720, 780] and r['passo'] == 30, [t[:300], r])
    await p.ir('#/agenda'); await asyncio.sleep(0.3)
    T(R + 'Q24', 'depois da restauracao a agenda renderiza sem erro de pagina e o PIN do aparelho nao foi mexido pelo restore', await p.js("!document.querySelector('.recuperacao')&&!!document.querySelector('#view')&&segurancaAtiva()") and not [x for x in p.erros if 'Uncaught' in str(x)], p.erros[-2:])
    return p, arq3['t']


# ------------------------------------------------------------------ Q3: senha errada, adulterado, cancelar
async def q_senha_errada(w, cifrado):
    R = f'[{w}] '
    p = await novo(w, 800 if w < 600 else 900)
    await zera(p); await abre_config(p)
    await p.js("save()")
    antes = await p.js("JSON.stringify(db)"); rev0 = await p.js("revCarregada"); bak0 = await p.js("localStorage.getItem('zion-agenda.bak')")
    await importar(p, cifrado)
    await espera_dlg(p, 'Backup com senha')
    await p.preencher('dialog input[name=senha]', 'senha-errada-123'); await submete(p)
    await p.esperar("document.querySelector('dialog[open] .err').textContent.length>0", 40)
    msg = await erro_dlg(p)
    T(R + 'Q25', 'senha errada: mensagem clara ("Senha incorreta, ou o arquivo foi alterado"), dialogo continua aberto para nova tentativa, nada alterado',
      'Senha incorreta' in msg and await p.js("!!document.querySelector('dialog[open]')") and await p.js("JSON.stringify(db)") == antes and await p.js("revCarregada") == rev0 and await p.js("localStorage.getItem('zion-agenda.bak')") == bak0, msg)
    T(R + 'Q26', 'a mensagem de senha errada nao vaza a senha digitada nem o conteudo', 'senha-errada' not in msg and 'Cris' not in msg)
    # senha vazia
    await p.preencher('dialog input[name=senha]', ''); await submete(p); await asyncio.sleep(0.3)
    T(R + 'Q27', 'senha vazia: pede a senha, sem tentar decifrar', 'Digite a senha' in await erro_dlg(p), await erro_dlg(p))
    # cancelar
    await p.js("document.querySelector('dialog [data-act=close-dlg]').click()")
    await espera_toast(p, 'cancelada', 10)
    T(R + 'Q28', 'cancelar a senha: "Importacao cancelada. Nada foi alterado."; base e revisao intactas; nenhuma copia automatica nova',
      await p.js("JSON.stringify(db)") == antes and await p.js("revCarregada") == rev0 and await p.js("localStorage.getItem('zion-agenda.bak')") == bak0, await toasts(p))
    # arquivo adulterado: troca um byte do texto cifrado
    env = json.loads(cifrado); raw = bytearray(__import__('base64').b64decode(env['dados'])); raw[len(raw) // 2] ^= 1
    env['dados'] = __import__('base64').b64encode(bytes(raw)).decode()
    await importar(p, json.dumps(env))
    await espera_dlg(p, 'Backup com senha')
    await p.preencher('dialog input[name=senha]', SENHA); await submete(p)
    await p.esperar("document.querySelector('dialog[open] .err').textContent.length>0", 40)
    m2 = await erro_dlg(p)
    T(R + 'Q29', 'arquivo adulterado (1 bit) com a senha CERTA: mesma mensagem da senha errada, nada alterado (GCM autentica)', m2 == msg and await p.js("JSON.stringify(db)") == antes, m2)
    await p.js("document.querySelector('dialog [data-act=close-dlg]').click()"); await asyncio.sleep(0.3)
    # parametros hostis
    for nome, mut in (('iteracoes absurdas', lambda e: e['kdf'].__setitem__('iteracoes', 10**9)), ('versao futura', lambda e: e.__setitem__('versao', 9)),
                      ('algoritmo trocado', lambda e: e['cifra'].__setitem__('alg', 'AES-128-CBC')), ('sal curto', lambda e: e['kdf'].__setitem__('sal', 'AAAA'))):
        e = json.loads(cifrado); mut(e)
        await importar(p, json.dumps(e)); await espera_toast(p, 'nada foi alterado', 10)
        T(R + f'Q30-{nome}', f'cifrado com {nome}: recusado ANTES de pedir senha ("Nada foi alterado")', not await p.js("!!document.querySelector('dialog[open]')") and await p.js("JSON.stringify(db)") == antes, await toasts(p))
    # lixo
    await importar(p, '{"formato":"zion-agenda-backup-cifrado","versao":1}'); await espera_toast(p, 'corrompido', 10)
    T(R + 'Q31', 'envelope cifrado sem campos: recusado como corrompido, sem excecao nao tratada', not [x for x in p.erros if 'Uncaught' in str(x)], p.erros[-2:])
    return p


# ------------------------------------------------------------------ Q4: backups v4 e v3 sem senha (reais, gerados pelas versoes antigas)
class H(SimpleHTTPRequestHandler):
    ROOT = [None]
    def translate_path(self, path):
        self.directory = str(H.ROOT[0]); return super().translate_path(path)
    def log_message(self, *a): pass
    def end_headers(self):
        self.send_header('Cache-Control', 'max-age=600'); super().end_headers()

def extrair(destino, commit):
    git = subprocess.run(['git', '-C', str(APP), 'archive', commit], capture_output=True, check=True).stdout
    subprocess.run(['tar', '-x', '-C', str(destino)], input=git, check=True)

CRIAR_V4 = r"""(()=>{
  db=emptyDb(); db.config.estabelecimento='Studio Zion'; db.config.usuario='Fabiane';
  db.profissionais.push({id:'p1',nome:'Ana',area:'Cabelos',cor:'#333333',anel:'#333333',bg:'#ffffff',comissao:40,atende:true,ativo:true,folgaDias:[],almoco:null,tel:'',aniversario:''},
                        {id:'p2',nome:'Bia',area:'Manicure',cor:'#444444',anel:'#444444',bg:'#ffffff',comissao:50,atende:true,ativo:true,folgaDias:[0],almoco:[720,780]});
  db.servicos.push({id:'s1',categoria:'A',nome:'Corte',preco:100,duracao:30,profs:['p1','p2'],ativo:true},{id:'s2',categoria:'A',nome:'Mao',preco:50,duracao:60,profs:['p2','p1'],ativo:true});
  db.clientes.push({id:'c1',nome:'Cris Segredo',tel:'(11) 91111-2222',obs:'',criadoEm:today(),aniversario:''},{id:'c2',nome:'Duda Sigilo',tel:'(11) 92222-3333',obs:'',criadoEm:today(),aniversario:''});
  const hoje=today(),d1=addDays(hoje,-1),d2=addDays(hoje,-2);
  criarAgendamento({data:d1,clienteId:'c1',profId:'p1',servicoId:'s1',inicio:600}); criarAgendamento({data:d1,clienteId:'c1',profId:'p2',servicoId:'s2',inicio:660});
  window.F1=fechar({clienteId:'c1',data:d1,forma:'pix'}).id;
  criarAgendamento({data:d2,clienteId:'c2',profId:'p2',servicoId:'s2',inicio:540}); window.F2=fechar({clienteId:'c2',data:d2,forma:'dinheiro'}).id;
  salvarRegraComissao({profId:'p1',servicoId:'s1',pct:60});
  salvarPeriodoComissao('quinzenal');
  const dias=[{aberto:false,entrada:480,saida:1200,almoco:null}];
  for(let i=1;i<=6;i++)dias.push({aberto:true,entrada:540,saida:1080,almoco:i===1?[720,780]:null});
  salvarHorario({passo:30,dias});
  pagarComissoes('p2','pix',10);
  estornar(F1,{valor:50,forma:'pix',motivo:'Estorno parcial v4'});
  db.bloqueios.push({id:uid(),data:hoje,profId:'p1',inicio:480,fim:540,motivo:'Dentista'});
  save(); return {v:db.v,f:db.fechamentos.length}
})()"""
CRIAR_V3 = r"""(()=>{
  db=emptyDb(); db.config={estabelecimento:'Studio Zion',usuario:'Fabiane'};
  db.profissionais.push({id:'p1',nome:'Ana',area:'Cabelos',cor:'#333333',anel:'#333333',bg:'#ffffff',comissao:40,atende:true,ativo:true});
  db.servicos.push({id:'s1',categoria:'A',nome:'Corte',preco:100,duracao:30,profs:['p1'],ativo:true});
  db.clientes.push({id:'c1',nome:'Cris Segredo',tel:'(11) 91111-2222',obs:'',criadoEm:today(),aniversario:''});
  const d1=addDays(today(),-1);
  criarAgendamento({data:d1,clienteId:'c1',profId:'p1',servicoId:'s1',inicio:600});
  window.F1=fechar({clienteId:'c1',data:d1,gorjeta:7.5,forma:'pix'}).id;
  estornar(F1,{valor:20,forma:'pix',motivo:'Parcial v3'});
  save(); return {v:db.v,f:db.fechamentos.length}
})()"""

async def exporta_de_versao(commit, criar, prefixo):
    """Sobe a versao antiga (git archive), cria dados pelas funcoes dela e devolve o texto do backup (JSON.stringify(db,null,2), como a versao antiga exporta)."""
    d = Path(tempfile.mkdtemp(prefix=prefixo)); extrair(d, commit)
    H.ROOT[0] = d
    srv = ThreadingHTTPServer(('127.0.0.1', 0), H); porta = srv.server_address[1]
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    pc_old = E.PORTA_CDP
    parar, pc = E.subir_chrome('zion-q15-')
    E.PORTA_CDP = pc
    try:
        p = await E.conectar(E.abrir_aba('about:blank'), 390, 844)
        await p.cmd('Page.addScriptToEvaluateOnNewDocument', source=E.PRE_PADRAO)
        await p.cmd('Page.navigate', url=f'http://localhost:{porta}/')
        await p.esperar(BOOT)
        cr = await p.js(criar)
        txt = await p.js("JSON.stringify(db,null,2)")
        ver = await p.js("document.querySelector('#ver').textContent")
        return txt, cr, ver
    finally:
        E.PORTA_CDP = pc_old
        parar(); srv.shutdown(); shutil.rmtree(d, ignore_errors=True)

async def q_backups_antigos(w, v4, v3):
    R = f'[{w}] '
    p = await novo(w, 800 if w < 600 else 900)
    await zera(p, "(()=>{db=emptyDb();save();return 1})()"); await abre_config(p)
    await liga_backup_senha_ui(p)   # opcao LIGADA: backup antigo sem senha tem que abrir mesmo assim
    await ativa_pin_ui(p)
    await recarrega(p); await p.esperar(LOCK); await p.preencher('#lockPin', PIN); await p.esperar("!document.querySelector('#lockScr')", 30)
    await abre_config(p)
    d4 = json.loads(v4)
    await importar(p, v4)
    await espera_toast(p, 'restaurado', 20)
    r = await p.js("({v:db.v,cli:db.clientes.length,f:db.fechamentos.length,est:db.fechamentos.flatMap(f=>f.estornos).length,per:db.config.comissaoPeriodo,lem:db.config.lembreteBackupDias,seg:JSON.stringify(db.config.seguranca),passo:db.config.horario.passo,dom:db.config.horario.dias[0].aberto,regra:db.regrasComissao.length,folga:db.profissionais[1].folgaDias,pin:segurancaAtiva(),bak:senhaBackupLigada(),dlg:!!document.querySelector('dialog[open]')})")
    T(R + 'Q32', 'backup v4 REAL (gerado pela 0.4.0) importa sem pedir senha mesmo com "backup com senha" ligado; ganha lembrete 7 e seguranca {ativo:false}; horario, periodicidade, regra, folga e estorno preservados',
      d4['v'] == 4 and r['v'] == 5 and r['cli'] == 2 and r['f'] == 2 and r['est'] == 1 and r['per'] == 'quinzenal' and r['lem'] == 7 and r['seg'] == '{"ativo":false}' and r['passo'] == 30 and not r['dom'] and r['regra'] == 1 and r['folga'] == [0] and not r['dlg'], {**r, 'v4': d4['v']})
    T(R + 'Q33', 'importar o v4 nao mexe no PIN nem na opcao de backup com senha do aparelho', r['pin'] and r['bak'])
    d3 = json.loads(v3)
    await importar(p, v3)
    await espera_toast(p, 'restaurado', 20)
    r = await p.js("({v:db.v,cli:db.clientes.length,gor:db.fechamentos[0].gorjeta,est:db.fechamentos[0].estornos.length,per:db.config.comissaoPeriodo,lem:db.config.lembreteBackupDias,hor:JSON.stringify(db.config.horario)===JSON.stringify(horarioPadrao()),dlg:!!document.querySelector('dialog[open]')})")
    T(R + 'Q34', 'backup v3 REAL (0.3.0, com gorjeta e estorno) importa sem senha: gorjeta 7,50 e estorno preservados, padroes v4/v5 aplicados (mensal, lembrete 7, 08-20)',
      d3['v'] == 3 and r['v'] == 5 and r['gor'] == 7.5 and r['est'] == 1 and r['per'] == 'mensal' and r['lem'] == 7 and r['hor'] and not r['dlg'], {**r, 'v3': d3['v']})
    # v5 adulterado a mao: PIN em claro e lembrete invalido
    v5 = json.loads(await p.js("serializarBackup(db)"))
    v5['config']['seguranca'] = {'ativo': True, 'pin': PIN, 'hash': 'x'}
    await importar(p, json.dumps(v5)); await espera_toast(p, 'restaurado', 20)
    arm = await varre_armazenamento(p)
    T(R + 'Q35', 'backup v5 forjado com {"ativo":true,"pin":"482916"} em config.seguranca: o PIN em claro NAO e gravado (descartado) e o PIN real do aparelho nao muda',
      PIN not in arm and await p.js("JSON.stringify(db.config.seguranca)") == '{"ativo":false}' and await p.js("segurancaAtiva()"), None)
    v5['config']['lembreteBackupDias'] = 3
    antes = await p.js("JSON.stringify(db)")
    await importar(p, json.dumps(v5)); await espera_toast(p, 'recusado', 20)
    T(R + 'Q36', 'backup v5 com lembrete invalido (3 dias): recusado inteiro, base intacta', await p.js("JSON.stringify(db)") == antes, await toasts(p))
    return p


# ------------------------------------------------------------------ Q5: tranca com dialogo aberto
async def q_tranca_dialogo(w):
    R = f'[{w}] '
    p = await novo(w, 800 if w < 600 else 900)
    await zera(p); await abre_config(p); await ativa_pin_ui(p)
    await p.ir('#/agenda')
    base = await p.js("JSON.stringify(db)")
    await p.js("document.querySelector('[data-act=new-ag]').click()"); await espera_dlg(p, 'Novo agendamento')
    await p.js("(()=>{const s=document.querySelector('#aCli');s.value='c2';s.dispatchEvent(new Event('change',{bubbles:true}))})()")
    # inatividade: o relogio real (5 min) e substituido pelo caminho real segChecar com ultimaAtividade antiga
    await p.js("ultimaAtividade=Date.now()-6*60000; segChecar()")
    await p.esperar(LOCK)
    r = await p.js("({dlg:!!document.querySelector('dialog[open]'),inert:document.querySelector('.app').inert,vis:getComputedStyle(document.querySelector('.app')).visibility,db:JSON.stringify(db)===" + json.dumps(base) + ",cli:db.agendamentos.length})")
    T(R + 'Q40', 'tranca por inatividade com o dialogo "Novo agendamento" aberto: dialogo fecha, app fica inerte/oculto, nada foi gravado pela metade', not r['dlg'] and r['inert'] and r['vis'] == 'hidden' and r['db'], r)
    vis = await p.js("(()=>{const t=document.body.innerText;return {cris:t.includes('Cris'),duda:t.includes('Duda')}})()")
    T(R + 'Q41', 'com a tranca, o nome dos clientes nao aparece em nenhum texto visivel da pagina (so a tela de PIN)', not vis['duda'] and not vis['cris'], vis)
    # tab/foco nao fura a tranca: foco no que esta atras
    r = await p.js("(()=>{const e=document.querySelector('[data-act=new-ag]');e.focus();return document.activeElement===e})()")
    T(R + 'Q42', 'elemento atras da tranca nao recebe foco (inert)', not r)
    await p.foto(f'q15-tranca-{w}.png')
    await p.preencher('#lockPin', PIN); await p.esperar("!document.querySelector('#lockScr')", 30)
    r = await p.js("({dlg:!!document.querySelector('dialog[open]'),n:db.agendamentos.length,hash:location.hash,inert:document.querySelector('.app').inert})")
    T(R + 'Q43', 'depois de destrancar: sem dialogo orfao, agenda na mesma rota, nenhum agendamento criado, app utilizavel', not r['dlg'] and r['n'] == 1 and r['hash'].startswith('#/agenda') and not r['inert'], r)
    await p.js("document.querySelector('[data-act=new-ag]').click()"); await espera_dlg(p, 'Novo agendamento', 8)
    T(R + 'Q44', 'novo agendamento abre normalmente depois de destrancar (estado do dialogo nao ficou preso)', True)
    await p.js("document.querySelector('dialog [data-act=close-dlg]').click()")
    # senha digitada em dialogo + tranca
    await abre_config(p); await liga_backup_senha_ui(p)
    await p.js("document.querySelector('[data-act=export]').click()"); await espera_dlg(p, 'Exportar backup com senha')
    await p.preencher('dialog input[name=senha]', SENHA); await p.preencher('dialog input[name=senha2]', SENHA)
    await p.js("segBloquear()"); await p.esperar(LOCK)
    resto = await p.js("[...document.querySelectorAll('#dlg input[type=password], #dlg input[type=text]')].map(i=>i.value)")
    T(R + 'Q45', 'tranca com o dialogo de SENHA DO BACKUP preenchido: a senha digitada nao deve continuar na memoria do DOM do dialogo fechado', all(v == '' for v in resto), resto)
    await asyncio.sleep(0.4)
    exp = await p.js("exportPendente")
    T(R + 'Q46', 'a exportacao pendente e cancelada pela tranca (nenhum arquivo e baixado depois de destrancar)', exp is None and await p.js("window.__baixados.length") == 0, exp)
    await p.preencher('#lockPin', PIN); await p.esperar("!document.querySelector('#lockScr')", 30)
    # apagar tudo aberto + tranca: nada apagado
    await abre_config(p); await p.js("document.querySelector('#apagarBtn').click()"); await espera_dlg(p, 'Apagar todos os dados')
    await p.js("document.querySelector('dialog input[name=jaTenho]').click()"); await p.preencher('dialog input[name=confirma]', 'APAGAR')
    await p.js("segBloquear()"); await p.esperar(LOCK)
    T(R + 'Q47', 'tranca com "Apagar todos os dados" preenchido: o dialogo fecha, nada e apagado e nada fica visivel nem focavel para continuar o apagar',
      not await p.js("!!document.querySelector('dialog[open]')") and await p.js("db.clientes.length") == 2 and await p.js("db.agendamentos.length") == 1, await p.js("db.clientes.length"))
    await p.preencher('#lockPin', PIN); await p.esperar("!document.querySelector('#lockScr')", 30)
    return p


# ------------------------------------------------------------------ Q6: standalone, instalar, lembrete, apagar sem backup
async def q_instalar(w):
    R = f'[{w}] '
    p = await novo(w, 800 if w < 600 else 900)
    await zera(p); await abre_config(p)
    inst = await p.js("document.querySelector('#cfgInstalar').innerText")
    T(R + 'Q50', 'navegador sem prompt: instrucoes para Android, iPhone e computador, sem botao Instalar', 'Android' in inst and 'iPhone' in inst and not await p.js("!!document.querySelector('[data-act=install]')"), inst[:160])
    await p.js("""(()=>{window.__prompted=0;const e=new Event('beforeinstallprompt');e.prompt=async()=>{window.__prompted++};e.userChoice=Promise.resolve({outcome:'accepted'});window.dispatchEvent(e)})()""")
    await asyncio.sleep(0.3)
    T(R + 'Q51', 'beforeinstallprompt: aparece o botao Instalar; clicar chama o prompt do navegador uma vez e volta ao passo a passo', await p.js("!!document.querySelector('[data-act=install]')"))
    await p.js("document.querySelector('[data-act=install]').click()"); await asyncio.sleep(0.4)
    T(R + 'Q52', 'depois do prompt o botao some (nao permite instalar duas vezes)', await p.js("window.__prompted") == 1 and not await p.js("!!document.querySelector('[data-act=install]')"))
    # standalone
    # o CDP nao emula display-mode: injeta o matchMedia de uma janela instalada (so exercita o caminho do app; instalacao real = celular)
    await p.cmd('Page.addScriptToEvaluateOnNewDocument', source="""(()=>{const m=window.matchMedia.bind(window);window.matchMedia=q=>/display-mode:\\s*standalone/.test(q)?{matches:true,media:q,addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}}:m(q)})()""")
    await recarrega(p); await abre_config(p)
    inst = await p.js("document.querySelector('#cfgInstalar').innerText")
    T(R + 'Q53', 'modo standalone: "Ja instalado", sem botao Instalar e sem o passo a passo (mesmo com o evento real beforeinstallprompt do Chrome)', 'Já instalado' in inst and 'Android' not in inst and not await p.js("!!document.querySelector('[data-act=install]')"), inst[:120])
    # standalone com PIN: abre trancado e tela cheia sem estouro
    await ativa_pin_ui(p); await recarrega(p); await p.esperar(LOCK)
    ov = await p.js("document.documentElement.scrollWidth<=innerWidth && document.querySelector('.lock-card').getBoundingClientRect().bottom<=innerHeight+1")
    T(R + 'Q54', 'standalone + PIN: abre trancado e o cartao da tranca cabe na tela (sem estouro)', ov and await p.js("bloqueado"))
    await p.preencher('#lockPin', PIN); await p.esperar("!document.querySelector('#lockScr')", 30)
    # nao duplica menu: menu lateral sem Exportar/Importar/Instalar
    await p.js("(()=>{const b=document.querySelector('.menu-btn');if(b&&getComputedStyle(b).display!=='none')b.click()})()"); await asyncio.sleep(0.3)
    menu = await p.js("[...document.querySelectorAll('#side a, #side button')].map(e=>e.textContent.trim().replace(/\\s+/g,' ')).join('|')")
    T(R + 'Q55', 'menu lateral nao tem mais Exportar, Importar, Baixar copia nem Instalar (foram para Configuracoes)', not re.search(r'Exportar|Importar|Instalar|Baixar', menu), menu)
    await p.cmd('Page.addScriptToEvaluateOnNewDocument', source="Object.defineProperty(navigator,'standalone',{get:()=>true})")
    await recarrega(p); await p.esperar(LOCK); await p.preencher('#lockPin', PIN); await p.esperar("!document.querySelector('#lockScr')", 30)
    await abre_config(p)
    T(R + 'Q56', 'iPhone (navigator.standalone=true, sem display-mode): tambem mostra "Ja instalado"', 'Já instalado' in await p.js("document.querySelector('#cfgInstalar').innerText"))
    return p

async def q_lembrete(w):
    R = f'[{w}] '
    p = await novo(w, 800 if w < 600 else 900)
    await zera(p); await abre_config(p)
    # 40 dias sem backup; lembrete atual = 15 (SETUP)
    dias = lambda n: f"(()=>{{gravarMeta({{lastBackup:addDays(today(),-{n})+'T12:00:00.000Z'}})  /* data local, nao UTC: perto das 21h em Brasilia Date.now()-Nd cai no dia seguinte em UTC e erra o limite por 1 dia */;lembreteAdiado=false;renderAlertas();return !!document.querySelector('#alertas .alerta')}})()"
    T(R + 'Q60', 'lembrete 15 dias: ultimo backup ha 15 dias NAO avisa (e "mais de 15"); ha 16 dias avisa com o numero certo', not await p.js(dias(15)) and await p.js(dias(16)) and 'mais de 15 dias' in await p.js("document.querySelector('#alertas').innerText"))
    await p.js("document.querySelector('#lembDias').value='0'; document.querySelector('#lembDias').dispatchEvent(new Event('change',{bubbles:true}))"); await asyncio.sleep(0.3)
    T(R + 'Q61', 'trocar para "Desligado" na tela some com o aviso na hora (sem recarregar); o select mostra Desligado e o db grava 0', not await p.js("!!document.querySelector('#alertas .alerta')") and await p.js("db.config.lembreteBackupDias") == 0 and await p.js("document.querySelector('#lembDias').selectedOptions[0].textContent") == 'Desligado')
    await p.js(dias(400)); await recarrega(p)
    for rota in ('#/agenda', '#/caixa', '#/clientes', '#/config'):
        await p.ir(rota); await asyncio.sleep(0.2)
        if await p.js("!!document.querySelector('#alertas .alerta')"):
            T(R + 'Q62b', f'aviso de backup apareceu com o lembrete desligado em {rota}', False, await p.js("document.querySelector('#alertas').innerText")); break
    else: T(R + 'Q62b', 'nenhuma rota mostra aviso de backup com o lembrete desligado', True)
    # cartao de exportar no banner: o aviso de falha de gravacao continua independente do lembrete
    await p.js("saveFailed=true;renderAlertas()")
    T(R + 'Q63', 'lembrete desligado NAO silencia o aviso de falha de gravacao (alerta de erro continua)', await p.js("!!document.querySelector('#alertas .alerta.erro')"))
    await p.js("saveFailed=false;renderAlertas()")
    # exportar com desligado nao quebra e o desligado sobrevive ao backup/import
    await abre_config(p)
    await p.js("document.querySelector('[data-act=export]').click()")
    txt = await p.js("window.__baixados[window.__baixados.length-1].t")
    T(R + 'Q64', 'exportar com lembrete desligado grava lembreteBackupDias:0 no arquivo e a data do ultimo backup e atualizada', json.loads(txt)['config']['lembreteBackupDias'] == 0 and 'hoje' in await p.js("document.querySelector('#ultBackup').textContent"))
    await p.js("document.querySelector('#lembDias').value='30'; document.querySelector('#lembDias').dispatchEvent(new Event('change',{bubbles:true}))")
    await importar(p, txt); await espera_toast(p, 'restaurado', 15)
    T(R + 'Q65', 'importar esse arquivo devolve "Desligado" (valor 0 nao vira o padrao 7 por falsy)', await p.js("db.config.lembreteBackupDias") == 0 and await p.js("document.querySelector('#lembDias')?document.querySelector('#lembDias').selectedOptions[0].textContent:'Desligado'") == 'Desligado', await p.js("db.config.lembreteBackupDias"))
    # cruzamento config nova x telas antigas (B-40-01): cada tela de config preserva as demais
    await abre_config(p)
    await p.js("document.querySelector('[data-act=config]').click()"); await espera_dlg(p, 'Identifica')
    await p.preencher('dialog input[name=estabelecimento]', 'Studio Novo'); await p.preencher('dialog input[name=usuario]', 'Fabi')
    await submete(p); await asyncio.sleep(0.3)
    c = await p.js("JSON.stringify(db.config)")
    T(R + 'Q66', 'salvar Identificacao preserva horario, periodicidade, lembrete e seguranca (B-40-01 na 0.5.0)', json.loads(c)['lembreteBackupDias'] == 0 and json.loads(c)['comissaoPeriodo'] == 'semanal' and json.loads(c)['horario']['passo'] == 30 and json.loads(c)['seguranca'] == {'ativo': False} and json.loads(c)['estabelecimento'] == 'Studio Novo', c[:300])
    await p.js("document.querySelector('[data-act=periodo-comissao]').click()"); await asyncio.sleep(0.3)
    await p.preencher('dialog [name=periodo]', 'mensal'); await submete(p); await asyncio.sleep(0.3)
    c = json.loads(await p.js("JSON.stringify(db.config)"))
    T(R + 'Q67', 'salvar periodicidade preserva identificacao, horario e lembrete', c['lembreteBackupDias'] == 0 and c['estabelecimento'] == 'Studio Novo' and c['horario']['passo'] == 30 and c['comissaoPeriodo'] == 'mensal', c)
    await p.js("document.querySelector('[data-act=horario]').click()"); await asyncio.sleep(0.3)
    await submete(p); await asyncio.sleep(0.3)
    c = json.loads(await p.js("JSON.stringify(db.config)"))
    T(R + 'Q68', 'salvar horario (sem mexer) preserva lembrete, periodicidade, identificacao e seguranca', c['lembreteBackupDias'] == 0 and c['comissaoPeriodo'] == 'mensal' and c['estabelecimento'] == 'Studio Novo' and c['seguranca'] == {'ativo': False}, c)
    await recarrega(p)
    T(R + 'Q69', 'recarregar depois das tres edicoes: sem tela de Recuperacao e config intacta', not await p.js("typeof locked!=='undefined'&&!!locked") and await p.js("db.config.lembreteBackupDias") == 0)
    return p

async def q_apagar_sem_backup(w):
    R = f'[{w}] '
    p = await novo(w, 800 if w < 600 else 900)
    await zera(p); await abre_config(p)
    base = await p.js("JSON.stringify(db)")
    await apaga_tudo_ui(p, ja_tenho=False, texto='APAGAR')
    e1 = await erro_dlg(p)
    T(R + 'Q70', 'apagar tudo SEM backup (nem exportar nem a caixa): recusado com "Exporte um backup agora..."; dialogo aberto; nada apagado', 'Exporte um backup' in e1 and await p.js("JSON.stringify(db)") == base, e1)
    await p.preencher('dialog input[name=confirma]', 'apagar'); await p.js("document.querySelector('dialog input[name=jaTenho]').click()"); await submete(p); await asyncio.sleep(0.3)
    e2 = await erro_dlg(p)
    T(R + 'Q71', 'com a caixa marcada mas "apagar" em minusculas: recusado ("Digite APAGAR..."), nada apagado', 'APAGAR' in e2 and await p.js("JSON.stringify(db)") == base, e2)
    await p.preencher('dialog input[name=confirma]', ' APAGAR '); await submete(p); await asyncio.sleep(0.5)
    # estado se apagou
    if await p.js("db.clientes.length") != 0:
        T(R + 'Q72b', 'APAGAR com espacos nao apagou; dialogo continua', await p.js("!!document.querySelector('dialog[open]')"))
        await p.preencher('dialog input[name=confirma]', 'APAGAR'); await submete(p); await asyncio.sleep(0.5)
    bak = await p.js("JSON.parse(localStorage.getItem('zion-agenda.bak'))")
    T(R + 'Q73', 'cancelar nao grava copia; apagar grava a copia automatica "antes-de-apagar-tudo" com os dados originais completos (recuperavel)', bak and bak['motivo'] == 'antes-de-apagar-tudo' and 'Cris Segredo' in bak['dados'], bak and bak['motivo'])
    await abre_config(p)
    T(R + 'Q75', 'Config oferece "Baixar copia automatica" e "Ultimo backup: nenhum ainda"', await p.js("!!document.querySelector('#bakBtn')") and 'nenhum' in await p.js("document.querySelector('#ultBackup').textContent"))
    await p.js("document.querySelector('#bakBtn').click()")
    arq = await p.js("window.__baixados[window.__baixados.length-1]")
    T(R + 'Q76', 'a copia automatica baixada e um backup valido e reimportavel que devolve os dados apagados', arq and 'copia-automatica' in arq['n'], arq and arq['n'])
    await importar(p, arq['t']); await espera_toast(p, 'restaurado', 15)
    T(R + 'Q77', 'importar a copia automatica restaura clientes, fechamento e configuracao (resgate depois de apagar sem backup)', await p.js("db.clientes.length") == 2 and await p.js("db.fechamentos.length") == 1 and await p.js("db.config.comissaoPeriodo") == 'semanal')
    await p.js("(()=>{window.__conf=false})()")
    await p.js("document.querySelector('[data-act=apagar-tudo]')&&0")
    # nao-regressao: ?demo=1 num aparelho com dados pede confirmacao e deixa config valida
    await p.js("window.__conf=true")
    await recarrega(p, BASE + '?demo=1'); await asyncio.sleep(1.2)
    r = await p.js("({loc:typeof locked!=='undefined'&&!!locked,lem:db.config.lembreteBackupDias,seg:JSON.stringify(db.config.seguranca),v:db.v,cli:db.clientes.length})")
    await recarrega(p, BASE)
    r2 = await p.js("({loc:typeof locked!=='undefined'&&!!locked,lem:db.config.lembreteBackupDias,v:db.v})")
    T(R + 'Q78', '?demo=1 gera uma base valida v5 (lembrete e seguranca) que sobrevive a recarregar sem cair na Recuperacao', not r['loc'] and r['v'] == 5 and r['lem'] in (0, 7, 15, 30) and r['seg'] == '{"ativo":false}' and not r2['loc'], {**r, **r2})
    return p


# ------------------------------------------------------------------ Q7: PIN: forgot PIN completo (esqueci -> importar cifrado), duas abas
async def q_esqueci(w, cifrado):
    R = f'[{w}] '
    p = await novo(w, 800 if w < 600 else 900)
    await zera(p); await abre_config(p); await ativa_pin_ui(p); await liga_backup_senha_ui(p)
    await recarrega(p); await p.esperar(LOCK)
    await p.js("document.querySelector('#lockScr [data-act=seg-esqueci]').click()"); await espera_dlg(p, 'Esqueci o PIN')
    await submete(p); await asyncio.sleep(0.3)
    e1 = await erro_dlg(p)
    await p.js("document.querySelector('dialog input[name=ciente]').click()"); await p.preencher('dialog input[name=confirma]', 'apagar'); await submete(p); await asyncio.sleep(0.3)
    e2 = await erro_dlg(p)
    T(R + 'Q80', '"Esqueci o PIN": sem a caixa e com "apagar" minusculo e recusado, e nada e apagado', 'Marque a caixa' in e1 and 'APAGAR' in e2 and await p.js("db.clientes.length") == 2, [e1, e2])
    await p.preencher('dialog input[name=confirma]', 'APAGAR'); await submete(p)
    await asyncio.sleep(1.0); await p.esperar(BOOT, 30); await p.js(INSTR)
    r = await p.js("({lock:!!document.querySelector('#lockScr'),cli:db.clientes.length,seg:localStorage.getItem('zion-agenda.seg'),bak:localStorage.getItem('zion-agenda.bak'),meta:Object.keys(localStorage).filter(k=>k.startsWith('zion-agenda.')),hash:location.hash})")
    T(R + 'Q81', 'Esqueci o PIN confirmado: app recarrega destrancado, vazio, sem PIN, sem copia automatica e sem resgate (sem porta dos fundos)', not r['lock'] and r['cli'] == 0 and r['seg'] is None and r['bak'] is None, r)
    arm = await varre_armazenamento(p)
    T(R + 'Q82', 'apos Esqueci o PIN nenhum dado antigo (nomes dos clientes) sobra em nenhuma chave do armazenamento', 'Cris' not in arm and 'Segredo' not in arm and 'Duda' not in arm, [k for k in json.loads(arm) if 'Cris' in json.loads(arm)[k]])
    await abre_config(p)
    await importar(p, cifrado)
    await espera_dlg(p, 'Backup com senha'); await p.preencher('dialog input[name=senha]', SENHA); await submete(p)
    await espera_toast(p, 'restaurado', 40)
    T(R + 'Q83', 'fluxo completo do dia ruim: Esqueci o PIN -> app vazio -> importar backup cifrado com a senha -> dados de volta; PIN continua desligado',
      await p.js("db.clientes.length") == 2 and not await p.js("segurancaAtiva()"))
    return p

async def q_duas_abas(w):
    R = f'[{w}] '
    a = await novo(w, 800 if w < 600 else 900)
    await zera(a); await abre_config(a)
    b = await novo(w, 800 if w < 600 else 900)
    await ativa_pin_ui(a)
    await asyncio.sleep(0.8)
    T(R + 'Q90', 'PIN ligado na aba A com a aba B ja aberta: B nao e trancada na hora (cada aba tem a sua tranca; B tranca pelo tempo ocioso ou ao recarregar)', not await b.js("bloqueado"))
    await b.js("ultimaAtividade=Date.now()-6*60000; segChecar()"); await b.esperar(LOCK)
    T(R + 'Q91', 'aba B ociosa passa a trancar pelo PIN criado na aba A', await b.js("bloqueado"))
    await a.js("document.querySelector('#pinDesligar,[data-act=seguranca-desligar]').click()"); await p_tela(a, 'Desligar o bloqueio')
    await a.preencher('.pin-screen input[name=atual]', PIN); await a.js("document.querySelector('.pin-screen form').requestSubmit()"); await a.esperar("!document.querySelector('.pin-screen')", 30)
    await b.esperar("!document.querySelector('#lockScr')", 10)
    T(R + 'Q92', 'PIN desligado na aba A destranca a aba B sozinha (evento storage)', not await b.js("bloqueado"))
    await a.js("window.close&&0")
    return a


# ------------------------------------------------------------------ Q8: olho, emoji, contraste, linguagem
async def q_a11y(w):
    R = f'[{w}] '
    p = await novo(w, 800 if w < 600 else 900)
    await zera(p); await abre_config(p)
    telas = {}
    async def pega(nome, sel='dialog[open]'):
        telas[nome] = {
            'pw': await p.js(f"[...document.querySelectorAll('{sel} input[type=password], {sel} input[data-pin]')].map(i=>({{id:i.id,eye:!!i.parentElement.querySelector('button.pw-eye svg'),lbl:(i.parentElement.querySelector('button.pw-eye')||{{}}).getAttribute&&i.parentElement.querySelector('button.pw-eye').getAttribute('aria-label')}}))"),
            'emoji': await p.js(f"new RegExp({json.dumps(EMOJI)},'u').test(document.querySelector('{sel}').innerText)"),
            'ruins': await p.js(f"({CONTRASTE})('{sel}')"),
            'ov': await p.js("document.documentElement.scrollWidth<=innerWidth+1"),
            'svgok': await p.js(f"[...document.querySelectorAll('{sel} svg.i')].every(s=>s.getAttribute('aria-hidden')==='true')")}
    # config inteira
    await pega('config', '#view')
    # explicativa
    await p.js("document.querySelector('#blocoBloqueio [data-act=seguranca-config]').click()"); await espera_tela(p, 'Antes de ativar')
    await pega('explicativa', '.pin-screen'); expl = await p.js("document.querySelector('.pin-screen').innerText")
    await p.js("document.querySelectorAll('.pin-screen input[name=ciente]').forEach(c=>c.click())"); await submete_tela(p); await espera_tela(p, 'Criar PIN'); await pega('criar-pin', '.pin-screen')
    await p.preencher('.pin-screen input[name=pin]', PIN); await p.preencher('.pin-screen input[name=pin2]', PIN); await submete_tela(p); await p.esperar("!document.querySelector('.pin-screen')", 30)
    await abre_config(p)
    await p.js("document.querySelector('#pinTrocar').click()"); await espera_tela(p, 'Trocar PIN'); await pega('trocar-pin', '.pin-screen'); await p.ir('#/config')
    await p.js("document.querySelector('[data-act=seguranca-desligar]').click()"); await espera_tela(p, 'Desligar o bloqueio'); await pega('desligar-pin', '.pin-screen'); await p.ir('#/config')
    await p.js("document.querySelector('#bakSenhaBtn').click()"); await espera_dlg(p, 'Ligar o backup com senha'); await pega('ciente-backup')
    await p.js("document.querySelector('dialog input[name=ciente]').click()"); await submete(p); await p.esperar("!document.querySelector('dialog[open]')", 15)
    await p.js("document.querySelector('[data-act=export]').click()"); await espera_dlg(p, 'Exportar backup com senha'); await pega('exportar-senha'); await p.foto(f'q15-exporta-senha-{w}.png')
    await p.js("document.querySelector('dialog [data-act=close-dlg]').click()")
    await p.js("document.querySelector('#apagarBtn').click()"); await espera_dlg(p, 'Apagar todos os dados'); await pega('apagar'); await p.js("document.querySelector('dialog [data-act=close-dlg]').click()")
    await p.js("segBloquear()"); await p.esperar(LOCK); await pega('lock', '#lockScr'); await p.foto(f'q15-lock-{w}.png')
    await p.js("document.querySelector('#lockScr [data-act=seg-esqueci]').click()"); await espera_dlg(p, 'Esqueci o PIN'); await pega('esqueci', 'dialog[open]')
    # olho em TODOS os campos
    sem = {k: [c for c in v['pw'] if not c['eye']] for k, v in telas.items() if any(not c['eye'] for c in v['pw'])}
    npw = sum(len(v['pw']) for v in telas.values())
    T(R + 'Q100', f'todo campo de senha/PIN ({npw} campos em {len(telas)} telas: criar, trocar, desligar, exportar, importar-ja-testado, tranca) tem o botao de olho com SVG', not sem and npw >= 8, sem)
    # alternancia do olho na tranca
    await p.js("document.querySelector('#dlg [data-act=close-dlg]').click()")
    await p.js("(()=>{const b=document.querySelector('#lockScr .pw-eye');b.click()})()")
    r = await p.js("(()=>{const i=document.querySelector('#lockPin'),b=document.querySelector('#lockScr .pw-eye');return {t:i.type,p:b.getAttribute('aria-pressed'),l:b.getAttribute('aria-label')}})()")
    await p.js("document.querySelector('#lockScr .pw-eye').click()")
    r2 = await p.js("(()=>{const i=document.querySelector('#lockPin'),b=document.querySelector('#lockScr .pw-eye');return {t:i.type,p:b.getAttribute('aria-pressed'),l:b.getAttribute('aria-label')}})()")
    T(R + 'Q101', 'olho da tranca: password -> text (eye-off, "Ocultar PIN") -> password (eye, "Mostrar PIN"), aria-pressed acompanha', r['t'] == 'text' and r['p'] == 'true' and r['l'].startswith('Ocultar') and r2['t'] == 'password' and r2['p'] == 'false' and r2['l'].startswith('Mostrar'), [r, r2])
    # emoji (DOM e codigo)
    com_emoji = [k for k, v in telas.items() if v['emoji']]
    T(R + 'Q102', 'nenhum emoji como icone em nenhuma das telas novas (DOM renderizado); todos os SVG sao aria-hidden', not com_emoji and all(v['svgok'] for v in telas.values()), com_emoji)
    fonte = {a: Path(APP / a).read_text(encoding='utf-8') for a in ('index.html', 'app.css', 'sw.js', 'manifest.webmanifest')}
    fonte['src/**/*.js'] = ''.join(f.read_text(encoding='utf-8') for f in sorted((APP / 'src').rglob('*.js')))
    achados = {a: sorted(set(re.findall(r'[\U0001F300-\U0001FAFF☀-➿⭐⭕✅❌]', t))) for a, t in fonte.items()}
    T(R + 'Q103', 'codigo-fonte (src/**/*.js, index.html, app.css, sw.js, manifest) sem emoji nem simbolo-icone (dingbats)', not any(achados.values()), achados)
    # contraste
    ruins = {k: v['ruins'] for k, v in telas.items() if v['ruins']}
    T(R + 'Q104', f'contraste AA (>=4,5:1) em todo texto de {len(telas)} telas novas ({w} px)', not ruins, ruins)
    T(R + 'Q105', 'nenhuma das telas novas tem rolagem horizontal', all(v['ov'] for v in telas.values()), [k for k, v in telas.items() if not v['ov']])
    # linguagem da explicativa
    jargao = [x for x in ('PBKDF2', 'AES', 'GCM', 'hash', 'WebAuthn', 'criptograf', 'cifra', 'SHA', 'iterações', 'salt') if x.lower() in expl.lower()]
    frases = [f for f in re.split(r'[.!?]\s', expl) if f.strip()]
    longas = [len(f.split()) for f in frases if len(f.split()) > 40]
    T(R + 'Q106', 'tela explicativa em linguagem simples: sem jargao (PBKDF2, AES, hash, criptografia...) e sem frase acima de 40 palavras', not jargao and not longas, [jargao, longas])
    T(R + 'Q107', 'tela explicativa diz com honestidade: o PIN nao embaralha os dados; quem tem conhecimento tecnico ainda le; mantenha a senha de tela do celular; sem backup os dados se perdem',
      'não embaralha os dados' in expl and 'tranca na porta do app' in expl and 'senha de tela' in expl and 'Sem backup, os dados se perdem' in expl and 'Entendi' in expl, expl[:200])
    prom = re.findall(r'dados (?:est[aã]o |ficam )?seguros|totalmente seguro|mais seguro|criptografad|blindad|inviol[aá]vel|à prova|100 ?%', expl.lower())
    T(R + 'Q108', 'a explicativa nao promete mais do que entrega (sem "dados seguros", "criptografado", "blindado", "inviolavel", "a prova")', not prom, prom)
    inst = await p.js("(()=>{const e=document.querySelector('#cfgInstalar');return e?e.innerText:''})()")
    return p, telas, expl


# ------------------------------------------------------------------ Q9: migracao REAL 0.4.0 -> 0.5.0 pelo service worker
CRIAR_040 = CRIAR_V4
async def q_migracao_v040():
    antigo = Path(tempfile.mkdtemp(prefix='zion-v040-'))
    extrair(antigo, 'f5dd589')
    H.ROOT[0] = antigo
    srv = ThreadingHTTPServer(('127.0.0.1', 0), H); porta = srv.server_address[1]
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    pc_old = E.PORTA_CDP
    parar, pc = E.subir_chrome('zion-upd4-'); E.PORTA_CDP = pc
    base = f'http://localhost:{porta}/'
    R = '[mig] '
    try:
        p = await E.conectar(E.abrir_aba('about:blank'), 390, 844)
        await p.cmd('Network.enable')
        await p.cmd('Page.addScriptToEvaluateOnNewDocument', source=E.PRE_PADRAO)
        await p.cmd('Page.navigate', url=base); await p.esperar(BOOT)
        assert await E.ate(p, "(async()=>{const r=await navigator.serviceWorker.getRegistration();return r&&r.active&&r.active.state==='activated'&&(await caches.keys()).includes('zion-agenda-v0.4.0')})()"), 'SW 0.4.0 nao ativou'
        cr = await p.js(CRIAR_040)
        T(R + 'Q110', 'base real da 0.4.0 criada pelas funcoes da propria 0.4.0 (esquema v4, 2 fechamentos, estorno parcial, regra, folga, almoco, horario e periodicidade proprios)', cr['v'] == 4 and cr['f'] == 2, cr)
        antes_raw = await p.js("localStorage.getItem('zion-agenda.v1')")
        antes = json.loads(antes_raw)
        await p.cmd('Network.clearBrowserCache')
        H.ROOT[0] = APP
        await p.cmd('Page.navigate', url=base); await p.esperar("typeof db!=='undefined'")
        await p.js("(async()=>{const r=await navigator.serviceWorker.getRegistration();await r.update();return 1})()")
        for _ in range(80):
            ks = await p.js("caches.keys()")
            if E.CACHE_ATUAL in ks and 'zion-agenda-v0.4.0' not in ks: break
            await asyncio.sleep(0.25)
        ks = await p.js("caches.keys()")
        T(R + 'Q111', f'SW {E.VERSAO} instalou e removeu o cache da 0.4.0', E.CACHE_ATUAL in ks and 'zion-agenda-v0.4.0' not in ks, ks)
        T(R + 'Q112', 'a troca do SW nao grava nada nos dados (texto bruto identico, ainda v4 no disco)', await p.js("localStorage.getItem('zion-agenda.v1')") == antes_raw)
        for _ in range(4):
            await p.cmd('Page.navigate', url=base); await p.esperar("typeof db!=='undefined' && document.querySelector('#view').innerHTML.length>10")
            if f'v{E.VERSAO}' in await p.js("document.querySelector('#ver').textContent"): break
            await asyncio.sleep(0.5)
        await p.js(INSTR)
        est = await p.js("({ver:document.querySelector('#ver').textContent,locked:(typeof locked!=='undefined'&&locked)?locked.motivo:null,v:db.v,bruto:JSON.parse(localStorage.getItem('zion-agenda.v1')).v,seg:localStorage.getItem('zion-agenda.seg'),lock:!!document.querySelector('#lockScr')})")
        T(R + 'Q113', f'{E.VERSAO} abre direto sobre a base 0.4.0: sem recuperacao, SEM tranca (usuaria antiga nao e trancada por surpresa), esquema v5 em memoria e v4 no disco, sem chave de seguranca', est['ver'] == f'ZION Agenda v{E.VERSAO}' and not est['locked'] and est['v'] == 5 and est['bruto'] == 4 and est['seg'] is None and not est['lock'], est)
        bak = await p.js("JSON.parse(localStorage.getItem('zion-agenda.bak')||'null')")
        T(R + 'Q114', 'copia automatica ANTES de migrar: .bak guarda o texto da 0.4.0 byte a byte (motivo migracao-esquema-v4)', bool(bak) and bak.get('dados') == antes_raw and bak.get('motivo') == 'migracao-esquema-v4', bak and bak.get('motivo'))
        m = json.loads(await p.js("JSON.stringify(db)"))
        difs = []
        for k, v in antes.items():
            if k in ('v', 'rev'): continue
            dep = m.get(k)
            if k == 'config': dep = {kk: vv for kk, vv in dep.items() if kk not in ('lembreteBackupDias', 'seguranca')}
            if k in ('profissionais', 'clientes'):  # 0.10/0.11: campos novos de cadastro (tel, aniversario) nascem com ''
                dep = [{kk: vv for kk, vv in x.items() if kk not in ('tel', 'aniversario')} for x in dep]
                v = [{kk: vv for kk, vv in x.items() if kk not in ('tel', 'aniversario')} for x in v]
            if dep != v: difs.append(k)
        T(R + 'Q115', 'nenhum dado perdido ou alterado da 0.4.0 (todas as colecoes iguais; config so ganha lembrete e seguranca)', not difs, difs)
        T(R + 'Q116', 'config migrada: horario 09-18 com almoco, periodicidade quinzenal e identificacao preservados; lembrete 7; seguranca {ativo:false}',
          m['config']['comissaoPeriodo'] == 'quinzenal' and m['config']['horario']['passo'] == 30 and not m['config']['horario']['dias'][0]['aberto'] and m['config']['horario']['dias'][1]['almoco'] == [720, 780]
          and m['config']['lembreteBackupDias'] == 7 and m['config']['seguranca'] == {'ativo': False} and m['config']['usuario'] == 'Fabiane', m['config'])
        # Configuracoes migradas, cada edicao preserva o resto (B-40-01 na migracao)
        await p.ir('#/config'); await asyncio.sleep(0.3)
        t = await p.js("document.querySelector('#view').innerText")
        T(R + 'Q117', 'Configuracoes na base migrada: mostra Quinzenal, horario 09:00-18:00, "Fechado" no domingo, lembrete 7, sem erro de pagina', 'Quinzenal' in t and '09:00' in t and 'Fechado' in t and await p.js("document.querySelector('#lembDias').value") == '7' and not [x for x in p.erros if 'Uncaught' in str(x)], p.erros[-2:])
        await p.js("document.querySelector('#lembDias').value='30'; document.querySelector('#lembDias').dispatchEvent(new Event('change',{bubbles:true}))"); await asyncio.sleep(0.3)
        await p.js("document.querySelector('[data-act=config]').click()"); await asyncio.sleep(0.3)
        await p.preencher('dialog input[name=usuario]', 'Fabi 2'); await submete(p); await asyncio.sleep(0.3)
        c = json.loads(await p.js("JSON.stringify(db.config)"))
        T(R + 'Q118', 'na base migrada: mudar lembrete (30) e depois salvar Identificacao preserva horario e periodicidade da 0.4.0', c['lembreteBackupDias'] == 30 and c['comissaoPeriodo'] == 'quinzenal' and c['horario']['dias'][1]['almoco'] == [720, 780] and c['usuario'] == 'Fabi 2', c)
        await recarrega(p, base)
        T(R + 'Q119', 'recarregar apos as edicoes: disco agora v5, sem recuperacao, dados de fechamento e comissoes iguais (saldo da Bia, estorno)', await p.js("JSON.parse(localStorage.getItem('zion-agenda.v1')).v") == 5 and await p.js("db.fechamentos.length") == 2 and await p.js("db.fechamentos.flatMap(f=>f.estornos).length") == 1 and not await p.js("typeof locked!=='undefined'&&!!locked"))
        # PIN + backup com senha em cima da base migrada, e exportar/importar do ciclo completo
        await p.js("window.__confirms=[]"); await abre_config_p(p)
        await ativa_pin_ui(p)
        await liga_backup_senha_ui(p)
        arq = await exporta_cifrado_ui(p)
        T(R + 'Q120', 'base migrada: PIN + backup com senha + exportar cifrado funcionam em cima dos dados da 0.4.0', json.loads(arq['t'])['formato'] == 'zion-agenda-backup-cifrado')
        # segunda atualizacao: SW nao regride e abre offline trancado
        await p.cmd('Network.emulateNetworkConditions', offline=True, latency=0, downloadThroughput=-1, uploadThroughput=-1)
        await p.cmd('Page.reload'); await p.esperar(LOCK, 30)
        T(R + 'Q121', f'offline apos a migracao: o app abre (cache do SW) na {E.VERSAO} e ja trancado pelo PIN', await p.js("bloqueado") and await p.js("document.querySelector('#ver').textContent") == f'ZION Agenda v{E.VERSAO}')
        await p.cmd('Network.emulateNetworkConditions', offline=False, latency=0, downloadThroughput=-1, uploadThroughput=-1)
        # backup cifrado 0.5.0 aberto pela 0.4.0: recusado
        H.ROOT[0] = antigo
        q = await E.conectar(E.abrir_aba('about:blank'), 390, 844)
        await q.cmd('Page.addScriptToEvaluateOnNewDocument', source=E.PRE_PADRAO)
        await q.cmd('Page.navigate', url=f'http://127.0.0.1:{porta}/'); await q.esperar(BOOT)
        ver = await q.js("document.querySelector('#ver').textContent")
        await q.js(f"""(()=>{{const f=new File([{json.dumps(arq['t'])}],'b.json');const dt=new DataTransfer();dt.items.add(f);const i=document.querySelector('#fileIn');i.files=dt.files;i.dispatchEvent(new Event('change'))}})()""")
        await asyncio.sleep(0.8)
        toast = await q.js("document.querySelector('#toast').textContent")
        T(R + 'Q122', 'backup cifrado da 0.5.0 aberto pela 0.4.0 e recusado sem alterar a base de la (sem excecao)', ver.endswith('v0.4.0') and 'recusado' in toast.lower() and 'nada foi alterado' in toast.lower() and await q.js("db.clientes.length") == 0 and await q.js("db.v") == 4, [ver, toast])
        H.ROOT[0] = APP
    finally:
        E.PORTA_CDP = pc_old
        parar(); srv.shutdown(); shutil.rmtree(antigo, ignore_errors=True)

async def abre_config_p(p):
    await p.ir('#/config'); await p.js("render()"); await asyncio.sleep(0.15)


# ------------------------------------------------------------------ main
async def main():
    for w in (360, 1440):
        print(f'\n=== {w} px ===', flush=True)
        await q_pin(w)
        p, cif = await q_backup_cifrado(w)
        await q_senha_errada(w, cif)
        if w == 360:
            v4, c4, ver4 = await exporta_de_versao('f5dd589', CRIAR_V4, 'zion-q15v4-')
            v3, c3, ver3 = await exporta_de_versao('9b04242', CRIAR_V3, 'zion-q15v3-')
            T('[gerador] G1', 'backups antigos gerados pelas proprias versoes 0.4.0 (v4) e 0.3.0 (v3)', json.loads(v4)['v'] == 4 and json.loads(v3)['v'] == 3 and ver4.endswith('v0.4.0') and ver3.endswith('v0.3.0'), [ver4, ver3])
            open(E.OUT / 'q15_v4.json', 'w').write(v4) if E.OUT.exists() else None
        await q_backups_antigos(w, v4, v3)
        await q_tranca_dialogo(w)
        await q_instalar(w)
        await q_lembrete(w)
        await q_apagar_sem_backup(w)
        await q_esqueci(w, cif)
        await q_duas_abas(w)
        await q_a11y(w)
    print('\n=== migracao real 0.4.0 -> 0.5.0 ===', flush=True)
    await q_migracao_v040()

if __name__ == "__main__":
    asyncio.run(main())
    sys.exit(1 if E.resumo() else 0)
