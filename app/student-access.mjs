// SPDX-License-Identifier: AGPL-3.0-or-later
import {periodResult} from '../public/education-rules.mjs';
import {bulletinVisible,ownAttendance} from '../public/student-portal.mjs';

const pick=(item,keys)=>Object.fromEntries(keys.filter(key=>Object.hasOwn(item,key)).map(key=>[key,item[key]]));

// Only add data here when there is a student-facing use for it. Staff modules can
// store sensitive information, including text and attachments about several pupils.
export function studentViewState(source,user,school){
 const state={schema:source.schema,settings:{mascotName:source.settings.mascotName,supportUrl:''}};
 for(const key of Object.keys(source))if(Array.isArray(source[key]))state[key]=[];
 const person=school&&source.students.find(p=>p.id===user.studentId&&p.schoolId===school.id&&p.status==='ativo');
 const group=person&&source.classes.find(c=>c.id===person.classId&&c.schoolId===school.id);
 state.studentAttendance=[];
 if(!group)return {state,schoolId:'',school:null,metrics:[],calendarUsage:[]};
 const own=r=>r.schoolId===school.id&&r.studentId===person.id;
 const schoolPublic=pick(school,['id','networkId','name','city','inep']);
 state.schools=[schoolPublic];
 state.networks=source.networks.filter(n=>n.id===school.networkId).map(n=>pick(n,['id','name','type']));
 state.classes=[pick(group,['id','name','year','schoolId','subject','subjects','stage','gradeLevel','active'])];
 state.students=[pick({...person,name:person.socialName||person.name},['id','name','classId','schoolId','status','registration'])];
 state.academicCalendars=source.academicCalendars.filter(c=>c.schoolId===school.id).map(c=>pick(c,['id','schoolId','year','kind','periods']));
 state.educationPolicies=(source.educationPolicies||[]).filter(r=>r.schoolId===school.id||(!r.schoolId&&r.networkId===school.networkId))
  .map(r=>pick(r,['schoolId','networkId','year','max','minimum','annual','method','recovery','trigger','recoveryMode','attendance','items']));
 state.lessons=source.lessons.filter(l=>l.schoolId===school.id&&l.classId===group.id&&l.published)
  .map(l=>pick(l,['id','revision','schoolId','classId','subject','title','date','trimester','objectives','content','question','published','links','materials']));
 const lessonIds=new Set(state.lessons.map(l=>l.id));
 state.responses=source.responses.filter(r=>r.studentId===person.id&&lessonIds.has(r.lessonId)&&r.simulated!==true);
 state.grades=source.grades.filter(own).map(g=>({...pick(g,['id','studentId','classId','schoolId','year','trimester','subject']),scoring:{max:g.scoring?.max},consolidated:periodResult(g)}));
 state.studentAttendance=ownAttendance(source,person);
 state.frequencyTotals=(source.frequencyTotals||[]).filter(own).map(t=>pick(t,['studentId','schoolId','year','present','taught']));
 state.bulletins=source.bulletins.filter(b=>b.schoolId===school.id&&bulletinVisible(b,group.stage))
  .map(b=>pick(b,['id','schoolId','title','date','body','stage','kind','url','deadline','authorName']));
 state.reports=source.reports.filter(r=>own(r)&&r.signatures.length);
 return {state,schoolId:school.id,school:schoolPublic,metrics:[],calendarUsage:[]};
}
