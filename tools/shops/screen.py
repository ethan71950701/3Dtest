from PIL import Image,ImageDraw
import random,math,colorsys
random.seed(9);S=256;I=Image.new('RGB',(S*4,S*4))
P=[(255,42,109),(5,217,232),(252,216,10),(161,61,240),(60,255,140),(255,120,20)]
for k in range(16):
    a,b=random.sample(P,2);t=Image.new('RGB',(S,S),(8,8,18));d=ImageDraw.Draw(t);m=k%8
    if m==0:
        for y in range(S):d.line([(0,y),(S,y)],fill=tuple(int(a[i]*(y/S)*.7+20*(1-y/S))for i in range(3)))
        d.ellipse([78,40,178,140],fill=b)
        for i in range(9):y=150+i*i*1.4;d.line([(0,y),(S,y)],fill=b,width=2)
        for i in range(-8,9):d.line([(128+i*8,150),(128+i*50,S)],fill=b,width=2)
    if m==1:
        for x in range(0,S,16):
            for y in range(0,S,16):
                if random.random()<.42:d.rectangle([x,y,x+14,y+14],fill=random.choice(P))
        d.rectangle([60,100,196,150],fill=(8,8,18),outline=a,width=4)
    if m==2:
        y0=150
        for q in range(3):
            pts=[(x,60+q*70+math.sin(x*.05*(q+1))*18+(40 if x%64<6 else 0)*(1 if q==0 else -.3))for x in range(0,S,3)];d.line(pts,fill=P[(k+q)%6],width=4)
        for i in range(6):d.line([(0,i*48),(S,i*48)],fill=(22,40,50))
    if m==3:
        for i in range(12):h=random.randint(30,190);d.rectangle([14+i*20,S-20-h,28+i*20,S-20],fill=a if i%3 else b)
        d.line([(10+i*22,200-random.randint(20,150))for i in range(12)],fill=(255,255,255),width=4)
    if m==4:
        d.ellipse([58,28,198,188],outline=a,width=6);d.ellipse([88,58,168,158],outline=b,width=5);d.line([(128,10),(128,220)],fill=a,width=2);d.line([(30,108),(226,108)],fill=a,width=2)
        for i in range(10):d.rectangle([20,200+i*5,20+random.randint(30,200),202+i*5],fill=b)
    if m==5:
        for i in range(17):
            x=16
            while x<220:w=random.randint(8,44);d.rectangle([x,12+i*14,x+w,19+i*14],fill=random.choice([a,b,(90,130,130),(60,80,80)]));x+=w+7
    if m==6:
        d.rectangle([0,0,S,S],fill=tuple(c//3 for c in a));d.polygon([(40,210),(128,40),(216,210)],fill=b);d.polygon([(80,200),(128,100),(176,200)],fill=(12,10,20));d.rectangle([30,220,226,240],fill=(255,255,255))
    if m==7:
        for i in range(5):
            for j in range(4):d.rounded_rectangle([14+j*60,12+i*48,64+j*60,52+i*48],6,fill=random.choice(P)if random.random()<.6 else(30,34,48));d.rectangle([20+j*60,42+i*48,50+j*60,46+i*48],fill=(255,255,255))
    I.paste(t,(k%4*S,(3-k//4)*S))
I.save('/tmp/claude-0/s/750480301581/scratchpad/bl/screen.png')
