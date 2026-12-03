// SPDX-License-Identifier: AGPL-3.0-or-later
import {managementProfiles} from './management-profiles.mjs';
export const workAreas={
 pedagogica:{name:'Pedagógica',types:['Acompanhamento de indicadores','Plano de ação pedagógica','Conselho de classe','Avaliação institucional']},
 documental:{name:'Administrativa e documental',types:['Protocolo','Ofício ou documento recebido','Documento expedido','Prazo de resposta']},
 financeira:{name:'Financeira',types:['Orçamento previsto','Receita realizada','Despesa prevista','Despesa realizada','Prestação de contas']},
 pessoas:{name:'Pessoas (RH)',types:['Organização de equipe','Distribuição de tarefas','Acolhimento profissional','Formação','Acompanhamento administrativo']},
 comunidade:{name:'Comunicação e comunidade',types:['Reunião com famílias','Consulta à comunidade','Comunicado','Encaminhamento de demanda']},
 infraestrutura:{name:'Infraestrutura e segurança',types:['Vistoria','Manutenção','Acessibilidade','Plano de prevenção','Providência de segurança']},
 normativa:{name:'Jurídica e normativa',types:['Ato normativo','Adequação do regimento','Consulta à instância competente','Acompanhamento de prazo']},
 curriculo:{name:'Planejamento e currículo',types:['Execução do PPP','Plano de aula ou ensino','Alinhamento curricular','Projeto pedagógico','Seleção de materiais']},
 equipe:{name:'Equipe docente',types:['Formação continuada','Observação de aula','Devolutiva formativa','Acolhimento docente','Reunião ou conselho']},
 aprendizagem:{name:'Aprendizagem e permanência',types:['Análise de resultados','Portfólio e evidências','Intervenção pedagógica','Busca ativa e permanência','Avaliação dos apoios']},
 escuta:{name:'Famílias, escuta e mediação',types:['Escuta de estudante','Conversa com família','Mediação de conflito','Articulação com direção','Retorno à comunidade']},
};
export const managementFunctions=[...Object.values(managementProfiles).map(p=>p.label),'Secretaria'];
export function managementForNetwork(network,position){
 if(position==='Secretaria')return {label:'Secretaria',description:'Documentação escolar e comunicação da unidade.',domains:['documental','comunidade']};
 const match=Object.entries(managementProfiles).find(([,p])=>p.label===position);
 if(!match)return null;
 const [key,base]=match;
 const override=network?.managementRules?.[key];
 return override?{...base,label:override.label,domains:override.domains}:base;
}
export function areasFor(user){
 if(user.role==='admin')return Object.keys(workAreas);
 if(user.role!=='gestao')return [];
 return user.managementDomains||managementForNetwork(null,user.function)?.domains||[];
}
export function domainAllowed(user,...domains){
 return user.role==='admin'||user.role==='gestao'&&domains.some(key=>areasFor(user).includes(key));
}
export function officeKey(user){
 if(user.role!=='gestao')return '';
 if(user.function==='Secretaria')return 'secretaria';
 return Object.keys(managementProfiles).find(key=>managementProfiles[key].label===user.function)||'';
}
export function canReadOffice(user,record){
 const office=officeKey(user);
 return user.role==='admin'||user.role==='gestao'&&areasFor(user).includes(record.area)&&(!record.office||record.office===office||office==='direcao_geral');
}
export const workStatus=['A planejar','Em andamento','Aguardando retorno','Concluído'];
export const mapColors=['#245e7a','#126b62','#825429','#754e82','#943b48','#365395'];

export const mapMaxDepth=12;
export const mapMaxNodes=100;

export function mapTreeError(nodes) {
 if(!Array.isArray(nodes)||nodes.length<1||nodes.length>mapMaxNodes)return 'Use de 1 a 100 tópicos.';
 const byId=new Map();
 let roots=0;
 for(const node of nodes){
  if(!node||typeof node.id!=='string'||!/^[a-zA-Z0-9_-]{1,80}$/.test(node.id)||byId.has(node.id))
   return 'Tópico repetido ou inválido.';
  if(typeof node.parent!=='string')return 'Ramo de origem inválido.';
  if(node.parent==='')roots++;
  byId.set(node.id,node);
 }
 if(roots!==1)return 'O mapa precisa de um único tema central.';
 for(const node of nodes){
  let cursor=node;
  let depth=0;
  while(cursor.parent){
   cursor=byId.get(cursor.parent);
   if(!cursor||++depth>mapMaxDepth)return 'Relação circular, ramo sem origem ou mais de 12 níveis.';
  }
 }
 return '';
}

export function mapNodesError(nodes) {
 const error=mapTreeError(nodes);
 if(error)return error;
 for(const {label,note,color} of nodes){
  if(typeof label!=='string'||!label.trim()||label.length>110)return 'Cada tópico precisa de um título de até 110 caracteres.';
  if(typeof note!=='string'||note.length>1800)return 'Anotação de tópico inválida.';
  if(!mapColors.includes(color))return 'Cor de tópico inválida.';
 }
 return '';
}
