import sys;sys.path.insert(0,'/tmp/claude-0/s/750480301581/scratchpad/bl');import lib;from lib import *;from a import ramen,sideshelf
PI=math.pi
def strips(col,e,ys=(.7,1.9,3.1),z=3.3):
    for y in ys:
        for x in(.5,2.75):tube(x,y,z,1.95,col,e,r=.022)
        lamp(W/2,y,z-.03,4.4,.2,col,46)
def screen(x,y,z,w,h,k,rz=0,e=2.2):
    box(x,y+.02,z-h/2-.02,w+.04,.035,h+.04,mat('blk',(.015,.015,.018),.3),rz=rz);quad(x+math.sin(rz)*0,y-.005,z,w,h,mat('scr',tex=D+'bl/screen.png',e=e,rough=.2),label(k,4),rz=rz)
def konbini():
    reset(21);wh=mat('wh',(.62,.65,.66),.4);shell(mat('wall',(.55,.6,.6),.6),mat('fl',(.42,.44,.44),.12,noise=2),mat('ce',(.4,.42,.42),.8));gr=mat('gr',(.12,.13,.14),.4,.6)
    for i in range(5): # 冰櫃牆
        x=.62+i*.99;shelf(x,3.72,.93,2.15,.42,6,wh,bottles(1.15)if i%2==0 else packs(.16),led=((.85,.95,1),7));box(x-.49,3.5,0,.05,.06,2.2,gr);box(x,3.5,0,.95,.05,.1,gr);cyl(x+.38,3.46,.9,.012,.5,mat('st',(.6,.6,.6),.2,1),10)
    box(W/2,3.7,2.2,W,.5,.42,mat('hd',(.02,.12,.10),.4));quad(1.5,3.44,2.41,1.9,.3,mat('scr',tex=D+'bl/screen.png',e=2.2,rough=.2),(0,.5,.5,.58));quad(3.9,3.44,2.41,1.9,.3,mat('scr'),(.5,.25,1,.33));box(W/2,3.445,2.2,W,.01,.025,mat('ng',(0,0,0),emi=(.1,1,.6),e=5))
    for y,x0 in((1.75,1.35),(1.75,3.05),(2.75,2.2),(2.75,3.8)): # 走道矮貨架
        shelf(x0,y,1.3,1.42,.42,4,wh,packs(.14));
        for k in range(5):pack(x0-.5+k*.25,y,1.42,.2,.16,lib.R.uniform(.1,.2))
    person('Female_Adult_07','text',2.2,1.35,.5);person('Male_Adult_10','listen',4.05,1.5,PI-.4);person('Male_Adult_04','wait',3.0,3.1,PI)
    box(.0,0,0,.01,.01,.01,wh);box(4.55,1.0,0,.9,.5,.95,mat('cn',(.5,.5,.5),.3),.01);screen(4.4,.95,1.16,.3,.22,5);
    for k in range(4):pack(4.25+k*.17,.82,.95,.12,.1,.12)
    for x,c in((1.1,(.9,.1,.1)),(2.4,(.05,.4,.9)),(3.7,(.95,.6,.05))):box(x,1.2,2.62,.72,.01,.34,mat('pop%s'%x,c,.6));quad(x,1.19,2.79,.5,.2,mat('label',tex=D+'bl/label.png',rough=.35),label())
    strips((.86,.95,1),9);sideshelf(wh,packs(.16),(.85,.95,1),6)
