"""ZION Agenda v0.5.0 (parte 1): Configuracoes em secoes (Backup, Instalar o app, Privacidade e Seguranca, Sobre), lembrete de backup
configuravel, apagar todos os dados (backup + APAGAR + copia automatica), bloco reservado do bloqueio do app (sem implementacao),
esquema v5 e migracao v4 -> v5. Roda em 360 e 1440 px. A atualizacao real pelo SW esta em t5/t8/t11."""
import asyncio, json, sys
import lib as E
from lib import T
PA = E.PORTA_APP

async def novo(base, w=390, h=844):
    p = await E.conectar(E.abrir_aba('about:blank'), w, h)
    await p.cmd('Page.addScriptToEvaluateOnNewDocument', source="window.__confirms=[];window.confirm=m=>{window.__confirms.push(m);return true}")
    await p.cmd('Page.navigate', url=base)
    await p.esperar("typeof db!=='undefined' && document.querySelector('#view').innerHTML.length>10")
    return p

SETUP = """(()=>{db=emptyDb();
  db.profissionais.push({id:'p1',nome:'Ana',area:'Cabelos',cor:'#333333',anel:'#333333',bg:'#ffffff',comissao:40,atende:true,ativo:true,folgaDias:[],almoco:null});
  db.servicos.push({id:'s1',categoria:'A',nome:'Corte',preco:100,duracao:30,profs:['p1'],ativo:true});
  db.clientes.push({id:'c1',nome:'Cris',tel:'(11) 91111-2222',obs:'',criadoEm:today()});
  window.tenta=fn=>{const a=JSON.stringify(db);try{const r=fn();return {ok:true,r}}catch(e){return {ok:false,msg:e.message,igual:a===JSON.stringify(db)}}};
  window.__baixados=[];baixar=(t,n)=>{window.__baixados.push({n,t})};
  filtroProfs=null;deferredPrompt=null;save();return 1})()"""

# backup v4 (formato da 0.4.0) montado a partir do esquema atual, sem os campos novos da v5
V4 = """(()=>{const o=JSON.parse(JSON.stringify(db));o.v=4;delete o.config.lembreteBackupDias;delete o.config.seguranca;return o})()"""

CONTRASTE = """(()=>{const L=c=>{const [r,g,b]=c.match(/\\d+(\\.\\d+)?/g).slice(0,3).map(Number).map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*r+.7152*g+.0722*b};
  const cr=(a,b)=>{const x=L(a),y=L(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
  const fundo=e=>{while(e){const c=getComputedStyle(e).backgroundColor;if(!/rgba?\\(\\s*0,\\s*0,\\s*0,\\s*0\\)|transparent/.test(c))return c;e=e.parentElement}return 'rgb(255,255,255)'};
  const ruins=[];
  document.querySelectorAll('#view .card :is(p,span,small,dt,dd,li,label,b,h2,h3,button,a)').forEach(e=>{
    if(![...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()))return;
    const cs=getComputedStyle(e),r=cr(cs.color,fundo(e));if(r<4.5)ruins.push([e.textContent.trim().slice(0,30),+r.toFixed(2)])});
  return ruins})()"""

async def secoes(p):
    return await p.js("[...document.querySelectorAll('#view section.card h2')].map(h=>h.textContent.trim())")

async def abre_config(p):
    await p.ir('#/config'); await p.js("render()"); await asyncio.sleep(0.15)

async def submete(p, form='form[data-form]'):
    await p.js(f"document.querySelector('dialog {form}').requestSubmit()")

async def importa(p, obj_ou_txt):
    txt = obj_ou_txt if isinstance(obj_ou_txt, str) else json.dumps(obj_ou_txt)
    return await p.js(f"""(async()=>{{const f=new File([{json.dumps(txt)}],'b.json');const dt=new DataTransfer();dt.items.add(f);const i=document.querySelector('#fileIn');i.files=dt.files;i.dispatchEvent(new Event('change'));
      await new Promise(r=>setTimeout(r,500));return {{toast:document.querySelector('#toast').textContent,v:db.v,cli:db.clientes.length,lemb:db.config.lembreteBackupDias,seg:db.config.seguranca}}}})()""")

