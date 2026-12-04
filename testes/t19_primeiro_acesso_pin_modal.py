"""0.12.0: primeiro acesso guiado, tela dedicada de PIN (criar, errar, desbloquear, trocar, desligar) e modal dlgConfirmar.
Garante tambem que o app nao usa confirm()/alert()/prompt() nativos (varredura do codigo + stubs em execucao)."""
import asyncio, json, re, sys
from pathlib import Path
import lib as E
from lib import T, BASE

PIN = '482917'
BOOT = "typeof db!=='undefined' && document.querySelector('#view').innerHTML.length>10"
LOCK = "document.querySelector('#lockScr') && document.querySelector('#lockPin')"


async def novo(w=390, h=844, onboarding=True):
    """onboarding=True: perfil limpo, primeiro acesso aparece (so os stubs/respondedor do modal)."""
    p = await E.conectar(E.abrir_aba('about:blank'), w, h)
    await p.cmd('Page.addScriptToEvaluateOnNewDocument', source=E.PRE_DIALOGOS if onboarding else E.PRE_PADRAO)
    await p.cmd('Page.navigate', url=BASE)
    await p.esperar(BOOT)
    if onboarding:  # as abas dividem o localStorage do mesmo Chrome: zera e recarrega para cair de verdade no primeiro acesso
        await p.js("localStorage.clear(); sessionStorage.clear()")
        await recarrega(p)
    return p


async def recarrega(p):
    await p.cmd('Page.reload'); await asyncio.sleep(0.3); await p.esperar(BOOT)


def varredura_nativos():
    """Procura confirm(/alert(/prompt( nativos no codigo servido (src/**/*.js e index.html). .prompt() do beforeinstallprompt nao conta."""
    achados = []
    pat = re.compile(r'(?<![\w$.])(?:window\.|globalThis\.|self\.)?(confirm|alert|prompt)\s*\(')
    for f in list((E.APP / 'src').rglob('*.js')) + [E.APP / 'index.html']:
        txt = f.read_text(encoding='utf-8')
        sem = re.sub(r'/\*.*?\*/', lambda m: re.sub(r'[^\n]', ' ', m.group(0)), txt, flags=re.S)   # comentarios de bloco (mantem as quebras de linha)
        sem = re.sub(r'(^|\s)//[^\n]*', r'\1', sem)                                                   # comentarios de linha
        for n, linha in enumerate(sem.splitlines(), 1):
            if pat.search(linha): achados.append(f'{f.relative_to(E.APP)}:{n}: {linha.strip()[:90]}')
    return achados


