// SPDX-License-Identifier: AGPL-3.0-or-later
import {bulletinKinds,schoolPostList} from './student-portal.mjs';
import {councilPeople,trackingView,wireCalendarFilter} from './school-records.mjs';
import {amendmentPanel} from './amendment-view.mjs';
import {parseDelimited,readWorkbook,readListText} from './import.mjs';
import {mountStudentImport} from './student-import.mjs';
import {readFileText} from './file-text.mjs';
import {SUPPORT_URL,REPOSITORY_URL} from './project.mjs';
import {grantsScreen,managementRuleScreen} from './function-views.mjs';
import {areasFor,managementFunctions,domainAllowed} from './work-areas.mjs';
import {workViews} from './work-views.mjs';
import {educationViews} from './education-views.mjs';
import {wireClassStage,isGradedStage,schoolLevelLabel} from './school-stages.mjs';
import {policyFor,initialItems,periodResult,underRecovery,stages,educationalIncidents} from './education-rules.mjs';
import {renderNavigation} from './navigation.mjs';
import {schoolPackageScreen} from './roster-package.mjs';
import {calendarFor,calendarModes,defaultPeriods,periodLabel,lessonPeriod,calendarUsed} from './periods.mjs';
let ctx;export function initPlatform(context){ctx=context;}
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const get=()=>ctx.get(),state=()=>get().state,user=()=>get().data.user;
const management=()=>['admin','gestao'].includes(user().role);
const sorted=a=>[...a].sort((x,y)=>String(x.name).localeCompare(String(y.name),'pt-BR',{sensitivity:'base'}));
const today=()=>new Date().toLocaleDateString('en-CA');
const yr=()=>new Date().getFullYear();
const roleNames={admin:'Administrador',rede:'Secretaria de Educação',gestao:'Gestão escolar',docente:'Professor(a)',estudante:'Estudante'};
const kinds=[...educationalIncidents,'Uso indevido de celular','Não copiou o conteúdo','Copiou parcialmente o conteúdo','Conversa paralela','Cabeça baixa durante a aula','Saída da sala','Não respondeu à chamada','Dificuldade na atividade','Conflito entre estudantes','Necessidade de apoio pedagógico','Outro fato observado'];
const evaluationTypes=['Prova escrita','Atividade discursiva','Seminário','Trabalho em grupo','Pesquisa','Projeto','Produção de texto','Atividade prática','Debate','Portfólio','Autoavaliação','Outra'];
const nm=(collection,id)=>state()[collection].find(x=>x.id===id)?.name||'';
const opts=(items,value,blank=false)=>`${blank?'<option value="">Selecione</option>':''}${items.map(x=>`<option value="${esc(x.id??x)}" ${(x.id??x)===value?'selected':''}>${esc(x.name??x)}</option>`).join('')}`;
const inp=(label,name,value='',type='text',more='')=>`<label>${label}<input name="${name}" type="${type}" value="${esc(value)}" ${more}></label>`;
const area=(label,name,value='',more='')=>`<label>${label}<textarea name="${name}" rows="3" ${more}>${esc(value)}</textarea></label>`;
const sel=(label,name,items,value='',more='')=>`<label>${label}<select name="${name}" ${more}>${opts(items,value)}</select></label>`;
const hidden=(name,value)=>`<input type="hidden" name="${name}" value="${esc(value)}">`;
const stamp=v=>hidden('id',v?.id||'')+hidden('revision',v?.revision||'');
const schoolId=()=>get().data.schoolId;
let formSerial=0;
const form=(id,content,label='Salvar')=>`<form id="x-${id}${id==='grade'?'-'+(++formSerial):''}" data-form="${id}" data-module="true" data-dirty="true" class="card stack">${content}<div class="actions end"><button type="submit" class="primary">${label}</button></div></form>`;
const head=(title,subtitle,action='')=>ctx.heading('Mosaico · '+roleNames[user().role],title,subtitle,action);
const empty=t=>`<div class="empty">${esc(t)}</div>`;
const periodOptions=(year=yr(),sid=schoolId())=>calendarFor(state(),sid,year).periods.map(p=>({id:String(p.number),name:p.label}));
const termSelect=(value='',year=yr(),all=true)=>sel('Período letivo','trimester',[...(all?[{id:'',name:'Todos os períodos'}]:[]),...periodOptions(year)],String(value));
const classSelect=(value='',name='classId')=>sel('Turma',name,state().classes,value);
const table=(headers,rows)=>`<div class="table-wrap" tabindex="0" aria-label="Tabela com rolagem horizontal"><table><thead><tr>${headers.map(x=>`<th scope="col">${x}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>'<tr>'+r.map(c=>`<td>${c??''}</td>`).join('')+'</tr>').join('')}</tbody></table></div>`;
const exports=(kind,extra={})=>`<div class="row export-set">${sel('Formato','format',['pdf','xlsx','docx','csv'].map(x=>({id:x,name:{pdf:'PDF',xlsx:'Excel (.xlsx)',docx:'Word (.docx)',csv:'CSV'}[x]})))}<button data-x="export" data-spec="${esc(JSON.stringify({kind,...extra}))}">Baixar documento</button></div>`;
export function navigation(section,brand){return renderNavigation(user(),section,brand,ctx.icon,get().data.version);}
function amendment(kind,record){
 return amendmentPanel(kind,record,{esc,hidden,exports,user:user()});
}
function layout(body,section){
 const kind={councils:'councils',plans:'studyPlans',makeups:'secondCalls',care:'careRecords'}[section];
 const editId=location.hash.split('/')[1];
 const record=kind&&editId&&state()[kind].find(item=>item.id===editId);
 ctx.layout(body+(record?amendment(kind,record):''),section);$$('form[data-module]').forEach(f=>f.dataset.initial=JSON.stringify([...new FormData(f)]));wirePeriodFields();}
function wirePeriodFields(){
 for(const f of $$('form[data-module]')){
  const select=f.querySelector('select[name=trimester]'),year=f.querySelector('[name=year]');if(!select||!year)continue;
  year.addEventListener('change',()=>{const before=select.value;select.innerHTML=opts(periodOptions(year.value),before);ctx.enhanceForms();});
 }
}
async function save(route,body,message='Registro salvo.',next){await ctx.api(route,body);ctx.setDirty(false);await ctx.reload();if(next&&location.hash!==next)location.hash=next;else ctx.render();ctx.say(message);}
async function binary(route,spec){const r=await fetch('/api/'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(spec)});if(!r.ok)throw Error((await r.json()).error);const blob=await r.blob(),name=r.headers.get('content-disposition')?.match(/filename="([^"]+)"/)?.[1]||'Mosaico';ctx.download(blob,name,blob.type);}
function dashboard(){
 const s=state();if(user().role==='rede')return network();if(user().role==='estudante'){location.hash='#student/'+user().studentId;return;}
 layout(`${head('Seu espaço de trabalho','Escolha uma ação para começar. Os registros ficam na escola selecionada.')}${!s.classes.length&&management()?'<section class="card stack"><h2>Vamos organizar seu espaço?</h2><p>Comece cadastrando uma turma e seus estudantes. Depois, confira os períodos letivos e prepare sua primeira aula.</p><div class="actions"><a class="button primary" href="#classes">Cadastrar minha primeira turma</a><a class="button" href="#academic">Configurar períodos letivos</a><a href="/guia.html#primeiro-acesso" target="_blank" rel="noopener">Guia de primeiros passos</a></div></section>':''}<section class="hero"><div><div class="eyebrow">Ensinar · acompanhar · compartilhar</div><h2>A escola acontece em cada encontro.</h2><p>Prepare uma aula, registre a chamada e acompanhe os próximos passos de cada estudante.</p><div class="actions"><a class="button" href="#lesson/new/edit">Preparar aula</a><a class="button" href="#attendance">Fazer chamada</a></div></div><div class="hero-art" aria-hidden="true">${'<i></i>'.repeat(9)}</div></section><div class="grid three">${[[s.classes.length,'turmas neste acesso','#classes'],[s.students.filter(x=>x.status==='ativo').length,'estudantes ativos','#classes'],[s.requests.filter(x=>x.status!=='concluido').length,'conversas pendentes','#requests']].map(([n,l,url])=>`<a class="card metric-link" href="${url}"><div class="stat">${n}</div><p>${l}</p></a>`).join('')}</div><div class="grid"><section class="card stack"><h2>Registrar e conferir</h2><div class="quick-links">${areasFor(user()).length?'<a href="#management">Direção e coordenações</a>':''}<a href="#grades">Lançar avaliações e recuperação</a><a href="#reports">Gerar relatórios por turma</a><a href="#councils">Registrar conselho de classe</a><a href="#imports">Trazer informações de arquivos</a></div></section><section class="card help-card"><img src="/assets/lobo-mosaico.png" alt="Lupi, mascote do Mosaico" width="110"><div><h2>Um mosaico em construção</h2><p>A versão ${esc(get().data.version)} reúne ensino e gestão no piloto local.</p><a href="#about">Conhecer a versão e o guia</a></div></section></div>`,'home');
}
function network(editId){
 const s=state(),editing=s.schools.find(x=>x.id===editId),n=s.networks[0];
 const net=s.networks.find(x=>'rede-'+x.id===editId);
 layout(`${head('Redes e escolas','Uma rede reúne escolas. Cada escola mantém seus cadastros e registros. O administrador define os acessos.','<a class="button" href="#management-policy">Atribuições de direção e coordenação</a>')}<div class="callout info">Esta instalação é uma instância local. Você pode testar várias redes e escolas aqui. A operação simultânea pela internet requer servidor, HTTPS, backup externo e validação de capacidade.</div>${exports('network')}<div class="grid">${s.networks.map(n=>`<section class="card stack"><span class="eyebrow">${esc(n.type)}</span><h2>${esc(n.name)}</h2>${user().role==='admin'?`<a href="#network/rede-${esc(n.id)}">Editar rede</a>`:''}${s.schools.filter(c=>c.networkId===n.id).map(c=>{const m=get().data.metrics?.find(x=>x.schoolId===c.id);return `<div class="student-row"><div><strong>${esc(c.name)}</strong><p class="small">${esc(c.city)} · ${m?.students||0} estudantes · ${m?.classes||0} turmas</p></div><a class="button quiet" href="#network/${c.id}">Editar</a></div>`;}).join('')||'<p>Cadastre a primeira escola desta rede.</p>'}</section>`).join('')}</div><div class="grid">${user().role==='admin'?form('network',`<h2>${net?'Editar rede':'Nova rede'}</h2>${stamp(net)}${inp('Nome da rede','name',net?.name,'text','required maxlength="180"')}${sel('Tipo','type',[{id:'individual',name:'Uso individual / escola'},{id:'municipal',name:'Municipal'},{id:'estadual',name:'Estadual'},{id:'privada',name:'Privada'}],net?.type)}`,net?'Salvar alterações da rede':'Cadastrar rede'):''}${form('school',`<h2>${editing?'Editar escola':'Nova escola'}</h2>${stamp(editing)}${sel('Rede','networkId',s.networks,editing?.networkId||n?.id)}${inp('Nome da escola','name',editing?.name,'text','required maxlength="180"')}${inp('Município','city',editing?.city)}${inp('Código INEP (opcional)','inep',editing?.inep,'text','pattern="[0-9]{8}" maxlength="8"')}`,'Salvar escola')}</div>`,'network');
}
function rosterView(editId){
 const s=state(),p=s.students.find(x=>x.id===editId),c=s.classes.find(x=>x.id===editId);
 layout(`${head('Turmas e estudantes','Ordem alfabética preservada nos cadastros e nas listagens. Transferências mantêm o histórico.',domainAllowed(user(),'documental')?'<div class="actions"><a class="button primary" href="#imports/students">Importar lista de estudantes</a><a class="button" href="#school-package">Incorporar cadastro de escola</a></div>':'')}<div class="toolbar"><label>Filtrar turma<select id="roster-class"><option value="">Todas</option>${opts(s.classes.map(g=>({...g,name:g.name+' · '+(g.stage?schoolLevelLabel(g.stage,g.gradeLevel):'etapa a classificar')+' · '+g.year})),p?.classId||c?.id||'')}</select></label><label>Buscar estudante<input type="search" id="roster-search" placeholder="Nome ou matrícula"></label>${exports('students')}</div><div id="roster-list"></div>${management()?`<div class="grid">${form('student',`<h2>${p?'Editar estudante':'Novo estudante'}</h2>${stamp(p)}${inp('Nome completo','name',p?.name,'text','required maxlength="180"')}${inp('Matrícula','registration',p?.registration,'text','maxlength="80"')}${classSelect(p?.classId||c?.id||s.classes[0]?.id)}${sel('Situação','status',[{id:'ativo',name:'Ativo'},{id:'transferido',name:'Transferido / saiu da escola'},{id:'cancelado',name:'Cancelado'}],p?.status||'ativo')}${inp('Nome do responsável','guardianName',p?.guardianName)}${inp('Contato do responsável','guardianContact',p?.guardianContact)}<p class="hint">Contatos são acessíveis à gestão. Para mudar a turma, edite este cadastro; não crie outro estudante.</p>`)}${form('class',`<h2>${c?'Editar turma':'Nova turma'}</h2>${stamp(c)}${inp('Nome da turma','name',c?.name,'text','required maxlength="120"')}${inp('Ano letivo','year',c?.year||yr(),'number','required min="2000" max="2100"')}${sel('Etapa da turma','stage',[{id:'',name:'Selecione a etapa'},...Object.entries(stages).map(([id,name])=>({id,name}))],c?(c.stage||'regular'):'','required')}${sel('Ano ou série de escolaridade','gradeLevel',[],c?.gradeLevel??'')}${inp('Disciplina de referência para novas aulas','subject',c?.subject||s.subjects[0]?.name||'','text','required maxlength="100"')}${area('Outros componentes ofertados nesta turma (opcional)','otherSubjects',(c?.subjects||[]).filter(x=>x!==c?.subject).join('; '),'placeholder="Ex.: Matemática; Ciências; Arte"')}<p class="hint">Separe os componentes por ponto e vírgula. Em Acessos e permissões, vincule vários componentes ao mesmo docente ou distribua-os entre professores da turma.</p>`)}</div>`:''}`,'classes');
 wireClassStage($('form[data-form=class]'),c?.gradeLevel);ctx.enhanceForms();
 const update=()=>{const needle=$('#roster-search').value.toLocaleLowerCase('pt-BR'),cid=$('#roster-class').value,people=sorted(s.students.filter(x=>(!cid||x.classId===cid)&&(x.name+' '+x.registration).toLocaleLowerCase('pt-BR').includes(needle)));$('#roster-list').innerHTML=people.length?table(['Estudante','Matrícula','Turma','Situação','Ações'],people.map(p=>[esc(p.name),esc(p.registration),esc(nm('classes',p.classId)),esc(p.status),management()?`<div class="actions"><a href="#classes/${p.id}">Editar estudante</a>${user().role==='admin'&&p.status==='ativo'?`<a href="#users/${get().data.users?.find(u=>u.role==='estudante'&&u.studentId===p.id)?.id||'estudante-'+p.id}">${get().data.users?.some(u=>u.role==='estudante'&&u.studentId===p.id)?'Editar acesso':'Criar acesso'}</a>`:''}</div>`:`<a href="#student/${p.id}">Simular atividade</a>`])):empty('Nenhum estudante encontrado.');};$('#roster-search').oninput=update;$('#roster-class').onchange=update;update();
 if(management()&&s.classes.length)$('#roster-list').insertAdjacentHTML('afterend',`<div class="row small">Editar turma: ${s.classes.map(c=>`<a href="#classes/${c.id}">${esc(c.name+' · '+schoolLevelLabel(c.stage,c.gradeLevel))}</a>`).join(' · ')}</div>`);
 if(p||c) requestAnimationFrame(()=>{const field=document.querySelector(p?'#x-student input[name=name]':'#x-class input[name=name]');if(field){field.closest('form')?.scrollIntoView({block:'start'});field.focus({preventScroll:true});}});
}
function subjects(editId){const s=state(),v=s.subjects.find(x=>x.id===editId);layout(`${head('Disciplinas','Arquive disciplinas que deixaram de ser oferecidas. Os registros anteriores permanecem disponíveis.')}<div class="grid"><section class="card">${s.subjects.map(x=>`<div class="student-row"><span>${esc(x.name)} ${x.active?'':'(arquivada)'}</span><a href="#subjects/${x.id}">Editar</a></div>`).join('')||'Nenhuma disciplina cadastrada.'}</section>${form('subject',`<h2>${v?'Editar':'Nova'} disciplina</h2>${stamp(v)}${inp('Nome','name',v?.name,'text','required maxlength="100"')}<label class="row"><input type="checkbox" name="active" ${v?.active!==false?'checked':''}> Disciplina ativa</label>`)}</div>`,'subjects');}
function professionalView(editId){const s=state(),p=s.professionals.find(x=>x.id===editId);layout(`${head('Profissionais e vínculos','O cadastro profissional registra a atuação. O acesso com senha é criado separadamente pelo administrador.')}<div class="grid"><section class="card stack">${s.professionals.map(x=>`<div class="student-row"><div><strong>${esc(x.name)}</strong><p>${esc(x.function)}</p><p class="small">${x.assignments.map(a=>esc(nm('classes',a.classId)+' · '+a.subject)).join('; ')}</p></div><div class="actions"><a href="#professionals/${x.id}">Editar cadastro</a>${user().role==='admin'?`<a class="button" href="#users/${get().data.users?.find(u=>u.professionalId===x.id)?.id||'profissional-'+x.id}">${get().data.users?.some(u=>u.professionalId===x.id)?'Editar acesso':'Criar acesso'}</a>`:''}</div></div>`).join('')||'Importe a lista de profissionais ou cadastre o primeiro.'}<a href="#imports">Importar profissionais por arquivo</a></section>${form('professional',`<h2>${p?'Editar':'Novo'} profissional</h2>${stamp(p)}${inp('Nome','name',p?.name,'text','required')}${inp('E-mail','email',p?.email,'email')}${inp('Função','function',p?.function||'Professor(a)','text','required')}${area('Vínculos: uma linha por turma | disciplina','assignments',p?.assignments.map(a=>nm('classes',a.classId)+' | '+a.subject).join('\n')||'','placeholder="1001 | Sociologia"')}`)}</div>`,'professionals');}
function userView(editId){
 const d=get().data,s=state(),catalog=d.accessCatalog||{classes:s.classes,students:s.students,professionals:s.professionals},existing=d.users?.find(x=>x.id===editId&&x.id!=='admin');
 const professional=editId?.startsWith('profissional-')?catalog.professionals?.find(p=>p.id===editId.slice(13)):null;
 const student=editId?.startsWith('estudante-')?catalog.students.find(p=>p.id===editId.slice(10)):null;
 const v=existing||(professional?{name:professional.name,professionalId:professional.id,role:managementFunctions.includes(professional.function)?'gestao':'docente',function:professional.function,assignments:professional.assignments,schoolIds:[professional.schoolId]}:student?{name:student.name,role:'estudante',studentId:student.id,schoolIds:[student.schoolId],assignments:[],function:''}:null);
 layout(`${head('Acessos e permissões','Crie a conta, escolha o perfil e vincule a pessoa à escola. Depois entregue o usuário e a senha inicial.')}<div class="callout info"><strong>Onde essa conta funciona?</strong> Nesta versão local, o acesso é feito no computador onde o Mosaico está instalado. Instalações em outros computadores têm bases separadas. Cadastrar uma escola ou conta não publica a plataforma na internet. <a href="/guia.html#acessos" target="_blank" rel="noopener">Ver o passo a passo de professores e estudantes</a></div><div class="grid"><section class="card stack">${(d.users||[]).map(x=>`<div class="student-row"><div><strong>${esc(x.name)}</strong><p class="small">${esc(x.login)} · ${roleNames[x.role]} · ${x.active?'ativo':'inativo'}${x.role==='gestao'?' · '+esc(managementFunctions.includes(x.function)?x.function:'Selecione a função para habilitar a área de gestão'):''}</p></div>${x.id==='admin'?'<a href="#backup">Identificação</a>':`<a href="#users/${x.id}">Editar</a>`}${x.role!=='estudante'?`<a class="button quiet" href="#functions/${esc(x.id)}">Gerenciar funções</a>`:''}</div>`).join('')}</section>${form('user',`<h2>${existing?'Editar acesso':'Criar usuário e senha'}</h2>${stamp(v)}${inp('Nome completo','name',v?.name,'text','required')}${inp('Nome de acesso','login',v?.login,'text','required pattern="[a-z0-9._-]{3,60}"')}${inp(existing?'Nova senha (deixe em branco para manter)':'Senha inicial','password','','password',`${existing?'':'required'} minlength="10" autocomplete="new-password"`)}${sel('Perfil','role',Object.entries(roleNames).filter(([k])=>k!=='admin').map(([id,name])=>({id,name})),v?.role||'docente')}<div data-role-only="docente gestao rede">${sel('Função na escola','function',[{id:'',name:'Selecione a função'},'Professor(a)',...managementFunctions,'Equipe da Secretaria de Educação'],v?.function||'Professor(a)')}</div><label class="row"><input type="checkbox" name="active" ${v?.active!==false?'checked':''}> Acesso ativo</label><fieldset data-required-group="schoolIds"><legend>Escolas autorizadas</legend>${s.schools.map(c=>`<label class="row"><input type="checkbox" name="schoolIds" value="${c.id}" ${(v?.schoolIds||[schoolId()]).includes(c.id)?'checked':''}>${esc(c.name)}</label>`).join('')}</fieldset><div data-role-only="rede">${sel('Rede da Secretaria de Educação','networkId',s.networks,v?.networkId||s.networks[0]?.id)}</div><fieldset data-required-group="classIds" data-role-only="docente"><legend>Vínculos do professor</legend><p class="hint">Marque as turmas e informe as disciplinas, separadas por ponto e vírgula.</p>${catalog.classes.map(c=>`<div class="assignment-row"><label class="row"><input type="checkbox" name="classIds" value="${c.id}" ${v?.assignments.some(a=>a.classId===c.id)?'checked':''}>${esc(c.name)} · ${esc(nm('schools',c.schoolId))}</label>${inp('Disciplinas','subject-'+c.id,v?.assignments.filter(a=>a.classId===c.id).map(a=>a.subject).join('; ')||c.subject,'text','maxlength="300"')}</div>`).join('')}</fieldset><div data-role-only="estudante">${sel('Estudante vinculado','studentId',[{id:'',name:'Selecione um estudante ativo'},...sorted(catalog.students.filter(p=>p.status==='ativo')).map(p=>({...p,name:p.name+' · '+nm('schools',p.schoolId)}))],v?.studentId||'')}</div><div data-role-only="docente gestao">${sel('Cadastro profissional vinculado (opcional)','professionalId',[{id:'',name:'Sem vínculo com o cadastro profissional'},...(catalog.professionals||[])],v?.professionalId||'')}</div><p class="hint">A função escolhida abre as áreas correspondentes em Gestão › Direção e coordenações nas escolas marcadas. A Secretaria de Educação consulta indicadores agregados da rede; não recebe automaticamente os registros individuais.</p>`,'Salvar acesso')}</div>`,'users');
}
function attendance(lessonId){
 const s=state(),candidate=s.incidents.find(r=>'registro-'+r.id===lessonId);
 const edit=candidate&&!candidate.cancelled&&(management()||candidate.authorId===user().id)?candidate:null;
 const l=s.lessons.find(x=>x.id===(candidate?.lessonId||lessonId))||s.lessons[0];
 if(!l)return layout(head('Chamadas e intercorrências','Crie uma aula para registrar a presença.')+empty('Nenhuma aula disponível. Prepare uma aula em Minhas aulas.'),'attendance');
 const people=sorted(s.students.filter(p=>p.classId===l.classId&&p.status==='ativo'));
 const choices=[{id:'P',name:'Presente'},{id:'F',name:'Falta'},{id:'JP',name:'Falta · justificativa pendente'},{id:'JV',name:'Falta · justificativa validada'}];
 layout(`${head('Chamadas e intercorrências','Cada encontro tem dois tempos. A presença é sugerida, mas só fica registrada ao salvar a chamada.')}<label>Aula<select id="call-lesson">${opts(s.lessons.map(x=>({id:x.id,name:x.date+' · '+nm('classes',x.classId)+' · '+x.subject+' · '+x.title})),l.id)}</select></label>${form('attendance',`${hidden('lessonId',l.id)}<h2>${esc(l.title)}</h2><p class="hint">O professor registra a justificativa; a Secretaria/Gestão confere a documentação e valida. Uma falta justificada continua sendo falta, sem abono automático.</p>${table(['Estudante','1º tempo','2º tempo','Justificativa'],people.map(p=>{const a=s.attendance.find(x=>x.studentId===p.id&&x.lessonId===l.id);return [esc(p.name)+hidden('revision-'+p.id,a?.revision||''),sel('1º tempo','t1-'+p.id,choices,a?.statuses[0]||'P',`aria-label="Primeiro tempo de ${esc(p.name)}"`),sel('2º tempo','t2-'+p.id,choices,a?.statuses[1]||'P',`aria-label="Segundo tempo de ${esc(p.name)}"`),`<label>Justificativa<input name="why-${p.id}" value="${esc(a?.justification)}" maxlength="1000" aria-label="Justificativa de ${esc(p.name)}"></label>`];}))}`,'Salvar chamada dos dois tempos')}<div class="grid">${form('incident',`<h2>${edit?'Editar intercorrência':'Registrar uma intercorrência'}</h2>${stamp(edit)}${hidden('lessonId',l.id)}${edit?hidden('studentId',edit.studentId)+'<p><strong>Estudante</strong> '+esc(nm('students',edit.studentId)||edit.studentName||'Estudante da turma')+'</p>':sel('Estudante','studentId',people)}${sel('Tipo de registro','kind',[...new Set([...kinds,...(policyFor(s,l.schoolId,+l.date.slice(0,4)).incidentTypes||[]),...(edit?[edit.kind]:[])])],edit?.kind)}${area('O que foi observado','description',edit?.description,'required maxlength="1800"')}${area('Justificativa apresentada pelo estudante','justification',edit?.justification,'maxlength="1000"')}${area('Providência pedagógica / orientação','action',edit?.action,'maxlength="1000"')}<p class="hint">Registre fatos observáveis, contexto e providências. Na terceira intercorrência do período letivo, a gestão recebe uma solicitação de conversa.</p>${edit?`<a href="#attendance/${esc(l.id)}">Voltar aos registros desta aula</a>`:''}`,edit?'Salvar alterações':'Registrar intercorrência')}<section class="card stack"><h2>Registros desta aula</h2>${s.incidents.filter(x=>x.lessonId===l.id).map(x=>`<article class="list-entry"><strong>${esc(nm('students',x.studentId)||x.studentName||'Estudante da turma')}</strong><p>${esc(x.kind)} ${x.cancelled?'· anulado':''}</p><p class="small">${esc(x.description)}</p>${x.cancelled?amendment('incidents',x):management()||x.authorId===user().id?`<div class="actions"><a href="#attendance/registro-${esc(x.id)}">Editar registro</a><button class="quiet danger" data-x="cancel-incident" data-id="${esc(x.id)}">Anular registro</button></div>`:''}</article>`).join('')||'<p>Nenhuma intercorrência registrada.</p>'}</section></div>`,'attendance');$('#call-lesson').onchange=e=>location.hash='#attendance/'+e.target.value;
 if(edit)requestAnimationFrame(()=>$('#x-incident [name=kind]')?.focus());
}
let gradeFilter={classId:'',trimester:'1',year:String(yr()),subject:''};
function grades(){
 const s=state(),groups=s.classes.filter(c=>isGradedStage(c.stage));
 if(!groups.length)return layout(head('Lançamentos e notas','Vincule uma turma do ensino fundamental ou médio para lançar notas.')+'<a class="button" href="#care">Acompanhamento da educação infantil</a>','grades');
 if(!groups.some(c=>c.id===gradeFilter.classId)){gradeFilter.classId=groups[0].id;gradeFilter.year=String(groups[0].year);}
 const f=gradeFilter,c=groups.find(c=>c.id===f.classId);
 const subjects=management()?[...new Set([c.subject,...s.subjects.filter(x=>x.active).map(x=>x.name)])]:user().assignments.filter(a=>a.classId===c.id).map(a=>a.subject);
 if(!periodOptions(f.year).some(p=>p.id===f.trimester))f.trimester='1';
 if(!subjects.includes(f.subject))f.subject=subjects[0]||c.subject;
 const policy=policyFor(s,c.schoolId,f.year),recovery=esc(policy.recovery);
 const people=sorted(s.students.filter(p=>(p.classId===c.id&&p.status==='ativo')||s.grades.some(g=>g.classId===c.id&&g.year===+f.year&&g.studentId===p.id)));
 const num=(v)=>Number(v).toLocaleString('pt-BR',{maximumFractionDigits:2});
 const filters=sel('Turma','classId',groups,c.id)+sel('Disciplina','subject',subjects,f.subject)+termSelect(f.trimester,f.year,false)+inp('Ano','year',f.year,'number','min="2000" max="2100"');
 const cards=people.map(person=>{
  const g=s.grades.find(g=>g.studentId===person.id&&g.classId===c.id&&g.subject===f.subject&&g.trimester===+f.trimester&&g.year===+f.year);
  const n=periodResult(g),low=n!=null&&n<policy.minimum;
  const items=g?.items?.length?g.items:initialItems(policy);
  const cycleAlert=underRecovery(n,policy.max,policy.trigger)?'<p class="threshold-low">Rendimento do período abaixo do limiar de recuperação. Confira a oferta e o acompanhamento.</p>':'';
  const instruments=items.map((a,i)=>{
   const alert=underRecovery(a.score,a.max,policy.trigger)?'<p class="threshold-low">Resultado inicial abaixo do limiar. Confira a aprendizagem da unidade e a oferta de recuperação.</p>':'';
   const reviewed=underRecovery(a.noa,a.max,policy.trigger)?'<p class="threshold-low">Recuperação abaixo do limiar. Rever o plano de aprendizagem.</p>':'';
   const attributes='min="0" max="'+policy.max+'" step="0.01"';
   return '<fieldset class="stack" data-grade-item><legend>Avaliação '+(i+1)+'</legend>'+sel('Tipo','type'+i,[...new Set([...evaluationTypes,a.type])],a.type)+inp('Especificar o tipo (opcional)','custom'+i,'','text','maxlength="120"')+inp('Unidade temática ou aprendizagem avaliada','unit'+i,a.unit,'text','maxlength="180"')+inp('Pontuação máxima','max'+i,a.max,'number','required min="0.01" max="'+policy.max+'" step="0.01"')+inp('Nota','score'+i,a.score??'','number',attributes)+alert+inp(recovery+' da avaliação','noa'+i,a.noa??'','number',attributes)+reviewed+'</fieldset>';
  }).join('');
  const quantity='min="0" max="'+policy.max+'" step="0.01"';
  const historic=g&&(g.scoring?.mode||'best')!==policy.recoveryMode?'<p class="hint">Este lançamento conserva a regra de recuperação gravada na época: '+((g.scoring?.mode||'best')==='best'?'maior resultado':'substituição a partir do percentual registrado')+'.</p>':'';
  const fields=historic+cycleAlert+stamp(g)+hidden('studentId',person.id)+hidden('classId',c.id)+hidden('subject',f.subject)+hidden('year',f.year)+hidden('trimester',f.trimester)+'<div class="grid three">'+instruments+'</div>'+inp(recovery+' do período','quarterlyNoa',g?.quarterlyNoa??'','number',quantity)+(underRecovery(g?.quarterlyNoa,policy.max,policy.trigger)?'<p class="threshold-low">Recuperação do período abaixo do limiar. Rever o plano.</p>':'')+(g?.consolidated!=null?'<div class="callout">Consolidado importado: '+num(g.consolidated)+(management()?'<label class="row"><input type="checkbox" name="replaceConsolidated">Substituir o consolidado pelos instrumentos lançados</label>':'')+'</div>':'')+'<details><summary>Oferta de recuperação e acompanhamento</summary>'+inp('Data da oferta','recoveryDate',g?.recoveryDate,'date')+area('Estratégia ou atividade oferecida','recoveryStrategy',g?.recoveryStrategy,'maxlength="1800"')+area('Devolutiva ou novo plano','recoveryNext',g?.recoveryNext,'maxlength="1800"')+'</details>'+hidden('consolidated',g?.consolidated??'')+hidden('importedAbsences',g?.importedAbsences??'');
  return '<details class="card grade-detail"><summary><span>'+esc(person.name)+'</span><span class="pill '+(low?'threshold-low':'')+'">'+(n==null?'Em aberto':num(n)+(low?' · abaixo de '+num(policy.minimum):''))+'</span></summary>'+form('grade',fields,'Salvar notas deste estudante')+'</details>';
 }).join('');
 layout(head('Lançamentos e notas',policy.items+' instrumentos somam '+num(policy.max)+' pontos por período.')+'<div class="toolbar" id="grade-filters">'+filters+'</div><div class="actions"><a href="#indicators">Consultar consolidado e frequência</a><a href="#makeups">Registrar segunda chamada</a></div>'+exports('grades',{classId:c.id,trimester:f.trimester,year:f.year,subject:f.subject})+'<div class="callout info">Recuperação: '+recovery+'. Alerta abaixo de '+num(policy.trigger)+'% da pontuação. '+(policy.recoveryMode==='best'?'Prevalece o maior resultado.':'Ao alcançar o percentual configurado, a recuperação substitui o resultado correspondente.')+'</div><div class="stack">'+cards+'</div>','grades');
 $('#grade-filters').onchange=e=>{if(get().dirty&&!confirm('Descartar lançamentos ainda não salvos e trocar o filtro?')){e.target.value=f[e.target.name];return;}ctx.setDirty(false);f[e.target.name]=e.target.value;if(e.target.name==='classId')f.year=String(groups.find(c=>c.id===f.classId).year);grades();};
}

let reportFilter={classId:'',trimester:'',from:yr()+'-01-01',to:today()};
function reports(){const s=state();if(!s.classes.length)return layout(head('Relatórios e assinaturas','Vincule uma turma para emitir documentos.')+empty('Nenhuma turma neste acesso.'),'reports');const f=reportFilter;if(!s.classes.some(c=>c.id===f.classId))f.classId=s.classes[0].id;
 const docs=s.reports.filter(r=>r.classId===f.classId&&(!f.trimester||r.trimester===+f.trimester)&&r.from<=f.to&&r.to>=f.from).sort((a,b)=>a.snapshot.studentName.localeCompare(b.snapshot.studentName,'pt-BR'));
 layout(`${head('Relatórios por turma','Gere documentos a partir das chamadas e intercorrências. Confira e assine até 50 relatórios por lote.')}<div class="toolbar" id="report-filters">${classSelect(f.classId)}${termSelect(f.trimester,+f.from.slice(0,4))}${inp('Período desde','from',f.from,'date','required')}${inp('Até','to',f.to,'date','required')}</div>${form('reports',`<h2>Gerar novos relatórios</h2><div class="form-grid">${sel('Quem deve receber','filter',[{id:'incidents_absences',name:'Estudantes com intercorrência ou falta'},{id:'incidents',name:'Somente estudantes com intercorrência'},{id:'all',name:'Todos os estudantes ativos'}])}${sel('Disciplina(s)','subject',[{id:'',name:management()?'Todas as disciplinas':'Todas as minhas disciplinas'},...[...new Set(s.lessons.filter(l=>l.classId===f.classId).map(l=>l.subject))].map(x=>({id:x,name:x}))])}</div>${area('Síntese adicional (opcional)','summary','','maxlength="1500"')}<p class="hint">Cada documento preserva o conteúdo no momento da emissão. Gerar novamente cria outra versão, sem alterar documentos já assinados.</p>`,'Gerar relatórios desta turma')}<section class="card stack"><div class="row between"><h2>Documentos emitidos (${docs.length})</h2><span id="selected-count" class="pill">0 selecionados</span></div>${docs.length?`<label class="row"><input type="checkbox" id="select-reports">Selecionar os primeiros 50 documentos deste filtro</label><div class="document-list">${docs.map(r=>`<article class="list-entry"><div class="row"><input type="checkbox" class="report-check" value="${r.id}" aria-label="Selecionar relatório de ${esc(r.snapshot.studentName)}"><div><strong>${esc(r.snapshot.studentName)}</strong><p class="small">${esc(r.subject)} · ${r.from} a ${r.to} · ${r.signatures.length} assinatura(s)</p></div></div><details><summary>Conferir conteúdo e assinaturas</summary><p>${esc(r.summary)}</p><p>Presenças: ${r.snapshot.present}; faltas: ${r.snapshot.absences}.</p>${r.snapshot.incidents.map(x=>`<p><strong>${esc(x.date+' · '+x.kind)}</strong>: ${esc(x.description)} ${esc(x.justification)} ${esc(x.action)}</p>`).join('')||'<p>Sem intercorrências.</p>'}${r.snapshot.pending.map(x=>`<p>Pendente: ${esc(x.description)} · ${esc(x.responsible)}</p>`).join('')}${r.signatures.map(x=>`<p>Assinado por ${esc(x.name)} · ${esc(x.role)} · ${new Date(x.at).toLocaleString('pt-BR')}</p>`).join('')||'<p>Ainda sem assinatura.</p>'}</details>${exports('report',{id:r.id})}${amendment('reports',r)}</article>`).join('')}</div><label class="row"><input type="checkbox" id="reviewed" data-required-note="obrigatório para assinar">Conferi o conteúdo dos documentos selecionados e desejo aplicar minha própria assinatura eletrônica.</label><div class="actions"><button class="primary" data-x="sign-reports" disabled>Conferir e assinar selecionados</button><div class="row export-set">${sel('Formato do lote','format',[{id:'pdf',name:'PDF'},{id:'xlsx',name:'Excel'},{id:'docx',name:'Word'},{id:'csv',name:'CSV'}])}<button data-x="zip-reports" disabled>Baixar selecionados (ZIP)</button></div></div><p class="hint">A assinatura identifica a conta, o nome e o momento do registro. Ela aparece no PDF imediatamente, mesmo sem assinaturas das coordenações. Não é certificado ICP-Brasil nem comprovação automática de ciência do responsável.</p>`:empty('Ainda não há documentos neste filtro. Use “Gerar relatórios desta turma” acima.')}</section>`,'reports');
 $('#report-filters').onchange=e=>{reportFilter[e.target.name]=e.target.value;reports();};if(docs.length){const update=()=>{const count=$$('.report-check:checked').length;$('#selected-count').textContent=count+' selecionados';$('[data-x=sign-reports]').disabled=!count||count>50||!$('#reviewed').checked;$('[data-x=zip-reports]').disabled=!count||count>50;};$('#select-reports').onchange=e=>{$$('.report-check').forEach((x,i)=>x.checked=e.target.checked&&i<50);update();};$$('.report-check').forEach(x=>x.onchange=update);$('#reviewed').onchange=update;}
}
function councils(editId){
 const s=state(),v=s.councils.find(x=>x.id===editId),cid=v?.classId||s.classes[0]?.id,people=councilPeople(s.students,cid,v);
 if(!cid)return layout(head('Conselhos de classe','Vincule uma turma para registrar a reunião.')+empty('Nenhuma turma disponível.'),'councils');
 const summary=sessionStorage.getItem('mosaico-import-council')||'';
 layout(`${head('Conselhos de classe','Registre avanços, dificuldades, decisões e responsáveis. A gestão finaliza a ata; profissionais vinculados podem assiná-la.')}<div class="stack">${s.councils.map(x=>`<section class="card stack"><div class="row between"><div><h2>${esc(nm('classes',x.classId))} · ${esc(periodLabel(s,x.schoolId,x.year,x.trimester))}</h2><p>${esc(x.date)} · ${x.status} · ${x.signatures.length} assinatura(s)</p></div><a class="button" href="#councils/${x.id}">${x.status==='finalizado'?'Consultar ou retificar ata':'Editar'}</a></div><p class="prose">${esc(x.summary)}</p>${x.status==='finalizado'?`<label class="row"><input type="checkbox" class="council-review" data-id="${x.id}" data-required-note="obrigatório para assinar">Conferi a ata e desejo aplicar minha assinatura.</label><button data-x="sign-council" data-id="${x.id}">Assinar ata finalizada</button>`:''}<a href="#plans/council-${x.id}">Preparar plano de estudos deste conselho</a>${exports('council',{id:x.id})}</section>`).join('')}</div>${v?.status==='finalizado'?`<section class="card">${table(['Estudante','Avanços','Dificuldades','Encaminhamentos','Responsável','Prazo','Observações'],v.entries.map(e=>[esc(e.studentName||nm('students',e.studentId)),esc(e.strengths),esc(e.difficulties),esc(e.actions),esc(e.responsible),esc(e.deadline),esc(e.observations||'')]))}<a href="#councils">Registrar nova reunião</a></section>`:form('council',`<h2>${v?'Editar conselho':'Registrar conselho de classe'}</h2>${stamp(v)}<div class="form-grid">${classSelect(cid)}${inp('Data da reunião','date',v?.date||today(),'date','required')}${inp('Ano letivo','year',v?.year||yr(),'number','required min="2000" max="2100"')}${termSelect(String(v?.trimester||1),v?.year||yr(),false)}</div>${area('Síntese da reunião','summary',v?.summary||summary,'required maxlength="6000"')}<div id="council-entries">${councilEntries(people,v)}</div>${sel('Situação','status',[{id:'rascunho',name:'Rascunho'},...(management()?[{id:'finalizado',name:'Finalizar ata para assinatura'}]:[])],v?.status||'rascunho')}<p class="hint">A ata finalizada fica preservada. Para registrar uma correção depois de finalizar, abra a ata e use Editar por adendo. As decisões registradas aqui não alteram notas ou matrículas automaticamente.</p>`,'Salvar conselho')}`,'councils');
 const classInput=$('#x-council [name=classId]');if(classInput){if(v)classInput.disabled=true;else {let previous=classInput.value;classInput.onchange=()=>{
 const entries=$('#council-entries'),changed=[...entries.querySelectorAll('textarea,input,select')].some(el=>el.tagName==='SELECT'?el.value!=='pendente':!!el.value);
 if(changed&&!confirm('Trocar a turma e descartar as anotações individuais já preenchidas?')){classInput.value=previous;return;}
 previous=classInput.value;entries.innerHTML=councilEntries(councilPeople(s.students,previous));ctx.enhanceForms();
 };}}
}
function councilEntries(people,v){return people.map(p=>{const e=v?.entries.find(x=>x.studentId===p.id)||{};return `<details class="council-entry" data-student="${p.id}"><summary>${esc(p.name)}</summary><div class="form-grid">${area('Avanços / potencialidades','strengths-'+p.id,e.strengths,'maxlength="1200"')}${area('Dificuldades observadas','difficulties-'+p.id,e.difficulties,'maxlength="1200"')}${area('Decisões e encaminhamentos','actions-'+p.id,e.actions,'maxlength="1200"')}${area('Observações sobre este estudante','observations-'+p.id,e.observations,'maxlength="2500"')}${inp('Responsável pelo encaminhamento','responsible-'+p.id,e.responsible,'text','maxlength="180"')}${inp('Prazo','deadline-'+p.id,e.deadline,'date')}${sel('Acompanhamento','status-'+p.id,[{id:'pendente',name:'Pendente'},{id:'concluido',name:'Concluído'}],e.status||'pendente')}</div></details>`;}).join('');}
function followups(editId,request=false){
 return trackingView({s:state(),u:user(),schoolId:schoolId(),head,layout,form,sel,area,inp,stamp,hidden,opts,esc,empty,exports,termSelect,ctx,year:yr()},editId,request);
}
function mural(editId){
 const s=state(),v=s.bulletins.find(x=>x.id===editId);
 const edit=domainAllowed(user(),'comunidade','documental');
 const options=dict=>Object.entries(dict).map(([id,name])=>({id,name}));
 const fields=edit?form('bulletin','<h2>'+(v?'Editar publicação':'Nova publicação')+'</h2>'+stamp(v)
  +inp('Título','title',v?.title,'text','required maxlength="180"')
  +sel('Tipo de publicação','kind',options(bulletinKinds),v?.kind||'aviso')
  +sel('Quem deve receber','stage',options({todos:'Todas as etapas',...stages}),v?.stage||'todos')
  +inp('Data de publicação','date',v?.date||today(),'date','required')
  +area('Informações','body',v?.body||sessionStorage.getItem('mosaico-import-bulletin')||'','required maxlength="16000"')
  +inp('Link de referência (opcional, HTTPS)','url',v?.url,'url','maxlength="1000"')
  +inp('Prazo de participação (opcional)','deadline',v?.deadline,'date')
  +'<a href="#imports">Extrair texto de PDF ou Word para revisar</a>',v?'Salvar alterações':'Publicar no mural'):'';
 layout(head('Mural Escolar','Avisos e oportunidades publicados pela escola.')+exports('bulletins')
  +schoolPostList(s.bulletins,'Ainda não há publicações nesta escola.',edit)+fields,'mural');
}
function resources(editId){
 const s=state();
 const resource=s.resources.find(r=>'recurso-'+r.id===editId);
 const canEditReservation=r=>management()||r.authorId===user().id;
 const reservation=s.reservations.find(r=>'reserva-'+r.id===editId&&canEditReservation(r));
 const bookings=[...s.reservations].sort((a,b)=>a.start.localeCompare(b.start)).map(r=>`<article class="list-entry"><strong>${esc(nm('resources',r.resourceId))}</strong><p>${esc(r.start.replace('T',' '))} a ${esc(r.end.replace('T',' '))}</p><p>${esc(r.purpose)} · ${esc(r.authorName)}</p>${canEditReservation(r)?`<a href="#resources/reserva-${esc(r.id)}">Editar reserva</a>`:''}</article>`).join('');
 const available=s.resources.map(r=>`<article class="list-entry"><strong>${esc(r.name)}</strong><p>${esc(r.description)}</p>${management()?`<a href="#resources/recurso-${esc(r.id)}">Editar recurso</a>`:''}</article>`).join('');
 const bookingForm=s.resources.length?form('reservation',`<h2>${reservation?'Editar reserva':'Reservar um recurso'}</h2>${stamp(reservation)}${sel('Recurso','resourceId',s.resources,reservation?.resourceId)}${inp('Início','start',reservation?.start,'datetime-local','required')}${inp('Fim','end',reservation?.end,'datetime-local','required')}${area('Atividade prevista','purpose',reservation?.purpose,'required maxlength="2000"')}${reservation?'<a href="#resources">Voltar às reservas</a>':''}`,reservation?'Salvar alterações da reserva':'Confirmar reserva'):empty('A gestão deve cadastrar um recurso primeiro.');
 const resourceForm=management()?form('resource',`<h2>${resource?'Editar recurso':'Novo recurso'}</h2>${stamp(resource)}${inp('Nome','name',resource?.name,'text','required maxlength="120"')}${area('Descrição','description',resource?.description,'maxlength="1000"')}${resource?'<a href="#resources">Voltar aos recursos</a>':''}`,resource?'Salvar alterações do recurso':'Cadastrar recurso'):'';
 layout(head('Laboratórios e recursos','Cadastre espaços ou equipamentos e organize os horários de reserva.')+`<div class="grid"><section class="card stack"><h2>Reservas</h2>${bookings||'<p>Nenhuma reserva.</p>'}</section>${bookingForm}${resourceForm}<section class="card stack"><h2>Recursos da escola</h2>${available||'<p>Nenhum recurso cadastrado.</p>'}</section></div>`,'resources');
 if(reservation||resource)requestAnimationFrame(()=>$(reservation?'#x-reservation [name=resourceId]':'#x-resource [name=name]')?.focus());
}
let importDraft=null;
const importColumns={students:{name:'Nome',registration:'Matrícula',className:'Turma',status:'Situação',guardianName:'Responsável',guardianContact:'Contato'},professionals:{name:'Nome',email:'E-mail',function:'Função',className:'Turma',subject:'Disciplina'},grades:{registration:'Matrícula',className:'Turma',subject:'Disciplina',year:'Ano',trimester:'Período (número)',grade:'Nota final',absences:'Faltas'}};
function imports(mode){
 if(mode==='students'){
  if(!domainAllowed(user(),'documental'))return layout(empty('O cadastro de estudantes requer acesso à gestão documental.'),'classes');
  const school=state().schools.find(s=>s.id===schoolId());
  layout(head('Importar lista de estudantes','Confira os nomes, as matrículas e a turma antes de gravar.','<a class="button" href="#classes">Voltar para turmas e estudantes</a>')+'<div id="student-import"></div>','classes');
  if(!school){$('#student-import').innerHTML=empty('Selecione a escola antes de importar.');return;}
  mountStudentImport($('#student-import'),ctx,school,state().classes,esc);return;
 }
 const kindSelect=sel('O que importar','kind',[{id:'professionals',name:'Profissionais, turmas e disciplinas'},{id:'grades',name:'Notas finais e faltas consolidadas'}].filter(o=>o.id==='grades'||domainAllowed(user(),'pessoas')));
 const formBody=`<h2>Planilhas e cadastros</h2>${kindSelect}
 <label>Arquivo da lista<input type="file" name="file" accept=".csv,.xlsx,.ods" required></label>
 <p class="hint">Use um cabeçalho e até 1.000 registros por arquivo de até 10 MB.</p>
 <button type="button" data-x="import-template">Baixar modelo CSV</button>`;
 const extract=form('extract-file',`<h2>Texto de documentos</h2><label>Documento ou texto<input type="file" name="file" accept=".pdf,.docx,.odt,.xlsx,.ods,.csv,.txt,.md" required></label><p class="hint">Extrai texto de documentos digitais para conferência. Para guardar o original na aula, use Minhas aulas e conteúdos.</p>`,'Extrair para conferência');
 layout(`${head('Importar informações','Confira o conteúdo antes de gravar.',domainAllowed(user(),'documental')?'<a class="button primary" href="#imports/students">Importar lista de estudantes</a>':'')}
 <div class="grid">${management()?form('import-file',formBody,'Ler arquivo e mapear colunas'):''}${extract}</div><div id="import-work"></div>`,'imports');
 importDraft=null;
 const picker=$('#x-import-file');
 if(picker)picker.addEventListener('change',()=>{importDraft=null;$('#import-work').replaceChildren();});
}
function mapping(rows,kind,sourceLines){
 if(!rows||rows.length<2)throw Error('O arquivo precisa de pelo menos um estudante ou uma linha de dados além do cabeçalho.');
 if(rows.length>1001)throw Error('Divida a lista em lotes de até 1.000 registros.');
 const headers=Array.from(rows[0],(x,i)=>String(x||'Coluna '+(i+1)));const normalize=x=>String(x).normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[^a-z0-9]/g,'');const aliases={name:['nome','nomecompleto','nomedoaluno','nomedoestudante','aluno','name','estudante','profissional'],registration:['matricula','numerodamatricula','nummatricula','registration'],className:['turma','classname'],status:['situacao','status'],guardianName:['responsavel','guardianname'],guardianContact:['contato','guardiancontact'],email:['email'],function:['funcao','function'],subject:['disciplina','subject'],year:['ano','year'],trimester:['periodo','periodonumero','periodoletivo','bimestre','semestre','trimestre','trimester'],grade:['notafinal','nota','grade'],absences:['faltas','absences']};
 importDraft={rows,kind,sourceLines};$('#import-work').innerHTML=form('import-map',`<h2>Relacionar as colunas</h2><p>Selecione a coluna correspondente a cada campo. ${rows.length-1} linha(s) encontrada(s).</p>${kind==='students'?sel('Turma da lista (para linhas sem turma ou turmas de mesmo nome)','defaultClassId',[{id:'',name:'Usar a coluna Turma do arquivo'},...state().classes.map(c=>({id:c.id,name:c.name+' · '+c.year}))]):''}<div class="form-grid">${Object.entries(importColumns[kind]).map(([key,label])=>{const match=headers.findIndex(x=>aliases[key].includes(normalize(x)));return sel(label,key,[{id:'',name:'Não informado'},...headers.map((name,i)=>({id:String(i),name}))],match<0?'':String(match));}).join('')}</div>`,'Conferir importação');$('#x-import-map').dataset.importKind=kind;ctx.enhanceForms();}
function ai(){layout(`${head('Apoio com ChatGPT','Prepare uma solicitação pedagógica e revise o resultado antes de usá-lo. Nenhum cadastro é enviado automaticamente.')}<div class="grid">${form('ai',`${sel('Objetivo','goal',['Planejar uma aula','Criar atividade acessível','Elaborar questões de avaliação','Revisar material didático','Propor atividade interativa','Analisar uma situação pedagógica sem identificar pessoas'])}${inp('Etapa / turma / disciplina','context','','text','required maxlength="300"')}${area('Conteúdo e instruções','instructions','','required maxlength="12000"')}${area('Critérios de qualidade e acessibilidade','criteria','Considere diferentes ritmos de aprendizagem, linguagem adequada e participação dos estudantes. Indique fontes verificáveis e incertezas.','maxlength="3000"')}<p class="hint">Não inclua nomes, matrículas, laudos ou relatos identificáveis. O envio ao ChatGPT ocorre somente quando você copia e envia o texto. Esta versão não usa sua conta Plus como API.</p>`,'Preparar instrução')}<section class="card stack"><h2>Revisão docente</h2><p>Conferir fontes, adequação à turma, possíveis vieses e acessibilidade faz parte do uso do material. A decisão pedagógica permanece com o professor.</p><a class="button" href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer">Abrir ChatGPT</a><a href="#imports">Extrair conteúdo de um arquivo para revisar</a><textarea id="ai-output" rows="12" readonly aria-label="Instrução preparada"></textarea><button data-x="copy-ai">Copiar instrução</button></section></div>`,'ai');}
function search(){layout(`${head('Buscar na plataforma','A busca considera somente os registros permitidos ao seu acesso e à escola selecionada.')}<label>O que procura?<input type="search" id="global-search" placeholder="Nome, turma, assunto de aula, encaminhamento…" autofocus></label><div id="search-results"></div>`,'search');$('#global-search').oninput=e=>{const q=e.target.value.toLocaleLowerCase('pt-BR').trim();if(q.length<2){$('#search-results').innerHTML=empty('Digite pelo menos dois caracteres.');return;}const s=state(),sources=[...s.students.map(p=>({label:p.name+' · '+nm('classes',p.classId),href:'#classes/'+p.id,kind:'Estudante'})),...s.lessons.map(l=>({label:l.title+' · '+l.subject,body:l.content,href:'#lesson/'+l.id+'/edit',kind:'Aula'})),...s.bulletins.map(b=>({label:b.title,body:b.body,href:'#mural/'+b.id,kind:'Mural'})),...s.councils.map(c=>({label:'Conselho · '+nm('classes',c.classId),body:c.summary,href:'#councils/'+c.id,kind:'Conselho'})),...s.requests.map(r=>({label:nm('students',r.studentId)+' · '+r.reason,href:'#requests/'+r.id,kind:'Conversa'})),...s.followups.map(r=>({label:nm('students',r.studentId)+' · '+r.description,href:'#followups/'+r.id,kind:'Acompanhamento'}))];const found=sources.filter(x=>(x.label+' '+(x.body||'')).toLocaleLowerCase('pt-BR').includes(q)).slice(0,100);$('#search-results').innerHTML=found.length?`<section class="card">${found.map(x=>`<div class="student-row"><div><span class="eyebrow">${x.kind}</span><p>${esc(x.label)}</p></div><a class="button" href="${x.href}">Abrir</a></div>`).join('')}</section>`:empty('Nenhum resultado neste acesso.');};}
function about(){const s=state();layout(`${head('Sobre e suporte','Mosaico · Mantido pela AlcateIA. Idealização, desenvolvimento e suporte: Rodolfo Lobato.')}<div class="grid"><section class="card stack"><img class="logo-original" src="/assets/mosaico-transparente.png" alt="Mosaico"><h2>Versão local ${esc(get().data.version)}</h2><p>Licença do código próprio: AGPL-3.0-or-later. Código-fonte e documentação acompanham a instalação. Bibliotecas de terceiros mantêm suas licenças.</p><div class="actions"><a class="button primary" href="/guia.html" target="_blank" rel="noopener">Abrir guia da versão ${esc(get().data.version)}</a><a class="button" href="/alcateia.html" target="_blank" rel="noopener">Conhecer a AlcateIA</a><a class="button" href="${REPOSITORY_URL}" target="_blank" rel="noopener noreferrer">Repositório no GitHub</a></div><p class="small muted">Este piloto possui cadastros, aulas, chamadas, registros pedagógicos, notas, conselhos e exportações. A operação pública em rede, Censo Escolar, integrações oficiais e migração integral dos dados do sistema escolar anterior exigem etapas adicionais.</p></section><section class="card help-card support-card"><img src="/assets/lobo-mosaico.png" width="170" alt="Lupi, mascote do Mosaico"><div class="stack"><h2>${esc(s.settings.mascotName||'Lupi')}</h2><p><strong>Lupi</strong> é o mascote do Mosaico. Ele acompanha as orientações e os convites de apoio ao projeto.</p>${user().role==='estudante'?'<p>Conte com o Mosaico para organizar suas atividades.</p>':'<a class="button" href="#coffee">Apoie o Mosaico</a><p class="small">Uma contribuição voluntária para o desenvolvimento.</p>'}</div></section></div>${user().role==='admin'?form('settings',`<h2>Nome do mascote</h2>${hidden('supportUrl',s.settings.supportUrl)}${inp('Nome escolhido (opcional)','mascotName',s.settings.mascotName,'text','maxlength="50"')}`,'Salvar nome'):''}`,'about');}
function coffee(){const s=state(),custom=s.settings.supportUrl||'',url=custom||SUPPORT_URL;layout(`${head('Apoie o Mosaico','Uma contribuição voluntária para o desenvolvimento e a manutenção do projeto.')}<section class="card help-card support-card"><img src="/assets/lobo-mosaico.png" width="220" alt="Lupi, mascote do Mosaico"><div class="stack"><h2>Ajude este mosaico a crescer.</h2><p>A plataforma é mantida pela <a href="/alcateia.html" target="_blank" rel="noopener">AlcateIA</a>. Você pode colaborar com sugestões, código, divulgação ou apoio financeiro. Todas as ferramentas continuam disponíveis independentemente de contribuição.</p><a class="button primary" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${url===SUPPORT_URL?'Apoiar no Apoia.se':'Abrir página de apoio'}</a><p class="small muted">A contribuição acontece no serviço externo. O Mosaico não recebe nem guarda dados de pagamento.</p><a href="${REPOSITORY_URL}" target="_blank" rel="noopener noreferrer">Conhecer o repositório do projeto</a></div></section>${user().role==='admin'?`<details class="card"><summary>Configuração do link de apoio nesta instalação</summary>${form('settings',`<p>A campanha oficial é <a href="${SUPPORT_URL}" target="_blank" rel="noopener noreferrer">apoia.se/plataformamosaico</a>. Deixe o campo vazio para usá-la. Um endereço personalizado já salvo permanece preservado.</p>${inp('Outro link público de apoio (opcional)','supportUrl',custom,'url','placeholder="https://apoia.se/plataformamosaico"')}${hidden('mascotName',s.settings.mascotName)}<p class="hint">O convite de apoio aparece somente para profissionais. Nenhum recurso exige contribuição.</p>`,'Salvar configuração')}</details>`:''}`,'coffee');}
let academicSelection=null;
function academic(){
 const schools=state().schools;
 if(!schools.length)return layout(head('Períodos letivos','Cadastre uma escola primeiro.')+empty('Nenhuma escola disponível.'),'academic');
 const scope=JSON.stringify([user().id,user().profileId||user().role,schoolId()]);
 if(academicSelection&&(academicSelection.scope!==scope||!schools.some(s=>s.id===academicSelection.schoolId)))academicSelection=null;
 const selectedSchool=academicSelection?.schoolId||schoolId()||schools[0].id;
 const selectedYear=academicSelection?.year||String(yr());
 const filter='<form id="x-academic-filter" data-form="academic-filter" data-module="true" class="card toolbar">'
  +sel('Escola','schoolId',schools,selectedSchool,'required')+inp('Ano letivo','year',selectedYear,'number','required min="2000" max="2100"')
  +'<button type="submit" class="primary" aria-controls="calendar-editor">Carregar calendário</button></form>';
 layout(head('Períodos letivos','Consulte os períodos cadastrados ou configure um novo ano para a escola.')+filter
  +'<p id="calendar-status" role="status" aria-atomic="true">Escolha a escola e o ano letivo e use Carregar calendário para abrir os períodos.</p><div id="calendar-editor"></div>','academic');
 const host=$('#calendar-editor');
 const openCalendar=values=>{
  const calendar=showCalendarEditor(host,values);
  academicSelection={scope,schoolId:values.schoolId,year:values.year};
  return calendar;
 };
 const initial=academicSelection&&openCalendar(academicSelection);
 wireCalendarFilter(ctx,$('#x-academic-filter'),host,$('#calendar-status'),openCalendar,initial);
}
function showCalendarEditor(host,selection){
 const s=state(),school=s.schools.find(record=>record.id===selection.schoolId),year=+selection.year;
 if(!school)throw Error('A escola selecionada deixou de estar disponível para a função ativa.');
 const c=calendarFor(s,school.id,year),used=(get().data.calendarUsage||[]).includes(school.id+'|'+year)||calendarUsed(s,school.id,year);
 const fields=[
  '<h2 id="loaded-calendar" tabindex="-1" aria-describedby="calendar-status">'+esc(school.name)+' · '+esc(year)+'</h2>',
  hidden('schoolId',school.id)+hidden('year',year)+hidden('revision',c.revision||0),
  sel('Organização do ano','kind',Object.entries(calendarModes).map(([id,name])=>({id,name})),c.kind,used?'disabled':'required'),
  '<div id="period-count-wrap" '+(c.kind==='personalizado'?'':'hidden')+'>'+inp('Quantidade de períodos','count',c.periods.length,'number','min="1" max="12"')+'</div>',
  used?'<div class="callout info">Este ano já possui registros. O formato, a quantidade e os nomes dos períodos ficam preservados. Você pode completar as datas, desde que elas incluam as aulas já registradas.</div>':'<p class="hint">Escolha a organização antes de lançar aulas e notas. O calendário inicial tem três trimestres.</p>',
  '<div id="period-rows" class="stack">'+periodRows(c.periods,used)+'</div>',
  '<p class="hint">As datas são opcionais. Informe início e fim juntos, dentro do ano selecionado e sem sobreposição. O Mosaico usa esses intervalos para conferir em qual período ocorre uma aula.</p>',
  '<p class="hint">A organização dos períodos mantém as regras de avaliação e os registros históricos. Férias, feriados e dias letivos mínimos dependem do calendário oficial da escola.</p>'
 ];
 host.innerHTML=form('academic',fields.join(''),'Salvar períodos letivos');
 const editor=host.querySelector('form'),{kind,count}=editor.elements,rows=host.querySelector('#period-rows');
 const drafts=new Map();
 let displayedKind=c.kind;
 function updateCount(){
  const custom=kind.value==='personalizado';
  host.querySelector('#period-count-wrap').hidden=!custom;
  count.disabled=!custom||used;
  count.required=custom&&!used;
 }
 function updatePeriods(){
  const previous=drafts.get(displayedKind)||[];
  for(const fieldset of rows.querySelectorAll('[data-period]')){
   const number=+fieldset.dataset.period;
   previous[number-1]={number,label:editor.elements['label-'+number].value,start:editor.elements['start-'+number].value,end:editor.elements['end-'+number].value};
  }
  drafts.set(displayedKind,previous);
  displayedKind=kind.value;
  updateCount();
  const periods=defaultPeriods(displayedKind,count.value).map((period,index)=>drafts.get(displayedKind)?.[index]||period);
  rows.innerHTML=periodRows(periods,used);
  ctx.enhanceForms();
 }
 updateCount();
 kind.onchange=count.onchange=updatePeriods;
 ctx.enhanceForms();
 return c;
}
function periodRows(periods,locked){return periods.map(p=>`<fieldset class="period-row form-grid" data-period="${p.number}"><legend>Período ${p.number}</legend>${inp('Nome','label-'+p.number,p.label,'text',`required maxlength="80" ${locked?'readonly':''}`)}${inp('Data inicial (opcional)','start-'+p.number,p.start,'date')}${inp('Data final (opcional)','end-'+p.number,p.end,'date')}</fieldset>`).join('');}
export function routeView(route,id){
 if(route==='school-package'){schoolPackageScreen({ctx,layout,head,esc});return true;}
 if(route==='functions'){grantsScreen({ctx,layout,head},id);return true;}
 if(route==='management-policy'){managementRuleScreen({ctx,layout,head},id);return true;}
 const role=user().role,adminRoutes=['network','users','backup'],managementRoutes=['subjects','professionals'];
 if(route==='academic'&&!['admin','gestao','rede'].includes(role)){layout(empty('A gestão configura os períodos letivos.'),route);return true;}
 if(adminRoutes.includes(route)&&!['admin',...(route==='network'?['rede']:[])].includes(role)||managementRoutes.includes(route)&&!management()){layout(empty('Esta ferramenta não pertence ao seu perfil.'),route);return true;}
 if(role==='estudante'&&!['student','mural','about'].includes(route)){location.hash='#student/'+user().studentId;return true;}
 const education=educationViews({state,user,schoolId,layout,head,form,sel,inp,area,hidden,stamp,table,esc,opts,empty,exports,save,ctx,today,yr,sorted,management});
 const work=workViews({state,user,schoolId,layout,head,form,sel,inp,area,hidden,stamp,table,esc,opts,empty,save,ctx,today,yr,sorted,management});
 if(work.routes[route]){work.routes[route](id);return true;}
 if(education.routes[route]){education.routes[route](id);return true;}
 const routes={home:dashboard,classes:rosterView,network,users:userView,subjects,professionals:professionalView,attendance,grades,reports,councils,requests:id=>followups(id,true),followups,mural,resources,imports,search,ai,about,coffee,academic};if(routes[route]){routes[route](id);return true;}return false;
}
async function run(fn,button){if(button)button.disabled=true;try{await fn();}catch(e){ctx.say(e.message,true);}finally{if(button?.isConnected)button.disabled=false;}}
const valNumber=v=>v===''||v===undefined?null:+v;
document.addEventListener('submit',e=>{
 const f=e.target;if(!f.matches('form[data-module]'))return;e.preventDefault();const fd=new FormData(f),v=Object.fromEntries(fd),name=f.dataset.form||f.getAttribute('id').slice(2);if(v.id==='')delete v.id;if(v.revision)v.revision=+v.revision;
 run(async()=>{
  if(name.startsWith('work-')){
   return workViews({state,user,schoolId,layout,head,form,sel,inp,area,hidden,stamp,table,esc,opts,empty,save,ctx,today,yr,sorted,management}).submit(name,f,fd,v);
  }
  if(name.startsWith('edu-')){
   const education=educationViews({state,user,schoolId,layout,head,form,sel,inp,area,hidden,stamp,table,esc,opts,empty,exports,save,ctx,today,yr,sorted,management});
   await education.submit(name,f,fd,v);return;
  }
  if(name==='academic'){const original=calendarFor(state(),v.schoolId,+v.year),periods=[...f.querySelectorAll('[data-period]')].map(el=>{const n=el.dataset.period;return {number:+n,label:v['label-'+n],start:v['start-'+n]||'',end:v['end-'+n]||''};});return save('academic-calendars',{...v,kind:v.kind||original.kind,year:+v.year,periods},'Períodos letivos salvos.','#academic');}
  if(['student','class','subject','professional'].includes(name)){
   const payload={...v,kind:name,schoolId:schoolId()};if(name==='class'){payload.year=+v.year;payload.subjects=String(v.otherSubjects||'').split(';').map(x=>x.trim()).filter(Boolean);}if(name==='subject')payload.active=fd.has('active');
   if(name==='professional')payload.assignments=v.assignments.split('\n').filter(x=>x.trim()).map(line=>{const [className,...parts]=line.split('|'),list=state().classes.filter(x=>x.name.trim()===className.trim());if(list.length!==1)throw Error('Turma não encontrada ou ambígua: '+className+'. Use o nome exato do cadastro.');return {classId:list[0].id,subject:parts.join('|').trim()};});
   return save('roster',payload,'Cadastro salvo.',{student:'#classes',class:'#classes',subject:'#subjects',professional:'#professionals'}[name]);
  }
  if(name==='network'||name==='school')return save('institutions',{...v,kind:name},'Cadastro institucional salvo.','#network');
  if(name==='user'){
   const assignments=fd.getAll('classIds').flatMap(classId=>String(fd.get('subject-'+classId)||'').split(';').filter(x=>x.trim()).map(subject=>({classId,subject:subject.trim()})));
   return save('users',{...v,active:fd.has('active'),schoolIds:v.role==='rede'?[]:fd.getAll('schoolIds'),assignments:v.role==='docente'?assignments:[]},'Acesso salvo. Entregue o nome de acesso e a senha inicial à pessoa. Ela poderá entrar neste computador pelo botão Sair e pela tela de login.','#users');
  }
  if(name==='attendance'){
   const l=state().lessons.find(x=>x.id===v.lessonId),rows=state().students.filter(p=>p.classId===l.classId&&p.status==='ativo').map(p=>({studentId:p.id,revision:valNumber(v['revision-'+p.id]),statuses:[v['t1-'+p.id],v['t2-'+p.id]],justification:v['why-'+p.id]}));return save('attendance',{lessonId:l.id,rows},'Chamada salva para os dois tempos.');
  }
  if(name==='incident')return save('incidents',v,v.id?'Intercorrência atualizada.':'Intercorrência registrada.','#attendance/'+v.lessonId);
  if(name==='amendment')return save('record-amendments',{...v,schoolId:schoolId(),amendmentCount:+v.amendmentCount},'Adendo registrado no histórico.');
  if(name==='grade'){
   const drafts=$$('form[data-form=grade]').filter(other=>other!==f&&JSON.stringify([...new FormData(other)])!==other.dataset.initial).map(other=>({studentId:new FormData(other).get('studentId'),values:[...new FormData(other)]}));
   await ctx.api('grades',{...v,year:+v.year,trimester:+v.trimester,items:[...f.querySelectorAll('[data-grade-item]')].map((el,i)=>({type:v['custom'+i]?.trim()||v['type'+i],unit:v['unit'+i],max:+v['max'+i],score:valNumber(v['score'+i]),noa:valNumber(v['noa'+i])})),quarterlyNoa:valNumber(v.quarterlyNoa),consolidated:fd.has('replaceConsolidated')?null:valNumber(v.consolidated),importedAbsences:valNumber(v.importedAbsences)});
   ctx.setDirty(false);await ctx.reload();grades();
   for(const draft of drafts){const target=$$('form[data-form=grade]').find(el=>new FormData(el).get('studentId')===draft.studentId);if(target){for(const [key,value] of draft.values){const el=target.elements.namedItem(key);if(el){if(el.type==='checkbox')el.checked=true;else el.value=value;}}target.closest('details').open=true;}}
   ctx.setDirty(drafts.length>0);ctx.say('Notas deste estudante salvas.'+(drafts.length?' Outros rascunhos continuam na tela para você salvar.':''));return;
  }
  if(name==='reports'){const r=await ctx.api('reports/batch',{...reportFilter,...v,trimester:reportFilter.trimester?+reportFilter.trimester:null});ctx.setDirty(false);await ctx.reload();reports();ctx.say(r.result.count?`${r.result.count} relatório(s) gerado(s). Selecione os documentos abaixo para conferir e assinar.`:'Nenhum estudante atende ao filtro. Amplie o período ou escolha todos os estudantes.');return;}
  if(name==='council'){
   const current=state().councils.find(x=>x.id===v.id),entries=$$('.council-entry').map(el=>{const studentId=el.dataset.student;return {studentId,...Object.fromEntries(['strengths','difficulties','actions','observations','responsible','deadline','status'].map(k=>[k,v[k+'-'+studentId]||'']))};});
   await save('councils',{...v,classId:v.classId||current?.classId,entries,year:+v.year,trimester:+v.trimester},'Conselho registrado.','#councils');sessionStorage.removeItem('mosaico-import-council');return;
  }
  if(name==='request'||name==='followup')return save(name==='request'?'requests':'followups',{...v,year:+v.year,trimester:+v.trimester},'Acompanhamento salvo.',name==='request'?'#requests':'#followups');
  if(name==='bulletin'){await save('bulletins',{...v,schoolId:schoolId()},'Publicação salva.','#mural');sessionStorage.removeItem('mosaico-import-bulletin');return;}
  if(name==='resource'||name==='reservation')return save(name==='resource'?'resources':'reservations',{...v,schoolId:schoolId()},'Registro salvo.','#resources');
  if(name==='settings')return save('settings',v,'Configuração salva.');
  if(name==='import-file'){
   const file=fd.get('file');
   if(!file?.size||file.size>10*1024*1024)throw Error('Selecione um arquivo de até 10 MB.');
   importDraft=null;$('#import-work').replaceChildren();
   const ext=file.name.split('.').pop().toLowerCase();
   if(ext==='txt'&&v.kind==='students'){
    const entries=(await readListText(file)).split(/\r\n|\r|\n/).map((s,i)=>({name:s.trim(),line:i+1})).filter(r=>r.name);
    if(/^(nome|nome completo|nome do estudante|nome do aluno)$/i.test(entries[0]?.name||''))entries.shift();
    mapping([['Nome'],...entries.map(e=>[e.name])],v.kind,entries.map(e=>e.line));return;
   }
   if(ext==='csv'){mapping(parseDelimited(await readListText(file)),v.kind);return;}
   if(!['xlsx','ods'].includes(ext))throw Error('Use uma planilha CSV, XLSX ou ODS. A lista de estudantes também aceita TXT.');
   const sheets=await readWorkbook(file);
   if(sheets.length===1){mapping(sheets[0].rows,v.kind);return;}
   if(!sheets.length)throw Error('Esta planilha não contém abas.');
   $('#import-work').innerHTML=`<section class="card stack"><h2>Escolha a aba da planilha</h2><label>Aba<select id="import-sheet">${sheets.map((s,i)=>`<option value="${i}">${esc(s.name)}</option>`).join('')}</select></label><button type="button" id="choose-sheet">Continuar</button></section>`;
   $('#choose-sheet').onclick=()=>run(()=>mapping(sheets[+$('#import-sheet').value].rows,v.kind),$('#choose-sheet'));return;
  }
  if(name==='import-map'){
   const {defaultClassId,...mapped}=v;
   if(importDraft.kind==='students'&&mapped.name==='')throw Error('Relacione a coluna Nome.');
   const rows=importDraft.rows.slice(1).map(r=>Object.fromEntries(Object.entries(mapped).filter(([,idx])=>idx!=='').map(([key,idx])=>[key,String(r[+idx]??'').trim()])));
   const lines=importDraft.sourceLines;
   const payload={schoolId:schoolId(),kind:importDraft.kind,defaultClassId,rows};
   const result=await ctx.api('import/preview',payload);importDraft={...payload,fingerprint:result.fingerprint};
   $('#import-work').innerHTML=`<section class="card stack"><h2>Conferência da importação</h2><p>${result.ready} registro(s) pronto(s); ${result.skipped} ignorado(s); ${result.errors} erro(s).</p>${table(['Linha','Situação','Pessoa','Conferência'],result.results.map((r,i)=>[lines?.[i]??r.line,esc(r.status),esc(r.name),esc(r.message)]))}<button class="primary" data-x="commit-import" ${result.errors||!result.ready?'disabled':''}>Confirmar e gravar os registros conferidos</button><p class="hint">Se houver erros, corrija o arquivo e faça uma nova leitura. Nenhum dado deste arquivo foi gravado ainda.</p></section>`;ctx.setDirty(false);return;
  }
  if(name==='extract-file'){
   const text=await readFileText(fd.get('file'));$('#import-work').innerHTML=`<section class="card stack"><h2>Texto extraído para revisão</h2><p>Revise ordem, datas e contexto. A leitura de texto não interpreta automaticamente todas as tabelas ou instruções do documento.</p><textarea id="extracted-text" rows="14">${esc(text)}</textarea><div class="actions"><button data-x="text-to-lesson">Usar na preparação de aula</button><button data-x="text-to-council">Usar na síntese do conselho</button>${management()?'<button data-x="text-to-bulletin">Usar em publicação no mural</button>':''}</div></section>`;ctx.setDirty(false);return;
  }
  if(name==='ai'){const text=`Atue como apoio ao planejamento docente, sob revisão humana.\nObjetivo: ${v.goal}\nContexto pedagógico: ${v.context}\n\nConteúdo e instruções:\n${v.instructions}\n\nCritérios:\n${v.criteria}\n\nNão invente fatos ou referências. Diferencie proposta, evidência e incerteza. Não faça diagnóstico nem classificação automatizada de estudantes. Entregue uma proposta que o professor possa revisar e adaptar.`;$('#ai-output').value=text;ctx.setDirty(false);ctx.say('Instrução preparada. Confira antes de enviar ao ChatGPT.');}
 },e.submitter);
});
document.addEventListener('click',e=>{const b=e.target.closest('[data-x]');if(!b)return;run(async()=>{
 const a=b.dataset.x;
 if(a==='export-contents')return binary('export',{kind:'contents',query:$('#lesson-search').value,classId:$('#lesson-class').value,trimester:$('#lesson-term').value,year:$('#lesson-year').value,schoolId:schoolId(),format:b.closest('.export-set').querySelector('[name=format]').value});
 if(a==='export'){const spec=JSON.parse(b.dataset.spec);if(spec.kind==='early-report'){const card=b.closest('section');Object.assign(spec,{mode:card.querySelector('[name=careReport]').value,studentId:card.querySelector('[name=reportStudent]').value,coded:card.querySelector('[name=reportIdentity]').value==='code',from:card.querySelector('[name=reportFrom]').value,to:card.querySelector('[name=reportTo]').value});}if(spec.kind==='students'&&$('#roster-class'))spec.classId=$('#roster-class').value;return binary('export',{...spec,schoolId:schoolId(),format:b.closest('.export-set').querySelector('[name=format]').value});}
 if(a==='sign-reports'){const ids=$$('.report-check:checked').map(x=>x.value);if(!$('#reviewed')?.checked)throw Error('Confira os documentos selecionados antes de assinar.');return save('sign',{ids,confirm:true},'Sua assinatura já consta nos documentos, independentemente das demais assinaturas.');}
 if(a==='zip-reports')return binary('export/zip',{ids:$$('.report-check:checked').map(x=>x.value),schoolId:schoolId(),format:b.closest('.export-set').querySelector('[name=format]').value});
 if(a==='sign-council'){if(!$(`.council-review[data-id="${b.dataset.id}"]`)?.checked)throw Error('Confira a ata e marque a confirmação.');return save('sign',{ids:[b.dataset.id],confirm:true,kind:'council'},'Ata assinada.');}
 if(a==='cancel-incident'){if(!confirm('Anular este registro? O histórico será preservado e o registro deixará de contar para novas solicitações.'))return;const item=state().incidents.find(x=>x.id===b.dataset.id);return save('incidents',{...item,cancelled:true},'Registro anulado.');}
 if(a==='contact-text'){const r=state().requests.find(x=>x.id===b.dataset.id),p=state().students.find(x=>x.id===r.studentId);const text=`Olá, ${p?.guardianName||'responsável'}. A equipe de ${get().data.school?.name||'nossa escola'} solicita uma conversa sobre o acompanhamento escolar de ${r.studentName||p?.name||'estudante'}, turma ${nm('classes',r.classId)}. Por favor, confirme o recebimento e informe sua disponibilidade. Obrigado(a).`;const el=document.createElement('dialog');el.className='contact-dialog';el.innerHTML=`<div class="stack"><h2>Mensagem para revisão</h2><p>A mensagem não foi enviada. Copie, revise e envie pelo canal da escola.</p><textarea rows="7">${esc(text)}</textarea><div class="actions"><button class="copy-contact">Copiar texto</button><button class="close-dialog">Fechar</button></div></div>`;document.body.append(el);el.querySelector('.copy-contact').onclick=()=>navigator.clipboard.writeText(el.querySelector('textarea').value).then(()=>ctx.say('Texto copiado.')).catch(()=>ctx.say('Selecione o texto e use Ctrl+C.',true));el.querySelector('.close-dialog').onclick=()=>el.close();el.onclose=()=>el.remove();el.showModal();return;}
 if(a==='commit-import'){const preview=importDraft;if(!preview?.fingerprint)throw Error('Confira a lista antes de gravar.');const r=await ctx.api('import/commit',preview);ctx.setDirty(false);await ctx.reload();if(preview.kind==='students'){importDraft=null;location.hash='#classes';}else imports();ctx.say(`${r.ready} registro(s) importado(s). Confira os cadastros na escola selecionada.`);return;}
 if(a==='import-template'){const kind=$('#x-import-file [name=kind]').value,keys=Object.keys(importColumns[kind]);ctx.download('\uFEFF'+keys.map(k=>importColumns[kind][k]).join(';')+'\r\n','Mosaico_Modelo_'+kind+'.csv','text/csv;charset=utf-8');return;}
 if(a.startsWith('text-to-')){const dest=a.slice(8),text=$('#extracted-text').value,max=dest==='council'?6000:16000;if(text.length>max)throw Error('Selecione e resuma o trecho a importar para até '+max+' caracteres.');sessionStorage.setItem('mosaico-import-'+dest,text);ctx.setDirty(false);location.hash=dest==='lesson'?'#lesson/new/edit':dest==='council'?'#councils':'#mural';return;}
 if(a==='copy-ai'){const text=$('#ai-output').value;if(!text)throw Error('Prepare a instrução primeiro.');try{await navigator.clipboard.writeText(text);ctx.say('Instrução copiada.');}catch{$('#ai-output').select();ctx.say('Use Ctrl+C para copiar o texto selecionado.');}return;}
 },b);});
