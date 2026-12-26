set -x
U=$(xcrun simctl list devices available | grep -E "iPhone 1[5-9]|iPhone Air" | head -1 | grep -oE '[0-9A-F-]{36}'); xcrun simctl list devices available | grep $U
xcrun simctl boot $U; xcrun simctl bootstatus $U -b >/dev/null
(cd t; python3 -m http.server 8099 >/dev/null 2>&1 &) ; sudo safaridriver --enable; pip3 install --break-system-packages -q selenium
python3 - <<'P'
import time,json
from selenium import webdriver
from selenium.webdriver.safari.options import Options
o=Options();o.set_capability('platformName','iOS');o.set_capability('safari:useSimulator',True);o.set_capability('browserName','Safari')
d=webdriver.Safari(options=o);print('REAL SAFARI',d.capabilities.get('browserVersion'),d.capabilities.get('safari:platformVersion'),d.capabilities.get('safari:deviceName'))
def shot(n): d.save_screenshot('out/real-%s.png'%n)
CL="document.querySelectorAll('#lgOv,.lg-ov,#pmPlus,#sfNudgeAsk,#sfOutBar,#sfWelF,#sfSyl,#sfWelCover,#sfCnv,#st2Ov,#pmTour').forEach(e=>e.remove());"
def tap(t): return d.execute_script("const b=[...document.querySelectorAll('button,a')].filter(e=>e.offsetParent&&e.innerText.trim().replace(/[’]/g,\"'\").startsWith(arguments[0])).pop();if(b){b.click();return b.innerText}return null",t)
d.get('http://localhost:8099/preview.html');time.sleep(9);shot('p0')
for k,x in enumerate((1,2.25,4)):
  d.execute_script("const q=document.querySelector('#tour');scrollTo(0,(q.offsetHeight-innerHeight)*arguments[0]/5)",x);time.sleep(4);shot('p%d'%(k+1))
d.execute_script("document.querySelector('#get').scrollIntoView()");time.sleep(2);shot('p4');print('preview device:',d.execute_script("return gB.textContent+' '+os+' fps '+(window.__fps||'')"))
print('fps',d.execute_async_script("const cb=arguments[0];scrollTo(0,300);let n=0,t=performance.now();(function f(){n++;scrollBy(0,6);performance.now()-t<3000?requestAnimationFrame(f):cb(Math.round(n/3))})()"))
d.get('https://studystarx.app/');time.sleep(10);print('welcome',d.current_url);shot('0welcome')
d.execute_script(open('t/seed.js').read()+"localStorage.setItem('sf-home-theme','sunset')")
d.get('https://studystarx.app/?open=1');time.sleep(10)
d.execute_script("window.__e=[];addEventListener('error',e=>__e.push(e.message))")
print(tap("I'm under 18"));time.sleep(2);shot('gate');print(tap('Continue') or tap('I agree') or tap('Agree'));time.sleep(2);print(tap('Skip'));time.sleep(2)
for g in ['dashboard','planner','quiz','flashcards','focuslock','settings','premium','lost','mark']:
  d.execute_script(CL+"go(arguments[0])",g);time.sleep(2.5);d.execute_script(CL);shot(g)
d.execute_script(CL+"go('quest')");time.sleep(25);shot('quest')
d.execute_script(CL+"SFStarter.subject('Telugu',1)");time.sleep(45)
print('telugu quiz:',d.execute_script("const q=customQuizzes.find(q=>q.starter&&q.subject==='Telugu');if(!q)return 'NONE';go('quiz');StudyFlowQuiz.play?StudyFlowQuiz.play(q,{mode:'classic'}):0;return q.title+' '+q.questions.length+' '+Object.keys(StudyFlowQuiz).join()"));time.sleep(6);shot('play')
print('real errors',d.execute_script('return __e'))
d.quit()
P
