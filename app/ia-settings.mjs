// SPDX-License-Identifier: AGPL-3.0-or-later
import fs from 'node:fs';
import path from 'node:path';
import {randomBytes,createCipheriv,createDecipheriv} from 'node:crypto';
import {assert} from './domain.mjs';
export const defaultUrl='http://127.0.0.1:18789';
export const initial={enabled:false,mode:'local',url:defaultUrl,model:'ollama/qwen2.5:7b',revision:0,autoStart:true};
export const providers={google:'GEMINI_API_KEY',openai:'OPENAI_API_KEY',anthropic:'ANTHROPIC_API_KEY'};
export const readSettings=store=>store.get('ia:settings')||{...initial};
export const provider=cfg=>cfg.model.split('/')[0];
export function localUrl(value){
 const s=String(value||defaultUrl).trim();
 assert(/^http:\/\/(?:127\.0\.0\.1|localhost|\[::1\]):[0-9]{1,5}\/?$/i.test(s),'Use http://127.0.0.1:porta ou localhost, sem caminho, usuário ou senha.');
 const port=Number(s.split(':').at(-1).replace('/',''));
 assert(port>=1024&&port<=65535&&port!==4873,'Escolha uma porta local disponível, diferente da porta do Mosaico.');
 return new URL(s.replace(/localhost/i,'127.0.0.1')).origin;
}
// A chave de proteção permanece separada do SQLite e dos arquivos de transferência.
function key(store,create){
 const file=path.join(store.dir,'ia-local.key');
 if(create&&!fs.existsSync(file))fs.writeFileSync(file,randomBytes(32),{mode:0o600,flag:'wx'});
 return fs.readFileSync(file);
}
function seal(store,value,purpose){
 const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',key(store,true),iv);
 c.setAAD(Buffer.from(purpose));
 return Buffer.concat([iv,c.update(value,'utf8'),c.final(),c.getAuthTag()]).toString('base64');
}
export function unlock(store,value,purpose){
 if(!value)return '';
 try{
  const b=Buffer.from(value,'base64'),c=createDecipheriv('aes-256-gcm',key(store,false),b.subarray(0,12));
  c.setAAD(Buffer.from(purpose));c.setAuthTag(b.subarray(-16));
  return Buffer.concat([c.update(b.subarray(12,-16)),c.final()]).toString();
 }catch{assert(false,'Reinforme a credencial local do assistente nesta instalação.',409);}
}
function secret(v){
 assert(v==null||typeof v==='string','Credencial inválida.');
 const raw=(v||'').trim();
 assert(/^[\x21-\x7e]{0,4096}$/.test(raw),'Confira a credencial. Não inclua espaços ou quebras de linha.');
 return raw;
}
export function normalize(store,v,old=readSettings(store)){
 const url=localUrl(v.url),model=String(v.model||'').trim(),mode=v.mode;
 assert(typeof v.enabled==='boolean'&&['local','cloud'].includes(mode),'Escolha o modo do assistente.');
 assert(/^[a-z0-9-]{2,32}\/[A-Za-z0-9][\w.:/-]{0,135}$/.test(model)&&!model.includes('..'),'Informe provedor/modelo. Exemplo: ollama/qwen2.5:7b.');
 const type=provider({model});
 assert(mode==='local'?type==='ollama'&&!/cloud/i.test(model):type!=='ollama','Use um modelo Ollama instalado no computador para o modo local ou selecione o modo nuvem.');
 const apiKey=secret(v.apiKey),token=secret(v.token);
 assert(!apiKey||mode==='cloud'&&Object.hasOwn(providers,type),'A chave local é opcional para Google, OpenAI ou Anthropic. Outros provedores precisam estar configurados no gateway.');
 const savedApi=provider(old)===type&&!v.clearKey?old.byok:null;
 const savedToken=old.url===url&&!v.clearToken?old.gatewaySecret:null;
 return {enabled:v.enabled,mode,model,url,autoStart:v.autoStart!==false,revision:old.revision+1,
  byok:mode==='local'?null:apiKey?seal(store,apiKey,'byok:'+type):savedApi||null,
  gatewaySecret:token?seal(store,token,'gateway:'+url):savedToken||null};
}
export function display(cfg,managed){
 const {byok,gatewaySecret,...safe}=cfg;
 return {...safe,hasKey:!!byok,hasToken:!!gatewaySecret,managed};
}
export function persist(store,v,installed){
 const old=readSettings(store);
 assert(old.revision===v.revision,'Configurações alteradas. Reabra a tela.',409);
 const cfg=normalize(store,v,old);
 assert(!cfg.byok||installed&&cfg.autoStart&&cfg.url===defaultUrl&&!cfg.gatewaySecret,'Para usar sua chave no Mosaico, instale e ative o gateway opcional na porta 18789, sem token externo. Em outro gateway configure a chave nele.');
 store.set('ia:settings',cfg);return cfg;
}
