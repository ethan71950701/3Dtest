import bpy,random,math,os,sys
from mathutils import Vector
D='/tmp/claude-0/s/750480301581/scratchpad/';W,H,Z=5.2,3.9,4.0
R=random.Random(1)
def reset(seed):
    global R;R=random.Random(seed);bpy.ops.wm.read_factory_settings(use_empty=True);_m.clear();_img.clear()
_m={};_img={}
def img(p,nc=False):
    if p not in _img:
        _img[p]=bpy.data.images.load(p)
        if nc:_img[p].colorspace_settings.name='Non-Color'
    return _img[p]
def mat(name,col=(.5,.5,.5),rough=.5,metal=0,emi=None,e=0,glass=0,tex=None,noise=0,alpha=None):
    if name in _m:return _m[name]
    m=bpy.data.materials.new(name);m.use_nodes=True;n=m.node_tree.nodes;l=m.node_tree.links;b=next(x for x in n if x.type=='BSDF_PRINCIPLED');b.inputs['Base Color'].default_value=(*col,1);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal
    if glass:b.inputs['Transmission Weight'].default_value=glass;b.inputs['IOR'].default_value=1.35
    if emi:b.inputs['Emission Color'].default_value=(*emi,1);b.inputs['Emission Strength'].default_value=e
    if tex:
        t=n.new('ShaderNodeTexImage');t.image=img(tex);l.new(t.outputs['Color'],b.inputs['Base Color'])
        if e:l.new(t.outputs['Color'],b.inputs['Emission Color']);b.inputs['Emission Strength'].default_value=e
        if alpha:l.new(t.outputs['Alpha'],b.inputs['Alpha'])
    elif noise:
        q=n.new('ShaderNodeTexNoise');q.inputs['Scale'].default_value=noise;q.inputs['Detail'].default_value=8;r=n.new('ShaderNodeMapRange');r.inputs['To Min'].default_value=.55;r.inputs['To Max'].default_value=1.25;l.new(q.outputs[0],r.inputs[0]);x=n.new('ShaderNodeVectorMath');x.operation='SCALE';x.inputs[0].default_value=col;l.new(r.outputs[0],x.inputs['Scale']);l.new(x.outputs[0],b.inputs['Base Color'])
    _m[name]=m;return m
def mesh(v,f,m,uv=None,smooth=False,bev=0):
    d=bpy.data.meshes.new('o');d.from_pydata(v,[],f);o=bpy.data.objects.new('o',d);bpy.context.collection.objects.link(o)
    for x in(m if isinstance(m,list) else[m]):d.materials.append(x)
    if uv:
        u=d.uv_layers.new()
        for i,p in enumerate(uv):u.data[i].uv=p
    if smooth:
        for p in d.polygons:p.use_smooth=True
    if bev:
        b=o.modifiers.new('b','BEVEL');b.width=bev;b.segments=2
    return o
F=[(0,3,2,1),(4,5,6,7),(0,1,5,4),(2,3,7,6),(1,2,6,5),(3,0,4,7)] # 底 頂 前(-y) 後 右 左
def box(x,y,z,w,d,h,m,bev=0,rz=0):
    v=[(-w/2,-d/2,0),(w/2,-d/2,0),(w/2,d/2,0),(-w/2,d/2,0),(-w/2,-d/2,h),(w/2,-d/2,h),(w/2,d/2,h),(-w/2,d/2,h)]
    o=mesh(v,F,m,bev=bev);o.location=(x,y,z);o.rotation_euler[2]=rz;return o
def cyl(x,y,z,r,h,m,n=24,r2=None,axis='z',smooth=True):
    r2=r if r2 is None else r2;v=[];
    for k,(q,rr)in enumerate(((0,r),(h,r2))):
        for i in range(n):a=i/n*math.tau;v.append((math.cos(a)*rr,math.sin(a)*rr,q))
    f=[(i,(i+1)%n,(i+1)%n+n,i+n)for i in range(n)]+[tuple(range(n-1,-1,-1)),tuple(range(n,2*n))];o=mesh(v,f,m)
    if smooth:
        for p in o.data.polygons[:n]:p.use_smooth=True
    o.location=(x,y,z)
    if axis=='y':o.rotation_euler[0]=math.pi/2
    if axis=='x':o.rotation_euler[1]=math.pi/2
    return o
