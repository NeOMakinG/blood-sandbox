#!/usr/bin/env python3
# usage: run.py ; writes expected/ (from wasmtime) and results.json
import subprocess,time,json,os,hashlib
import os
C=os.environ['CORPUS_WORK']; SRC=os.path.dirname(os.path.abspath(__file__))
RT={'wasmtime':[os.environ['WT'],'run','{w}','{a}'],
    'wasm3':[os.environ['W3'],'{w}','{a}'],
    'wazero':[os.environ['WZ'],'run','{w}','{a}'],
    'bsandbox':[os.environ['BSB'],'{w}']}
def cmd(rt,w,args):
    out=[]
    for x in RT[rt]:
        if x=='{w}': out.append(w)
        elif x=='{a}': out+=args
        else: out.append(x)
    return out
res={}
os.makedirs(C+'/expected',exist_ok=True)
for line in open(SRC+'/cases.txt'):
    name,wasm,args,inp=line.rstrip('\n').split('|')
    args=[args] if args else []
    w=f'{C}/wasm/{wasm}'; stdin=open(f'{SRC}/input/{inp}','rb').read()
    exp=None; res[name]={}
    for rt in ['wasmtime','wasm3','wazero','bsandbox']:
        ts=[];r=None
        for _ in range(5):
            t=time.perf_counter()
            r=subprocess.run(cmd(rt,w,args),input=stdin,capture_output=True,timeout=60)
            ts.append((time.perf_counter()-t)*1000)
        ts.sort()
        if rt=='wasmtime': exp=r.stdout; open(f'{C}/expected/{name}.out','wb').write(exp)
        res[name][rt]={'rc':r.returncode,'ok':r.stdout==exp and r.returncode==0,'ms':round(ts[2]),
          'err':(r.stderr.decode(errors='replace').strip()[:200]),'outlen':len(r.stdout)}
json.dump(res,open(C+'/results.json','w'),indent=1)
for n,d in res.items(): print(n,{k:(v['ok'],v['ms'],v['rc'],v['err'][:70]) for k,v in d.items()})
