// SPDX-License-Identifier: AGPL-3.0-or-later
import {isGradedStage,isInfantStage,classSeries} from './school-stages.mjs';
import {calendarFor} from './periods.mjs';
import {applicablePlanFields,planSeries,planSources,planTextFields,suggestPlan} from './plan-suggestions.mjs';
import {policyFor,initialItems,annualResult,periodResult,attendanceResult,planBlocks,planStages,callStages,careTypes,careCategories,careFields,childRoles,attendanceMinimum} from './education-rules.mjs';

const filters=new Map();
const display=n=>n==null?'Em aberto':Number(n).toLocaleString('pt-BR',{maximumFractionDigits:2});
const byteText=n=>n<1024?display(n)+' B':n<1024**2?display(n/1024)+' KiB':display(n/1024**2)+' MiB';
const option=(id,name)=>({id:String(id),name});
const asOptions=rows=>rows.map(([id,name])=>({id,name}));
const blank=option('','Selecione');
const qs=s=>document.querySelector(s);
const dateLabel=s=>s?s.split('-').reverse().join('/'):'';
const twoDigit='step="0.01" required';
const suggestionLabels={diagnosis:'sondagem',goals:'metas',methodology:'metodologia',assessment:'avaliação',schedule:'cronograma'};

export function wirePlanSuggestions(form,terms,setDirty){
 if(!form)return;
 const fields=form.elements;
 const notice=form.querySelector('[data-plan-feedback]');
 const source=form.querySelector('[data-plan-source]');
 const previous={};
 form.querySelector('[data-fill-plan]').onclick=()=>{
  if(!fields.series.value.trim()||!fields.subject.value.trim()){
   notice.textContent='Informe a série e o componente curricular para preparar a sugestão.';
   (fields.series.value.trim()?fields.subject:fields.series).focus();
   return;
  }
  const periods=[...form.querySelectorAll('input[name="periods"]:checked')].map(box=>terms.find(t=>t.number===Number(box.value))?.label).filter(Boolean);
  const reference=fields.curriculumObjective.value;
  const generated=suggestPlan({series:fields.series.value,subject:fields.subject.value,reference,periods});
  const values=Object.fromEntries(planTextFields.map(key=>[key,fields[key].value]));
  const changed=applicablePlanFields(values,previous,generated);
  if(!changed.length){
   notice.textContent='Os campos preenchidos já estão em dia. Para receber uma nova sugestão em um campo, apague o texto dele e use o botão novamente.';
   return;
  }
  for(const key of changed){
   fields[key].value=generated[key];
   previous[key]=generated[key];
  }
  const evidence=[fields.subject.value+' · '+fields.series.value,generated.source];
  if(reference.trim())evidence.push('Objetivo local usado: '+reference.trim());
  evidence.push('Campos sugeridos: '+changed.map(key=>suggestionLabels[key]).join(', ')+'.');
  fields.suggestionSource.value=evidence.join(' ');
  source.textContent=fields.suggestionSource.value;
  notice.textContent=changed.length===1?'Um campo preenchido. Revise o texto antes de salvar.':changed.length+' campos preenchidos. Revise os textos antes de salvar.';
  setDirty(true);
 };
}
function statusCell(value,limit,suffix=''){
 if(value==null)return '<span class="muted">Em aberto</span>';
 const low=limit!=null&&value<limit;
 return '<span class="'+(low?'threshold-low':'')+'">'+display(value)+suffix+(low?' · abaixo de '+display(limit)+suffix:'')+'</span>';
}