def bar():
    reset(31);dk=mat('dk',(.035,.02,.03),.35,noise=5);shell(mat('wall',(.07,.03,.06),.5,noise=4),mat('fl',(.05,.035,.04),.08),mat('ce',(.02,.015,.02),.7));gl=mat('gls',(.03,.03,.04),.05,.8)
    for i in range(3):
        x=.98+i*1.62;box(x,3.93,1.02,1.5,.04,1.75,mat('bk%d'%i,(0,0,0),emi=[(1,.35,.08),(1,.12,.35),(.3,.25,1)][i],e=.9));shelf(x,3.72,1.5,1.75,.3,4,gl,bottles(1.35),back=False,led=((1,.75,.5),6))
        for o in [q for q in bpy.context.collection.objects if q.get('z0') is None]:pass
    for o in list(bpy.context.collection.objects):
        if o.type=='MESH' and o.location.y>3.4 and o.location.y<3.92 and o.location.x>0 and o.location.x<W:o.location.z+=1.02
    box(W/2,3.6,0,W,.6,1.0,dk,.01);box(W/2,3.6,1.0,W,.64,.03,gl);person('Female_Adult_09','wait',2.0,2.95,.2);person('Male_Adult_12','talk',3.7,2.9,-.3)
    box(2.6,2.0,0,4.4,.12,1.08,dk,.01);box(2.6,1.9,1.08,4.6,.56,.05,gl,.01);tube(.4,1.62,1.06,4.4,(1,.1,.45),14);tube(.4,1.9,.12,4.4,(.35,.15,1),9)
    for i in range(9):box(.55+i*.51,1.93,.15,.42,.02,.8,mat('pan',(.12,.03,.08),.3),.02)
    for x in(.8,1.5,2.3,3.1,3.9,4.5):
        g=mat('cup',(.9,.9,.95),.02,glass=.95);cyl(x,1.8,1.13,.035,.1,g,14);cyl(x,1.8,1.135,.03,.05,mat('dr%s'%x,lib.R.choice([(.9,.3,.03),(.8,.03,.15),(.1,.6,.5)]),.05,emi=(1,.3,.1),e=.3),12)
    for x in(.9,1.7,2.5,3.3,4.1):cyl(x,1.3,0,.19,.02,gl,20);cyl(x,1.3,0,.025,.72,gl,10);cyl(x,1.3,.72,.19,.09,mat('seat',(.3,.02,.07),.35),24)
    person('Male_Adult_07','listen',1.3,1.35,PI-.3);person('Female_Adult_04','talk',2.05,1.35,PI+.5);person('Female_Adult_12','text',3.75,1.2,PI-.2)
    for i in range(48):a=i/48*math.tau;b=(i+1)/48*math.tau;o=tube(2.6+math.cos(a)*.55,3.88,2.95+math.sin(a)*.3,.06,(1,.08,.3),16,r=.014);o.rotation_euler=(0,math.pi/2-math.atan2(math.cos(a)*.3,-math.sin(a)*.55),0)
    for x in(1.1,2.6,4.1):cyl(x,1.85,2.3,.13,.18,mat('sh',(.02,.02,.02),.3,1),20,.05);cyl(x,1.85,2.34,.05,.06,mat('bu',(0,0,0),emi=(1,.6,.25),e=30),12);cyl(x,1.85,2.48,.006,.9,dk,6);lamp(x,1.85,2.3,.15,.15,(1,.6,.3),26)
    lamp(2.6,2.7,3.2,4,.3,(.9,.3,.6),30);lamp(2.6,.5,3.2,4,.3,(.35,.3,1),26);sideshelf(dk,bottles(1.3),(1,.35,.5),5)