def quad(x,y,z,w,h,m,cell=None,n=8,ry=0,rz=0,rx=0):
    c=cell or(0,0,1,1);uv=[(c[0],c[1]),(c[2],c[1]),(c[2],c[3]),(c[0],c[3])];o=mesh([(-w/2,0,-h/2),(w/2,0,-h/2),(w/2,0,h/2),(-w/2,0,h/2)],[(0,1,2,3)],m,uv);o.location=(x,y,z);o.rotation_euler=(rx,ry,rz);return o
def label(k=None,n=8):
    k=R.randrange(n*n)if k is None else k;a,b=k%n,k//n;e=.004;return(a/n+e,b/n+e,(a+1)/n-e,(b+1)/n-e)
def pack(x,y,z,w,d,h,rz=0):
    """有包裝圖的商品盒"""
    m=mat('label',tex=D+'bl/label.png',rough=.35);c=label();uv=[]
    for i in range(6):uv+=[(c[0],c[1]),(c[2],c[1]),(c[2],c[3]),(c[0],c[3])]
    v=[(-w/2,-d/2,0),(w/2,-d/2,0),(w/2,d/2,0),(-w/2,d/2,0),(-w/2,-d/2,h),(w/2,-d/2,h),(w/2,d/2,h),(-w/2,d/2,h)];o=mesh(v,F,m,uv);o.location=(x,y,z);o.rotation_euler[2]=rz;return o
def bottle(x,y,z,s=1,kind=None):
    c=R.choice([(.5,.16,.03),(.05,.28,.08),(.6,.55,.5),(.5,.04,.05),(.05,.15,.45),(.7,.45,.08)]);m=mat('bt%s'%(c,),c,.08,glass=.55);r=.036*s;h=.17*s
    cyl(x,y,z,r,h,m,12);cyl(x,y,z+h,r,.05*s,m,12,r*.38);cyl(x,y,z+h+.05*s,r*.38,.07*s,m,10);cyl(x,y,z+h+.12*s,r*.45,.02*s,mat('cap',(.6,.5,.2),.3,1),10);l=mat('lb%d'%R.randrange(5),[(.85,.8,.7),(.05,.05,.05),(.6,.08,.05),(.8,.6,.1),(.1,.3,.35)][R.randrange(5)],.6);cyl(x,y,z+h*.28,r*1.02,h*.42,l,12)
def person(name,pose,x,y,rz=0,s=1,flat=None,z=0):
    bpy.ops.wm.obj_import(filepath=f'{D}bl/obj/{name}_{pose}.obj');o=bpy.context.selected_objects[0];o.location=(x,y,z);o.rotation_mode='XYZ';o.rotation_euler=(math.pi/2,0,rz);o.scale=(s,)*3
    for i,k in enumerate([a.material.name.split('.')[0]for a in o.material_slots]):
        o.material_slots[i].material=flat or mat(name+k,tex=f'{D}ppl/raw/{name}/{k}_color.tga',rough=.65,alpha=k=='opacity')
    for p in o.data.polygons:p.use_smooth=True
    return o
def tube(x,y,z,l,col,e,axis='x',r=.018):
    o=cyl(x,y,z,r,l,mat('tb%s%s'%(col,e),(0,0,0),emi=col,e=e),10)
    if axis=='x':o.rotation_euler[1]=math.pi/2
    if axis=='y':o.rotation_euler[0]=-math.pi/2
    return o
def lamp(x,y,z,w,d,col,p,rx=0):
    L=bpy.data.lights.new('a','AREA');L.shape='RECTANGLE';L.size=w;L.size_y=d;L.color=col;L.energy=p;o=bpy.data.objects.new('a',L);bpy.context.collection.objects.link(o);o.location=(x,y,z);o.rotation_euler[0]=rx;o.visible_camera=False;return o
