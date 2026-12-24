#!/usr/bin/env python3
import subprocess,re,glob,os,json,collections
import os
C=os.environ['CORPUS_WORK']; WT=C+'/tc/wasm-tools/wasm-tools'
IMPL={'fd_write','proc_exit','args_sizes_get','args_get','environ_sizes_get','environ_get','random_get','clock_time_get'}
out={}
for f in sorted(glob.glob(C+'/wasm/*.wasm')):
    n=os.path.basename(f)[:-5]
    wat=subprocess.run([WT,'print',f],capture_output=True,text=True).stdout
    ops=collections.Counter()
    for l in wat.splitlines():
        m=re.match(r'\s*\(?([a-z0-9_]+(?:\.[a-z0-9_.]+)?)',l)
        if m: ops[m.group(1)]+=1
    def cnt(pred): return sum(c for o,c in ops.items() if pred(o))
    feats={}
    feats['float']=cnt(lambda o:re.match(r'f(32|64)\.',o) is not None and 'trunc_sat' not in o) + cnt(lambda o: re.match(r'[if](32|64)\.(trunc_f|convert_i|reinterpret_f|demote|promote)',o) is not None and 'sat' not in o)
    feats['simd']=cnt(lambda o:o.startswith('v128') or re.match(r'[if]\d+x\d+\.',o) is not None)
    feats['bulk_memory']=cnt(lambda o:o in('memory.copy','memory.fill','memory.init','data.drop','table.copy','table.init','elem.drop'))
    feats['sign_ext']=cnt(lambda o:re.match(r'i(32|64)\.extend(8|16|32)_s$',o) is not None)
    feats['sat_float_to_int']=cnt(lambda o:'trunc_sat' in o)
    feats['reference_types']=cnt(lambda o:o.startswith('ref.') or o in('table.get','table.set','table.grow','table.size','table.fill'))
    # types: multi-value = func type with >1 results or block type w/ params
    mv=0
    for l in wat.splitlines():
        if re.match(r'\s*\(type \(;\d+;\) \(func',l):
            m=re.search(r'\(result ([^)]*)\)',l)
            if m and len(m.group(1).split())>1: mv+=1
    feats['multi_value']=mv
    feats['tail_call']=cnt(lambda o:o.startswith('return_call'))
    feats['threads_atomics']=cnt(lambda o:'atomic' in o)
    feats['start_section']=1 if re.search(r'^\s*\(start ',wat,re.M) else 0
    feats['global_get_in_const_expr']=0
    tables=len(re.findall(r'^\s*\(table ',wat,re.M)); feats['multi_table_or_reftable']=1 if tables>1 else 0
    imps=re.findall(r'\(import "([^"]+)" "([^"]+)"',wat)
    wasi=sorted(n2 for m,n2 in imps if m=='wasi_snapshot_preview1')
    other=[f'{m}.{n2}' for m,n2 in imps if m!='wasi_snapshot_preview1']
    out[n]={'size':os.path.getsize(f),'feats':{k:v for k,v in feats.items() if v},'wasi':wasi,'wasi_unimpl':[w for w in wasi if w not in IMPL],'other_imports':other,'instr_total':sum(ops.values())}
    # per-feature opcode detail
    out[n]['float_ops_sample']=sorted([o for o in ops if re.match(r'f(32|64)\.',o) or re.match(r'[if](32|64)\.(trunc_f|convert_i|reinterpret_f|demote|promote)',o)])[:6]
json.dump(out,open(C+'/analysis.json','w'),indent=1)
for n,d in out.items(): print(n,d['size'],d['feats'],d['wasi_unimpl'],d['other_imports'])