async def primeiro_acesso_fluxo():
    p = await novo()
    # ---- O01 aparece em base zerada
    r = await p.js("""({scr:!!document.querySelector('#onbScr'),inert:document.querySelector('.app').inert,tit:(document.querySelector('#onbTit')||{}).textContent,
      passos:[...document.querySelectorAll('#onbScr .onb-step')].map(x=>x.textContent+':'+x.className),role:(document.querySelector('#onbScr')||{}).getAttribute&&document.querySelector('#onbScr').getAttribute('role'),
      foco:document.activeElement&&document.activeElement.id,ov:document.documentElement.scrollWidth<=innerWidth,meta:localStorage.getItem('zion-agenda.meta')})""")
    T('O01', 'base zerada: abre o primeiro acesso em tela cheia (role=dialog), app inert, passo 1 "Quem usa" ativo e foco no campo de quem vai usar', r['scr'] and r['inert'] and 'Bem-vindo' in r['tit'] and r['role'] == 'dialog' and r['foco'] == 'onbUsr' and r['ov'] and 'onb-step on' in ''.join(r['passos'][:1]), r)
    await p.foto('o01-primeiro-acesso.png')
    # ---- O02 validacao do passo 1
    await p.preencher('#onbUsr', '')
    await p.clicar('#onbScr [data-form=onb-usuario] button[type=submit]')
    await asyncio.sleep(0.3)
    r = await p.js("({err:document.querySelector('#onbScr .err').textContent,passo1:!!document.querySelector('[data-form=onb-usuario]'),cfg:db.config.usuario||'',inv:document.activeElement.getAttribute('aria-invalid')})")
    T('O02', 'passo 1 sem "quem vai usar": recusa com mensagem, continua no passo 1 e nada e gravado', 'Informe quem vai usar' in r['err'] and r['passo1'] and r['cfg'] == '', r)
    await p.preencher('#onbEst', 'A')
    await p.preencher('#onbUsr', 'Fabiane')
    await p.clicar('#onbScr [data-form=onb-usuario] button[type=submit]'); await asyncio.sleep(0.3)
    T('O02b', 'passo 1 com estudio de 1 letra: recusa e continua no passo 1', 'estúdio' in await p.js("document.querySelector('#onbScr .err').textContent") and await p.js("!!document.querySelector('[data-form=onb-usuario]')"))
    # ---- O03 avanca
    await p.preencher('#onbEst', 'Studio Zion')
    await p.clicar('#onbScr [data-form=onb-usuario] button[type=submit]')
    await p.esperar("document.querySelector('#onbScr [data-form=onb-pin]')", 10)
    r = await p.js("""({est:db.config.estabelecimento,usr:db.config.usuario,ls:JSON.parse(localStorage.getItem('zion-agenda.v1')).config.usuario,tit:document.querySelector('#onbTit').textContent,
      campos:[...document.querySelectorAll('#onbScr input[type=password]')].map(i=>({im:i.getAttribute('inputmode'),ml:i.maxLength,eye:!!i.parentElement.querySelector('button.pw-eye svg')})),
      pular:!!document.querySelector('[data-act=onb-pular]'),voltar:!!document.querySelector('[data-act=onb-voltar]'),inert:document.querySelector('.app').inert})""")
    T('O03', 'passo 1 ok: grava estudio e usuario (inclusive no localStorage) e abre o passo 2 com 2 campos de PIN (teclado da tela: inputmode none, 6, com olho), Voltar e Configurar depois',
      r['est'] == 'Studio Zion' and r['usr'] == 'Fabiane' and r['ls'] == 'Fabiane' and 'PIN' in r['tit'] and len(r['campos']) == 2 and all(c['im'] == 'none' and c['ml'] == 6 and c['eye'] for c in r['campos']) and r['pular'] and r['voltar'] and r['inert'], r)
    # ---- O04 voltar
    await p.clicar('[data-act=onb-voltar]'); await asyncio.sleep(0.3)
    r = await p.js("({usr:document.querySelector('#onbUsr')&&document.querySelector('#onbUsr').value,est:document.querySelector('#onbEst')&&document.querySelector('#onbEst').value})")
    T('O04', 'Voltar do passo 2 reabre o passo 1 com os valores ja digitados', r == {'usr': 'Fabiane', 'est': 'Studio Zion'}, r)
    await p.clicar('#onbScr [data-form=onb-usuario] button[type=submit]')
    await p.esperar("document.querySelector('#onbScr [data-form=onb-pin]')", 10)
    # ---- O05 validacoes do PIN no passo 2
    for rot, a, b, msg in [('curto', '1234', '1234', '6 números'), ('sequencia', '123456', '123456', 'fácil de adivinhar'), ('diferentes', PIN, '482918', 'não são iguais')]:
        await p.preencher('#onbPin', a); await p.preencher('#onbPin2', b)
        await p.clicar('#onbScr [data-form=onb-pin] button[type=submit]'); await asyncio.sleep(0.5)
        e = await p.js("document.querySelector('#onbScr .err').textContent")
        T(f'O05-{rot}', f'passo 2 com PIN {rot}: recusa com mensagem clara, PIN nao e criado e a tela continua', msg in e and not await p.js("segurancaAtiva()") and await p.js("!!document.querySelector('#onbScr')"), e)
    # ---- O06 configurar depois
    await p.clicar('[data-act=onb-pular]'); await asyncio.sleep(0.4)
    r = await p.js("({scr:!!document.querySelector('#onbScr'),inert:document.querySelector('.app').inert,meta:JSON.parse(localStorage.getItem('zion-agenda.meta')),ativa:segurancaAtiva(),toast:document.querySelector('#toast').textContent,bloq:bloqueado})")
    T('O06', '"Configurar depois": fecha a tela, libera o app, marca onboardingFeito, sem PIN e avisa que da para configurar em Configuracoes', not r['scr'] and not r['inert'] and r['meta'].get('onboardingFeito') and not r['ativa'] and 'Configurações' in r['toast'] and not r['bloq'], r)
    await recarrega(p)
    T('O07', 'depois de concluido, F5 nao mostra o primeiro acesso de novo', not await p.js("!!document.querySelector('#onbScr')") and await p.js("db.config.usuario") == 'Fabiane')
    T('O08', 'nenhum confirm/alert/prompt nativo durante o primeiro acesso', await E.nativos(p) == [], await E.nativos(p))
    await p.cmd('Page.close') if False else None

    # ---- O09 caminho feliz com PIN (passo 2 cria o PIN) e abre trancado no F5
    q = await novo()
    await E.primeiro_acesso(q, 'Studio Dois', 'Marina', pin=PIN)
    await q.esperar("!document.querySelector('#onbScr')", 30)
    r = await q.js("({ativa:segurancaAtiva(),bloq:bloqueado,inert:document.querySelector('.app').inert,toast:document.querySelector('#toast').textContent,onb:JSON.parse(localStorage.getItem('zion-agenda.meta')).onboardingFeito,pinClaro:Object.keys(localStorage).map(k=>localStorage.getItem(k)).join().includes(%s)})" % json.dumps(PIN))
    T('O09', 'passo 2 com PIN valido: ativa o PIN (so hash, nunca em claro), entra no app destrancado e marca o onboarding como feito', r['ativa'] and not r['bloq'] and not r['inert'] and 'PIN ativado' in r['toast'] and r['onb'] and not r['pinClaro'], r)
    await recarrega(q)
    T('O10', 'F5 com PIN criado no primeiro acesso: abre trancado e sem o primeiro acesso', await q.js("!!document.querySelector('#lockScr')") and not await q.js("!!document.querySelector('#onbScr')"))
    # ---- O11 nao reaparece com dados / com usuario
    s = await novo(onboarding=False)
    await s.js("localStorage.clear()"); 
    await s.cmd('Page.addScriptToEvaluateOnNewDocument', source="localStorage.setItem('zion-agenda.meta','{}')") if False else None
    await s.js("(()=>{const d=emptyDb();d.config.usuario='Carla';d.clientes.push({id:'c1',nome:'Cli',tel:'',obs:'',criadoEm:today(),aniversario:''});localStorage.setItem('zion-agenda.v1',JSON.stringify(d));localStorage.setItem('zion-agenda.meta','{}');return 1})()")
    await recarrega(s)
    T('O11', 'base com usuario e cliente (instalacao antiga que atualizou): nao mostra o primeiro acesso', not await s.js("!!document.querySelector('#onbScr')"))
    return p


