import sys;sys.path.insert(0,'/tmp/claude-0/s/750480301581/scratchpad/bl');import lib;from lib import *
def ramen():
    reset(11);wd=mat('wood',(.22,.09,.03),.45,noise=6);dk=mat('dark',(.05,.03,.02),.5,noise=9);shell(mat('wall',(.30,.16,.08),.7,noise=5),mat('fl',(.09,.075,.07),.3,noise=3),mat('ce',(.05,.03,.02),.8))
    for i in range(14):box(.18+i*.375,3.96,0,.34,.03,1.15,wd,.006)
    box(W/2,3.9,1.15,W,.12,.05,dk);box(2.6,3.82,1.72,4.2,.3,.035,wd);box(2.6,3.82,2.12,4.2,.3,.035,wd)
    bw=[mat('b%d'%i,c,.15)for i,c in enumerate([(.75,.72,.66),(.5,.05,.03),(.03,.06,.2),(.03,.03,.03)])]
    for z in(1.755,2.155):
        x=.7
        while x<4.5:
            r=lib.R.random()
            if r<.45:
                m=lib.R.choice(bw)
                for k in range(lib.R.randint(2,5)):cyl(x,3.8,z+k*.03,.045,.05,m,18,.09)
                x+=.22
            elif r<.8:bottle(x,3.8,z,1.25);x+=.11
            else:pack(x+.06,3.8,z,.13,.12,.2);x+=.2
    pp=mat('paper',(.75,.62,.42),.8);ink=mat('ink',(.03,.02,.02),.7);rd=mat('red',(.55,.03,.02),.6)
    for i in range(16):
        x=.55+i*.272;h=lib.R.uniform(.5,.62);quad(x,3.93,2.62-(.62-h)/2+.12,.19,h,pp)
        for k in range(lib.R.randint(4,6)):
            for q in range(3):box(x+lib.R.uniform(-.045,.045),3.922,2.94-h*.5+.12-k*.09+q*.02,lib.R.uniform(.03,.09),.004,.011,ink if i%4 else rd)
    box(2.6,3.3,0,3.9,.5,.92,mat('st',(.45,.45,.46),.28,1),.01)
    for x in(1.3,1.9):cyl(x,3.3,.92,.19,.32,mat('st'),28);cyl(x,3.3,1.24,.2,.02,mat('st'),28)
    for x in(2.6,3.0,3.5,4.0):cyl(x,3.3,.92,.06,.03,bw[1],20,.1)
    person('Male_Adult_18','wait',2.45,2.86,0);person('Female_Adult_12','listen',3.75,2.8,.35)
    box(2.6,1.72,0,4.2,.1,1.0,wd,.01);box(2.6,1.6,1.0,4.4,.46,.06,mat('top',(.34,.15,.05),.22,noise=4),.012)
    for i in range(11):box(.62+i*.4,1.655,.08,.36,.02,.84,dk,.004)
    for x in(1.1,1.95,2.85,3.6,4.3):
        cyl(x,1.6,1.06,.05,.06,lib.R.choice(bw),24,.1);cyl(x,1.6,1.112,.088,.004,mat('soup',(.45,.2,.05),.1),20);cyl(x+.22,1.6,1.06,.03,.1,mat('cup',(.1,.25,.2),.2),14);bottle(x+.33,1.7,1.06,.8)
    for x in(1.0,1.8,2.6,3.4,4.2):cyl(x,1.0,0,.17,.02,mat('st'),20);cyl(x,1.0,0,.022,.62,mat('st'),10);cyl(x,1.0,.62,.17,.07,mat('seat',(.35,.03,.02),.4),24)
    person('Male_Adult_07','wait',1.4,1.08,math.pi+.15);person('Female_Adult_04','talk',3.05,1.1,math.pi-.3);person('Male_Adult_12','listen',3.72,1.05,math.pi+.5)
    lr=mat('lan',(.5,.03,.01),.7,emi=(1,.10,.02),e=2.2)
    for x in(.75,1.68,2.6,3.52,4.45):
        cyl(x,1.3,2.38,.13,.17,lr,20,.17);cyl(x,1.3,2.55,.17,.17,lr,20,.13);cyl(x,1.3,2.72,.09,.03,ink,16);cyl(x,1.3,2.36,.09,.03,ink,16);cyl(x,1.3,2.75,.006,.6,ink,6)
    for i in range(9):box(.5+i*.525,.42,2.62,.47,.008,.5,mat('nr',(.03,.06,.18),.8)if i%2 else rd)
    for x in(1.3,2.6,3.9):lamp(x,1.7,3.2,.5,.5,(1,.62,.3),38);lamp(x,3.2,3.25,.7,.3,(1,.72,.42),34)
    tube(.5,3.78,1.70,4.2,(1,.55,.2),6,r=.008);tube(.5,3.78,2.10,4.2,(1,.55,.2),6,r=.008);sideshelf(wd,bottles(1.2),(1,.6,.25))
def sideshelf(m,fill,col,rows=5):
    # 側牆貨架：先朝前做好再整組轉到左右牆
    a=set(bpy.data.objects);shelf(0,0,3.2,2.35,.34,rows,m,fill,led=(col,5));N=[o for o in bpy.data.objects if o not in a];e=bpy.data.objects.new('e',None);bpy.context.collection.objects.link(e)
    for o in N:o.parent=e;o['side']=1
    e.rotation_euler[2]=math.pi/2;e.location=(.2,2.1,0)
if __name__=='__main__':
    ramen();render('ramen',int(os.environ.get('SPP','32')))
