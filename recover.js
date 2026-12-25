'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),cp=require('node:child_process'),crypto=require('node:crypto'),z=require('node:zlib');
const db=fs.readFileSync(path.join(__dirname,'factory.gz'));
function hash(data){return crypto.createHash('sha256').update(data).digest('hex')}
if(hash(db)!=='716a95a9dae87de3c848e4e720b51d9493a18e028b80894d9641e1d07ccc84bd')throw Error('Recovery archive damaged. Please extract a fresh copy.');
const files=JSON.parse(z.gunzipSync(db));
const stage=fs.mkdtempSync(path.join(os.tmpdir(),'dfy-check-'));
const changes=[];
function put(file,data){fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,data)}
try{
 for(const [name,bytes] of Object.entries(files)){
  const data=Buffer.from(bytes,'base64'),f=path.join(__dirname,name);
  if(!fs.existsSync(f)||hash(fs.readFileSync(f))!==hash(data))changes.push(name);
  put(path.join(stage,name),data)
 }
 for(const t of ['test.js','world-test.js','Remote/test.js']){
  cp.execFileSync(process.execPath,[t],{cwd:stage,env:{...process.env,LOCALAPPDATA:stage,TEST_ASSETS:'',NODE_OPTIONS:''},stdio:'inherit',timeout:30000})
 }
 if(changes.length){
  console.log('Changed or missing files:',changes.join(', '));
  if(process.argv[2]==='--restore'){
   const backup=path.join(__dirname,'backup-'+Date.now());
   for(const name of changes){
    const dest=path.join(__dirname,name);
    if(fs.existsSync(dest))put(path.join(backup,name),fs.readFileSync(dest));
    put(dest,fs.readFileSync(path.join(stage,name)))
   }
   console.log('Restored program files. Backups for existing files:',backup)
  }else process.exitCode=2;
 }else console.log('OK - no changed program files');
}finally{fs.rmSync(stage,{recursive:true,force:true,maxRetries:3})}