async def pin_tela_fluxo():
    p = await novo(onboarding=False)
    await p.js("(()=>{const d=emptyDb();d.config.usuario='Ana';d.config.estabelecimento='Studio';d.clientes.push({id:'c1',nome:'Cris Segredo',tel:'',obs:'',criadoEm:today(),aniversario:''});localStorage.setItem('zion-agenda.v1',JSON.stringify(d));return 1})()")
    await recarrega(p)
    await p.ir('#/config')
    # ---- criar
    await p.js("document.querySelector('[data-act=seguranca-config]').click()")
    await p.esperar("location.hash==='#/pin/ativar' && document.querySelector('.pin-screen [data-form=seg-ciente]')", 10)
    T('P01', 'Ativar PIN leva a rota #/pin/ativar (tela, nao dialogo) com as 4 caixas de ciencia desmarcadas', await p.js("document.querySelectorAll('.pin-screen [name=ciente]').length===4&&![...document.querySelectorAll('.pin-screen [name=ciente]')].some(c=>c.checked)&&!document.querySelector('dialog[open]')"))
    await p.js("document.querySelectorAll('.pin-screen [name=ciente]')[0].click()")
    await p.js("document.querySelector('.pin-screen form').requestSubmit()"); await asyncio.sleep(0.3)
    T('P02', 'com so uma das 4 caixas marcada nao avanca ("Marque as quatro caixas") e o PIN nao e criado', 'quatro caixas' in await p.js("document.querySelector('.pin-screen .err').textContent") and await p.js("location.hash")=='#/pin/ativar' and not await p.js("segurancaAtiva()"))
    # repeticao diferente
    e = await E.criar_pin(p, PIN, pin2='482918')
    T('P03', 'criar PIN com repeticao diferente: "nao sao iguais", continua em #/pin/novo, nada gravado', 'não são iguais' in e and await p.js("location.hash")=='#/pin/novo' and await p.js("localStorage.getItem('zion-agenda.seg')") is None, e)
    await p.preencher('#pinNovo', PIN); await p.preencher('#pinNovo2', PIN)
    await p.js("(()=>{const c=document.querySelector('[name=ativarBio]'); if(c) c.checked=false})()")
    await p.clicar('[data-form=seg-pin-novo] button[type=submit]')
    await E.concluir_codigo_rec(p, conferir=True); await asyncio.sleep(0.5)
    r = await p.js("({hash:location.hash,ativa:segurancaAtiva(),toast:document.querySelector('#toast').textContent,tela:!!document.querySelector('.pin-screen'),bloq:bloqueado})")
    T('P04', 'PIN valido: ativa, volta para Configuracoes, avisa "PIN ativado" e o app segue aberto', r['ativa'] and r['hash'] == '#/config' and not r['tela'] and 'PIN ativado' in r['toast'] and not r['bloq'], r)
    # ---- errar e desbloquear
    await p.js("document.querySelector('#pinBloquear').click()"); await p.esperar(LOCK, 10)
    e = await E.destravar(p, '000000')
    r = await p.js("({lock:!!document.querySelector('#lockScr'),vazio:document.querySelector('#lockPin').value,falhas:JSON.parse(localStorage.getItem('zion-agenda.seg')).falhas})")
    T('P05', 'PIN errado na tela de bloqueio: mensagem com tentativas restantes, campo limpo, continua trancado, falha contada', 'incorreto' in e and 'tentativas' in e and r['lock'] and r['vazio'] == '' and r['falhas'] == 1, [e, r])
    e = await E.destravar(p, PIN)
    r = await p.js("({lock:!!document.querySelector('#lockScr'),inert:document.querySelector('.app').inert,falhas:JSON.parse(localStorage.getItem('zion-agenda.seg')).falhas,cli:db.clientes.length})")
    T('P06', 'PIN certo desbloqueia: app volta, dados intactos e contador de falhas zerado', e == '' and not r['lock'] and not r['inert'] and r['falhas'] == 0 and r['cli'] == 1, [e, r])
    # 5 erros => espera
    await p.js("document.querySelector('#pinBloquear')") 
    await recarrega(p)
    for _ in range(5):
        await E.destravar(p, '111222')
    r = await p.js("({esp:document.querySelector('#lockEspera').textContent,dis:document.querySelector('#lockPin').disabled})")
    T('P07', 'apos 5 erros seguidos o campo trava e mostra o tempo de espera', 'Tente de novo' in r['esp'] and r['dis'], r)
    await p.js("(()=>{const s=segLer();s.falhas=0;s.ate=0;segGravar(s);segMem.falhas=0;segMem.ate=0})()")
    await recarrega(p)
    await E.destravar(p, PIN)
    # ---- trocar e desligar pela tela
    await p.ir('#/pin/trocar')
    await p.esperar("document.querySelector('[data-form=seg-pin-trocar]')", 10)
    await p.preencher('#pinAtual', '999000'); await p.preencher('#pinNovo', '735190'); await p.preencher('#pinNovo2', '735190')
    await p.clicar('[data-form=seg-pin-trocar] button[type=submit]'); await asyncio.sleep(0.7)
    e = await p.js("document.querySelector('.pin-screen .err').textContent")
    T('P08', 'trocar com PIN atual errado: recusa ("incorreto"), continua na tela e o PIN antigo segue valendo', 'incorreto' in e and await p.js("location.hash")=='#/pin/trocar', e)
    await p.preencher('#pinAtual', PIN)
    await p.clicar('[data-form=seg-pin-trocar] button[type=submit]'); await asyncio.sleep(1.2)
    T('P09', 'trocar com o PIN atual certo: volta a Configuracoes e avisa "PIN trocado"', await p.js("location.hash")=='#/config' and 'PIN trocado' in await p.js("document.querySelector('#toast').textContent"))
    await p.js("document.querySelector('#pinBloquear').click()"); await p.esperar(LOCK, 10)
    antigo = await E.destravar(p, PIN)
    novo_ok = await E.destravar(p, '735190')
    T('P10', 'depois de trocar: o PIN antigo nao abre e o novo abre', antigo != '' and novo_ok == '', [antigo, novo_ok])
    await p.ir('#/pin/desligar'); await p.esperar("document.querySelector('[data-form=seg-pin-desligar]')", 10)
    await p.preencher('#pinAtual', '000000'); await p.clicar('[data-form=seg-pin-desligar] button[type=submit]'); await asyncio.sleep(0.7)
    T('P11', 'desligar com PIN errado: recusa e o PIN continua ligado', await p.js("segurancaAtiva()") and 'incorreto' in await p.js("document.querySelector('.pin-screen .err').textContent"))
    await p.preencher('#pinAtual', '735190'); await p.clicar('[data-form=seg-pin-desligar] button[type=submit]'); await asyncio.sleep(1.2)
    T('P12', 'desligar com PIN certo: sem PIN, dados intactos, volta a Configuracoes', not await p.js("segurancaAtiva()") and await p.js("db.clientes.length")==1 and await p.js("location.hash")=='#/config')
    # rotas protegidas por estado
    await p.ir('#/pin/trocar'); await asyncio.sleep(0.3)
    T('P13', 'sem PIN ativo, #/pin/trocar e #/pin/desligar nao exibem o formulario de trocar/desligar (cai na tela de ativar)', await p.js("!document.querySelector('[data-form=seg-pin-trocar],[data-form=seg-pin-desligar]')"))
    # layout
    r = await p.js("({ov:document.documentElement.scrollWidth<=innerWidth,eye:[...document.querySelectorAll('.pin-screen input[type=password]')].every(i=>i.parentElement.querySelector('.pw-eye svg'))})")
    T('P14', 'tela de PIN sem rolagem horizontal a 390 px', r['ov'], r)
    await p.ir('#/pin/ativar')
    T('P15', 'nenhum confirm/alert/prompt nativo nos fluxos de PIN', await E.nativos(p) == [], await E.nativos(p))
    T('P16', 'nenhum erro de console nos fluxos de PIN e primeiro acesso', not [e for e in p.erros if 'favicon' not in str(e)], p.erros[:3])


