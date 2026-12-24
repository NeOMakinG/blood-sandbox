// Differential fuzzer: generates random integer-subset modules, runs them in V8 and in bsandbox, compares results,
// traps, memory hash and globals. Usage: BSB=path/to/bsandbox node fuzz.js <seed> <count> [exec|junk|mut]
const {execFileSync,spawnSync}=require('child_process'),fs=require('fs'),os=require('os'),path=require('path');
const BSB=process.env.BSB||'bsandbox',OUT=fs.mkdtempSync(path.join(os.tmpdir(),'bsbfuzz-'));
let s=Number(process.argv[2]);const N=Number(process.argv[3]);const MODES=['exec','junk','mut'];
if(!Number.isInteger(s)||!Number.isInteger(N)||N<1||N>2000000||!MODES.includes(process.argv[4]||'exec')){console.error('usage: node fuzz.js <int seed> <count 1..2000000> [exec|junk|mut]');process.exit(2)}
function R(n){s=(Math.imul(s,1103515245)+12345)>>>0;return ((s>>>8)^(s>>>20))%n}
const pick=a=>a[R(a.length)];
const I=0x7f,L=0x7e;
function u(n){const o=[];do{let b=n&127;n>>>=7;if(n)b|=128;o.push(b)}while(n);return o}
function sl(v){v=BigInt(v);const o=[];for(;;){let b=Number(v&127n);v>>=7n;if((v==0n&&!(b&64))||(v==-1n&&(b&64))){o.push(b);return o}o.push(b|128)}}
const ints=[0,1,-1,2,7,31,32,33,63,64,127,128,255,256,-128,32767,32768,65535,65536,65532,65533,2147483647,-2147483648,-2];
const T=[[[I,L],[I]],[[I,L],[L]],[[],[]],[[I],[I,L]],[[I,L],[I,L]],[[],[I]],[[L],[]]];
const un={},bin=[];
function gen(c,st){ // c:{loc,labels,calls,d}
 const out=[];
 // expression of type t
 const e=(t,d)=>{const k=d<=0?R(3):R(14);
  if(k==0||(d<=0&&k==2)){let v;if(t==I){v=R(3)?pick(ints):(R(65536)<<16|R(65536));return[0x41,...sl(v)]}v=pick([BigInt(pick(ints)),1n<<63n,-(1n<<63n),(1n<<63n)-1n,BigInt(R(65536))<<40n|BigInt(R(65536))]);return[0x42,...sl(BigInt.asIntN(64,v))]}
  if(k==1){const ls=c.loc.map((x,i)=>[x,i]).filter(x=>x[0]==t);return[0x20,pick(ls)[1]]}
  if(k==2)return[0x23,t==I?0:1];
  if(k<7){if(t==I){if(R(3)==0)return[...e(L,d-1),...e(L,d-1),0x51+R(10)];return[...e(I,d-1),...e(I,d-1),R(3)?0x6a+R(15):0x46+R(10)]}return[...e(L,d-1),...e(L,d-1),0x7c+R(15)]}
  if(k==7){if(t==I)return pick([()=>[...e(I,d-1),pick([0x45,0x67,0x68,0x69,0xc0,0xc1])],()=>[...e(L,d-1),pick([0x50,0xa7])]])();return pick([()=>[...e(L,d-1),pick([0x79,0x7a,0x7b,0xc2,0xc3,0xc4])],()=>[...e(I,d-1),pick([0xac,0xad])]])()}
  if(k==8){const op=t==I?pick([0x28,0x2c,0x2d,0x2e,0x2f]):pick([0x29,0x30,0x31,0x32,0x33,0x34,0x35]);const a=R(4)?[...e(I,d-1),0x41,...sl(0xffff),0x71]:e(I,d-1);return[...a,op,0,...u(pick([0,1,3,60000,65536,0xffffffff]))]}
  if(k==9)return[...e(t,d-1),...e(t,d-1),...e(I,d-1),0x1b];
  if(k==10){return[...e(I,d-1),0x04,t,...(c.lab.push([t]),e(t,d-1)),0x05,...e(t,d-1),(c.lab.pop(),0x0b)]}
  if(k==11&&c.calls){const f=R(2);const w=f?L:I;const cv=w==t?[]:t==I?[0xa7]:[0xac];return R(2)?[...e(I,d-1),...e(L,d-1),0x10,f,...cv]:[...e(I,d-1),...e(L,d-1),...(R(6)?[0x41,f]:e(I,0)),0x11,f,0,...cv]}
  if(k==12){c.lab.push([t]);const r=[0x02,t,...e(t,d-1),...br(d-1),0x0b];c.lab.pop();return r}
  if(k==13){ if(t==I)return R(2)?[0x3f,0]:[...e(I,0),0x41,3,0x71,0x40,0]; // multi block (i32)->(i32,i64)
    const inp=e(I,d-1);c.lab.push([99]);const mb=[...inp,0x02,3,...e(L,d-1),0x0b,0x21,c.loc.length-1,0x1a,0x20,c.loc.length-1];c.lab.pop();return mb}
  return e(t,0)};
 const br=(d)=>{ // conditional branch with exactly [t] on stack -> same on stack
  const same=c.lab.map((x,i)=>[x,c.lab.length-1-i]).filter(x=>x[0].join()==c.lab[c.lab.length-1].join()).map(x=>x[1]);
  if(R(4)==0)return[...e(I,d),0x0e,...u(2),pick(same),pick(same),pick(same)];
  return[...e(I,d),0x0d,pick(same)]};
 const stm=(d)=>{const k=R(d>0?10:5);
  if(k==0||k==1){const i=R(c.loc.length);return[...e(c.loc[i],3),0x21,i]}
  if(k==2){const g=R(2);return[...e(g?L:I,3),0x24,g]}
  if(k==3||k==4){const op=pick([0x36,0x37,0x3a,0x3b,0x3c,0x3d,0x3e]);const w=[0x36,0x3a,0x3b].includes(op)?I:L;return[...e(I,1),...(R(6)?[0x41,...sl(0xffff),0x71]:[]),...e(w,3),op,0,...u(R(9))]}
  if(k==5){c.lab.push([]);const r=[0x04,0x40,...stm(d-1),...(R(2)?[0x05,...stm(d-1)]:[]),0x0b];c.lab.pop();return[...e(I,2),...r]}
  if(k<=7){c.lab.push([]);c.loops=1;const r=[0x03,0x40,0x23,2,0x45,0x04,0x40,0,0x0b,0x23,2,0x41,1,0x6b,0x24,2,...stm(d-1),...stm(d-1),...br(2),0x0b];c.lab.pop();return r}
  if(k==8){c.lab.push([]);const r=[0x02,0x40,...stm(d-1),...br(1),...stm(d-1),0x0b];c.lab.pop();return r}
  return[...stm(d-1),...stm(d-1)]};
 for(let i=0;i<st;i++)out.push(...stm(3));
 out.push(...e(c.res,4));if(R(2))out.push(...br(2));
 return out}
