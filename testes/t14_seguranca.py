"""ZION Agenda v0.5.0 (parte 2): bloqueio do app (PIN de 6 numeros, tempo ate bloquear, tentativas com espera, biometria WebAuthn com
autenticador virtual, "Esqueci o PIN") e backup com senha (AES-256-GCM, PBKDF2-SHA256). Roda em 360 e 1440 px (fluxos de tela) e uma vez
(cripto, tentativas, duas abas, biometria, migracao). O PIN nunca pode aparecer em claro no armazenamento nem no backup."""
import asyncio, base64, json, sys
import lib as E
from lib import T
PA = E.PORTA_APP
PIN = '482916'
BASE = f'http://localhost:{PA}/'

SETUP = """(()=>{db=emptyDb();
  db.profissionais.push({id:'p1',nome:'Ana',area:'Cabelos',cor:'#333333',anel:'#333333',bg:'#ffffff',comissao:40,atende:true,ativo:true,folgaDias:[],almoco:null});
  db.servicos.push({id:'s1',categoria:'A',nome:'Corte',preco:100,duracao:30,profs:['p1'],ativo:true});
  db.clientes.push({id:'c1',nome:'Cris Segredo',tel:'(11) 91111-2222',obs:'',criadoEm:today()});
  window.__baixados=[];baixar=(t,n)=>{window.__baixados.push({n,t})};
  filtroProfs=null;deferredPrompt=null;save();return 1})()"""
SEMEIA_PIN = """(async(pin)=>{const sal=aleatorio(16),h=await derivarBits(pin,sal,SEG_PIN_ITER);const e=segNovo();e.pin={iter:SEG_PIN_ITER,salt:b64e(sal),hash:b64e(h)};segGravar(e);return 1})"""
BOOT = "typeof db!=='undefined' && document.querySelector('#view').innerHTML.length>10"
LOCK = "document.querySelector('#lockScr') && document.querySelector('#lockPin')"

CONTRASTE = """((raiz)=>{const L=c=>{const [r,g,b]=c.match(/\\d+(\\.\\d+)?/g).slice(0,3).map(Number).map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*r+.7152*g+.0722*b};
  const cr=(a,b)=>{const x=L(a),y=L(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
  const fundo=e=>{while(e){const c=getComputedStyle(e).backgroundColor;if(!/rgba?\\(\\s*0,\\s*0,\\s*0,\\s*0\\)|transparent/.test(c))return c;e=e.parentElement}return 'rgb(255,255,255)'};
  const ruins=[];
  document.querySelectorAll(raiz+' :is(p,span,small,li,label,b,h1,h2,h3,button,a)').forEach(e=>{
    if(![...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()))return;
    const cs=getComputedStyle(e),r=cr(cs.color,fundo(e));if(r<4.5)ruins.push([e.textContent.trim().slice(0,30),+r.toFixed(2)])});
  return ruins})"""

async def novo(w=390, h=844, url=BASE, sem_setup=False):
    p = await E.conectar(E.abrir_aba('about:blank'), w, h)
    await p.cmd('Page.addScriptToEvaluateOnNewDocument', source=E.PRE_PADRAO)
    await p.cmd('Page.navigate', url=url)
    await p.esperar(BOOT)
    return p

async def zera(p):
    await p.js("localStorage.clear()")
    await recarrega(p)
    await p.js(SETUP)

async def recarrega(p, url=None):
    if url: await p.cmd('Page.navigate', url=url)
    else: await p.cmd('Page.reload')
    await asyncio.sleep(0.2)
    await p.esperar(BOOT)

async def semeia(p, pin=PIN):
    await p.js(f"({SEMEIA_PIN})({json.dumps(pin)})")

async def submete(p, form='form[data-form]'):
    await p.js(f"document.querySelector('dialog {form}').requestSubmit()")

async def titulo(p):
    return await p.js("(document.querySelector('dialog[open] h2')||{}).textContent")

async def erro_dlg(p):
    return await p.js("(document.querySelector('dialog[open] .err')||{}).textContent||''")

async def espera_dlg(p, parte, t=20):
    await p.esperar(f"document.querySelector('dialog[open] h2') && document.querySelector('dialog[open] h2').textContent.includes({json.dumps(parte)})", t)

async def espera_tela(p, parte, t=20):
    """0.12.0: o PIN deixou de ser <dialog> e virou tela dedicada (#/pin/...), dentro de .pin-screen."""
    await p.esperar(f"document.querySelector('.pin-screen h2') && document.querySelector('.pin-screen h2').textContent.includes({json.dumps(parte)})", t)

async def submete_tela(p):
    await p.js("document.querySelector('.pin-screen form').requestSubmit()")

async def erro_tela(p):
    return await p.js("(document.querySelector('.pin-screen .err')||{}).textContent||''")

async def sai_da_tela(p, t=30):
    await p.esperar("!document.querySelector('.pin-screen')", t)

async def ativa_pin_ui(p, pin=PIN):
    await p.js("document.querySelector('#blocoBloqueio [data-act=seguranca-config]').click()")
    await espera_tela(p, 'Antes de ativar')
    await p.js("document.querySelectorAll('.pin-screen input[name=ciente]').forEach(c=>c.click())")
    await submete_tela(p)
    await espera_tela(p, 'Criar PIN')
    await p.preencher('.pin-screen input[name=pin]', pin); await p.preencher('.pin-screen input[name=pin2]', pin)
    await submete_tela(p)
    await p.esperar("!document.querySelector('.pin-screen')", 30)

async def desbloqueia(p, pin=PIN):
    await p.esperar(LOCK)
    await p.preencher('#lockPin', pin)
    await p.esperar("!document.querySelector('#lockScr')", 30)

async def abre_config(p):
    await p.ir('#/config'); await p.js("render()"); await asyncio.sleep(0.15)

