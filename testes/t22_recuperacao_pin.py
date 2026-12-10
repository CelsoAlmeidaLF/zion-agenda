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

    # 4. Recuperar pelo HASH SHA-256 das 8 palavras (sem digitar as palavras)
    hash2 = await p.js(f"""(async()=>{{
      const buf = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode({json.dumps(' '.join(palavras2))})));
      return Array.from(buf, b=>b.toString(16).padStart(2,'0')).join('').toUpperCase();
    }})()""")
    await p.cmd('Page.reload')
    await p.esperar(LOCK, 15)
    await p.clicar('[data-act=seg-esqueci]')
    await p.esperar("document.querySelector('dialog[open] [data-act=rec-codigo-abrir]')", 10)
    await p.clicar('dialog[open] [data-act=rec-codigo-abrir]')
    await p.esperar("document.querySelector('#recScr [data-form=rec-codigo]')", 10)
    await p.js(f"document.querySelector('#recCodigo').value={json.dumps('SHA-256: ' + hash2[:32] + '  ' + hash2[32:])}")
    await p.clicar('#recScr [data-form=rec-codigo] button[type=submit]')
    await p.esperar("document.querySelector('#recScr [data-form=rec-pin]')", 15)
    T('R09', 'Hash SHA-256 das 8 palavras abre a tela de redefinir PIN', True)
    PIN_3 = '592846'
    await p.preencher('#recPin', PIN_3)
    await p.preencher('#recPin2', PIN_3)
    await p.clicar('#recScr [data-form=rec-pin] button[type=submit]')
    await p.esperar("document.querySelector('#recScr #recQrBox svg') && document.querySelector('#recHashVal')?.textContent?.length===64", 10)
    # Captura PDF e SVG do QR Code deste novo codigo (palavras3)
    arquivos_rec = await p.js("""(async()=>{
      const origUrl = URL.createObjectURL, origClick = HTMLAnchorElement.prototype.click;
      const blobs = [];
      URL.createObjectURL = (b) => { blobs.push(b); return 'blob:cap-' + blobs.length; };
      HTMLAnchorElement.prototype.click = function() {};
      try {
        document.querySelector('#recScr [data-act=rec-pdf]').click();
        for (let i=0; i<30 && blobs.length<1; i++) await new Promise(r=>setTimeout(r, 40));
        document.querySelector('#recScr [data-act=rec-qr]').click();
        for (let i=0; i<30 && blobs.length<2; i++) await new Promise(r=>setTimeout(r, 40));
      } finally { URL.createObjectURL = origUrl; HTMLAnchorElement.prototype.click = origClick; }
      const pdfB64 = btoa(String.fromCharCode(...new Uint8Array(await blobs[0].arrayBuffer())));
      const svgTxt = await blobs[1].text();
      return {pdfB64, svgTxt, temQrTela: !!document.querySelector('#recQrBox svg path')};
    })()""")
    T('R10', 'tela exibe QR Code vetorial + Hash SHA-256 e permite baixar PDF e QR (.svg)',
      arquivos_rec['temQrTela'] and 'data-qr-payload="ZIONREC1:' in arquivos_rec['svgTxt'], arquivos_rec['temQrTela'])
    palavras3 = await E.concluir_codigo_rec(p, conferir=True)
    await p.esperar("!document.querySelector('#lockScr')", 20)

    # 5. Recuperar importando o QR Code (.svg)
    await p.cmd('Page.reload')
    await p.esperar(LOCK, 15)
    await p.clicar('[data-act=seg-esqueci]')
    await p.esperar("document.querySelector('dialog[open] [data-act=rec-codigo-abrir]')", 10)
    await p.clicar('dialog[open] [data-act=rec-codigo-abrir]')
    await p.esperar("document.querySelector('#recScr [data-form=rec-codigo]')", 10)
    await p.js(f"""(()=>{{
      const dt = new DataTransfer();
      dt.items.add(new File([{json.dumps(arquivos_rec['svgTxt'])}], 'qrcode.svg', {{type:'image/svg+xml'}}));
      const inp = document.querySelector('#recFileIn');
      inp.files = dt.files;
      inp.dispatchEvent(new Event('change', {{bubbles:true}}));
    }})()""")
    await p.esperar("document.querySelector('#recScr [data-form=rec-pin]')", 15)
    T('R11', 'importar arquivo QR Code (.svg) valida a chave e abre tela de novo PIN', True)
    PIN_4 = '847291'
    await p.preencher('#recPin', PIN_4)
    await p.preencher('#recPin2', PIN_4)
    await p.clicar('#recScr [data-form=rec-pin] button[type=submit]')
    await p.esperar("document.querySelector('#recScr [data-act=rec-pdf]')", 10)
    pdf4_b64 = await p.js("""(async()=>{
      const origUrl = URL.createObjectURL, origClick = HTMLAnchorElement.prototype.click;
      let b0 = null;
      URL.createObjectURL = (b) => { b0 = b; return 'blob:pdf4'; };
      HTMLAnchorElement.prototype.click = function() {};
      try {
        document.querySelector('#recScr [data-act=rec-pdf]').click();
        for (let i=0; i<30 && !b0; i++) await new Promise(r=>setTimeout(r, 40));
      } finally { URL.createObjectURL = origUrl; HTMLAnchorElement.prototype.click = origClick; }
      return btoa(String.fromCharCode(...new Uint8Array(await b0.arrayBuffer())));
    })()""")
    await E.concluir_codigo_rec(p, conferir=True)
    await p.esperar("!document.querySelector('#lockScr')", 20)

    # 6. Recuperar importando diretamente o PDF gerado (.pdf)
    await p.cmd('Page.reload')
    await p.esperar(LOCK, 15)
    await p.clicar('[data-act=seg-esqueci]')
    await p.esperar("document.querySelector('dialog[open] [data-act=rec-codigo-abrir]')", 10)
    await p.clicar('dialog[open] [data-act=rec-codigo-abrir]')
    await p.esperar("document.querySelector('#recScr [data-form=rec-codigo]')", 10)
    await p.js(f"""(()=>{{
      const bin = Uint8Array.from(atob({json.dumps(pdf4_b64)}), c => c.charCodeAt(0));
      const dt = new DataTransfer();
      dt.items.add(new File([bin], 'recuperacao.pdf', {{type:'application/pdf'}}));
      const inp = document.querySelector('#recFileIn');
      inp.files = dt.files;
      inp.dispatchEvent(new Event('change', {{bubbles:true}}));
    }})()""")
    await p.esperar("document.querySelector('#recScr [data-form=rec-pin]')", 15)
    T('R12', 'importar diretamente o PDF gerado (.pdf) extrai a chave e abre tela de novo PIN', True)
    PIN_5 = '918273'
    await p.preencher('#recPin', PIN_5)
    await p.preencher('#recPin2', PIN_5)
    await p.clicar('#recScr [data-form=rec-pin] button[type=submit]')
    await E.concluir_codigo_rec(p, conferir=True)
    await p.esperar("!document.querySelector('#lockScr')", 20)

    # 7. F5 / Page.reload mantem exatamente a tela e o filtro onde o usuario estava
    await p.ir('#/caixa')
    await p.esperar("document.querySelector('[data-act=caixa-filtro][data-k=entrada]')", 10)
    await p.clicar('[data-act=caixa-filtro][data-k=entrada]')
    await p.cmd('Page.reload')
    await p.esperar(LOCK, 15)
    await E.destravar(p, PIN_5)
    est_reload = await p.js("({rota:route.name, hash:location.hash, pressed:document.querySelector('[data-act=caixa-filtro][data-k=entrada]')?.getAttribute('aria-pressed')})")
    T('R13', 'atualizar a pagina (F5) preserva exatamente a tela ativa e o filtro selecionado',
      est_reload['rota'] == 'caixa' and est_reload['pressed'] == 'true', est_reload)

    T('R08', 'nenhum alert/confirm/prompt nativo durante todo o fluxo de recuperacao', await E.nativos(p) == [], await E.nativos(p))
    sys.exit(E.resumo())


if __name__ == '__main__':
    asyncio.run(main())
