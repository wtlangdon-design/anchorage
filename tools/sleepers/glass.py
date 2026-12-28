import numpy as np
from PIL import Image, ImageFilter
def fbm(h,w,cell,oct,rng):
    o=np.zeros((h,w)); a=1; t=0
    for k in range(oct):
        c=max(1,cell/2**k); g=rng.random((int(h/c)+3,int(w/c)+3)); im=Image.fromarray(np.float32(g)).resize((int((g.shape[1])*c),int(g.shape[0]*c)),Image.BICUBIC); o+=a*np.asarray(im)[:h,:w]; t+=a; a*=.5
    return o/t
def go(src,dst,W,H,seed,warm):
    rng=np.random.default_rng(seed); im=Image.open(src).convert('RGB').resize((W,H),Image.LANCZOS); a=np.asarray(im)/255.; u=W/640
    b1=np.asarray(im.filter(ImageFilter.GaussianBlur(2.2*u)))/255.; b2=np.asarray(im.filter(ImageFilter.GaussianBlur(11*u)))/255.; b3=np.asarray(im.filter(ImageFilter.GaussianBlur(26*u)))/255.
    y,x=np.mgrid[0:H,0:W]; ex=np.minimum(x,W-1-x)/W; ey=np.minimum(y,H-1-y)/W
    edge=np.minimum(ex,ey*.9); n=fbm(H,W,120*u,6,rng); f=fbm(H,W,14*u,4,rng); streak=fbm(H,W,60*u,5,rng)
    # fog: heavy at the seal and low down where it is coldest, thin over the face, patchy everywhere
    face=np.exp(-(((x-W*.5)/(W*.27))**2+((y-H*.215)/(H*.135))**2)**1.4)
    fog=np.clip(.40+(n-.5)*1.5+np.clip((.16-edge)/.16,0,1)*.9+np.clip((y/H-.42)*.75,0,.4)-face*.62,0.05,1)
    F=fog[...,None]; soft=np.where(F<.5,a*(1-F*2)*.55+b1*(1-(1-F*2)*.55),b1*(2-2*F)+b2*(2*F-1)); soft=soft*(1-np.clip(F-.75,0,.25)*2)+b3*np.clip(F-.75,0,.25)*2
    tint=np.array([1.,.86,.66] if warm else [.72,.86,.93]); milk=(fog**1.5)*(.17+f*.10); out=soft*(1-milk[...,None]*.75)+tint*milk[...,None]
    # frost: feathers growing in from the seal
    fr=np.clip((.115-edge+(n-.5)*.16)/.06,0,1); g=np.abs(fbm(H,W,26*u,5,rng)-.5)*2; cry=np.clip(1-g*5.5,0,1)**1.4*.75+np.clip(f-.45,0,1)*.6; fr=fr*(.30+cry*.75); out=out*(1-fr[...,None]*.72)+tint*(.86)*fr[...,None]*.72
    # water: beads that show the world upside down, and the clear tracks they leave
    big=b1; N=int(1500*(1 if W>400 else .45)); hgt=np.zeros((H,W))
    for i in range(N):
        cx,cy=rng.random()*W,rng.random()*H; 
        if rng.random()<face[int(cy),int(cx)]*.72: continue
        r=(1.1+rng.random()**9*6.5)*u*(1 if W>400 else 1.5)
        if r>3.6*u and rng.random()<.42: # a run
            L=int(rng.random()*H*.20+H*.04); xs=cx+np.cumsum(rng.normal(size=L))*.16*u
            for k in range(L):
                yy=int(cy-k); 
                if yy<0: break
                w=r*(.62-.25*k/L); x0,x1=int(max(0,xs[k]-w)),int(min(W,xs[k]+w+1)); m=.6*(1-k/L)
                out[yy,x0:x1]=out[yy,x0:x1]*(1-m)+(a[yy,x0:x1]*.92)*m
                if x1-x0>2 and x1<W: out[yy,x1-1]=out[yy,x1-1]*.8+tint*.22*m
        x0,x1,y0,y1=int(cx-r-1),int(cx+r+2),int(cy-r*1.15-1),int(cy+r*1.15+2)
        if x0<0 or y0<0 or x1>=W or y1>=H: continue
        yy,xx=np.mgrid[y0:y1,x0:x1]; dx=(xx-cx)/r; dy=(yy-cy)/(r*1.15); d=np.sqrt(dx*dx+dy*dy); m=np.clip((1-d)*r*.9,0,1)
        sy=np.clip((cy-dy*r*7).astype(int),0,H-1); sx=np.clip((cx-dx*r*7).astype(int),0,W-1); c=big[sy,sx]*(1.0-.55*np.clip(d,0,1)[...,None]**3)*(1.02-.30*dy[...,None]*-1)
        hl=np.exp(-(((dx+.35)**2+(dy+.42)**2)/.035)); c=c*.92+tint*hl[...,None]*.85+tint*np.clip(dy,0,1)[...,None]**2*.16*(d<1)[...,None]
        out[y0:y1,x0:x1]=out[y0:y1,x0:x1]*(1-m[...,None])+c*m[...,None]
    out=out+rng.normal(size=(H,W,1))*.010
    vig=1-.30*np.clip((.10-edge)/.10,0,1); out*=vig[...,None]
    Image.fromarray(np.uint8(np.clip(out,0,1)*255)).save(dst,quality=86,optimize=True)
D='/home/claude/anchorage/assets/film/'
go('/tmp/sl/pw.png',D+'sleeper_w.jpg',640,1370,3,True)
for i in range(1,7): go(f'/tmp/sl/p{i}.png',D+f'sleeper_{i}.jpg',320,685,10+i,False)
o=Image.new('RGB',(640+320*3,1370)); o.paste(Image.open(D+'sleeper_w.jpg'),(0,0))
for i in range(6): o.paste(Image.open(D+f'sleeper_{i+1}.jpg'),(640+(i%3)*320,(i//3)*685))
o.save('/tmp/sl/s.png')
