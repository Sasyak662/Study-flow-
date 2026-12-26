set -x
U=$(xcrun simctl list devices available | grep -E "iPhone 1[5-9]|iPhone Air" | head -1 | grep -oE '[0-9A-F-]{36}'); xcrun simctl list devices available | grep $U
xcrun simctl boot $U; xcrun simctl bootstatus $U -b >/dev/null
sudo safaridriver --enable; pip3 install --break-system-packages -q selenium
python3 - <<'P'
import time,json
from selenium import webdriver
from selenium.webdriver.safari.options import Options
o=Options();o.set_capability('platformName','iOS');o.set_capability('safari:useSimulator',True);o.set_capability('browserName','Safari')
d=webdriver.Safari(options=o);print('REAL SAFARI',d.capabilities.get('browserVersion'),d.capabilities.get('safari:platformVersion'),d.capabilities.get('safari:deviceName'))
def shot(n): d.save_screenshot('out/real-%s.png'%n)
d.get('https://studystarx.app/');time.sleep(8);print('welcome',d.current_url);shot('0welcome')
d.execute_script(open('t/seed.js').read()+"localStorage.setItem('sf-home-theme','sunset')")
d.get('https://studystarx.app/?open=1');time.sleep(12);shot('1open')
d.execute_script("window.__e=[];addEventListener('error',e=>__e.push(e.message));document.querySelectorAll('#lgOv,.lg-ov,#pmPlus,#sfNudgeAsk,#sfOutBar,#sfWelF,#sfSyl,#sfWelCover,#sfCnv,#st2Ov,#pmTour').forEach(e=>e.remove())")
for g in ['dashboard','quiz','flashcards','quest','focuslock','settings','premium','exams','coach']:
  try: d.execute_script("go(arguments[0])",g);time.sleep(4 if g=='quest' else 2.5);shot(g)
  except Exception as e: print(g,str(e)[:120])
print('real errors',d.execute_script('return __e'),'audio',d.execute_script("return [!!window.AudioContext,'Notification' in window,'PushManager' in window,!!document.createElement('canvas').getContext('webgl')]"))
d.quit()
P
