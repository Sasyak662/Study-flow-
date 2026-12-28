import json,time
from playwright.sync_api import sync_playwright
B='https://studystarx.app';T=time.time()
src=open('t/stu.py').read(); JS=src[src.index('JS="')+4:].split('"\n')[0]
with sync_playwright() as p:
    b=p.chromium.launch(); subs=['Physics','Electronics','Kannada','Chemistry']
    d=dict(profile=dict(name='Test',grade='1st PUC',board='Karnataka State Board',curriculum='Karnataka State Board',level='x',goal=45,onboarded=True,welcomed=True,subjects=subs),exams=[],tasks=[],sessions=[],flash=[],events=[],flashcards=[])
    c=b.new_context(service_workers='block'); c.add_init_script("if(!localStorage.getItem('studyflow-data')){localStorage.setItem('studyflow-data',"+json.dumps(json.dumps(d))+");localStorage.setItem('sf-inst','done');localStorage.setItem('sf-consent-v1',JSON.stringify({agreed:true,adult:true,version:'2026-11',at:Date.now()}))}")
    def hook(pg,n):
        pg.on('request',lambda r:'/api/ai' in r.url and r.method=='POST' and print('CASE',n,round(time.time()-T),'->',(r.post_data or '')[:110],flush=True))
        def rs(r):
            if '/api/ai' in r.url and r.request.method=='POST':
                try: x=r.text()[:110]
                except Exception as e: x='closed'
                print('CASE',n,round(time.time()-T),'<-',r.status,(r.request.post_data or '')[:75],'=>',x,flush=True)
        pg.on('response',rs); pg.on('requestfailed',lambda r:'/api/ai' in r.url and print('CASE',n,round(time.time()-T),'xx',r.failure,(r.post_data or '')[:80]))
        pg.on('console',lambda m:'tarter' in m.text and print('CASE',n,'console',m.text[:200]))
    pg=c.new_page(); hook(pg,1); pg.goto(B+'/?open=1'); pg.wait_for_function('!!window.SFStarter',timeout=60000); pg.wait_for_timeout(5000); pg.close(); print('CASE closed',round(time.time()-T))
    pg=c.new_page(); hook(pg,2); pg.goto(B+'/?open=1'); pg.wait_for_function('!!window.SFStarter',timeout=60000)
    for i in range(16):
        pg.wait_for_timeout(15000); r=pg.evaluate(JS); print('CASE',round(time.time()-T),r['q'],r['pend'],r['busy'],flush=True)
        if all(x[1] and x[2] for x in r['q']): break