async def bloco_ui(w, R):
    p = await novo(w, 800 if w < 600 else 900)
    await zera(p)
    await abre_config(p)

    # ---------- 1. bloco e tela explicativa
    r = await p.js("""(()=>{const b=document.querySelector('#blocoBloqueio'),priv=document.querySelector('#cfgPrivacidade');return {dentro:priv.contains(b),btn:!!b.querySelector('[data-act=seguranca-config]'),
      txt:b.textContent,sub:[...b.querySelectorAll('h3')].map(h=>h.textContent.replace(/\\s+/g,' ').trim()),emoji:/[\\u{1F300}-\\u{1FAFF}\\u{2600}-\\u{27BF}]/u.test(b.textContent),
      min:!!b.querySelector('#segMin'),ativa:segurancaAtiva()}})()""")
    T(f'{R}-U01', 'Privacidade e Seguranca: bloco "Bloqueio do app com PIN" desligado, botao Ativar PIN e "Backup com senha"; sem emoji',
      r['dentro'] and r['btn'] and not r['min'] and not r['ativa'] and not r['emoji'] and any('Bloqueio do app com PIN' in x and 'Desligado' in x for x in r['sub']) and any('Backup com senha' in x for x in r['sub']), r)
    T(f'{R}-U02', 'bloco de bloqueio limpo na tela de Configuracoes (sem textos explicativos longos; explicacao fica no dialogo de ativacao)', 'não embaralha os dados' not in r['txt'] and 'Ativar PIN' in r['txt'], r['txt'][:160])
    await p.js("document.querySelector('#blocoBloqueio [data-act=seguranca-config]').click()")
    await espera_tela(p, 'Antes de ativar')
    r = await p.js("""(()=>{const d=document.querySelector('.pin-screen'),t=d.textContent;return {pin:t.includes('PIN (6 números)'),bak:t.includes('Senha do backup'),
      esq:/Se você esquecer/.test(t)&&/sem ela o arquivo de backup não abre/.test(t),  /* 0.12.0: a tela tem 1 "Se você esquecer" (PIN); o risco da senha do backup passou para a 3a caixa */
      naofaz:t.includes('NÃO faz')&&t.includes('não embaralha os dados'),outra:t.includes('É outra senha'),
      cb:d.querySelectorAll('input[type=checkbox][name=ciente]').length===4,cbMarcada:d.querySelector('input[name=ciente]').checked,ok:!!d.querySelector('button[type=submit]'),emoji:/[\\u{1F300}-\\u{1FAFF}\\u{2600}-\\u{27BF}]/u.test(t),
      svg:d.querySelectorAll('svg.i[aria-hidden]').length}})()""")
    T(f'{R}-U03', 'tela explicativa: diferenca PIN x senha do backup, o que acontece se esquecer cada um, o que o PIN NAO faz, caixa de confirmacao desmarcada, sem emoji',
      r['pin'] and r['bak'] and r['esq'] and r['naofaz'] and r['outra'] and r['cb'] and not r['cbMarcada'] and r['ok'] and not r['emoji'] and r['svg'] >= 3, r)
    pal = await p.js("[...document.querySelectorAll('.pin-screen label.check span')].map(s=>s.textContent.trim().split(/\\s+/).length)")
    T(f'{R}-U03b', 'as 4 caixas de ciencia sao curtas (ate 20 palavras cada), em linguagem simples', len(pal) == 4 and max(pal) <= 20, pal)
    await submete_tela(p)
    r = await p.js("({t:document.querySelector('.pin-screen h2').textContent,err:document.querySelector('.pin-screen .err').textContent,inv:document.querySelector('.pin-screen input[name=ciente]').getAttribute('aria-invalid'),ativa:segurancaAtiva()})")
    T(f'{R}-U04', 'sem marcar a caixa nao avanca: "Marque a caixa..." e o PIN nao e criado (so um OK nao basta)', 'Antes de ativar' in r['t'] and 'Marque as quatro caixas' in r['err'] and r['inv'] == 'true' and not r['ativa'], r)
    ruins = await p.js(f"({CONTRASTE})('.pin-screen')")
    T(f'{R}-U05', 'tela explicativa: contraste AA (4,5:1) em todos os textos', not ruins, ruins)
    ov = await p.js("document.querySelector('.pin-screen').scrollWidth<=document.querySelector('.pin-screen').clientWidth && document.documentElement.scrollWidth<=innerWidth")
    T(f'{R}-U06', f'tela explicativa sem rolagem horizontal em {w} px', ov)
    await p.foto(f'seg-explicacao-{w}.png')
    await p.js("document.querySelectorAll('.pin-screen input[name=ciente]').forEach(c=>c.click())"); await submete_tela(p)
    await espera_tela(p, 'Criar PIN')

    # ---------- 2. criar PIN
    r = await p.js("""[...document.querySelectorAll('.pin-screen input[type=password]')].map(i=>({pin:i.dataset.pin==='1',im:i.getAttribute('inputmode'),pat:i.getAttribute('pattern'),ml:i.maxLength,eye:!!i.parentElement.querySelector('button.pw-eye svg'),pr:i.parentElement.querySelector('button.pw-eye')&&i.parentElement.querySelector('button.pw-eye').getAttribute('aria-pressed'),
      alvo:(()=>{const b=i.parentElement.querySelector('button.pw-eye').getBoundingClientRect();return [b.width,b.height]})()}))""")
    T(f'{R}-U07', 'campos do PIN: teclado da tela (readonly, inputmode none: o do celular nao abre), 6 digitos, e botao de mostrar/ocultar (olho) com alvo de 44 px em cada campo',
      len(r) == 2 and all(x['pin'] and x['im'] == 'none' and x['ml'] == 6 and x['eye'] and x['pr'] == 'false' and min(x['alvo']) >= 43.9 for x in r), r)
    antes = await p.js("document.querySelector('.pin-screen .pw-eye').innerHTML")
    await p.js("document.querySelector('.pin-screen .pw-eye').click()")
    r = await p.js("(()=>{const b=document.querySelector('.pin-screen .pw-eye'),i=b.parentElement.querySelector('input');return {tipo:i.type,pr:b.getAttribute('aria-pressed'),lbl:b.getAttribute('aria-label'),mudou:b.innerHTML}})()")
    T(f'{R}-U08', 'olho aberto/fechado: alterna password <-> text, troca o icone (eye / eye-off), aria-pressed e o rotulo', r['tipo'] == 'text' and r['pr'] == 'true' and r['lbl'].startswith('Ocultar') and r['mudou'] != antes, r)
    await p.js("document.querySelector('.pin-screen .pw-eye').click()")
    T(f'{R}-U09', 'segundo toque volta a ocultar', await p.js("document.querySelector('.pin-screen input[name=pin]').type") == 'password')
    for rot, a, b, msg in [('curto', '1234', '1234', '6 números'), ('sequencia', '123456', '123456', 'fácil de adivinhar'), ('repetido', '111111', '111111', 'fácil de adivinhar'), ('letras', 'abc123', 'abc123', '6 números'), ('diferentes', PIN, '482917', 'não são iguais')]:
        await p.js("document.querySelector('.pin-screen input[name=pin]').value='';document.querySelector('.pin-screen input[name=pin2]').value=''")
        await p.js(f"(()=>{{const a=document.querySelector('.pin-screen input[name=pin]'),b=document.querySelector('.pin-screen input[name=pin2]');a.value={json.dumps(a)};b.value={json.dumps(b)}}})()")
        await submete_tela(p)
        await p.esperar("document.querySelector('.pin-screen .err').textContent.length>0", 10)
        e = await erro_tela(p)
        T(f'{R}-U10-{rot}', f'PIN {rot} e recusado com mensagem clara e nada e gravado', msg in e and not await p.js("segurancaAtiva()") and await p.js("localStorage.getItem('zion-agenda.seg')") is None, e)
    # ativar
    await p.js("(()=>{const a=document.querySelector('.pin-screen input[name=pin]'),b=document.querySelector('.pin-screen input[name=pin2]');a.value=%s;b.value=%s})()" % (json.dumps(PIN), json.dumps(PIN)))
    await submete_tela(p)
    await E.concluir_codigo_rec(p, conferir=True)
    await p.esperar("!document.querySelector('.pin-screen')", 30)
    r = await p.js("""(()=>{const s=JSON.parse(localStorage.getItem('zion-agenda.seg')),todos=Object.keys(localStorage).map(k=>localStorage.getItem(k)).join('\\n');
      return {ativa:segurancaAtiva(),iter:s.pin.iter,sal:atob(s.pin.salt).length,hash:atob(s.pin.hash).length,min:s.minutos,pinEmClaro:todos.includes(%s)||JSON.stringify(s).includes(%s),
      dbSeg:JSON.stringify(db.config.seguranca),chaves:Object.keys(s).sort(),pinChaves:Object.keys(s.pin).sort(),toast:document.querySelector('#toast').textContent,bloqueado:bloqueado,sel:!!document.querySelector('#segMin'),
      baixo:JSON.stringify(db).includes('hash')}})()""" % (json.dumps(PIN), json.dumps(PIN)))
    T(f'{R}-A01', 'PIN ativado: guarda so PBKDF2 (600000 iteracoes, sal de 16 bytes, hash de 32), nunca o PIN; nada em claro no armazenamento; db.config.seguranca segue {ativo:false}',
      r['ativa'] and r['iter'] == 600000 and r['sal'] == 16 and r['hash'] == 32 and not r['pinEmClaro'] and r['dbSeg'] == '{"ativo":false}' and r['pinChaves'] == ['hash', 'iter', 'salt'] and not r['baixo'], r)
    T(f'{R}-A02', 'depois de ativar o app continua aberto (nao se tranca sozinho), padrao de 5 minutos e os controles aparecem', not r['bloqueado'] and r['min'] == 5 and r['sel'] and 'PIN ativado' in r['toast'], r)
    await abre_config(p)
    r = await p.js("""(()=>{const b=document.querySelector('#blocoBloqueio');return {opts:[...b.querySelectorAll('#segMin option')].map(o=>o.textContent),sel:b.querySelector('#segMin').value,
      btns:['pinBloquear','pinTrocar','pinDesligar','bakSenhaBtn'].map(i=>!!b.querySelector('#'+i)),ligado:/Ligado/.test(b.querySelector('#bloqTit').textContent),bio:!!b.querySelector('#bioBtn')}})()""")
    T(f'{R}-A03', 'bloco ligado: tempo (1, 5, 15, 30 minutos, Nunca), Bloquear agora, Trocar PIN, Desligar o PIN e Backup com senha',
      r['opts'] == ['1 minuto', '5 minutos', '15 minutos', '30 minutos', 'Nunca (só ao abrir o app)'] and r['sel'] == '5' and all(r['btns']) and r['ligado'], r)
    ruins = await p.js(f"({CONTRASTE})('#cfgPrivacidade')")
    T(f'{R}-A04', 'bloco de seguranca: contraste AA', not ruins, ruins)
    await p.foto(f'seg-bloco-{w}.png')

    # ---------- 3. tela de bloqueio
    await p.js("document.querySelector('#pinBloquear').click()")
    await p.esperar(LOCK)
    r = await p.js("""(()=>{const l=document.querySelector('#lockScr'),i=document.querySelector('#lockPin'),app=document.querySelector('.app');return {inert:app.inert,vis:getComputedStyle(app).visibility,cls:document.body.classList.contains('bloqueado'),
      foco:document.activeElement===i,im:i.getAttribute('inputmode'),tipo:i.type,eye:!!l.querySelector('.pw-eye svg'),esq:!!l.querySelector('[data-act=seg-esqueci]'),dlg:l.getAttribute('role')+l.getAttribute('aria-modal'),
      bio:!!l.querySelector('[data-act=seg-bio-lock]'),emoji:/[\\u{1F300}-\\u{1FAFF}\\u{2600}-\\u{27BF}]/u.test(l.textContent),
      ov:document.documentElement.scrollWidth<=innerWidth}})()""")
    T(f'{R}-L01', 'tela de bloqueio: app inert e invisivel, foco no campo do PIN (readonly, inputmode none, com olho), "Esqueci o PIN", sem biometria quando nao ha, sem emoji, sem rolagem horizontal',
      r['inert'] and r['vis'] == 'hidden' and r['cls'] and r['foco'] and r['im'] == 'none' and r['tipo'] == 'password' and r['eye'] and r['esq'] and not r['bio'] and not r['emoji'] and r['ov'] and r['dlg'] == 'dialogtrue', r)
    ruins = await p.js(f"({CONTRASTE})('#lockScr')")
    T(f'{R}-L02', 'tela de bloqueio: contraste AA', not ruins, ruins)
    await p.foto(f'seg-bloqueio-{w}.png')
    await p.preencher('#lockPin', '000000')
    await p.esperar("document.querySelector('#lockErr').textContent.length>0", 10)
    r = await p.js("({err:document.querySelector('#lockErr').textContent,ainda:!!document.querySelector('#lockScr'),vazio:document.querySelector('#lockPin').value,falhas:JSON.parse(localStorage.getItem('zion-agenda.seg')).falhas})")
    T(f'{R}-L03', 'PIN errado: mensagem com as tentativas que restam, campo limpo, continua trancado, falha contada', 'incorreto' in r['err'] and 'Mais 4 tentativas' in r['err'] and r['ainda'] and r['vazio'] == '' and r['falhas'] == 1, r)
    await p.preencher('#lockPin', PIN)
    await p.esperar("!document.querySelector('#lockScr')", 30)
    r = await p.js("({inert:document.querySelector('.app').inert,cls:document.body.classList.contains('bloqueado'),cli:db.clientes.length,falhas:JSON.parse(localStorage.getItem('zion-agenda.seg')).falhas,view:document.querySelector('#view').innerText.length>10,rota:route.name})")
    T(f'{R}-L04', 'PIN certo desbloqueia: app volta, dados intactos, contador de falhas zerado', not r['inert'] and not r['cls'] and r['cli'] == 1 and r['falhas'] == 0 and r['view'], r)

    # ---------- 4. boot: abre trancado
    await recarrega(p)
    r = await p.js("({lock:!!document.querySelector('#lockScr'),vis:getComputedStyle(document.querySelector('.app')).visibility,b:bloqueado})")
    T(f'{R}-L05', 'ao abrir o app (boot) com PIN ligado, ja abre trancado, antes de mostrar qualquer dado', r['lock'] and r['vis'] == 'hidden' and r['b'], r)
    await desbloqueia(p)

    # ---------- 5. trocar e desligar exigem o PIN atual
    await abre_config(p)
    await p.js("document.querySelector('#pinTrocar').click()"); await espera_tela(p, 'Trocar PIN')
    r = await p.js("[...document.querySelectorAll('.pin-screen input[type=password]')].every(i=>i.parentElement.querySelector('.pw-eye svg'))&&document.querySelectorAll('.pin-screen input[type=password]').length===3")
    T(f'{R}-C01', 'Trocar PIN: 3 campos (atual, novo, repetir), todos com olho', r)
    await p.js("(()=>{const q=n=>document.querySelector('.pin-screen input[name='+n+']');q('atual').value='111222';q('pin').value='735190';q('pin2').value='735190'})()")
    await submete_tela(p); await p.esperar("document.querySelector('.pin-screen .err').textContent.length>0", 10)
    e = await erro_tela(p)
    T(f'{R}-C02', 'trocar com o PIN atual errado e recusado (e conta como tentativa)', 'incorreto' in e and await p.js("JSON.parse(localStorage.getItem('zion-agenda.seg')).falhas") == 1, e)
    await p.js("(()=>{const q=n=>document.querySelector('.pin-screen input[name='+n+']');q('atual').value=%s;q('pin').value='735190';q('pin2').value='735190'})()" % json.dumps(PIN))
    await submete_tela(p); await p.esperar("!document.querySelector('.pin-screen')", 30)
    await p.js("document.querySelector('#pinBloquear').click()"); await p.esperar(LOCK)
    await p.preencher('#lockPin', PIN); await p.esperar("document.querySelector('#lockErr').textContent.length>0", 10)
    antigo_recusado = await p.js("!!document.querySelector('#lockScr')")
    await desbloqueia(p, '735190')
    T(f'{R}-C03', 'PIN trocado: o antigo deixa de abrir e o novo abre', antigo_recusado)
    await abre_config(p)
    await p.js("document.querySelector('#pinDesligar').click()"); await espera_tela(p, 'Desligar o bloqueio')
    await p.js("document.querySelector('.pin-screen input[name=atual]').value='000000'"); await submete_tela(p)
    await p.esperar("document.querySelector('.pin-screen .err').textContent.length>0", 10)
    T(f'{R}-C04', 'desligar com PIN errado e recusado: continua ligado', 'incorreto' in await erro_tela(p) and await p.js("segurancaAtiva()"))
    await p.js("document.querySelector('.pin-screen input[name=atual]').value='735190'"); await submete_tela(p)
    await p.esperar("!document.querySelector('.pin-screen')", 30)
    r = await p.js("({ativa:segurancaAtiva(),pin:JSON.parse(localStorage.getItem('zion-agenda.seg')).pin,cli:db.clientes.length,btn:!!document.querySelector('#blocoBloqueio [data-act=seguranca-config]'),toast:document.querySelector('#toast').textContent})")
    T(f'{R}-C05', 'desligar com o PIN certo: sem PIN, dados intactos, botao Ativar volta', not r['ativa'] and r['pin'] is None and r['cli'] == 1 and r['btn'] and 'desligado' in r['toast'], r)
    await recarrega(p)
    T(f'{R}-C06', 'sem PIN o app abre direto, sem tela de bloqueio', not await p.js("!!document.querySelector('#lockScr')") and not await p.js("bloqueado"))
    T(f'{R}-X01', 'nenhum erro de console/CSP durante os fluxos de tela', not [e for e in p.erros if 'favicon' not in str(e)], p.erros[:3])