def arcade():
    reset(41);dk=mat('dk',(.03,.03,.05),.4);shell(mat('wall',(.05,.03,.10),.5,noise=3),mat('fl',(.04,.03,.07),.06),mat('ce',(.02,.02,.03),.7))
    def cab(x,y,c,k,rz=0):
        m=mat('cb%s'%(c,),c,.3);a=set(bpy.data.objects)
        v=[(0,0),(.72,0),(.72,1.9),(.18,1.9),(.10,1.66),(.24,1.6),(.30,1.08),(0,.96),(0,.84),(.12,.8),(.12,0)]
        for s in(-.34,.31):
            P=[(s,p[0],p[1])for p in v]+[(s+.03,p[0],p[1])for p in v];n=len(v);mesh(P,[tuple(range(n)),tuple(range(2*n-1,n-1,-1))]+[(i,i+n,(i+1)%n+n,(i+1)%n)for i in range(n)],m)
        box(0,.42,0,.62,.6,.8,dk);box(0,.5,1.66,.62,.44,.24,dk);quad(0,.13,1.78,.6,.2,mat('scr',tex=D+'bl/screen.png',e=3,rough=.2),label(k%4+12,4),rx=-.35);quad(0,.27,1.34,.56,.5,mat('scr'),label(k,4),rx=-.12);b=box(0,.15,.88,.62,.34,.05,dk);b.rotation_euler[0]=.35
        for i in range(6):cyl(-.02+i%3*.08,.09+i//3*.07,.94+i//3*.02,.022,.02,mat('bt%d'%(i%3),(0,0,0),emi=[(1,.1,.1),(.1,.5,1),(1,.8,.1)][i%3],e=3),10)
        cyl(-.2,.14,.94,.012,.09,dk,8);cyl(-.2,.14,1.02,.028,.04,mat('rdb',(.7,.02,.02),.2),12)
        for z in(.03,1.93):tube(-.33,-.0+(.1 if z>1 else .1),z,.66,c,7,r=.01)
        e=bpy.data.objects.new('e',None);bpy.context.collection.objects.link(e)
        for o in set(bpy.data.objects)-a-{e}:o.parent=e
        e.location=(x,y,0);e.rotation_euler[2]=rz
    C=[(.8,.03,.1),(.03,.25,.8),(.75,.45,.02),(.35,.04,.6),(.02,.5,.35)]
    for i in range(6):cab(.45+i*.86,3.15,C[i%5],i%8)
    for i in range(3):cab(1.25+i*1.35,1.35,C[(i+2)%5],(i*3+1)%8,rz=[.5,-.2,-.55][i])
    person('Male_Adult_12','text',2.15,2.62,PI);person('Male_Adult_04','listen',3.9,2.6,PI+.1);person('Female_Adult_12','wait',.75,2.5,PI-.2);person('Female_Adult_07','talk',4.35,1.0,2.6)
    for i in range(5):
        tube(.35+i*.95,3.93,2.25+(i%2)*.4,.8,C[i],14,r=.02)
    quad(2.6,3.94,2.95,2.4,.62,mat('scr'),(0,0,1,.25));
    for y,c in((.8,(1,.1,.5)),(2.2,(.15,.4,1)),(3.3,(.6,.15,1))):lamp(2.6,y,3.25,4.4,.3,c,48);tube(.4,y,3.3,4.4,c,12)
    def f(x,y,z,w,h):
        for k in range(4):screen(x-w/2+.15+k*.55,y,z+h/2,.4,h*.8,lib.R.randrange(16))
    sideshelf(dk,f,(1,.2,.7),4)
def boutique():
    reset(51);co=mat('co',(.34,.34,.35),.75,noise=3);bk=mat('bk',(.02,.02,.022),.3,.8);shell(co,mat('fl',(.16,.16,.17),.10,noise=2),mat('ce',(.06,.06,.065),.7))
    FB=[mat('fb%d'%i,c,.8,noise=30)for i,c in enumerate([(.02,.02,.025),(.10,.10,.11),(.35,.02,.03),(.05,.09,.14),(.42,.36,.26),(.03,.16,.14),(.5,.48,.45),(.25,.10,.02)])]
    def rail(x,y,w,z,rz=0):
        cyl(x-w/2,y,z,.014,w,bk,10,axis='x')
        n=int(w/.052)
        for i in range(n):
            u=x-w/2+.04+i*.052;h=lib.R.uniform(.62,.86);m=lib.R.choice(FB)if i%3 else FB[(i//6)%8];a=lib.R.uniform(-.12,.12);v=[(-.018,-.2,0),(.018,-.2,0),(.018,.2,0),(-.018,.2,0),(-.02,-.21,h-.14),(.02,-.21,h-.14),(.02,.21,h-.14),(-.02,.21,h-.14),(-.012,-.05,h),(.012,-.05,h),(.012,.05,h),(-.012,.05,h)]
            o=mesh(v,[(0,3,2,1),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,9,8),(5,6,10,9),(6,7,11,10),(7,4,8,11),(8,9,10,11)],m,smooth=True,bev=.008);o.location=(u,y,z-h-.03);o.rotation_euler[2]=a;cyl(u,y,z-.05,.004,.06,bk,6)
    for x in(1.35,3.85):rail(x,3.6,2.1,1.95);rail(x,3.6,2.1,.98)
    for x in(.28,2.42,2.78,4.92):cyl(x,3.6,0,.014,2.0,bk,8)
    box(W/2,3.9,2.15,W,.16,.03,bk)
    for i in range(12):
        for k in range(lib.R.randint(1,4)):box(.4+i*.4,3.88,2.18+k*.055,.3,.2,.05,lib.R.choice(FB),.015)
    wh=mat('man',(.62,.62,.64),.25)
    for x,n,a in((1.0,'Female_Adult_09',.25),(2.05,'Male_Adult_10',-.1)):cyl(x,1.35,0,.36,.14,bk,32);person(n,'wait',x,1.35,a,flat=wh,z=.14)
    rail(3.75,1.6,1.5,1.35);
    for x in(3.0,4.5):cyl(x,1.6,0,.016,1.35,bk,8);box(x,1.6,0,.04,.5,.03,bk)
    box(3.2,2.7,0,1.3,.6,.78,mat('tb',(.5,.5,.5),.3),.01)
    for i in range(4):
        for k in range(4):box(2.72+i*.32,2.7,.78+k*.05,.26,.36,.045,FB[(i*3+k//2)%8],.015)
    person('Business_Female_01','listen',4.4,2.45,.6);person('Female_Adult_04','text',2.55,2.0,PI-.7)
    fr=[(.9,.95,1)]
    for z in(.06,3.0):tube(.1,3.95,z,5,(.9,.95,1),6,r=.014)
    for x in(.9,1.7,2.6,3.5,4.3):
        for y in(1.3,2.9):cyl(x,y,3.1,.05,.16,bk,14);lamp(x,y,3.08,.12,.12,(1,.93,.84),24)
    for a,b,c,d in((1.9,2.62,3.3,2.62),(1.9,3.04,3.3,3.04)):tube(a,3.93,b,c-a,(1,.05,.2),18,r=.018)
    for x in(1.9,3.3):cyl(x,3.93,2.62,.018,.42,mat('tb%s18'%((1,.05,.2),)),10)
    lamp(2.6,2.0,3.2,4.6,2.5,(.95,.97,1),70);sideshelf(bk,lambda x,y,z,w,h:[box(x-w/2+.2+i*.36,y,z+k*.055,.3,.25,.05,lib.R.choice(FB),.015)for i in range(int(w/.36))for k in range(lib.R.randint(2,4))],(.9,.95,1),6)
def tech():
    reset(61);dk=mat('dk',(.05,.055,.06),.4,.5);pe=mat('pe',(.12,.12,.11),.7);shell(mat('wall',(.10,.13,.13),.6,noise=4),mat('fl',(.10,.10,.10),.2,noise=2),mat('ce',(.05,.05,.05),.8));yl=mat('yl',(.7,.45,.02),.4)
    def junk(x,y,z,w,h):
        u=x-w/2+.02
        while u<x+w/2-.08:
            a=lib.R.uniform(.1,.3);b=min(h,lib.R.uniform(.08,.3));q=lib.R.random();m=mat('jk%d'%lib.R.randrange(7),[(.03,.03,.035),(.25,.25,.24),(.4,.38,.33),(.08,.14,.2),(.35,.05,.03),(.5,.35,.05),(.12,.2,.12)][lib.R.randrange(7)],.4)
            if q<.34:screen(u+a/2,y-.1,z+b/2+.02,a*.9,b*.85,lib.R.randrange(16),e=1.8)
            elif q<.75:
                box(u+a/2,y,z,a*.92,.24,b,m,.008)
                for k in range(lib.R.randint(1,5)):box(u+a*.2+k*.03,y-.125,z+b*.7,.012,.01,.012,mat('ld%d'%(k%3),(0,0,0),emi=[(.1,1,.3),(1,.2,.05),(.1,.5,1)][k%3],e=9))
                quad(u+a*.6,y-.122,z+b*.35,a*.5,b*.4,mat('label',tex=D+'bl/label.png',rough=.35),label())
            else:
                for k in range(3):cyl(u+a/2,y,z+k*b/3,a*.4,b/3.4,m,20)
            u+=a+.015
    for x in(.9,2.6,4.3):shelf(x,3.7,1.62,2.75,.44,7,dk,junk,led=((.7,1,.85),4))
    box(2.6,1.75,0,3.9,.75,.92,dk,.01);box(2.6,1.72,.92,4.0,.82,.04,mat('mt',(.02,.12,.10),.6))
    for x,k in((1.2,3),(1.75,9),(3.9,6)):screen(x,1.95,1.3,.48,.36,k,rz=lib.R.uniform(-.3,.3));cyl(x,1.98,.96,.02,.15,dk,8)
    for i in range(14):
        a=lib.R.uniform(.05,.16);box(lib.R.uniform(.8,4.4),lib.R.uniform(1.42,1.75),.96,a,a*.7,lib.R.uniform(.02,.1),mat('jk%d'%(i%7),(.2,.2,.2),.4),.005,rz=lib.R.uniform(0,3))
    # 工作檯上的機械手臂
    j=[(2.9,1.7,.96),(2.9,1.7,1.35),(2.55,1.62,1.72),(2.25,1.55,1.45)]
    for a,b in zip(j,j[1:]):
        v=Vector(b)-Vector(a);o=cyl(*a,.055,v.length,yl,16,.042);o.rotation_mode='QUATERNION';o.rotation_quaternion=Vector((0,0,1)).rotation_difference(v)
    for p in j:o=cyl(p[0],p[1]-.08,p[2],.075,.16,dk,20);o.rotation_euler[0]=-PI/2
    person('Male_Adult_10','text',3.35,2.5,.1);person('Male_Adult_18','talk',1.5,1.0,PI+.3)
    for i in range(16):
        x=.4+i*.29;cyl(x,2.2+lib.R.uniform(-.6,.6),2.55+lib.R.uniform(-.1,.3),.01,.9,mat('cb%d'%(i%3),[(.02,.02,.02),(.3,.02,.02),(.02,.1,.3)][i%3],.5),6)
    for y in(1.6,2.9):tube(.8,y,2.95,3.6,(.75,1,.88),10);lamp(2.6,y,2.9,3.6,.2,(.75,1,.88),62)
    lamp(2.6,.5,3.2,4,.3,(1,.6,.3),26);sideshelf(dk,junk,(.6,1,.85),6)
def clinic():
    reset(71);ti=mat('ti',(.55,.62,.62),.18);st=mat('st',(.55,.56,.57),.25,1);shell(mat('gt',(.18,.2,.2),.7),mat('fl',(.35,.4,.4),.08),mat('ce',(.3,.33,.33),.7))
    for i in range(18):
        for k in range(12):box(.145+i*.29,3.985,.02+k*.285,.28,.03,.275,ti,.004)
    def med(x,y,z,w,h):
        u=x-w/2+.04
        while u<x+w/2-.05:
            if lib.R.random()<.6:c=lib.R.choice([(.8,.8,.78),(.1,.5,.45),(.7,.2,.05),(.1,.2,.5)]);g=mat('md%s'%(c,),c,.2);cyl(u,y,z,.035,lib.R.uniform(.1,.2),g,14);u+=.09
            else:pack(u+.06,y,z,.12,.12,lib.R.uniform(.08,.2));u+=.14
    shelf(.85,3.72,1.3,2.5,.36,7,mat('cw',(.6,.62,.62),.3),med,led=((.7,.95,1),7));shelf(4.45,3.72,1.2,2.5,.36,7,mat('cw'),med,led=((.7,.95,1),7))
    for i,(x,z)in enumerate(((2.05,1.95),(2.75,1.95),(3.4,1.95),(2.4,1.35),(3.1,1.35))):screen(x,3.8,z,.58,.44,[2,7,10,14,4][i],e=2.6)
    se=mat('se',(.03,.10,.11),.35);a=[(1.75,1.75,.55,.75,.62,.12,.0),(2.35,1.75,.55,.6,.6,.12,-.0)]
    box(2.9,1.75,.55,.9,.6,.13,se,.04);o=box(3.62,1.75,.62,.85,.58,.12,se,.04);o.rotation_euler[1]=-.75;o=box(2.2,1.75,.5,.7,.5,.1,se,.04);o.rotation_euler[1]=.25;cyl(2.9,1.75,0,.12,.55,st,24);cyl(2.9,1.75,0,.38,.05,st,32)
    for s in(-.36,.36):box(3.05,1.75+s,.78,.7,.07,.05,se,.02)
    cyl(2.75,1.75,2.2,.42,.09,st,40,.3)
    for i in range(7):an=i/7*math.tau;r=.25 if i else 0;cyl(2.75+math.cos(an)*r,1.75+math.sin(an)*r,2.185,.085,.015,mat('ol',(0,0,0),emi=(.9,.97,1),e=22),20)
    cyl(2.75,1.75,2.28,.03,.8,st,12);lamp(2.75,1.75,2.17,.6,.6,(.9,.97,1),70)
    box(1.35,1.6,0,.6,.45,.85,st,.01);[box(1.12+i*.09,1.55,.86,.03,.16,.015,mat('tl',(.7,.7,.7),.1,1))for i in range(6)];cyl(1.5,1.7,.86,.05,.1,mat('mdx',(.1,.5,.45),.2),16)
    j=[(4.1,1.9,.0),(4.1,1.9,1.45),(3.75,1.8,1.95),(3.35,1.75,1.55)]
    for a,b in zip(j,j[1:]):v=Vector(b)-Vector(a);o=cyl(*a,.05,v.length,mat('wm',(.75,.75,.75),.25),16,.04);o.rotation_mode='QUATERNION';o.rotation_quaternion=Vector((0,0,1)).rotation_difference(v)
    person('Business_Female_01','text',2.15,2.75,.25);person('Male_Adult_07','listen',.75,1.1,2.5)
    tube(.3,3.94,3.05,4.6,(1,.08,.12),12);strips((.8,.96,1),7,ys=(.8,3.0));sideshelf(mat('cw'),med,(.7,.95,1),7)
def laundry():
    reset(81);wh=mat('wh',(.62,.62,.60),.25);shell(mat('wall',(.10,.28,.30),.5,noise=3),mat('fl',(.4,.4,.38),.10),mat('ce',(.3,.3,.3),.8));cr=mat('cr',(.7,.7,.7),.12,1);bk=mat('bk',(.02,.02,.02),.3)
    CL=[mat('cl%d'%i,c,.9)for i,c in enumerate([(.6,.05,.08),(.05,.15,.5),(.6,.6,.55),(.6,.4,.05),(.05,.4,.3)])]
    def wash(x,y,z,s=.8):
        box(x,y+.34,z,s*.97,.62,s*1.2,wh,.012);cz=z+s*.56;o=cyl(x,y+.05,cz,s*.36,.07,cr,40,axis='y');o=cyl(x,y+.035,cz,s*.29,.04,mat('dr',(.02,.03,.04),.03,glass=.3),36,axis='y')
        for k in range(5):
            a=lib.R.uniform(3.4,6.0);b=box(x+math.cos(a)*s*.14,y-.02,cz+math.sin(a)*s*.15,.15,.02,.11,lib.R.choice(CL),.02);b.rotation_euler[1]=a
        for i in range(24):a=i/24*math.tau;tube(x+math.cos(a)*s*.31,y-.012,cz+math.sin(a)*s*.31,.02,(.3,.9,1),6,r=.006)
        box(x,y+.01,z+s*1.03,s*.9,.02,s*.13,bk);box(x-.18,y-.004,z+s*1.07,.16,.01,.05,mat('lg',(0,0,0),emi=lib.R.choice([(1,.3,.05),(.2,1,.4)]),e=5));cyl(x+.2,y+.0,z+s*1.095,.03,.03,cr,16,axis='y')
    for i in range(6):
        for k in range(2):wash(.47+i*.85,3.3,.12+k*1.02,.83)
    box(W/2,3.55,0,W,.6,.12,bk);box(W/2,3.62,2.17,W,.6,.1,cr);quad(2.6,3.6,2.62,3.0,.55,mat('scr',tex=D+'bl/screen.png',e=2.2,rough=.2),(0,.75,1,.93))
    box(2.4,1.55,.42,2.6,.42,.05,mat('ben',(.6,.25,.03),.35),.01)
    for x in(1.3,3.5):box(x,1.55,0,.05,.36,.42,cr)
    for x,c in((1.6,0),(2.2,2)):cyl(x,1.55,.47,.17,.24,wh,20,.2);[box(x+lib.R.uniform(-.08,.08),1.55,.66+k*.03,.24,.22,.05,CL[(c+k)%5],.02,rz=k)for k in range(3)]
    person('Female_Adult_09','text',3.05,1.35,.2);person('Male_Adult_12','wait',1.05,2.6,PI-.3)
    box(4.72,1.9,0,.75,.7,1.85,mat('vm',(.55,.04,.05),.3),.02);quad(4.62,1.54,1.15,.46,1.1,mat('scr'),(0,.25,.25,.5));quad(4.72,1.54,1.76,.7,.14,mat('scr'),(.5,0,.75,.06))
    strips((.88,1,.95),9);sideshelf(wh,packs(.16),(.8,1,.95),6)
ALL=dict(ramen=ramen,konbini=konbini,bar=bar,arcade=arcade,boutique=boutique,tech=tech,clinic=clinic,laundry=laundry)
if __name__=='__main__':
    for n in sys.argv[1:]:ALL[n]();render(n,int(os.environ.get('SPP','32')))
