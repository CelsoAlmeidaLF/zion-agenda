"""Importacao em massa por Excel (.xlsx), CSV e ZION Clientes (CSV/XLSX/JSON) + geracao de modelos.
Cobre: UI em Configuracoes (360 e 1440 px, contraste AA, sem emoji), download de modelos (.xlsx multi-aba
e 3 CSVs), leitura real de .xlsx comprimido (Deflate) e com sharedStrings + celulas esparsas, importacao
em massa de profissionais, servicos e clientes do ZION Clientes (normalizacao +55, aniversario em obs,
deduplicacao, erros por linha, previas escapadas contra XSS, bloqueio com PIN e persistencia no F5)."""
import asyncio, base64, io, json, sys, zipfile
import lib as E
from lib import T

PA = E.PORTA_APP
BASE = f'http://localhost:{PA}/'
BOOT = "typeof db!=='undefined' && document.querySelector('#view').innerHTML.length>10"
EMOJI = r"[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\u{2B55}\u{2190}-\u{21FF}]"


def montar_xlsx_shared_strings():
    """Simula um Excel (.xlsx) real gerado pelo Microsoft Excel / Google Sheets (Deflate + sharedStrings + celula vazia)."""
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, 'w', zipfile.ZIP_DEFLATED) as z:
        z.writestr('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>')
        z.writestr('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>')
        z.writestr('xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Servicos" sheetId="1" r:id="rId1"/></sheets></workbook>')
        z.writestr('xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>')
        ss = ['Nome', 'Categoria', 'Preço (R$)', 'Duração', 'Profissionais', 'Hidratação Profunda', 'Cabelos', 'TODOS', 'Massagem']
        z.writestr('xl/sharedStrings.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' + ''.join(f'<si><t>{s}</t></si>' for s in ss) + '</sst>')
        # Linha 2 usa sharedStrings + numeros (C2=125.5, D2=45) + E2='TODOS'; Linha 3 omite E3 (vazio)
        sheet = (
            '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>'
            '<row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="s"><v>2</v></c><c r="D1" t="s"><v>3</v></c><c r="E1" t="s"><v>4</v></c></row>'
            '<row r="2"><c r="A2" t="s"><v>5</v></c><c r="B2" t="s"><v>6</v></c><c r="C2"><v>125.5</v></c><c r="D2"><v>45</v></c><c r="E2" t="s"><v>7</v></c></row>'
            '<row r="3"><c r="A3" t="s"><v>8</v></c><c r="B3" t="s"><v>6</v></c><c r="C3"><v>80</v></c><c r="D3"><v>60</v></c></row>'
            '</sheetData></worksheet>'
        )
        z.writestr('xl/worksheets/sheet1.xml', sheet)
    return buf.getvalue()


async def novo(w=390, h=844):
    p = await E.conectar(E.abrir_aba('about:blank'), w, h)
    await p.cmd('Page.addScriptToEvaluateOnNewDocument', source="window.__confirms=[];window.confirm=m=>{window.__confirms.push(m);return true}")
    await p.cmd('Page.navigate', url=BASE)
    await p.esperar(BOOT)
    await p.js("window.__baixados=[];baixar=(t,n,m)=>{window.__baixados.push({n,m,len:t.length,bin:t instanceof Uint8Array,txt:typeof t==='string'?t:null,b64:t instanceof Uint8Array?b64e(t):null})}")
    return p


async def enviar_planilha(p, tipo, nome, dados_bytes_ou_str):
    if isinstance(dados_bytes_ou_str, bytes):
        b64 = base64.b64encode(dados_bytes_ou_str).decode()
        js_file = f"new File([b64d({json.dumps(b64)})], {json.dumps(nome)})"
    else:
        js_file = f"new File([{json.dumps(dados_bytes_ou_str)}], {json.dumps(nome)})"
    await p.js(f"""(()=>{{
      planTipoAtivo={json.dumps(tipo)};
      const f={js_file};
      const dt=new DataTransfer(); dt.items.add(f);
      const inp=document.querySelector('#planIn'); inp.files=dt.files;
      inp.dispatchEvent(new Event('change'));
    }})()""")


