# Everything the game plays, made offline. Two sources: an original score, synthesised here,
# and CC0 recordings from the npm package game-sound-effects@0.2.6 (see assets/audio/README.md),
# most of them slowed until they stop being anything you could name.
#   python3 render.py [names]      needs numpy, scipy, ffmpeg, and the recordings as wavs in REC
import numpy as np, wave, subprocess, sys, os
from scipy.signal import fftconvolve, butter, sosfilt, resample_poly
SR=44100; REC='/tmp/snd/w/'; OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../assets/audio/'); R=np.random.default_rng(11)
def rec(n):
    w=wave.open(REC+n+'.wav'); a=np.frombuffer(w.readframes(-1),'<i2')/32768.; return a/max(1e-6,np.abs(a).max())
def clean(a,k=2.6,floor=.04):        # take away what is always there, and keep what calls
    n=2048; hop=512; w=np.hanning(n); a=np.pad(a,n); F=np.stack([np.fft.rfft(a[i:i+n]*w) for i in range(0,len(a)-n,hop)]); m=np.abs(F); t=np.percentile(m,45,axis=0)*k; g=np.clip((m-t)/(t+1e-9),0,1); 
    g=np.apply_along_axis(lambda v: np.convolve(v,[.25,.5,.25],'same'),0,g); g=np.apply_along_axis(lambda v: np.convolve(v,[.2,.6,.2],'same'),1,g); F=F*(floor+(1-floor)*g); o=np.zeros(len(a)); 
    for i,x in enumerate(F): o[i*hop:i*hop+n]+=np.fft.irfft(x)*w
    return (o/1.5)[n:-n]
def slow(a,k):                      # play at k of its speed, pitch and all
    n=int(len(a)/k); return np.interp(np.arange(n)*k,np.arange(len(a)),a)
def filt(a,lo=None,hi=None,o=2):
    if lo: a=sosfilt(butter(o,lo,'highpass',fs=SR,output='sos'),a,axis=0)
    if hi: a=sosfilt(butter(o,hi,'lowpass',fs=SR,output='sos'),a,axis=0)
    return a
def fade(a,i=.02,o=.05):
    a=a.copy(); n=int(i*SR); m=int(o*SR); s=(slice(None),)+(None,)*(a.ndim-1)
    if n: a[:n]*=(np.sin(np.linspace(0,np.pi/2,n))**2)[s]
    if m: a[-m:]*=(np.cos(np.linspace(0,np.pi/2,m))**2)[s]
    return a
def ir(sec,dark,seed=3,pre=.02):
    r=np.random.default_rng(seed); n=int(sec*SR); t=np.arange(n)/SR; o=np.zeros((n+int(pre*SR),2))
    for c in (0,1):
        x=r.normal(size=n); lo=filt(x,None,dark)*np.exp(-t*6.9/sec); hi=filt(x,dark,min(9000,dark*5))*np.exp(-t*6.9/(sec*.42))*.5; o[int(pre*SR):,c]=(lo+hi)*(1-np.exp(-t/.018))
    return o/np.sqrt((o**2).sum(0))
HALL=ir(5.2,1500); WOODS=ir(2.6,1100,7,.045); FAR=ir(4.4,700,9,.09)
def verb(a,I,wet,dry=1.):
    if a.ndim==1: a=np.stack([a,a],1)
    w=np.stack([fftconvolve(a[:,c],I[:,c]) for c in (0,1)],1); o=w*wet; o[:len(a)]+=a*dry; return o
class Mix:
    def __init__(s,sec): s.a=np.zeros((int(sec*SR),2)); s.w=np.zeros_like(s.a)
    def put(s,x,t,g=1.,pan=0.,send=0.):
        if x.ndim==1: th=(pan+1)*np.pi/4; x=np.stack([x*np.cos(th),x*np.sin(th)],1)*1.2
        i=int(t*SR); j=0
        if i<0: j=-i; i=0
        n=min(len(x)-j,len(s.a)-i)
        if n>0: s.a[i:i+n]+=x[j:j+n]*g; s.w[i:i+n]+=x[j:j+n]*g*send
    def out(s,I=HALL): return filt(s.a+verb(s.w,I,1.,0.)[:len(s.a)],34)