export function educationViews(h){
 const {state,user,schoolId,layout,head,form,sel,inp,area,hidden,stamp,table,esc,opts,empty,exports,save,ctx,today,yr,sorted,management}=h;
 const s=state(),u=user(),sid=schoolId(),school=s.schools.find(x=>x.id===sid);
 const professional=['admin','gestao','docente'].includes(u.role);
 const regular=c=>isGradedStage(c.stage);
 const periods=(c,y)=>calendarFor(s,c.schoolId,y).periods;
 const componentList=c=>management()?[...new Set([c.subject,...(c.subjects||[]),...s.subjects.filter(x=>x.active).map(x=>x.name)])]:[...new Set((u.assignments||[]).filter(a=>a.classId===c.id).map(a=>a.subject))];
 const key=(route)=>[u.id,sid,route].join('|');
 const filter=route=>{if(!filters.has(key(route)))filters.set(key(route),{});return filters.get(key(route));};
 const message=(route,title,body)=>layout(head(title,'')+empty(body),route);
 function classFilter(route,edit,groups,extra={}){
  const f=filter(route);
  if(edit){f.classId=edit.classId;f.year=edit.year;}
  const c=groups.find(g=>g.id===f.classId)||groups[0];
  if(!c)return {};
  if(f.classId!==c.id){f.classId=c.id;f.year=c.year;}
  f.year=Number(f.year)||c.year||yr();
  const toolbar='<div class="toolbar" id="education-filter">'+sel('Turma','classId',groups.map(g=>option(g.id,g.name+' · '+g.year)),c.id)+inp('Ano de referência','year',f.year,'number','required min="2000" max="2100"')+(extra.subject?sel('Componente curricular','subject',componentList(c),f.subject):'')+(extra.plans?sel('Mostrar planos','planScope',[option('group','Turma selecionada'),option('execution','Todas as turmas autorizadas · ano de execução')],f.planScope||'group'):'')+'</div>';
  return {f,c,toolbar};
 }
 function wireFilter(route,redraw){
  const node=qs('#education-filter');if(!node)return;
  node.onchange=e=>{
   const name=e.target.name;if(!name)return;
   const f=filter(route);
   if(ctx.get().dirty&&!confirm('Há alterações não salvas. Deseja mudar o filtro?')){e.target.value=f[name]??'';return;}
   if(!e.target.checkValidity()){e.target.reportValidity();return;}
   ctx.setDirty(false);f[name]=e.target.value;
   if(name==='classId'){f.year=s.classes.find(c=>c.id===f.classId)?.year||yr();f.subject='';f.child='';}
   if(location.hash!=='#'+route)location.hash='#'+route;else redraw();
  };
 }
 const people=(c,oldId)=>sorted(s.students.filter(x=>x.status!=='cancelado'&&(x.classId===c.id&&x.status==='ativo'||x.id===oldId||x.history?.some(y=>y.classId===c.id))));
 const guidance=text=>text?'<p class="callout info"><strong>Orientação institucional</strong> '+esc(text)+'</p>':'';
 const personName=(id,fallback='Estudante')=>s.students.find(x=>x.id===id)?.name||fallback;
 function policies(){
  if(!['admin','gestao','rede'].includes(u.role)||!school)return message('policies','Regras de avaliação','Selecione uma escola da sua rede com acesso de gestão.');
  const f=filter('policies');f.year=Number(f.year)||yr();f.scope=f.scope||'school';
  if(u.role==='gestao')f.scope='school';
  const network=s.networks.find(x=>x.id===school.networkId),scope=f.scope;
  const effective=policyFor(s,sid,f.year);
  const record=s.educationPolicies.find(p=>p.year===f.year&&(scope==='network'?!p.schoolId&&p.networkId===school.networkId:p.schoolId===sid));
  const model=record||(scope==='network'?policyFor({...s,educationPolicies:s.educationPolicies.filter(p=>!p.schoolId)},sid,f.year):effective);
  const contexts=[option('school',school.name),...(['admin','rede'].includes(u.role)?[option('network','Toda a rede · '+network.name)]:[])];
  const toolbar='<div id="education-filter" class="toolbar">'+sel('Aplicar a','scope',contexts,scope)+inp('Ano letivo','year',f.year,'number','required min="2000" max="2100"')+'</div>';
  const fields=hidden('schoolId',sid)+hidden('networkId',school.networkId)+hidden('scope',scope)+hidden('year',f.year)+hidden('revision',record?.revision||0)+
   '<div class="actions"><button type="button" id="rj-preset">Preencher referência do RJ · trimestral regular</button></div><div class="form-grid">'+
   inp('Pontuação máxima do período','max',model.max,'number',twoDigit+' min="1" max="1000"')+inp('Mínimo do período','minimum',model.minimum,'number',twoDigit+' min="0"')+
   inp('Instrumentos por período','items',model.items,'number','required min="1" max="12" step="1"')+sel('Cálculo anual','method',asOptions([['sum','Soma dos períodos'],['mean','Média dos períodos']]),model.method)+
   inp('Mínimo anual','annual',model.annual,'number',twoDigit+' min="0"')+inp('Frequência global mínima no fundamental/médio (%)','attendance',model.attendance,'number',twoDigit+' min="75" max="100"')+
   inp('Nome local da recuperação','recovery',model.recovery,'text','required maxlength="100"')+inp('Sinalizar recuperação abaixo de (% do instrumento ou período)','trigger',model.trigger,'number',twoDigit+' min="0" max="100"')+
   sel('Cálculo da recuperação','recoveryMode',asOptions([['best','Manter o maior resultado'],['threshold','Substituir ao alcançar o percentual de recuperação']]),model.recoveryMode)+'</div>'+
   inp('Norma ou referência local','reference',model.reference,'text','maxlength="400"')+area('Orientação local para o plano de estudos', 'planGuidance',model.planGuidance,'maxlength="1200"')+area('Procedimento e prazo local para requerer a segunda chamada','callGuidance',model.callGuidance,'maxlength="1200"')+area('Outros tipos de intercorrência da rede ou escola (um por linha)','incidentTypes',(model.incidentTypes||[]).join('\n'),'maxlength="6000"');
  layout(head('Regras de avaliação','Configure o ano e o alcance. Uma regra da escola tem prioridade sobre a regra da rede.')+toolbar+
   '<p class="hint">'+(record?'Editando regra gravada.':effective.id&&scope==='school'?'A escola está usando a regra da rede. Salvar cria uma regra própria.':'Confira os valores sugeridos antes de salvar.')+' O alerta ajuda a identificar quem precisa de recuperação. Na referência do RJ, confira o resultado da unidade temática ou do ciclo e use ao menos três instrumentos diversificados. A oferta também pode ser registrada acima do limiar.</p>'+
   form('edu-policy',fields,'Salvar regra')+'<a href="#academic">Consultar ou configurar os períodos letivos</a>','policies');
  qs('#rj-preset').onclick=()=>{const el=qs('[data-form=edu-policy]');for(const [k,v] of Object.entries({max:10,minimum:5,annual:15,items:Math.max(3,Number(el.elements.items.value)||3),method:'sum',trigger:50,attendance:75,recovery:'NOA',recoveryMode:'threshold',reference:'Resolução SEEDUC/RJ nº 6.303/2024, arts. 8º, 30 e 34 · ciclo trimestral'}))el.elements[k].value=v;ctx.setDirty(true);ctx.say('Valores preenchidos. Confira o calendário trimestral, os instrumentos e salve.');};
  wireFilter('policies',policies);
 }
 function indicators(id){
  const route='indicators',old=s.frequencyTotals.find(x=>x.id===id);
  if(!professional)return message(route,'Notas e frequência anual','Área da equipe escolar.');
  const {c,f,toolbar}=classFilter(route,old,s.classes,{subject:true});if(!c)return message(route,'Notas e frequência anual','Cadastre ou vincule uma turma.');
  const subjects=componentList(c);if(!subjects.includes(f.subject))f.subject=subjects[0]||c.subject;
  const y=+f.year,rule=policyFor(s,sid,y),terms=periods(c,y),list=people(c,old?.studentId);
  const isRegular=regular(c),minimum=attendanceMinimum(c.stage,rule);
  const rows=list.map(p=>{
   const records=s.grades.filter(g=>g.year===y&&g.schoolId===sid&&g.studentId===p.id&&g.subject===f.subject);
   const at=attendanceResult(s,p.id,sid,y),official=s.frequencyTotals.find(x=>x.schoolId===sid&&x.studentId===p.id&&x.year===y);
   return [esc(p.name),...(isRegular?terms.map(t=>{
     const entries=records.filter(g=>g.trimester===t.number);
     return entries.length>1?'<span class="hint">Conferir lançamentos de duas turmas</span>':statusCell(periodResult(entries[0]),rule.minimum);
    }):[]),
    ...(isRegular?[statusCell(annualResult(records,terms,rule),rule.annual)]:[]),statusCell(at.percent,minimum,'%'),at.official?'Global conferida pela gestão':at.taught?'Parcial · '+at.present+' de '+at.taught+' tempos registrados':'Sem chamada',...(management()&&official?['<a href="#indicators/'+esc(official.id)+'">Editar consolidado</a>']:management()?['']:[])];
  });
  const officialForm=management()&&list.length?'<details class="card"><summary>'+ (old?'Editar':'Registrar')+' frequência global conferida</summary>'+form('edu-frequency',stamp(old)+hidden('year',y)+hidden('classId',c.id)+sel('Estudante','studentId',list,old?.studentId)+inp('Carga horária letiva total (horas)','taught',old?.taught,'number','required min="0.01" step="0.01"')+inp('Carga horária de presença (horas)','present',old?.present,'number','required min="0" step="0.01"')+inp('Documento ou origem da conferência','reference',old?.reference,'text','required maxlength="300"'),'Salvar frequência global')+'</details>':'';
  layout(head('Notas e frequência anual','O consolidado reúne os períodos disponíveis neste acesso, inclusive após mudança de turma na escola. Lançamentos do mesmo período em duas turmas exigem conferência. A frequência parcial cobre as chamadas registradas.')+toolbar+
   (isRegular?'<p>Mínimo do período: '+display(rule.minimum)+'. Mínimo anual: '+display(rule.annual)+' ('+(rule.method==='mean'?'média':'soma')+').</p>':'<p>Acompanhamento descritivo da educação infantil.</p>')+
   table(['Estudante',...(isRegular?[...terms.map(t=>esc(t.label)),'Consolidado anual']:[]),'Frequência','Origem',...(management()?['Conferência']:[])],rows)+
   '<p class="hint">Frequência da escola considera todos os componentes. A carga horária oficial informada pela gestão tem prioridade sobre as chamadas. Um indicador parcial não define o resultado final.</p>'+officialForm,route);
  wireFilter(route,indicators);
 }
 function plans(id){
  const route='plans',old=s.studyPlans.find(x=>x.id===id),council=id?.startsWith('council-')?s.councils.find(x=>x.id===id.slice(8)):null;
  if(!professional)return message(route,'Dependências e planos de estudos','Área da equipe escolar.');
  const {c,f,toolbar}=classFilter(route,old||council,s.classes.filter(regular),{plans:true});
  if(!c)return message(route,'Dependências e planos de estudos','Cadastre ou vincule uma turma do ensino fundamental ou médio.');
  const y=+f.year,terms=periods(c,y);
  const list=old?[option(old.studentId,old.studentName)]:people(c);
  const showAll=f.planScope==='execution';
  const rows=s.studyPlans.filter(x=>showAll?x.targetYear===y:x.classId===c.id&&(x.year===y||x.targetYear===y)).map(x=>[esc(x.studentName),esc(x.className),esc(x.subject),x.year+' / '+x.targetYear,esc(x.status),dateLabel(x.delivered),'<a href="#plans/'+esc(x.id)+'">Abrir plano</a>']);
  const selectedCouncil=old?.councilId||council?.id||'';
  const fields=stamp(old)+hidden('year',y)+hidden('classId',c.id)+'<div class="form-grid">'+sel('Estudante','studentId',list,old?.studentId)+
   sel('Componente curricular','subject',old?[old.subject]:componentList(c),old?.subject)+inp('Série','series',old?.series??classSeries(c),'text','list="plan-series" maxlength="100" placeholder="Escolha ou escreva a série"')+
   '<datalist id="plan-series">'+planSeries.map(series=>'<option value="'+esc(series)+'"></option>').join('')+'</datalist>'+
   inp('Docente responsável','teacher',old?.teacher||u.name,'text',u.role==='docente'?'readonly':'required maxlength="180"')+inp('Ano de execução da dependência','targetYear',old?.targetYear||y+1,'number','required min="'+y+'" max="2100"')+
   sel('Conselho de classe relacionado','councilId',[option('','Sem vínculo com ata'),...s.councils.filter(x=>x.classId===c.id&&x.year===y).map(x=>option(x.id,dateLabel(x.date)+' · '+x.status))],selectedCouncil)+'</div>'+
   '<fieldset><legend>Períodos de origem da recomposição</legend>'+terms.map(t=>'<label class="row"><input type="checkbox" name="periods" value="'+t.number+'" '+(old?.periods.includes(t.number)?'checked':'')+'>'+esc(t.label)+'</label>').join('')+'</fieldset>'+
   '<fieldset class="stack"><legend>Pré-preenchimento do plano</legend>'+
   area('Objetivo do currículo da escola ou da rede (opcional)','curriculumObjective',old?.curriculumObjective,'maxlength="800" placeholder="Ex.: comparar relatos sobre memória coletiva e identificar seus pontos de vista."')+
   '<div class="actions"><button type="button" class="primary" data-fill-plan>Preencher pela série e disciplina</button></div>'+
   '<p class="hint" data-plan-feedback aria-live="polite">Escolha a série e o componente. Você pode editar cada sugestão. Textos que você já escreveu são preservados.</p>'+
   hidden('suggestionSource',old?.suggestionSource||'')+
   '<details><summary>Origem das sugestões e referências curriculares</summary><p data-plan-source>'+esc(old?.suggestionSource||'Os exemplos de atividade são propostas do Mosaico. A escola decide a sequência da série. O objetivo local, quando informado, orienta a sugestão.')+'</p>'+
   '<ul>'+planSources.map(ref=>'<li><a target="_blank" rel="noopener noreferrer" href="'+esc(ref.url)+'">'+esc(ref.label)+'</a></li>').join('')+'</ul></details></fieldset>'+
   area('Aprendizagens ainda não consolidadas','diagnosis',old?.diagnosis,'maxlength="2500"')+
   Object.entries(planBlocks).map(([k,label])=>area(label,k,old?.[k],'maxlength="3500"')).join('')+
   '<p class="hint">Confira o calendário do próximo período letivo ao definir os prazos de execução.</p>'+
   '<div class="form-grid">'+inp('Município','city',old?.city||school?.city,'text','maxlength="120"')+inp('Data do plano','planDate',old?.planDate||today(),'date','required')+
   sel('Situação','status',planStages,old?.status||planStages[0])+inp('Entrega ao conselho ou à coordenação','delivered',old?.delivered,'date')+
   inp('Formalização no ano de execução','formal',old?.formal,'date')+inp('Data da conclusão','finished',old?.finished,'date')+'</div>'+
   area('Acompanhamento e resultado','outcome',old?.outcome,'maxlength="2500"');
  const reports=old?'<section class="card stack" id="plan-export"><h2>Plano para entrega e assinatura</h2>'+
   sel('Assinatura institucional no documento','planSigner',['Coordenação pedagógica','Direção'],'Coordenação pedagógica')+
   exports('study-plan',{id:old.id})+'<details><summary>Histórico de acompanhamento</summary>'+old.history.map(x=>'<p>'+esc(x.at.slice(0,10)+' · '+x.by+' · '+x.status)+'</p>'+(x.suggestionSource?'<p class="hint">'+esc(x.suggestionSource)+'</p>':'')).join('')+'</details></section>':'';
  layout(head('Dependências e planos de estudos','Registre uma dependência por estudante e componente. A entrega no conselho e a formalização no ano de execução têm datas próprias.')+toolbar+guidance(policyFor(s,sid,y).planGuidance)+
   table(['Estudante','Turma de origem','Componente','Origem / execução','Situação','Entrega','Plano'],rows)+reports+(old?'<a href="#plans">Criar outro plano</a>':'')+
   (list.length&&old?.status!=='Concluída'?form('edu-plan','<h2>'+(old?'Editar':'Preparar')+' plano individual de estudos</h2>'+fields,'Salvar plano'):!list.length?empty('Cadastre estudantes na turma para preparar um plano.'):'') ,route);wireFilter(route,plans);
  const signer=qs('#plan-export select[name="planSigner"]');
  wirePlanSuggestions(qs('form[data-form="edu-plan"]'),terms,ctx?.setDirty);
  if(signer)signer.onchange=()=>{
   const button=qs('#plan-export button[data-x="export"]');
   button.dataset.spec=JSON.stringify({kind:'study-plan',id:old.id,signer:signer.value});
  };
 }
 function makeups(id){
  const route='makeups',old=s.secondCalls.find(x=>x.id===id);
  if(!professional)return message(route,'Segunda chamada','Área da equipe escolar.');
  const {c,f,toolbar}=classFilter(route,old,s.classes.filter(regular));if(!c)return message(route,'Segunda chamada','Cadastre uma turma do ensino fundamental ou médio.');
  const y=+f.year,rule=policyFor(s,sid,y),list=people(c,old?.studentId);
  const rows=s.secondCalls.filter(x=>x.classId===c.id&&x.year===y).map(x=>[esc(personName(x.studentId)),esc(x.subject+' · '+x.title),dateLabel(x.original),dateLabel(x.requested),dateLabel(x.scheduled),esc(x.status),display(x.score),'<a href="#makeups/'+esc(x.id)+'">Consultar</a>']);
  const fields=stamp(old)+hidden('classId',c.id)+hidden('year',y)+'<div class="form-grid">'+sel('Estudante','studentId',list,old?.studentId)+
   sel('Componente curricular','subject',componentList(c),old?.subject)+sel('Período','trimester',periods(c,y).map(p=>option(p.number,p.label)),String(old?.trimester||1))+
   sel('Instrumento de origem','slot',initialItems(rule).map((x,i)=>option(i+1,'Avaliação '+(i+1))),String(old?.slot||1))+
   inp('Nome da avaliação original','title',old?.title,'text','required maxlength="140"')+inp('Data original','original',old?.original,'date','required')+inp('Data da solicitação','requested',old?.requested,'date')+
   sel('Situação','status',callStages,old?.status||'Pendente')+inp('Data da segunda chamada','scheduled',old?.scheduled,'date')+
   inp('Nota obtida (opcional)','score',old?.score??'','number','min="0" max="'+rule.max+'" step="0.01"')+'</div>'+
   area('Motivo informado','reason',old?.reason,'maxlength="1200"')+area('Providências ou observações','notes',old?.notes,'maxlength="1200"')+
   '<label class="row"><input type="checkbox" name="apply">Lançar esta nota na avaliação original, se estiver em branco</label><p class="hint">Ao vincular a nota, o registro desta segunda chamada fica preservado.</p>';
  layout(head('Segunda chamada','Registre a reposição de uma avaliação específica, da pendência até a realização.')+toolbar+guidance(rule.callGuidance)+table(['Estudante','Avaliação','Data original','Solicitação','Reposição','Situação','Nota','Registro'],rows)+
   (old?'<a href="#makeups">Registrar outra segunda chamada</a>':'')+(old?.applied?'<p class="callout info">Nota já vinculada à avaliação original. '+esc(old.notes)+'</p>':list.length?form('edu-call',fields,'Salvar segunda chamada'):empty('A turma precisa de estudantes cadastrados.')),route);
  wireFilter(route,makeups);
 }
 const careModes=asOptions([['all','Consolidado'],['individual','Histórico individual'],['pending','Pendências'],['health','Acidentes, lesões e saúde'],['contacts','Comunicações'],['timeline','Cronologia'],['categories','Resumo por categoria']]);
 function care(id){
  const route='care',old=s.careRecords.find(x=>x.id===id);
  if(!professional)return message(route,'Educação infantil','Área da equipe escolar.');
  const {c,f,toolbar}=classFilter(route,old,s.classes.filter(c=>isInfantStage(c.stage)));
  if(!c)return layout(head('Educação infantil','Para abrir o caderno de registros, a gestão deve indicar Creche ou Pré-escola na etapa da turma.')+'<a class="button" href="#classes">Abrir Turmas e estudantes</a>',route);
  const children=old?.children||[],y=+f.year;
  const classRecords=s.careRecords.filter(x=>x.classId===c.id);
  const records=classRecords.filter(x=>x.year===y).sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time));
  const enrolled=s.students.filter(x=>x.classId===c.id&&x.status==='ativo');
  const names=new Map(s.students.map(p=>[p.id,p.name]));
  const childName=id=>names.get(id)||'Criança '+id;
  function childOptions(participants){
   const ids=new Set(enrolled.map(p=>p.id));
   for(const p of participants)ids.add(p.studentId);
   return sorted([...ids].map(id=>option(id,childName(id))));
  }
  const list=childOptions(children);
  const reportChildren=childOptions(classRecords.flatMap(record=>record.children));
  const reportForm='<section class="card stack"><h2>Relatórios e ficha de campo</h2>'+sel('Relatório','careReport',careModes,'all')+sel('Criança do histórico individual','reportStudent',[blank,...reportChildren])+sel('Identificação','reportIdentity',asOptions([['code','Código da criança'],['name','Nome']]))+
   '<div class="form-grid">'+inp('De','reportFrom',y+'-01-01','date','required')+inp('Até','reportTo',y+'-12-31','date','required')+'</div>'+exports('early-report',{classId:c.id})+'<a class="button" href="/ficha-observacao.html" target="_blank" rel="noopener">Imprimir ficha de campo em branco</a></section>';
  const filesLink=m=>'<a download href="/api/care-records/'+encodeURIComponent(old.id)+'/materials/'+encodeURIComponent(m.hash)+'">'+esc(m.name)+'</a>';
  const files=old?.materials||[];
  const formBody=stamp(old)+hidden('classId',c.id)+'<div class="form-grid">'+inp('Data','date',old?.date||today(),'date','required')+inp('Hora','time',old?.time,'time','required')+
   sel('Tipo','type',careTypes,old?.type)+sel('Categoria','category',careCategories,old?.category)+sel('Prioridade','priority',['Rotina','Atenção','Imediata'],old?.priority)+'</div>'+
   '<fieldset><legend>Crianças e participação no acontecimento</legend>'+list.map(p=>{
    const child=children.find(k=>k.studentId===p.id);
    return '<div class="care-child"><label class="row"><input type="checkbox" name="children" value="'+esc(p.id)+'" '+(child?'checked':'')+'>'+esc(p.name)+'</label>'+
      sel('Participação de '+esc(p.name),'role-'+p.id,childRoles,child?.role)+inp('Síntese individual para o relatório','note-'+p.id,child?.note,'text','maxlength="1000"')+'</div>';
   }).join('')+'</fieldset>'+Object.entries(careFields).map(([k,label])=>area(label,k,old?.[k],['place','facts'].includes(k)?'required maxlength="2500"':'maxlength="2500"')).join('')+
   '<div class="form-grid">'+sel('Situação','status',['Aberto','Em acompanhamento','Encerrado'],old?.status)+sel('Pendência','pendingStatus',['Sem pendência','Pendente','Realizada','Dispensada'],old?.pendingStatus)+inp('Prazo da pendência','due',old?.due,'date')+
   sel('Registro correspondente na pasta física','mirror',['Não se aplica','Pendente','Registrada'],old?.mirror)+'</div>'+
   '<fieldset><legend>Documentos locais do registro</legend>'+files.map(m=>'<label class="row"><input type="checkbox" name="keepFile" value="'+esc(m.hash)+'" checked>Manter '+filesLink(m)+'</label>').join('')+
   '<label>Adicionar PDF, JPG ou PNG (até cinco arquivos, 10 MB por arquivo)<input type="file" name="files" accept=".pdf,.jpg,.jpeg,.png" multiple></label></fieldset>';
  const listRows=records.map(x=>[dateLabel(x.date)+' '+x.time,esc(x.category),esc(x.children.map(k=>childName(k.studentId)).join(', ')),esc(x.status),esc(x.pendingStatus)+(x.due?' · '+dateLabel(x.due):''),'<a href="#care/'+esc(x.id)+'">Abrir registro</a>']);
  const history=old?'<details class="card"><summary>Consultar registro e revisões ('+(old.versions.length+1)+')</summary>'+[old,...old.versions.slice().reverse()].map(x=>'<article class="list-entry"><h3>Revisão '+x.revision+' · '+esc(x.status)+'</h3><p>'+esc((x.updatedBy||x.author)+' · '+x.updatedAt.slice(0,10))+'</p>'+
   '<ul>'+x.children.map(p=>'<li>'+esc(childName(p.studentId)+' · '+p.role+(p.note?' · '+p.note:''))+'</li>').join('')+'</ul>'+
   Object.entries(careFields).filter(([k])=>x[k]).map(([k,label])=>'<p><strong>'+label+'</strong> '+esc(x[k])+'</p>').join('')+'<p>'+esc(x.cancellation||'')+'</p>'+(x.materials||[]).map(filesLink).join(' · ')+'</article>').join('')+'</details>':'';
  const canEdit=!old||old.status!=='Cancelado'&&(management()||old.authorId===u.id);
  const cancel=old&&canEdit?'<details class="card"><summary>Cancelar registro com justificativa</summary>'+form('edu-cancel',stamp(old)+hidden('classId',c.id)+area('Justificativa do cancelamento','cancellation','','required maxlength="1200"'),'Registrar cancelamento')+'</details>':'';
  layout(head('Educação infantil','Caderno da turma para observações, cuidados, comunicação e acompanhamento individual.')+toolbar+reportForm+
   table(['Data e hora','Categoria','Crianças','Situação','Pendência','Registro'],listRows)+(old?'<a href="#care">Registrar outro acontecimento</a>':'')+history+
   (canEdit&&list.length?form('edu-care','<h2>'+(old?'Revisar registro':'Novo acontecimento')+'</h2>'+formBody,'Salvar registro'):!list.length?empty('Cadastre as crianças da turma para registrar o acompanhamento.'):'')+cancel,route);
  wireFilter(route,care);
 }
 function archive(){
  if(u.role!=='admin')return message('archive','Fechamento anual e espaço','Área da administração da instalação.');
  const route='archive',f=filter(route);f.year=Number(f.year)||yr();
  const years=[...new Set([yr(),f.year,...s.classes.map(x=>x.year),...s.studyPlans.flatMap(x=>[x.year,x.targetYear])])].sort((a,b)=>b-a);
  const lessons=s.lessons.filter(l=>+l.date.slice(0,4)===f.year),g=s.grades.filter(g=>g.year===f.year),p=s.studyPlans.filter(x=>x.year===f.year&&x.status!=='Concluída');
  layout(head('Fechamento anual e espaço','Consulte a escola selecionada e guarde uma cópia integral datada da instalação.')+
   '<div class="toolbar" id="education-filter">'+sel('Ano de referência','year',years.map(y=>option(y,y)),String(f.year))+'</div>'+
   '<section class="card stack"><h2>'+f.year+' · '+esc(school?.name)+'</h2><p>'+lessons.length+' aulas, '+g.length+' lançamentos de notas e '+p.length+' planos de estudos em aberto com origem no ano.</p>'+
   '<a class="button primary" download href="/api/backup?ano='+f.year+'">Baixar cópia dos registros e anexos · fechamento '+f.year+'</a><p>A cópia portátil leva os registros educacionais de todos os anos e escolas e seus anexos. Para preservar também os acessos, copie a pasta dados com o Mosaico fechado. O ano no nome identifica o fechamento. Cadastre as turmas do ano seguinte e mantenha o histórico das dependências.</p>'+
   '<a href="#plans">Consultar dependências</a><a href="#backup">Conferir restauração e cópia de contas</a></section><section class="card stack"><h2>Espaço usado nesta instalação</h2><p role="status" id="disk-result">Consultando o armazenamento local…</p></section>',route);
  const node=qs('#disk-result');
  ctx.api('storage').then(x=>{if(node.isConnected)node.textContent='Base de dados: '+byteText(x.dbBytes)+', incluindo '+byteText(x.attachments)+' em anexos únicos. Cópias locais: '+byteText(x.backupBytes)+' em '+x.backupCount+' arquivos.';}).catch(e=>{if(node.isConnected)node.textContent=e.message;});wireFilter(route,archive);
 }
 async function submit(name,formElement,fd,v){
  if(name==='edu-policy')return save('education-policies',{...v,incidentTypes:(v.incidentTypes||'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean),revision:+(v.revision||0)},'Regra salva para o alcance e ano escolhidos.');
  if(name==='edu-plan')return save('study-plans',{...v,periods:fd.getAll('periods')},'Plano individual salvo. Abra o plano para baixar o documento.','#plans');
  if(name==='edu-frequency')return save('frequency-totals',v,'Consolidado de frequência salvo.','#indicators');
  if(name==='edu-call'){
   const grade=s.grades.find(g=>g.classId===v.classId&&g.subject===v.subject&&g.studentId===v.studentId&&g.year===+v.year&&g.trimester===+v.trimester);
   return save('second-calls',{...v,apply:fd.has('apply'),gradeRevision:grade?.revision||0},'Segunda chamada registrada.','#makeups');
  }
  if(name==='edu-cancel')return save('care-records',{...v,status:'Cancelado'},'Registro cancelado com justificativa.','#care');
  if(name==='edu-care'){
   const files=fd.getAll('files').filter(x=>x.size),materials=fd.getAll('keepFile').map(hash=>({hash}));
   if(files.length+materials.length>5||files.some(x=>x.size>10*1024*1024))throw Error('Use até cinco arquivos de 10 MB cada.');
   for(const file of files){const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=()=>reject(Error('Falha ao ler o anexo.'));reader.readAsDataURL(file);});materials.push({name:file.name,size:file.size,data});}
   const children=fd.getAll('children').map(studentId=>({studentId,role:v['role-'+studentId],note:v['note-'+studentId]}));
   return save('care-records',{...v,children,materials},'Registro de educação infantil salvo.','#care');
  }
 }
 return {routes:{policies,plans,makeups,care,indicators,archive},submit};
}
