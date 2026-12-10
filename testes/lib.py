"""Infra de teste do ZION Agenda: cliente CDP minimo (sem Playwright), ambiente efemero e relato PASS/FAIL.

Cada arquivo t*.py roda com servidor estatico, Chrome headless, perfil descartavel e portas livres
(variaveis ZION_PORTA_APP, ZION_PORTA_CDP e ZION_APP, preenchidas por runner.py).
Requer: google-chrome (ou CHROME=/caminho) e o pacote python "websockets".
"""
import asyncio, base64, json, os, re, shutil, signal, socket, subprocess, sys, tempfile, time, urllib.request
from pathlib import Path

import websockets
from websockets.exceptions import ConnectionClosed

AQUI = Path(__file__).resolve().parent
APP = Path(os.environ.get('ZION_APP') or AQUI.parent)
VERSAO = re.search(r"const APP_VERSION = '([\d.]+)'", (APP / 'src' / 'program.js').read_text(encoding='utf-8')).group(1)
CACHE_ATUAL = f'zion-agenda-v{VERSAO}'
PORTA_APP = int(os.environ.get('ZION_PORTA_APP') or 0)
PORTA_CDP = int(os.environ.get('ZION_PORTA_CDP') or 0)
CHROME = os.environ.get('CHROME') or shutil.which('google-chrome') or shutil.which('chromium')
OUT = Path(os.environ.get('ZION_SAIDA') or AQUI / 'saida')  # capturas (ignorado pelo git)
BASE = f'http://localhost:{PORTA_APP}/'


def porta_livre():
    with socket.socket() as sk:
        sk.bind(('127.0.0.1', 0))
        return sk.getsockname()[1]


def esperar_http(url, timeout=20):
    fim, ultimo = time.time() + timeout, None
    while time.time() < fim:
        try:
            urllib.request.urlopen(url, timeout=2).read(1)
            return
        except Exception as e:  # noqa: BLE001
            ultimo = e
            time.sleep(0.1)
    raise AssertionError(f'ambiente nao subiu: {url} ({ultimo})')


def subir_ambiente(app_dir, prefixo='zion-t-'):
    """Servidor estatico + Chrome headless com perfil novo. Devolve (parar, porta_app, porta_cdp)."""
    pa, pc = porta_livre(), porta_livre()
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(pa), '--bind', '127.0.0.1'], cwd=str(app_dir), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    perfil = tempfile.mkdtemp(prefix=prefixo)
    chrome = subprocess.Popen([CHROME, '--headless=new', f'--remote-debugging-port={pc}', f'--user-data-dir={perfil}', '--no-first-run', '--no-default-browser-check', '--disable-gpu', 'about:blank'],
                              stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)

    def parar():
        try: os.killpg(chrome.pid, signal.SIGTERM)
        except ProcessLookupError: pass
        srv.terminate()
        try: srv.wait(5)
        except subprocess.TimeoutExpired: srv.kill()
        shutil.rmtree(perfil, ignore_errors=True)
    try:
        esperar_http(f'http://127.0.0.1:{pc}/json/version', 30)
        esperar_http(f'http://127.0.0.1:{pa}/', 15)
    except BaseException:
        parar()
        raise
    return parar, pa, pc


def subir_chrome(prefixo='zion-t-'):
    """So o Chrome headless (perfil novo, porta livre). Devolve (parar, porta_cdp)."""
    pc = porta_livre()
    perfil = tempfile.mkdtemp(prefix=prefixo)
    chrome = subprocess.Popen([CHROME, '--headless=new', f'--remote-debugging-port={pc}', f'--user-data-dir={perfil}', '--no-first-run', '--no-default-browser-check', '--disable-gpu', 'about:blank'],
                              stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)

    def parar():
        try: os.killpg(chrome.pid, signal.SIGTERM)
        except ProcessLookupError: pass
        shutil.rmtree(perfil, ignore_errors=True)
    try:
        esperar_http(f'http://127.0.0.1:{pc}/json/version', 30)
    except BaseException:
        parar()
        raise
    return parar, pc


