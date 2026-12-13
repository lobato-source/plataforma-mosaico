// SPDX-License-Identifier: AGPL-3.0-or-later
import {spawn} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {randomBytes} from 'node:crypto';
import {createServer} from 'node:net';
import {once} from 'node:events';
import {defaultUrl,provider,providers,readSettings,unlock} from './ia-settings.mjs';

export function runtimeConfig(base,cfg,dir) {
 const config=structuredClone(base),model=cfg.model;
 config.agents.defaults.workspace=path.join(dir,'workspace');
 config.agents.defaults.model={primary:model,fallbacks:[]};
 config.agents.defaults.models={[model]:{}};
 if(cfg.mode==='local'){
  const name=model.slice('ollama/'.length);
  config.models={providers:{ollama:{baseUrl:'http://127.0.0.1:11434',api:'ollama',apiKey:'ollama-local',models:[{id:name,name}]}}};
 }
 return config;
}
function vacant(){
 return new Promise(resolve=>{
  const s=createServer();
  s.once('error',()=>resolve(false));
  s.listen(18789,'127.0.0.1',()=>s.close(()=>resolve(true)));
 });
}

// Only a user-installed, dedicated profile is started. Never stop someone else's gateway.
export function manageGateway(store) {
 const folder=path.resolve(store.dir,'..','ia-openclaw');
 const file=path.join(folder,'instalacao.json');
 const installed=()=>process.platform==='win32'&&fs.existsSync(file);
 const usable=c=>installed()&&c.autoStart&&c.url===defaultUrl&&!c.gatewaySecret;
 let child=null,token='',stamp=0,lastError='',queue=Promise.resolve();
 function close(){
  stamp++;
  const prev=child;child=null;token='';
  if(prev&&prev.exitCode===null&&!prev.killed)prev.kill();
  return prev;
 }
 async function start(){
  const prev=close();
  const id=stamp;
  lastError='';
  if(prev&&prev.exitCode===null)await Promise.race([once(prev,'exit').catch(()=>{}),new Promise(r=>setTimeout(r,2000))]);
  if(id!==stamp||!installed())return;
  const cfg=readSettings(store);
  if(!usable(cfg))return;
  if(!await vacant()){lastError='A porta 18789 já está em uso. Feche apenas a instância que você conhece ou configure um gateway próprio.';return;}
  if(id!==stamp)return;
  const {node,cli}=JSON.parse(fs.readFileSync(file,'utf8'));
  if(![node,cli].every(p=>path.isAbsolute(p)&&fs.existsSync(p))||path.basename(node).toLowerCase()!=='node.exe'||path.basename(cli)!=='openclaw.mjs')throw Error();
  const state=path.join(folder,'estado'),conf=path.join(state,'openclaw.json');
  fs.mkdirSync(path.join(state,'workspace'),{recursive:true});
  const base=JSON.parse(fs.readFileSync(path.join(folder,'openclaw.json'),'utf8'));
  fs.writeFileSync(conf,JSON.stringify(runtimeConfig(base,cfg,state),null,2),{mode:0o600});
  token=randomBytes(32).toString('hex');
  const env={OPENCLAW_STATE_DIR:state,OPENCLAW_CONFIG_PATH:conf,OPENCLAW_GATEWAY_TOKEN:token,
   OPENCLAW_NO_RESPAWN:'1',OPENCLAW_HOME:folder,OPENCLAW_GATEWAY_PORT:'18789'};
  for(const k of ['SystemRoot','WINDIR','PATH','PATHEXT','USERPROFILE','LOCALAPPDATA','APPDATA','TEMP','TMP','COMSPEC','ProgramFiles','ProgramData','SystemDrive','USERDOMAIN','USERNAME','PROCESSOR_ARCHITECTURE'])if(process.env[k])env[k]=process.env[k];
  if(cfg.mode==='cloud'&&cfg.byok&&cfg.enabled){
   const p=provider(cfg);
   env[providers[p]]=unlock(store,cfg.byok,'byok:'+p);
  }
  const running=spawn(node,[cli,'gateway','run','--port','18789','--bind','loopback'],{env,cwd:state,windowsHide:true,stdio:'ignore'});
  child=running;
  const ended=()=>{if(child===running){token='';child=null;lastError='O gateway opcional parou. Confira Node.js, o OpenClaw e a porta 18789. Salve novamente para tentar iniciar.';}};
  running.once('exit',ended);running.once('error',ended);
 }
 const refresh=()=>queue=queue.then(start).catch(()=>{lastError='Não foi possível iniciar o gateway. Confira a instalação opcional e as credenciais.';});
 const exit=()=>close();
 if(process.platform==='win32')process.once('exit',exit);
 return {installed,refresh,close(){process.off('exit',exit);close();},
  error:()=>lastError,
  auth(cfg){
   if(cfg.gatewaySecret)return unlock(store,cfg.gatewaySecret,'gateway:'+cfg.url);
   if(usable(cfg))return token;
   return cfg.url===defaultUrl?process.env.OPENCLAW_GATEWAY_TOKEN||'':'';
  },managed:usable,owned:()=>!!child};
}