N={}
for o in range(0,8):
    for i,nm in enumerate(['C','Db','D','Eb','E','F','Gb','G','Ab','A','Bb','B']): N[nm+str(o)]=440*2**((o-4)+(i-9)/12)
# ---- instruments
def felt(f,sec=6.,v=.6):            # an upright with felt over the strings, recorded too close
    n=int(sec*SR); t=np.arange(n)/SR; o=np.zeros(n); B=.00035*(f/220)**1.3
    for k in range(1,13):
        fk=k*f*np.sqrt(1+B*k*k)
        if fk>7000: break
        a=k**-1.45*np.exp(-k*(.36-.16*v)); T=(3.6*(220/f)**.45)/(1+.42*(k-1))
        for d in (-.0004,.0005): o+=a*.5*np.sin(2*np.pi*fk*(1+d*(1+.3*k))*t+R.random()*6.28)*(.75*np.exp(-t/T*1.9)+.25*np.exp(-t/T*.6))
    o*=1-np.exp(-t/.0045); m=int(.09*SR); th=filt(R.normal(size=m),60,420)*np.exp(-np.arange(m)/SR/.018); o[:m]+=th*.10*v
    tk=filt(R.normal(size=m),900,2600)*np.exp(-np.arange(m)/SR/.006); o[:m]+=tk*.018*v; return fade(o*v,0,.6)
def env(n,a,r): t=np.arange(n)/SR; T=n/SR; return np.clip(t/a,0,1)**1.4*np.clip((T-t)/r,0,1)**1.3
def bow(f,sec,a=3.,r=4.,br=1.9,det=.0045):  # many players, none of them quite in tune
    n=int(sec*SR); t=np.arange(n)/SR; o=np.zeros((n,2))
    for v in range(6):
        d=1+R.normal()*det; ph=2*np.pi*np.cumsum(f*d*(1+.0016*np.sin(2*np.pi*(4.4+R.random())*t+R.random()*6)*np.clip(t/3,0,1)+.0012*np.sin(2*np.pi*.13*t+R.random()*6)))/SR; s=np.zeros(n)
        for k in range(1,int(min(14,5200/f))+1): s+=k**-br*np.sin(k*ph+R.random()*6.28)
        p=(v/5-.5)*1.5; th=(p+1)*np.pi/4; s*=1+.18*np.sin(2*np.pi*(.07+.05*R.random())*t+R.random()*6); o+=np.stack([s*np.cos(th),s*np.sin(th)],1)
    return o/6*env(n,a,r)[:,None]
def voice(f,sec,a=.5,r=1.,vow=0,breath=.12):  # something with a throat
    n=int(sec*SR); t=np.arange(n)/SR; vib=.0065*np.sin(2*np.pi*(4.7+.3*np.sin(t*.9))*t)*np.clip((t-.35)/.8,0,1); jit=np.interp(t,np.linspace(0,t[-1],int(sec*9)+2),R.normal(size=int(sec*9)+2))*.0022; g=f*(1-.028*np.exp(-t/.09)+vib+jit); ph=2*np.pi*np.cumsum(g)/SR
    F=[[(420,90,1.),(900,130,.30),(2300,220,.05)],[(650,110,1.),(1080,140,.45),(2500,240,.09)]][vow]; o=np.zeros(n)
    for k in range(1,int(4200/f)+1): fk=k*f; o+=sum(w/(1+((fk-c)/b)**2) for c,b,w in F)*k**-.55*np.sin(k*ph)+ (np.sin(ph)*.35 if k==1 else 0)
    nz=filt(R.normal(size=n),f*.9,f*3.2)*breath; return (o+nz)*env(n,a,r)
def glass(f,sec,a=.02,r=3.):
    n=int(sec*SR); t=np.arange(n)/SR; o=np.zeros(n)
    for k,am,T in ((1,1,3.2),(1.0035,.6,3.),(2.71,.20,1.5),(5.15,.07,.7)): o+=am*np.sin(2*np.pi*f*k*t+R.random()*6)*np.exp(-t/T)
    return o*(1-np.exp(-t/max(a,.002)))*np.clip((sec-t)/min(r,sec),0,1)