# ---------- dialogos do app (0.12.0): dlgConfirmar, primeiro acesso e tela de PIN ----------
# Desde a 0.12.0 o app nao usa confirm()/alert()/prompt() nativos: pergunta com o modal dlgConfirmar (<dialog id="dlgConfirm">),
# que devolve Promise. Este script (injetado em todo documento novo) faz o papel do antigo window.confirm=...:
#   window.__confirms  mensagens exibidas pelo modal, na ordem (igual ao antigo __confirms)
#   window.__conf      true = clica no botao de confirmar; false = clica em Cancelar
#   window.__nativos   QUALQUER chamada a confirm/alert/prompt nativos (deve ficar vazio: o app nao pode usa-los)
#   window.__confTitulos / __confBotoes  titulo e rotulo do botao de confirmar de cada modal (para asserts)
# Os nativos continuam substituidos por stubs que registram em __nativos e devolvem true/''.
PRE_DIALOGOS = """(()=>{
  if (window.__dialogosPre) return; window.__dialogosPre = true;
  window.__confirms = []; window.__confTitulos = []; window.__confBotoes = []; window.__nativos = []; window.__conf = true; window.__confAuto = true;
  window.confirm = m => { window.__nativos.push(['confirm', String(m)]); return true; };
  window.alert = m => { window.__nativos.push(['alert', String(m)]); };
  window.prompt = m => { window.__nativos.push(['prompt', String(m)]); return ''; };
  const tratar = () => {
    if (!window.__confAuto) return;
    const d = document.getElementById('dlgConfirm'); if (!d || !d.open) return;
    const m = d.querySelector('.dlg-confirm-msg'); if (!m || m.__tratado) return; m.__tratado = true;
    window.__confirms.push(m.textContent);
    window.__confTitulos.push((d.querySelector('#dlgConfirmTitle') || {}).textContent || '');
    window.__confBotoes.push((d.querySelector('[data-confirm-act=ok]') || {}).textContent || '');
    const b = d.querySelector('[data-confirm-act=' + (window.__conf ? 'ok' : 'cancel') + ']'); if (b) b.click();
  };
  new MutationObserver(tratar).observe(document, {subtree: true, childList: true, attributes: true, attributeFilter: ['open']});
})();"""
# Marca o primeiro acesso como feito (meta do app) para nao cobrir a tela dos testes que partem de base vazia.
# Os testes de primeiro acesso usam PRE_DIALOGOS sozinho.
PRE_SEM_ONBOARDING = """(()=>{ try { if (location.protocol === 'http:' && !localStorage.getItem('zion-agenda.meta')) localStorage.setItem('zion-agenda.meta', '{"onboardingFeito":true}'); } catch (e) {} })();"""
PRE_PADRAO = PRE_DIALOGOS + PRE_SEM_ONBOARDING


async def dialogos(p, confirmar=True, onboarding=False):
    """Instala o respondedor de dlgConfirmar (e os stubs dos nativos) nesta aba, para esta e para as proximas paginas.
    confirmar=False responde "Cancelar". onboarding=True NAO marca o primeiro acesso como feito (testes de primeiro acesso)."""
    src = PRE_DIALOGOS if onboarding else PRE_PADRAO
    await p.cmd('Page.addScriptToEvaluateOnNewDocument', source=src + f"window.__conf={'true' if confirmar else 'false'};")
    try:
        await p.js(src + f"window.__conf={'true' if confirmar else 'false'};")
    except RuntimeError:
        pass


async def responder(p, confirmar):
    """Muda a resposta automatica do modal daqui para frente e zera o registro. confirmar=False = Cancelar."""
    await p.js(f"window.__conf={'true' if confirmar else 'false'};window.__confirms.length=0;window.__confTitulos.length=0;window.__confBotoes.length=0")


async def nativos(p):
    """Chamadas a confirm/alert/prompt nativos desde que o script entrou (esperado: [])."""
    return await p.js("window.__nativos || []")


