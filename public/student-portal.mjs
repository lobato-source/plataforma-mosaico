// SPDX-License-Identifier: AGPL-3.0-or-later
import {calendarFor,periodLabel} from './periods.mjs';
import {annualResult,periodResult,policyFor,attendanceMinimum} from './education-rules.mjs';
import {stages,isInfantStage} from './school-stages.mjs';

export const bulletinKinds={aviso:'Aviso',oportunidade:'Oportunidade'};
export const bulletinVisible=(post,stage)=>!post.stage||post.stage==='todos'||post.stage===stage;
export function externalUrl(value){
 if(!value)return '';
 try{
  const url=new URL(value);
  return url.protocol==='https:'&&!url.username&&!url.password?url.href:'';
 }catch{return '';}
}
const catalog=[
 {title:'Enem',source:'Inep',url:'https://www.gov.br/inep/pt-br/areas-de-atuacao/avaliacao-e-exames-educacionais/enem',text:'Consulte o edital, o cronograma, as orientações e as provas das edições anteriores.',stages:['medio']},
 {title:'Olimpíada Mirim de Matemática',source:'OBMEP',url:'https://olimpiadamirim.obmep.org.br/apresentacao',text:'Conheça a olimpíada para o 2º ao 5º ano e converse com a escola sobre a participação.',stages:['fundamental_iniciais'],minLevel:2},
 {title:'Olimpíada Brasileira de Matemática das Escolas Públicas',source:'OBMEP',url:'https://www.obmep.org.br/',text:'Confira as regras da edição, as datas e o banco de questões.',stages:['fundamental_finais','medio']},
 {title:'Educação profissional para jovens',source:'Governo Federal',url:'https://www.gov.br/pt-br/temas/educacao-profissional-e-tecnologica-1',text:'Conheça a Rede Federal e as formas de cursar a educação profissional. Consulte o edital de ingresso da instituição de interesse.',stages:['fundamental_finais','medio']},
 {title:'Ingresso no ensino superior',source:'Ministério da Educação',url:'https://acessounico.mec.gov.br/',text:'Consulte os processos seletivos, os requisitos e os prazos de Sisu, Prouni e Fies.',stages:['medio']},
];
export function opportunitiesFor(stage,level){
 if(!stage||stage==='regular')return catalog;
 return catalog.filter(item=>item.stages.includes(stage)&&(!item.minLevel||!level||level>=item.minLevel));
}
export function ownAttendance(s,student){
 const lessons=new Map(s.lessons.filter(l=>l.schoolId===student.schoolId).map(l=>[l.id,l]));
 return (s.attendance||[]).filter(a=>a.studentId===student.id&&lessons.has(a.lessonId)).map(a=>{
  const l=lessons.get(a.lessonId);
  return {date:l.date,year:Number(l.date.slice(0,4)),period:l.trimester,subject:l.subject,statuses:[...a.statuses]};
 });
}
export function portalPeriod(s,student,year,term=''){
 const notes=s.grades.filter(g=>g.studentId===student.id&&g.schoolId===student.schoolId&&+g.year===year&&(!term||g.trimester===+term));
 const attendance=(s.studentAttendance||ownAttendance(s,student)).filter(a=>a.year===year&&(!term||a.period===+term));
 const totals=(s.frequencyTotals||[]).find(a=>a.studentId===student.id&&a.schoolId===student.schoolId&&a.year===year);
 const taught=attendance.reduce((n,row)=>n+row.statuses.length,0);
 const present=attendance.reduce((n,row)=>n+row.statuses.filter(t=>t==='P').length,0);
 return {notes,attendance,totals,taught,present};
}
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const df=v=>String(v||'').slice(0,10).split('-').reverse().join('/');
const num=n=>Number(n).toLocaleString('pt-BR',{maximumFractionDigits:2});
const activeDay=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');};
export function bulletinCard(item,edit=false){
 const href=externalUrl(item.url),published=df(item.date),deadline=item.deadline?df(item.deadline):'';
 const stage=item.stage&&item.stage!=='todos'?stages[item.stage]:'Todas as etapas';
 return '<article class="card stack"><div class="row between"><span class="pill teal">'+esc(bulletinKinds[item.kind]||'Aviso')+'</span><time datetime="'+esc(item.date)+'">'+esc(published)+'</time></div><h3>'+esc(item.title)+'</h3><p class="prose">'+esc(item.body)+'</p>'+
 '<p class="small muted">'+esc(stage)+(item.authorName?' · Publicado por '+esc(item.authorName):'')+(deadline?' · '+(item.deadline<activeDay()?'Prazo encerrado em ':'Prazo informado pela escola até ')+esc(deadline):'')+'</p>'+
 (href?'<a href="'+esc(href)+'" target="_blank" rel="noopener noreferrer">Consultar publicação externa ('+esc(new URL(href).hostname)+')</a>':'')+
 (edit?'<a href="#mural/'+esc(item.id)+'">Editar publicação</a>':'')+'</article>';
}
export function schoolPostList(posts,emptyMessage,edit=false){
 return '<div class="grid">'+[...posts].sort((a,b)=>b.date.localeCompare(a.date)).map(x=>bulletinCard(x,edit)).join('')+(posts.length?'':'<p class="empty wide">'+esc(emptyMessage)+'</p>')+'</div>';
}
export function studentSections(student,active){
 const prefix='#student/'+encodeURIComponent(student.id);
 return '<nav class="tabs" aria-label="Meu espaço do estudante">'+[['','Atividades'],['resultados','Notas e frequência'],['avisos','Avisos da escola'],['oportunidades','Oportunidades']].map(([key,name])=>'<a href="'+prefix+(key?'/'+key:'')+'"'+(active===key?' class="active" aria-current="page"':'')+'>'+name+'</a>').join('')+'</nav>';
}
export const studentTabs=['resultados','avisos','oportunidades'];
export function opportunityPage(s,student,opportunities){
 const group=s.classes.find(c=>c.id===student.classId);
 const posts=s.bulletins.filter(p=>bulletinVisible(p,group?.stage)&&((p.kind==='oportunidade')===opportunities));
 if(!opportunities)return '<h1>Avisos da escola</h1>'+schoolPostList(posts,'A escola ainda não publicou avisos para sua etapa.');
 const list=opportunitiesFor(group?.stage,group?.gradeLevel);
 return '<h1>Oportunidades</h1><h2>Divulgadas pela escola</h2>'+schoolPostList(posts,'Nenhuma oportunidade publicada pela escola para sua etapa.')+
 (list.length?'<h2>Fontes para acompanhar</h2><p>Abra os portais oficiais para conferir as datas e os critérios da edição atual. Esses links precisam de internet.</p><div class="grid">'+list.map(x=>'<article class="card stack"><span class="eyebrow">'+esc(x.source)+'</span><h3>'+esc(x.title)+'</h3><p>'+esc(x.text)+'</p><a href="'+esc(x.url)+'" target="_blank" rel="noopener noreferrer">Consultar '+esc(x.source)+'</a></article>').join('')+'</div>':'');
}
export function resultsPage(s,student,selectedYear,term=''){
 const group=s.classes.find(c=>c.id===student.classId);
 const ownGrades=s.grades.filter(n=>n.studentId===student.id&&n.schoolId===student.schoolId);
 const calls=s.studentAttendance||ownAttendance(s,student);
 const officials=(s.frequencyTotals||[]).filter(n=>n.studentId===student.id&&n.schoolId===student.schoolId);
 const years=[...new Set([group?.year,...ownGrades.map(g=>g.year),...calls.map(a=>a.year),...officials.map(a=>a.year)].filter(Boolean))].sort((a,b)=>b-a);
 const year=years.includes(+selectedYear)?+selectedYear:(group?.year||years[0]||new Date().getFullYear());
 const calendar=calendarFor(s,student.schoolId,year);
 const period=calendar.periods.some(p=>p.number===+term)?String(term):'';
 const result=portalPeriod(s,student,year,period);
 const rule=policyFor(s,student.schoolId,year);
 const select=(value,label,on)=>'<option value="'+esc(value)+'"'+(on?' selected':'')+'>'+esc(label)+'</option>';
 const chooser='<div class="toolbar"><label>Ano letivo<select id="student-year">'+years.map(y=>select(y,y,y===year)).join('')+'</select></label><label>Período letivo<select id="student-period">'+select('','Todos os períodos',!period)+calendar.periods.map(p=>select(p.number,p.label,p.number===+period)).join('')+'</select></label></div>';
 const rows=result.notes.sort((a,b)=>a.trimester-b.trimester||a.subject.localeCompare(b.subject,'pt-BR')).map(g=>{
  const n=periodResult(g),low=n!=null&&n<rule.minimum;
  return '<tr><td>'+esc(g.subject)+'</td><td>'+esc(periodLabel(s,student.schoolId,year,g.trimester))+'</td><td'+(low?' class="threshold-low"':'')+'>'+(n==null?'Em aberto':num(n)+' / '+num(g.scoring?.max||rule.max)+(low?' · abaixo do mínimo':''))+'</td></tr>';
 });
 const grades=isInfantStage(group?.stage)?'<p>Esta etapa utiliza acompanhamento descritivo.</p>':rows.length?'<div class="table-wrap"><table><thead><tr><th>Componente</th><th>Período</th><th>Resultado</th></tr></thead><tbody>'+rows.join('')+'</tbody></table></div>':'<p>A escola ainda não registrou notas neste período.</p>';
 const minimum=attendanceMinimum(group?.stage,rule);
 const flag=(ratio,min)=>min!=null&&ratio<min?' <span class="threshold-low">Abaixo do mínimo de '+num(min)+'%.</span>':'';
 const score=result.taught?'<p><strong>'+num(100*result.present/result.taught)+'% de presença</strong> nos tempos registrados. '+result.present+' de '+result.taught+' tempos com presença.'+flag(100*result.present/result.taught,minimum)+'</p>':'<p>A escola ainda não registrou chamadas para você neste período.</p>';
 const official=!period&&result.totals?'<p><strong>Consolidado anual conferido pela escola</strong> · '+num(result.totals.taught?100*result.totals.present/result.totals.taught:0)+'% ('+result.totals.present+' de '+result.totals.taught+' tempos).'+flag(100*result.totals.present/result.totals.taught,minimum)+'</p>':'';
 let annual='';
 if(!period&&!isInfantStage(group?.stage)&&result.notes.length){
  const bySubject=new Map();
  for(const grade of result.notes){
   if(!bySubject.has(grade.subject))bySubject.set(grade.subject,[]);
   bySubject.get(grade.subject).push(grade);
  }
  const items=[...bySubject].sort(([a],[b])=>a.localeCompare(b,'pt-BR')).map(([name,grades])=>{
   const value=annualResult(grades,calendar.periods,rule);
   const detail=value==null?'Aguardando todos os períodos':value<rule.annual?'<span class="threshold-low">'+num(value)+' · abaixo do mínimo</span>':num(value);
   return '<li>'+esc(name)+' · '+detail+'</li>';
  });
  annual='<h3>Consolidado anual por componente</h3><p class="small">Mínimo da escola: '+num(rule.annual)+' pontos.</p><ul>'+items.join('')+'</ul>';
 }
 const labels={P:'Presença',F:'Falta',JP:'Falta com justificativa pendente',JV:'Falta com justificativa validada'};
 const details=result.attendance.length?'<details><summary>Ver as chamadas do período</summary><ul>'+[...result.attendance].sort((a,b)=>b.date.localeCompare(a.date)).map(a=>'<li>'+esc(df(a.date)+' · '+a.subject+' · '+a.statuses.map(x=>labels[x]).join(' / '))+'</li>').join('')+'</ul></details>':'';
 return '<h1>Minhas notas e frequência</h1>'+chooser+'<section class="card stack"><h2>Notas por componente</h2>'+grades+annual+'</section><section class="card stack"><h2>Frequência</h2>'+score+official+details+'</section>';
}
