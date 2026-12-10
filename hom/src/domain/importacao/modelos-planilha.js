// @ts-nocheck
/* Modelos prontos para Excel (.xlsx multi-aba) e CSV: dados puros. Movido do legado sem alteração. */
export const MODELOS_PLANILHA = {
    profissionais: {
        aba: 'Profissionais', rotulo: 'Profissionais', arquivo: 'zion-agenda-modelo-profissionais.csv',
        linhas: [
            ['nome', 'comissao', 'cor', 'atende', 'folgas', 'almoco_inicio', 'almoco_fim', 'servicos'],
            ['Ana Paula', '40', '#2f9a83', 'sim', 'dom', '12:00', '13:00', 'Corte feminino, Escova'],
            ['Bia Santos', '45', '#9a6fd0', 'sim', 'dom,seg', '', '', 'Manicure']
        ]
    },
    servicos: {
        aba: 'Servicos', rotulo: 'Serviços', arquivo: 'zion-agenda-modelo-servicos.csv',
        linhas: [
            ['nome', 'categoria', 'preco', 'duracao', 'profissionais'],
            ['Corte feminino', 'Cabelos', '90,00', '60', 'Ana Paula'],
            ['Escova', 'Cabelos', '70,00', '45', 'Ana Paula'],
            ['Manicure', 'Unhas', '45,00', '30', 'Bia Santos']
        ]
    },
    clientes: {
        aba: 'Clientes', rotulo: 'Clientes', arquivo: 'zion-agenda-modelo-clientes.csv',
        linhas: [
            ['nome', 'celular', 'aniversario', 'observacoes'],
            ['Maria Oliveira', '(11) 99999-1111', '15/03', 'Prefere atendimento pela manhã'],
            ['Carla Souza', '(11) 98888-2222', '', '']
        ]
    }
};
/** tipos aceitos na importação (o domínio só precisa destes; os textos dos modelos são dado da tela) */
export const TIPOS_PLANILHA = Object.freeze(Object.keys(MODELOS_PLANILHA));
