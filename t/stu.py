import json,os
from playwright.sync_api import sync_playwright
J=int(os.environ['J']);B='https://studystarx.app'
C=[('CBSE','Class 1',['English','Maths','Hindi','EVS']),('CBSE','Class 3',['English','Maths','EVS','GK']),('CBSE','Class 5',['Maths','Telugu','English','EVS']),('CBSE','Class 7',['Science','Social Science','Sanskrit','Maths']),('CBSE','Class IX',['Maths','Science','Social Science','English','Hindi','AI']),('CBSE','Class 10',['Telugu','IT','PE','Home Science','Painting','Hindustani Music','Tamil','Kannada','Urdu','Marathi']),('CBSE','Class XI',['Physics','Chemistry','Biology','Maths','CS','IP']),('CBSE','Class 12',['Accountancy','Business Studies','Economics','History','Political Science','Geography','Sociology','Psychology','Legal Studies','Entrepreneurship']),('ICSE','Class 8',['Physics','Chemistry','History & Civics']),('ICSE','Class 10',['Commercial Applications','Computer Applications','Maths','Bengali']),
('ISC','Class 12',['Commerce','Accounts','Maths','English']),('Cambridge IGCSE','Grade 4',['Maths','Science','GP','English']),('Cambridge IGCSE','Grade 8',['Maths','Science','Global Perspectives','Computing']),('Cambridge IGCSE','Grade 9',['Maths','Additional Maths','English','Physics','Chemistry','Biology','Business Studies','Economics','Computer Science','ICT','Geography','History','EVM','Global Perspectives','Accounting','Hindi','French']),('IGCSE','Grade 10',['Maths','Additional Maths','ICT','EVM','Travel and Tourism','Spanish','Arabic','Literature in English']),('Cambridge IGCSE','AS Level',['Maths','Physics','Law','Business']),('Cambridge IGCSE','A Level',['Further Maths','Psychology']),('IB PYP','Grade 3 (PYP)',['Maths','Unit of Inquiry']),('IB','MYP 3',['Maths','Sciences','Individuals and Societies','Design']),('IB','MYP 5',['Extended Maths','Biology']),
('IB','DP 1',['Maths AA','Maths AI','English A','Physics','Chemistry','Biology','Economics','Business Management','Computer Science','TOK','ESS']),('Telangana State Board','Class 10',['Telugu','Physical Science','Social Studies']),('Telangana State Board','Inter 1st year',['Maths 1A','Maths 1B']),('AP State Board','Class 6',['Telugu','Social']),('Karnataka State Board','2nd PUC',['Kannada','Electronics']),('Tamil Nadu State Board','Class 9',['Tamil','Social Science']),('Maharashtra State Board','8th',['Marathi','Science']),('B.Tech CSE','B.Tech 2nd year',['Data Structures','C++','DBMS']),('MBBS','MBBS 1st year',['Anatomy']),('British GCSE','Year 10',['Combined Science','Religious Studies']),('Pakistan FBISE','Class 9',['Urdu','Pakistan Studies']),('Other','Class 7',['Arabic','Swimming'])]
JS="()=>({subs:data.profile.subjects,pend:data.profile.starterPending,busy:!!window.__sfStarterBusy,q:data.profile.subjects.map(s=>[s,customQuizzes.filter(q=>q.starter&&q.subject===s).length,(data.flashcards||[]).filter(c=>c.set===s+' · Starter').length,customQuizzes.filter(q=>q.starter&&q.subject===s&&q.questions.length<5).length])})"
with sync_playwright() as p:
    b=p.chromium.launch()
    for i,(s,g,subs) in enumerate(C):
        if i%8!=J: continue
        d=dict(profile=dict(name='Test',grade=g,board=s,curriculum=s,level=g+' · '+s,goal=45,onboarded=True,welcomed=True,subjects=subs),exams=[],tasks=[],sessions=[],flash=[],events=[],flashcards=[])
        c=b.new_context(viewport={'width':390,'height':844} if i%2 else {'width':1366,'height':768},service_workers='block'); c.add_init_script("if(!localStorage.getItem('studyflow-data')){localStorage.setItem('studyflow-data',"+json.dumps(json.dumps(d))+");localStorage.setItem('sf-inst','done');localStorage.setItem('sf-consent-v1',JSON.stringify({agreed:true,adult:true,version:'2026-11',at:Date.now()}))}")
        pg=c.new_page(); er=[]; bad=[]; pg.on('pageerror',lambda x:er.append(str(x)[:120])); pg.on('response',lambda r:bad.append(str(r.status)+' '+r.url[-40:]) if r.status>=400 and 'studystarx' in r.url else None)
        try:
            pg.goto(B+'/?open=1'); pg.wait_for_function('!!window.SFStarter',timeout=60000); early=i%5==2
            if early: pg.wait_for_timeout(5000); pg.close(); pg=c.new_page(); pg.on('pageerror',lambda x:er.append(str(x)[:120])); pg.goto(B+'/?open=1'); pg.wait_for_function('!!window.SFStarter',timeout=60000)
            for t in range(300):
                pg.wait_for_timeout(1000)
                try: r=pg.evaluate(JS)
                except Exception: continue
                if all(x[1]>=1 and x[2]>=6 for x in r['q']): break
            miss=[x[0] for x in r['q'] if x[1]<1 or x[2]<6]; print('CASE','ok ' if not miss else 'BAD',g,'·',s,len(subs)-len(miss),'of',len(subs),'subjects in',t,'s',('missing '+str(miss)) if miss else '','closed early' if early else '','short',[x[0] for x in r['q'] if x[3]],'errors',er[:2],bad[:3],flush=True)
        except Exception as x: print('CASE FAIL',g,s,str(x)[:200],flush=True)
        c.close()
