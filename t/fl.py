from playwright.sync_api import sync_playwright
S=open('t/seed.js').read()
CL="document.querySelectorAll('#lgOv,.lg-ov,#pmPlus,#sfNudgeAsk,#sfOutBar,#sfWelF,#sfSyl,#sfWelCover,#sfCnv,#st2Ov,#pmTour').forEach(e=>e.remove());"
with sync_playwright() as p:
  b=p.webkit.launch();c=b.new_context(**p.devices['iPhone 15']);c.add_init_script(S);g=c.new_page();er=[];g.on('pageerror',lambda e:er.append(str(e)[:200]))
  g.goto('https://studystarx.app/?open=1');g.wait_for_timeout(9000)
  a=g.get_by_text("I'm under 18",exact=True)
  if a.count(): a.last.click();g.wait_for_timeout(1500)
  print('GATE',g.evaluate("[...document.querySelectorAll('button')].filter(e=>e.offsetParent&&e.getBoundingClientRect().top<innerHeight).map(e=>e.innerText.trim()).slice(0,14)"))
  g.evaluate(CL+"document.querySelectorAll('.sfm-ov').forEach(e=>e.remove());document.body.style.overflow='';go('focuslock')");g.wait_for_timeout(2500)
  print('PAGE',g.evaluate("document.querySelector('.page.active').innerText.replace(/\\n+/g,' | ').slice(0,2500)"))
  print('BTN',g.evaluate("[...document.querySelectorAll('.page.active button')].filter(e=>e.offsetParent).map(e=>(e.id||e.dataset.fl||'')+':'+e.innerText.trim().slice(0,40))"))
  g.evaluate("[...document.querySelectorAll('.page.active button')].find(e=>/YouTube/.test(e.innerText)).click()");g.wait_for_timeout(500)
  r=g.evaluate("(()=>{const x=[...document.querySelectorAll('.page.active button')].filter(e=>e.offsetParent&&/start|lock/i.test(e.innerText)).pop();if(!x)return 'no start';x.scrollIntoView();x.click();return x.innerText})()");print('CLICK',r);g.wait_for_timeout(4000)
  t=g.evaluate("document.body.innerText.replace(/\\n+/g,' | ')");i=t.find('Start blocking');print('AFTER',t[i-20:i+900],'### LOCKS',g.evaluate("[...document.querySelectorAll('body>*')].filter(e=>getComputedStyle(e).position==='fixed'&&e.offsetHeight>60).map(e=>e.id+'.'+e.className+': '+e.innerText.replace(/\\n+/g,' | ').slice(0,300))"));print('ERR',er)
