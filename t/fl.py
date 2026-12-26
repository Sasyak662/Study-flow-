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
  r=g.evaluate("(()=>{const x=[...document.querySelectorAll('.page.active button')].filter(e=>e.offsetParent&&/start|lock/i.test(e.innerText)).pop();if(!x)return 'no start';x.scrollIntoView();x.click();return x.innerText})()");print('CLICK',r);g.wait_for_timeout(4000)
  print('AFTER',g.evaluate("document.body.innerText.replace(/\\n+/g,' | ').slice(0,3000)"));print('ERR',er)