async def concluir_codigo_rec(p, conferir=True):
    """SPEC-002: apos submeter PIN novo, conclui a tela do codigo de 8 palavras (#recScr). Devolve as 8 palavras."""
    await p.esperar("document.querySelector('#recScr .rec-palavras')", 10)
    palavras = await p.js("[...document.querySelectorAll('#recScr .rec-palavras li')].map(l=>l.textContent.trim())")
    if not conferir:
        await p.clicar('#recScr [data-act=rec-depois]')
        await p.esperar("!document.querySelector('#recScr')", 15)
        return palavras
    await p.clicar('#recScr [data-act=rec-conferir]')
    await p.esperar("document.querySelector('#recScr [data-form=rec-conferir]')", 10)
    await p.js(f"""(()=>{{
      const ps={json.dumps(palavras)};
      document.querySelectorAll('#recScr [data-form=rec-conferir] .field').forEach((f)=>{{
        const m=f.querySelector('label').textContent.match(/(\\d+)/);
        const inp=f.querySelector('input');
        if(m&&inp) inp.value=ps[parseInt(m[1],10)-1];
      }});
    }})()""")
    await p.clicar('#recScr [data-form=rec-conferir] button[type=submit]')
    await p.esperar("!document.querySelector('#recScr')", 20)
    return palavras


async def primeiro_acesso(p, estabelecimento='Studio Teste', usuario='Fabiane', pin=None, pular_pin=False):
    """Percorre o primeiro acesso guiado ja aberto (#onbScr). pin='123456' cria PIN; pular_pin=True usa 'Configurar depois'."""
    await p.esperar("document.querySelector('#onbScr [data-form=onb-usuario]')", 15)
    await p.preencher('#onbEst', estabelecimento)
    await p.preencher('#onbUsr', usuario)
    await p.clicar('#onbScr [data-form=onb-usuario] button[type=submit]')
    await p.esperar("document.querySelector('#onbScr [data-form=onb-pin]')", 10)
    if pin:
        await p.preencher('#onbPin', pin)
        await p.preencher('#onbPin2', pin)
        await p.js("(()=>{const c=document.querySelector('#onbScr [name=ativarBio]'); if(c) c.checked=false})()")
        await p.clicar('#onbScr [data-form=onb-pin] button[type=submit]')
        await concluir_codigo_rec(p, conferir=True)
    elif pular_pin:
        await p.clicar('#onbScr [data-act=onb-pular]')


async def criar_pin(p, pin='123456', pin2=None, bio=False, conferir=True):
    """Pela tela dedicada: #/pin/ativar (4 caixas) -> #/pin/novo (PIN e repeticao) -> codigo de 8 palavras. Devolve o texto do erro (vazio = ok)."""
    await p.ir('#/pin/ativar')
    await p.esperar("document.querySelector('[data-form=seg-ciente]')", 10)
    await p.js("document.querySelectorAll('[data-form=seg-ciente] [name=ciente]').forEach(c=>c.checked=true)")
    await p.clicar('[data-form=seg-ciente] button[type=submit]')
    await p.esperar("location.hash==='#/pin/novo' && document.querySelector('[data-form=seg-pin-novo]')", 10)
    await p.preencher('#pinNovo', pin)
    await p.preencher('#pinNovo2', pin if pin2 is None else pin2)
    await p.js(f"(()=>{{const c=document.querySelector('[data-form=seg-pin-novo] [name=ativarBio]'); if(c) c.checked={'true' if bio else 'false'}}})()")
    await p.clicar('[data-form=seg-pin-novo] button[type=submit]')
    await asyncio.sleep(0.5)
    err = await p.js("(document.querySelector('[data-form=seg-pin-novo] .err')||{}).textContent||''")
    if err:
        return err
    await concluir_codigo_rec(p, conferir=conferir)
    await asyncio.sleep(0.3)
    return ''


async def destravar(p, pin):
    """Digita o PIN na tela de bloqueio (#lockScr). Devolve o texto de erro (vazio = destravou)."""
    await p.esperar("document.querySelector('#lockPin')", 10)
    await p.preencher('#lockPin', pin)
    await p.clicar('#lockOk')
    await asyncio.sleep(0.6)
    return await p.js("(document.querySelector('#lockErr')||{}).textContent||''")


# ---------- relato ----------
RES = []          # (id, estado) estado: PASS | FAIL | XFAIL | XPASS
def T(i, t, ok, ob='', conhecido=''):
    """Registra um caso. conhecido='B-08' marca pendencia ja registrada no backlog: falha vira XFAIL (nao reprova a suite)."""
    ok = bool(ok)
    est = ('PASS' if ok else 'FAIL') if not conhecido else ('XPASS' if ok else 'XFAIL')
    RES.append((i, est))
    extra = '' if ok else f'  -> {ob}'
    nota = f' [pendencia conhecida {conhecido}]' if conhecido else ''
    print(f'[{est}] {i} {t}{nota}{extra}', flush=True)


