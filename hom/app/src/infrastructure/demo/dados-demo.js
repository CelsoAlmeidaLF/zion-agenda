// @ts-nocheck
import { DadosDemoPort } from '../../application/ports/dados-demo.port.js';
import { estadoVazio } from '../../domain/estado/estado-inicial.js';
import { DataISO } from '../../domain/compartilhado/data-iso.js';
import { Hora } from '../../domain/compartilhado/hora.js';
/**
 * Dados de demonstração (a partir das telas do canvas), montados pelos serviços de domínio como na 0.8.0.
 * Só monta em memória: quem chama (CarregarDemoUseCase) grava. Os ids de profissional, serviço e cliente são fixos (p1..p8, s1..s19, c1..c15).
 */
export class DadosDemoPadrao extends DadosDemoPort {
    #estado;
    #ids;
    #relogio;
    #agenda;
    #fechamentos;
    /** @param {{estado: object, ids: object, relogio: object, agenda: object, fechamentos: object}} deps */
    constructor({ estado, ids, relogio, agenda, fechamentos }) { super(); this.#estado = estado; this.#ids = ids; this.#relogio = relogio; this.#agenda = agenda; this.#fechamentos = fechamentos; }
    montar() {
        const e = this.#estado, ids = this.#ids, relogio = this.#relogio, agenda = this.#agenda, fechamentos = this.#fechamentos;
        e.db = estadoVazio();
        const P = (id, nome, area, cor, anel, bg, comissao, atende = true) => e.db.profissionais.push({ id, nome, area, cor, anel, bg, comissao, atende, ativo: true, folgaDias: [], almoco: null, tel: '', aniversario: '' });
        P('p1', 'Patrícia', 'Gerência', '#2a8ad6', '#2a8ad6', '#e9f3fb', 50);
        P('p2', 'Camila Rocha', 'Estética', '#9a6fd0', '#9a6fd0', '#f6f1fb', 40);
        P('p3', 'Juliana Prado', 'Cabelos', '#6aae5c', '#8cc97e', '#f3f9f1', 40);
        P('p4', 'Diego Martins', 'Cabelos', '#4e8f42', '#8cc97e', '#f3f9f1', 40);
        P('p5', 'Thaís Moura', 'Manicure', '#2f9a83', '#3aa58e', '#eef8f5', 42);
        P('p6', 'Bianca Lopes', 'Manicure', '#c07a2c', '#3aa58e', '#fbf4ec', 42);
        P('p7', 'Sueli Andrade', 'Manicure', '#a85a6e', '#3aa58e', '#f9eff2', 42);
        P('p8', 'Recepção', 'Recepção', '#b39a3e', '#b39a3e', '#f8f5ea', 0, false);
        const S = (id, cat, nome, preco, duracao, profs) => e.db.servicos.push({ id, categoria: cat, nome, preco, duracao, profs, ativo: true });
        const est = ['p1', 'p2'], man = ['p5', 'p6', 'p7'], cab = ['p3', 'p4'];
        S('s1', 'Sobrancelha', 'Design de sobrancelha', 50, 40, est);
        S('s2', 'Sobrancelha', 'Design + Buço - COMBO', 70, 60, est);
        S('s3', 'Sobrancelha', 'Design com henna', 65, 50, est);
        S('s4', 'Cílios', 'Alongamento de cílios - Fio a fio', 140, 120, est);
        S('s5', 'Cílios', 'Alongamento de cílios - Volume 3D', 175, 120, est);
        S('s6', 'Cílios', 'Lash lifting', 150, 120, est);
        S('s7', 'Cílios', 'Manutenção 3D | 4D', 130, 120, est);
        S('s8', 'Cílios', 'Manutenção Fox', 140, 90, est);
        S('s9', 'Cílios', 'Manutenção Brasileiro', 150, 120, est);
        S('s10', 'Manicure', 'Mão', 40, 30, man);
        S('s11', 'Manicure', 'Pé', 45, 30, man);
        S('s12', 'Manicure', 'Esmaltação tradicional', 25, 30, man);
        S('s13', 'Manicure', 'Mão & Pé Casadinho - COMBO', 75, 90, man);
        S('s14', 'Manicure', 'Blindagem', 60, 60, man);
        S('s15', 'Manicure', 'Esmaltação em gel no pé', 80, 60, man);
        S('s16', 'Manicure', 'Manutenção banho de gel', 120, 90, man);
        S('s17', 'Cabelos', 'Escova', 70, 45, cab);
        S('s18', 'Cabelos', 'Escova + Hidratação', 120, 90, cab);
        S('s19', 'Cabelos', 'Corte feminino', 90, 60, cab);
        const C = (id, nome, tel, obs = '') => e.db.clientes.push({ id, nome, tel, obs, criadoEm: relogio.hoje(), aniversario: '' });
        C('c1', 'Renata Oliveira', '(11) 90000-1234', 'Prefere linha, mas aceita pinça e cera com a Camila.');
        C('c2', 'Maria Souza', '(11) 90000-0110');
        C('c3', 'Cristina Alves', '(11) 90000-0111');
        C('c4', 'Natália Ribeiro', '(11) 90000-0112');
        C('c5', 'Bianca Torres', '(11) 90000-0113');
        C('c6', 'Silvia Brandão', '(11) 90000-0114');
        C('c7', 'Carolina Pires', '(11) 90000-0115');
        C('c8', 'Ana Lúcia Prado', '(11) 90000-0116');
        C('c9', 'Cíntia Moraes', '(11) 90000-0117');
        C('c10', 'Karina Duarte', '(11) 90000-0118');
        C('c11', 'Viviane Freitas', '(11) 90000-0119');
        C('c12', 'Carla Santos', '(11) 90000-0120');
        C('c13', 'Adriana Barreto', '(11) 90000-0104');
        C('c14', 'Aline Matsuda', '(11) 90000-0105', 'Crédito do vale-presente do Day Spa para a irmã.');
        C('c15', 'Fernanda Azevedo', '(11) 90000-0121');
        const D0 = relogio.hoje(), D1 = DataISO.somarDias(D0, 1), Dm = DataISO.somarDias(D0, -14);
        const A = (data, c, p, s, h, st = 'confirmado') => agenda.criarAgendamento({ data, clienteId: c, profId: p, servicoId: s, inicio: Hora.paraMinutos(h), status: st });
        // histórico da Renata (há 14 dias) → fechado e pago
        A(Dm, 'c1', 'p2', 's2', '12:30');
        A(Dm, 'c1', 'p6', 's10', '12:30');
        fechamentos.fechar({ clienteId: 'c1', data: Dm, forma: 'pix', dataFech: Dm, hora: '13:40' });
        e.db.contaCliente.push({ id: ids.novo(), clienteId: 'c14', data: Dm, hora: '10:00', desc: 'Vale-presente Day Spa', por: 'Patrícia', valor: 150, forma: 'pix' });
        // hoje
        A(D0, 'c11', 'p5', 's16', '09:00');
        A(D0, 'c11', 'p5', 's11', '10:30');
        A(D0, 'c12', 'p3', 's18', '09:30');
        A(D0, 'c15', 'p6', 's10', '11:00');
        A(D0, 'c6', 'p2', 's6', '13:00', 'iniciado');
        A(D0, 'c7', 'p7', 's13', '14:00', 'espera');
        A(D0, 'c8', 'p4', 's19', '15:00', 'marcado');
        A(D0, 'c9', 'p6', 's14', '16:00', 'confirmado');
        fechamentos.fechar({ clienteId: 'c11', data: D0, forma: 'credito', hora: '11:05' });
        fechamentos.fechar({ clienteId: 'c12', data: D0, forma: 'dinheiro', hora: '11:10' });
        fechamentos.fechar({ clienteId: 'c15', data: D0, forma: 'pix', hora: '11:35' });
        e.db.movimentos.push({ id: ids.novo(), data: D0, hora: '12:20', tipo: 'saida', cat: 'Saída', titulo: 'Compra de materiais', desc: 'Por: Patrícia', valor: 140, forma: 'pix' });
        // amanhã (tela "Agenda (grade)")
        e.db.bloqueios.push({ id: ids.novo(), data: D1, profId: 'p1', inicio: 8 * 60, fim: 20 * 60, motivo: 'Ausência' });
        e.db.bloqueios.push({ id: ids.novo(), data: D1, profId: 'p2', inicio: Hora.paraMinutos('13:00'), fim: Hora.paraMinutos('14:00'), motivo: 'Almoço' });
        A(D1, 'c2', 'p2', 's7', '10:00');
        A(D1, 'c1', 'p2', 's2', '12:00');
        A(D1, 'c1', 'p6', 's10', '11:30');
        A(D1, 'c1', 'p7', 's12', '12:00');
        A(D1, 'c3', 'p2', 's8', '14:00');
        A(D1, 'c3', 'p2', 's1', '15:30', 'marcado');
        A(D1, 'c4', 'p2', 's9', '16:30', 'marcado');
        A(D1, 'c5', 'p3', 's18', '11:00');
        A(D1, 'c6', 'p5', 's14', '08:00');
        A(D1, 'c6', 'p5', 's15', '09:00');
        A(D1, 'c10', 'p6', 's13', '10:00', 'marcado');
        A(D1, 'c13', 'p4', 's17', '09:00');
    }
}
