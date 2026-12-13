// SPDX-License-Identifier: AGPL-3.0-or-later
import fs from 'node:fs';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
export const programFiles=['app','public','runtime','scripts','docs','tests','package.json','LICENSE','README.md','INICIAR_MOSAICO.cmd','INSTALAR_IA_OPCIONAL.cmd','ia-openclaw'];
export function installFiles(source,base){
 const dest=path.join(base,'programa'),meta=JSON.parse(fs.readFileSync(path.join(source,'package.json'),'utf8'));
 if(meta.name!=='mosaico-local'||meta.version!=='0.8.0')throw Error('Pacote Mosaico 0.8.0 não reconhecido.');
 if(path.resolve(source)===path.resolve(dest))throw Error('Extraia a atualização em outra pasta antes de executar o instalador.');
 for(const file of programFiles)if(!fs.existsSync(path.join(source,file)))throw Error('Pacote incompleto: falta '+file+'. Extraia o ZIP inteiro.');
 fs.mkdirSync(base,{recursive:true});let previous=null;
 if(fs.existsSync(dest)){
  const pkg=path.join(dest,'package.json');if(!fs.existsSync(pkg))throw Error('A pasta do programa não foi reconhecida. Os arquivos não foram alterados.');
  previous=JSON.parse(fs.readFileSync(pkg,'utf8'));if(previous.name!=='mosaico-local'||!['0.1.0','0.2.0','0.2.1','0.3.0','0.3.1','0.4.0','0.5.0','0.5.1','0.6.0','0.6.1','0.7.0','0.8.0'].includes(previous.version))throw Error('Versão instalada não compatível com este atualizador. Seus dados foram preservados.');
 }
 const stamp=new Date().toISOString().replace(/[:.]/g,'-'),dataDir=path.join(base,'dados'),dbFile=path.join(dataDir,'mosaico.sqlite');let databaseBackup=null;
 if(fs.existsSync(dbFile)){
  const backupDir=path.join(dataDir,'backups');fs.mkdirSync(backupDir,{recursive:true});databaseBackup=path.join(backupDir,'Mosaico_Base_'+stamp+'_antes-instalacao-080.sqlite');
  const db=new DatabaseSync(dbFile);try{db.exec('PRAGMA busy_timeout=3000');db.exec("VACUUM INTO '"+databaseBackup.replaceAll("'","''")+"'");}finally{db.close();}
 }
 const stage=path.join(base,'instalacao-'+stamp),old=previous?path.join(base,'programa-anterior-'+previous.version+'-'+stamp):null;
 fs.mkdirSync(stage);let moved=false;
 try{
  for(const file of programFiles)fs.cpSync(path.join(source,file),path.join(stage,file),{recursive:true});
  if(previous){fs.renameSync(dest,old);moved=true;}
  fs.renameSync(stage,dest);
 }catch(e){fs.rmSync(stage,{recursive:true,force:true});if(moved&&!fs.existsSync(dest))fs.renameSync(old,dest);throw e;}
 return {dest,dataDir,previousProgram:old,databaseBackup,version:meta.version};
}
