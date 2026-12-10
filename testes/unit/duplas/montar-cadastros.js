import { montarAgenda } from './montar-dominio.js';
import { ClientesService } from '../../../src/domain/clientes/clientes.service.js';
import { EquipeService } from '../../../src/domain/equipe/equipe.service.js';
import { ServicosService } from '../../../src/domain/servicos/servicos.service.js';
import { ConfiguracaoService } from '../../../src/domain/configuracao/configuracao.service.js';
import { RelogioFixo } from './relogio-fixo.js';
import { IdsSequenciais } from './ids-sequenciais.js';

/** Serviços de cadastro sobre a base de exemplo (p1 Ana, s1 Corte, c1 Renata, a1 fechado em 2026-12-03). */
export function montarCadastros(ajusta, hoje = '2026-12-03') {
  const base = montarAgenda(ajusta, hoje);
  const dep = { estado: base.estado, ids: new IdsSequenciais('n'), relogio: new RelogioFixo(hoje, '10:00'), consulta: base.consulta };
  return { ...base, clientes: new ClientesService(dep), equipe: new EquipeService({ ...dep, horario: base.horario }), servicos: new ServicosService(dep), configuracao: new ConfiguracaoService(dep) };
}
