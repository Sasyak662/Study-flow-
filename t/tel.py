import os,time
from playwright.sync_api import sync_playwright
S=open('t/seed.js').read().replace("['Maths','Business Studies','Biology','ICT']","['Telugu','Maths','ICT','EVM','Sanskrit','Drama','French','Accounting','PE','Robotics','Hindi','Physics']").replace(",starterBuilt:Date.now()","")
os.makedirs('out',exist_ok=True)
with sync_playwright() as p:
  b=p.webkit.launch();c=b.new_context(**p.devices['iPhone 15']);c.add_init_script(S);g=c.new_page();er=[];g.on('pageerror',lambda e:er.append(str(e)[:150]))
  g.goto('https://studystarx.app/?open=1');t=time.time()
  for i in range(30):
    g.wait_for_timeout(5000);q=g.evaluate("customQuizzes.filter(q=>q.starter).map(q=>q.subject+':'+q.questions.length+':'+q.title)");n=len({x.split(':')[0] for x in q});print(round(time.time()-t),'s',n,'of 12')
    if n>=12: break
  print('\n'.join(q));print('decks',g.evaluate("[...new Set(data.flashcards.map(f=>f.set))]"));print('pending',g.evaluate("JSON.stringify(data.profile.starterPending||{})"),'errors',er)
  g.screenshot(path='out/w0.jpg',type='jpeg',quality=60)