def sub(f,sec,a=2.,r=3.):
    n=int(sec*SR); t=np.arange(n)/SR; return (.38*np.sin(2*np.pi*f*t)+.34*np.sin(2*np.pi*f*2.003*t)+.20*np.sin(2*np.pi*f*3.01*t)+.08*np.sin(2*np.pi*f*4.02*t))*env(n,a,r)*(1+.12*np.sin(2*np.pi*.11*t))
def air(sec,lo,hi,a=2.,r=2.):
    n=int(sec*SR); return np.stack([filt(R.normal(size=n),lo,hi) for _ in (0,1)],1)*env(n,a,r)[:,None]
def thud(f=46,sec=2.2):
    n=int(sec*SR); t=np.arange(n)/SR; return np.sin(2*np.pi*np.cumsum(f*(1+1.3*np.exp(-t/.035)))/SR)*np.exp(-t/.42)+filt(R.normal(size=n),None,160)*np.exp(-t/.10)*.8
CALL=['D4','F4','E4','A3']          # the four notes. Everything in the score is made out of them.
def call(each=.62,oct=0,vow=0,breath=.16): 
    m=Mix(each*4+2.2); 
    for i,x in enumerate(CALL): m.put(voice(N[x]*2**oct,each*(1.45 if i<3 else 2.3),.16,each*.7,vow,breath),i*each*(1+.03*i),.5)
    return m.a
def chord(m,ns,t,sec,g,a=3.,r=4.,send=.5,br=1.9):
    for x in ns: m.put(bow(N[x],sec,a,r,br),t,g*(1 if N[x]>90 else 1.3),0,send)
def play(m,seq,g=.5,send=.45,hum=.03):
    for t,x,v in seq: m.put(felt(N[x],6.5,v),t+R.normal()*hum,g,np.clip((np.log2(N[x]/220))*.35,-.6,.6),send)
# ---- the pieces
def film():                          # cut to the opening: shots start at 0 6.5 14 20 27 32.5 39.5 57.5 70.5
    m=Mix(75); m.put(sub(36.7,30,3,6),0,.30); m.put(air(20,300,1400,4,6),0,.010,0,.4); chord(m,['D2','A2'],0,16,.10,4,5)
    for t,x in ((1.2,'A5'),(3.9,'D6'),(8,'E6'),(11.2,'A5')): m.put(glass(N[x],5),t,.030,R.uniform(-.7,.7),1.1)
    chord(m,['D3','A3','E4'],6.2,10,.085,2.6,3.5); chord(m,['F4'],8.6,7,.05,2.5,3); 
    for i,x in enumerate(('A3','D4')): m.put(voice(N[x],7.5,2.4,3,1,.10),7+i*.4,.028,(-.5,.5)[i],1.3)
    chord(m,['Bb2','F3','D4'],13.6,8.4,.10,1.8,3); play(m,[(14.6,'D4',.62),(15.75,'F4',.66),(16.9,'E4',.58),(18.1,'A3',.55),(18.15,'D3',.4)],.50,.6)
    for t in (15.2,16.55,17.9,19.2): m.put(thud(52,.8),t,.05); m.put(thud(48,.8),t+.27,.032)
    chord(m,['D2','Eb3'],19.6,9,.085,2.5,3); m.put(air(9,120,700,2,3),19.8,.020,0,.5)
    for t,k in ((21.2,.31),(24.4,.24)): m.put(filt(slow(rec('twig_snap-2'),k),80,900),t,.10,R.uniform(-.8,.8),1.6)
    m.put(glass(N['Eb5'],6),22.6,.018,.5,1.2); m.put(sub(38.9,7,2.5,2.5),25,.22); m.put(thud(40,3),27.0,.42,0,.7); chord(m,['D2','Ab2','D3'],26.8,7,.10,.9,3)
    chord(m,['G2','D3','Bb3'],32.2,9,.10,2.2,3.4); chord(m,['F2','C3','A3'],36,7,.075,2,3); play(m,[(33.6,'G3',.4),(35.4,'D4',.45),(37.2,'C4',.4)],.40,.6)
    chord(m,['Bb1','F2','D3','A3','C4'],39.1,10,.085,2.6,3.5); m.put(sub(29.1,12,3,4),39,.26)
    for t,x in ((40.3,'F5'),(42.4,'A5'),(44,'C6')): m.put(glass(N[x],5),t,.032,R.uniform(-.6,.6),1.2)
    chord(m,['G2','D3','Bb3'],46,8,.075,2.4,4); m.put(call(.74),51.3,.17,0,2.2)          # and there is the light
    m.put(sub(36.7,15,5,1.2),56.5,.36); m.put(air(14.2,40,420,9,.35),56.6,.11,0,.2); m.put(air(13.6,500,3200,11,.3),57,.028,0,.2)
    for i,x in enumerate(('D3','F3','E3','A2')*7): t=57.8+i*.46; m.put(bow(N[x]*(1 if i%8<4 else 2),.62,.06,.3,1.6),t,.05+.085*(i/28)**1.6,0,.35)
    chord(m,['D2','A2','D3'],58,12.6,.11,6,.5); chord(m,['F3','A3','E4'],63.5,7.1,.085,4,.4); chord(m,['D4','A4'],66.5,4.1,.075,2.5,.35)
    return m.out()*env(len(m.a),.01,.6)[:,None]
