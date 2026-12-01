// SPDX-License-Identifier: AGPL-3.0-or-later
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {installFiles} from './install-core.mjs';
if(process.platform!=='win32')throw Error('Este instalador é destinado ao Windows. Para desenvolvimento, execute npm start.');
const source=path.dirname(path.dirname(fileURLToPath(import.meta.url))),localApp=process.env.LOCALAPPDATA;
if(!localApp)throw Error('Não foi possível localizar a pasta de aplicativos do Windows.');
let running=false;try{const r=await fetch('http://127.0.0.1:4873/api/health',{signal:AbortSignal.timeout(1800)});running=r.ok;}catch{}
if(running)throw Error('Feche a janela do programa Mosaico (a janela de execução, não apenas a aba do navegador) e execute este instalador novamente. Nenhum arquivo foi alterado.');
const result=installFiles(source,path.join(localApp,'Mosaico')),launcher=path.join(result.dest,'INICIAR_MOSAICO.cmd');
const script=`$ErrorActionPreference='Stop'; $w=New-Object -ComObject WScript.Shell; $s=$w.CreateShortcut([IO.Path]::Combine([Environment]::GetFolderPath('Desktop'),'Mosaico.lnk')); $s.TargetPath=$env:MOSAICO_LAUNCHER; $s.WorkingDirectory=[IO.Path]::GetDirectoryName($env:MOSAICO_LAUNCHER); $s.Description='Mosaico - plataforma educacional local'; $s.Save(); Start-Process -FilePath $env:MOSAICO_LAUNCHER`;
try{execFileSync('powershell.exe',['-NoProfile','-Command',script],{env:{...process.env,MOSAICO_LAUNCHER:launcher},stdio:'inherit'});console.log('Mosaico 0.5.0 instalado. O atalho está na área de trabalho.');}
catch{console.log('Programa instalado. Abra INICIAR_MOSAICO.cmd em: '+result.dest);}
console.log('Dados preservados em: '+result.dataDir);if(result.previousProgram)console.log('Programa anterior guardado em: '+result.previousProgram);if(result.databaseBackup)console.log('Base anterior guardada em: '+result.databaseBackup);
