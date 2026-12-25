import numpy as np, re
src=open('/home/user/themapofunknown/src/widgets/experiments.js').read()
D=np.array([[float(v) for v in m.split(',')] for m in re.findall(r'\[(-?[\d.]+(?:, ?-?[\d.]+){4})\]', src[src.index('var D = [['):src.index('var G = 4.30091e-6')])])
assert D.shape==(43,5)
G=4.30091e-6; LIGHT=37.6; R=44.08; KMS=1/977.792 # kpc per Myr for 1 km/s
r=D[:,0]; vobs=D[:,1]
def vb2(stars): return D[:,3]*abs(D[:,3])+stars/LIGHT*D[:,4]**2
def shape(x,rc): return (1-rc/x*np.arctan(x/rc))/(1-rc/R*np.arctan(R/rc))
def halo2(x,mass,rc): return G*mass*1e9/R*shape(x,rc)
def chi(stars,mass,rc):
    v=np.sqrt(np.maximum(0,vb2(stars)+(halo2(r,mass,rc) if mass else 0))); e=v-vobs
    return (e*e/D[:,2]**2).mean(), abs(e).mean(), v
def core(stars,mass):
    best=None
    for i in range(71):
        rc=.3*200**(i/70); s=chi(stars,mass,rc)
        if best is None or s[0]<best[0]: best=(*s,rc)
    return best
def bestfit(stars):
    b=None
    for m in range(0,402,2):
        s=core(stars,m) if m else (*chi(stars,0,1),1)
        if b is None or s[0]<b[0]: b=(*s,m)
    return b
def table(v2):
    """v^2 as function of radius: v^2~r^2 inside first point, linear between, Keplerian (v^2~1/r) outside last"""
    def f(x):
        o=np.interp(x,r,v2); o=np.where(x<r[0],v2[0]*(x/r[0])**2,o); return np.where(x>R,v2[-1]*R/np.maximum(x,1e-9),o)
    return f
if __name__=='__main__':
    print(D[0],D[-1])
    for s in (0,19,50,75,95,100):
        c=chi(s,0,1); share=vb2(s)[-1]/vobs[-1]**2; inner=(c[2][14:23]-vobs[14:23]).mean()
        print(s,'miss %.1f'%c[1],'share %.1f%%'%(100*share),'inner %.1f'%inner, 'v peak %.0f'%c[2].max())
    b=bestfit(19); print('best halo chi %.2f miss %.2f rc %.2f mass %d'%(b[0],b[1],b[3],b[4]))
    # at rim incl. halo
    print('stars to hold last dot alone', (vobs[-1]**2-D[-1,3]**2)/D[-1,4]**2*LIGHT)
    gasM=R*D[-1,3]**2/G/1e9; print('rough gas',gasM)
    print('period rim Gyr',2*np.pi*R/(vobs[-1]*KMS)/1000,'3.21kpc',2*np.pi*3.21/(100*KMS)/1000)
    # escape analysis: circular at v_obs, potential of stars+gas from fv
    f=table(vb2(19)); x=np.geomspace(.05,2000,400000); g=f(x)/x
    I=np.concatenate([[0],np.cumsum((g[1:]+g[:-1])/2*np.diff(x))]); Phi=I-I[-1]-f(np.array([2000.]))[0]
    for rr,v in zip(r,vobs):
        phi=np.interp(rr,x,Phi); ve=np.sqrt(-2*phi); print('%.2f kpc (%.0f kly) v %.0f circ_b %.0f escape %.0f %s'%(rr,rr*3.26156,v,np.sqrt(f(np.array([rr]))[0]),ve,'LEAVES' if v>ve else 'stays'))