async def correcoes_qa():
    p = await novo(390, 844)
    await zera(p)
    R = 'Z'
    await semeia(p); await recarrega(p); await desbloqueia(p); await p.js(SETUP)
    await p.js("(()=>{const e=segLer();e.backupSenha=true;segGravar(e)})()")
    await abre_config(p)
    # B-50-01: senha digitada some ao trancar e ao fechar
    await p.js("document.querySelector('[data-act=export]').click()"); await espera_dlg(p, 'Exportar backup com senha')
    await p.preencher('dialog input[name=senha]', 'frase secreta do estudio'); await p.preencher('dialog input[name=senha2]', 'frase secreta do estudio')
    await p.js("segBloquear()"); await p.esperar(LOCK)
    r = await p.js("({v:[...document.querySelectorAll('#dlg input')].map(i=>i.value),n:document.querySelector('#dlg').innerHTML.length,t:document.querySelector('#dlg').textContent.includes('frase secreta')})")
    T(f'{R}-01', 'trancar com o dialogo de senha preenchido: campos e conteudo do dialogo sao apagados do DOM', r['v'] == [] and r['n'] == 0 and not r['t'], r)
    await desbloqueia(p); await abre_config(p)
    await p.js("document.querySelector('[data-act=export]').click()"); await espera_dlg(p, 'Exportar backup com senha')
    await p.preencher('dialog input[name=senha]', 'frase secreta do estudio')
    await p.js("document.querySelector('dialog [data-act=close-dlg]').click()"); await asyncio.sleep(0.3)
    T(f'{R}-02', 'fechar o dialogo de senha apaga o que foi digitado', await p.js("document.querySelector('#dlg').innerHTML.length") == 0)
    # B-50-03: fechar um dialogo e abrir o de senha logo em seguida nao cancela a exportacao
    await p.js("window.__baixados.length=0;openDlg('Qualquer','<p>x</p>','', '');closeDlg();exportar();0")
    await espera_dlg(p, 'Exportar backup com senha'); await asyncio.sleep(0.3)
    T(f'{R}-03', 'abrir o dialogo de senha no mesmo instante em que outro fecha NAO cancela a exportacao pendente', await p.js("!!exportPendente") and await p.js("!!document.querySelector('dialog[open] input[name=senha]')"))
    await p.js("(()=>{const q=n=>document.querySelector('dialog input[name='+n+']');q('senha').value='frase secreta do estudio';q('senha2').value='frase secreta do estudio'})()"); await submete(p)
    await p.esperar("window.__baixados.length===1", 60)
    T(f'{R}-04', 'e a exportacao conclui normalmente', json.loads(await p.js("window.__baixados[0].t"))['formato'] == 'zion-agenda-backup-cifrado')
    # sem pendente: mensagem, nao silencio
    await p.js("exportPendente=null;document.querySelector('[data-act=export]')&&0")
    await abre_config(p)
    await p.js("document.querySelector('[data-act=export]').click()"); await espera_dlg(p, 'Exportar backup com senha')
    await p.js("exportPendente=null;(()=>{const q=n=>document.querySelector('dialog input[name='+n+']');q('senha').value='frase secreta do estudio';q('senha2').value='frase secreta do estudio'})()"); await submete(p)
    await p.esperar("document.querySelector('dialog[open] .err').textContent.length>0", 10)
    T(f'{R}-05', 'senha enviada sem exportacao pendente: mostra mensagem em vez de ficar em silencio', 'expirou' in await erro_dlg(p), await erro_dlg(p))
    # defesa em profundidade com o app trancado
    await p.js("document.querySelector('dialog [data-act=close-dlg]').click()")
    await p.js("segBloquear()"); await p.esperar(LOCK)
    r = await p.js("""(async()=>{const o={};try{apagarTudoDoAparelho(false);o.apagar='executou'}catch(e){o.apagar=e.message}
      try{await restaurar(new File(['{}'],'b.json'));o.rest='executou'}catch(e){o.rest=e.message}
      o.exp=exportar();o.cli=db.clientes.length;return o})()""")
    T(f'{R}-06', 'com o app trancado, apagar tudo, restaurar e exportar recusam (defesa em profundidade); dados intactos',
      'trancado' in r['apagar'] and 'trancado' in r['rest'] and r['exp'] is False and r['cli'] == 1, r)
    await desbloqueia(p)