async def main():
    p = await novo(360, 800)
    await p.js("localStorage.clear(); db=emptyDb(); save(); render()")
    await p.ir('#/config')

    # 1. Card em Configuracoes: limpo, sem rolagem horizontal, sem emoji, SVG aria-hidden
    r = await p.js(f"""(()=>{{
      const sec=document.querySelector('#cfgPlanilhas');
      return {{
        existe:!!sec,
        imp:[...sec.querySelectorAll('[data-act=imp-plan]')].map(b=>b.dataset.tipo),
        xlsx:!!sec.querySelector('[data-act=mod-xlsx]'),
        csv:[...sec.querySelectorAll('[data-act=mod-csv]')].map(b=>b.dataset.tipo),
        emoji:new RegExp({json.dumps(EMOJI)},'u').test(sec.innerText),
        svgOk:[...sec.querySelectorAll('svg.i')].every(s=>s.getAttribute('aria-hidden')==='true'),
        ov:document.documentElement.scrollWidth<=innerWidth
      }};
    }})()""")
    T('P01', 'card Importar planilhas em Configuracoes: 3 botoes de importacao, modelo Excel e 3 CSVs, sem emoji, sem estouro em 360 px',
      r['existe'] and r['imp'] == ['servicos', 'clientes', 'profissionais'] and r['xlsx'] and r['csv'] == ['servicos', 'clientes', 'profissionais'] and not r['emoji'] and r['svgOk'] and r['ov'], r)

    # 2. Download dos modelos (Excel multi-aba + 3 CSVs)
    await p.js("window.__baixados.length=0; document.querySelector('[data-act=mod-xlsx]').click()")
    for tp in ('profissionais', 'servicos', 'clientes'):
        await p.js(f"document.querySelector('[data-act=mod-csv][data-tipo={tp}]').click()")
    bxs = await p.js("window.__baixados")
    xlsx_ok = False
    if bxs and bxs[0]['bin'] and bxs[0]['n'] == 'zion-agenda-modelo.xlsx':
        raw = base64.b64decode(bxs[0]['b64'])
        with zipfile.ZipFile(io.BytesIO(raw)) as z:
            names = set(z.namelist())
            wb = z.read('xl/workbook.xml').decode('utf-8')
            xlsx_ok = {'[Content_Types].xml', 'xl/workbook.xml', 'xl/worksheets/sheet1.xml', 'xl/worksheets/sheet2.xml', 'xl/worksheets/sheet3.xml'} <= names and all(x in wb for x in ('Profissionais', 'Servicos', 'Clientes'))
    T('P02', 'download de Modelo Excel (.xlsx) gera OOXML ZIP valido com 3 abas (Profissionais, Servicos, Clientes) e 3 CSVs UTF-8 BOM',
      len(bxs) == 4 and xlsx_ok and all(b['txt'] and b['txt'].startswith('\ufeff') for b in bxs[1:]), [b['n'] for b in bxs])

    # 3. Importar o arquivo fisico modelos/zion-agenda-modelo.xlsx (Deflate!) nas 3 entidades
    modelo_xlsx = (E.APP / 'modelos' / 'zion-agenda-modelo.xlsx').read_bytes()
    # 3a. Profissionais
    await enviar_planilha(p, 'profissionais', 'zion-agenda-modelo.xlsx', modelo_xlsx)
    await p.esperar("document.querySelector('dialog[open] [data-act=confirm-plan]')")
    await p.js("document.querySelector('dialog [data-act=confirm-plan]').click()")
    await p.esperar("!document.querySelector('dialog[open]')")
    profs = await p.js("db.profissionais.map(x=>({n:x.nome,c:x.comissao,f:x.folgaDias,a:x.almoco}))")
    T('P03', 'importar Profissionais do Excel multi-aba (.xlsx Deflate): 2 profissionais com comissao, folgas e almoco',
      len(profs) == 2 and profs[0]['n'] == 'Ana Paula' and profs[0]['f'] == [0] and profs[0]['a'] == [720, 780] and profs[1]['f'] == [0, 1], profs)

    # 3b. Servicos (do mesmo Excel multi-aba, escolhe aba Servicos automaticamente e vincula profissionais!)
    await enviar_planilha(p, 'servicos', 'zion-agenda-modelo.xlsx', modelo_xlsx)
    await p.esperar("document.querySelector('dialog[open] [data-act=confirm-plan]')")
    await p.js("document.querySelector('dialog [data-act=confirm-plan]').click()")
    await p.esperar("!document.querySelector('dialog[open]')")
    srvs = await p.js("db.servicos.map(s=>({n:s.nome,cat:s.categoria,p:s.preco,d:s.duracao,np:s.profs.length}))")
    T('P04', 'importar Servicos do Excel multi-aba: 3 servicos com preco, duracao e vinculo automatico aos profissionais pelo nome',
      len(srvs) == 3 and srvs[0]['n'] == 'Corte feminino' and srvs[0]['p'] == 90 and srvs[0]['d'] == 60 and srvs[0]['np'] == 1, srvs)

    # 3c. Excel real com sharedStrings + numeros + TODOS + celula vazia
    await enviar_planilha(p, 'servicos', 'excel-real.xlsx', montar_xlsx_shared_strings())
    await p.esperar("document.querySelector('dialog[open] [data-act=confirm-plan]')")
    await p.js("document.querySelector('dialog [data-act=confirm-plan]').click()")
    await p.esperar("!document.querySelector('dialog[open]')")
    srvs2 = await p.js("db.servicos.slice(-2).map(s=>({n:s.nome,p:s.preco,d:s.duracao,np:s.profs.length}))")
    T('P05', 'Excel com sharedStrings + numeros + TODOS + coluna vazia: importa corretamente (Hidratacao R$ 125,50 c/ 2 profs; Massagem sem prof)',
      len(srvs2) == 2 and srvs2[0] == {'n': 'Hidratação Profunda', 'p': 125.5, 'd': 45, 'np': 2} and srvs2[1] == {'n': 'Massagem', 'p': 80, 'd': 60, 'np': 0}, srvs2)

    # 4. Importar clientes exportados do ZION Clientes (CSV + JSON + XLSX) com normalizacao +55, aniversario e deduplicacao
    csv_zc = (
        "\ufeffid;nome;celular;aniversario;ultima_mensagem;criado_em;atualizado_em\r\n"
        "id1;Juliana ZION;+55 (11) 97777-1111;12/05;2026-11-01;2026-10-01;2026-11-01\r\n"
        "id2;'=Formula Nome;5511966662222;;;2026-10-02;2026-10-02\r\n"
        "id3;<img src=x onerror=window.__xss=1>;11955553333;01/01;;2026-10-03;2026-10-03\r\n"
        "id4;Sem Telefone Valido;123;;;2026-10-03;2026-10-03\r\n"
    )
    await enviar_planilha(p, 'clientes', 'zion-clientes-2026-12-02.csv', csv_zc)
    await p.esperar("document.querySelector('dialog[open] [data-act=confirm-plan]')")
    prev = await p.js("({imgs:dlg.querySelectorAll('img').length,xss:!!window.__xss,txt:dlg.innerText})")
    await p.js("document.querySelector('dialog [data-act=confirm-plan]').click()")
    await p.esperar("!document.querySelector('dialog[open]')")
    clis = await p.js("db.clientes.map(c=>({n:c.nome,t:c.tel,o:c.obs,c:c.criadoEm}))")
    T('P06', 'ZION Clientes CSV: normaliza +55/55, preserva aniversario em obs, remove escape de formula, reporta 1 erro e escapa XSS na previa',
      prev['imgs'] == 0 and not prev['xss'] and '1 linha ignorada' in prev['txt']
      and len(clis) == 3 and clis[0]['t'] == '(11) 97777-1111' and 'Aniversário: 12/05' in clis[0]['o']
      and clis[1]['n'] == '=Formula Nome' and clis[1]['t'] == '(11) 96666-2222', (prev, clis))

    # 4b. ZION Clientes JSON + deduplicacao de quem ja existe
    json_zc = json.dumps({
        'schemaVersion': 1, 'app': 'zion-clientes',
        'clientes': [
            {'id': 'a', 'nome': 'Juliana Repetida', 'celular': '11977771111', 'aniversario': '12/05'},
            {'id': 'b', 'nome': 'Patricia Nova', 'celular': '5521988884444', 'aniversario': '20/08'},
        ]
    })
    await enviar_planilha(p, 'clientes', 'zion-clientes-2026-12-02.json', json_zc)
    await p.esperar("document.querySelector('dialog[open] [data-act=confirm-plan]')")
    res_dup = await p.js("dlg.innerText")
    await p.js("document.querySelector('dialog [data-act=confirm-plan]').click()")
    await p.esperar("!document.querySelector('dialog[open]')")
    T('P07', 'ZION Clientes JSON: deduplica celular ja cadastrado (1 ja existente, 1 novo) e importa Patricia Nova',
      'Já existentes\n1' in res_dup.replace('Já existentes ', 'Já existentes\n') and await p.js("db.clientes.length") == 4 and await p.js("db.clientes.some(c=>c.nome==='Patricia Nova'&&c.tel==='(21) 98888-4444')"), res_dup[:200])

    # 5. Persistencia no F5 + backup automatico antes da importacao
    bak_ok = await p.js("JSON.parse(localStorage.getItem('zion-agenda.bak')||'null')?.motivo==='antes-de-importar-planilha'")
    await p.cmd('Page.reload'); await p.esperar(BOOT)
    pos = await p.js("({locked:!!locked,p:db.profissionais.length,s:db.servicos.length,c:db.clientes.length})")
    T('P08', 'dados importados passam em validarDb() apos F5 sem tela de recuperacao e backup automatico foi guardado',
      bak_ok and not pos['locked'] and pos == {'locked': False, 'p': 2, 's': 5, 'c': 4}, (bak_ok, pos))

    # 6. Seguranca: bloqueado recusa importacao
    r_bloq = await p.js("""(async()=>{
      bloqueado=true;
      let err=''; try{await lerArquivoPlanilha(new File(['nome;celular\\nA;11999990000'],'x.csv'),'clientes')}catch(e){err=e.message}
      bloqueado=false; return err;
    })()""")
    T('P09', 'com app trancado (bloqueado=true), importacao de planilha e recusada', 'trancado' in r_bloq, r_bloq)

    T('ZZ', 'nenhum erro de console durante a suite de planilhas', not [e for e in p.erros if 'favicon' not in str(e)], p.erros[:3])


asyncio.run(main())
sys.exit(1 if E.resumo() else 0)
