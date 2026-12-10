"""0.15.0: o PIN e digitado no teclado desenhado na tela. Prova que o campo do PIN nao abre o teclado do celular
(readonly + inputmode=none), que o teclado da tela (toques reais) e o teclado fisico (eventos reais de tecla) funcionam,
o limite de 6 digitos, o apagar, o olho, o rotulo de cada tecla, a regiao aria-live (so a contagem) e os alvos de 48 px em 360 e 390 px."""
import asyncio, json, sys
import lib as E
from lib import T, BASE

PIN = '482916'
ERRADO = '135792'
BOOT = "typeof db!=='undefined' && document.querySelector('#view').innerHTML.length>10"
LOCK = "document.querySelector('#lockScr') && document.querySelector('#lockPin')"


async def novo(w=390, h=844):
    p = await E.conectar(E.abrir_aba('about:blank'), w, h)
    await p.cmd('Page.addScriptToEvaluateOnNewDocument', source=E.PRE_PADRAO)
    await p.cmd('Page.navigate', url=BASE)
    await p.esperar(BOOT)
    return p


async def recarrega(p):
    await p.cmd('Page.reload'); await asyncio.sleep(0.3); await p.esperar(BOOT)


async def toques(p, escopo, digitos):
    """Toques de verdade (mouse do navegador) nas teclas da tela."""
    for d in digitos:
        await p.tocar(f'{escopo} .pinkey[data-pin-key="{d}"]')


async def tecla_fisica(p, key, code=None, vk=None, texto=None):
    base = {'key': key}
    if code: base['code'] = code
    if vk: base['windowsVirtualKeyCode'] = vk
    await p.cmd('Input.dispatchKeyEvent', type='keyDown', **({'text': texto} if texto else {}), **base)
    await p.cmd('Input.dispatchKeyEvent', type='keyUp', **base)


async def estado(p, sel):
    return await p.js(f"""(()=>{{const i=document.querySelector({json.dumps(sel)}),g=i.closest('.pin-group');
      return {{v:i.value,tipo:i.type,dots:i.parentElement.querySelectorAll('.pin-dots i.on').length,st:g.querySelector('[data-pin-status]').textContent}}}})()""")


