// SPDX-License-Identifier: AGPL-3.0-or-later
import {firstUse,selectUse} from './first-use.mjs';
import {iaClient} from './iaClient.mjs';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {randomBytes,scryptSync,timingSafeEqual,createHash} from 'node:crypto';
import {spawn} from 'node:child_process';
import {saveMaterials,pruneMaterials,materialIndex,readMaterial} from './lesson-files.mjs';
import {stagePortableCopy} from './material-backup.mjs';
import {maxMaterialBytes,maxMaterials} from '../public/material-types.mjs';
import {assessmentPlan} from './assessments.mjs';
import {mobileExport,mobileReturn} from './mobile.mjs';
import {ownSignature,saveSignature,issueSignature} from './signature.mjs';
import {schoolsFor} from './institution.mjs';
import {openStore} from './store.mjs';
import {VERSION,assert,text,putLesson,putBoard,submitResponse,putFeedback} from './domain.mjs';
import {readBackup,visibleState,requireClass,isManager,recordAudit} from './institution.mjs';
import {allUsers,safeUser,updateUser} from './access.mjs';
import {primary,grantsFor,chooseUser,choicesFor,modifyGrants,setManagementRule} from './function-grants.mjs';
import {appendAmendment} from './record-amendments.mjs';
import {managementForNetwork} from '../public/work-areas.mjs';
import {accessName,firstState} from './onboarding.mjs';
import {configureCalendar} from './academic.mjs';
import {configurePolicy,studyPlan,secondCall,finalFrequency,careRecord} from './education.mjs';
import {saveMindMap,schoolWork} from './workspace.mjs';
import * as school from './school.mjs';
import {importRows} from './imports.mjs';
import {mergeRosterPackage,packageTargets} from './roster-package.mjs';
import {exportData,exportFile,zipReports} from './exports.mjs';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const hash=s=>createHash('sha256').update(s).digest('hex');
function passwordHash(s){const salt=randomBytes(16).toString('hex');return salt+':'+scryptSync(s,salt,32).toString('hex');}
function passwordOK(s,encoded){if(typeof s!=='string'||s.length>256||typeof encoded!=='string')return false;const [salt,h]=encoded.split(':');if(!h)return false;const b=Buffer.from(h,'hex');return b.length===32&&timingSafeEqual(scryptSync(s,salt,32),b);}
const recovery=()=>randomBytes(16).toString('hex').match(/.{1,4}/g).join('-').toUpperCase();
const validPassword=s=>{assert(typeof s==='string'&&s.length>=10&&s.length<=256,'Use uma senha com dez a 256 caracteres.');return s;};
export function createServer({dataDir=process.env.MOSAICO_DATA_DIR||path.join(process.env.LOCALAPPDATA||path.join(os.homedir(),'.local','share'),'Mosaico','dados')}={}){
 const store=openStore(dataDir),sessions=new Map(),attempts=new Map();
 const ia=iaClient(store);
 if(store.get('profile'))store.localBackup('abertura');
 function checkRate(key){const r=attempts.get(key);assert(!r||r.until<Date.now()||r.count<8,'Muitas tentativas. Aguarde cinco minutos.',429);}
 function failure(key){const old=attempts.get(key);attempts.set(key,{count:old&&old.until>Date.now()?old.count+1:1,until:Date.now()+300000});}
 function tokenOf(req){return (req.headers.cookie||'').match(/(?:^|;\s*)mosaico_session=([a-f0-9]{64})/)?.[1];}
 function session(req){
  const token=tokenOf(req),item=token&&sessions.get(hash(token));
  if(!item||item.until<Date.now())return null;
  const account=allUsers(store).find(u=>u.id===item.userId&&u.active);
  if(!account)return null;
  const state=store.get('state'),grants=grantsFor(store,account.id);
  if(account.role==='estudante'&&!schoolsFor(state,account).length)return null;
  const user=item.profileId?chooseUser(state,account,grants,item.profileId,item.schoolId):null;
  return {...item,account,grants,user:user||{id:account.id,role:'pendente'},choices:choicesFor(state,account,grants)};
 }
 function requireDomain(s,u,schoolId,...domains){
  if(u.role!=='gestao')return;
  const school=s.schools.find(x=>x.id===schoolId),net=s.networks.find(n=>n.id===school?.networkId);
  const scope=managementForNetwork(net,u.function)?.domains||[];
  assert(domains.some(a=>scope.includes(a)),'A matriz da rede reserva esta ação a outra função.',403);
 }
 function restoreRecords(backup, token, directory) {
  const files=materialIndex(backup.state);
  assert(directory||!files.size,'Escolha a cópia completa com os arquivos de aula.');
  const before=store.localBackup('antes-restauracao');
  store.databaseBackup('antes-restauracao');
  store.transaction(()=>{
   store.db.exec("DELETE FROM kv WHERE key LIKE 'mobile:%'");
   store.db.exec('DELETE FROM lesson_files');
   const insert=store.db.prepare('INSERT INTO lesson_files(hash,bytes) VALUES(?,?)');
   for(const hash of files.keys())insert.run(hash,fs.readFileSync(path.join(directory,hash)));
   store.set('state',backup.state);
   store.set('profile',backup.profile);
   const users=store.get('users')||[];
   for(const u of users){
    if(u.professionalId&&!backup.state.professionals.some(p=>p.id===u.professionalId))u.professionalId='';
    if(u.role==='estudante'&&!backup.state.students.some(p=>p.id===u.studentId&&p.status==='ativo'&&u.schoolIds.includes(p.schoolId)))u.active=false;
    if(u.schoolIds.some(sid=>!backup.state.schools.some(s=>s.id===sid))||u.assignments.some(a=>!backup.state.classes.some(c=>c.id===a.classId)))u.active=false;
   }
   store.set('users',users);
  });
  for(const key of sessions.keys())if(key!==hash(token))sessions.delete(key);
  sessions.get(hash(token)).schoolId='';
  return before;
 }
 const server=http.createServer(async(req,res)=>{
  const port=server.address().port,hosts=[`127.0.0.1:${port}`,`localhost:${port}`];
  const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"};
  const json=(body,status=200,more={})=>{res.writeHead(status,{...headers,'Content-Type':'application/json; charset=utf-8',...more});res.end(JSON.stringify(body));};
  try{
   assert(hosts.includes(req.headers.host),'Endereço local inválido.',403);
   const u=new URL(req.url,`http://${hosts[0]}`),p=u.pathname;
   assert(['GET','HEAD','POST'].includes(req.method),'Método não permitido.',405);
   if(req.method==='POST')assert(hosts.some(h=>req.headers.origin===`http://${h}`),'Abra o Mosaico pelo atalho local.',403);
   if(p==='/api/restore-file'&&req.method==='POST'){
    assert(session(req)?.user.role==='admin','Restauração reservada ao administrador.',403);
    assert(req.headers['x-mosaico-confirmacao']==='RESTAURAR','Digite RESTAURAR para confirmar.');
    assert(req.headers['content-type']==='application/octet-stream','Formato da cópia inválido.',415);
    const directory=fs.mkdtempSync(path.join(store.dir,'restauracao-'));
    try{
     const backup=await stagePortableCopy(req,directory);
     assert(session(req)?.user.role==='admin','Entre novamente para restaurar a cópia.',403);
     return json({ok:true,before:restoreRecords(backup,tokenOf(req),directory)});
    }finally{fs.rmSync(directory,{recursive:true,force:true});}
   }
   let input={};if(req.method==='POST'){assert(req.headers['content-type']?.split(';')[0]==='application/json','Formato inválido.',415);const parts=[];let size=0;const limit=['/api/lessons','/api/care-records','/api/management-records'].includes(p)?(4*Math.ceil(maxMaterialBytes/3)+1024)*maxMaterials+131072:32*1024*1024;if(['/api/lessons','/api/care-records','/api/management-records'].includes(p)){const active=session(req);assert(active,'Entre novamente para continuar.',401);assert(!['estudante','rede'].includes(active.user.role),'Aula preparada pelo profissional.',403);}for await(const part of req){size+=part.length;assert(size<=limit,'O tamanho dos dados excede o limite deste envio.',413);parts.push(part);}try{input=JSON.parse(Buffer.concat(parts).toString('utf8'));}catch{assert(false,'Não foi possível ler os dados.');}assert(input&&typeof input==='object'&&!Array.isArray(input),'Dados inválidos.');}
   if(p==='/api/health'&&req.method==='GET')return json({app:'mosaico',version:VERSION,mode:'individual'});
   if(p==='/api/session'&&req.method==='GET'){const active=session(req);return json({version:VERSION,setup:!store.get('auth'),authenticated:!!active,profile:active?store.get('profile'):null,user:active&&active.user.role!=='pendente'?safeUser(active.user):null,choices:active?.choices||[],needsChoice:active?.user.role==='pendente'});}
   if(p==='/api/setup'&&req.method==='POST'){
    assert(!store.get('auth'),'A configuração já foi concluída.',409);
    const name=text(input.name,'Nome',120,true),school=text(input.school,'Escola ou espaço de trabalho',180,true),login=accessName(input.login),pass=validPassword(input.password),state=firstState(school,input.initialData);const code=recovery();
    const start=store.transaction(()=>{assert(!store.get('auth'),'A configuração já foi concluída.',409);store.set('profile',{name,school});store.set('auth',{login,password:passwordHash(pass),recovery:hash(code)});store.set('state',state);return firstUse(store,input,passwordHash);});store.localBackup('inicio');return json({ok:true,login,recoveryCode:code,studentLogin:start?.studentLogin});
   }
   if(p==='/api/login'&&req.method==='POST'){
    checkRate('login');assert(store.get('auth'),'Configure seu acesso primeiro.',409);const login=String(input.login||'admin').trim().toLowerCase(),user=allUsers(store).find(u=>u.login===login&&u.active);const credential=user?.id==='admin'?store.get('auth').password:user?.password;
    if(!user||!passwordOK(input.password,credential)||user.role==='estudante'&&!schoolsFor(store.get('state'),user).length){failure('login');return json({error:'Usuário ou senha incorretos.'},401);}attempts.delete('login');
    const token=randomBytes(32).toString('hex');sessions.set(hash(token),{until:Date.now()+12*60*60*1000,userId:user.id,schoolId:'',profileId:selectUse(store,user,input.openAs)});return json({ok:true},200,{'Set-Cookie':`mosaico_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200`});
   }
   if(p==='/api/recover'&&req.method==='POST'){
    checkRate('recover');const code=typeof input.code==='string'?input.code.trim().toUpperCase():'';const auth=store.get('auth');if(!auth||hash(code)!==auth.recovery){failure('recover');return json({error:'Código de recuperação incorreto.'},401);}const pass=validPassword(input.password);const newCode=recovery();store.set('auth',{...auth,password:passwordHash(pass),recovery:hash(newCode)});sessions.clear();attempts.clear();return json({ok:true,login:auth.login||'admin',recoveryCode:newCode});
   }
   if(p.startsWith('/api/')){
    const active=session(req);assert(active,'Entre novamente para continuar.',401);const user=active.user;
    if(p==='/api/function'&&req.method==='POST'){
     assert(typeof input.profileId==='string'&&active.choices.some(x=>x.id===input.profileId),'Função fora dos seus vínculos.',403);
     const item=sessions.get(hash(tokenOf(req)));item.profileId=input.profileId;item.schoolId='';return json({ok:true});
    }
    if(p!=='/api/logout')assert(user.role!=='pendente','Escolha a função com que deseja entrar.',403);
    if(req.method==='POST'&&p!=='/api/logout'&&req.headers['x-mosaico-funcao'])
     assert(req.headers['x-mosaico-funcao']===user.profileId,'A função ativa mudou em outra aba. Recarregue e confira antes de salvar.',409);
    const view=()=>visibleState(store.get('state'),user,active.schoolId);
    if(p.startsWith('/api/ia/')){
     const result=await ia.handle(p.slice('/api/ia/'.length),req.method,user,view,input);
     const fresh=session(req);
     assert(fresh?.user?.id===user.id&&fresh.user.profileId===user.profileId&&fresh.schoolId===active.schoolId,'A sessão ou escola mudou. Abra novamente o assistente.',409);
     return json(result);
    }
    const file=result=>{res.writeHead(200,{...headers,'Content-Type':result.type,'Content-Disposition':`attachment; filename="${result.filename}"`});res.end(result.bytes);};
    const materialRoute=p.match(/^\/api\/(lessons|care-records|management-records)\/([\w-]+)\/materials\/([a-f0-9]{64})$/);
    if(materialRoute&&req.method==='GET'){
     const [,kind,recordId,digest]=materialRoute;
     const visible=view().state[{'lessons':'lessons','care-records':'careRecords','management-records':'managementRecords'}[kind]].find(l=>l.id===recordId);
     const files=kind==='care-records'&&visible?[...(visible.materials||[]),...(visible.versions||[]).flatMap(v=>v.materials||[])]:visible?.materials;
     const item=files?.find(m=>m.hash===digest);
     assert(item,'Material não disponível neste acesso.',404);
     const bytes=readMaterial(store.db,digest);
     const encoded=encodeURIComponent(item.name).replace(/['()*]/g,c=>'%'+c.charCodeAt(0).toString(16));
     res.writeHead(200,{...headers,'Content-Type':'application/octet-stream','Content-Length':bytes.length,
      'Content-Disposition':`attachment; filename="material.${item.name.split('.').pop()}"; filename*=UTF-8''${encoded}`});
     return res.end(bytes);
    }
    if(p==='/api/logout'&&req.method==='POST'){sessions.delete(hash(tokenOf(req)));return json({ok:true},200,{'Set-Cookie':'mosaico_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'});}
    if(p==='/api/my-signature'&&req.method==='GET')return json(ownSignature(store,user));
    if(p==='/api/state'&&req.method==='GET'){const v=view();return json({...v,iaEnabled:ia.canUse(user),profile:store.get('profile'),version:VERSION,lastBackup:user.role==='admin'?store.get('lastBackup'):null,user:safeUser(user),choices:active.choices,profileGrants:user.role==='admin'?store.get('functionGrants')||{}:null,users:user.role==='admin'?allUsers(store).map(safeUser):[],accessCatalog:user.role==='admin'?{professionals:store.get('state').professionals,classes:store.get('state').classes,students:store.get('state').students.map(p=>({id:p.id,name:p.socialName||p.name,schoolId:p.schoolId,classId:p.classId,status:p.status}))}:null});}
    if(req.method==='POST'){
     if(p==='/api/my-signature')return json(await saveSignature(store,user,input));
     if(p==='/api/mobile/export'||p==='/api/mobile/preview'||p==='/api/mobile/import'){
      assert(view().schoolId===input.schoolId,'Selecione a escola de origem do caderno.',409);
      if(p.endsWith('/export'))return json(mobileExport(store,user,input));
      if(p.endsWith('/preview'))return json(mobileReturn(store.get('state'),store,user,input));
      return json(store.update(s=>mobileReturn(s,store,user,input,true)));
     }
     if(p==='/api/institutions/delete'){
      const result=store.update(s=>school.removeInstitution(s,user,input,allUsers(store),store.get('functionGrants')||{}));
      for(const item of sessions.values())if(item.schoolId===result.id)item.schoolId='';
      return json({ok:true,result});
     }
     if(p==='/api/context'){visibleState(store.get('state'),user,input.schoolId);sessions.get(hash(tokenOf(req))).schoolId=input.schoolId;return json({ok:true});}
     if(p==='/api/function-grants'){
      const result=store.transaction(()=>modifyGrants(store,user,input));
      for(const [token,item] of sessions)if(item.userId===input.userId&&token!==hash(tokenOf(req)))sessions.delete(token);
      return json({ok:true,result});
     }
     if(p==='/api/users'){const result=updateUser(store,user,input,passwordHash);for(const [token,item] of sessions)if(item.userId===result.id)sessions.delete(token);return json({ok:true,result});}
     if(p==='/api/lessons')return json({ok:true,result:store.update(s=>{
      assert(user.role!=='estudante','Aula preparada pelo profissional.',403);
      const c=requireClass(s,user,input.classId,input.subject);
      const old=input.id?s.lessons.find(x=>x.id===input.id):null;
      if(input.id){assert(old,'Aula não encontrada.',404);requireClass(s,user,old.classId,old.subject);}
      const previous=old?.materials??[];
      const materials=saveMaterials(store.db,previous,input.materials);
      const lesson=putLesson(s,{...input,materials});
      lesson.schoolId=c.schoolId;lesson.authorId=user.id;
      pruneMaterials(store.db,previous,s);
      return lesson;
     })});
     if(p==='/api/boards'||p==='/api/feedback')return json({ok:true,result:store.update(s=>{assert(user.role!=='estudante','Edição reservada ao professor.',403);const lessonId=p.endsWith('boards')?input.lessonId:s.responses.find(x=>x.id===input.id)?.lessonId;const l=s.lessons.find(x=>x.id===lessonId);assert(l,'Aula não encontrada.',404);requireClass(s,user,l.classId,l.subject);return p.endsWith('boards')?putBoard(s,input):putFeedback(s,input);})});
     if(p==='/api/responses')return json({ok:true,result:store.update(s=>{assert(user.role!=='rede','Acesso reservado aos participantes da aula.',403);const l=s.lessons.find(x=>x.id===input.lessonId);assert(l,'Aula não encontrada.',404);requireClass(s,user,l.classId,user.role==='estudante'?undefined:l.subject);if(user.role==='estudante')assert(user.studentId===input.studentId,'Responda apenas pela sua conta.',403);return submitResponse(s,input,user);})});
     if(p==='/api/care-records')return json({ok:true,result:store.update(s=>{
      const old=s.careRecords.find(x=>x.id===input.id),previous=old?.materials||[];
      const materials=input.status==='Cancelado'?previous:saveMaterials(store.db,previous,input.materials);
      assert(materials.every(m=>/\.(pdf|png|jpe?g)$/i.test(m.name)),'Use PDF, JPG ou PNG nos anexos do registro.');
      return careRecord(s,user,input,materials);
     })});
     if(p==='/api/management-records')return json({ok:true,result:store.update(s=>{
      const old=s.managementRecords.find(x=>x.id===input.id),previous=old?.materials||[];
      const materials=saveMaterials(store.db,previous,input.materials),record=schoolWork(s,user,input,materials);pruneMaterials(store.db,previous,s);return record;
     })});
     const operations={'/api/student-status':school.enrollment,'/api/assessment-plan':assessmentPlan,'/api/grades/batch':school.gradesBatch,'/api/record-amendments':appendAmendment,'/api/management-policy':setManagementRule,'/api/mind-maps':saveMindMap,'/api/education-policies':configurePolicy,'/api/study-plans':studyPlan,'/api/second-calls':secondCall,'/api/frequency-totals':finalFrequency,'/api/academic-calendars':configureCalendar,'/api/roster':school.roster,'/api/institutions':school.institution,'/api/attendance':school.takeAttendance,'/api/incidents':school.incident,'/api/grades':school.grade,'/api/followups':school.followup,'/api/requests':(s,u,v)=>school.followup(s,u,v,'requests'),'/api/councils':school.council,'/api/reports/batch':school.batchReports,'/api/sign':(s,u,v)=>school.signDocuments(s,u,v,ownSignature(store,u).image),'/api/bulletins':school.bulletin,'/api/resources':school.resource,'/api/reservations':school.reservation,'/api/settings':school.settings};
     if(operations[p])return json({ok:true,result:store.update(s=>{
      const limits={'/api/academic-calendars':['pedagogica','documental','curriculo'],'/api/bulletins':['comunidade','documental'],'/api/resources':['infraestrutura'],'/api/roster':input.kind==='professional'?['pessoas']:input.kind==='subject'?['pedagogica','curriculo']:['documental']};
      if(limits[p])requireDomain(s,user,input.schoolId,...limits[p]);
      return operations[p](s,user,input);
     })});
     if(p==='/api/roster-package/targets')return json(packageTargets(store.get('state'),user,input));
     if(p==='/api/roster-package/preview')return json(mergeRosterPackage(store.get('state'),user,input));
     if(p==='/api/roster-package/commit')return json(store.update(s=>mergeRosterPackage(s,user,input,true)));
     if(p==='/api/import/preview'||p==='/api/import/commit'){
      const commit=p==='/api/import/commit';
      const run=s=>{
       if(input.kind==='students')requireDomain(s,user,input.schoolId,'documental');
       if(input.kind==='professionals')requireDomain(s,user,input.schoolId,'pessoas');
       return importRows(s,user,input,commit);
      };
      return json(commit?store.update(run):run(store.get('state')));
     }
     if(p==='/api/export')return file(await exportFile(exportData({...view().state,metrics:view().metrics},user,{...input,documentSignature:input.signOwn===true&&['docx','pdf'].includes(input.format)?issueSignature(store,user):null,schoolId:active.schoolId||input.schoolId}),input.format));
     if(p==='/api/export/zip')return file(await zipReports(view().state,user,input));
     if(p==='/api/profile'){assert(user.role==='admin','Somente o administrador altera esta identificação.',403);const profile={name:text(input.name,'Nome',120,true),school:text(input.school,'Instituição',180,true)};store.set('profile',profile);return json({ok:true});}
     if(p==='/api/restore'){assert(user.role==='admin','Restauração reservada ao administrador.',403);assert(input.confirm==='RESTAURAR','Digite RESTAURAR para confirmar.');return json({ok:true,before:restoreRecords(readBackup(input.backup),tokenOf(req))});}
    }
    if(p==='/api/storage'&&req.method==='GET'){assert(user.role==='admin','Área da administração.',403);return json(store.diskUse());}
    if(p==='/api/backup'&&req.method==='GET'){
     assert(user.role==='admin','Cópia integral reservada ao administrador.',403);
     const year=new URL(req.url,'http://localhost').searchParams.get('ano');
     assert(year===null||/^(20[0-9]{2}|2100)$/.test(year),'Ano inválido.');
     const filename=store.localBackup(year?'fechamento-'+year:'exportacao');
     const file=path.join(store.dir,'backups',filename);
     res.writeHead(200,{...headers,'Content-Type':filename.endsWith('.json')?'application/json':'application/octet-stream',
      'Content-Length':fs.statSync(file).size,'Content-Disposition':`attachment; filename="${filename}"`});
     fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);return;
    }
    assert(false,'Recurso não encontrado.',404);
   }
   assert(req.method!=='POST','Endereço não encontrado.',404);
   const rel=p==='/'?'index.html':p.slice(1);const file=path.resolve(root,'public',rel);
   assert(file.startsWith(path.join(root,'public')+path.sep)&&!rel.split('/').some(part=>part.startsWith('.'))&&/\.(html|mjs|cjs|css|jpeg|png|md)$/.test(rel)&&fs.existsSync(file)&&fs.statSync(file).isFile(),'Página não encontrada.',404);
   const mime={'.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.cjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.jpeg':'image/jpeg','.png':'image/png','.md':'text/plain; charset=utf-8'};
   if(rel==='caderno.html')headers['Content-Disposition']='attachment; filename="Caderno_Mosaico_0.8.0.html"';
   res.writeHead(200,{...headers,'Content-Type':mime[path.extname(file)]});if(req.method==='HEAD')res.end();else fs.createReadStream(file).pipe(res);
  }catch(e){if(!res.headersSent)json({error:e.status?e.message:'Não foi possível concluir. Seus registros anteriores foram preservados.'},e.status||500);else res.end();if(!e.status)console.error(e.message);}
 });
 server.once('listening',()=>{void ia.start();});
 server.on('close',()=>{ia.close();store.db.close();});return {server,store};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const {server}=createServer();const port=4873;
 server.on('error',e=>{console.error(e.code==='EADDRINUSE'?'A porta 4873 está ocupada. Se o Mosaico já estiver aberto, use a janela existente.':e.message);process.exit(1);});
 server.listen(port,'127.0.0.1',()=>{console.log(`Mosaico ${VERSION} · piloto individual\nAbra http://127.0.0.1:${port}\nMantenha esta janela aberta. Para encerrar, feche-a após salvar.`);if(process.argv.includes('--open')&&process.platform==='win32')spawn('cmd.exe',['/c','start','','http://127.0.0.1:'+port],{windowsHide:true});});
 process.on('SIGINT',()=>server.close(()=>process.exit(0)));
}