async def modal_fluxo():
    p = await novo(onboarding=False)
    # c1 tem HTML no nome: a mensagem do modal precisa sair escapada. dlgConfirmar nao e global; abrimos pela tela real (excluir cliente).
    await p.js("(()=>{const d=emptyDb();d.config.usuario='Ana';d.clientes.push({id:'c1',nome:'Zelia <img src=x onerror=window.__xss=1>',tel:'',obs:'',criadoEm:today(),aniversario:''},{id:'c2',nome:'Yara Yin',tel:'',obs:'',criadoEm:today(),aniversario:''});localStorage.setItem('zion-agenda.v1',JSON.stringify(d));return 1})()")
    await recarrega(p)
    await p.ir('#/clientes')
    await p.js("window.__confAuto=false")  # sem o respondedor: o teste clica no modal

    async def abrir():
        await p.js("dlgCliente('c1')"); await p.esperar("document.querySelector('#dlg').open", 10)
        await p.js("document.querySelector('#dlg [data-act=del-cli]').click()")
        await p.esperar("document.getElementById('dlgConfirm') && document.getElementById('dlgConfirm').open", 10)

    await abrir()
    r = await p.js("""(()=>{const d=document.getElementById('dlgConfirm');return {open:d.open,modal:d.matches(':modal'),tit:d.querySelector('h2').textContent,msg:d.querySelector('.dlg-confirm-msg').textContent,ok:d.querySelector('[data-confirm-act=ok]').textContent,
      perigo:d.querySelector('[data-confirm-act=ok]').classList.contains('danger'),foco:document.activeElement===d.querySelector('[data-confirm-act=ok]'),lbl:d.getAttribute('aria-labelledby'),
      emoji:/[\\u{1F300}-\\u{1FAFF}\\u{2600}-\\u{27BF}]/u.test(d.textContent),ov:document.documentElement.scrollWidth<=innerWidth,img:!!d.querySelector('img'),xss:!!window.__xss,sobre:document.querySelector('#dlg').open}})()""")
    T('M01', 'dlgConfirmar: <dialog> modal sobre o dialogo do cliente, com titulo, mensagem (nome escapado), botao de perigo "Excluir" focado, aria-labelledby, sem emoji',
      r['open'] and r['modal'] and r['tit'] == 'Excluir cliente' and 'Excluir o cliente Zelia <img' in r['msg'] and r['ok'] == 'Excluir' and r['perigo'] and r['foco'] and r['lbl'] == 'dlgConfirmTitle' and not r['emoji'] and r['ov'] and not r['img'] and not r['xss'] and r['sobre'], r)
    await p.foto('m01-modal.png')
    r = await p.js("(()=>{const b=document.querySelector('#dlgConfirm [data-confirm-act=ok]').getBoundingClientRect();const e=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);return {topo:!!e&&!!e.closest('#dlgConfirm')}})()")
    T('M02', 'o modal fica por cima do dialogo de baixo (o botao e clicavel)', r['topo'], r)
    await p.js("document.querySelector('#dlgConfirm [data-confirm-act=cancel]').click()"); await asyncio.sleep(0.3)
    r = await p.js("({n:db.clientes.length,conf:document.getElementById('dlgConfirm').open,dlg:document.querySelector('#dlg').open})")
    T('M03', 'Cancelar: fecha so o modal, nada e excluido e o dialogo de baixo segue aberto', r == {'n': 2, 'conf': False, 'dlg': True}, r)
    await p.js("document.querySelector('#dlg [data-act=del-cli]').click()"); await p.esperar("document.getElementById('dlgConfirm').open", 10)
    await p.js("document.querySelector('#dlgConfirm [aria-label=Fechar]').click()"); await asyncio.sleep(0.3)
    T('M04', 'o X do cabecalho conta como Cancelar: nada excluido', await p.js("db.clientes.length") == 2 and not await p.js("document.getElementById('dlgConfirm').open"))
    await p.js("document.querySelector('#dlg [data-act=del-cli]').click()"); await p.esperar("document.getElementById('dlgConfirm').open", 10)
    for t in ('keyDown', 'keyUp'):
        await p.cmd('Input.dispatchKeyEvent', type=t, key='Escape', code='Escape', windowsVirtualKeyCode=27)
    await asyncio.sleep(0.4)
    r = await p.js("({n:db.clientes.length,conf:document.getElementById('dlgConfirm').open,dlg:document.querySelector('#dlg').open})")
    # Sem gesto do usuario (CDP), o Chrome agrupa os 2 <dialog> no mesmo CloseWatcher e um Esc fecha os dois: nao afirmamos nada sobre o de baixo.
    T('M05', 'Esc cancela o modal de confirmacao (nada excluido)', r['n'] == 2 and not r['conf'], r)
    await p.js("dlgCliente('c1')"); await p.esperar("document.querySelector('#dlg').open", 10)
    await p.js("document.querySelector('#dlg [data-act=del-cli]').click()"); await p.esperar("document.getElementById('dlgConfirm').open", 10)
    await p.js("document.querySelector('#dlgConfirm [data-confirm-act=ok]').click()"); await asyncio.sleep(0.5)
    r = await p.js("({n:db.clientes.map(c=>c.nome),toast:document.querySelector('#toast').textContent,conf:document.getElementById('dlgConfirm').open,dlg:document.querySelector('#dlg').open,xss:!!window.__xss})")
    T('M06', 'Confirmar exclui so o cliente escolhido, fecha modal e dialogo e avisa "Cliente excluido"', r['n'] == ['Yara Yin'] and 'excluído' in r['toast'] and not r['conf'] and not r['dlg'] and not r['xss'], r)
    T('M07', 'nenhum confirm/alert/prompt nativo foi chamado no fluxo do modal', await E.nativos(p) == [], await E.nativos(p))
    # resposta automatica Cancelar do helper
    await p.js("window.__confAuto=true"); await E.responder(p, False)
    await p.js("(()=>{const d=emptyDb();d.config.usuario='Ana';d.clientes.push({id:'c1',nome:'Zelia',tel:'',obs:'',criadoEm:today(),aniversario:''});localStorage.setItem('zion-agenda.v1',JSON.stringify(d));return 1})()")
    await recarrega(p); await p.js("window.__conf=false")
    await p.js("dlgCliente('c1')"); await p.esperar("document.querySelector('#dlg').open", 10)
    await p.js("document.querySelector('#dlg [data-act=del-cli]').click()"); await asyncio.sleep(0.6)
    r = await p.js("({n:db.clientes.length,msgs:__confirms,tit:__confTitulos,btn:__confBotoes})")
    T('M08', 'helper responder(False): o modal e respondido com Cancelar, a mensagem fica em __confirms e nada e excluido', r['n'] == 1 and len(r['msgs']) == 1 and 'Excluir o cliente Zelia' in r['msgs'][0] and r['btn'] == ['Excluir'], r)


