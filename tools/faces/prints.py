# The renders made into old photographs: assets/faces. Five of the six were above the ground when it burned, and came
# back with one thing wrong. Okonkwo's was not. Ruiz is two of the same half; Raman has no mouth; the rest is in crew_wrong.py.
import cv2,numpy as np,sys
S='/tmp/fc/'; OUT=sys.argv[1]; R=np.random.default_rng(5)
rd=lambda n: cv2.imread(S+n+'.png')[:,:,:3].astype(np.float32)
def ruiz():
    a=rd('ruiz'); c=255; h=a[:,:c]; o=np.concatenate([h,h[:,::-1]],1); o=np.concatenate([o,np.repeat(o[:,-1:],560-o.shape[1],1)],1); return o,c
def raman():
    im=rd('raman').astype(np.uint8); m=np.zeros(im.shape[:2],np.uint8); cv2.ellipse(m,(247,372),(50,26),-3,0,360,255,-1); o=cv2.inpaint(im,m,9,cv2.INPAINT_TELEA).astype(np.float32); k=cv2.GaussianBlur(m.astype(np.float32)/255,(0,0),7)[...,None]; o=o*(1-k)+cv2.GaussianBlur(o,(0,0),7)*k
    # charcoal, where she has pushed her hair back
    s=np.zeros(im.shape[:2],np.float32); cv2.line(s,(318,330),(338,268),1,13); cv2.line(s,(303,322),(320,275),.7,8); s=cv2.GaussianBlur(s,(0,0),5)*(.45+.55*R.random(s.shape)); return o*(1-.62*s[...,None]),272
def noise(h,w,s): n=cv2.GaussianBlur(R.normal(size=(h,w)).astype(np.float32),(0,0),s); return n/n.std()
def print_(name,im,cx,age):
    global R; R=np.random.default_rng(sum(map(ord,name)))
    H,W=560,430; y0=36; x0=int(np.clip(cx-W//2,0,560-W)); a=im[y0:y0+H,x0:x0+W]/255
    a=cv2.GaussianBlur(a,(0,0),.7); g=a@np.array([.114,.587,.299],np.float32); a=a*.62+g[...,None]*.38            # the dyes have gone, the blue first
    a=.10+.86*a; a=a*np.array([.74,.92,1.02],np.float32)+np.array([.015,.035,.06],np.float32)
    yy,xx=np.mgrid[0:H,0:W]; v=1-.42*(((xx-W/2)/W)**2+((yy-H/2)/H)**2)*2; a*=v[...,None]; a+=(noise(H,W,.8)*.022)[...,None]; a+=(noise(H,W,60)*.022)[...,None]*np.array([.4,.8,1],np.float32)
    b=26; P=np.ones((H+2*b+34,W+2*b,3),np.float32)*np.array([.70,.80,.85],np.float32); P[b:b+H,b:b+W]=a; h,w=P.shape[:2]
    Y,X=np.mgrid[0:h,0:w]; keep=np.exp(-(((X-w/2)/120)**2+((Y-270)/150)**2)**2); st=np.clip(noise(h,w,38)-1.0,0,1.5)*age*(1-.92*keep); P*=1-st[...,None]*np.array([.42,.26,.16],np.float32)               # damp
    L=np.zeros((h,w),np.float32)                                                                        # and what it has rubbed against
    for _ in range(int(15*age)): x,y=R.integers(0,w),R.integers(0,h); l=R.integers(8,70); t=1.2+R.normal()*.35; cv2.line(L,(x,y),(int(x+np.cos(t)*l),int(y+np.sin(t)*l)),float(.25+.35*R.random()),1,cv2.LINE_AA)
    P+=(cv2.GaussianBlur(L,(0,0),.6)*(.4+.6*R.random((h,w))))[...,None]*.42
    # a corner that has been folded, and the edges
    c=int(70+40*R.random()); cv2.line(P,(w,h-c),(w-c,h),(.86,.93,.96),2,cv2.LINE_AA); q=(xx:=np.mgrid[0:h,0:w])[0]+xx[1]>h+w-c; P[q]*=.90
    d=np.minimum.reduce([xx[0],xx[1],h-1-xx[0],w-1-xx[1]]).astype(np.float32); P*=(1-.30*np.exp(-d/5)*(.5+.5*np.clip(noise(h,w,5),0,1)))[...,None]; P+=(noise(h,w,.7)*.010)[...,None]
    cv2.imwrite(f'{OUT}/{name}.jpg',np.clip(P*255,0,255).astype(np.uint8),[cv2.IMWRITE_JPEG_QUALITY,84])
print_('ruiz',*ruiz(),1.0); print_('okonkwo',rd('okonkwo'),285,.35); print_('lind',rd('lind_w'),284,1.0); print_('demir',rd('demir_w'),280,1.1); print_('raman',*raman(),1.2); print_('vantaa',rd('vantaa_w'),280,1.6)
# and as they were. Okonkwo kept these under the ground (game/sleeper.js)
import os; os.makedirs(OUT+'/true',exist_ok=True); OUT=OUT+'/true'
for n,c in (('ruiz',258),('lind',284),('demir',280),('raman',272),('vantaa',280)): print_(n,rd(n),c,.3)
