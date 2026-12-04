"""t22: E2E da SPEC-002 — Recuperacao do PIN por codigo de 8 palavras (sem perder dados)."""
import asyncio, json, sys
import lib as E
from lib import T, BASE

PIN_1 = '482917'
PIN_2 = '739164'
BOOT = "typeof db!=='undefined' && document.querySelector('#view').innerHTML.length>10"
LOCK = "document.querySelector('#lockScr') && document.querySelector('#lockPin')"


async def main():
    p = await E.conectar(E.abrir_aba('about:blank'), 390, 844)
    await p.cmd('Page.addScriptToEvaluateOnNewDocument', source=E.PRE_PADRAO)
    await p.cmd('Page.navigate', url=BASE)
    await p.esperar(BOOT)
    await p.js("(()=>{localStorage.clear();const d=emptyDb();d.config.usuario='Fabiane';d.config.estabelecimento='Studio ZION';d.clientes.push({id:'c1',nome:'Cliente VIP',tel:'11999998888',obs:'',criadoEm:today(),aniversario:''});localStorage.setItem('zion-agenda.v1',JSON.stringify(Object.assign(d,{rev:1})));return 1})()")
    await p.cmd('Page.reload')
    await p.esperar(BOOT, 15)

    # 1. Criar PIN + verificar tela do codigo de 8 palavras (sem copiar/compartilhar, sem overflow, sem hash)
    await p.ir('#/pin/ativar')
    await p.esperar("document.querySelector('[data-form=seg-ciente]')", 10)
    await p.js("document.querySelectorAll('[data-form=seg-ciente] [name=ciente]').forEach(c=>c.checked=true)")
    await p.clicar('[data-form=seg-ciente] button[type=submit]')
    await p.esperar("location.hash==='#/pin/novo' && document.querySelector('[data-form=seg-pin-novo]')", 10)
    await p.preencher('#pinNovo', PIN_1)
    await p.preencher('#pinNovo2', PIN_1)
    await p.js("(()=>{const c=document.querySelector('[data-form=seg-pin-novo] [name=ativarBio]'); if(c) c.checked=false})()")
    await p.clicar('[data-form=seg-pin-novo] button[type=submit]')
    await p.esperar("document.querySelector('#recScr .rec-palavras')", 10)
    r = await p.js("""(()=>{
      const el=document.querySelector('#recScr'), ps=[...el.querySelectorAll('.rec-palavras li')].map(l=>l.textContent.trim());
      const txt=el.textContent.toLowerCase();
      return {n:ps.length, ps, copiar:txt.includes('copiar')||txt.includes('compartilhar'), ov:document.documentElement.scrollWidth<=innerWidth, hash:location.hash};
    })()""")
    T('R01', 'tela do codigo mostra 8 palavras numeradas, sem copiar/compartilhar, sem overflow em 390px e sem segredo no hash',
      r['n'] == 8 and not r['copiar'] and r['ov'] and all(w not in r['hash'] for w in r['ps']), r)
    palavras1 = r['ps']

    # R01b: Baixar PDF com as 8 palavras + hash SHA-256
    pdf = await p.js(f"""(async()=>{{
      const origUrl = URL.createObjectURL, origClick = HTMLAnchorElement.prototype.click;
      let blobCap = null, nomeCap = '';
      URL.createObjectURL = (b) => {{ blobCap = b; return 'blob:teste-pdf'; }};
      HTMLAnchorElement.prototype.click = function() {{ nomeCap = this.download || ''; }};
      try {{
        document.querySelector('#recScr [data-act=rec-pdf]').click();
        for (let i=0; i<40 && !blobCap; i++) await new Promise(r=>setTimeout(r, 50));
      }} finally {{ URL.createObjectURL = origUrl; HTMLAnchorElement.prototype.click = origClick; }}
      if (!blobCap) return {{ok:false}};
      const arr = new Uint8Array(await blobCap.arrayBuffer());
      const txt = new TextDecoder('latin1').decode(arr);
      const buf = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode({json.dumps(' '.join(palavras1))})));
      const hash = Array.from(buf, b=>b.toString(16).padStart(2,'0')).join('');
      return {{
        ok: blobCap.type==='application/pdf' && nomeCap.endsWith('.pdf') && txt.startsWith('%PDF-1.4') && txt.trimEnd().endsWith('%%EOF') && txt.includes(hash) && {json.dumps(palavras1)}.every(w=>txt.includes('('+w+')')),
        nome: nomeCap, mime: blobCap.type, temHash: txt.includes(hash), tam: arr.length
      }};
    }})()""")
    T('R01b', 'botao Baixar PDF gera PDF-1.4 valido contendo as 8 palavras e o hash SHA-256 da chave', pdf.get('ok'), pdf)

    # Conferir 3 posicoes
    await p.clicar('#recScr [data-act=rec-conferir]')
    await p.esperar("document.querySelector('#recScr [data-form=rec-conferir]')", 10)
    await p.js(f"""(()=>{{
      const ps={json.dumps(palavras1)};
      document.querySelectorAll('#recScr [data-form=rec-conferir] .field').forEach((f)=>{{
        const m=f.querySelector('label').textContent.match(/(\\d+)/);
        f.querySelector('input').value=ps[parseInt(m[1],10)-1];
      }});
    }})()""")
    await p.clicar('#recScr [data-form=rec-conferir] button[type=submit]')
    await p.esperar("!document.querySelector('#recScr') && segurancaAtiva()", 20)
    vaza = await p.js(f"Object.keys(localStorage).map(k=>localStorage.getItem(k)).join(' ').includes({json.dumps(' '.join(palavras1))})")
    T('R02', 'conferencia grava PIN e verificador em seg.rec; codigo em claro nunca vai ao localStorage',
      await p.js("!!localStorage.getItem('zion-agenda.seg.rec') && !!localStorage.getItem('zion-agenda.seg')") and not vaza, vaza)

    # 2. Trancar app e recuperar usando prefixo de 4 letras em maiusculas
    await p.cmd('Page.reload')
    await p.esperar(LOCK, 15)
    await p.clicar('[data-act=seg-esqueci]')
    await p.esperar("document.querySelector('dialog[open] [data-act=rec-codigo-abrir]')", 10)
    await p.clicar('dialog[open] [data-act=rec-codigo-abrir]')
    await p.esperar("document.querySelector('#recScr [data-form=rec-codigo]')", 10)
    pref4 = ' '.join(w[:4].upper() for w in palavras1)
    await p.js(f"document.querySelector('#recCodigo').value={json.dumps(pref4)}")
    await p.clicar('#recScr [data-form=rec-codigo] button[type=submit]')
    await p.esperar("document.querySelector('#recScr [data-form=rec-pin]')", 15)
    T('R03', 'codigo de 8 palavras (prefixo 4 letras maiusculas) abre a tela de definir PIN novo', True)

    await p.preencher('#recPin', PIN_2)
    await p.preencher('#recPin2', PIN_2)
    await p.clicar('#recScr [data-form=rec-pin] button[type=submit]')
    palavras2 = await E.concluir_codigo_rec(p, conferir=True)
    await p.esperar("!document.querySelector('#lockScr')", 20)
    r = await p.js("({cli:db.clientes.map(c=>c.nome),alerta:document.querySelector('#alertas')?.textContent||''})")
    T('R04', 'apos recuperar: app abre com dados preservados, novo codigo gerado e faixa "Foi voce?" visivel',
      r['cli'] == ['Cliente VIP'] and 'O PIN foi redefinido' in r['alerta'] and 'código de recuperação' in r['alerta'] and palavras2 != palavras1, r)

    await p.clicar('[data-act=rec-vista]')
    await asyncio.sleep(0.3)
    T('R05', 'clicar "Foi eu" dispensa a faixa de aviso de redefinicao',
      'O PIN foi redefinido' not in await p.js("document.querySelector('#alertas')?.textContent||''"))

    # 3. Recarregar: PIN velho falha, PIN novo abre
    await p.cmd('Page.reload')
    await p.esperar(LOCK, 15)
    e_velho = await E.destravar(p, PIN_1)
    T('R06', 'PIN antigo nao abre mais apos recuperacao', 'incorreto' in e_velho and await p.js("!!document.querySelector('#lockScr')"), e_velho)
    e_novo = await E.destravar(p, PIN_2)
    T('R07', 'PIN novo abre o app e mantem os dados intactos', e_novo == '' and not await p.js("!!document.querySelector('#lockScr')") and await p.js("db.clientes.length") == 1, e_novo)
    T('R08', 'nenhum alert/confirm/prompt nativo durante todo o fluxo de recuperacao', await E.nativos(p) == [], await E.nativos(p))
    sys.exit(E.resumo())


if __name__ == '__main__':
    asyncio.run(main())