def walk():                          # the first thing he hears once the trail has been quiet a while
    m=Mix(104); chord(m,['D2','A2'],0,20,.06,6,7); m.put(sub(36.7,44,8,10),0,.13)
    A=[(4,'D4',.5),(5.6,'F4',.5),(7.3,'E4',.42),(9.2,'A3',.45),(9.3,'D3',.35),(17,'D4',.45),(18.7,'F4',.5),(20.3,'G4',.42),(22.6,'E4',.4),(22.7,'C3',.35),(31,'A4',.42),(32.6,'F4',.42),(34.4,'E4',.38),(36.6,'D4',.42),(36.7,'Bb2',.38)]
    play(m,A,.46,.7); chord(m,['Bb2','F3','D4'],14,16,.055,5,6); chord(m,['C3','G3','E4'],26,12,.05,4,5); chord(m,['Bb2','F3','A3'],36,14,.055,4,6)
    for t,x in ((12.5,'A5'),(27.4,'D6'),(41,'E5'),(44.2,'A5')): m.put(glass(N[x],6),t,.018,R.uniform(-.8,.8),1.4)
    chord(m,['G2','D3','Bb3','F4'],49,14,.06,5,6); play(m,[(51,'D4',.42),(52.4,'Bb3',.4),(54.5,'A3',.4),(58,'G3',.38),(61.4,'F4',.45),(63.2,'E4',.42),(65.4,'D4',.4),(68,'A3',.42),(68.1,'D3',.36)],.46,.7)
    chord(m,['A2','E3','C4'],61,12,.055,4,6); m.put(sub(36.7,34,8,12),66,.12); chord(m,['D2','A2','F3'],71,20,.06,6,10); m.put(call(.8,0),80,.045,-.55,3.); play(m,[(88,'D3',.35),(90,'A3',.32)],.40,.8)
    return m.out()*env(len(m.a),.01,3)[:,None]
def unease():                        # the same notes, a hair apart from themselves
    m=Mix(92); m.put(sub(36.7,90,9,12),0,.20); m.put(sub(38.2,84,16,14),4,.09)
    chord(m,['D3','Eb3'],3,30,.040,9,10,.7); chord(m,['A3','Bb3'],22,30,.028,10,10,.8); chord(m,['D3','E3','F3'],46,34,.034,10,14,.8)
    for i in range(9): t=6+i*9.2+R.uniform(-1,1); m.put(voice(N[CALL[i%4]]*(.5 if i%3 else 1)*(1+R.normal()*.012),4.5,1.6,2.2,i%2,.30),t,.020,R.uniform(-.9,.9),2.8)
    for i in range(7): m.put(glass(N[['Eb6','D6','E6','A5','Bb5','F6','E6'][i]]*(1+R.normal()*.006),6),9+i*11.3,.012,R.uniform(-.9,.9),1.8)
    for i in range(6): m.put(air(7,140,520,3.2,3.4),4+i*14,.022,0,.5)              # it breathes about as often as he does
    play(m,[(18,'D3',.3),(39,'Eb3',.28),(63,'A2',.32)],.42,1.1); return m.out(FAR)*env(len(m.a),.01,6)[:,None]