const sec=(id,b)=>[id,...u(b.length),...b];
const vec=a=>[...u(a.length),...a.flat()];
function mod(bodies){const g=[[I,1,0x41,5,0x0b],[L,1,0x42,9,0x0b],[I,1,0x41,...sl(100),0x0b]];
 return Buffer.from([0,0x61,0x73,0x6d,1,0,0,0,...sec(1,vec(T.map(t=>[0x60,...vec(t[0]),...vec(t[1])]))),...sec(3,vec([0,1,bodies.ty])),...sec(4,[1,0x70,0,4]),...sec(5,[1,1,1,3]),...sec(6,vec(g)),...sec(7,vec([[1,0x66,0,2],[1,0x6d,2,0],[1,0x61,3,0],[1,0x62,3,1],[1,0x63,3,2]])),...sec(9,[1,0,0x41,0,0x0b,2,0,1]),...sec(10,vec(bodies.map(b=>[...u(b.length),...b]))),...sec(11,[1,0,0x41,10,0x0b,4,1,0x80,0xff,3])])}
function body(res,calls){const c={loc:[I,L,I,L],lab:[[res]],calls,res};return[2,1,I,1,L,...gen(c,R(4)),0x0b]}
const ops=[0,0,1,2,2,3,3,4,5,0xb,0xb,0xb,0xc,0xd,0xe,0xf,0x10,0x11,0x1a,0x1a,0x1b,0x1b,0x20,0x21,0x22,0x23,0x24,0x28,0x29,0x36,0x37,0x3f,0x40,0x41,0x41,0x42,0x45,0x50,0x6a,0x7c,0xa7,0xac,0x35,0x3e];
function junk(){const o=[0];let dep=1;const n=R(14)+1;for(let i=0;i<n&&dep;i++){let op=pick(ops);o.push(op);if(op==2||op==3||op==4){dep++;o.push(pick([0x40,I,L,2,3,4,5,6]))}else if(op==0xb)dep--;else if(op==0xc||op==0xd)o.push(R(dep+(R(9)?0:1)));else if(op==0xe){o.push(1,R(dep),R(dep))}else if(op==0x10)o.push(R(3));else if(op==0x11)o.push(R(7),0);else if(op>=0x20&&op<=0x22)o.push(R(2));else if(op==0x23||op==0x24)o.push(R(2));else if(op>=0x28&&op<=0x3e)o.push(R(3),0);else if(op==0x3f||op==0x40)o.push(0);else if(op==0x41||op==0x42)o.push(R(128)&63)}
 while(dep-->0)o.push(0xb);return o}