async def sem_nativos():
    ach = varredura_nativos()
    T('N01', 'codigo servido (src/**/*.js e index.html) nao chama confirm()/alert()/prompt() nativos', not ach, ach[:5])
    p = await novo(onboarding=False)
    # percorre telas e confirmacoes principais
    await p.js("seed(); save(); 1")
    for rota in ['#/', '#/clientes', '#/servicos', '#/profissionais', '#/caixa', '#/config', '#/pin/ativar']:
        await p.ir(rota)
    await p.js("(()=>{try{apagarTudoPorEsquecimento}catch(e){}; return 1})()")
    await p.js("comecarVazio && 1")
    T('N02', 'navegar por todas as telas nao dispara confirm/alert/prompt nativo', await E.nativos(p) == [], await E.nativos(p))
    # stubs sao chamados se o app tentar: prova que o detector funciona
    await p.js("confirm('x')")
    T('N03', 'controle do detector: uma chamada nativa direta aparece em __nativos', await E.nativos(p) == [['confirm', 'x']], await E.nativos(p))


async def importar_e_recuperar():
    """Os dois pontos que o joao suspeitou de regressao da 0.12.0: toast vazio ao importar backup e "Nao foi possivel salvar" apos "comecar vazio"."""
    p = await novo(onboarding=False)
    await p.js("seed(); save(); 1")
    bruto = await p.js("JSON.stringify(db)")
    n = await p.js("db.clientes.length")
    async def importa(txt):
        return await p.js(f"""(async()=>{{const f=new File([{json.dumps(txt)}],'b.json');const dt=new DataTransfer();dt.items.add(f);const i=document.querySelector('#fileIn');i.files=dt.files;i.dispatchEvent(new Event('change'));
          await new Promise(r=>setTimeout(r,600));return {{toast:document.querySelector('#toast').textContent,cli:db.clientes.length,msgs:__confirms,btn:__confBotoes,aberto:document.getElementById('dlgConfirm')&&document.getElementById('dlgConfirm').open}}}})()""")
    # cancelar: nada muda, modal fechado
    await p.js("db.clientes.length=1; save(); window.__toastAntes=document.querySelector('#toast').textContent; 1")
    await E.responder(p, False)
    r = await importa(bruto)
    T('R-I01', 'importar backup e Cancelar no modal "Restaurar backup": base atual intacta (1 cliente), modal fechado, nada restaurado', r['cli'] == 1 and not r['aberto'] and len(r['msgs']) == 1 and 'Restaurar este backup' in r['msgs'][0] and 'restaurado' not in r['toast'].lower(), r)
    # confirmar: toast e dados
    await E.responder(p, True)
    r = await importa(bruto)
    T('R-I02', 'importar backup e confirmar no modal: toast "Backup restaurado" (nao vazio), clientes de volta e botao do modal = "Restaurar backup"', r['toast'] == 'Backup restaurado' and r['cli'] == n and r['btn'] == ['Restaurar backup'], r)
    T('R-I03', 'gravacao seguinte apos importar funciona (sem "outra aba" nem falha de salvar) e persiste no localStorage', await p.js("save()") is True and len(json.loads(await p.js("localStorage.getItem('zion-agenda.v1')"))['clientes']) == n and not await p.js("!!document.querySelector('#alertas .alerta.erro')"))
    # recuperacao de base corrompida
    for rot, bruto2 in [('JSON quebrado', '{"v":3,"clientes":['), ('esquema invalido', json.dumps({'v': 3, 'rev': 7, 'clientes': 'x'}))]:
        await p.js(f"localStorage.setItem('zion-agenda.v1', {json.dumps(bruto2)})")
        await recarrega(p); await E.responder(p, False)
        await p.esperar("document.querySelector('[data-act=rescue-empty]')", 10)
        await p.js("document.querySelector('[data-act=rescue-empty]').click()"); await asyncio.sleep(0.6)
        r = await p.js("({lock:!!locked,msgs:__confirms,raw:localStorage.getItem('zion-agenda.v1')===%s})" % json.dumps(bruto2))
        T(f'R-C01-{rot[:6]}', f'base corrompida ({rot}): "Comecar vazio" + Cancelar no modal mantem tudo como esta (continua em recuperacao, dado original intacto)', r['lock'] and r['raw'] and len(r['msgs']) == 1 and 'base vazia' in r['msgs'][0], r)
        await E.responder(p, True)
        await p.js("document.querySelector('[data-act=rescue-empty]').click()"); await asyncio.sleep(0.8)
        ok = await p.js("(()=>{const r=save();return {lock:!!locked,save:r,erro:!!document.querySelector('#alertas .alerta.erro'),toast:document.querySelector('#toast').textContent,cli:db.clientes.length}})()")
        T(f'R-C02-{rot[:6]}', f'base corrompida ({rot}): "Comecar vazio" + confirmar abre o app vazio e a gravacao seguinte funciona (sem "Nao foi possivel salvar")', ok['save'] is True and not ok['lock'] and not ok['erro'] and 'Não foi possível' not in ok['toast'] and ok['cli'] == 0, ok)
        await p.js("window.__t=0; criarCliente&&0; 1") if False else None
        await p.js("(()=>{db.clientes.push({id:'cx',nome:'Nova',tel:'',obs:'',criadoEm:today(),aniversario:''});return save()})()")
        await recarrega(p)
        T(f'R-C03-{rot[:6]}', f'base corrompida ({rot}): depois de comecar vazio o dado novo sobrevive ao F5', await p.js("db.clientes.length") == 1)
    T('R-C04', 'nenhum confirm/alert/prompt nativo nos fluxos de importar e recuperar', await E.nativos(p) == [], await E.nativos(p))


