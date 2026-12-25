from PIL import Image,ImageDraw
import random,colorsys
random.seed(4);N=8;S=128;I=Image.new('RGB',(N*S,N*S))
for k in range(N*N):
    h=random.random();c=lambda dh,s,v:tuple(int(255*x)for x in colorsys.hsv_to_rgb((h+dh)%1,s,v));t=Image.new('RGB',(S,S),c(0,random.uniform(.15,.95),random.uniform(.35,.95)));d=ImageDraw.Draw(t);m=random.randrange(5)
    if m==0:d.rectangle([0,S*.55,S,S],fill=c(.5,.7,.9));d.ellipse([34,24,94,84],fill=c(.12,.8,.95),outline='white',width=4)
    if m==1:
        for i in range(-S,S,26):d.polygon([(i,S),(i+13,S),(i+13+S,0),(i+S,0)],fill=c(.08,.8,.8))
        d.rectangle([14,38,114,86],fill=(245,240,228))
    if m==2:d.rectangle([12,12,116,116],outline=c(.5,.3,1),width=5);d.polygon([(64,26),(104,92),(24,92)],fill=c(.45,.85,.95))
    if m==3:d.rectangle([0,0,S,34],fill=c(.55,.9,.6));d.rounded_rectangle([26,46,102,112],12,fill=c(.1,.35,1))
    if m==4:
        for i in range(5):d.ellipse([random.randrange(90),random.randrange(90)]+[0,0][:0]+[random.randrange(91,128),random.randrange(91,128)],fill=c(random.random()*.3,.7,.95))
        d.rectangle([20,20,108,56],fill=(20,20,24))
    y=random.choice([42,50,60])
    for r in range(random.randint(2,4)):
        x=24
        while x<100:
            w=random.randint(5,14);d.rectangle([x,y,x+w,y+7-r],fill=random.choice([(20,20,24),(250,250,245)]) if r else c(.5,.9,.3));x+=w+4
        y+=12
    I.paste(t,(k%N*S,k//N*S))
I.save('/tmp/claude-0/s/750480301581/scratchpad/bl/label.png')