async def bloco_ui(w, rotulo):
    """Itens que valem para qualquer largura: estrutura, backup, instalar, sobre, privacidade, a11y."""
    p = await novo(f'http://localhost:{PA}/', w, 800 if w < 600 else 900)
    await p.js(SETUP)
    await abre_config(p)
    R = rotulo

    # ---- 1. secoes na ordem
    s = await secoes(p)
    T(f'{R}-S01', 'Configuracoes em secoes, na ordem: Identificacao, Horario, Pagamento de comissoes, Backup, Instalar o app, Privacidade e Seguranca, Sobre',
      s == ['Identificação', 'Horário de funcionamento', 'Pagamento de comissões', 'Backup', 'Instalar o app', 'Privacidade e Segurança', 'Sobre'], s)
    r = await p.js("({h:document.documentElement.scrollWidth<=innerWidth,body:document.body.scrollWidth<=innerWidth,view:document.querySelector('#view').scrollWidth<=document.querySelector('#view').clientWidth})")
    T(f'{R}-S02', f'sem rolagem horizontal em {w} px', r['h'] and r['body'] and r['view'], r)
    r = await p.js("({edits:['config','horario','periodo-comissao'].map(a=>!!document.querySelector('#view [data-act='+a+']')),emoji:/[\\u{1F300}-\\u{1FAFF}\\u{2600}-\\u{27BF}]/u.test(document.querySelector('#view').textContent),ic:[...document.querySelectorAll('#view section.card h2')].filter(h=>h.querySelector('svg.i[aria-hidden]')).length})")
    T(f'{R}-S03', 'Identificacao, Horario e Comissoes mantem os botoes Editar; icones das secoes novas sao SVG (4) e nao ha emoji', all(r['edits']) and r['ic'] == 4 and not r['emoji'], r)
    r = await p.js("({side:[...document.querySelectorAll('#side [data-act]')].map(e=>e.dataset.act),nav:[...document.querySelectorAll('#side .mi')].map(e=>e.getAttribute('title')),bak:!!document.querySelector('#side #bakBtn'),inst:!!document.querySelector('#installBtn')})")
    T(f'{R}-S04', 'menu lateral sem Exportar, Importar, Baixar copia nem Instalar; Configuracoes continua no menu',
      r['side'] == ['config'] and 'Configurações' in r['nav'] and not any(x in r['nav'] for x in ('Exportar backup', 'Importar backup', 'Instalar app')) and not r['bak'] and not r['inst'], r)

    # ---- 2. Backup
    r = await p.js("({ult:document.querySelector('#ultBackup').textContent,exp:!!document.querySelector('#cfgBackup [data-act=export]'),imp:!!document.querySelector('#cfgBackup [data-act=import]')})")
    T(f'{R}-B01', 'Backup: botoes Exportar e Importar e "Ultimo backup: nenhum ainda"', r['exp'] and r['imp'] and r['ult'] == 'nenhum ainda', r)
    await p.js("localStorage.removeItem('zion-agenda.meta');__baixados.length=0;document.querySelector('#cfgBackup [data-act=export]').click()"); await asyncio.sleep(0.3)
    r = await p.js("({n:__baixados.length,nome:(__baixados[0]||{}).n,json:(()=>{try{return JSON.parse(__baixados[0].t).v}catch{return null}})(),meta:!!lerMeta().lastBackup,ult:document.querySelector('#ultBackup').textContent,toast:document.querySelector('#toast').textContent})")
    T(f'{R}-B02', 'Exportar: baixa zion-agenda-backup-AAAA-MM-DD.json (esquema v5), registra a data e mostra "Ultimo backup ... hoje"',
      r['n'] == 1 and r['nome'].startswith('zion-agenda-backup-') and r['json'] == 5 and r['meta'] and 'hoje' in r['ult'] and 'exportado' in r['toast'], r)
    await p.js("(()=>{let c=0;document.querySelector('#fileIn').click=()=>{window.__fileClicks=(window.__fileClicks||0)+1};document.querySelector('#cfgBackup [data-act=import]').click()})()")
    T(f'{R}-B03', 'Importar abre o seletor de arquivo (#fileIn)', await p.js("window.__fileClicks") == 1)
    # importar: valida, guarda copia e substitui
    base = await p.js("JSON.parse(JSON.stringify(db))")
    novo_db = json.loads(json.dumps(base)); novo_db['clientes'].append({'id': 'c9', 'nome': 'Nova', 'tel': '(11) 93333-4444', 'obs': '', 'criadoEm': '2026-12-01'})
    await p.js("window.__confirms.length=0;localStorage.removeItem('zion-agenda.bak')")
    r = await importa(p, novo_db)
    bak = await p.js("(()=>{const b=JSON.parse(localStorage.getItem('zion-agenda.bak'));return {motivo:b.motivo,cli:JSON.parse(b.dados).clientes.length}})()")
    T(f'{R}-B04', 'Importar: pede confirmacao, guarda a copia automatica da base anterior e restaura', 'restaurado' in r['toast'].lower() and r['cli'] == 2 and bak == {'motivo': 'antes-de-restaurar', 'cli': 1} and await p.js("__confirms.length") == 1, (r, bak))
    r = await importa(p, '{"v":5,"quebrado"')
    T(f'{R}-B05', 'Importar arquivo invalido: recusa e nada muda', 'inválido' in r['toast'] and r['cli'] == 2, r)
    # copia automatica aparece em Backup
    await abre_config(p)
    T(f'{R}-B06', 'com copia automatica guardada, Backup mostra "Baixar copia automatica" (e o menu nao)', await p.js("!!document.querySelector('#cfgBackup [data-act=export-bak]') && !document.querySelector('#side [data-act=export-bak]')"))
    await p.js("__baixados.length=0;document.querySelector('#cfgBackup [data-act=export-bak]').click()")
    T(f'{R}-B07', 'Baixar copia automatica baixa zion-agenda-copia-automatica-*.json', await p.js("__baixados.length===1&&__baixados[0].n.startsWith('zion-agenda-copia-automatica-')"))
    # lembrete configuravel
    r = await p.js("({val:document.querySelector('#lembDias').value,ops:[...document.querySelector('#lembDias').options].map(o=>o.value+':'+o.textContent)})")
    T(f'{R}-B08', 'lembrete: padrao 7 dias; opcoes Desligado, 7, 15 e 30 dias', r['val'] == '7' and r['ops'] == ['0:Desligado', '7:A cada 7 dias', '15:A cada 15 dias', '30:A cada 30 dias'], r)
    async def lembrete(dias, atras):
        await p.js(f"(()=>{{salvarLembreteBackup({dias});const d=new Date();d.setDate(d.getDate()-{atras});localStorage.setItem('zion-agenda.meta',JSON.stringify({{since:'2020-01-01',lastBackup:d.toISOString()}}));lembreteAdiado=false;save();render()}})()")
        return await p.js("document.querySelector('#alertas').textContent.trim()")
    T(f'{R}-B09', 'lembrete 7 dias: 6 dias atras sem aviso; 8 dias atras avisa "mais de 7 dias"', await lembrete(7, 6) == '' and 'mais de 7 dias' in await lembrete(7, 8))
    T(f'{R}-B10', 'lembrete 15 dias: 10 dias atras sem aviso; 16 dias atras avisa "mais de 15 dias"', await lembrete(15, 10) == '' and 'mais de 15 dias' in await lembrete(15, 16))
    T(f'{R}-B11', 'lembrete 30 dias: 20 dias sem aviso; 31 dias avisa', await lembrete(30, 20) == '' and 'mais de 30 dias' in await lembrete(30, 31))
    T(f'{R}-B12', 'lembrete desligado: nem 400 dias de atraso avisam', await lembrete(0, 400) == '')
    # pela tela: trocar o select grava na base
    await abre_config(p)
    await p.preencher('#lembDias', '15')
    r = await p.js("({db:db.config.lembreteBackupDias,disco:JSON.parse(localStorage.getItem('zion-agenda.v1')).config.lembreteBackupDias,sel:document.querySelector('#lembDias').value})")
    T(f'{R}-B13', 'trocar o lembrete pela tela grava 15 na base e no disco e a tela mostra 15', r == {'db': 15, 'disco': 15, 'sel': '15'}, r)
    r = await p.js("(()=>{salvarLembreteBackup(7);const t=x=>{try{salvarLembreteBackup(x);return 'aceitou'}catch(e){return e.message}};return [t(5),t(-1),t(NaN),t('7'),t(null)]})()")
    T(f'{R}-B14', 'salvarLembreteBackup recusa valor fora de 0/7/15/30', all(x != 'aceitou' for x in r), r)
    # os avisos fixos continuam chamando exportar
    await p.js("lembreteAdiado=false;localStorage.setItem('zion-agenda.meta',JSON.stringify({since:'2020-01-01'}));save();render()")
    r = await p.js("({a:document.querySelector('#alertas [data-act=export]')?.textContent})")
    await p.js("__baixados.length=0;document.querySelector('#alertas [data-act=export]').click()"); await asyncio.sleep(0.2)
    T(f'{R}-B15', 'o lembrete tem "Exportar backup" e ele baixa o backup', r['a'] == 'Exportar backup' and await p.js("__baixados.length") == 1, r)
    await p.js("saveFailed=true;renderAlertas()")
    r = await p.js("({a:document.querySelector('#alertas .erro [data-act=export]')?.textContent,role:document.querySelector('#alertas .erro').getAttribute('role')})")
    await p.js("__baixados.length=0;document.querySelector('#alertas .erro [data-act=export]').click()")
    T(f'{R}-B16', 'o aviso fixo de falha de gravacao continua com "Exportar backup" (baixa o backup, role=alert)', r['a'] == 'Exportar backup' and r['role'] == 'alert' and await p.js("__baixados.length") == 1, r)
    await p.js("saveFailed=false;renderAlertas()")

    # ---- 3. Instalar o app
    await p.js("deferredPrompt=null;render()")
    r = await p.js("({btn:!!document.querySelector('#cfgInstalar [data-act=install]'),ja:/Já instalado/.test(document.querySelector('#cfgInstalar').textContent),txt:document.querySelector('#cfgInstalar').textContent})")
    T(f'{R}-I01', 'sem prompt e nao instalado: instrucoes para Android (Chrome), iPhone (Safari) e computador, sem botao Instalar',
      not r['btn'] and not r['ja'] and all(x in r['txt'] for x in ('Android (Chrome)', 'iPhone (Safari)', 'Computador', 'Adicionar à Tela de Início', 'Instalar app')), r['txt'][:200])
    await p.js("""(()=>{const e=new Event('beforeinstallprompt',{cancelable:true});e.prompt=()=>{window.__prompted=(window.__prompted||0)+1;return Promise.resolve()};e.userChoice=Promise.resolve({outcome:'accepted'});window.__evt=e;dispatchEvent(e)})()""")
    await asyncio.sleep(0.2)
    r = await p.js("({btn:document.querySelector('#cfgInstalar [data-act=install]')?.textContent.trim(),prevented:__evt.defaultPrevented,instr:/Android/.test(document.querySelector('#cfgInstalar').textContent)})")
    T(f'{R}-I02', 'com beforeinstallprompt aparece o botao "Instalar" (e some o passo a passo)', r['btn'] == 'Instalar' and r['prevented'] and not r['instr'], r)
    await p.js("document.querySelector('#cfgInstalar [data-act=install]').click()"); await asyncio.sleep(0.3)
    r = await p.js("({p:window.__prompted,btn:!!document.querySelector('#cfgInstalar [data-act=install]'),instr:/Android/.test(document.querySelector('#cfgInstalar').textContent)})")
    T(f'{R}-I03', 'tocar em Instalar chama o prompt uma vez; o prompt e consumido (volta ao passo a passo)', r == {'p': 1, 'btn': False, 'instr': True}, r)
    await p.js("window.__mmOrig=window.matchMedia;window.matchMedia=q=>/display-mode: *standalone/.test(q)?{matches:true,media:q,addEventListener(){},removeEventListener(){}}:window.__mmOrig.call(window,q);render()")
    r = await p.js("({ja:/Já instalado/.test(document.querySelector('#cfgInstalar').textContent),btn:!!document.querySelector('#cfgInstalar [data-act=install]'),instr:/Android/.test(document.querySelector('#cfgInstalar').textContent)})")
    T(f'{R}-I04', 'em modo standalone mostra "Ja instalado", sem botao nem instrucoes', r == {'ja': True, 'btn': False, 'instr': False}, r)
    await p.js("window.matchMedia=window.__mmOrig;Object.defineProperty(navigator,'standalone',{value:true,configurable:true});render()")
    r = await p.js("({ja:/Já instalado/.test(document.querySelector('#cfgInstalar').textContent),btn:!!document.querySelector('#cfgInstalar [data-act=install]')})")
    T(f'{R}-I05', 'iPhone (navigator.standalone) tambem mostra "Ja instalado"', r == {'ja': True, 'btn': False}, r)
    await p.js("Object.defineProperty(navigator,'standalone',{value:undefined,configurable:true});render()")
    T(f'{R}-I06', 'fora do modo instalado volta ao passo a passo', await p.js("/Android/.test(document.querySelector('#cfgInstalar').textContent)"))

    # ---- 4. Sobre
    r = await p.js("({v:document.querySelector('#sobreVersao').textContent,sec:document.querySelector('#cfgSobre').textContent})")
    T(f'{R}-O01', 'Sobre: versao = APP_VERSION, o que o app faz, "Feito pela Systekna para o ZION" e privacidade (sem conta, servidor ou rastreamento)',
      r['v'] == await p.js("APP_VERSION") == '0.5.0' and 'Feito pela Systekna para o ZION' in r['sec'] and 'Agenda de atendimentos' in r['sec'] and 'Sem conta, sem servidor e sem rastreamento' in r['sec'] and 'só neste aparelho' in r['sec'], r)
    await p.js("document.querySelector('[data-act=novidades]').focus();document.querySelector('[data-act=novidades]').click()"); await asyncio.sleep(0.2)
    r = await p.js("({t:document.querySelector('#dlgTitle').textContent,li:document.querySelectorAll('dialog[open] .lista-simples li').length,foco:document.activeElement.id||document.activeElement.tagName})")
    T(f'{R}-O02', 'Novidades da versao abre dialogo com o resumo (titulo com a versao, itens) e o foco entra nele', r['t'] == 'Novidades da versão 0.5.0' and r['li'] >= 5, r)
    await p.cmd('Input.dispatchKeyEvent', type='keyDown', key='Escape', code='Escape', windowsVirtualKeyCode=27); await p.cmd('Input.dispatchKeyEvent', type='keyUp', key='Escape', code='Escape', windowsVirtualKeyCode=27)
    await asyncio.sleep(0.3)
    r = await p.js("({aberto:!!document.querySelector('dialog[open]'),foco:document.activeElement.dataset.act})")
    T(f'{R}-O03', 'Esc fecha o dialogo e o foco volta para o botao "Novidades"', not r['aberto'] and r['foco'] == 'novidades', r)
    await p.js("document.querySelector('[data-act=licenca-fonte]').click()"); await asyncio.sleep(0.2)
    r = await p.js("document.querySelector('dialog[open]').textContent")
    T(f'{R}-O04', 'Licenca da fonte: Nunito Sans, SIL Open Font License 1.1 (OFL)', 'Nunito Sans' in r and 'SIL Open Font License' in r and 'OFL' in r, r[:120])
    await p.js("closeDlg()")
    # ---- 5. Privacidade e Seguranca
    r = await p.js("document.querySelector('#cfgPrivacidade').textContent")
    T(f'{R}-P01', 'Privacidade: diz que os dados ficam so neste aparelho e neste navegador', 'neste aparelho e neste navegador' in r, r[:200])
    async def persistencia(modo):
        js = {'nao': "window.__pers=false;navigator.storage.persisted=async()=>window.__pers;navigator.storage.persist=async()=>{window.__persPedido=(window.__persPedido||0)+1;window.__pers=true;return true}",
              'sim': "navigator.storage.persisted=async()=>true",
              'indisp': "navigator.storage.persisted=undefined;navigator.storage.persist=undefined"}[modo]
        await p.js(js + ";persistente=null;render()")
        await p.esperar("persistente!==null")
        await asyncio.sleep(0.15)
        return await p.js("({est:document.querySelector('#persEstado').textContent,btn:!!document.querySelector('#persBtn')})")
    r = await persistencia('nao')
    T(f'{R}-P02', 'armazenamento nao persistente: mostra "Nao protegido" e o botao para pedir', 'Não protegido' in r['est'] and r['btn'], r)
    await p.js("document.querySelector('#persBtn').click()"); await asyncio.sleep(0.3)
    r = await p.js("({est:document.querySelector('#persEstado').textContent,btn:!!document.querySelector('#persBtn'),pedido:window.__persPedido,toast:document.querySelector('#toast').textContent})")
    T(f'{R}-P03', 'pedir a protecao chama persist() uma vez; passa a "Protegido" e o botao some', 'Protegido' in r['est'] and 'Não' not in r['est'].split('Armazenamento:')[1][:12] and not r['btn'] and r['pedido'] == 1 and 'protegido' in r['toast'].lower(), r)
    r = await persistencia('sim')
    T(f'{R}-P04', 'ja persistente: "Protegido" e sem botao', 'Protegido' in r['est'] and not r['btn'], r)
    r = await persistencia('indisp')
    T(f'{R}-P05', 'navegador sem a API: mensagem neutra, sem botao e sem erro', 'não informa' in r['est'] and not r['btn'], r)
    await p.js("persistente=null;navigator.storage.persisted=async()=>false;navigator.storage.persist=async()=>false;render()"); await p.esperar("persistente!==null")
    await p.js("document.querySelector('#persBtn').click()"); await asyncio.sleep(0.3)
    r = await p.js("({btn:!!document.querySelector('#persBtn'),toast:document.querySelector('#toast').textContent})")
    T(f'{R}-P06', 'navegador recusa a protecao: continua "Nao protegido", com o botao, e avisa', r['btn'] and 'não concedeu' in r['toast'], r)
    # bloco do bloqueio do app (implementado na parte 2: ver t14_seguranca.py para os fluxos)
    r = await p.js("""(()=>{const b=document.querySelector('#blocoBloqueio');const t=b.textContent;const priv=document.querySelector('#cfgPrivacidade');
      return {dentro:priv.contains(b),itens:['PIN','Backup com senha','Desligado'].every(x=>t.includes(x)),ativar:!!b.querySelector('[data-act=seguranca-config]'),breve:/Em breve/.test(t),
      seg:JSON.stringify(db.config.seguranca),ativa:segurancaAtiva(),
      fn:['segurancaPadrao','limparSeguranca','segurancaAoAbrir','segurancaConfigurar','segurancaDesativar','serializarBackup','textoDoBackup','blocoBloqueioHTML'].map(n=>(0,eval)('typeof '+n)).join(',')}})()""")
    T(f'{R}-P07', 'bloco "Bloqueio do app com PIN" dentro de Privacidade e Seguranca: desligado, com Ativar PIN e Backup com senha (sem "Em breve"); db.config.seguranca segue {ativo:false}',
      r['dentro'] and r['itens'] and r['ativar'] and not r['breve'] and r['seg'] == '{"ativo":false}' and r['ativa'] is False, r)
    T(f'{R}-P08', 'ponto de extensao do bloqueio existe (funcoes e gancho de backup)', r['fn'] == ','.join(['function'] * 8), r['fn'])
    r = await p.js("(async()=>{const o=serializarBackup(db);const f=new File([o],'x.json');return {igual:o===JSON.stringify(db,null,2),txt:(await textoDoBackup(f))===o}})()")
    T(f'{R}-P09', 'ganchos de backup sem senha: serializarBackup = JSON indentado e textoDoBackup devolve o texto do arquivo (backup antigo, em claro)', r['igual'] and r['txt'], r)

    # ---- 6. Apagar todos os dados
    async def abre_apagar():
        await p.js("closeDlg();window.__confirms.length=0");  await abre_config(p)
        await p.js("document.querySelector('#apagarBtn').focus();document.querySelector('#apagarBtn').click()"); await asyncio.sleep(0.2)
    async def tenta_apagar(txt, tenho=False, exporta=False):
        await abre_apagar()
        if exporta:
            await p.js("document.querySelector('dialog [data-act=apagar-exportar]').click()"); await asyncio.sleep(0.2)
        await p.js(f"(()=>{{const f=document.querySelector('dialog form');f.elements.confirma.value={json.dumps(txt)};f.elements.jaTenho.checked={str(tenho).lower()}}})()")
        await submete(p, 'form[data-form=apagar]'); await asyncio.sleep(0.4)
        return await p.js("({aberto:!!document.querySelector('dialog[open]'),err:(document.querySelector('dialog .err')||{}).textContent||'',cli:db.clientes.length,campo:(document.activeElement||{}).name||null,bak:(()=>{try{return JSON.parse(localStorage.getItem('zion-agenda.bak')).motivo}catch{return null}})()})")
    await p.js("localStorage.removeItem('zion-agenda.bak')")
    r = await tenta_apagar('APAGAR')
    T(f'{R}-A01', 'apagar: so digitar APAGAR (sem backup nem "Ja tenho backup") e recusado, com foco na caixa do backup e dados intactos',
      r['aberto'] and 'backup' in r['err'].lower() and r['cli'] == 2 and r['bak'] is None and r['campo'] == 'jaTenho', r)
    r = await tenta_apagar('', tenho=True)
    T(f'{R}-A02', 'apagar: backup marcado mas sem digitar nada e recusado', r['aberto'] and 'APAGAR' in r['err'] and r['cli'] == 2 and r['campo'] == 'confirma', r)
    for errado in ('apagar', 'APAGA', 'Apagar', ' APAGAR x', 'DELETAR'):
        r = await tenta_apagar(errado, tenho=True)
        T(f'{R}-A03-{errado.strip()}', f'apagar: "{errado}" nao confirma (so APAGAR em maiusculas)', r['aberto'] and r['cli'] == 2 and r['bak'] is None, r)
    r = await p.js("({dlgAberto:!!document.querySelector('dialog[open]'),conf:__confirms.length})")
    # dialogo: foco e fechar por Esc
    await abre_apagar()
    r = await p.js("({titulo:document.querySelector('#dlgTitle').textContent,foco:document.activeElement.id||document.activeElement.name||document.activeElement.tagName,labels:[...document.querySelectorAll('dialog input')].every(i=>i.labels&&i.labels.length||i.getAttribute('aria-label')),dica:document.querySelector('#apagarTxt').getAttribute('aria-describedby')})")
    T(f'{R}-A04', 'dialogo de apagar: titulo, foco inicial (titulo no celular, 1o campo no desktop), campos rotulados e dica ligada ao campo', r['titulo'] == 'Apagar todos os dados' and r['foco'] == ('dlgTitle' if w < 600 else 'jaTenho') and r['labels'] and r['dica'] == 'apagarDica', r)
    await p.cmd('Input.dispatchKeyEvent', type='keyDown', key='Escape', code='Escape', windowsVirtualKeyCode=27); await p.cmd('Input.dispatchKeyEvent', type='keyUp', key='Escape', code='Escape', windowsVirtualKeyCode=27)
    await asyncio.sleep(0.3)
    r = await p.js("({aberto:!!document.querySelector('dialog[open]'),foco:document.activeElement.id,cli:db.clientes.length})")
    T(f'{R}-A05', 'Esc cancela sem apagar e o foco volta ao botao "Apagar todos os dados"', not r['aberto'] and r['foco'] == 'apagarBtn' and r['cli'] == 2, r)
    # sucesso com "Ja tenho backup"
    await p.js("localStorage.setItem('zion-agenda.meta',JSON.stringify({since:'2020-01-01',lastBackup:new Date().toISOString()}));db.config.estabelecimento='Estudio X';db.config.lembreteBackupDias=30;save()")
    antes = await p.js("localStorage.getItem('zion-agenda.v1')")
    r = await tenta_apagar('APAGAR', tenho=True)
    est = await p.js("({aberto:!!document.querySelector('dialog[open]'),cli:db.clientes.length,prof:db.profissionais.length,serv:db.servicos.length,est:db.config.estabelecimento,lemb:db.config.lembreteBackupDias,seg:db.config.seguranca.ativo,v:db.v,hash:location.hash,toast:document.querySelector('#toast').textContent,meta:lerMeta(),bak:JSON.parse(localStorage.getItem('zion-agenda.bak')),disco:JSON.parse(localStorage.getItem('zion-agenda.v1'))})")
    bakdb = json.loads(est['bak']['dados'])
    T(f'{R}-A06', 'APAGAR + "Ja tenho backup": base volta ao estado inicial (config padrao inclusive) na memoria e no disco, vai para a agenda e avisa',
      not est['aberto'] and est['cli'] == 0 and est['prof'] == 0 and est['serv'] == 0 and est['est'] == 'ZION' and est['lemb'] == 7 and est['seg'] is False and est['v'] == 5 and est['hash'] == '#/agenda'
      and 'apagados' in est['toast'] and est['disco']['clientes'] == [] and est['disco']['config']['estabelecimento'] == 'ZION', est)
    T(f'{R}-A07', 'cópia automatica guardada ANTES de apagar (motivo antes-de-apagar-tudo) com a base antiga inteira; data do ultimo backup zerada',
      est['bak']['motivo'] == 'antes-de-apagar-tudo' and len(bakdb['clientes']) == 2 and bakdb['config']['estabelecimento'] == 'Estudio X' and 'lastBackup' not in est['meta'], (est['bak']['motivo'], est['meta']))
    # recuperavel: a copia automatica importa de volta
    await p.js("window.__confirms.length=0")
    r = await importa(p, est['bak']['dados'])
    T(f'{R}-A08', 'a copia automatica deixada pelo "apagar" importa de volta (2 clientes) pela propria tela de importar', 'restaurado' in r['toast'].lower() and r['cli'] == 2 and r['lemb'] == 30, r)
    # sucesso exportando na hora (sem marcar a caixa)
    await p.js("__baixados.length=0")
    r = await tenta_apagar('APAGAR', exporta=True)
    est = await p.js("({cli:db.clientes.length,baixou:__baixados.length,nome:(__baixados[0]||{}).n})")
    T(f'{R}-A09', 'APAGAR depois de "Exportar backup agora" (sem marcar a caixa) apaga; o backup baixado tem os 2 clientes', est['cli'] == 0 and est['baixou'] == 1 and len(json.loads(await p.js("__baixados[0].t"))['clientes']) == 2, est)
    # sem espaco para a copia automatica
    await importa(p, novo_db)
    await p.js("(()=>{window.__setOrig=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='zion-agenda.bak')throw new Error('quota');return window.__setOrig.call(this,k,v)}})()")
    r = await tenta_apagar('APAGAR', tenho=True)
    T(f'{R}-A10', 'sem espaco para a copia automatica e sem backup exportado na hora: recusa e nada e apagado', r['aberto'] and r['cli'] == 2 and 'cópia automática' in r['err'], r)
    r = await tenta_apagar('APAGAR', exporta=True)
    T(f'{R}-A11', 'sem espaco para a copia automatica, mas com o backup exportado na hora: apaga', not r['aberto'] and r['cli'] == 0, r)
    await p.js("Storage.prototype.setItem=window.__setOrig")
    # falha de gravacao: nao apaga e avisa
    await importa(p, novo_db)
    await p.js("(()=>{window.__setOrig=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='zion-agenda.v1')throw new Error('quota');return window.__setOrig.call(this,k,v)}})()")
    r = await tenta_apagar('APAGAR', tenho=True)
    await p.js("Storage.prototype.setItem=window.__setOrig;saveFailed=false;renderAlertas()")
    T(f'{R}-A12', 'falha ao gravar: a base em memoria NAO e apagada e o dialogo continua com o erro', r['aberto'] and r['cli'] == 2 and 'Nada foi alterado' in r['err'], r)
    await p.js("closeDlg()")

    # ---- 7. contraste e alvos de toque
    await abre_config(p)
    for modo, js in (('nao', "navigator.storage.persisted=async()=>false"), ('sim', "navigator.storage.persisted=async()=>true")):
        await p.js(js + ";persistente=null;render()"); await p.esperar("persistente!==null"); await asyncio.sleep(0.15)
        ruins = await p.js(CONTRASTE)
        T(f'{R}-C0{"1" if modo == "nao" else "2"}', f'contraste AA (4,5:1) em todo texto das secoes (armazenamento {"nao protegido" if modo == "nao" else "protegido"})', not ruins, ruins)
    r = await p.js("[...document.querySelectorAll('#view .cfg-acoes .btn,#view .card .btn,#view select,#view .link')].map(e=>[e.textContent.trim().slice(0,20),Math.round(e.getBoundingClientRect().height)]).filter(x=>x[1]<44)")
    T(f'{R}-C03', 'alvos de toque >= 44 px nas secoes novas', not r, r)
    r = await p.js("(()=>{const ae=[...document.querySelectorAll('#view button,#view select,#view input,#view a')];return ae.filter(e=>e.tabIndex<0||e.disabled).length})()")
    T(f'{R}-C04', 'todos os controles das secoes sao alcancaveis por teclado (nenhum tabindex negativo/desabilitado)', r == 0, r)
    await p.foto(f't13-config-{w}.png')
    T(f'{R}-ZZ', 'nenhum erro de console', not [e for e in p.erros if e], p.erros[:3])
    return p