def camp():                          # somebody lived here
    m=Mix(86); S=[('F2','C3','A3'),('C3','G3','E4'),('Bb2','F3','D4'),('F2','C3','A3'),('G2','D3','Bb3'),('A2','E3','C4'),('Bb2','F3','D4'),('F2','C3','F3')]
    for i,c in enumerate(S): chord(m,c,1+i*9,12.5,.062,3.5,4.5,.6)
    T=[(3,'A3',.4),(4.2,'C4',.42),(5.4,'F4',.5),(7.6,'E4',.45),(12,'G4',.46),(13.3,'E4',.42),(15.4,'C4',.4),(21,'D4',.44),(22.2,'F4',.5),(23.4,'E4',.45),(25,'A3',.42),(30,'C4',.4),(32,'A3',.38),(38.5,'Bb3',.42),(39.8,'D4',.44),(41.2,'G4',.48),(43.6,'F4',.42),(48,'E4',.42),(50.2,'C4',.4),(56.5,'D4',.46),(57.8,'F4',.5),(59.1,'E4',.44),(61,'F4',.44),(66,'C4',.38),(68.4,'A3',.38),(71,'F3',.36)]
    play(m,T,.48,.6,.04); play(m,[(1.2+i*9,c[0],.36) for i,c in enumerate(S)],.42,.6); return m.out()*env(len(m.a),.01,4)[:,None]
def grave():
    m=Mix(30); chord(m,['D2','A2','F3'],0,22,.06,3,8,.7); chord(m,['Bb2','D3'],9,16,.045,4,8,.7); play(m,[(1.6,'A3',.4),(3.4,'D4',.42),(5.8,'C4',.38),(8.6,'Bb3',.36),(12,'A3',.34),(16,'D3',.32)],.46,.8); return m.out()*env(len(m.a),.01,4)[:,None]
def find():
    m=Mix(8); play(m,[(.02,'D4',.40),(.62,'Eb4',.30)],.40,1.1,0); m.put(sub(36.7,6,.5,4),0,.14); m.put(glass(N['A5'],5),.7,.012,.4,1.6); return m.out(FAR)*env(len(m.a),.005,2)[:,None]
def figure():                        # comes up to nothing
    m=Mix(9); b=air(6.2,60,700,6,.05)*.06; m.put(b,0,1,0,.3); m.put(sub(38.9,6.2,5.5,.06),0,.36); chord(m,['D3','Eb3','A3','Bb3'],0,6.2,.065,5.8,.06,.5,1.5); m.put(voice(N['D4'],6.2,5.4,.06,1,.3),0,.035,-.3,1.5); m.put(voice(N['Eb4'],6.2,5.6,.06,1,.3),0,.03,.3,1.5); return m.out(FAR)*env(len(m.a),.005,.5)[:,None]
def calling(): m=Mix(6.5); m.put(call(.62,0,0,.22),.02,.5,0,2.4); return m.out(WOODS)*env(len(m.a),.005,1.2)[:,None]
SCALE=['A3','C4','D4','E4','F4']
def note(i):                         # one of the five, singing by itself
    m=Mix(3.4); m.put(voice(N[SCALE[i]],1.15,.07,.75,1,.14),.01,.5,0,1.1); m.put(glass(N[SCALE[i]]*2,2.2),.01,.05,0,1.); return m.out(WOODS)*env(len(m.a),.004,.8)[:,None]
def opening():                       # what it does when it is answered
    m=Mix(13); [m.put(voice(N[x]*k,6.5-i*.4,1.2,3,1,.12),.2+i*.32,.055,(-.6,.6,-.2,.3,0)[i],1.6) for i,(x,k) in enumerate((('D3',1),('A3',1),('D4',1),('F4',1),('A4',1)))]
    chord(m,['D2','A2','F3'],.2,9,.09,2,5); m.put(sub(36.7,8,2,4),0,.2)
    for i in range(9): m.put(filt(slow(rec('twig_snap-%d'%(i%2+1)),R.uniform(.22,.45)),70,1100),.5+i*.42+R.uniform(0,.2),.16,R.uniform(-.8,.8),.8)
    for i in range(7): m.put(filt(slow(rec('leaves-%d'%(i%5+1)),R.uniform(.4,.6)),200,2600),.6+i*.5,.10,R.uniform(-.8,.8),.5)
    return m.out()*env(len(m.a),.01,3)[:,None]
