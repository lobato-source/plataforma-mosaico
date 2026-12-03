// SPDX-License-Identifier: AGPL-3.0-or-later

// Local rules may change each portfolio. Domain identifiers match workAreas.
export const managementProfiles = {
  direcao_geral: {
    label: 'Direção Geral',
    description: 'Acompanhe o projeto da escola, a execução das deliberações do conselho escolar, os recursos e a prestação de contas. Distribua as tarefas da equipe conforme o regimento.',
    domains: ['pedagogica', 'documental', 'financeira', 'pessoas', 'comunidade', 'infraestrutura', 'normativa', 'curriculo', 'equipe', 'aprendizagem', 'escuta'],
  },
  direcao_adjunta: {
    label: 'Direção Adjunta',
    description: 'Organize turnos, equipes, documentos e manutenção. Acompanhe as providências pedagógicas e as tarefas delegadas pela direção. A substituição da direção segue as regras da rede.',
    domains: ['documental', 'pessoas', 'infraestrutura', 'pedagogica', 'comunidade'],
  },
  coordenacao_pedagogica: {
    label: 'Coordenação Pedagógica',
    description: 'Articule o projeto político-pedagógico com o currículo. Acompanhe os planos dos professores, a formação docente, os conselhos de classe e as intervenções de aprendizagem.',
    domains: ['curriculo', 'equipe', 'pedagogica', 'aprendizagem'],
  },
  coordenacao_educacional: {
    label: 'Coordenação Educacional',
    description: 'Acompanhe a trajetória e a permanência dos estudantes. Registre escutas, contatos com as famílias, encaminhamentos e devolutivas e articule o acompanhamento com a equipe escolar.',
    domains: ['escuta', 'aprendizagem', 'comunidade'],
  },
};

export const managementSources = [
  {
    label: 'Lei de Diretrizes e Bases da Educação Nacional · arts. 12 a 15',
    url: 'https://www.planalto.gov.br/ccivil_03/leis/l9394compilado.htm',
    description: 'Os dispositivos tratam das atribuições da escola e dos docentes, da participação da comunidade e da autonomia escolar. A organização da gestão democrática considera a legislação de cada rede.',
  },
  {
    label: 'Inspeção Escolar da SEEDUC/RJ · equipe técnico-administrativo-pedagógica',
    url: 'https://www.inspecaoescolar.educacao.rj.gov.br/cadastramento/etap',
    description: 'A página de cadastramento identifica, na rede pública estadual, direção, direção adjunta, secretaria escolar, coordenação pedagógica e orientação educacional. Remete à Resolução SEEDUC nº 5.664/2018.',
  },
  {
    label: 'Decreto nº 72.846/1973 · orientação educacional, arts. 8º e 9º',
    url: 'https://www.planalto.gov.br/ccivil_03/decreto/1970-1979/d72846.htm',
    description: 'Regulamenta o exercício da profissão de orientador educacional, incluindo o acompanhamento de estudantes e a articulação com famílias e comunidade. A rede define a correspondência entre seus cargos e os perfis do sistema.',
  },
];