async def migracao():
    p = await novo(f'http://localhost:{PA}/')
    await p.js(SETUP)
    # ---- esquema
    r = await p.js("({v:SCHEMA,e:emptyDb().v,l:emptyDb().config.lembreteBackupDias,s:JSON.stringify(emptyDb().config.seguranca),ver:APP_VERSION})")
    T('M01', 'esquema 5, versao 0.5.0; base nova com lembrete 7 e seguranca desligada', r == {'v': 5, 'e': 5, 'l': 7, 's': '{"ativo":false}', 'ver': '0.5.0'}, r)
    r = await p.js(f"(()=>{{const o={V4};const x=validarDb(o);return {{v:x.v,l:x.config.lembreteBackupDias,s:JSON.stringify(x.config.seguranca),cli:x.clientes.length,hor:x.config.horario.passo,per:x.config.comissaoPeriodo}}}})()")
    T('M02', 'backup v4 (0.4.0) valida e migra: v5, lembrete 7, seguranca desligada, dados e horario preservados', r == {'v': 5, 'l': 7, 's': '{"ativo":false}', 'cli': 1, 'hor': 15, 'per': 'mensal'}, r)
    r = await p.js(f"(()=>{{const o={V4};o.config.lembreteBackupDias=15;o.config.seguranca={{ativo:false}};const x=validarDb(o);return x.config.lembreteBackupDias}})()")
    T('M03', 'backup v4 que ja traz lembrete 15 mantem o 15 (migracao so preenche o que falta)', r == 15, r)
    for v in (1, 2, 3):
        r = await p.js(f"""(()=>{{const o={V4};o.v={v};if({v}<3){{delete o.config.horario;delete o.config.comissaoPeriodo;o.profissionais.forEach(x=>{{delete x.folgaDias;delete x.almoco}});delete o.regrasComissao}}if({v}<2)delete o.config;
          if({v}<2)o.config=undefined;o.fechamentos=o.fechamentos||[];try{{const x=validarDb(o);return {{v:x.v,l:x.config.lembreteBackupDias,s:x.config.seguranca.ativo}}}}catch(e){{return e.message}}}})()""")
        T(f'M04-{v}', f'backup v{v} continua abrindo e chega em v5 com os padroes novos', r == {'v': 5, 'l': 7, 's': False}, r)
    cases = {
        'lembrete 10': "o.config.lembreteBackupDias=10", 'lembrete -1': "o.config.lembreteBackupDias=-1", 'lembrete "7"': "o.config.lembreteBackupDias='7'",
        'lembrete null': "o.config.lembreteBackupDias=null", 'lembrete ausente (v5)': "delete o.config.lembreteBackupDias",
        'seguranca ausente (v5)': "delete o.config.seguranca", 'seguranca array': "o.config.seguranca=[]", 'seguranca string': "o.config.seguranca='x'",
        'seguranca.ativo "sim"': "o.config.seguranca={ativo:'sim'}", 'seguranca null': "o.config.seguranca=null",
        'v6 (mais nova)': "o.v=6", 'chave proibida': "o.config.seguranca={ativo:false,['__proto__']:{x:1}}"}
    for nome, mut in cases.items():
        r = await p.js(f"""(()=>{{const o=JSON.parse(JSON.stringify(db));{mut};const a=JSON.stringify(db);try{{validarDb(o);return 'aceitou'}}catch(e){{return e.message}}}})()""")
        if nome == 'chave proibida':
            r = await p.js("""(()=>{const o=JSON.parse(JSON.stringify(db));o.config.seguranca=JSON.parse('{"ativo":false,"__proto__":{"x":1}}');try{validarDb(o);return 'aceitou'}catch(e){return e.message}})()""")
        T(f'M05-{nome}', f'backup v5 com {nome} e recusado inteiro', r != 'aceitou', r)
    r = await p.js("(()=>{const o=JSON.parse(JSON.stringify(db));o.config.seguranca={ativo:false,pin:'1234',extra:1};const x=validarDb(o);return JSON.stringify(x.config.seguranca)})()")
    T('M06', 'campos desconhecidos em seguranca (PIN em claro, por exemplo) sao descartados pelo validador, nunca gravados', r == '{"ativo":false}', r)
    # ---- ida e volta e importacao real pela tela
    await p.js("db.config.lembreteBackupDias=30;save()")
    exp = await p.js("serializarBackup(db)")
    r = await importa(p, exp)
    same = await p.js(f"(()=>{{const canon=o=>JSON.stringify(o,(k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.entries(v).sort()):v);return canon(db)===canon({exp})}})()")
    T('M07', 'backup v5 exportado e importado de volta devolve a mesma base (lembrete 30 e seguranca preservados)', 'restaurado' in r['toast'].lower() and r['lemb'] == 30 and r['seg'] == {'ativo': False} and same, r)
    v4 = await p.js(V4)
    await p.js("window.__confirms.length=0")
    r = await importa(p, v4)
    T('M08', 'importar backup v4 pela tela: restaurado, esquema v5, lembrete 7 (padrao)', 'restaurado' in r['toast'].lower() and r['v'] == 5 and r['lemb'] == 7, r)
    r = await importa(p, {**json.loads(exp), 'v': 6})
    T('M09', 'importar backup de versao mais nova: recusado, nada muda', 'mais nova' in r['toast'] and r['lemb'] == 7, r)
    # ---- base v4 guardada no aparelho: abre, migra, guarda copia e grava v5
    bruto = json.dumps(v4)
    await p.js(f"localStorage.setItem('zion-agenda.v1',{json.dumps(bruto)});localStorage.removeItem('zion-agenda.bak')")
    await p.cmd('Page.reload'); await p.esperar("typeof db!=='undefined' && document.querySelector('#view').innerHTML.length>10")
    r = await p.js("({v:db.v,locked:!!locked,lemb:db.config.lembreteBackupDias,seg:db.config.seguranca.ativo,cli:db.clientes.length,disco:JSON.parse(localStorage.getItem('zion-agenda.v1')).v,bak:(()=>{try{const b=JSON.parse(localStorage.getItem('zion-agenda.bak'));return {m:b.motivo,igual:b.dados===" + json.dumps(bruto) + "}}catch{return null}})(),rec:/não puderam ser lidos/.test(document.body.innerText)})")
    T('M10', 'base v4 guardada no aparelho abre direto (sem recuperacao), vai para v5 na memoria, e a copia automatica guarda o texto v4 original (migracao-esquema-v4)',
      r['v'] == 5 and not r['locked'] and r['lemb'] == 7 and r['seg'] is False and r['cli'] == 1 and r['disco'] == 4 and r['bak'] == {'m': 'migracao-esquema-v4', 'igual': True} and not r['rec'], r)
    await p.js("db.config.usuario='Fabiane';save()")
    r = await p.js("({disco:JSON.parse(localStorage.getItem('zion-agenda.v1')).v,lemb:JSON.parse(localStorage.getItem('zion-agenda.v1')).config.lembreteBackupDias,seg:JSON.parse(localStorage.getItem('zion-agenda.v1')).config.seguranca})")
    T('M11', 'no primeiro save depois da migracao o disco passa a v5 com lembrete e seguranca', r == {'disco': 5, 'lemb': 7, 'seg': {'ativo': False}}, r)
    # ---- as migracoes anteriores (v1..v3) continuam encadeando ate v5
    r = await p.js("MIGRACOES.map(m=>m.de).join(',')")
    T('M12', 'cadeia de migracoes 1,2,3,4 (cada versao antiga chega a v5)', r == '1,2,3,4', r)
    # ---- config view abre com base migrada: lembrete padrao selecionado
    await abre_config(p)
    r = await p.js("({sel:document.querySelector('#lembDias').value,erro:/exibir esta tela/.test(document.body.innerText)})")
    T('M13', 'Configuracoes abre sobre a base migrada com o lembrete em 7 dias e sem erro de tela', r == {'sel': '7', 'erro': False}, r)
    T('M-ZZ', 'nenhum erro de console', not [e for e in p.erros if e], p.erros[:3])

async def main():
    await bloco_ui(360, 'W360')
    await bloco_ui(1440, 'W1440')
    await migracao()

asyncio.run(main())
sys.exit(1 if E.resumo() else 0)
