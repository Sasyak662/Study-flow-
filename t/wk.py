import os
from playwright.sync_api import sync_playwright
S=open('t/seed.js').read(); os.makedirs('out',exist_ok=True)
CL="document.querySelectorAll('#lgOv,.lg-ov,#pmPlus,#sfNudgeAsk,#sfOutBar,#sfWelF,#sfSyl,#sfWelCover,#sfCnv,#st2Ov,#pmTour').forEach(e=>e.remove());document.body.style.overflow=''"
OV="(()=>{const w=innerWidth,o=[];document.querySelectorAll('.page.active *').forEach(e=>{const r=e.getBoundingClientRect();if(r.width>4&&r.height>4&&r.right>w+3&&getComputedStyle(e).position!=='fixed'){let p=e.parentElement,s=0;while(p&&p!==document.body){const x=getComputedStyle(p).overflowX;if(x!=='visible'){s=1;break}p=p.parentElement}if(!s)o.push(e.tagName+'.'+String(e.className).slice(0,30))}});return [document.documentElement.scrollWidth-w,o.slice(0,4)]})()"
with sync_playwright() as p:
  b=p.webkit.launch()
  for dev in ('iPhone SE','iPhone 15','iPad (gen 7)'):
    c=b.new_context(**p.devices[dev]); pg=c.new_page(); er=[]; pg.on('pageerror',lambda e:er.append(str(e)[:160])); bad=[]; pg.on('response',lambda r:bad.append((r.status,r.url[-60:])) if r.status>=400 and '/api/' not in r.url else None)
    t=dev.split()[0]+dev.split()[-1].strip(')')
    pg.goto('https://studystarx.app/',wait_until='load');pg.wait_for_timeout(5000);pg.screenshot(path=f'out/{t}-0welcome.jpg',type='jpeg',quality=60);print(dev,'welcome url',pg.url,er);er.clear()
    c2=b.new_context(**p.devices[dev]); c2.add_init_script(S); pg=c2.new_page(); pg.on('pageerror',lambda e:er.append(str(e)[:160])); pg.on('response',lambda r:bad.append((r.status,r.url[-60:])) if r.status>=400 and '/api/' not in r.url else None)
    pg.goto('https://studystarx.app/?open=1');pg.wait_for_timeout(11000);pg.screenshot(path=f'out/{t}-1open.jpg',type='jpeg',quality=60);pg.evaluate(CL)
    ids=pg.evaluate("[...document.querySelectorAll('.page')].map(e=>e.id.replace('page-',''))");print(dev,'pages',ids)
    for g in ids:
      n=len(er)
      try: pg.evaluate("g=>go(g)",g)
      except Exception as e: print('  go failed',g,str(e)[:100]); continue
      pg.wait_for_timeout(1300);pg.evaluate(CL);o=pg.evaluate(OV)
      if len(er)>n or o[0]>2 or o[1]: print('  !!',dev,g,er[n:],o)
      if dev!='iPad (gen 7)' or g in('dashboard','quiz','focuslock'): pg.screenshot(path=f'out/{t}-{g}.jpg',type='jpeg',quality=55)
    print(dev,'errors',er,'missing files',bad)
    er.clear()
    if dev=='iPhone 15':
      # play a quiz with a real AI-made starter
      pg.evaluate("SFStarter.subject('ICT',1)");pg.wait_for_timeout(9000);print('starter made:',pg.evaluate("customQuizzes.filter(q=>q.starter).map(q=>q.subject+':'+q.questions.length)"))
      # new visitor survey
      c3=b.new_context(**p.devices[dev]);q=c3.new_page();q.on('pageerror',lambda e:er.append('survey '+str(e)[:160]));q.goto('https://studystarx.app/?open=1');q.wait_for_timeout(10000);q.screenshot(path='out/s-survey.jpg',type='jpeg',quality=60);print('survey',er)
      q=c3.new_page();q.on('pageerror',lambda e:er.append('3d '+str(e)[:160]));q.goto('file://'+os.path.abspath('t/preview.html'));q.wait_for_timeout(5000);q.screenshot(path='out/s-3d0.jpg',type='jpeg',quality=60);q.evaluate("scrollTo(0,innerHeight*2.6)");q.wait_for_timeout(2500);q.screenshot(path='out/s-3d1.jpg',type='jpeg',quality=60);print('3d',er)
  b.close()
