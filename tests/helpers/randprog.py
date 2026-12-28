"""سازندهٔ برنامهٔ تصادفیِ معتبر (با seed ثابت) برای مقایسهٔ دو موتور اجرا."""
import random
class G:
    def __init__(s,seed,course=False,safe=False,pure=False):
        s.r=random.Random(seed); s.course=course; s.safe=safe; s.pure=pure; s.infn=False
    def p(s,x): return s.r.random()<x
    def ch(s,*a): return s.r.choice(a)
    # scope: dict name->(type, arrlen|None)
    def vars(s,sc,arr=False,ty=None):
        return [n for n,(t,l) in sc.items() if (l is not None)==arr and (ty is None or t==ty)]
    def lit(s,real=False):
        if real: return s.ch('0.5','1.5','2.0','0.1','3.0','0.0','2.5','7.25','100.0')
        return s.ch('0','1','2','3','4','5','7','10','13','100') if not s.p(.01) else s.ch('94906266','9007199254740991','1000000')
    def expr(s,sc,d=0,calls=True):
        r=s.r
        if d>2 or s.p(.35):
            vs=s.vars(sc)+[n for n in s.ro]
            if vs and s.p(.7): return r.choice(vs)
            arrs=s.vars(sc,True)
            if arrs and s.p(.5): a=r.choice(arrs); return f'{a}[{s.index(sc,a,d+1)}]'
            return s.lit(s.p(.2))
        k=r.random()
        if k<.5:
            op=s.ch('+','-','*','+','-','/','%','<','<=','>','>=','==','!=','&&','||')
            a,b=s.expr(sc,d+1,calls),s.expr(sc,d+1,calls)
            if op in('/','%') and (s.safe or s.p(.85)): b=f'(abs({b}) + 1)'
            if op=='%' and s.safe: a,b=f'[{a}]',f'[{b}]'
            return f'({a} {op} {b})'
        if k<.56: return f'({s.expr(sc,d+1,calls)} ^ {s.ch("0","1","2","3") if s.p(.8) else "("+s.expr(sc,3,False)+" % 3)"})'
        if k<.62: return f'{s.ch("-","!")}({s.expr(sc,d+1,calls)})'
        if k<.66: return f'[{s.expr(sc,d+1,calls)}]'
        if k<.78:
            f=s.ch('abs','ceil','round','sqrt','min','max')
            if f in('min','max'): return f'{f}({s.expr(sc,d+1,calls)}, {s.expr(sc,d+1,calls)})'
            if f=='sqrt' and s.p(.9): return f'sqrt(abs({s.expr(sc,d+1,calls)}))'
            return f'{f}({s.expr(sc,d+1,calls)})'
        fs=[f for f in s.funcs if f['ret']!='void']
        if calls and fs:
            return s.call(r.choice(fs),sc,d)
        return s.lit()
    def index(s,sc,a,d):
        l=sc[a][1]
        if s.p(.5): return str(s.r.randrange(l))
        if s.safe or s.p(.93): return f'abs([{s.expr(sc,d+1,False)}] % {l})'
        return s.expr(sc,d+1,False)
    def call(s,f,sc,d):
        args=[]
        for t,arr,n in f['params']:
            if n=='depth': args.append(s.ch('1','2','3') if not s.inrec else 'depth - 1')
            elif arr:
                c=[x for x in s.vars(sc,True,t)]
                if not c: return s.lit()
                args.append(s.r.choice(c))
            else: args.append(s.expr(sc,d+1,True))
        return f'{f["name"]}({", ".join(args)})'
    def lval(s,sc):
        vs=s.vars(sc); arrs=s.vars(sc,True)
        if arrs and (not vs or s.p(.25)):
            a=s.r.choice(arrs); return f'{a}[{s.index(sc,a,1)}]'
        return s.r.choice(vs)
    def assign(s,sc):
        lv=s.lval(sc)
        k=s.r.random()
        if not s.course and k<.1: return lv+s.ch('++','--')
        if not s.course and k<.22: 
            op=s.ch('+=','-=','*=','/=','%=')
            return f'{lv} {op} {s.expr(sc)}'
        return f'{lv} = {s.expr(sc)}'
    def decl(s,sc,init=.6):
        t=s.ch('int','int','real'); n=f'v{s.nv}'; s.nv+=1
        if s.safe: init=1
        if s.p(.2):
            l=s.r.randrange(2,6); txt=f'decl {t} {n}[{l}]'
            if s.safe or s.p(.8): txt+=' = {'+', '.join(s.expr(sc,2) for _ in range(l if s.safe or s.p(.8) else s.r.randrange(1,l+1)))+'}'
            sc[n]=(t,l); return txt
        txt=f'decl {t} {n}'
        if s.p(init): txt+=f' = {s.expr(sc,1)}'
        sc[n]=(t,None); return txt
    def stmts(s,sc,d,inloop,fn,n):
        out=[]; sc=sc
        for _ in range(n):
            k=s.r.random(); pad=''
            if not s.course and k<.07 and d>0: out.append(s.decl(sc)); continue
            if not s.vars(sc):
                if not (s.pure and s.infn): out.append(f'output({s.lit()})')
                continue
            if k<.34: out.append(s.assign(sc))
            elif k<.42: out.append(f'{s.assign(sc)}; {s.assign(sc)}')
            elif k<.55 and not (s.pure and s.infn):
                out.append('output('+', '.join(s.ch('"x"',s.expr(sc),s.expr(sc)) for _ in range(s.r.randrange(1,4)))+')')
                if s.p(.3): out.append('newline')
            elif k<.58:
                if s.inputs_ok and not (s.pure and s.infn): out.append(f'input({s.lval(sc)}'+(f', {s.lval(sc)}' if s.p(.3) else '')+')')
            elif k<.70 and d<3:
                txt=f'if ({s.expr(sc)}) {{\n'+s.stmts(dict(sc),d+1,inloop,fn,s.r.randrange(1,3))+'\n}'
                if s.p(.5): txt+=' else {\n'+s.stmts(dict(sc),d+1,inloop,fn,s.r.randrange(1,3))+'\n}'
                out.append(txt)
            elif k<.79 and d<2:
                c=f'c{s.nv}'; s.nv+=1; s.counters.append(c); s.ro.append(c)
                lim=s.r.randrange(0,4)
                body=s.stmts(dict(sc),d+1,'for',fn,s.r.randrange(1,4))
                out.append(f'for ({c} = 0; {c} < {lim}; {c} = {c} + 1) {{\n{body}\n}}'); s.ro.remove(c)
            elif k<.85 and d<2:
                c=f'c{s.nv}'; s.nv+=1; s.counters.append(c); s.ro.append(c)
                lim=s.r.randrange(0,4)
                body=s.stmts(dict(sc),d+1,'while',fn,s.r.randrange(1,3))
                if not s.course and s.p(.3):
                    out.append(f'{c} = 0\ndo {{\n{c} = {c} + 1\n{body}\n}} while ({c} < {lim})')
                else:
                    out.append(f'{c} = 0\nwhile ({c} < {lim}) {{\n{c} = {c} + 1\n{body}\n}}')
                s.ro.remove(c)
            elif k<.89 and inloop and not s.course: out.append(f'if ({s.expr(sc)}) {{\n{s.ch("break","continue")}\n}}')
            elif k<.91 and fn and not s.course and d>0:
                out.append('return' if fn['ret']=='void' else f'return({s.expr(sc)})'); break
            elif k<.97:
                if s.funcs:
                    f=s.r.choice(s.funcs); c=s.call(f,sc,1)
                    if '(' in c: out.append(c)
            elif not (s.pure and s.infn): out.append(f'output({s.expr(sc)})')
        return '\n'.join(out) or ('' if s.pure and s.infn else f'output({s.lit()})')
    def body(s,fn,params):
        s.counters=[]; s.ro=[]; sc={n:(t,4 if arr else None) for t,arr,n in params if n!='depth'}
        if any(n=='depth' for _,_,n in params): s.ro=['depth']
        decls=[]
        for _ in range(s.r.randrange(2,5)): decls.append(s.decl(sc,.75))
        if s.course or s.p(.5): decls=[d if '=' in d or '[' in d else d for d in decls]
        ro0=list(s.ro)
        st=s.stmts(sc,0,None,fn,s.r.randrange(2,7))
        if fn and fn['rec']:
            s.inrec=True
            c=s.call(fn,sc,1); s.inrec=False
            st=f'if (depth > 0) {{\n'+(f'{c}' if fn['ret']=='void' else f'{s.vars(sc)[0] if s.vars(sc) else "depth"} = {c}' if s.vars(sc) else ('' if s.pure else f'output({c})'))+'\n}\n'+st
        cd=[f'decl int {c}' for c in s.counters]
        head='\n'.join(decls+cd)
        tail=''
        if fn: tail='\nreturn' if fn['ret']=='void' else f'\nreturn({s.expr(sc)})'
        return head+'\n'+st+tail
    def program(s):
        s.nv=0; s.funcs=[]; s.inrec=False; s.inputs_ok=s.p(.4)
        defs=[]
        for i in range(s.r.choice([0,0,1,1,2,3])):
            ret=s.ch('int','real','void'); params=[]
            for j in range(s.r.randrange(0,3)):
                params.append((s.ch('int','int','real'),s.p(.2) and not s.pure,f'p{i}{j}'))
            rec=s.p(.2)
            if rec: params.append(('int',False,'depth'))
            f=dict(name=f'f{i}',ret=ret,params=params,rec=rec)
            # تابع فقط توابعِ قبلی (و در بازگشت خودش) را صدا می‌زند
            s.infn=True; b=s.body(f,params); s.infn=False
            defs.append(f'func {ret} f{i}('+', '.join(f'{t} {n}'+('[]' if a else '') for t,a,n in params)+') {\n'+b+'\n}')
            s.funcs.append(f)
        main=s.body(None,[])
        src='\n'.join(defs)+'\nmain {\n'+main+'\n}'
        inputs=[s.ch('0','1','2','5','-3','2.5','100','7') for _ in range(s.r.randrange(0,12))]
        return src,inputs
def make(seed,course,safe=False,pure=False): 
    return G(seed,course,safe,pure).program()
