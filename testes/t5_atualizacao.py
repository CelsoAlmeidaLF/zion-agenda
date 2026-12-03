"""ATUALIZACAO REAL v0.1.4 -> HEAD pelo service worker, com dados de uma usuaria de verdade.

Fluxo: serve o app do commit 237484b (chave studioAgenda.v1, SW zion-agenda-v0.1.4), cria dados pela
propria interface/regras da v0.1.4, troca o que o servidor entrega para o HEAD (como um deploy no Pages),
deixa o SW antigo detectar e instalar o novo e confere: nenhum dado se perde, o app abre direto
(sem tela de recuperacao), a chave antiga e migrada com copia de seguranca, cache de outro app fica.
Cenarios: A) base de exemplo da v0.1.4 + movimento real; B) base propria (sem exemplo, com casos de borda
que a v0.1.4 aceitava); C) o mesmo com o cache HTTP quente (atualizacao em menos de 10 min do deploy anterior).
Servidor imita o GitHub Pages (Cache-Control: max-age=600); o cenario A/B limpa o cache HTTP entre as fases
(passa-se mais de 10 minutos entre as visitas); o C nao limpa.
"""
import asyncio, json, os, shutil, subprocess, sys, tempfile, threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import lib as E
from lib import T

COMMIT_ANTIGO = os.environ.get('ZION_COMMIT_ANTIGO', '237484b')

ROOT = [None]
class H(SimpleHTTPRequestHandler):
    def translate_path(self, path):   # raiz lida a CADA pedido (o Chrome abre conexoes antes e envia o pedido depois do deploy)
        self.directory = str(ROOT[0])
        return super().translate_path(path)
    def log_message(self, *a): pass
    def end_headers(self):
        self.send_header('Cache-Control', 'max-age=600')  # como o GitHub Pages
        super().end_headers()

def extrair_antigo(destino):
    git = subprocess.run(['git', '-C', str(E.APP), 'archive', COMMIT_ANTIGO], capture_output=True, check=True).stdout
    subprocess.run(['tar', '-x', '-C', str(destino)], input=git, check=True)

# Dados criados na v0.1.4: so por suas funcoes e dialogos (nada de gravar JSON na mao).
CRIAR = r"""(async()=>{
  const sub=async(open,vals,extra)=>{open();const f=dlg.querySelector('form');for(const [k,v] of Object.entries(vals)){f.elements[k].value=v}
    if(extra)extra(f);f.requestSubmit();await new Promise(r=>setTimeout(r,60));const e=dlg.querySelector('.err');return e?e.textContent:''};
  const modo=%MODO%;
  if(modo==='propria'){ db=emptyDb(); db.profissionais.push({id:'px',nome:'Fabiane',area:'Gerência',cor:'#2a8ad6',anel:'#2a8ad6',bg:'#e9f3fb',comissao:50,atende:true,ativo:true}); save(); render(); }
  const erros=[];
  // cliente, profissional (comissao decimal), servico (milhar e virgula), lancamento no caixa - tudo pelos dialogos
  erros.push(await sub(()=>dlgCliente(),{nome:'Ana Beatriz Çavalcante',tel:'(21) 98765-4321',obs:'Alergia a <esmalte> & "acetona" — não esquecer'}));
  erros.push(await sub(()=>dlgProf(),{nome:'Lu',area:'Manicure',comissao:'42',cor:'#aa3366',atende:'1'}));
  erros.push(await sub(()=>dlgServ(),{nome:'Mão e pé',categoria:'Manicure',preco:'1.234,50',duracao:'90'},f=>{f.querySelector('input[name=profs]').checked=true}));
  erros.push(await sub(()=>dlgMov(today()),{tipo:'saida',titulo:'Compra de esmaltes',valor:'89,90',forma:'pix'}));
  const cli=db.clientes.find(c=>c.nome==='Ana Beatriz Çavalcante'), prof=db.profissionais.find(p=>p.nome==='Lu'), serv=db.servicos.find(s=>s.nome==='Mão e pé');
  const hoje=today(), ontem=addDays(hoje,-1), amanha=addDays(hoje,1);
  const ag=(d,ini,st)=>criarAgendamento({data:d,clienteId:cli.id,profId:prof.id,servicoId:serv.id,inicio:ini,status:st});
  const a1=ag(ontem,540), a2=ag(ontem,660), a3=ag(hoje,1020), a4=ag(amanha,600,'confirmado'), a5=ag(amanha,720,'espera');
  mudarStatus(a5.id,'cancelado');
  fechar({clienteId:cli.id,data:ontem,desconto:34.5,gorjeta:10,forma:'dinheiro'});          // pago, com desconto e gorjeta
  db.agendamentos.find(a=>a.id===a3.id).status='atrasado';
  addCreditoCliente(cli.id,200,'pix','Credito inicial');
  db.caixaInicial[hoje]=150.5;
  db.bloqueios.push({id:uid(),data:amanha,profId:prof.id,inicio:EXPEDIENTE.inicio,fim:EXPEDIENTE.inicio+60,motivo:'Dentista'});
  const a6=ag(addDays(hoje,2),600); db.agendamentos.find(a=>a.id===a6.id).fechamentoId=null;
  fechar({clienteId:cli.id,data:addDays(hoje,2),pagarAgora:false});                          // fiado: pendente
  save();
  return {erros:erros.filter(Boolean),n:{cli:db.clientes.length,ag:db.agendamentos.length,fech:db.fechamentos.length,mov:db.movimentos.length,com:db.comissoes.length,cc:db.contaCliente.length}}
})()"""

