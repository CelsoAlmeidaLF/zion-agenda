"""Auditoria de negocio e seguranca (v0.5.0): testes de regressao cobrindo todas as correcoes
SEC-01..SEC-10 (XSS em dlgInativar, lock screen bypass/title leak, lockout sob QuotaExceededError
e concorrencia, fail-closed, WebAuthn RP/rawId, prototype lookup em FORMAS, integridade em
validarDb/validarEnvelope, SW scope/query, CSPRNG em uid, noopener noreferrer) e NEG-01..NEG-09
(mudarStatus revivendo cancelado em conflito, validacoes de criarAgendamento, limites de schema
nos formularios, addCreditoCliente, validarBloqueio na grade, desconto negativo e 100% em fechar,
ordenacao numerica de horarios, editarAgendamento atende:false, seed schema v5)."""
import asyncio, json, sys
import lib as E
from lib import T

PA = E.PORTA_APP
BASE = f'http://localhost:{PA}/'
PIN = '482916'
BOOT = "typeof db!=='undefined' && document.querySelector('#view').innerHTML.length>10"
LOCK = "document.querySelector('#lockScr') && document.querySelector('#lockPin')"

SETUP = """(()=>{db=emptyDb();
  db.profissionais.push(
    {id:'p1',nome:'Ana',area:'',cor:'#333333',anel:'#333333',bg:'#ffffff',comissao:40,atende:true,ativo:true,folgaDias:[],almoco:null},
    {id:'p2',nome:'Bia',area:'',cor:'#444444',anel:'#444444',bg:'#ffffff',comissao:50,atende:true,ativo:true,folgaDias:[],almoco:null},
    {id:'p3',nome:'Recep',area:'',cor:'#555555',anel:'#555555',bg:'#ffffff',comissao:0,atende:false,ativo:true,folgaDias:[],almoco:null},
    {id:'p4',nome:'Inativa',area:'',cor:'#666666',anel:'#666666',bg:'#ffffff',comissao:30,atende:true,ativo:false,folgaDias:[],almoco:null}
  );
  db.servicos.push(
    {id:'s1',categoria:'Cabelos',nome:'Corte',preco:100,duracao:60,profs:['p1','p2'],ativo:true},
    {id:'s2',categoria:'Unhas',nome:'Mao',preco:50,duracao:30,profs:['p2'],ativo:true},
    {id:'s3',categoria:'Cabelos',nome:'Desativado',preco:80,duracao:30,profs:['p1'],ativo:false}
  );
  db.clientes.push(
    {id:'c1',nome:'Cris Segredo',tel:'(11) 91111-2222',obs:'',criadoEm:today()},
    {id:'c2',nome:'Duda Silva',tel:'(11) 92222-3333',obs:'',criadoEm:today()}
  );
  window.tenta=fn=>{const a=JSON.stringify(db);try{const r=fn();return {ok:true,r}}catch(e){return {ok:false,msg:e.message,igual:a===JSON.stringify(db)}}};
  filtroProfs=null;save();return 1})()"""

SEMEIA_PIN = """(async(pin)=>{const sal=aleatorio(16),h=await derivarBits(pin,sal,SEG_PIN_ITER);const e=segNovo();e.pin={iter:SEG_PIN_ITER,salt:b64e(sal),hash:b64e(h)};segGravar(e);return 1})"""


async def novo(w=390, h=844):
    p = await E.conectar(E.abrir_aba('about:blank'), w, h)
    await p.cmd('Page.addScriptToEvaluateOnNewDocument', source="window.__confirms=[];window.confirm=m=>{window.__confirms.push(m);return true}")
    await p.cmd('Page.navigate', url=BASE)
    await p.esperar(BOOT)
    return p