async def bio_pos_render():
    """Regressao 0.13.0 (etapa 8): lerBiometria() deixou de reavaliar a tela de PIN/primeiro acesso quando o suporte a biometria
    e descoberto depois do primeiro desenho (0.12.0 chamava onbAtualizarBio() e re-renderizava #/pin/novo)."""
    p = await E.conectar(E.abrir_aba('about:blank'), 390, 844)
    await p.cmd('Page.addScriptToEvaluateOnNewDocument', source=E.PRE_DIALOGOS)
    await p.cmd('WebAuthn.enable')
    await p.cmd('WebAuthn.addVirtualAuthenticator', options=dict(protocol='ctap2', transport='internal', hasResidentKey=True, hasUserVerification=True, isUserVerified=True, automaticPresenceSimulation=True))
    await p.cmd('Page.navigate', url=BASE)
    await p.esperar(BOOT)
    await p.js("localStorage.setItem('zion-agenda.meta','{\"onboardingFeito\":true}')")
    await p.ir('#/pin/novo'); await asyncio.sleep(0.4)
    await p.cmd('Page.reload'); await asyncio.sleep(2)
    r = await p.js("({bio:SEGURANCA.bio,hash:location.hash,cb:!!document.querySelector('[data-form=seg-pin-novo] [name=ativarBio]')})")
    T('B01', 'F5 direto em #/pin/novo com biometria disponivel: o suporte e descoberto depois do 1o desenho e a caixa "Ativar biometria" aparece sozinha', r['bio'] is True and r['hash'] == '#/pin/novo' and r['cb'], r)


