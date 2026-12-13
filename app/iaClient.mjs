// SPDX-License-Identifier: AGPL-3.0-or-later
import {createHash} from 'node:crypto';
import {assert} from './domain.mjs';
import {buildContext,messagesFor} from './ia-context.mjs';
import {display,localUrl,persist,readSettings} from './ia-settings.mjs';
import {manageGateway} from './ia-gateway.mjs';

async function request(url,route,token='',data=null,model=''){
 const headers={Accept:'application/json'};
 if(token)headers.Authorization='Bearer '+token;
 if(data){headers['Content-Type']='application/json';headers['x-openclaw-model']=model;}
 try{
  const res=await fetch(localUrl(url)+route,{headers,method:data?'POST':'GET',body:data?JSON.stringify(data):undefined,redirect:'error',signal:AbortSignal.timeout(data?90000:4500)});
  if(!res.ok){
   await res.body?.cancel();
   if([401,403].includes(res.status))assert(false,'Confira o token do gateway. Ele é diferente da chave do provedor.',502);
   if(res.status===404||res.status===405)assert(false,'Ative a interface de chat do OpenClaw e confira o modelo configurado.',502);
   if(res.status===429)assert(false,'Limite de solicitações atingido. Aguarde antes de tentar de novo.',429);
   assert(false,'O gateway respondeu com erro '+res.status+'. Confira a chave do provedor e o modelo instalado.',502);
  }
  assert(res.headers.get('content-type')?.includes('application/json'),'O endereço respondeu sem o formato do OpenClaw. Confira a porta.',502);
  let size=0;const pieces=[];
  for await(const chunk of res.body){size+=chunk.length;assert(size<=1048576,'Resposta grande demais. Reduza a solicitação.',502);pieces.push(chunk);}
  return JSON.parse(Buffer.concat(pieces).toString('utf8'));
 }catch(e){
  if(e.status)throw e;
  assert(false,e.name==='TimeoutError'?'O gateway demorou a responder. Verifique se o modelo está carregado.':'Não foi possível conversar com o gateway. Confira a URL, aguarde a inicialização e tente novamente.',502);
 }
}

export function iaClient(store,manager=manageGateway(store)){
 let busy=false;
 const validRole=u=>['admin','docente','gestao','estudante'].includes(u.role);
 const config=()=>readSettings(store);
 const status=()=>display(config(),manager.installed());
 const canUse=u=>validRole(u)&&config().enabled&&(u.role!=='estudante'||config().mode==='local');
 async function handle(route,method,user,view,input){
  const admin=user.role==='admin';
  if(route==='settings'){
   assert(admin,'Configuração reservada à administração da instalação.',403);
   if(method==='GET')return status();
   assert(method==='POST','Método inválido.',405);
   assert(!busy,'Há uma solicitação em andamento. Tente salvar em instantes.',409);
   const cfg=persist(store,input,manager.installed());
   await manager.refresh();
   return {...display(cfg,manager.installed()),warning:manager.error()};
  }
  assert(method==='POST','Método inválido.',405);
  const cfg=config();
  if(route==='test'){
   assert(admin,'Teste reservado à administração.',403);
   const url=localUrl(input.url);
   const result=await request(url,'/healthz');
   assert(result?.ok===true||result?.status==='live','O serviço respondeu, mas não confirmou a integridade do gateway.',502);
   try{
    const token=input.clearToken?'':input.token|| (url===cfg.url?manager.auth(cfg):'');
    assert(typeof token==='string'&&/^[\x21-\x7e]{0,4096}$/.test(token),'Confira o token.');
    const models=await request(url,'/v1/models',token);
    assert(models?.data?.some(x=>/^openclaw(?:$|[/:])/.test(x.id)),'O serviço não identificou o agente OpenClaw.',502);
    return {ok:true,ready:true,message:'Gateway respondendo. Acesso aos agentes confirmado. O teste não executou o modelo.'};
   }catch(e){return {ok:true,ready:false,message:'Gateway respondendo. '+(e.status?e.message:'Confira o acesso aos agentes.')};}
  }
  assert(['preview','ask'].includes(route),'Operação inválida.',404);
  assert(canUse(user),'Assistente desativado ou indisponível para esta função.',403);
  const data=buildContext(user,view(),input);
  const proof=createHash('sha256').update(JSON.stringify([user.id,user.profileId,cfg.revision,input.schoolId,data])).digest('hex');
  if(route==='preview')return {data,proof,mode:cfg.mode,model:cfg.model};
  assert(input.proof===proof,'Os dados ou o perfil mudaram. Abra novamente a prévia.',409);
  assert(!busy,'O Lupi está atendendo outra solicitação nesta instalação. Aguarde um instante.',409);
  if(manager.managed(cfg))assert(manager.owned(),manager.error()||'Aguarde o início do gateway ou salve as configurações novamente.',503);
  const token=manager.auth(cfg);
  assert(token,'Configure o token do gateway local ou instale o módulo opcional.',409);
  busy=true;
  try{
   const result=await request(cfg.url,'/v1/chat/completions',token,{model:'openclaw/default',stream:false,tool_choice:'none',messages:messagesFor(data)},cfg.model);
   const content=result.choices?.[0]?.message?.content;
   const answer=Array.isArray(content)?content.filter(b=>b.type==='text').map(b=>b.text).join('\n'):content;
   assert(typeof answer==='string'&&answer.trim()&&answer.length<=40000,'O assistente não devolveu um texto utilizável. Confira o modelo.',502);
   return {answer:answer.trim()};
  }finally{busy=false;}
 }
 return {handle,canUse,start:manager.refresh,close:manager.close};
}
