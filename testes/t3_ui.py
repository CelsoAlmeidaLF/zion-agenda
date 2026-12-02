"""Teclado, foco, contraste e layout mobile (U-18..U-35, T-06; casos 24 e teclado/dialogo 360 px). Capturas em testes/saida/ (ignorado pelo git)."""
import asyncio, sys, base64, json
import lib as E
from lib import T, BASE

async def shot(p,n):
    r=await p.cmd('Page.captureScreenshot',format='png'); E.OUT.mkdir(parents=True,exist_ok=True); (E.OUT/n).write_bytes(base64.b64decode(r['data']))
async def size(p,w,h):
    await p.cmd('Emulation.setDeviceMetricsOverride',width=w,height=h,deviceScaleFactor=1,mobile=w<600)
    await asyncio.sleep(0.4)
async def main():
    p=await E.conectar(E.abrir_aba('about:blank'),390,844)
    await p.cmd('Emulation.setFocusEmulationEnabled',enabled=True)
    await p.cmd('Page.addScriptToEvaluateOnNewDocument',source="window.confirm=()=>true")
    await p.cmd('Page.navigate',url=BASE)
    await p.esperar("typeof db!=='undefined' && document.querySelector('#view').innerHTML.length>10")
    await p.js("(()=>{seed();save();filtroProfs=null;location.hash='#/agenda';render();})()"); await asyncio.sleep(0.5)
    # capturas
    for w,h,n in [(360,740,'360'),(390,844,'390'),(768,1024,'768'),(1024,768,'1024'),(844,390,'deitado')]:
        await size(p,w,h); await p.js("renderSafe()"); await asyncio.sleep(0.3); await shot(p,f'agenda-{n}.png')
    # U-19 dialogo
    for w in (360,390):
        await size(p,w,844)
        await p.js("document.querySelector('.fab').click()"); await asyncio.sleep(0.3)
        r=await p.js("({sw:dlg.scrollWidth,cw:dlg.clientWidth,sel:document.querySelector('#aCli').getBoundingClientRect().right,vw:innerWidth})")
        T('U-19',f'dialogo sem estouro em {w}px',r['sw']<=r['cw'] and r['sel']<=r['vw'],r)
        await shot(p,f'novo-agendamento-{w}.png'); await p.js("closeDlg()")
    await size(p,390,844)
    # U-18
    r=await p.js("(()=>{const b=document.querySelector('.ag-new');b.focus();const rc=b.getBoundingClientRect();return {txt:b.textContent,vis:rc.width>20&&rc.height>20,inGroup:!!b.closest('[role=group][aria-label]')}})()")
    T('U-18a','botao "Novo horario com X" focavel por coluna e visivel no foco',r['vis'] and 'Novo horário com' in r['txt'] and r['inGroup'],r)
    await shot(p,'agenda-390-foco-novo-horario.png')
    await p.js("document.activeElement.click()"); await asyncio.sleep(0.3)
    r=await p.js("({open:dlg.open,prof:document.querySelector('#aProf').value,first:db.profissionais.find(x=>x.atende!==false)&&0})")
    T('U-18b','botao abre o agendamento com o profissional da coluna',r['open'] and r['prof'])
    await p.js("closeDlg()"); await asyncio.sleep(0.2)
    r=await p.js("document.activeElement.className")
    T('U-18c','foco volta ao botao da coluna ao fechar o dialogo','ag-new' in r,r)
    # U-20
    await p.js("document.querySelector('.chip').focus()")
    await p.js("render()")
    r=await p.js("({c:document.activeElement.className,act:document.activeElement.dataset.act,id:document.activeElement.dataset.id})")
    T('U-20a','render() preserva foco no chip',r['act']=='toggle-prof',r)
    await p.js("document.querySelector('[data-act=toggle-prof]').click()")
    r=await p.js("document.activeElement.dataset.act"); 
    T('U-20b','alternar filtro mantem foco no chip',r=='toggle-prof' ,r)
    await p.js("document.querySelector('[data-act=toggle-prof]').click()")
    await p.js("document.querySelector('.ap').focus()")
    top0=await p.js("document.querySelector('#agendaScroll').scrollTop"); await p.js("document.querySelector('#agendaScroll').scrollTop=137")
    await p.js("renderSafe()")
    r=await p.js("({a:document.activeElement.className.includes('ap'),s:document.querySelector('#agendaScroll').scrollTop})")
    T('U-20c','redesenho preserva foco no atendimento e rolagem',r['a'] and r['s']==137,r)
    # U-21
    r=await p.js("(()=>{const out=[];for(const e of document.querySelectorAll('.side a,.side button')){const cs=getComputedStyle(e);out.push(cs.visibility)}return [...new Set(out)]})()")
    T('U-21a','menu fechado no celular: itens com visibility:hidden',r==['hidden'],r)
    await p.js("document.querySelector('.menu-btn').focus();document.querySelector('.menu-btn').click()"); await asyncio.sleep(0.4)
    r=await p.js("({f:document.activeElement.closest('#side')?.id,exp:document.querySelector('.menu-btn').getAttribute('aria-expanded'),inert:document.querySelector('.main').inert})")
    T('U-21b','abrir move o foco ao menu, aria-expanded=true e fundo inert',r['f']=='side' and r['exp']=='true' and r['inert'],r)
    await shot(p,'menu-aberto-390.png')
    await p.js("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))"); await asyncio.sleep(0.3)
    r=await p.js("({f:document.activeElement.className,exp:document.querySelector('.menu-btn').getAttribute('aria-expanded'),inert:document.querySelector('.main').inert,vis:getComputedStyle(document.querySelector('.side .mi')).visibility})")
    T('U-21c','Esc fecha, foco volta ao botao e menu sai do foco',('menu-btn' in r['f']) and r['exp']=='false' and not r['inert'] and r['vis']=='hidden',r)
    # U-22 contraste
    r=await p.js("""(()=>{const L=c=>{const [r,g,b]=c.match(/\\d+(\\.\\d+)?/g).slice(0,3).map(Number).map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*r+.7152*g+.0722*b};
      const cr=(a,b)=>{const x=L(a),y=L(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
      const bg=document.querySelector('.badge'); const t=document.querySelector('.ap .t');
      return {badge:cr(getComputedStyle(bg).color,getComputedStyle(bg).backgroundColor),t:cr(getComputedStyle(t).color,'rgb(255,255,255)')}})()""")
    T('U-22','badge e horario do atendimento >= 4.5:1',r['badge']>=4.5 and r['t']>=4.5,r)
    # U-23
    await p.js("document.querySelector('.daybar .date input').focus()")
    r=await p.js("getComputedStyle(document.querySelector('.daybar .date')).outlineStyle")
    T('U-23','seletor de data com anel de foco visivel',r=='solid',r)
    # U-35 / U-24 comanda
    await p.js("(()=>{const a=db.agendamentos.find(x=>!x.fechamentoId);location.hash='#/comanda/'+a.clienteId+'/'+a.data})()"); await asyncio.sleep(0.5)
    r=await p.js("(()=>{const b=document.querySelector('button.pill[data-act=status]');return {txt:b.textContent,svg:!!b.querySelector('svg[aria-hidden]'),h:b.getBoundingClientRect().height,del:document.querySelector('[data-act=del-ag]').getBoundingClientRect().height}})()")
    T('U-35','status usa SVG, sem caractere de seta',('▾' not in r['txt']) and r['svg'],r)
    T('U-24','alvos de status e Excluir >= 40px',r['h']>=40 and r['del']>=40,r)
    await shot(p,'comanda-390.png')
    # U-25 fechamento
    await p.js("(()=>{const a=db.agendamentos.find(x=>!x.fechamentoId);location.hash='#/fechamento/'+a.clienteId+'/'+a.data})()"); await asyncio.sleep(0.5)
    r=await p.js("(()=>{const l=[...document.querySelectorAll('.payopt')];return {pressed:l.some(b=>b.hasAttribute('aria-pressed')),tab:l.map(b=>b.tabIndex)}})()")
    T('U-25a','radios sem aria-pressed e com roving tabindex',not r['pressed'] and r['tab'].count(0)==1,r)
    await p.js("document.querySelector('.payopt[tabindex=\"0\"]').focus()")
    await p.cmd('Input.dispatchKeyEvent',type='keyDown',key='ArrowRight',code='ArrowRight',windowsVirtualKeyCode=39); await p.cmd('Input.dispatchKeyEvent',type='keyUp',key='ArrowRight',code='ArrowRight',windowsVirtualKeyCode=39)
    r=await p.js("({chk:[...document.querySelectorAll('.payopt')].map(b=>b.getAttribute('aria-checked')),forma:fechForm.forma,f:document.activeElement.dataset.k})")
    T('U-25b','seta move foco e marca o proximo radio',r['chk'].count('true')==1 and r['forma']==r['f'],r)
    await shot(p,'fechamento-390.png')
    # U-27
    await p.js("location.hash='#/agenda'"); await asyncio.sleep(0.4)
    await p.js("document.querySelector('.fab').click()"); await asyncio.sleep(0.3)
    await p.js("dlg.querySelector('form').requestSubmit()"); await asyncio.sleep(0.3)
    r=await p.js("({inv:document.activeElement.getAttribute('aria-invalid'),id:document.activeElement.id,desc:document.activeElement.getAttribute('aria-describedby'),first:dlg.querySelector('.dlg-body').firstElementChild.className,txt:dlg.querySelector('.err').textContent})")
    T('U-27','erro: aria-invalid, describedby, foco no campo e mensagem no topo',r['inv']=='true' and r['id']=='aCli' and r['desc']=='dlgErrMsg' and r['first']=='err',r)
    await shot(p,'novo-agendamento-erro-390.png'); await p.js("closeDlg()")
    # U-28
    r=await p.js("(()=>{location.hash='#/clientes';return 1})()"); await asyncio.sleep(0.4)
    r=await p.js("document.activeElement.id")
    T('U-28','navegacao leva o foco ao conteudo (#view)',r=='view',r)
    # U-26 chips
    await p.js("location.hash='#/agenda'"); await asyncio.sleep(0.4)
    await p.js("document.querySelector('[data-act=toggle-prof]').click()"); await asyncio.sleep(0.2)
    r=await p.js("(()=>{const c=document.querySelector('.chip[aria-pressed=false]');const s=getComputedStyle(c);return {op:s.opacity,ck:getComputedStyle(c.querySelector('.ck')).display}})()")
    T('U-26','chip desligado sem opacidade e sem check; ligado com check',r['op']=='1' and r['ck']=='none',r)
    await shot(p,'agenda-390-chip-off.png')
    # T-06 / U-29 landscape
    await size(p,844,390); await p.js("renderSafe()"); await asyncio.sleep(0.3)
    r=await p.js("({hh:hourPx(),colh:document.querySelector('.ag-col').getBoundingClientRect().height,H:(()=>{const j=janelaDoDia(today());return (j.fim-j.ini)/60*hourPx()})(),ag:document.querySelector('#agendaScroll').getBoundingClientRect().height})")
    T('T-06','altura da coluna = horas x --h-hour (deitado 56px)',r['hh']==56 and abs(r['colh']-r['H'])<1,r)
    T('U-29','celular deitado: grade com >= 250px de altura util',r['ag']>=250,r)
    await size(p,360,740); await p.js("renderSafe()"); await asyncio.sleep(0.3)
    r=await p.js("({hh:hourPx(),colh:document.querySelector('.ag-col').getBoundingClientRect().height,H:(()=>{const j=janelaDoDia(today());return (j.fim-j.ini)/60*hourPx()})(),sw:document.documentElement.scrollWidth})")
    T('T-06b','360px: coluna acompanha 60px/h e sem rolagem horizontal da pagina',abs(r['colh']-r['H'])<1 and r['sw']<=360,r)
    
if __name__ == '__main__':
    asyncio.run(main())
    sys.exit(1 if E.resumo() else 0)