async def confirm_vs_tranca():
    """ZA-SEC-01 (Pedro): o #dlgConfirm nao pode sobreviver a tranca por inatividade nem ficar clicavel com o app trancado."""
    p = await novo(onboarding=False)
    await p.js("(()=>{const d=emptyDb();d.config.usuario='Ana';d.config.estabelecimento='Studio';d.clientes.push({id:'c1',nome:'Cris Segredo',tel:'',obs:'',criadoEm:today(),aniversario:''});localStorage.setItem('zion-agenda.v1',JSON.stringify(Object.assign(d,{rev:1})))})()")
    await recarrega(p)
    await p.ir('#/config')
    await p.js("document.querySelector('[data-act=seguranca-config]').click()")
    await p.esperar("location.hash==='#/pin/ativar' && document.querySelector('.pin-screen [data-form=seg-ciente]')", 10)
    await p.js("document.querySelectorAll('.pin-screen [name=ciente]').forEach(c=>c.click())")
    await p.js("document.querySelector('.pin-screen form').requestSubmit()"); await asyncio.sleep(0.3)
    await p.preencher('#pinNovo', PIN); await p.preencher('#pinNovo2', PIN)
    await p.js("(()=>{const c=document.querySelector('[name=ativarBio]'); if(c) c.checked=false})()")
    await p.clicar('[data-form=seg-pin-novo] button[type=submit]')
    await E.concluir_codigo_rec(p, conferir=True); await asyncio.sleep(0.5)
    await p.ir('#/clientes'); await p.js("window.__confAuto=false")

    async def abrir_confirmacao():
        await p.js("dlgCliente('c1')"); await p.esperar("document.querySelector('#dlg').open", 10)
        await p.js("document.querySelector('#dlg [data-act=del-cli]').click()")
        await p.esperar("document.getElementById('dlgConfirm') && document.getElementById('dlgConfirm').open", 10)

    await abrir_confirmacao()
    await p.js("ultimaAtividade=Date.now()-6*60000;segChecar()"); await asyncio.sleep(0.5)
    r = await p.js("({bloq:bloqueado,conf:document.getElementById('dlgConfirm').open,dlg:document.querySelector('#dlg').open,lock:!!document.querySelector('#lockPin'),foco:document.activeElement&&document.activeElement.id,n:db.clientes.length})")
    T('Z01', 'ZA-SEC-01: com a confirmacao aberta, a tranca por inatividade fecha o #dlgConfirm, mostra o PIN com foco e nada e excluido', r['bloq'] and not r['conf'] and not r['dlg'] and r['lock'] and r['foco'] == 'lockPin' and r['n'] == 1, r)
    r = await p.js("""(()=>{const i=document.querySelector('#lockPin').getBoundingClientRect();const e=document.elementFromPoint(i.x+i.width/2,i.y+i.height/2);return {topo:!!e&&!!e.closest('#lockScr'),conf:document.getElementById('dlgConfirm').matches(':modal')}})()""")
    T('Z02', 'ZA-SEC-01: o campo do PIN esta por cima (nenhum modal de confirmacao em top layer)', r['topo'] and not r['conf'], r)
    # destrava, abre de novo e testa o caminho "segundo plano" (visibilitychange)
    await E.destravar(p, PIN); await asyncio.sleep(0.5)
    await p.ir('#/clientes'); await abrir_confirmacao()
    await p.js("Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'))"); await asyncio.sleep(0.3)
    r = await p.js("({conf:document.getElementById('dlgConfirm').open,n:db.clientes.length})")
    T('Z03', 'ZA-SEC-01: app em segundo plano com PIN ligado fecha a confirmacao aberta (resolve false: nada excluido)', not r['conf'] and r['n'] == 1, r)
    await p.js("Object.defineProperty(document,'hidden',{value:false,configurable:true});document.dispatchEvent(new Event('visibilitychange'))")


