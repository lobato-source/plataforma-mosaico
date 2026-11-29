// SPDX-License-Identifier: AGPL-3.0-or-later
import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import {seed,now} from './domain.mjs';
import {materialIndex} from './lesson-files.mjs';
import {writePortableCopy} from './material-backup.mjs';
import {makeBackup,migrate} from './institution.mjs';
export function openStore(dir){
 fs.mkdirSync(dir,{recursive:true});const db=new DatabaseSync(path.join(dir,'mosaico.sqlite'));
 db.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS kv(key TEXT PRIMARY KEY,value TEXT NOT NULL)');
 db.exec('CREATE TABLE IF NOT EXISTS lesson_files(hash TEXT PRIMARY KEY, bytes BLOB NOT NULL)');
 const get=k=>{const r=db.prepare('SELECT value FROM kv WHERE key=?').get(k);return r?JSON.parse(r.value):null;};
 const set=(k,v)=>db.prepare('INSERT INTO kv VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(k,JSON.stringify(v));
 if(!get('state'))set('state',seed());
 const transaction=fn=>{db.exec('BEGIN IMMEDIATE');try{const result=fn();db.exec('COMMIT');return result;}catch(e){db.exec('ROLLBACK');throw e;}};
 const update=fn=>transaction(()=>{const state=get('state'),result=fn(state);set('state',state);return result;});
 function localBackup(reason='manual'){
  if(!get('profile'))return null;
  const dest=path.join(dir,'backups');fs.mkdirSync(dest,{recursive:true});
  const state=get('state'), profile=get('profile'), files=materialIndex(state);
  const extension=files.size?'mosaico':'json';
  const filename=`Mosaico_${now().replace(/[:.]/g,'-')}_${reason}.${extension}`, target=path.join(dest,filename);
  const temporary=target+'.tmp';
  try {
   if(files.size)writePortableCopy(temporary,state,profile,db,files);
   else fs.writeFileSync(temporary,JSON.stringify(makeBackup(state,profile),null,2),{mode:0o600});
   fs.renameSync(temporary,target);
  } finally {fs.rmSync(temporary,{force:true});}
  set('lastBackup',{at:now(),filename});return filename;
 }
 function databaseBackup(reason='seguranca'){
  const dest=path.join(dir,'backups');fs.mkdirSync(dest,{recursive:true});
  const filename=`Mosaico_Base_${now().replace(/[:.]/g,'-')}_${reason}.sqlite`,target=path.join(dest,filename);
  db.exec("VACUUM INTO '"+target.replaceAll("'","''")+"'");return filename;
 }
 if([1,2].includes(get('state').schema)){if(get('profile')){localBackup('antes-030');databaseBackup('antes-030');}set('state',migrate(get('state'),get('profile')||{}));}
 return {db,get,set,transaction,update,localBackup,databaseBackup,dir};
}