def count():                         # a number, through a good deal of earth
    m=Mix(1.2); a=voice(98,.34,.03,.16,0,.05); b=voice(92,.30,.03,.2,1,.05); m.put(filt(a,None,420,4),.01,.6,0,.5); m.put(filt(b,None,420,4),.30,.5,0,.5); return m.out(WOODS)*env(len(m.a),.004,.4)[:,None]
# ---- the place
def scatter(m,xs,every,g,send,speed=(.9,1.1),lo=None,hi=None,I=None):
    t=R.uniform(0,every)
    while t<len(m.a)/SR-.5: x=xs[R.integers(len(xs))]; x=fade(slow(x,R.uniform(*speed)),.02,.12); m.put(filt(x,lo,hi),t,g*R.uniform(.35,1),R.uniform(-.95,.95),send); t+=R.exponential(every)+.3
def life():                          # what lives in the growth, at about two thirds of its proper speed
    m=Mix(60)
    for k,(n,sp,g,p) in enumerate((('forest-2',.66,.055,-.8),('forest-3',.70,.075,.8),('forest-5',.62,.10,-.3),('forest-2',.55,.045,.5),('forest-5',.74,.07,.9),('forest-3',.58,.05,-.9))):
        x=slow(clean(rec(n)),sp); L=len(x); f=int(2.5*SR); t=-R.uniform(0,L/SR)
        while t<60: m.put(filt(fade(x,2.5,2.5),180,3600),t,g,p,.35); t+=(L-f)/SR
    c=slow(clean(rec('crickets-2'),2),.62); t=-4.
    while t<60: m.put(filt(fade(c,2,2),700,3200),t,.016,R.uniform(-.7,.7),.8); t+=len(c)/SR-2
    return m.out(WOODS)
def canopy():                        # air through a roof of leaves, not wind through a microphone
    m=Mix(50); w=slow(rec('wind-4'),.8); lv=[rec('leaves-%d'%i) for i in (1,2,3,4,5)]
    for p,o in ((-.8,0),(.8,7.3)):
        t=-o
        while t<50: m.put(filt(fade(w,3,3),50,520),t,.16,p,0); t+=len(w)/SR-3
    scatter(m,lv,.55,.030,.5,(.45,.8),300,3000); return m.out(WOODS)
def water():
    m=Mix(30); x=rec('water_flow-1'); t=-1.; 
    while t<30: m.put(filt(fade(slow(x,R.uniform(.62,.72)),.7,.7),250,2400),t,.012,R.uniform(-.8,.8),.4); t+=R.uniform(1.6,2.6)
    scatter(m,[rec('drip-%d'%i) for i in (1,2,3,4)],1.3,.075,1.,(.6,.95),200,5000); return m.out(WOODS)
def herd():                          # six tonnes each, a long way off, walking
    m=Mix(40); co=rec('cow-1'); 
    for a in range(9):
        t=R.uniform(0,1.5); s=R.uniform(1.25,1.7); p=R.uniform(-.7,.7); g=R.uniform(.4,1)
        while t<39: m.put(thud(R.uniform(34,44),1.6),t+R.normal()*.05,.20*g,p,.25); t+=s*(.5 if R.random()<.5 else .62)
    for i in range(4): m.put(filt(slow(co,R.uniform(.30,.40)),50,600),3+i*9.5+R.uniform(-1,2),.085,R.uniform(-.8,.8),1.6)
    return filt(m.out(FAR),None,900)
def loop(x,sec=None,f=4.):           # laid over its own beginning, with a little of each end kept so an mp3 cannot leave a gap
    n=len(x)-int(f*SR); k=int(f*SR); q=np.linspace(0,np.pi/2,k)[:,None]; y=x[:n].copy(); y[:k]=x[:k]*np.sin(q)+x[n:n+k]*np.cos(q); p=int(.25*SR); return np.concatenate([y[-p:],y,y[:p]])
