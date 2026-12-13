// SPDX-License-Identifier: AGPL-3.0-or-later
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
const here=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
export function installProfile({base,source=here,node=process.execPath,modules}){
 const folder=path.join(base,'ia-openclaw'),cli=path.join(modules,'openclaw','openclaw.mjs');
 if(!fs.existsSync(cli)||!fs.existsSync(node))throw Error('Confira o caminho global do npm e a instalação do OpenClaw.');
 const from=path.join(source,'ia-openclaw');
 const config=JSON.parse(fs.readFileSync(path.join(from,'openclaw.json'),'utf8'));
 if(config.gateway.port!==18789||config.gateway.bind!=='loopback'||config.gateway.auth.mode!=='token'||!config.gateway.http.endpoints.chatCompletions.enabled)throw Error('Confira o perfil do Mosaico.');
 fs.mkdirSync(folder,{recursive:true});
 for(const name of ['openclaw.json','LEIA-ME.txt']){
  const src=path.join(from,name),dest=path.join(folder,name);
  if(fs.existsSync(dest)&&!fs.readFileSync(src).equals(fs.readFileSync(dest)))fs.copyFileSync(dest,dest+'.anterior-'+Date.now());
  fs.copyFileSync(src,dest);
 }
 fs.writeFileSync(path.join(folder,'instalacao.json'),JSON.stringify({node,cli},null,2),{mode:0o600});
 return folder;
}
export async function preflight(base){
 if(process.platform!=='win32'||process.arch!=='x64')throw Error('Este módulo é destinado ao Windows x64.');
 const app=path.join(base,'programa');
 if(!fs.existsSync(path.join(app,'app','iaClient.mjs'))||!fs.existsSync(path.join(app,'INICIAR_MOSAICO.cmd')))throw Error('Instale a atualização do Mosaico primeiro.');
 const response=await fetch('http://127.0.0.1:4873/api/health',{signal:AbortSignal.timeout(1600),redirect:'error'}).catch(()=>null);
 if(response)throw Error('Feche a janela de execução do Mosaico antes de instalar a IA.');
}
async function main(){
 const base=path.join(process.env.LOCALAPPDATA,'Mosaico');
 await preflight(base);
 if(process.argv.includes('--check'))return;
 const folder=installProfile({base,modules:process.env.MOSAICO_NPM_ROOT});
 const launcher=path.join(base,'programa','INICIAR_MOSAICO.cmd');
 const ps=`$ErrorActionPreference='Stop'; $w=New-Object -ComObject WScript.Shell; $s=$w.CreateShortcut([IO.Path]::Combine([Environment]::GetFolderPath('Desktop'),'Mosaico com Lupi.lnk')); $s.TargetPath=$env:MOSAICO_LAUNCHER; $s.WorkingDirectory=[IO.Path]::GetDirectoryName($env:MOSAICO_LAUNCHER); $s.Description='Mosaico e gateway local opcional'; $s.Save()`;
 try{execFileSync('powershell.exe',['-NoProfile','-Command',ps],{env:{...process.env,MOSAICO_LAUNCHER:launcher},stdio:'inherit'});}
 catch{console.warn('Não foi possível criar o atalho extra. O atalho normal do Mosaico também inicia o módulo.');}
 console.log('Perfil opcional instalado em '+folder);
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))main().catch(e=>{console.error(e.message);process.exitCode=1;});