CONF = "window.__confirms=[];window.confirm=m=>{__confirms.push(m);return true}"

async def cenario(rotulo, modo, cache_quente):
    TK = T  # NB-01 corrigido no sw.js (addAll com cache:'reload'): sem marca de defeito conhecido
    antigo = Path(tempfile.mkdtemp(prefix='zion-v014-'))
    extrair_antigo(antigo)
    ROOT[0] = antigo
    srv = ThreadingHTTPServer(('127.0.0.1', 0), H)
    porta = srv.server_address[1]
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    parar, pc = E.subir_chrome('zion-upd-')
    E.PORTA_CDP = pc
    base = f'http://localhost:{porta}/'
    try:
        p = await E.conectar(E.abrir_aba('about:blank'), 390, 844)
        await p.cmd('Network.enable')
        await p.cmd('Page.addScriptToEvaluateOnNewDocument', source=CONF)
        await p.cmd('Page.navigate', url=base)
        await p.esperar("typeof db!=='undefined' && document.querySelector('#view').innerHTML.length>10")
        assert await E.ate(p, "(async()=>{const r=await navigator.serviceWorker.getRegistration();return r&&r.active&&r.active.state==='activated'&&(await caches.keys()).includes('zion-agenda-v0.1.4')})()"), 'SW v0.1.4 nao ativou'
        info = await p.js("(async()=>({ks:await caches.keys(),ver:document.querySelector('.ver').textContent,key:Object.keys(localStorage)}))()")
        T(f'{rotulo}-0', 'ponto de partida: v0.1.4 instalada (cache zion-agenda-v0.1.4, chave studioAgenda.v1)', 'zion-agenda-v0.1.4' in info['ks'] and 'studioAgenda.v1' in info['key'] and 'v0.1' in info['ver'], info)
        r = await p.js(CRIAR.replace('%MODO%', json.dumps(modo)))
        T(f'{rotulo}-1', 'dados criados pela propria v0.1.4 (dialogos e regras), sem erro de validacao', r['erros'] == [], r)
        await p.js("(async()=>{await caches.open('studio-agenda-completo-v1.6.2');await caches.open('outro-app-v1')})()")  # outro app na mesma origem
        antes_raw = await p.js("localStorage.getItem('studioAgenda.v1')")
        antes = json.loads(antes_raw)

        # ---- deploy: o que o servidor entrega vira o HEAD
        if not cache_quente:
            await p.cmd('Network.clearBrowserCache')  # passaram-se mais de 10 minutos
        ROOT[0] = E.APP
        # a usuaria abre o app: o SW antigo serve a v0.1.4 do cache e, em segundo plano, descobre o sw.js novo
        await p.cmd('Page.navigate', url=base)
        await p.esperar("typeof db!=='undefined'")
        # O Chrome so refaz a checagem do sw.js em navegacao se a ultima passou de 24 h; aqui e a propria checagem que se dispara,
        # exatamente o que o navegador faz nessa abertura (reg.update()).
        antes_upd = await p.js("(async()=>{const r=await navigator.serviceWorker.getRegistration();await r.update();return 1})()")
        for _ in range(80):   # espera por estado: cache do SW novo presente e o antigo removido
            ks = await p.js("caches.keys()")
            if E.CACHE_ATUAL in ks and 'zion-agenda-v0.1.4' not in ks: break
            await asyncio.sleep(0.25)
        ks = await p.js("caches.keys()")
        T(f'{rotulo}-2', 'SW novo instalou e ativou sozinho; cache antigo do ZION removido; cache de outro app preservado',
          E.CACHE_ATUAL in ks and 'zion-agenda-v0.1.4' not in ks and 'studio-agenda-completo-v1.6.2' in ks and 'outro-app-v1' in ks, ks)
        if cache_quente:
            idx = await p.js(f"(async()=>{{const c=await caches.open({json.dumps(E.CACHE_ATUAL)});const r=await c.match('./index.html');const t=r?await r.text():'';return {{temProgramJs:t.includes('src/program.js'),inline:t.includes('const KEY')}}}})()")
            print(f'  [info] C: index.html dentro do cache {E.CACHE_ATUAL} -> {idx}', flush=True)
        raw_meio = await p.js("localStorage.getItem('studioAgenda.v1')")
        T(f'{rotulo}-3', 'ate recarregar, os dados continuam intactos (nenhuma gravacao durante a troca do SW)', raw_meio == antes_raw or 'zion-agenda.v1' in await p.js("Object.keys(localStorage)"), 'mudou durante a troca')

        # ---- a usuaria reabre: pode precisar de ate 2 aberturas se a troca ainda nao tinha terminado
        aberturas = 0
        for _ in range(4):
            await p.cmd('Page.navigate', url=base)
            await p.esperar("typeof db!=='undefined' && document.querySelector('#view').innerHTML.length>10")
            aberturas += 1
            if f'v{E.VERSAO}' in await p.js("document.querySelector('#ver')?document.querySelector('#ver').textContent:''"): break
            await asyncio.sleep(0.5)
        est = await p.js("""({ver:document.querySelector('#ver')&&document.querySelector('#ver').textContent,locked:(typeof locked!=='undefined'&&locked)?locked.motivo:null,
            view:document.querySelector('#view').textContent,rescue:document.querySelectorAll('[data-act^=rescue]').length,
            keys:Object.keys(localStorage).sort(),err:document.querySelector('#alertas')?document.querySelector('#alertas').textContent:'',
            ctrl:!!navigator.serviceWorker.controller})""")
        TK(f'{rotulo}-4', f'app novo abre direto (v{E.VERSAO}, {aberturas} abertura(s) apos o deploy), sem tela de recuperacao e sem bloqueio',
          est['ver'] == f'ZION Agenda v{E.VERSAO}' and not est['locked'] and est['rescue'] == 0 and 'não puderam ser lidos' not in est['view'], {k: est[k] for k in ('ver', 'locked', 'rescue')})
        TK(f'{rotulo}-4b', 'a primeira reabertura depois da instalacao do SW novo ja traz o app novo', aberturas == 1, f'{aberturas} aberturas')
        TK(f'{rotulo}-5', 'chave migrada: zion-agenda.v1 existe, studioAgenda.v1 removida, copia de seguranca zion-agenda.bak',
          'zion-agenda.v1' in est['keys'] and 'studioAgenda.v1' not in est['keys'] and 'zion-agenda.bak' in est['keys'], est['keys'])
        bak = await p.js("JSON.parse(localStorage.getItem('zion-agenda.bak')||'null')")
        TK(f'{rotulo}-6', 'a copia de seguranca guarda exatamente o texto original da v0.1.4', bak and bak.get('motivo') == 'migracao-chave-antiga' and bak.get('dados') == antes_raw, (bak or {}).get('motivo'))
        bruto = await p.js("localStorage.getItem('zion-agenda.v1')")
        if bruto is None:
            TK(f'{rotulo}-7', 'dados na chave nova', False, 'zion-agenda.v1 ausente')
            return
        depois = json.loads(bruto)
        difs = []
        for k, v in antes.items():
            if k == 'v': continue
            dep = depois.get(k)
            NOVOS = {'profissionais': ('folgaDias', 'almoco'), 'agendamentos': ('comissaoPct',)}  # v3 -> v4 acrescenta so estes campos
            if k in NOVOS and isinstance(dep, list): dep = [{kk: vv for kk, vv in x.items() if kk not in NOVOS[k]} for x in dep]
            if k == 'config' and isinstance(dep, dict): dep = {kk: vv for kk, vv in dep.items() if kk not in ('horario', 'comissaoPeriodo', 'lembreteBackupDias', 'seguranca')}  # campos acrescentados nas v4 e v5
            if k == 'fechamentos' and isinstance(dep, list):  # v2 -> v3 acrescenta estornos: [] (so isso pode mudar)
                dep = [{kk: vv for kk, vv in f.items() if not (kk == 'estornos' and vv == [])} for f in dep]
            if dep != v: difs.append(k)
        TK(f'{rotulo}-7', 'nenhum dado se perde ou muda: todas as colecoes iguais (clientes, agendamentos, fechamentos, movimentos, comissoes, conta, bloqueios, caixa)', not difs and depois['v'] == 5, {'colecoes_diferentes': difs, 'v': depois.get('v')})
        # o app usa os dados de verdade: rotas com os registros, sem erro de console
        p.erros.clear()
        tela = {}
        for rota in ['agenda', 'comandas', 'caixa', 'clientes', 'equipe', 'servicos']:
            await p.js(f"location.hash='#/{rota}'"); await asyncio.sleep(0.25)
            tela[rota] = await p.js("document.querySelector('#view').textContent")
        cid = await p.js("db.clientes.find(c=>c.nome==='Ana Beatriz Çavalcante') && db.clientes.find(c=>c.nome==='Ana Beatriz Çavalcante').id")
        await p.js(f"location.hash='#/cliente/{cid}?tab=conta'"); await asyncio.sleep(0.3)
        conta = await p.js("document.querySelector('#view').textContent")
        T(f'{rotulo}-8', 'telas mostram os dados antigos (cliente com acento/HTML na observacao, servico 1.234,50, saldo, caixa) sem erro de console',
          'Ana Beatriz' in tela['clientes'] and 'Mão e pé' in tela['servicos'] and '1.234,50' in tela['servicos'] and '89,90' in tela['caixa'] and '200,00' in conta and not [e for e in p.erros if e], (p.erros[:2], [r for r, t in tela.items() if not t]))
        xss = await p.js("({img:document.querySelectorAll('#view img').length,esm:document.querySelector('#view').innerHTML.includes('&lt;esmalte&gt;')})")
        await p.js(f"location.hash='#/cliente/{cid}'"); await asyncio.sleep(0.3)
        obs = await p.js("document.querySelector('#view').innerHTML.includes('&lt;esmalte&gt;')")
        T(f'{rotulo}-9', 'observacao com <tag> aparece como texto (escapada), nao como HTML', obs and xss['img'] == 0, (obs, xss))
        # escrever na base migrada funciona e persiste; a v0.3.0 continua offline
        await p.js("document.querySelector('[data-act=new-cli]')||(location.hash='#/clientes')"); await asyncio.sleep(0.2)
        await p.js("location.hash='#/clientes'"); await asyncio.sleep(0.2)
        await p.js("document.querySelector('[data-act=new-cli]').click()")
        await p.js("(()=>{const f=dlg.querySelector('form');f.elements.nome.value='Nova Pos Update';f.elements.tel.value='(21) 97000-1111';f.requestSubmit()})()"); await asyncio.sleep(0.3)
        await p.cmd('Page.reload')
        await p.esperar("typeof db!=='undefined' && document.querySelector('#view').innerHTML.length>10")
        pers = await p.js("db.clientes.some(c=>c.nome==='Nova Pos Update') && db.clientes.some(c=>c.nome==='Ana Beatriz Çavalcante') && !locked")
        T(f'{rotulo}-10', 'cadastro novo apos a atualizacao persiste no F5 junto com os dados antigos', pers)
        await p.cmd('Network.emulateNetworkConditions', offline=True, latency=0, downloadThroughput=-1, uploadThroughput=-1)
        await p.cmd('Page.reload')
        await p.esperar("typeof db!=='undefined' && document.querySelector('#view').innerHTML.length>50")
        off = await p.js("document.querySelector('#ver').textContent")
        T(f'{rotulo}-11', f'depois da atualizacao o app abre offline na v{E.VERSAO}', off == f'ZION Agenda v{E.VERSAO}', off)
    finally:
        parar(); srv.shutdown(); shutil.rmtree(antigo, ignore_errors=True)

async def main():
    # A e B: cache HTTP "frio" (passaram >10 min). C: cache HTTP "quente" (o deploy sai logo depois da visita).
    await cenario('A', 'exemplo', False)
    await cenario('B', 'propria', False)
    await cenario('C', 'propria', True)

if __name__ == '__main__':
    asyncio.run(main())
    sys.exit(1 if E.resumo() else 0)