def one(x,I,wet,dry=1.,tail=1.5): y=verb(x,I,wet,dry); return fade(y,.004,min(tail,len(y)/SR*.5))
def steps():
    o={}
    for i in range(8):
        g=rec('footstep_grass_00%d'%(i%5)); s=rec('footstep_snow_00%d'%((i*2+1)%5)); q=rec('squish-%d'%(i%5+1)); n=int(.55*SR); y=np.zeros(n); k=R.uniform(.70,.84)
        for x,a,lo,hi,sp in ((g,.55,90,2600,k),(s,.34,120,3200,k*1.05),(q,.10,200,1700,.8)): x=filt(slow(x,sp),lo,hi); L=min(n,len(x)); y[:L]+=x[:L]*a
        t=np.arange(n)/SR; y+=np.sin(2*np.pi*np.cumsum(58*(1+.8*np.exp(-t/.02)))/SR)*np.exp(-t/.055)*.30; o['step%d'%i]=one(fade(y,.003,.2),WOODS,.10,1,.3)[:int(.9*SR)]
    return o
def calls():
    o={}; P=[('bird-2',.42,.9),('bird-5',.40,1.),('owl-1',.52,1.),('owl-3',.40,1.),('bird-3',.36,.8),('frog-1',.45,.8),('frog-2',.40,.7),('bird-1',.50,.8)]
    for i,(n,k,g) in enumerate(P): o['call%d'%i]=one(filt(fade(slow(clean(rec(n),2.2,.02),k),.05,.4),120,2600)*g,FAR,1.3,.25,2.)
    for i,(n,k) in enumerate((('leaves-2',.55),('leaves-4',.6),('twig_snap-1',.7),('twig_snap-2',.6),('wing_flap-1',.7))): o['near%d'%i]=one(filt(fade(slow(rec(n),k),.01,.2),90,2400)*.8,WOODS,.5,.8,.8)
    return o
def norm(x,lufs,peak=.89): 
    p='/tmp/snd/_m.wav'; wav(x*.5/max(1e-6,np.abs(x).max()),p); r=subprocess.run(['ffmpeg','-hide_banner','-i',p,'-af','ebur128','-f','null','-'],capture_output=True,text=True).stderr; I=float(r.split('I:')[-1].split('LUFS')[0]); 
    if I<-65: I=-20
    y=x*.5/max(1e-6,np.abs(x).max())*10**((lufs-I)/20); k=np.abs(y).max(); return y*min(1,peak/k)
def wav(x,p):
    w=wave.open(p,'wb'); w.setnchannels(x.shape[1]); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(x,-1,1)*32767).astype('<i2').tobytes()); w.close()
def save(n,x,lufs,kb,mono=False):
    y=norm(x,lufs); y=y.mean(1,keepdims=True) if mono else y; wav(y,'/tmp/snd/_o.wav'); subprocess.run(['ffmpeg','-v','error','-y','-i','/tmp/snd/_o.wav','-b:a',f'{kb}k','-map_metadata','-1',OUT+n+'.mp3'],check=True); print(f'{n:9s}{len(y)/SR:7.2f}s peak {np.abs(y).max():.2f} {os.path.getsize(OUT+n+".mp3")//1024}KB',flush=True)
if __name__=='__main__':
    want=sys.argv[1:]; W=lambda n: not want or n in want
    for n,f,l,k in (('film',film,-17,128),('walk',walk,-20,96),('unease',unease,-21,96),('camp',camp,-20,96),('grave',grave,-20,96),('find',find,-22,80),('figure',figure,-18,96),('calling',calling,-22,80),('open',opening,-19,96),('count',count,-22,64)):
        if W(n): save(n,f(),l,k)
    for n,f,l,k in (('life',life,-24,88),('canopy',canopy,-24,72),('water',water,-25,72),('herd',herd,-22,72)):
        if W(n): save(n,loop(f()),l,k)
    if W('notes'): [save('note%d'%i,note(i),-20,72) for i in range(5)]
    if W('steps'): [save(n,x,-20,64,True) for n,x in steps().items()]
    if W('calls'): [save(n,x,-22,64,False) for n,x in calls().items()]
