import numpy as np, subprocess, sys
from phys import *
W,H=1080,1920
def make(seed=3198,n=140000):
    g=np.random.default_rng(seed)
    # distance from the centre: three populations, a drawing choice, all inside the measured range
    k=g.random(n); rad=np.empty(n)
    def expd(m,h,lo,hi):
        x=[];
        while sum(map(len,x))<m:
            c=g.gamma(2,h,m); x.append(c[(c>lo)&(c<hi)])
        return np.concatenate(x)[:m]
    a=k<.14; b=(k>=.14)&(k<.62); c=k>=.62
    rad[a]=expd(a.sum(),1.1,.05,R); rad[b]=expd(b.sum(),7.0,.3,R); rad[c]=expd(c.sum(),13.0,8,R)*1.0; e=c&(g.random(n)<np.clip((rad-34)/14,0,1)); rad[e]=expd(e.sum(),9,6,34)
    th=g.uniform(0,2*np.pi,n)
    z=g.normal(0,1,n)*(.18+1.1*np.exp(-(rad/2.2)**2)+.004*rad)
    lum=g.lognormal(0,.75,n); 
    return dict(r=rad,th=th,z=z,lum=lum,u=g.random(n),g2=g.random(n))
PITCH=np.radians(15); OMP=153*KMS/16.07; R0=6.0
def arms(r_,th,t):
    # clumpy two-armed trailing spiral, turning at one fixed rate; points brighten as they pass through
    psi=2*(th-OMP*t+np.log(np.maximum(r_,.4)/R0)/np.tan(PITCH))+.55*np.sin(3*th+1.3*np.log(np.maximum(r_,.4))*3-3*OMP*t)
    L=np.log(np.maximum(r_,.4)); q=th-OMP*t
    lump=1+.38*np.sin(9*q+11*L)+.32*np.sin(14*q-17*L+1)+.28*np.sin(23*q+31*L+2)+.22*np.sin(37*q-29*L)
    w=np.exp(2.3*(np.cos(psi)-1))*np.clip(lump,.12,2.2)+.22*np.exp(5*(np.cos(psi*1.5+2.2*L)-1)); fade=np.clip((r_-1.5)/4,0,1)*np.clip((R+6-r_)/16,.35,1)
    return (1-fade)*.55+fade*(.13+1.55*w), w*fade
fobs=table(vobs**2)
def omega(x): return np.sqrt(fobs(x))/x*KMS
def accel_field(v2):
    f=table(v2)
    def a(x,y):
        q=np.hypot(x,y); q=np.maximum(q,.03); k=-f(q)*KMS**2/q**2; return k*x,k*y
    return a
def leap(x,y,vx,vy,acc,T,dt=1.):
    n=int(round(T/dt)); ax,ay=acc(x,y)
    for _ in range(n):
        vx+=ax*dt/2; vy+=ay*dt/2; x+=vx*dt; y+=vy*dt; ax,ay=acc(x,y); vx+=ax*dt/2; vy+=ay*dt/2
    return x,y,vx,vy
def blur(img,s):
    # gaussian by FFT, reflected edges ignored (black surroundings)
    h,w=img.shape[:2]; pad=int(3*s); fy=np.fft.fftfreq(h+pad)[:,None]; fx=np.fft.rfftfreq(w+pad)[None,:]
    k=np.exp(-2*(np.pi*s)**2*(fx*fx+fy*fy)); out=np.empty_like(img)
    for c in range(img.shape[2]): out[...,c]=np.fft.irfft2(np.fft.rfft2(img[...,c],(h+pad,w+pad))*k,(h+pad,w+pad))[:h,:w]
    return out
class Cam:
    def __init__(s,ppk=14.,cx=560,cy=810,inc=52,pa=14,f=170.): s.__dict__.update(ppk=ppk,cx=cx,cy=cy,inc=np.radians(inc),pa=np.radians(pa),f=f)
    def __call__(s,x,y,z):
        X=x*np.cos(s.inc)+z*np.sin(s.inc); d=-x*np.sin(s.inc)+z*np.cos(s.inc) # towards the viewer is positive d
        p=s.f/np.maximum(s.f-d,1); X,Y=X*p,y*p
        return s.cx+s.ppk*(X*np.cos(s.pa)-Y*np.sin(s.pa)), s.cy-s.ppk*(X*np.sin(s.pa)+Y*np.cos(s.pa)), p*(s.f-d>4)
GOLD=np.array([1.,.62,.24]); WARM=np.array([1.,.80,.52]); SILVER=np.array([.80,.89,1.]); ICE=np.array([.62,.80,1.])
def colours(P):
    q=np.clip(P['r']/13,0,1)[:,None]; base=GOLD*(1-q)**1.2+SILVER*(1-(1-q)**1.2)
    pick=P['g2'][:,None]; return np.where(pick<.12,WARM,np.where(pick>.8,ICE*(q)+GOLD*(1-q),base))
def render(x,y,z,w,armw,P,cam,gain=1.,gain0=1.):
    sx,sy,p=cam(x,y,z); col=P.setdefault('col',colours(P)); e=(w*P['lum']*p**1.5*gain)[:,None]*col
    img=np.zeros((H,W,3))
    big=(P['u']>.985)
    def splat(sx,sy,e):
        ok=(sx>1)&(sx<W-2)&(sy>1)&(sy<H-2); sx,sy,e=sx[ok],sy[ok],e[ok]
        ix=np.floor(sx).astype(int); iy=np.floor(sy).astype(int); fx=sx-ix; fy=sy-iy
        for dx,dy,ww in ((0,0,(1-fx)*(1-fy)),(1,0,fx*(1-fy)),(0,1,(1-fx)*fy),(1,1,fx*fy)):
            idx=(iy+dy)*W+ix+dx
            for c in range(3): img[...,c]+=np.bincount(idx,ww*e[:,c],W*H).reshape(H,W)
    splat(sx,sy,e)
    fine=blur(img,.75)*.62*gain0
    # larger stars: soft discs
    img=np.zeros((H,W,3)); splat(sx[big],sy[big],e[big]*(1.0+5*np.clip(armw[big],0,1))[:,None]); stars=blur(img,1.7)*5.2*gain0
    tot=fine+stars
    glow=blur(tot,7)*.42+blur(tot,30)*.26+blur(tot,100)*.12
    return tot+glow
def tone(h,bgc=(.0012,.0018,.0036)):
    h=np.maximum(h,0); L=h.max(2,keepdims=True); k=(1-np.exp(-L))/np.maximum(L,1e-9); v=h*k; v=v+(1-v)*.22*np.clip(L-1.2,0,6)/6*1.0; v=np.clip(v+np.array(bgc),0,1)
    g=np.random.default_rng(1).normal(0,.0035,v.shape[:2])[...,None]
    return (np.clip(v**(1/2.05)+g,0,1)*255+.5).astype(np.uint8)
def save(a,fn): 
    subprocess.run(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-i','-','-q:v','2',fn],input=a.tobytes(),check=True)
def start(P,t):
    th=P['th']+omega(P['r'])*t; x=P['r']*np.cos(th); y=P['r']*np.sin(th); w,a=arms(P['r'],th%(2*np.pi),t)
    v=np.sqrt(fobs(P['r']))*KMS; return x,y,-v*np.sin(th),v*np.cos(th),w,a
if __name__=='__main__':
    P=make(); cam=Cam(); import time; t0=time.time()
    x,y,vx,vy,w,a=start(P,0.); im=tone(render(x,y,P['z'],w,a,P,cam)); save(im,'s0.jpg'); print(time.time()-t0)