async def principal():
    for w, R in ((360, 'W360'), (1440, 'W1440')):
        await bloco_ui(w, R)

async def tempo_e_tentativas():
    p = await novo(390, 844)
    await zera(p)
    await p.js(f"({SEMEIA_PIN})({json.dumps(PIN)})"); await recarrega(p); await p.js(SETUP)  # tranca de novo no boot
    await recarrega(p)
    await desbloqueia(p)
    R = 'T'
    # ---- tempo ate bloquear
    async def ocioso(min_):
        await p.js(f"ultimaAtividade=Date.now()-{int(min_*60000)};segChecar()")
    await p.js("(()=>{const e=segLer();e.minutos=1;segGravar(e)})()")
    await ocioso(0.5); T(f'{R}-I01', '1 minuto: com 30 s parado nao bloqueia', not await p.js("bloqueado"))
    await ocioso(1.02); T(f'{R}-I02', '1 minuto: com 61 s parado bloqueia, fecha dialogo aberto e some o conteudo', await p.js("bloqueado&&!!document.querySelector('#lockScr')"))
    await desbloqueia(p)
    await p.js("(()=>{const e=segLer();e.minutos=15;segGravar(e)})()")
    await ocioso(14); T(f'{R}-I03', '15 minutos: com 14 min parado nao bloqueia', not await p.js("bloqueado"))
    await ocioso(15.1); T(f'{R}-I04', '15 minutos: com 15 min parado bloqueia', await p.js("bloqueado"))
    await desbloqueia(p)
    await p.js("(()=>{const e=segLer();e.minutos=0;segGravar(e)})()")
    await ocioso(600); T(f'{R}-I05', 'Nunca: horas parado nao bloqueia (so pede o PIN ao abrir)', not await p.js("bloqueado"))
    await recarrega(p); T(f'{R}-I06', 'Nunca: ao abrir o app do zero ainda pede o PIN', await p.js("bloqueado"))
    await desbloqueia(p)
    # atividade renova o prazo
    await p.js("(()=>{const e=segLer();e.minutos=5;segGravar(e)})()")
    await p.js("ultimaAtividade=Date.now()-4*60000");
    await p.js("document.dispatchEvent(new Event('pointerdown'))")
    await ocioso(0); await p.js("segChecar()")
    r = await p.js("({b:bloqueado,ult:Date.now()-ultimaAtividade})")
    T(f'{R}-I07', 'tocar na tela renova o prazo de inatividade', not r['b'] and r['ult'] < 3000, r)
    # segundo plano: some o conteudo e o tempo conta
    await p.js("(()=>{const e=segLer();e.minutos=5;segGravar(e)})()")
    await p.js("Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'))")
    r = await p.js("({oc:document.body.classList.contains('oculto'),vis:getComputedStyle(document.querySelector('.app')).visibility,b:bloqueado})")
    T(f'{R}-I08', 'app em segundo plano com PIN ligado: conteudo oculto (seletor de apps) e ainda nao trancado se o prazo nao venceu', r['oc'] and r['vis'] == 'hidden' and not r['b'], r)
    await p.js("Object.defineProperty(document,'hidden',{value:false,configurable:true});document.dispatchEvent(new Event('visibilitychange'))")
    r = await p.js("({oc:document.body.classList.contains('oculto'),b:bloqueado})")
    T(f'{R}-I09', 'voltar ao app antes do prazo: conteudo reaparece sem pedir o PIN', not r['oc'] and not r['b'], r)
    await p.js("Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'));ultimaAtividade=Date.now()-6*60000")
    await p.js("Object.defineProperty(document,'hidden',{value:false,configurable:true});document.dispatchEvent(new Event('visibilitychange'))")
    T(f'{R}-I10', 'ficar mais que o prazo em segundo plano tranca ao voltar', await p.js("bloqueado"))
    await desbloqueia(p)
    # ---- escolher o tempo pela tela
    await abre_config(p)
    await p.js("(()=>{const s=document.querySelector('#segMin');s.value='30';s.dispatchEvent(new Event('change',{bubbles:true}))})()")
    T(f'{R}-I11', 'escolher 30 minutos na tela grava no aparelho e vale na hora', await p.js("segLer().minutos") == 30 and 'Bloqueio' in await p.js("document.querySelector('#toast').textContent"))
    # ---- tentativas com espera crescente
    await p.js("(()=>{const e=segLer();e.minutos=5;segGravar(e)})()")
    await p.js("segBloquear()"); await p.esperar(LOCK)
    for i in range(4):
        await p.preencher('#lockPin', '000000')
        await p.esperar(f"JSON.parse(localStorage.getItem('zion-agenda.seg')).falhas==={i+1} && !pinEmConferencia", 20)
    r = await p.js("({err:document.querySelector('#lockErr').textContent,dis:document.querySelector('#lockPin').disabled,f:segLer().falhas})")
    T(f'{R}-E01', '4 erros: ainda sem espera, avisa que resta 1 tentativa', 'Mais 1 tentativa' in r['err'] and not r['dis'] and r['f'] == 4, r)
    await p.preencher('#lockPin', '000000')
    await p.esperar("document.querySelector('#lockPin').disabled", 20)
    r = await p.js("({err:document.querySelector('#lockErr').textContent,esp:document.querySelector('#lockEspera').textContent,btn:document.querySelector('#lockOk').disabled,s:segLer()})")
    T(f'{R}-E02', '5o erro seguido impoe espera de 30 s: campo e botao desativados, aviso e contagem', r['err'] == 'PIN incorreto.' and 'Tente de novo em 30 s' in r['esp'] and 'Aguarde' not in r['err'] and r['btn'] and r['s']['falhas'] == 5 and 29000 < r['s']['ate'] - await p.js("Date.now()") <= 30000, r)
    # PIN certo durante a espera nao entra (via funcao: o campo esta desativado)
    r = await p.js(f"(async()=>{{const x=await segConferirPin({json.dumps(PIN)});return {{ok:x.ok,msg:x.msg,f:segLer().falhas}}}})()")
    T(f'{R}-E03', 'durante a espera nem o PIN certo e aceito (e a conferencia nem conta tentativa)', r['ok'] is False and 'Aguarde' in r['msg'] and r['f'] == 5, r)
    await recarrega(p)
    r = await p.js("({lock:bloqueado,dis:document.querySelector('#lockPin').disabled,f:segLer().falhas})")
    T(f'{R}-E04', 'recarregar a pagina nao zera a espera (o contador fica gravado)', r['lock'] and r['dis'] and r['f'] == 5, r)
    await p.js("(()=>{const e=segLer();e.ate=Date.now()-1000;segGravar(e)})()")
    await p.esperar("!document.querySelector('#lockPin').disabled", 10)
    await p.preencher('#lockPin', '000000')
    await p.esperar("document.querySelector('#lockPin').disabled && segLer().falhas===6", 20)
    r = await p.js("({err:document.querySelector('#lockErr').textContent,s:segLer()})")
    T(f'{R}-E05', 'terminada a espera, o proximo erro impoe espera MAIOR (1 min)', 'Tente de novo em 1 min' in await p.js("document.querySelector('#lockEspera').textContent") and 59000 < r['s']['ate'] - await p.js("Date.now()") <= 60000, r)
    await p.js("(()=>{const e=segLer();e.falhas=40;e.ate=Date.now()+99*3600*1000;segGravar(e)})()")
    r = await p.js("segEsperaMs(segLer())")
    T(f'{R}-E06', 'relogio adiantado ou contador gigante: a espera nunca passa de 30 min', r <= 1800000, r)
    r = await p.js("({cli:db.clientes.length,disco:JSON.parse(localStorage.getItem('zion-agenda.v1')).clientes.length})")
    T(f'{R}-E07', 'depois de dezenas de erros os dados continuam la (nunca apaga dados sozinho)', r['cli'] == 1 and r['disco'] == 1, r)
    await p.js("(()=>{const e=segLer();e.falhas=0;e.ate=0;segGravar(e)})()")
    await recarrega(p); await desbloqueia(p)
    T(f'{R}-X01', 'nenhum erro de console/CSP', not [e for e in p.erros if 'favicon' not in str(e)], p.erros[:3])