async def definir_pin_nao_sobrescreve():
    """ZA-SEC-04: DefinirPin nao sobrescreve um PIN existente sem troca confirmada. Corrida real entre 2 abas: a aba A abre a tela
    de criar PIN (sem PIN ainda); a aba B cria o PIN; a aba A envia o formulario com outro PIN. O PIN da aba B tem de continuar valendo."""
    a = await novo(onboarding=False)
    await a.js("(()=>{const d=emptyDb();d.config.usuario='Ana';d.clientes.push({id:'c1',nome:'Cris',tel:'',obs:'',criadoEm:today(),aniversario:''});localStorage.setItem('zion-agenda.v1',JSON.stringify(Object.assign(d,{rev:1})));localStorage.removeItem('zion-agenda.seg');return 1})()")
    await recarrega(a)
    await a.ir('#/pin/ativar')
    await a.js("document.querySelectorAll('.pin-screen [name=ciente]').forEach(c=>c.click())")
    await a.js("document.querySelector('.pin-screen form').requestSubmit()")
    await a.esperar("location.hash==='#/pin/novo' && document.querySelector('[data-form=seg-pin-novo]')", 10)
    b = await novo(onboarding=False)
    await b.cmd('Page.bringToFront')
    e = await E.criar_pin(b, PIN)
    seg_b = await b.js("localStorage.getItem('zion-agenda.seg')")
    T('Z04', 'ZA-SEC-04: aba B cria o PIN normalmente (a protecao nao atrapalha o caminho feliz)', e == '' and seg_b is not None, e)
    await a.cmd('Page.bringToFront')
    await a.preencher('#pinNovo', '735190'); await a.preencher('#pinNovo2', '735190')
    await a.js("(()=>{const c=document.querySelector('[name=ativarBio]'); if(c) c.checked=false})()")
    await a.js("document.querySelector('[data-form=seg-pin-novo]').requestSubmit()"); await asyncio.sleep(1.2)
    seg_a = await a.js("localStorage.getItem('zion-agenda.seg')")
    err = await a.js("(document.querySelector('.pin-screen .err')||{}).textContent||''")
    T('Z05', 'ZA-SEC-04: a aba A (formulario de PIN novo, mas ja existe PIN) e recusada e o PIN da aba B nao e sobrescrito (cofre byte a byte igual)', seg_a == seg_b and ('Já existe um PIN' in err or err != ''), [err, seg_a == seg_b])
    await a.cmd('Page.reload'); await a.esperar("document.querySelector('#lockPin')", 15)
    e1 = await E.destravar(a, '735190')
    T('Z06', 'ZA-SEC-04: o PIN da aba A (recusado) NAO abre o app', 'incorreto' in e1 and await a.js("!!document.querySelector('#lockScr')"), e1)
    e2 = await E.destravar(a, PIN)
    T('Z07', 'ZA-SEC-04: o PIN original (aba B) continua abrindo o app', e2 == '' and not await a.js("!!document.querySelector('#lockScr')"), e2)
    # trocar PIN pela UI continua funcionando (troca: true depois de conferir o atual)
    await a.ir('#/pin/trocar'); await a.esperar("document.querySelector('[data-form=seg-pin-trocar]')", 10)
    await a.preencher('#pinAtual', PIN); await a.preencher('#pinNovo', '735190'); await a.preencher('#pinNovo2', '735190')
    await a.clicar('[data-form=seg-pin-trocar] button[type=submit]'); await asyncio.sleep(1.2)
    T('Z08', 'ZA-SEC-04: trocar o PIN pela tela (com o PIN atual) continua funcionando: volta a Configuracoes e avisa "PIN trocado"', await a.js("location.hash") == '#/config' and 'PIN trocado' in await a.js("document.querySelector('#toast').textContent"))
    await a.js("document.querySelector('#pinBloquear').click()"); await a.esperar(LOCK, 10)
    n1 = await E.destravar(a, PIN); n2 = await E.destravar(a, '735190')
    T('Z09', 'ZA-SEC-04: depois da troca o PIN antigo nao abre e o novo abre', n1 != '' and n2 == '', [n1, n2])
    T('Z10', 'ZA-SEC-04: nenhum confirm/alert/prompt nativo', await E.nativos(a) == [], await E.nativos(a))


async def main():
    for rotulo, fn in [('primeiro acesso', primeiro_acesso_fluxo), ('PIN em tela', pin_tela_fluxo), ('modal dlgConfirmar', modal_fluxo), ('importar/recuperar', importar_e_recuperar), ('nativos', sem_nativos), ('biometria apos o 1o desenho', bio_pos_render), ('confirmacao x tranca', confirm_vs_tranca), ('DefinirPin x PIN existente', definir_pin_nao_sobrescreve)]:
        print(f'--- {rotulo}', flush=True)
        await fn()
    sys.exit(1 if E.resumo() else 0)


if __name__ == '__main__':
    asyncio.run(main())
