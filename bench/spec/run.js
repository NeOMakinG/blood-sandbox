// WebAssembly spec-suite driver. Usage: BSB=bsandbox node run.js <testsuite-dir> <out-dir> [file.wast ...]
// Converts each .wast with wabt's wast2json, flattens the commands into a tab-separated script for
// `bsandbox --spec`, runs it, and prints a per-file and total table (pass / fail / skipped).
const {spawnSync}=require('child_process'),fs=require('fs'),path=require('path');
const [,, suite, out, ...only]=process.argv; const BSB=process.env.BSB||'bsandbox';
fs.mkdirSync(out,{recursive:true});
const files=(only.length?only:fs.readdirSync(suite).filter(f=>f.endsWith('.wast'))).sort();
const IV=t=>t==='i32'||t==='i64';
const hex=x=>Buffer.from(x,'utf8').toString('hex');
const val=v=>`${v.type}:${v.value}`;
const reasons={},wfail=[];let errors=0;let assertTotal=0;const total={pass:0,fail:0,skip:0}, rows=[], fails=[];
for(const f of files){
  const base=f.replace(/\.wast$/,''), dir=path.join(out,base); fs.mkdirSync(dir,{recursive:true});
  const r=spawnSync('wast2json',[path.join(suite,f),'-o',path.join(dir,base+'.json')],{encoding:'utf8'});
  const jf=path.join(dir,base+'.json');
  if(r.status!==0||!fs.existsSync(jf)){rows.push({file:f,pass:0,fail:0,skip:0,note:'wast2json failed: '+(r.stderr||'').split('\n')[0]});wfail.push(f);continue}
  const j=JSON.parse(fs.readFileSync(jf,'utf8')); const lines=[]; assertTotal+=j.commands.filter(c=>c.type.startsWith('assert_')||c.type==='action').length;
  for(const c of j.commands){
    const L=c.line, a=c.action;
    const okTypes=x=>(x||[]).every(v=>IV(v.type));
    if(c.type==='module'){lines.push(['M',L,c.filename,c.name||'-'].join('\t'))}
    else if(c.type==='assert_invalid'||c.type==='assert_malformed'){
      if(c.module_type!=='binary'){lines.push(['SK',L,'text-format module'].join('\t'));continue}
      lines.push([c.type==='assert_invalid'?'AI':'AM',L,c.filename,hex(c.text||'')].join('\t'))}
    else if(c.type==='assert_return'||c.type==='assert_trap'||c.type==='assert_exhaustion'){
      if(!a||a.type!=='invoke'||!okTypes(a.args)||!okTypes(c.expected||[])){lines.push(['SK',L,'non-integer or non-invoke'].join('\t'));continue}
      const k=c.type==='assert_return'?'AR':c.type==='assert_trap'?'AT':'AE';
      const row=[k,L,a.module||'-',hex(a.field),a.args.length,...a.args.map(val)];
      if(k==='AR'){row.push((c.expected||[]).length,...(c.expected||[]).map(val))}else row.push(hex(c.text||''));
      lines.push(row.join('\t'))}
    else if(c.type==='action'){ // plain invoke: run, ignore result
      if(!a||a.type!=='invoke'||!okTypes(a.args)){lines.push(['SK',L,'non-integer action'].join('\t'));continue}
      lines.push(['AC',L,a.module||'-',hex(a.field),a.args.length,...a.args.map(val)].join('\t'));}
    else if(c.type==='register')lines.push(['R',L,hex(c.as||''),c.name||'-'].join('\t'));
    else if(c.type==='assert_unlinkable'||c.type==='assert_uninstantiable')lines.push(['SX',L,c.type].join('\t'));
    else lines.push(['SK',L,c.type].join('\t'))
  }
  const sf=path.join(dir,'script.txt'); fs.writeFileSync(sf,lines.join('\n')+'\n');
  const t=spawnSync(BSB,['--spec',sf,dir],{encoding:'utf8',maxBuffer:1<<28});
  if(t.error||t.stdout==null){rows.push({file:f,pass:0,fail:0,skip:0,note:'runner error '+(t.error&&t.error.code)});errors++;continue}
  const res={file:f,pass:0,fail:0,skip:0,ok:0};
  const rl=t.stdout.split('\n'); if(rl.pop()!==''){res.note='output not newline-terminated';errors++}
  const cl=lines.filter(l=>l.length>0).map(l=>l.split('\t')[1]);
  rl.forEach((l,i)=>{const m=/^(?:OK|REG|PASS|FAIL|SKIP) (\d+|\?)/.exec(l); if(m&&m[1]!=='?'&&m[1]!==cl[i]){res.fail++;fails.push(f+': result line '+m[1]+' does not match command line '+cl[i])}});
const ck=lines.filter(l=>l.length>0).map(l=>l.split('\t')[0]);
  rl.forEach((l,i)=>{const w=l.split(' ')[0],k=ck[i]; const okk=w==='FAIL'||(w==='OK'&&k==='M')||(w==='REG'&&k==='R')||(w==='SKIP'&&k!=='R')||(w==='PASS'&&['AR','AT','AE','AC','AI','AM'].includes(k)); if(!okk){res.fail++;fails.push(f+': result '+w+' invalid for command kind '+k)}});
  for(const l of rl){ if(/^OK \d+ module$/.test(l))res.ok++; else if(/^REG \d+$/.test(l))res.reg=(res.reg||0)+1; else if(/^PASS \d+ \S+( \S+)*$/.test(l))res.pass++; else if(/^FAIL (\d+|\?) /.test(l)){res.fail++;fails.push(f+': '+l)} else if(/^SKIP \d+ /.test(l)){res.skip++;const k=l.replace(/^SKIP \d+ /,'');reasons[k]=(reasons[k]||0)+1} else {res.fail++;fails.push(f+': malformed runner line: '+l.slice(0,80))} }
  const nres=res.pass+res.fail+res.skip+res.ok+(res.reg||0), ncmd=lines.filter(l=>l.length>0).length;
  if(t.status!==0){res.note='runner exit '+t.status+' '+(t.stderr||'').slice(0,80);errors++}
  else if(nres!==ncmd){res.note='result count '+nres+' != command count '+ncmd;errors++}
  rows.push(res); total.ok=(total.ok||0)+res.ok; total.pass+=res.pass; total.fail+=res.fail; total.skip+=res.skip;
}
for(const r of rows)console.log(r.file.padEnd(34),String(r.pass).padStart(6),String(r.fail).padStart(6),String(r.skip).padStart(6),r.note||'');
console.log('modules loaded',total.ok,'| TOTAL pass',total.pass,'fail',total.fail,'skipped',total.skip,'pass-rate(of executed)',(100*total.pass/Math.max(1,total.pass+total.fail)).toFixed(2)+'%','coverage(executed assertions/all assertions in suite)',(100*(total.pass+total.fail)/Math.max(1,assertTotal)).toFixed(2)+'% of',assertTotal);
console.log('skip reasons:');for(const [k,v] of Object.entries(reasons).sort((a,b)=>b[1]-a[1]).slice(0,8))console.log('  ',String(v).padStart(6),k);
fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify({total,rows,fails:fails.slice(0,200)},null,1));
const allow=fs.existsSync(path.join(__dirname,'allow-wast2json-fail.txt'))?fs.readFileSync(path.join(__dirname,'allow-wast2json-fail.txt'),'utf8').split('\n').filter(Boolean):[];
const base=JSON.parse(fs.readFileSync(path.join(__dirname,'baseline.json'),'utf8'));
if(!only.length){ if(rows.length<base.minFiles||total.pass<base.minPass||(total.ok||0)<base.minModules){console.log('BASELINE NOT MET: files',rows.length,'/',base.minFiles,'pass',total.pass,'/',base.minPass,'modules',total.ok||0,'/',base.minModules);errors++} }
else if(rows.length===0){console.log('no files selected');errors++}
const badw=wfail.filter(f=>!allow.includes(f)); if(badw.length)console.log('wast2json failures not in allowlist:',badw.join(' '));
if(errors)console.log('RUNNER ERRORS:',errors);
process.exitCode=(total.fail||errors||badw.length)?1:0;