async def esqueci_demo_abas():
    p = await novo(390, 844)
    await zera(p)
    await p.js("localStorage.setItem('zion-agenda.corrompido.20260101','{}');backupAutomatico('teste')")
    await semeia(p); await recarrega(p)
    R = 'F'
    # ?demo=1 com o app trancado nao mexe nos dados
    await recarrega(p, BASE + '?demo=1'); await asyncio.sleep(0.8)
    r = await p.js("({cli:JSON.parse(localStorage.getItem('zion-agenda.v1')).clientes.map(c=>c.nome),conf:window.__confirms.length,b:bloqueado})")
    T(f'{R}-D01', 'com o app trancado, a URL ?demo=1 nao pede confirmacao nem substitui os dados', r['b'] and r['conf'] == 0 and r['cli'] == ['Cris Segredo'], r)
    # Esqueci o PIN
    await p.js("document.querySelector('[data-act=seg-esqueci]').click()")
    await espera_dlg(p, 'Esqueci o PIN')
    t = await p.js("document.querySelector('dialog[open]').textContent")
    T(f'{R}-F01', 'Esqueci o PIN explica: codigo de recuperacao primeiro, e ultimo recurso apaga tudo do aparelho (so um backup traz os dados)', 'Usar meu código de recuperação' in t and 'Último recurso' in t and 'importar o backup' in t and 'Sem um arquivo de backup' in t, t[:200])
    await submete(p)
    e1 = await erro_dlg(p)
    await p.js("document.querySelector('dialog input[name=ciente]').click()"); await submete(p)
    e2 = await erro_dlg(p)
    await p.js("document.querySelector('dialog input[name=confirma]').value='apagar'"); await submete(p)
    e3 = await erro_dlg(p)
    T(f'{R}-F02', 'exige marcar a caixa e digitar APAGAR em maiusculas; nada e apagado antes', 'Marque a caixa' in e1 and 'APAGAR' in e2 and 'APAGAR' in e3 and await p.js("localStorage.getItem('zion-agenda.v1')") is not None)
    await p.js("document.querySelector('dialog input[name=confirma]').value='APAGAR'")
    await p.js("document.querySelector('dialog form').requestSubmit()")
    await asyncio.sleep(1.0); await p.esperar(BOOT)
    r = await p.js("({chaves:Object.keys(localStorage).filter(k=>k.startsWith('zion-agenda.')||k==='studioAgenda.v1'),lock:!!document.querySelector('#lockScr'),cli:db.clientes.length})")
    T(f'{R}-F03', 'depois de confirmar: TODAS as chaves do app somem (inclusive copia automatica e resgate, que seriam porta dos fundos), sem PIN, base vazia',
      r['chaves'] in ([], ['zion-agenda.meta']), r)
    T(f'{R}-F04', 'e o app abre sem tela de bloqueio', not r['lock'] and r['cli'] == 0, r)
    # ---- duas abas
    await zera(p)
    await semeia(p)
    a = await novo(390, 844)           # aba A: abre trancada
    await a.esperar(LOCK)
    await desbloqueia(a)
    b = await novo(390, 844)           # aba B: tambem pede o PIN (cada aba tem a sua tranca)
    T(f'{R}-A01', 'cada aba tem a sua tranca: a segunda aba tambem abre trancada', await b.js("bloqueado"))
    await desbloqueia(b)
    await a.js("segBloquear()"); await a.esperar(LOCK)
    T(f'{R}-A02', 'trancar a aba A nao tranca a aba B', not await b.js("bloqueado") and not await b.js("!!document.querySelector('#lockScr')"))
    rev0 = await b.js("revCarregada")
    await b.js("tx(()=>{db.clientes.push({id:'c2',nome:'Dora',tel:'(11) 92222-3333',obs:'',criadoEm:today()})})")
    await a.esperar("db.clientes.length===2", 10)
    r = await a.js("({rev:revCarregada,cli:db.clientes.length,b:bloqueado})")
    T(f'{R}-A03', 'a aba B grava com a A trancada: a A acompanha pela revisao (recarrega os dados, continua trancada), sem corromper', r['cli'] == 2 and r['b'] and r['rev'] == rev0 + 1, r)
    await desbloqueia(a)
    r = await a.js("({cli:db.clientes.length,disco:JSON.parse(localStorage.getItem('zion-agenda.v1')).clientes.length,rev:JSON.parse(localStorage.getItem('zion-agenda.v1')).rev===revCarregada})")
    T(f'{R}-A04', 'destrancar a A mostra o que a B gravou; nenhum dado perdido nas duas abas', r['cli'] == 2 and r['disco'] == 2 and r['rev'], r)
    # desligar na B com a A trancada libera a A
    await a.js("segBloquear()"); await a.esperar(LOCK)
    await b.js("(()=>{const e=segLer();e.pin=null;segGravar(e)})()")
    await a.js("window.dispatchEvent(new StorageEvent('storage',{storageArea:localStorage,key:'zion-agenda.seg'}))")
    await a.esperar("!document.querySelector('#lockScr')", 10)
    T(f'{R}-A05', 'PIN desligado em outra aba: a aba trancada libera sozinha (sem ficar presa)', not await a.js("bloqueado"))