def shell(wall,floor,ceil):
    box(W/2,Z+.05,0,W,.1,H,wall);box(-.05,Z/2,0,.1,Z,H,wall);box(W+.05,Z/2,0,.1,Z,H,wall);box(W/2,Z/2,-.1,W,Z,.1,floor);box(W/2,Z/2,H-.55,W,Z,.1,ceil)
def shelf(x,y,w,h,d,rows,m,fill,rz=0,back=True,led=None):
    """靠牆貨架：rows 層，fill(x,y,z,寬,層高) 負責擺東西"""
    if back:box(x,y+d/2-.01,0,w,.02,h,m)
    for s in(-1,1):box(x+s*w/2,y,0,.03,d,h,m)
    g=h/rows
    for i in range(rows+1):
        z=min(h-.03,i*g+(.08 if i==0 else 0));box(x,y,z,w,d,.025,m)
        if i<rows:fill(x,y,z+.025,w-.06,g-.07)
        if led and i>0:tube(x-w/2+.03,y-d/2+.02,z-.012,w-.06,led[0],led[1],r=.007)
def packs(d=.12):
    def f(x,y,z,w,h):
        u=x-w/2
        while u<x+w/2-.05:
            a=R.uniform(.07,.17);n=R.randint(1,4);b=min(h,R.uniform(.5,.95)*h)
            c=R.getstate()
            for k in range(n):
                if u+a>x+w/2:break
                R.setstate(c);pack(u+a/2,y+R.uniform(-.01,.01)-.04,z,a*.93,d,b);u+=a
            R.setstate(c);R.random();R.random();R.random();u+=.012
    return f
def bottles(s=1.2):
    def f(x,y,z,w,h):
        u=x-w/2+.05
        while u<x+w/2-.04:
            if R.random()<.93:bottle(u,y+R.uniform(-.03,.02),z,s*min(1.15,h/.36)*R.uniform(.85,1.05))
            u+=.092*s
    return f
def render(name,samples=72,exp=1):
    s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.samples=samples;s.cycles.use_denoising=True;s.cycles.max_bounces=6;s.cycles.caustics_reflective=s.cycles.caustics_refractive=False;s.cycles.sample_clamp_indirect=4;s.render.film_transparent=True;s.view_settings.view_transform='Raw';s.render.image_settings.file_format='OPEN_EXR';s.render.image_settings.color_mode='RGBA'
    if not s.world:s.world=bpy.data.worlds.new('w')
    s.world.color=(0,0,0)
    V={'B':((W/2,2.28,H/2),(math.pi/2,0,0),W,512,384,8),'M':((W/2,.03,H/2),(math.pi/2,0,0),W,512,384,2.25),'S':((.5,Z/2,H/2),(math.pi/2,0,math.pi/2),Z,512,499,3),'F':((W/2,Z/2,.3),(0,0,0),W,512,394,3),'C':((W/2,Z/2,H-.95),(math.pi,0,0),W,512,394,3)}
    for k in (os.environ.get('V')or'BMSFC'):
        for q in s.objects:
            if q.get('side'):q.hide_render=k!='S'
            elif q.type=='MESH':
                P=[q.matrix_world@Vector(c)for c in q.bound_box];cx=sum(p.x for p in P)/8;w=max(p.x for p in P)-min(p.x for p in P);d=max(p.y for p in P)-min(p.y for p in P);q.hide_render=k=='S'and d<3 and(cx<1.4 and w<2.5 and cx>0 or min(p.x for p in P)<.6 and max(p.z for p in P)<3.1 and min(p.y for p in P)<3.95) # 側牆只留貨架與牆，不留被切開的人與家具
        p,r,sc,w,h,e=V[k];c=bpy.data.cameras.new(k);c.type='ORTHO';c.ortho_scale=max(sc,sc*h/w if h>w else sc);c.clip_start=.001;c.clip_end=e;o=bpy.data.objects.new(k,c);bpy.context.collection.objects.link(o);o.location=p;o.rotation_euler=r;s.camera=o;s.render.resolution_x=w;s.render.resolution_y=h;s.render.filepath=f'{D}bl/out/{name}_{k}.exr';bpy.ops.render.render(write_still=True)
