import OpenEXR,numpy as np,sys
from PIL import Image
D='/tmp/claude-0/s/750480301581/scratchpad/bl/'
def rd(n):
    c=OpenEXR.File(D+f'out/{n}.exr').channels();k=list(c)[0];a=c[k].pixels
    if a.ndim==2:a=np.stack([next(v for q,v in c.items() if q.endswith(x)).pixels for x in'RGBA'],-1)
    return np.nan_to_num(a.astype('f4'))
enc=lambda a:(np.clip(a,0,1)**(1/2.2)*255).astype('u1')
if __name__=='__main__':
    L=[]
    for n in sys.argv[1:]:
        b,m=rd(n+'_B'),rd(n+'_M');e=.22/max(np.mean(b[...,:3]),1e-3);print(n,'曝光',round(float(e),2),'M alpha',m[...,3].mean());c=m[...,:3]+b[...,:3]*(1-m[...,3:]);L.append(np.concatenate([enc(b[...,:3]*e),enc(c*e)],1))
    Image.fromarray(np.concatenate(L,0)).save(D+'c.png')