async def backup_senha():
    p = await novo(360, 800)
    await zera(p)
    R = 'K'
    await abre_config(p)
    r = await p.js("({btn:document.querySelector('#bakSenhaBtn').textContent.trim(),on:segLer()})")
    T(f'{R}-B00', 'backup com senha vem desligado: exportar continua em claro (esquema v5, JSON legivel)', r['on'] is None or r['on']['backupSenha'] is False)
    await p.js("document.querySelector('[data-act=export]').click()"); await asyncio.sleep(0.3)
    plano = await p.js("window.__baixados[0].t")
    T(f'{R}-B01', 'sem a opcao ligada: arquivo em claro, com os dados legiveis', 'Cris Segredo' in plano and json.loads(plano)['v'] == 5)
    # ligar (com tela de ciencia)
    await p.js("document.querySelector('#bakSenhaBtn').click()"); await espera_dlg(p, 'Ligar o backup com senha')
    t = await p.js("document.querySelector('dialog[open]').textContent")
    await submete(p); e = await erro_dlg(p)
    T(f'{R}-B02', 'ligar o backup com senha explica que sem a senha o arquivo nao abre, que nao e o PIN, e exige a caixa marcada', 'nunca mais abre' in t and 'não é o PIN' in t and 'Marque a caixa' in e and not await p.js("segLer()&&segLer().backupSenha"), e)
    await p.js("document.querySelector('dialog input[name=ciente]').click()"); await submete(p)
    await p.esperar("!document.querySelector('dialog[open]')", 10)
    T(f'{R}-B03', 'com a caixa marcada o backup com senha liga', await p.js("segLer().backupSenha") is True)
    await abre_config(p)
    # exportar pede senha
    await p.js("window.__baixados.length=0;document.querySelector('[data-act=export]').click()"); await espera_dlg(p, 'Exportar backup com senha')
    r = await p.js("""[...document.querySelectorAll('dialog[open] input[type=password]')].map(i=>({eye:!!i.parentElement.querySelector('.pw-eye svg'),ac:i.autocomplete}))""")
    T(f'{R}-B04', 'exportar com senha: dois campos (senha e repetir), ambos com olho, e o aviso de anotar a senha', len(r) == 2 and all(x['eye'] for x in r) and 'Anote' in await p.js("document.querySelector('dialog[open]').textContent"), r)
    ruins = await p.js(f"({CONTRASTE})('dialog[open]')")
    T(f'{R}-B05', 'dialogo de senha do backup: contraste AA', not ruins, ruins)
    SENHA = 'frase longa do estudio 2026'
    for rot, a, b, msg in [('curta', 'abc', 'abc', 'pelo menos 10'), ('numeros', '1234567890123', '1234567890123', 'letras'), ('repetida', 'aaaaaaaaaaaa', 'aaaaaaaaaaaa', 'fácil de adivinhar'), ('diferentes', SENHA, SENHA + 'x', 'não são iguais')]:
        await p.js(f"(()=>{{const q=n=>document.querySelector('dialog input[name='+n+']');q('senha').value={json.dumps(a)};q('senha2').value={json.dumps(b)}}})()")
        await submete(p); await p.esperar("document.querySelector('dialog[open] .err').textContent.length>0", 10)
        T(f'{R}-B06-{rot}', f'senha {rot} e recusada e nada e baixado', msg in await erro_dlg(p) and not await p.js("window.__baixados.length"), await erro_dlg(p))
    await p.js(f"(()=>{{const q=n=>document.querySelector('dialog input[name='+n+']');q('senha').value={json.dumps(SENHA)};q('senha2').value={json.dumps(SENHA)}}})()")
    await submete(p)
    await p.esperar("window.__baixados.length===1", 60)
    arq = await p.js("window.__baixados[0]")
    env = json.loads(arq['t'])
    T(f'{R}-B07', 'exportar com senha: um unico arquivo, nome ...-cifrado.json, formato versionado (v1), PBKDF2-SHA256 de 1.000.000 iteracoes, AES-256-GCM, sal de 16 bytes e IV de 12',
      arq['n'].endswith('-cifrado.json') and env['formato'] == 'zion-agenda-backup-cifrado' and env['versao'] == 1 and env['kdf']['alg'] == 'PBKDF2-SHA256' and env['kdf']['iteracoes'] == 1000000
      and env['cifra']['alg'] == 'AES-256-GCM' and len(base64.b64decode(env['kdf']['sal'])) == 16 and len(base64.b64decode(env['cifra']['iv'])) == 12 and sorted(env) == ['app', 'cifra', 'dados', 'formato', 'kdf', 'versao'], {k: v for k, v in env.items() if k != 'dados'})
    T(f'{R}-B08', 'o arquivo cifrado nao tem nenhum dado legivel (nem nomes, nem a senha) e a data do ultimo backup foi registrada',
      'Cris' not in arq['t'] and 'Segredo' not in arq['t'] and SENHA not in arq['t'] and 'clientes' not in arq['t'] and await p.js("!!lerMeta().lastBackup") and 'com senha' in await p.js("document.querySelector('#toast').textContent"), arq['t'][:80])
    # outro sal/IV a cada exportacao
    await p.js("window.__baixados.length=0;document.querySelector('[data-act=export]').click()"); await espera_dlg(p, 'Exportar backup com senha')
    await p.js(f"(()=>{{const q=n=>document.querySelector('dialog input[name='+n+']');q('senha').value={json.dumps(SENHA)};q('senha2').value={json.dumps(SENHA)}}})()"); await submete(p)
    await p.esperar("window.__baixados.length===1", 60)
    env2 = json.loads(await p.js("window.__baixados[0].t"))
    T(f'{R}-B09', 'cada exportacao usa sal e IV novos (dois arquivos do mesmo conteudo diferem)', env2['kdf']['sal'] != env['kdf']['sal'] and env2['cifra']['iv'] != env['cifra']['iv'] and env2['dados'] != env['dados'])
    # cancelar nao baixa
    await p.js("window.__baixados.length=0;document.querySelector('[data-act=export]').click()"); await espera_dlg(p, 'Exportar backup com senha')
    await p.js("document.querySelector('dialog [data-act=close-dlg]').click()"); await asyncio.sleep(0.3)
    T(f'{R}-B10', 'cancelar o dialogo de senha nao baixa nada', await p.js("window.__baixados.length") == 0)

    # ---- importar
    async def dispara(txt):
        await p.js(f"""(()=>{{const f=new File([{json.dumps(txt)}],'b.json');const dt=new DataTransfer();dt.items.add(f);const i=document.querySelector('#fileIn');i.files=dt.files;window.__imp=i.dispatchEvent(new Event('change'))}})()""")
    estado = "({cli:db.clientes.map(c=>c.nome),v:db.v,toast:document.querySelector('#toast').textContent,dlg:!!document.querySelector('dialog[open]')})"
    # muda a base para provar que restaura mesmo
    await p.js("tx(()=>{db.clientes.push({id:'c9',nome:'Intrusa',tel:'(11) 93333-4444',obs:'',criadoEm:today()})})")
    await dispara(arq['t'])
    await espera_dlg(p, 'Backup com senha')
    T(f'{R}-I01', 'importar arquivo cifrado pede a senha (campo com olho) antes de qualquer coisa', await p.js("!!document.querySelector('dialog .pw-eye svg')") and await p.js("db.clientes.length") == 2)
    await p.js("document.querySelector('dialog input[name=senha]').value='senha errada qualquer'"); await submete(p)
    await p.esperar("document.querySelector('dialog[open] .err').textContent.length>0", 60)
    r = await p.js(estado)
    T(f'{R}-I02', 'senha errada: mensagem clara, dialogo continua aberto para tentar de novo e a base nao muda', 'Senha incorreta' in await erro_dlg(p) and r['dlg'] and r['cli'] == ['Cris Segredo', 'Intrusa'], r)
    await p.js(f"document.querySelector('dialog input[name=senha]').value={json.dumps(SENHA)}"); await submete(p)
    await p.esperar("window.__confirms.length>=1", 60)
    await asyncio.sleep(0.5)
    r = await p.js(estado)
    T(f'{R}-I03', 'senha certa: segue o fluxo normal de importacao (resumo e confirmacao), restaura e a base volta ao que foi exportado (ida e volta)', 'restaurado' in r['toast'].lower() and r['cli'] == ['Cris Segredo'], r)
    # adulterado
    def mexe(fn):
        e = json.loads(arq['t']); fn(e); return json.dumps(e)
    def flip(e):
        b = bytearray(base64.b64decode(e['dados'])); b[len(b) // 2] ^= 1; e['dados'] = base64.b64encode(bytes(b)).decode()
    def flip_tag(e):
        b = bytearray(base64.b64decode(e['dados'])); b[-1] ^= 1; e['dados'] = base64.b64encode(bytes(b)).decode()
    def iter_(e): e['kdf']['iteracoes'] = 1000001
    for rot, fn in [('um bit do conteudo', flip), ('a etiqueta GCM', flip_tag), ('o numero de iteracoes (cabecalho autenticado)', iter_)]:
        await p.js("tx(()=>{db.clientes.push({id:'c8',nome:'Intrusa2',tel:'(11) 94444-5555',obs:'',criadoEm:today()})})")
        await p.js("window.__confirms.length=0")
        await dispara(mexe(fn)); await espera_dlg(p, 'Backup com senha')
        await p.js(f"document.querySelector('dialog input[name=senha]').value={json.dumps(SENHA)}"); await submete(p)
        await p.esperar("document.querySelector('dialog[open] .err').textContent.length>0", 60)
        r = await p.js(estado)
        T(f'{R}-I04-{rot}', f'arquivo adulterado ({rot}): GCM recusa, mensagem "senha incorreta ou arquivo alterado", nada e alterado', 'alterado' in await erro_dlg(p) and r['cli'] == ['Cris Segredo', 'Intrusa2'] and not await p.js("window.__confirms.length"), r)
        await p.js("document.querySelector('dialog [data-act=close-dlg]').click()"); await asyncio.sleep(0.4)
        r = await p.js(estado)
        T(f'{R}-I05-{rot}', 'cancelar o dialogo cancela a importacao: "Importacao cancelada. Nada foi alterado."', 'cancelada' in r['toast'] and 'Nada foi alterado' in r['toast'] and r['cli'] == ['Cris Segredo', 'Intrusa2'], r)
        await p.js("db.clientes=db.clientes.filter(c=>c.id!=='c8');save()")
    # parametros invalidos / versao futura, sem nem pedir senha
    for rot, fn, msg in [('versao 2', lambda e: e.update(versao=2), 'mais nova'), ('iteracoes absurdas (DoS)', lambda e: e['kdf'].update(iteracoes=2_000_000_000), 'parâmetros não aceitos'),
                         ('iteracoes baixas', lambda e: e['kdf'].update(iteracoes=1000), 'parâmetros não aceitos'), ('algoritmo trocado', lambda e: e['cifra'].update(alg='AES-128-CBC'), 'parâmetros não aceitos'),
                         ('sal curto', lambda e: e['kdf'].update(sal='AAAA'), 'parâmetros não aceitos'), ('dados nao base64', lambda e: e.update(dados='@@@'), 'parâmetros não aceitos')]:
        await dispara(mexe(fn)); await asyncio.sleep(0.5)
        r = await p.js(estado)
        T(f'{R}-I06-{rot}', f'envelope com {rot}: recusado de cara, sem pedir senha e sem alterar nada', msg in r['toast'] and not r['dlg'] and r['cli'] == ['Cris Segredo'], r)
    # backup antigo (sem senha) abre sem pedir senha
    antigo = json.loads(plano)
    await dispara(plano); await p.esperar("window.__confirms.length>=1", 10); await asyncio.sleep(0.5)
    r = await p.js(estado)
    T(f'{R}-I07', 'backup antigo (v5, sem senha) continua abrindo, sem pedir senha, mesmo com a opcao ligada', not r['dlg'] and 'restaurado' in r['toast'].lower() and r['cli'] == ['Cris Segredo'], r)
    v4 = json.loads(plano); v4['v'] = 4; v4['config'].pop('lembreteBackupDias', None); v4['config'].pop('seguranca', None)
    await p.js("window.__confirms.length=0"); await dispara(json.dumps(v4)); await p.esperar("window.__confirms.length>=1", 10); await asyncio.sleep(0.5)
    r = await p.js("({v:db.v,cli:db.clientes.length,t:document.querySelector('#toast').textContent})")
    T(f'{R}-I08', 'backup v4 (0.4.0), em claro, continua abrindo e migra para v5', r['v'] == 5 and r['cli'] == 1 and 'restaurado' in r['t'].lower(), r)
    # copia automatica tambem sai cifrada com a opcao ligada
    await p.js("backupAutomatico('teste');window.__baixados.length=0;exportarBackupAutomatico()"); await espera_dlg(p, 'Exportar backup com senha')
    await p.js(f"(()=>{{const q=n=>document.querySelector('dialog input[name='+n+']');q('senha').value={json.dumps(SENHA)};q('senha2').value={json.dumps(SENHA)}}})()"); await submete(p)
    await p.esperar("window.__baixados.length===1", 60)
    c = await p.js("window.__baixados[0]")
    T(f'{R}-B11', 'a copia automatica tambem sai cifrada quando o backup com senha esta ligado (nao ha rota em claro)', 'Segredo' not in c['t'] and json.loads(c['t'])['formato'] == 'zion-agenda-backup-cifrado' and c['n'].endswith('-cifrado.json'), c['n'])
    # desligar
    await abre_config(p)
    await p.js("document.querySelector('#bakSenhaBtn').click()"); await asyncio.sleep(0.3)
    await p.js("window.__baixados.length=0;document.querySelector('[data-act=export]').click()"); await asyncio.sleep(0.3)
    d = await p.js("window.__baixados[0]")
    T(f'{R}-B12', 'desligar o backup com senha: exportar volta ao arquivo em claro', not await p.js("segLer().backupSenha") and 'Cris Segredo' in d['t'] and not d['n'].endswith('-cifrado.json'), d['n'])
    T(f'{R}-X01', 'nenhum erro de console/CSP', not [e for e in p.erros if 'favicon' not in str(e)], p.erros[:3])

async def pin_x_backup():
    p = await novo(390, 844)
    await zera(p)
    R = 'Q'
    await semeia(p); await recarrega(p); await desbloqueia(p)
    hash_pin = await p.js("segLer().pin.hash")
    await p.js("window.__baixados=[];baixar=(t,n)=>{window.__baixados.push({n,t})}")
    await p.js("exportar()"); await asyncio.sleep(0.3)
    plano = await p.js("window.__baixados[0].t")
    T(f'{R}-P01', 'o backup exportado nao carrega o PIN, o hash do PIN nem o sal (o verificador de 10^6 combinacoes nao vai para arquivo)', hash_pin not in plano and PIN not in plano and '"pin"' not in plano and json.loads(plano)['config']['seguranca'] == {'ativo': False}, plano[:60])
    # restaurar backup nao liga nem desliga o PIN
    await p.js("window.__confirms.length=0")
    await p.js(f"""(async()=>{{const f=new File([{json.dumps(plano)}],'b.json');await restaurar(f)}})()""")
    r = await p.js("({ativa:segurancaAtiva(),hash:segLer().pin.hash===%s,b:bloqueado})" % json.dumps(hash_pin))
    T(f'{R}-P02', 'restaurar um backup nunca derruba nem troca o PIN do aparelho (nao e caminho de recuperacao nem de bypass)', r['ativa'] and r['hash'] and not r['b'], r)
    # backup "malicioso" tentando ligar o PIN / injetar um PIN
    mal = json.loads(plano); mal['config']['seguranca'] = {'ativo': True, 'pin': '123456', 'hash': 'AAAA', 'salt': 'x'}
    await p.js("zeraSeg=()=>localStorage.removeItem('zion-agenda.seg')")
    await p.js("zeraSeg()")
    await p.js(f"""(async()=>{{const f=new File([{json.dumps(json.dumps(mal))}],'b.json');await restaurar(f)}})()""")
    r = await p.js("({ativa:segurancaAtiva(),seg:localStorage.getItem('zion-agenda.seg'),dbseg:JSON.stringify(db.config.seguranca),todos:Object.keys(localStorage).map(k=>localStorage.getItem(k)).join('|').includes('123456')})")
    T(f'{R}-P03', 'backup com config.seguranca.ativo=true e PIN em claro: abre, o validador descarta tudo, nao liga o bloqueio e o "123456" nao chega ao armazenamento', not r['ativa'] and r['seg'] is None and r['dbseg'] == '{"ativo":false}' and not r['todos'], r)
    # esquema continua v5 e v1..v5 abrem
    r = await p.js("({v:SCHEMA,e:emptyDb().v,ver:APP_VERSION})")
    T(f'{R}-P04', f'nao precisou de migracao: esquema segue v5 (o estado do bloqueio fica fora do db), versao {E.VERSAO}', r == {'v': 5, 'e': 5, 'ver': E.VERSAO}, r)
    r = await p.js("""(()=>{const out=[];for(const v of [1,2,3,4,5]){const o=JSON.parse(JSON.stringify(db));o.v=v;if(v<5){delete o.config.lembreteBackupDias;delete o.config.seguranca}
      if(v<4){delete o.config.horario;delete o.config.comissaoPeriodo;o.regrasComissao=[]}if(v<2){o.config=undefined}
      try{out.push(validarDb(o).v)}catch(e){out.push(e.message)}}return out})()""")
    T(f'{R}-P05', 'backups v1 a v5 continuam abrindo (todos viram v5)', r == [5, 5, 5, 5, 5], r)

async def biometria():
    p = await novo(390, 844)
    await zera(p)
    R = 'B'
    await semeia(p); await recarrega(p); await desbloqueia(p)
    await abre_config(p)
    await asyncio.sleep(0.5)
    sem = await p.js("({bio:SEGURANCA.bio,btn:!!document.querySelector('#bioBtn')})")
    T(f'{R}-01', 'aparelho sem biometria de plataforma: a opcao fica escondida (so o PIN)', sem['bio'] is False and not sem['btn'], sem)
    await p.cmd('WebAuthn.enable')
    r = await p.cmd('WebAuthn.addVirtualAuthenticator', options={'protocol': 'ctap2', 'transport': 'internal', 'hasResidentKey': True, 'hasUserVerification': True, 'isUserVerified': True, 'automaticPresenceSimulation': True})
    aid = r['authenticatorId']
    await recarrega(p); await desbloqueia(p); await abre_config(p); await p.esperar("SEGURANCA.bio===true", 10); await asyncio.sleep(0.3)
    T(f'{R}-02', 'com biometria de plataforma disponivel: aparece "Ativar biometria" de forma limpa (sem texto explicativo longo)',
      await p.js("!!document.querySelector('#bioBtn')") and 'Ativar biometria' in await p.js("document.querySelector('#blocoBloqueio').textContent"))
    await p.js("document.querySelector('#bioBtn').click()")
    await p.esperar("segLer().bio!==null", 20)
    r = await p.js("({bio:segLer().bio,pin:!!segLer().pin,toast:document.querySelector('#toast').textContent,btn:document.querySelector('#bioBtn').textContent})")
    T(f'{R}-03', 'ativar biometria: credencial local guardada (so o id publico) e o PIN continua ligado', r['bio'] and r['bio']['id'] and r['pin'] and 'ativada' in r['toast'] and 'Desligar' in r['btn'], r)
    await p.js("document.querySelector('#pinBloquear').click()"); await p.esperar(LOCK)
    r = await p.js("({bio:!!document.querySelector('#lockScr [data-act=seg-bio-lock]'),pin:!!document.querySelector('#lockPin'),svg:!!document.querySelector('[data-act=seg-bio-lock] svg')})")
    T(f'{R}-04', 'tela de bloqueio com biometria: botao "Usar biometria" (icone SVG) E o campo do PIN (alternativa sempre presente)', r['bio'] and r['pin'] and r['svg'], r)
    # biometria nao confirmada: continua trancado
    await p.cmd('WebAuthn.setUserVerified', authenticatorId=aid, isUserVerified=False)
    await p.js("document.querySelector('[data-act=seg-bio-lock]').click()")
    await p.esperar("document.querySelector('#lockErr').textContent.length>0", 20)
    r = await p.js("({err:document.querySelector('#lockErr').textContent,ainda:!!document.querySelector('#lockScr')})")
    T(f'{R}-05', 'biometria nao confirmada pelo aparelho: continua trancado e manda usar o PIN', r['ainda'] and 'PIN' in r['err'], r)
    await p.cmd('WebAuthn.setUserVerified', authenticatorId=aid, isUserVerified=True)
    await p.js("document.querySelector('#lockErr').textContent='';document.querySelector('[data-act=seg-bio-lock]').click()")
    await p.esperar("!document.querySelector('#lockScr')", 20)
    r = await p.js("({b:bloqueado,cli:db.clientes.length,f:segLer().falhas})")
    T(f'{R}-06', 'biometria confirmada: destranca (dados intactos)', not r['b'] and r['cli'] == 1, r)
    # trocar PIN continua pedindo o PIN atual mesmo entrando por biometria
    await abre_config(p)
    await p.js("document.querySelector('#pinTrocar').click()"); await espera_tela(p, 'Trocar PIN')
    T(f'{R}-07', 'mesmo entrando pela biometria, trocar o PIN pede o PIN atual (a biometria nao vira porta para redefinir o PIN)', await p.js("!!document.querySelector('.pin-screen input[name=atual]')"))
    await p.ir('#/config')
    await p.js("document.querySelector('#bioBtn').click()"); await asyncio.sleep(0.4)
    T(f'{R}-08', 'desligar a biometria remove a credencial; o PIN segue valendo', await p.js("segLer().bio") is None and await p.js("!!segLer().pin"))
    await p.cmd('WebAuthn.removeVirtualAuthenticator', authenticatorId=aid)
    T(f'{R}-X01', 'nenhum erro de console/CSP', not [e for e in p.erros if 'favicon' not in str(e) and 'WebAuthn' not in str(e)], p.erros[:3])

async def main():
    await principal()
    await correcoes_qa()
    await tempo_e_tentativas()
    await esqueci_demo_abas()
    await backup_senha()
    await pin_x_backup()
    await biometria()

asyncio.run(main())
sys.exit(E.resumo())