async def fluxo():
    p = await novo(360, 740)
    # ---- criacao do PIN: #/pin/novo
    await p.ir('#/pin/ativar')
    await p.esperar("document.querySelector('[data-form=seg-ciente]')", 10)
    await p.js("document.querySelectorAll('[data-form=seg-ciente] [name=ciente]').forEach(c=>c.checked=true)")
    await p.clicar('[data-form=seg-ciente] button[type=submit]')
    await p.esperar("location.hash==='#/pin/novo' && document.querySelector('[data-form=seg-pin-novo]')", 10)
    r = await p.js("""[...document.querySelectorAll('[data-form=seg-pin-novo] input[data-pin]')].map(i=>({id:i.id,name:i.name,ro:i.readOnly,im:i.getAttribute('inputmode'),tipo:i.type,ml:i.maxLength}))""")
    T('K01', 'campos do PIN novo: mesmo id e name, readonly, inputmode=none, type=password, maxlength 6 (o teclado do celular nao abre)',
      [x['id'] for x in r] == ['pinNovo', 'pinNovo2'] and [x['name'] for x in r] == ['pin', 'pin2'] and all(x['ro'] and x['im'] == 'none' and x['tipo'] == 'password' and x['ml'] == 6 for x in r), r)
    r = await p.js("""(()=>{const k=[...document.querySelectorAll('[data-form=seg-pin-novo] .pinpad > *')];const teclas=[...document.querySelectorAll('[data-form=seg-pin-novo] .pinkey')];
      const e=document.querySelector('[data-form=seg-pin-novo] .pw-eye').getBoundingClientRect();
      return {celulas:k.length,digitos:teclas.filter(t=>/^\\d$/.test(t.dataset.pinKey||'')).map(t=>t.dataset.pinKey).sort().join(''),apagar:!!document.querySelector('[data-pin-key=apagar]'),
        rotulos:teclas.every(t=>(t.getAttribute('aria-label')||'').length>0),menor:Math.min(...teclas.map(t=>Math.min(t.getBoundingClientRect().width,t.getBoundingClientRect().height)),e.width,e.height),
        dots:document.querySelectorAll('[data-form=seg-pin-novo] .pin-dots')[0].children.length,live:document.querySelector('[data-form=seg-pin-novo] [data-pin-status]').getAttribute('aria-live'),
        ov:document.documentElement.scrollWidth<=innerWidth,svg:!!document.querySelector('[data-pin-key=apagar] svg')}})()""")
    T('K02', 'teclado 3x4 (1-9, 0, apagar, canto vazio sem biometria), 6 indicadores, aria-live polite, rotulo em toda tecla, alvos >= 48 px a 360 px, sem rolagem lateral',
      r['celulas'] == 12 and r['digitos'] == '0123456789' and r['apagar'] and r['rotulos'] and r['menor'] >= 48 and r['dots'] == 6 and r['live'] == 'polite' and r['ov'] and r['svg'], r)
    await toques(p, '[data-form=seg-pin-novo]', '482')
    s = await estado(p, '#pinNovo')
    T('K03', 'toques reais no teclado da tela: valor "482", 3 indicadores cheios e aviso "3 de 6 dígitos" (sem os digitos)', s['v'] == '482' and s['dots'] == 3 and s['st'] == '3 de 6 dígitos' and '482' not in s['st'], s)
    await p.tocar('[data-form=seg-pin-novo] [data-pin-key=apagar]')
    s = await estado(p, '#pinNovo')
    T('K04', 'apagar tira o ultimo digito e atualiza indicadores e aviso', s['v'] == '48' and s['dots'] == 2 and s['st'] == '2 de 6 dígitos', s)
    await toques(p, '[data-form=seg-pin-novo]', '2916')
    s = await estado(p, '#pinNovo'); s2 = await estado(p, '#pinNovo2')
    ativo = await p.js("document.querySelector('.pin-field.ativo input').id")
    T('K05', 'o 6o digito completa o campo (indicadores 6/6) e o proximo campo (repita) vira o ativo', s['v'] == '482916' and s['dots'] == 6 and s2['v'] == '' and ativo == 'pinNovo2', [s, s2, ativo])
    await toques(p, '[data-form=seg-pin-novo]', '4829167')
    s2 = await estado(p, '#pinNovo2')
    T('K06', 'limite de 6: o 7o toque e ignorado', s2['v'] == '482916' and s2['dots'] == 6 and (await estado(p, '#pinNovo'))['v'] == '482916', s2)
    await p.tocar('[data-form=seg-pin-novo] .pin-field:nth-of-type(2) .pw-eye')
    s2 = await estado(p, '#pinNovo2')
    T('K07', 'olho aberto: mostra os digitos (type=text, valor visivel); outro toque volta a ocultar', s2['tipo'] == 'text' and s2['v'] == '482916', s2)
    await p.tocar('[data-form=seg-pin-novo] .pin-field:nth-of-type(2) .pw-eye')
    T('K07b', 'olho fechado: volta para password', (await estado(p, '#pinNovo2'))['tipo'] == 'password')
    # teclado fisico nos mesmos campos: Backspace e digitos
    await p.js("document.querySelector('#pinNovo2').focus()")
    await tecla_fisica(p, 'Backspace', 'Backspace', 8); await tecla_fisica(p, 'Backspace', 'Backspace', 8)
    s2 = await estado(p, '#pinNovo2')
    T('K08', 'teclado fisico: Backspace apaga no campo com foco', s2['v'] == '4829' and s2['dots'] == 4, s2)
    for d in '16': await tecla_fisica(p, d, f'Digit{d}', 48 + int(d), d)
    s2 = await estado(p, '#pinNovo2')
    T('K09', 'teclado fisico: digitos entram no campo com foco', s2['v'] == '482916' and s2['dots'] == 6, s2)
    await p.js("document.querySelector('[data-form=seg-pin-novo] [name=ativarBio]') && (document.querySelector('[data-form=seg-pin-novo] [name=ativarBio]').checked=false)")
    await p.clicar('[data-form=seg-pin-novo] button[type=submit]')
    await E.concluir_codigo_rec(p, conferir=True); await asyncio.sleep(0.4)
    T('K10', 'PIN criado pelo teclado da tela: a validacao e a gravacao seguem as mesmas (PIN ativo)', await p.js("segurancaAtiva()") is True)
    # ---- tela de bloqueio
    await recarrega(p); await p.esperar(LOCK, 10)
    r = await p.js("""(()=>{const i=document.querySelector('#lockPin'),teclas=[...document.querySelectorAll('#lockScr .pinkey')];
      return {ro:i.readOnly,im:i.getAttribute('inputmode'),tipo:i.type,foco:document.activeElement===i,menor:Math.min(...teclas.map(t=>Math.min(t.getBoundingClientRect().width,t.getBoundingClientRect().height))),
        bio:!!document.querySelector('#lockScr [data-act=seg-bio-lock]'),ov:document.documentElement.scrollWidth<=innerWidth,esq:!!document.querySelector('[data-act=seg-esqueci]'),
        dentro:teclas.every(t=>{const b=t.getBoundingClientRect();return b.left>=0&&b.right<=innerWidth})}})()""")
    T('K11', 'tela de bloqueio a 360 px: campo readonly + inputmode=none (com foco, sem teclado do celular), teclas >= 48 px dentro da tela, sem biometria no canto, "Esqueci o PIN" presente',
      r['ro'] and r['im'] == 'none' and r['tipo'] == 'password' and r['foco'] and r['menor'] >= 48 and r['dentro'] and not r['bio'] and r['ov'] and r['esq'], r)
    await toques(p, '#lockScr', ERRADO)
    await asyncio.sleep(0.8)
    r = await p.js("({err:document.querySelector('#lockErr').textContent,v:document.querySelector('#lockPin').value,dots:document.querySelectorAll('#lockScr .pin-dots i.on').length,lock:!!document.querySelector('#lockScr')})")
    T('K12', 'PIN errado pelos toques: ao completar 6 envia sozinho, mostra o erro, limpa o campo e os indicadores', r['lock'] and len(r['err']) > 0 and r['v'] == '' and r['dots'] == 0, r)
    await toques(p, '#lockScr', PIN)
    await p.esperar("!document.querySelector('#lockScr')", 15)
    T('K13', 'PIN certo pelos toques destrava o app', True)
    # ---- teclado fisico na tranca
    await p.js("segBloquear()"); await p.esperar(LOCK, 10)
    for d in ERRADO: await tecla_fisica(p, d, f'Digit{d}', 48 + int(d), d)
    await asyncio.sleep(0.8)
    r = await p.js("({err:document.querySelector('#lockErr').textContent,v:document.querySelector('#lockPin').value})")
    T('K14', 'teclado fisico na tranca: 6 digitos errados enviam e mostram o erro (campo limpo)', len(r['err']) > 0 and r['v'] == '', r)
    for d in PIN: await tecla_fisica(p, d, f'Digit{d}', 48 + int(d), d)
    await p.esperar("!document.querySelector('#lockScr')", 15)
    T('K15', 'teclado fisico na tranca: PIN certo destrava', True)
    # ---- Enter num formulario de PIN (desligar)
    await p.ir('#/pin/desligar'); await p.esperar("document.querySelector('[data-form=seg-pin-desligar]')", 10)
    await p.js("document.querySelector('#pinAtual').focus()")
    for d in ERRADO: await tecla_fisica(p, d, f'Digit{d}', 48 + int(d), d)
    await tecla_fisica(p, 'Enter', 'Enter', 13, '\r')
    await asyncio.sleep(0.8)
    e = await p.js("document.querySelector('[data-form=seg-pin-desligar] .err').textContent")
    T('K16', 'Enter no teclado fisico envia o formulario do PIN (PIN atual errado: mensagem de erro aparece e o PIN continua ligado)', len(e) > 0 and await p.js("segurancaAtiva()") is True, e)
    # ---- senha do backup continua com o teclado normal
    r = await p.js("""(async()=>{const {campoSenhaHTML}=await import('./src/ui/contexto.js');const d=document.createElement('div');d.innerHTML=campoSenhaHTML({id:'zz',name:'senha',rotulo:'Senha do backup',auto:'new-password'});const i=d.querySelector('input');
      return {ro:i.readOnly,im:i.getAttribute('inputmode'),tipo:i.type,eye:!!d.querySelector('.pw-eye svg'),pad:!!d.querySelector('.pinpad')}})()""")
    T('K17', 'senha do backup (alfanumerica) nao muda: sem readonly, sem inputmode=none, sem teclado na tela, com olho', not r['ro'] and r['im'] is None and r['tipo'] == 'password' and r['eye'] and not r['pad'], r)
    r = await p.js("""(()=>{const t=document.body.innerHTML;return /[\\u{1F300}-\\u{1FAFF}\\u{2600}-\\u{27BF}]/u.test(t)})()""")
    T('K18', 'nenhum emoji na tela do PIN (so SVG)', r is False, r)
    # ---- primeiro acesso a 390 px, passo do PIN
    q = await E.conectar(E.abrir_aba('about:blank'), 390, 844)
    await q.cmd('Page.addScriptToEvaluateOnNewDocument', source=E.PRE_DIALOGOS)
    await q.cmd('Page.navigate', url=BASE); await q.esperar(BOOT)
    await q.js("localStorage.clear(); sessionStorage.clear()"); await recarrega(q)
    await q.esperar("document.querySelector('#onbScr [data-form=onb-usuario]')", 15)
    await q.preencher('#onbEst', 'Studio Teste'); await q.preencher('#onbUsr', 'Fabiane')
    await q.clicar('#onbScr [data-form=onb-usuario] button[type=submit]')
    await q.esperar("document.querySelector('#onbScr [data-form=onb-pin]')", 10)
    r = await q.js("""[...document.querySelectorAll('#onbScr input[data-pin]')].map(i=>({id:i.id,ro:i.readOnly,im:i.getAttribute('inputmode')}))""")
    T('K19', 'primeiro acesso: os dois campos de PIN usam o teclado da tela (readonly, inputmode=none) e ha um unico teclado', len(r) == 2 and all(x['ro'] and x['im'] == 'none' for x in r) and await q.js("document.querySelectorAll('#onbScr .pinpad').length") == 1, r)
    await toques(q, '#onbScr', PIN + PIN)
    s, s2 = await estado(q, '#onbPin'), await estado(q, '#onbPin2')
    T('K20', 'primeiro acesso: 12 toques preenchem o PIN e o "repita o PIN" em sequencia', s['v'] == PIN and s2['v'] == PIN, [s, s2])
    sys.exit(1 if E.resumo() else 0)


if __name__ == '__main__':
    asyncio.run(fluxo())
