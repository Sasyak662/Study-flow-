from PIL import Image,ImageDraw,ImageFont
i=Image.new('RGB',(1000,700),'white');d=ImageDraw.Draw(i);f=ImageFont.load_default(34)
for k,t in enumerate(['Q1. Solve the equation 3x + 7 = 22.   [3 marks]','','Answer:','3x + 7 = 22','3x = 22 + 7','3x = 29','x = 9.67']): d.text((50,50+k*80),t,fill='black',font=f)
i.save('m.jpg')
