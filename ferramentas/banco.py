import json,subprocess,sys
U='https://api.supabase.com/v1/projects/xeofdznibekjqyozasvk'
def api(m,p,b=None):
    a=['curl','-s','-m','55','-X',m,'-w','\n%{http_code}',U+p]
    if b is not None:a+=['-H','Content-Type: application/json','--data-binary','@-']
    r=subprocess.run(a,input=json.dumps(b) if b is not None else None,capture_output=True,text=True).stdout
    t,c=r.rsplit('\n',1);return int(c),t
def sql(q):
    c,t=api('POST','/database/query',{'query':q})
    if c>=300:print('ERRO',c,t[:600]);sys.exit(1)
    return json.loads(t)
