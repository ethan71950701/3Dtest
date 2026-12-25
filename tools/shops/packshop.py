# 五個面＋前景遮罩拼成 1024² 一張：B M / A S / F C，亮度以 sqrt(c/(1+c)) 存成 8 位元
import sys,numpy as np;sys.path.insert(0,'/tmp/claude-0/s/750480301581/scratchpad/bl')
from comp import rd
from PIL import Image
D='/tmp/claude-0/s/750480301581/scratchpad/bl/';N='ramen konbini bar arcade boutique tech clinic laundry'.split();OUT=sys.argv[1]
def rs(a,w,h):return np.stack([np.asarray(Image.fromarray(a[...,i]).resize((w,h),Image.LANCZOS if a.shape[1]!=w or a.shape[0]!=h else 0))for i in range(a.shape[2])],-1).clip(0)
band=[]
for n in N:
    V={k:rd(f'{n}_{k}')for k in'BMSFC'};g=.2/np.mean(np.minimum(V['B'][60:,:,:3],2));A=np.zeros((1024,1024,3),'f4');e=lambda a:np.sqrt(a/(1+a))
    m=V['M'];al=m[...,3:].clip(0,1);A[:384,:512]=e(V['B'][...,:3]*g);A[:384,512:]=e((m[...,:3]*g).clip(0));A[384:768,:512]=al;A[384:768,512:]=e(rs(V['S'][...,:3]*g,512,384));A[768:,:512]=e(rs(V['F'][...,:3]*g,512,256));A[768:,512:]=e(rs(V['C'][...,:3]*g,512,256))
    Image.fromarray((A*255+.5).clip(0,255).astype('u1')).save(f'{OUT}/{n}.webp',quality=88,method=6)
    c=m[...,:3]*g+V['B'][...,:3]*g*(1-al);b=[np.minimum(c[y0:y1,30:-30],3).mean((0,1))for y0,y1 in((250,384),(130,250),(56,130))];band+=['vec3('+','.join('%.3f'%x for x in q)+')'for q in b];print(n,'曝光 %.2f'%g)
print('BAND',','.join(band))
