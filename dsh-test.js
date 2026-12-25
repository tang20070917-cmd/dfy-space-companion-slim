if(process.platform==="win32"){console.log("Use DSH-CHECK.cmd on Windows");process.exit(0)}
const fs=require('fs'),cp=require('child_process'),os=require('os'),path=require('path'),a=require('assert/strict');
const base=fs.mkdtempSync(path.join(os.tmpdir(),"大肥鱼 test' "));
try{
 const bin=path.join(base,'npm'),overlay=path.join(base,'DFYGuard2','PrivateHarness','dfy-tools.yml');
 fs.mkdirSync(bin);
 const fake=path.join(bin,'dsh.cmd');
 fs.writeFileSync(fake,`#!/bin/sh
test "$1" = "--profile" && test "$2" = web && test "$3" = "--patch" && test -f "$4" || exit 2
test "$DSH_HOME" = "$LOCALAPPDATA/DFYGuard2/PrivateHarness/home" || exit 3
if test "$5" = "--dump-config"; then cat "$4";else test "$6" = "18771" || exit 4;fi
`,{mode:0o700});
 const cmd=(op)=>cp.spawnSync(process.execPath,['deepseek.js',op],{encoding:'utf8',env:{...process.env,LOCALAPPDATA:base,APPDATA:base}});
 const ok=op=>{const r=cmd(op);a.equal(r.status,0,r.stderr)};
 ok('start');ok('start');ok('check');a.match(fs.readFileSync(overlay,'utf8'),/test'' /);ok('remove');a(!fs.existsSync(overlay));
 fs.writeFileSync(fake,'#!/bin/sh\nexit 1\n');a.notEqual(cmd('start').status,0);a(!fs.existsSync(overlay));
 fs.writeFileSync(overlay,'custom');a.notEqual(cmd('remove').status,0);a.equal(fs.readFileSync(overlay,'utf8'),'custom');
 console.log('PASS: real MCP interfaces, simulated CLI isolated install, check, rollback and removal')
}finally{fs.rmSync(base,{recursive:true,force:true})}