const mods=[],mode=process.argv[4]||'exec';
for(let i=0;i<N;i++){let b;
 if(mode=='junk'){b=[body(I,false),body(L,false),junk()];b.ty=R(7)}else{b=[body(I,false),body(L,false),0];const t=R(2);b.ty=t;b[2]=body(t?L:I,true)}
 let m=mod(b);if(mode=='mut'){for(let k=R(3)+1;k--;){const p=8+R(m.length-8);m[p]=R(2)?m[p]^(1<<R(8)):R(256)}}mods.push(m)}
const parts=[];for(const m of mods){const h=Buffer.alloc(4);h.writeUInt32LE(m.length);parts.push(h,m)}
const f=path.join(OUT,`in.${mode}.${process.argv[2]}`);fs.writeFileSync(f,Buffer.concat(parts));
const BSB2=process.env.BSB2;
const FCONS=l=>{if(!l.startsWith('ok'))return true;const t=l.split(' ');return t.slice(1,4).includes('fuel')===t.slice(4).includes('fuel')};
if(BSB2){const ra=spawnSync(BSB,['--difftest',f,'--report-fuel'],{maxBuffer:1<<30}),rb=spawnSync(BSB2,['--difftest',f,'--report-fuel'],{maxBuffer:1<<30});if(ra.status!==0||rb.status!==0){console.log('A/B ERROR: runner exit',ra.status,rb.status);process.exit(2)}const a=ra.stdout.toString(),b=rb.stdout.toString();
 const LNAB=/^(M|U|L|I|ok( (?:\d+|unreachable|oob|div0|ovf|badcall|stack|other|fuel)){3} h\d+ p\d+( g\d+){0,3}( fuel)?( fuel=\d+)?)$/;for(const [n,t] of [['new',a],['old',b]]){const ls=t.split('\n');if(ls.pop()!==''){console.log('A/B ERROR:',n,'output not newline-terminated');process.exit(2)}for(const l of ls)if(!LNAB.test(l)||!FCONS(l)||(l.startsWith('ok')&&!/ fuel=\d+$/.test(l))){console.log('A/B ERROR:',n,'malformed line:',l.slice(0,120));process.exit(2)}if(ls.filter(l=>l.startsWith('ok')).length<0.8*mods.length){console.log('A/B ERROR:',n,'no executed modules');process.exit(2)}}
 const la=a.split('\n'),lb=b.split('\n');if(la.length-1!==mods.length||lb.length-1!==mods.length){console.log('A/B ERROR: output line counts',la.length-1,lb.length-1,'expected',mods.length);process.exit(2)}let d=0;for(let i=0;i<la.length;i++)if(la[i]!==lb[i]){if(d++<5)console.log('AB-DIFF',i,'\n new:',la[i],'\n old:',lb[i])}console.log('A/B (results+traps+fuel) mismatches:',d,'of',la.length-1);if(d)process.exitCode=1;process.exit()}