async def main():
    p = await novo()
    await p.js(SETUP)

    # ---------- SEC-01: XSS / HTML injection em dlgInativar ----------
    await p.js("""(()=>{
      byId('profissionais','p1').nome='<img/src=x/onerror=window.__xss=1> Ana';
      criarAgendamento({data:addDays(today(),2),clienteId:'c1',profId:'p1',servicoId:'s1',inicio:600});
      save(); dlgInativar('p1'); return 1})()""")
    r = await p.js("""({open:dlg.open,imgs:dlg.querySelectorAll('img').length,xss:!!window.__xss,esc:dlg.innerHTML.includes('&lt;img/src=x/onerror=window.__xss=1&gt;')})""")
    await p.js("closeDlg(); byId('profissionais','p1').nome='Ana'; db.agendamentos=[]; save()")
    T('SEC-01', 'dlgInativar escapa nome do profissional no aviso de atendimentos futuros (sem injecao HTML)',
      r['open'] and r['imgs'] == 0 and not r['xss'] and r['esc'], r)

    # ---------- SEC-02: Lock screen enforcement & document.title PII leak ----------
    await p.js(f"({SEMEIA_PIN})({json.dumps(PIN)})")
    await p.ir('#/cliente/c1')
    await p.js("segBloquear()")
    await p.esperar(LOCK)
    t_lock = await p.js("document.title")
    await p.js("location.hash='#/cliente/c1'; render()")
    t_after = await p.js("document.title")
    # tentar disparar cliques e submit de negocio enquanto trancado
    r = await p.js("""(()=>{
      const n0=db.clientes.length;
      document.querySelector('[data-act="new-ag"]')?.click();
      const abriuDlg=!!document.querySelector('dialog[open]');
      const f=document.createElement('form'); f.dataset.form='cliente';
      f.innerHTML='<input name="nome" value="Hackeado"><input name="tel" value="(11) 99999-0000"><input name="obs" value="">';
      document.body.appendChild(f); f.requestSubmit(); f.remove();
      locked={motivo:'dados',raw:'{}',erro:'x',resgate:null}; comecarVazio(); const aindaLocked=!!locked; locked=null;
      return {abriuDlg, nDepois:db.clientes.length, n0, aindaLocked};
    })()""")
    T('SEC-02a', 'app trancado nao vaza nome do cliente em document.title (nem apos hashchange)',
      t_lock == 'ZION Agenda bloqueado' and t_after == 'ZION Agenda bloqueado', (t_lock, t_after))
    T('SEC-02b', 'app trancado bloqueia delegadores globais (click, submit de negocio) e comecarVazio()',
      not r['abriuDlg'] and r['nDepois'] == r['n0'] and r['aindaLocked'], r)

    # ---------- SEC-03: Lockout bypass sob QuotaExceededError + concorrencia ----------
    r = await p.js(f"""(async()=>{{
      const orig=Storage.prototype.setItem;
      Storage.prototype.setItem=function(k,v){{if(k==='zion-agenda.seg')throw new DOMException('Quota','QuotaExceededError');return orig.apply(this,arguments)}};
      const res=[];
      for(let i=0;i<5;i++) res.push(await segConferirPin('000000'));
      const tentativa6=await segConferirPin({json.dumps(PIN)});
      const espera=segEsperaMs(segLer());
      Storage.prototype.setItem=orig;
      segMem.ativo=false; segMem.falhas=0; segMem.ate=0;
      const e=segLer(); e.falhas=0; e.ate=0; segGravar(e);
      return {{ok5:res.every(x=>!x.ok), t6:tentativa6, espera}};
    }})()""")
    T('SEC-03a', 'QuotaExceededError em zion-agenda.seg nao zera contador de falhas nem permite bypass do lockout (fallback em memoria)',
      r['ok5'] and r['t6']['ok'] is False and 'Aguarde' in r['t6']['msg'] and r['espera'] > 0, r)

    r = await p.js("""(async()=>{
      const [a,b]=await Promise.all([segConferirPin('000000'), segConferirPin('000000')]);
      const e=segLer(); e.falhas=0; e.ate=0; segGravar(e);
      return {a, b};
    })()""")
    T('SEC-03b', 'chamadas concorrentes a segConferirPin sao serializadas (2a retorna aviso sem corrida)',
      r['b']['ok'] is False and 'andamento' in r['b']['msg'], r)

    # ---------- SEC-04: Fail-closed em seg-backup-ciente ----------
    await p.js("segLiberar()")
    r = await p.js("""(async()=>{
      const salvo=localStorage.getItem('zion-agenda.seg');
      localStorage.setItem('zion-agenda.seg','{corrompido');
      const fd=new FormData(); fd.append('ciente','1');
      let err=''; try{await SEG_FORMS['seg-backup-ciente'](document.createElement('form'), fd);}catch(e){err=e.message}
      const aindaCorrompido=segLer().corrompido===true;
      localStorage.setItem('zion-agenda.seg', salvo);
      return {err, aindaCorrompido};
    })()""")
    T('SEC-04', 'seg-backup-ciente recusa sobrescrever estado corrompido (preserva fail-closed)',
      'ilegível' in r['err'] and r['aindaCorrompido'], r)

    # ---------- SEC-05: WebAuthn RP ID hash, rawId, crossOrigin + reset falhas ----------
    await p.cmd('WebAuthn.enable')
    va = await p.cmd('WebAuthn.addVirtualAuthenticator', options={'protocol': 'ctap2', 'transport': 'internal', 'hasResidentKey': True, 'hasUserVerification': True, 'isUserVerified': True, 'automaticPresenceSimulation': True})
    aid = va['authenticatorId']
    r = await p.js("""(async()=>{
      const id=await bioCriar();
      const ok=await bioVerificar(id);
      const e=segLer(); e.bio={id}; e.falhas=3; e.ate=0; segGravar(e);
      segBloquear();
      await segBioLock();
      const depois=segLer();
      // testar bioVerificar rejeitando credencial com crossOrigin=true (via mock controlado)
      const origGet=navigator.credentials.get.bind(navigator.credentials);
      let rejeitouCross=false;
      navigator.credentials.get=async opts=>{
        const a=await origGet(opts);
        const cd=JSON.parse(new TextDecoder().decode(a.response.clientDataJSON));
        cd.crossOrigin=true;
        const cdBuf=new TextEncoder().encode(JSON.stringify(cd)).buffer;
        return {rawId:a.rawId, response:{clientDataJSON:cdBuf, authenticatorData:a.response.authenticatorData}};
      };
      rejeitouCross = !(await bioVerificar(id));
      navigator.credentials.get=origGet;
      return {ok, bloqueado, falhasDepois:depois.falhas, rejeitouCross};
    })()""")
    await p.cmd('WebAuthn.removeVirtualAuthenticator', authenticatorId=aid)
    await p.js("localStorage.removeItem('zion-agenda.seg'); bloqueado=false;")
    T('SEC-05', 'WebAuthn valida RP ID hash, rawId e crossOrigin; segBioLock zera falhas ao destrancar',
      r['ok'] and not r['bloqueado'] and r['falhasDepois'] == 0 and r['rejeitouCross'], r)

    # ---------- SEC-06: Prototype lookup bypass em FORMAS ----------
    await p.js(SETUP)
    r = await p.js("""(()=>{
      const d=today();
      criarAgendamento({data:d,clienteId:'c1',profId:'p1',servicoId:'s1',inicio:600});
      const f1=tenta(()=>fechar({clienteId:'c1',data:d,forma:'toString'}));
      const f2=tenta(()=>fechar({clienteId:'c1',data:d,forma:'constructor'}));
      const fp=fechar({clienteId:'c1',data:d,pagarAgora:false});
      const rp=tenta(()=>receberPendente(fp.id,'toString'));
      const ac=tenta(()=>addCreditoCliente('c1',50,'valueOf'));
      const fn=formaNome('toString');
      return {f1, f2, rp, ac, fn};
    })()""")
    T('SEC-06', 'prototype keys (toString/constructor/valueOf) recusadas em fechar, receberPendente, addCreditoCliente e formaNome',
      not r['f1']['ok'] and r['f1']['igual'] and not r['f2']['ok'] and not r['rp']['ok'] and not r['ac']['ok'] and r['fn'] == '', r)

    # ---------- SEC-07: validarDb & validarEnvelope integridade ----------
    await p.js(SETUP)
    r = await p.js("""(()=>{
      const d=today();
      const a=criarAgendamento({data:d,clienteId:'c1',profId:'p1',servicoId:'s1',inicio:600});
      const f=fechar({clienteId:'c1',data:d,forma:'pix'});
      const base=JSON.parse(JSON.stringify(db));
      const testa=fn=>{const o=JSON.parse(JSON.stringify(base));fn(o);try{validarDb(o);return 'aceito'}catch(e){return e.message}};
      const seqAjuste=(()=>{const o=JSON.parse(JSON.stringify(base));o.seq=0;o.fechamentos[0].numero='000042';return validarDb(o).seq})();
      let envProto='aceito';
      try{validarEnvelope(JSON.parse('{"formato":"zion-agenda-backup-cifrado","versao":1,"__proto__":{"x":1},"kdf":{"alg":"PBKDF2-SHA256","iteracoes":100000,"sal":"AAAAAAAAAAAAAAAAAAAAAA=="},"cifra":{"alg":"AES-256-GCM","iv":"AAAAAAAAAAAAAAAA"},"dados":"AAAAAAAAAAAAAAAAAAAAAAAA"}'))}catch(e){envProto=e.message}
      return {
        negTotal: testa(o=>{o.fechamentos[0].total=-10}),
        negMov: testa(o=>{o.movimentos[0].valor=-5}),
        blkInv: testa(o=>{o.bloqueios.push({id:'b1',data:d,profId:'p1',inicio:720,fim:660,motivo:'x'})}),
        fechOrfao: testa(o=>{o.agendamentos[0].fechamentoId='naoexiste'}),
        itemOrfao: testa(o=>{o.fechamentos[0].itens.push('naoexiste')}),
        profOrfao: testa(o=>{o.servicos[0].profs.push('naoexiste')}),
        estProfOrfao: testa(o=>{o.fechamentos[0].estornos=[{id:'e1',data:d,hora:'10:00',valor:10,forma:'pix',motivo:'abc',por:'x',comissoes:[{profId:'naoexiste',valor:5}]}]}),
        numDup: testa(o=>{o.fechamentos.push({...o.fechamentos[0],id:'fdup'})}),
        seqAjuste,
        envProto
      };
    })()""")
    T('SEC-07', 'validarDb recusa valores negativos, bloqueios invertidos, refs orfas e numeros duplicados; ajusta seq e validarEnvelope recusa __proto__',
      all(r[k] != 'aceito' for k in ('negTotal', 'negMov', 'blkInv', 'fechOrfao', 'itemOrfao', 'profOrfao', 'estProfOrfao', 'numDup', 'envProto')) and r['seqAjuste'] == 42, r)

    # ---------- SEC-08: sw.js scope & query string ----------
    sw_src = (E.APP / 'sw.js').read_text()
    T('SEC-08', 'sw.js restringe cache ao self.registration.scope, ignora URLs com query string e devolve Response 504 em erro offline',
      'self.registration.scope' in sw_src and '!url.search' in sw_src and 'status: 504' in sw_src)

    # ---------- SEC-09: uid() CSPRNG ----------
    r = await p.js("""(()=>{const s=new Set();for(let i=0;i<500;i++)s.add(uid());return {n:s.size,todosValidos:[...s].every(x=>ID_RE.test(x)&&x.length===12)}})()""")
    T('SEC-09', 'uid() usa CSPRNG com 12 chars URL-safe (ID_RE) e zero colisoes em 500 geracoes no mesmo tick',
      r['n'] == 500 and r['todosValidos'], r)

    # ---------- SEC-10: rel=noopener noreferrer & dlgValor escape ----------
    await p.ir('#/cliente/c1')
    r = await p.js("""(()=>{
      const rel=document.querySelector('a[href^="https://wa.me/"]')?.getAttribute('rel')||'';
      dlgValor('Teste','<img src=x onerror=1>','inicial','data-d="2026-12-02"');
      const imgs=dlg.querySelectorAll('img').length; closeDlg();
      return {rel, imgs};
    })()""")
    T('SEC-10', 'link WhatsApp usa rel="noopener noreferrer" e dlgValor escapa HTML do rotulo',
      'noopener' in r['rel'] and 'noreferrer' in r['rel'] and r['imgs'] == 0, r)

    # ---------- NEG-01: mudarStatus revivendo cancelado ----------
    await p.js(SETUP)
    r = await p.js("""(()=>{
      const d=addDays(today(),2);
      const a1=criarAgendamento({data:d,clienteId:'c1',profId:'p1',servicoId:'s1',inicio:600});
      mudarStatus(a1.id,'cancelado');
      const a2=criarAgendamento({data:d,clienteId:'c2',profId:'p1',servicoId:'s1',inicio:600});
      const rConflito=tenta(()=>mudarStatus(a1.id,'marcado'));
      // cancelar a2, colocar bloqueio, tentar reviver a1 -> recusado
      mudarStatus(a2.id,'cancelado');
      const bk=salvarBloqueio({profId:'p1',data:d,inicio:600,fim:660,motivo:'Folga'});
      const rBloq=tenta(()=>mudarStatus(a1.id,'marcado'));
      removerBloqueio(bk.id);
      // inativar p1 -> recusado
      inativarProfissional('p1');
      const rInat=tenta(()=>mudarStatus(a1.id,'marcado'));
      reativarProfissional('p1');
      // agora livre -> aceito
      const rLivre=tenta(()=>mudarStatus(a1.id,'marcado'));
      return {rConflito, rBloq, rInat, rLivre, stFinal:byId('agendamentos',a1.id).status};
    })()""")
    T('NEG-01', 'mudarStatus impede reviver agendamento cancelado em conflito, sobre bloqueio ou com profissional inativo; permite quando livre',
      not r['rConflito']['ok'] and 'Conflito' in r['rConflito']['msg']
      and not r['rBloq']['ok'] and 'bloqueado' in r['rBloq']['msg']
      and not r['rInat']['ok'] and 'inativo' in r['rInat']['msg']
      and r['rLivre']['ok'] and r['stFinal'] == 'marcado', r)

    # ---------- NEG-02: criarAgendamento validacoes de dominio ----------
    await p.js(SETUP)
    r = await p.js("""(()=>{
      const d=addDays(today(),2);
      return {
        semServ: tenta(()=>criarAgendamento({data:d,clienteId:'c1',profId:'p1',servicoId:'zzz',inicio:600})),
        servInat: tenta(()=>criarAgendamento({data:d,clienteId:'c1',profId:'p1',servicoId:'s3',inicio:600})),
        profInat: tenta(()=>criarAgendamento({data:d,clienteId:'c1',profId:'p4',servicoId:'s1',inicio:600})),
        profNaoAtende: tenta(()=>criarAgendamento({data:d,clienteId:'c1',profId:'p3',servicoId:'s1',inicio:600})),
        profNaoFaz: tenta(()=>criarAgendamento({data:d,clienteId:'c1',profId:'p1',servicoId:'s2',inicio:600})),
        dataInv: tenta(()=>criarAgendamento({data:'2026-99-99',clienteId:'c1',profId:'p1',servicoId:'s1',inicio:600})),
        iniInv: tenta(()=>criarAgendamento({data:d,clienteId:'c1',profId:'p1',servicoId:'s1',inicio:1500})),
        statusPago: tenta(()=>criarAgendamento({data:d,clienteId:'c1',profId:'p1',servicoId:'s1',inicio:600,status:'pago'})),
        obsLonga: tenta(()=>criarAgendamento({data:d,clienteId:'c1',profId:'p1',servicoId:'s1',inicio:600,obs:'x'.repeat(2001)}))
      };
    })()""")
    T('NEG-02', 'criarAgendamento recusa servico/profissional inativo ou inexistente, atende:false, prof fora de s.profs, data/hora/status invalidos e obs > 2000',
      all(not v['ok'] and v['igual'] for v in r.values()), r)

    # ---------- NEG-03: Limites de schema nos formularios + Caixa forma !== conta ----------
    await p.js(SETUP)
    r = await p.js("""(()=>{
      dlgCliente();
      const f=dlg.querySelector('form');
      const mlNome=f.elements.nome.maxLength, mlObs=f.elements.obs.maxLength;
      f.elements.nome.value='A'.repeat(121); f.elements.tel.value='(11) 93333-4444';
      f.requestSubmit();
      const errCli=dlg.querySelector('.err').textContent;
      closeDlg();
      dlgProf();
      const fp=dlg.querySelector('form');
      const stepCom=fp.elements.comissao.step;
      fp.elements.nome.value='P'.repeat(121);
      fp.requestSubmit();
      const errProf=dlg.querySelector('.err').textContent;
      closeDlg();
      dlgMov(today());
      const fm=dlg.querySelector('form');
      fm.elements.titulo.value='M'.repeat(201); fm.elements.valor.value='10';
      fm.requestSubmit();
      const errMovLen=dlg.querySelector('.err').textContent;
      fm.elements.titulo.value='Teste conta';
      const opt=document.createElement('option'); opt.value='conta'; fm.elements.forma.appendChild(opt); fm.elements.forma.value='conta';
      fm.requestSubmit();
      const errMovConta=dlg.querySelector('.err').textContent;
      closeDlg();
      return {mlNome, mlObs, errCli, stepCom, errProf, errMovLen, errMovConta, valido:!!validarDb(JSON.parse(JSON.stringify(db)))};
    })()""")
    T('NEG-03', 'formularios aplicam limites do ESQUEMA (cliente/prof/mov), #pCom aceita decimais (step=0.01) e caixa recusa forma conta',
      r['mlNome'] == 120 and r['mlObs'] == 5000 and '120' in r['errCli'] and r['stepCom'] == '0.01'
      and '120' in r['errProf'] and '200' in r['errMovLen'] and 'inválid' in r['errMovConta'] and r['valido'], r)

    # ---------- NEG-04: addCreditoCliente ----------
    await p.js(SETUP)
    r = await p.js("""(()=>{
      const rCli=tenta(()=>addCreditoCliente('inexistente',50,'pix'));
      const rInf=tenta(()=>addCreditoCliente('c1',Infinity,'pix'));
      const rLim=tenta(()=>addCreditoCliente('c1',1e9+1,'pix'));
      const rDesc=tenta(()=>addCreditoCliente('c1',10,'pix','x'.repeat(201)));
      const rOk=tenta(()=>addCreditoCliente('c1',10.129,'pix','Sinal'));
      return {rCli, rInf, rLim, rDesc, rOk, saldo:saldoCliente('c1')};
    })()""")
    T('NEG-04', 'addCreditoCliente valida cliente, teto, finitude, desc<=200 e normaliza centavos (10.129 -> 10.13)',
      not r['rCli']['ok'] and r['rCli']['igual'] and not r['rInf']['ok'] and not r['rLim']['ok']
      and not r['rDesc']['ok'] and r['rOk']['ok'] and r['saldo'] == 10.13, r)

    # ---------- NEG-05: validarBloqueio na grade e prof ativo ----------
    await p.js(SETUP)
    r = await p.js("""(()=>{
      const d=addDays(today(),2);
      const rForaGrade=tenta(()=>salvarBloqueio({profId:'p1',data:d,inicio:547,fim:600,motivo:'Teste'}));
      const rInativo=tenta(()=>salvarBloqueio({profId:'p4',data:d,inicio:540,fim:600,motivo:'Teste'}));
      // bloqueio antigo fora da grade atual pode ter o motivo editado
      const bk=salvarBloqueio({profId:'p1',data:d,inicio:555,fim:600,motivo:'Antes'});
      const h=horarioPadrao(); h.passo=30; salvarHorario(h);
      const rEdMotivo=tenta(()=>salvarBloqueio({profId:'p1',data:d,inicio:555,fim:600,motivo:'Depois'}, bk.id));
      const rEdHoraNova=tenta(()=>salvarBloqueio({profId:'p1',data:d,inicio:575,fim:600,motivo:'Novo'}, bk.id));
      db.config.horario=horarioPadrao();
      return {rForaGrade, rInativo, rEdMotivo, rEdHoraNova};
    })()""")
    T('NEG-05', 'validarBloqueio exige inicio na grade (RN-11) e profissional ativo; permite editar motivo de bloqueio legado fora da grade',
      not r['rForaGrade']['ok'] and 'grade' in r['rForaGrade']['msg']
      and not r['rInativo']['ok'] and 'inativo' in r['rInativo']['msg']
      and r['rEdMotivo']['ok'] and not r['rEdHoraNova']['ok'], r)

    # ---------- NEG-06: fechar 100% desconto, pendente R$ 0 e desconto negativo na UI ----------
    await p.js(SETUP)
    await p.js("const d=today(); criarAgendamento({data:d,clienteId:'c1',profId:'p1',servicoId:'s1',inicio:600}); save()")
    await p.ir('#/fechamento/c1/' + await p.js("today()"))
    await p.preencher('#fDesc', '-50')
    ui_neg = await p.js("({err:document.querySelector('#fErr').textContent, tot:document.querySelector('#fTot').textContent})")
    r = await p.js("""(()=>{
      const d=today();
      const rPendZero=tenta(()=>fechar({clienteId:'c1',data:d,desconto:100,pagarAgora:false}));
      const rHoraInv=tenta(()=>fechar({clienteId:'c1',data:d,forma:'pix',hora:'99:99'}));
      const rTipoDesc=tenta(()=>fechar({clienteId:'c1',data:d,desconto:true,forma:'pix'}));
      const mvAntes=db.movimentos.length;
      const fZero=fechar({clienteId:'c1',data:d,desconto:100,forma:'pix'});
      const comEst=comissaoEstorno(fZero, 0);
      return {rPendZero, rHoraInv, rTipoDesc, fTotal:fZero.total, mvCriados:db.movimentos.length-mvAntes, comEst};
    })()""")
    T('NEG-06', 'desconto negativo avisa na UI; fechamento 100% desconto nao cria movimento R$ 0,00 nem permite pendente R$ 0,00',
      'negativo' in ui_neg['err'] and '100,00' in ui_neg['tot']
      and not r['rPendZero']['ok'] and not r['rHoraInv']['ok'] and not r['rTipoDesc']['ok']
      and r['fTotal'] == 0 and r['mvCriados'] == 0 and r['comEst'] == [], (ui_neg, r))

    # ---------- NEG-07: Ordenacao numerica de horarios (09:00 vs 17:00) ----------
    await p.js(SETUP)
    r = await p.js("""(()=>{
      const amanha=addDays(today(),1), ontem=addDays(today(),-1);
      criarAgendamento({data:amanha,clienteId:'c1',profId:'p1',servicoId:'s1',inicio:1020}); // 17:00
      criarAgendamento({data:amanha,clienteId:'c1',profId:'p1',servicoId:'s1',inicio:540});  // 09:00
      const aCanc=criarAgendamento({data:ontem,clienteId:'c1',profId:'p1',servicoId:'s1',inicio:1020});
      mudarStatus(aCanc.id,'cancelado');
      const fut=futurosAbertosDoProf('p1').map(a=>a.inicio);
      save(); return {fut};
    })()""")
    await p.ir('#/cliente/c1')
    vis = await p.js("document.querySelector('#view').innerText")
    T('NEG-07', 'ordenacao numerica de horarios: 09:00 (540) vem antes de 17:00 (1020); visita cancelada nao entra em "Ultima visita"',
      r['fut'] == [540, 1020] and '09:00' in vis and 'Última visita\nNenhuma.' in vis, (r, vis[:300]))

    # ---------- NEG-08 & NEG-09: editarAgendamento atende:false e seed schema v5 ----------
    await p.js(SETUP)
    r = await p.js("""(()=>{
      const d=addDays(today(),2);
      const a=criarAgendamento({data:d,clienteId:'c1',profId:'p1',servicoId:'s1',inicio:600});
      db.servicos[0].profs.push('p3');
      const rAt=tenta(()=>editarAgendamento(a.id,{profId:'p3'}));
      seed();
      const seedOk=db.profissionais.every(p=>Array.isArray(p.folgaDias)&&p.almoco===null);
      return {rAt, seedOk};
    })()""")
    T('NEG-08/09', 'editarAgendamento recusa profissional atende:false; seed() inicializa folgaDias e almoco conforme schema v5',
      not r['rAt']['ok'] and 'não atende' in r['rAt']['msg'] and r['seedOk'], r)

    T('ZZ', 'nenhum erro de console nao tratado durante a auditoria',
      not [e for e in p.erros if 'favicon' not in str(e) and 'WebAuthn' not in str(e)], p.erros[:3])


asyncio.run(main())
sys.exit(1 if E.resumo() else 0)