async def ate(p, expr_async, timeout=20):
    """Espera por ESTADO uma expressao async (Promise). Pagina.esperar so serve para expressoes sincronas."""
    fim = time.time() + timeout
    while time.time() < fim:
        try:
            if await p.js(f"(async()=>!!(await ({expr_async})))()"):
                return True
        except RuntimeError:
            pass
        await asyncio.sleep(0.15)
    return False


def resumo():
    n = lambda e: sum(1 for _, s in RES if s == e)
    print(f"\nTOTAL {len(RES)} PASS {n('PASS')} FAIL {n('FAIL')} XFAIL {n('XFAIL')} XPASS {n('XPASS')}", flush=True)
    return n('FAIL')


class Pagina:
    """Sessão CDP de uma aba. Se o WebSocket cair (ConnectionClosedError do Chrome), reconecta à mesma aba e repete o comando."""
    TENTATIVAS = 3

    def __init__(self, ws, alvo=None, viewport=None):
        self.ws, self.alvo, self.viewport = ws, alvo, viewport
        self.n, self.pend, self.eventos, self.erros, self.reconexoes = 0, {}, [], [], 0
        self.leitor = asyncio.create_task(self.ler())

    async def ler(self):
        try:
            await self._ler()
        except ConnectionClosed:
            pass
        finally:
            for fut in self.pend.values():  # quem esperava resposta descobre na hora, sem esperar o timeout
                if not fut.done():
                    fut.set_exception(ConnectionError('WebSocket do Chrome fechou'))
            self.pend.clear()

    async def _ler(self):
        async for raw in self.ws:
            m = json.loads(raw)
            if 'id' in m and m['id'] in self.pend:
                self.pend.pop(m['id']).set_result(m)
            elif m.get('method') == 'Runtime.exceptionThrown':
                self.erros.append(m['params']['exceptionDetails'].get('exception', {}).get('description') or m['params']['exceptionDetails'].get('text'))
            elif m.get('method') == 'Runtime.consoleAPICalled' and m['params']['type'] in ('error', 'warning'):
                self.erros.append(' '.join(str(a.get('value', a.get('description', ''))) for a in m['params']['args']))
            elif m.get('method') == 'Log.entryAdded' and m['params']['entry']['level'] == 'error':
                self.erros.append(m['params']['entry']['text'])

    async def _habilitar(self):
        for d in ('Page.enable', 'Runtime.enable', 'Log.enable'):
            await self._enviar(d, {})
        # ponte e2e (SPEC-001 etapa 12): fora do produto; o src/program.js espera esta funcao antes do boot (ZA-SEC-03)
        await self._enviar('Page.addScriptToEvaluateOnNewDocument', {'source': "window.__zionAntesDoBoot=()=>import(new URL('testes/ponte-e2e.js',document.baseURI).href).then(m=>m.instalar());"})
        if self.viewport:
            await self._enviar('Emulation.setDeviceMetricsOverride', self.viewport)

    async def _enviar(self, method, params):
        self.n += 1
        fut = asyncio.get_running_loop().create_future()
        self.pend[self.n] = fut
        await self.ws.send(json.dumps({'id': self.n, 'method': method, 'params': params}))
        r = await asyncio.wait_for(fut, 60)
        if 'error' in r:
            raise RuntimeError(f'{method}: {r["error"]}')
        return r.get('result', {})

    async def reconectar(self):
        assert self.alvo, 'sem id da aba para reconectar'
        self.reconexoes += 1
        print(f'  [infra] WebSocket caiu; reconectando à aba {self.alvo[:8]} (#{self.reconexoes})', flush=True)
        for t in range(10):
            try:
                abas = json.loads(urllib.request.urlopen(f'http://127.0.0.1:{PORTA_CDP}/json/list', timeout=5).read())
                info = next((a for a in abas if a['id'] == self.alvo), None)
                assert info, 'a aba não existe mais (Chrome reiniciou ou a aba travou)'
                self.ws = await websockets.connect(info['webSocketDebuggerUrl'], max_size=50_000_000)
                self.leitor = asyncio.create_task(self.ler())
                await self._habilitar()
                return
            except AssertionError:
                raise
            except Exception:  # noqa: BLE001
                await asyncio.sleep(0.3 * (t + 1))
        raise ConnectionError('não consegui reconectar ao Chrome')

    async def cmd(self, method, **params):
        if method == 'Emulation.setDeviceMetricsOverride':
            self.viewport = params  # reconexão restaura o tamanho de tela atual
        for tentativa in range(self.TENTATIVAS):
            try:
                if self.ws.close_code is not None:
                    await self.reconectar()
                return await self._enviar(method, params)
            except (ConnectionClosed, ConnectionError):
                if tentativa == self.TENTATIVAS - 1:
                    raise
                await self.reconectar()

    async def js(self, expr):
        r = await self.cmd('Runtime.evaluate', expression=expr, awaitPromise=True, returnByValue=True)
        if 'exceptionDetails' in r:
            raise RuntimeError(r['exceptionDetails'].get('exception', {}).get('description') or r['exceptionDetails'])
        return r['result'].get('value')

    async def esperar(self, expr, timeout=30):
        fim = time.time() + timeout
        while time.time() < fim:
            try:
                if await self.js(f"!!({expr})"):
                    return
            except RuntimeError:
                pass
            await asyncio.sleep(0.15)
        tela = await self.js("document.body.innerText.slice(0, 400)")
        raise AssertionError(f'tempo esgotado esperando: {expr}\n  tela: {tela!r}\n  erros: {self.erros}')

    async def ir(self, rota):
        """Navega por hash e espera o estado: rota aplicada e dois quadros renderizados (em vez de sleep fixo)."""
        await self.js(f"location.hash = {json.dumps(rota)}")
        await self.esperar(f"location.hash === {json.dumps(rota)}")
        await self.js("new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))")

    async def clicar(self, seletor, texto=None):
        alvo = f"[...document.querySelectorAll({json.dumps(seletor)})].find(e => {json.dumps(texto)} === null || e.textContent.includes({json.dumps(texto)}))"
        ok = await self.js(f"(() => {{ const e = {alvo}; if (!e) return false; e.click(); return true; }})()")
        assert ok, f'não achei para clicar: {seletor} {texto or ""}'

    async def tocar(self, seletor):
        # Clique "de verdade" (evento confiável do navegador): necessário para gestos como pedir a biometria.
        r = await self.js(f"(() => {{ const e = document.querySelector({json.dumps(seletor)}); if (!e) return null; const b = e.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; }})()")
        assert r, f'não achei para tocar: {seletor}'
        for t in ('mousePressed', 'mouseReleased'):
            await self.cmd('Input.dispatchMouseEvent', type=t, x=r[0], y=r[1], button='left', clickCount=1)

    async def preencher(self, seletor, valor, i=0):
        ok = await self.js(f"""(() => {{ const e = document.querySelectorAll({json.dumps(seletor)})[{i}]; if (!e) return false;
            e.focus(); e.value = {json.dumps(valor)}; e.dispatchEvent(new Event('input', {{bubbles: true}})); e.dispatchEvent(new Event('change', {{bubbles: true}})); return true; }})()""")
        assert ok, f'campo não encontrado: {seletor}[{i}]'

    async def teclar(self, texto):
        for ch in texto:
            await self.cmd('Input.dispatchKeyEvent', type='keyDown', key=ch, text=ch)
            await self.cmd('Input.dispatchKeyEvent', type='keyUp', key=ch)

    async def foto(self, nome):
        r = await self.cmd('Page.captureScreenshot', format='png')
        OUT.mkdir(parents=True, exist_ok=True)
        (OUT / nome).write_bytes(base64.b64decode(r['data']))


def abrir_aba(url):
    req = urllib.request.Request(f'http://127.0.0.1:{PORTA_CDP}/json/new?{url}', method='PUT')
    return json.loads(urllib.request.urlopen(req).read())


async def conectar(info, largura=390, altura=844, mobile=None):
    ws = await websockets.connect(info['webSocketDebuggerUrl'], max_size=50_000_000)
    mobile = largura < 600 if mobile is None else mobile
    p = Pagina(ws, info['id'], dict(width=largura, height=altura, deviceScaleFactor=1, mobile=mobile))
    await p._habilitar()
    return p