const r=spawnSync(BSB,['--difftest',f],{maxBuffer:1<<30});const outText=r.stdout.toString();const lines=outText.split('\n');if(lines.pop()!==''){console.log('ERROR: output not newline-terminated');process.exit(2)}
const LINE=/^(M|U|L|I|ok( (?:\d+|unreachable|oob|div0|ovf|badcall|stack|other|fuel)){3} h\d+ p\d+( g\d+){0,3}( fuel)?)$/;for(const l of lines)if(!LINE.test(l)||!FCONS(l)){console.log('ERROR: malformed driver line:',l.slice(0,120));process.exit(2)}
if(r.status!==0||lines.length!==mods.length){console.log('ERROR: driver exit',r.status,'lines',lines.length,'expected',mods.length,(r.stderr||'').toString().slice(0,200));process.exit(2)}
let bad=0,stat={};const rep=(i,x)=>{stat['BAD '+x.slice(0,18)]=(stat['BAD '+x.slice(0,18)]||0)+1;if(bad++<4){const p=path.join(OUT,`bad.${mode}.${process.argv[2]}.${i}.wasm`);fs.writeFileSync(p,mods[i]);console.log(p,x)}};
if(r.status!==0)rep(lines.length,'HOSTCRASH '+r.signal+r.status+r.stderr.toString().slice(0,300));
const cases=[[0,0n],[7,-2n],[-2147483648,-(1n<<63n)]];
for(let i=0;i<lines.length;i++){const l=lines[i],v=WebAssembly.validate(mods[i]);let k=l.split(' ')[0];stat[k+v]=(stat[k+v]||0)+1;
 if(k=='ok'&&!v){rep(i,'ACCEPT-INVALID');continue}
 if(k=='ok'&&v)stat.okValid=(stat.okValid||0)+1;
 if(k=='I'&&!v){rep(i,'ACCEPT-INVALID-AT-LOAD');continue}
 if((k=='M'||k=='U'||k=='L'||k=='I')&&v){stat['reject-valid:'+k]=(stat['reject-valid:'+k]||0)+1; if(mode=='exec')rep(i,'REJECT-VALID-EXEC '+k); continue} // junk/mut modules can hit known classes: OOB segments, alignment 64, unsupported features (docs/known-issues.md)
 if(mode!='exec'||k!='ok')continue;
 const inst=new WebAssembly.Instance(new WebAssembly.Module(mods[i])).exports;const res=[];
 for(const c of cases){try{let x=inst.f(...c);res.push(String(typeof x=='bigint'?BigInt.asUintN(64,x):x>>>0))}catch(e){const m=e.message;res.push(/unreachable/.test(m)?'unreachable':/memory access|table index/.test(m)?'oob':/divide by|remainder/.test(m)?'div0':/unrepresentable/.test(m)?'ovf':/signature|null func/.test(m)?'badcall':m)}}
 let h=0;const M=new Uint8Array(inst.m.buffer);for(const x of M)h=(h*31+x)%1000003;
 const w=`ok ${res.join(' ')} h${h} p${M.length/65536} g${inst.a.value>>>0} g${BigInt.asUintN(64,inst.b.value)} g${inst.c.value>>>0}`;
 if(/fuel/.test(l)){stat.fuel=(stat.fuel||0)+1;const lt=l.split(' ');const k2=lt.indexOf('fuel');const upto=lt.slice(1,Math.max(1,lt.findIndex(x=>x==='fuel'||/^h\d/.test(x))));const vt=w.split(' ').slice(1,1+upto.length);if(upto.join(' ')!==vt.join(' '))rep(i,'DIFF-PREFIX\n '+upto.join(' ')+'\n '+vt.join(' '));continue}
 for(const x of res)stat['r:'+(/^\d/.test(x)?'val':x)]=(stat['r:'+(/^\d/.test(x)?'val':x)]||0)+1;
 if(w!=l&&w!=l.replace(/ g(\d+) g(\d+) g(\d+)$/,(a,x,y,z)=>` g${BigInt(x)&0xffffffffn} g${y} g${z}`))rep(i,'DIFF\n '+l+'\n '+w)}
const validN=mods.filter(m=>WebAssembly.validate(m)).length,rej=['M','U','L','I'].reduce((a,k)=>a+(stat['reject-valid:'+k]||0),0);if(validN>0&&rej/validN>0.05)rep(0,'REJECT-VALID-RATE '+(rej/validN).toFixed(3)+' (valid modules rejected by the loader)');
if(mode=='exec'&&(stat.fuel||0)>0.02*N)rep(0,'FUEL-EXEMPTIONS '+stat.fuel+' of '+N+' (unexpected fuel exhaustion)');
if(mode=='exec'&&(stat.okValid||0)<0.8*N)rep(0,'LOW-EXECUTION-COVERAGE '+(stat.okValid||0)+' of '+N);
console.log(mode,process.argv[2],JSON.stringify(stat));

process.exitCode=bad?1:0;
