# The astronaut in the film: a MakeHuman (CC0) body, posed, with a pressure suit draped on it by cloth simulation.
# usage: python suit.py -- stand|sit out.bin [preview.png]
import sys,math,json,struct,re
import numpy as np
argv=sys.argv[sys.argv.index('--')+1:]; POSE,OUT=argv[0],argv[1]; PREV=argv[2] if len(argv)>2 else None
src=open('/tmp/sl/person.py').read().split("P=json.loads")[0]; exec(src)
from mathutils.bvhtree import BVHTree
M,B=pack('base.pack'); V=B['positions'].reshape(-1,3).astype(float)
target(V,'macrodetails/caucasian-male-young',1); target(V,'macrodetails/universal-male-young-averagemuscle-averageweight',.45); target(V,'macrodetails/universal-male-young-maxmuscle-averageweight',.55)
def J(n): return V[M['joints'][n]].mean(0)
bones={b['name']:b for b in M['bones']}; names=[b['name'] for b in M['bones']]
def under(n,root):
    while n:
        if n==root: return True
        n=bones[n].get('parent')
    return False
W=np.zeros((len(V),len(names)),np.float32)
for i in range(len(V)):
    a,b=B['wOff'][i],B['wOff'][i+1]; W[i,B['wBone'][a:b]]=B['wVal'][a:b]
def wt(root): return W[:,[k for k,n in enumerate(names) if under(n,root)]].sum(1)
def rot(root,axis,deg):
    global V
    p=J(root+'____head'); w=wt(root)[:,None]; R=np.array(Matrix.Rotation(math.radians(deg),3,axis if isinstance(axis,str) else Vector(axis))); V=V*(1-w)+((V-p)@R.T+p)*w
U=lambda v:v/np.linalg.norm(v)
V0=V.copy()
def h(b): return J(b+'____head')
def tl(b): return J(b+'____tail')
# fingers first, in the pose they were drawn in: loosely closed, each a little more than the last
for s in 'LR':
    pinky,index=h('finger5-1.'+s),h('finger2-1.'+s); d=U(h('finger3-1.'+s)-h('wrist.'+s)); n=U(np.cross(index-pinky,d)); 
    if (tl('finger1-3.'+s)-h('finger3-1.'+s))@n<0: n=-n      # the thumb is on the palm side
    ax=np.cross(d,n)                                          # turning about this carries the fingers toward the palm
    c=(18,26,18) if POSE=='stand' else (26,34,22)
    for f in (2,3,4,5):
        for k in (1,2,3): rot(f'finger{f}-{k}.{s}',ax,c[k-1]*(1+.13*(f-2))*(1 if s=='L' else .82))
    rot('finger1-2.'+s,ax,12); rot('finger1-3.'+s,ax,16)
def aim(root,far,want):     # turn a limb until it points where it is told
    global V
    d=U(far()-h(root)); w_=U(np.array(want,float)); ax=np.cross(d,w_); n=np.linalg.norm(ax)
    if n>1e-5: rot(root,ax/n,math.degrees(math.atan2(n,d@w_)))
def palm(s,want):            # turn the forearm until the palm faces where it is told
    ax=U(h('wrist.'+s)-h('lowerarm01.'+s)); d=U(h('finger3-1.'+s)-h('wrist.'+s)); n=U(np.cross(h('finger2-1.'+s)-h('finger5-1.'+s),d))
    if (tl('finger1-3.'+s)-h('finger3-1.'+s))@n<0: n=-n
    a=U(n-(n@ax)*ax); b=np.array(want,float); b=U(b-(b@ax)*ax); rot('lowerarm01.'+s,ax,math.degrees(math.atan2(np.cross(a,b)@ax,a@b)))
def FT(s,yaw):
    a=V0[M['joints']['toe1-1.%s____head'%s]].mean(0)-V0[M['joints']['foot.%s____head'%s]].mean(0); H_=math.hypot(a[0],a[2]); return (math.sin(yaw)*H_,a[1],math.cos(yaw)*H_)
# x is his left, y is up, z is forward
for s,d in (('L',1),('R',-1)):
    k=0 if s=='L' else 1
    if POSE=='stand':
        aim('upperarm01.'+s,lambda:h('lowerarm01.'+s),(d*(.33-.02*k),-1,-.05+.06*k)); aim('lowerarm01.'+s,lambda:h('wrist.'+s),(d*(.09+.03*k),-1,.34-.10*k)); palm(s,(-d,0,-.35))
        aim('upperleg01.'+s,lambda:h('lowerleg01.'+s),(d*.10,-1,.03+.10*(1-k))); aim('lowerleg01.'+s,lambda:h('foot.'+s),(d*.07,-1,-.04-.13*(1-k))); aim('foot.'+s,lambda:h('toe1-1.'+s),FT(s,.16*d))
    else:
        aim('upperarm01.'+s,lambda:h('lowerarm01.'+s),(d*.30,-1,.42)); aim('lowerarm01.'+s,lambda:h('wrist.'+s),(-d*.05,.02,1)); palm(s,(-d*.4,-1,0))
        aim('upperleg01.'+s,lambda:h('lowerleg01.'+s),(d*.16,.06,1)); aim('lowerleg01.'+s,lambda:h('foot.'+s),(d*.04,-1,.16)); aim('foot.'+s,lambda:h('toe1-1.'+s),FT(s,.12*d))
if POSE=='stand': rot('spine03','X',2); rot('spine02','Z',1.0)
nb=13380; S=.1
Q=np.stack([V[:,0]*S,-V[:,2]*S,V[:,1]*S],1); BF=B['faceVerts'].reshape(-1,4); BF=BF[(BF<nb).all(1)]
conv=lambda p: np.array([p[0]*S,-p[2]*S,p[1]*S])
jn=lambda b,e='head': conv(J(b+'____'+e))
foot0=Q[:nb,2].min(); Q[:,2]-=foot0; _c=conv; conv=lambda p:_c(p)-np.array([0,0,foot0])
print('height',Q[:nb,2].max())
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
def ob_(name,v,f,smooth=True):
    me=bpy.data.meshes.new(name); me.from_pydata([tuple(map(float,x)) for x in v],[],[list(map(int,q)) for q in f]); me.validate(); 
    if smooth: me.shade_smooth()
    o=bpy.data.objects.new(name,me); sc.collection.objects.link(o); return o
def tidy(f): return [[int(a) for a in dict.fromkeys(q)] for q in f if len(set(map(int,q)))>2]
def applied(o):
    dg=bpy.context.evaluated_depsgraph_get(); me=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data=me; return o
def arr(o):
    n=len(o.data.vertices); a=np.empty(n*3); o.data.vertices.foreach_get('co',a); return a.reshape(-1,3)
def setv(o,a): o.data.vertices.foreach_set('co',a.ravel()); o.data.update()
def nrm(o):
    a=np.empty(len(o.data.vertices)*3); o.data.vertices.foreach_get('normal',a); return a.reshape(-1,3)
def mod(o,t,**k):
    m=o.modifiers.new(t,t); [setattr(m,a,b) for a,b in k.items()]; return m
hd=wt('neck01'); hand=np.maximum(wt('wrist.L'),wt('wrist.R')); ft=np.maximum(wt('foot.L'),wt('foot.R'))
body=ob_('body',Q[:nb],tidy(BF)); bN=nrm(body)
# ------------------------------------------------ the garment, cut a size too big
fore=np.maximum(wt('lowerarm01.L'),wt('lowerarm01.R')); arm=np.maximum(wt('upperarm01.L'),wt('upperarm01.R')); sh=np.maximum(wt('lowerleg01.L'),wt('lowerleg01.R')); leg=np.maximum(wt('upperleg01.L'),wt('upperleg01.R'))
dl=np.exp(-((V[:,0]**2)**.5*S-.205)**2/.0032)*np.clip((V[:,1]-J('upperarm01.L____tail')[1])/1.2,0,1); th=.034+.012*dl+.002*arm-.006*fore+.006*(leg-sh)+.004*sh-.012*hand-.010*ft; th=th[:nb]
keepg=(hd[:nb]<.55)&(hand[:nb]<.45)
gf=[q for q in tidy(BF) if all(keepg[i] for i in q)]
g=ob_('g',Q[:nb]+bN*th[:,None],gf)
mod(g,'SMOOTH',iterations=6,factor=.5); mod(g,'SOLIDIFY',thickness=.02,offset=-1); mod(g,'REMESH',mode='VOXEL',voxel_size=.0125,use_smooth_shade=True); mod(g,'SMOOTH',iterations=5,factor=.5); applied(g)
# only the outer skin of it
tidyF=[q for q in tidy(BF) if max(hand[i] for i in q)<.6]; bt=BVHTree.FromPolygons([tuple(v) for v in Q[:nb]],tidyF); v=arr(g); n_=nrm(g)
keep=np.zeros(len(v),bool)
for i,p in enumerate(v):
    c,nn,fi,di=bt.find_nearest(Vector(p)); keep[i]=(n_[i]@np.array(nn))>-.15 and hand[tidyF[fi][0]]<.5 and ft[tidyF[fi][0]]<.35
neck=conv(J('neck01____head')); wr={s:conv(J('wrist.%s____head'%s)) for s in 'LR'}; el={s:conv(J('lowerarm01.%s____head'%s)) for s in 'LR'}; an={s:conv(J('foot.%s____head'%s)) for s in 'LR'}; kn={s:conv(J('lowerleg01.%s____head'%s)) for s in 'LR'}; sho={s:conv(J('upperarm01.%s____head'%s)) for s in 'LR'}; hip={s:conv(J('upperleg01.%s____head'%s)) for s in 'LR'}
keep&=v[:,2]<neck[2]+.055
for s in 'LR':
    a=U(wr[s]-el[s]); keep&=~((((v-wr[s])@a)>-.012)&(np.linalg.norm(v-wr[s],axis=1)<.085))
    a=U(an[s]-kn[s]); keep&=~((((v-an[s])@a)>-.02)&(np.linalg.norm(v-an[s],axis=1)<.20))
polys=[list(p.vertices) for p in g.data.polygons if all(keep[i] for i in p.vertices)]
used=sorted({i for p in polys for i in p}); ix={a:b for b,a in enumerate(used)}
# largest piece only
par=list(range(len(used)))
def fd(a):
    while par[a]!=a: par[a]=par[par[a]]; a=par[a]
    return a
P2=[[ix[i] for i in p] for p in polys]
for p in P2:
    for q in p[1:]: par[fd(q)]=fd(p[0])
rt=np.array([fd(i) for i in range(len(used))]); big=np.bincount(rt).argmax(); P2=[p for p in P2 if rt[p[0]]==big]; us2=sorted({i for p in P2 for i in p}); ix2={a:b for b,a in enumerate(us2)}
gv=v[used][us2]; P2=[[ix2[i] for i in p] for p in P2]; bpy.data.objects.remove(g); g=ob_('garment',gv,P2); print('garment',len(gv))
# held at the hard places: collar, wrists, ankles, waist
ed={}; 
for p in P2:
    for a,b in zip(p,p[1:]+p[:1]): ed[tuple(sorted((a,b)))]=ed.get(tuple(sorted((a,b))),0)+1
rim={i for e,c in ed.items() if c==1 for i in e}; rimv=gv[list(rim)]
pin=g.vertex_groups.new(name='pin'); waist=conv(J('spine04____head'))[2] if POSE=='stand' else None
from mathutils.kdtree import KDTree
kd=KDTree(len(rimv)); [kd.insert(Vector(p),i) for i,p in enumerate(rimv)]; kd.balance()
for i,p in enumerate(gv):
    d=kd.find(Vector(p))[2]; w=max(0,1-d/.045)
    if w>0: pin.add([i],min(1,w*1.4),'REPLACE')
mod(body,'COLLISION'); body.collision.thickness_outer=.012; body.collision.cloth_friction=18
c=mod(g,'CLOTH'); cs=c.settings; cs.quality=9; cs.mass=.35; cs.tension_stiffness=cs.compression_stiffness=28; cs.shear_stiffness=9; cs.bending_stiffness=2.6; cs.tension_damping=cs.compression_damping=12; cs.bending_damping=1; cs.air_damping=3; cs.vertex_group_mass='pin'; cs.pin_stiffness=1; cs.shrink_min=-.10; cs.shrink_max=-.10; cs.use_pressure=True; cs.uniform_pressure_force=1.6
c.collision_settings.collision_quality=3; c.collision_settings.distance_min=.006; c.collision_settings.use_self_collision=True; c.collision_settings.self_distance_min=.006
N=34; c.point_cache.frame_start=1; c.point_cache.frame_end=N; sc.frame_end=N
import time; t0=time.time()
for f in range(1,N+1): sc.frame_set(f)
print('sim',time.time()-t0); applied(g); setv(g,np.nan_to_num(arr(g))); body.modifiers.clear(); print('moved',np.abs(arr(g)-gv).max())
mod(g,'SMOOTH',iterations=1,factor=.4); mod(g,'SUBSURF',levels=1); mod(g,'DECIMATE',ratio=.25); applied(g)
parts=[]    # (material, object, group)
parts.append(('cloth',g,'body'))
gb=BVHTree.FromPolygons([tuple(p) for p in arr(g)],[tuple(p.vertices) for p in g.data.polygons])
# ------------------------------------------------ gloves: his own hands, in rubber and cloth
for s in 'LR':
    w=wt('wrist.'+s)[:nb]; f=[q for q in tidy(BF) if all(w[i]>.35 for i in q)]; idx=sorted({i for q in f for i in q}); m={a:b for b,a in enumerate(idx)}
    tip=np.maximum.reduce([wt(f'finger{k}-3.{s}') for k in range(1,6)])[:nb][idx]; fing=np.maximum.reduce([wt(f'finger{k}-1.{s}') for k in range(1,6)])[:nb][idx]
    q=Q[:nb][idx]+bN[idx]*(.0085-.0045*fing)[:,None]
    o=ob_('glove'+s,q,[[m[i] for i in z] for z in f]); mod(o,'SMOOTH',iterations=2,factor=.4); mod(o,'SUBSURF',levels=2); applied(o)
    # creases across the backs of the joints, padding between them
    p=arr(o); nn=nrm(o); disp=np.zeros(len(p))
    for k in range(1,6):
        for j in (1,2,3):
            a,b=conv(J(f'finger{k}-{j}.{s}____head')),conv(J(f'finger{k}-{j}.{s}____tail')); L=np.linalg.norm(b-a); d=U(b-a); t=(p-a)@d; r=np.linalg.norm(p-a-t[:,None]*d,axis=1); on=r<.017
            disp+=np.where(on,-.0016*np.exp(-(t/.0022)**2)-.0009*np.exp(-((t-.0055)/.0018)**2)-.0009*np.exp(-((t+.0055)/.0018)**2)+.0012*np.exp(-((t-L*.5)/(L*.28))**2),0)
    setv(o,p+nn*disp[:,None]); mod(o,'DECIMATE',ratio=.30); applied(o); parts.append(('glove',o,'body'))
def frame(a,up=(0,0,1)):
    a=U(np.array(a,float)); x=np.cross(up,a); x=U(x) if np.linalg.norm(x)>1e-4 else np.array([1.,0,0]); return x,np.cross(a,x),a
def lathe(name,at,axis,prof,n=48,squash=(1,1),wob=0,up=(0,0,1)):
    x,y,z=frame(axis,up); v=[];f=[]
    for i,(r,t) in enumerate(prof):
        for k in range(n):
            a=2*math.pi*k/n; rr=r*(1+wob*math.sin(a*3+i*1.7)*.5+wob*math.sin(a*5+i*.9)*.5); v.append(np.array(at)+x*rr*math.cos(a)*squash[0]+y*rr*math.sin(a)*squash[1]+z*t)
    for i in range(len(prof)-1):
        for k in range(n): f.append([i*n+k,i*n+(k+1)%n,(i+1)*n+(k+1)%n,(i+1)*n+k])
    o=ob_(name,v,f); return o
def fixn(o):
    import bmesh; b=bmesh.new(); b.from_mesh(o.data); bmesh.ops.recalc_face_normals(b,faces=b.faces); b.to_mesh(o.data); b.free(); o.data.shade_smooth(); return o
def ringp(r,w,h_): return [(r-w,-h_),(r,-h_),(r+w*.5,-h_*.55),(r+w*.5,h_*.55),(r,h_),(r-w,h_)]
def near(b,at,ax):   # how far out the cloth stands round a point
    x,y,z=frame(ax); d=[]
    for k in range(24):
        a=2*math.pi*k/24; r=b.ray_cast(Vector(at),Vector(x*math.cos(a)+y*math.sin(a)),.3)
        if r[3]: d.append(r[3])
    return float(np.median(d)) if d else .06
for s in 'LR':
    a=U(wr[s]-el[s]); r=max(.040,min(.052,near(gb,wr[s]-a*.03,a)+.002))
    o=lathe('cuff'+s,wr[s]-a*.012,a,[(r-.004,-.052),(r+.004,-.050),(r+.005,-.030),(r+.002,-.012),(r-.002,.006),(r-.008,.020),(r-.013,.034),(r-.015,.036)],squash=(1,.92),wob=.05); mod(o,'SUBSURF',levels=1); applied(o); parts.append(('glove',fixn(o),'body'))
    o=lathe('wr'+s,wr[s]-a*.050,a,ringp(r+.002,.006,.009),40,(1,.95)); parts.append(('metal',fixn(o),'body'))
    aa=U(an[s]-kn[s]); ra=near(gb,an[s]-aa*.05,aa)+.004; q=lathe('hem'+s,an[s]-aa*.045,aa,[(ra-.012,-.040),(ra+.002,-.036),(ra+.005,-.020),(ra+.003,-.002),(ra+.004,.014),(ra-.002,.030),(ra-.014,.034)],40,(1,1.04),.04); mod(q,'SUBSURF',levels=1); applied(q); parts.append(('cloth',fixn(q),'body'))
    # boots: foot and ankle, thick, on a flat sole
    w=wt('lowerleg01.'+s)[:nb]; ax=U(an[s]-kn[s]); tt=(Q[:nb]-an[s])@ax; f=[q for q in tidy(BF) if all(w[i]>.5 and tt[i]>-.16 for i in q)]; idx=sorted({i for q in f for i in q}); m={x:y for y,x in enumerate(idx)}
    o=ob_('boot'+s,Q[:nb][idx]+bN[idx]*(.022+.010*np.clip(-tt[idx]/.12,0,1))[:,None],[[m[i] for i in z] for z in f]); mod(o,'SOLIDIFY',thickness=.03,offset=-1); mod(o,'REMESH',mode='VOXEL',voxel_size=.008,use_smooth_shade=True); mod(o,'SMOOTH',iterations=14,factor=.5); applied(o)
    p=arr(o); nn=nrm(o); t=(p-an[s])@ax; ftax=conv(J('foot.%s____tail'%s))-an[s]
    p+=nn*(.0035*np.sin(t*95+np.sin(p[:,0]*40)*1.2)*np.clip((-t+.03)/.05,0,1))[:,None]; low=p[:,2] if POSE=='stand' else None
    setv(o,p); mod(o,'DECIMATE',ratio=.28); applied(o); parts.append(('boot',o,'body'))
    from mathutils.geometry import convex_hull_2d
    up=-ax if POSE=='sit' else np.array([0,0,1.]); x,y,z=frame(up,(0,1,0)); pr=arr(o); lo=((pr-an[s])@z).min(); sel=pr[((pr-an[s])@z)<lo+.035]; uvh=np.stack([(sel-an[s])@x,(sel-an[s])@y],1); hull=[uvh[i] for i in convex_hull_2d([Vector(q) for q in uvh])]; ce=np.mean(hull,0); hull=[ce+(q-ce)*1.0 for q in hull]; k=len(hull); vv=[];ff=[]
    for hgt,gr in ((-.010,-.006),(-.008,-.001),(.014,-.001),(.022,-.004),(.026,-.03)):
        for q in hull: e=q+U(q-ce)*gr; vv.append(an[s]+x*e[0]+y*e[1]+z*(lo+hgt))
    for i in range(4):
        for j in range(k): ff.append([i*k+j,i*k+(j+1)%k,(i+1)*k+(j+1)%k,(i+1)*k+j])
    ff.append(list(range(k))); parts.append(('dark',fixn(ob_('sole'+s,vv,ff)),'body'))
# ------------------------------------------------ collar and helmet
spA=U(conv(J('head____head'))-neck); headc=conv(J('head____head'))+np.array([0,-.022,.085]); 
nr=np.array([neck[0],(neck[1]+headc[1])/2+.004,neck[2]+.040]); tilt=U(np.array([0,-.14,1.]))
parts.append(('metal',fixn(lathe('neckring',nr,tilt,ringp(.142,.014,.013),72,(1,1.02))),'body'))
parts.append(('cloth',fixn(lathe('collar',nr,tilt,[(.166,-.108),(.172,-.096),(.166,-.080),(.164,-.066),(.158,-.050),(.156,-.036),(.149,-.018),(.140,-.008)],64,(1.05,.92),.025)),'body'))
parts.append(('metal',fixn(lathe('helmring',nr+tilt*.022,tilt,ringp(.137,.012,.008),72,(1,1.02))),'body'))
RX,RY,RZ=.142,.163,.160; hc=nr+np.array([0,-.006,.143])
def dirv(t,p): return np.array([math.sin(t)*math.cos(p),-math.cos(t),math.sin(t)*math.sin(p)])
def bound(p):   # the opening of the visor: wide, rounded, lower than it is tall
    c_,s_=abs(math.cos(p)),math.sin(p); a,b=1.30,(.80 if s_>0 else .86); return (( c_/a)**2.7+(abs(s_)/b)**2.7)**(-1/2.7)
def dome(name,k,t0,t1,nt,np_=112,off=0):
    v=[];f=[]
    for i in range(nt+1):
        for j in range(np_):
            p=2*math.pi*j/np_; b=bound(p); lo,hi=(0.0 if t0 is None else b+t0),(b+t1 if t1 is not None else math.pi); t=lo+(hi-lo)*i/nt; d=dirv(max(t,1e-4),p); v.append(hc+d*np.array([RX,RY,RZ])*k)
    for i in range(nt):
        for j in range(np_): f.append([i*np_+j,i*np_+(j+1)%np_,(i+1)*np_+(j+1)%np_,(i+1)*np_+j])
    o=ob_(name,v,f); return fixn(o)
parts.append(('visor',dome('visor',.985,None,.03,18),'head'))
sh_=dome('shell',1.045,0,None,26); parts.append(('hard',sh_,'head'))
# rolled edge of the opening
v=[];f=[];n=112;m=8
for j in range(n):
    p=2*math.pi*j/n; c0=hc+dirv(bound(p),p)*np.array([RX,RY,RZ])*1.030; o_=U(dirv(bound(p),p)); p1=2*math.pi*(j+1)/n; tg=U(hc+dirv(bound(p1),p1)*np.array([RX,RY,RZ])*1.030-c0); s_=U(np.cross(tg,o_))
    for i in range(m): a=2*math.pi*i/m; v.append(c0+o_*.0085*math.cos(a)+s_*.0065*math.sin(a))
for j in range(n):
    for i in range(m): f.append([j*m+i,j*m+(i+1)%m,((j+1)%n)*m+(i+1)%m,((j+1)%n)*m+i])
parts.append(('dark',fixn(ob_('lip',v,f)),'head'))
for d in (-1,1): parts.append(('metal',fixn(lathe('hinge',hc+np.array([d*RX*1.035,-.022,.020]),(d,-.05,0),[(.024,-.004),(.024,.006),(.021,.009),(.010,.009),(.009,.006),(0.0005,.006)],36)),'head'))
def bevbox(name,at,size,r,basis=None,seg=3):
    bpy.ops.mesh.primitive_cube_add(size=1); o=bpy.context.object; o.name=name; R=np.array(basis if basis is not None else np.eye(3)); v=arr(o)*np.array(size); o.data.update(); setv(o,v); b=mod(o,'BEVEL',width=r,segments=seg); applied(o); setv(o,arr(o)@R+np.array(at)); fixn(o); mod(o,'WEIGHTED_NORMAL'); applied(o); return o
for d in (-1,1): parts.append(('hard',bevbox('lamp',hc+np.array([d*RX*1.07,-.055,.105]),(.030,.060,.034),.008),'head')); parts.append(('lamp',fixn(lathe('lens',hc+np.array([d*RX*1.07,-.0853,.105]),(0,-1,0),[(.012,0),(.010,.002),(.0005,.003)],20)),'head'))
# ------------------------------------------------ pack, chest, straps, hoses
def surf(x,z,front=True,lift=0.009):
    r=gb.ray_cast(Vector((x,-.6 if front else .6,z)),Vector((0,1 if front else -1,0)))
    return np.array(r[0])+np.array([0,(-lift if front else lift),0]) if r[0] else None
chest=conv(J('spine02____head')); top=sho['L'][2]
by=max(surf(x,z,False)[1] for x in (-.08,0,.08) for z in (top-.05,top-.2,top-.35) if surf(x,z,False) is not None)
pc=np.array([0,by+.075,top-.17])
if POSE=='stand': parts.append(('hard',bevbox('pack',pc,(.36,.165,.56),.035,seg=5),'body'))
if POSE=='stand': parts.append(('cloth',bevbox('packtop',pc+np.array([0,.004,.262]),(.30,.140,.10),.030,seg=4),'body')); parts.append(('dark',bevbox('packrib',pc+np.array([0,.070,.04]),(.24,.06,.30),.016),'body')); parts.append(('metal',bevbox('packbar',pc+np.array([0,.01,-.262]),(.30,.12,.03),.008),'body'))
cz=top-.215; cf=surf(0,cz)
R=np.eye(3); parts.append(('hard',bevbox('dcm',cf+np.array([0,-.026,0]),(.185,.072,.125),.014,seg=4),'body')); parts.append(('dark',bevbox('dcmface',cf+np.array([0,-.062,.018]),(.155,.006,.050),.002),'body')); parts.append(('read',bevbox('read',cf+np.array([-.022,-.0655,.018]),(.085,.002,.026),.0005),'body'))
for i in range(4): parts.append(('red' if i==3 else 'metal',fixn(lathe('knob%d'%i,cf+np.array([-.055+i*.036,-.062,-.032]),(0,-1,0),[(.0105,0),(.0105,.012),(.008,.015),(.0005,.015)],20)),'body'))
def tube(name,pts,r,mat,n=12,res=14,rib=0):
    cu=bpy.data.curves.new(name,'CURVE'); cu.dimensions='3D'; cu.bevel_depth=r; cu.bevel_resolution=2; cu.resolution_u=9; sp=cu.splines.new('BEZIER'); sp.bezier_points.add(len(pts)-1)
    for b,p in zip(sp.bezier_points,pts): b.co=tuple(p); b.handle_left_type=b.handle_right_type='AUTO'
    o=bpy.data.objects.new(name,cu); sc.collection.objects.link(o); dg=bpy.context.evaluated_depsgraph_get(); me=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); me.shade_smooth(); q=bpy.data.objects.new(name,me); sc.collection.objects.link(q); bpy.data.objects.remove(o); parts.append((mat,q,'body'))
def ribbon(name,pts,w,mat,t=.004):     # a strap laid along the cloth
    pts=[p for p in pts if p is not None]; P_=np.array(pts); 
    for _ in range(14): P_[1:-1]=(P_[:-2]+2*P_[1:-1]+P_[2:])/4
    hts=[];nns=[]
    for i,p in enumerate(P_):      # sit on the highest fold under it, not in the middle of one
        tg=U(P_[min(i+1,len(P_)-1)]-P_[max(i-1,0)]); c_,nn,_,_=gb.find_nearest(Vector(p)); nns.append(np.array(nn))
    nns=np.array(nns)
    for _ in range(8): nns[1:-1]=(nns[:-2]+nns[1:-1]*2+nns[2:])/4
    nns/=np.linalg.norm(nns,axis=1)[:,None]
    for i,p in enumerate(P_):
        tg=U(P_[min(i+1,len(P_)-1)]-P_[max(i-1,0)]); nn=nns[i]; s_=U(np.cross(tg,nn)); hh=[]
        for a in (-w*1.05,-w*.5,0,w*.5,w*1.05):
            for e in (-.008,0,.008):
                q=gb.ray_cast(Vector(p+s_*a+tg*e+nn*.05),Vector(-nn),.1)
                if q[0]: hh.append(.05-q[3])
        hts.append(max(hh) if hh else 0)
    hts=np.array(hts); hm=np.array([hts[max(0,i-1):i+2].max() for i in range(len(hts))]); hm[1:-1]=np.maximum(hm[1:-1],(hm[:-2]+hm[1:-1]+hm[2:])/3)
    P_=P_+nns*(hm+.001)[:,None]
    v=[];f=[]
    for i,p in enumerate(P_):
        tg=U(P_[min(i+1,len(P_)-1)]-P_[max(i-1,0)]); nn=nns[i]; nn=U(nn-(nn@tg)*tg); s_=np.cross(tg,nn)
        for a,b in ((-w,0),(-w,t),(w,t),(w,0)): v.append(p+s_*a+nn*b)
    for i in range(len(P_)-1):
        for k in range(4): f.append([i*4+k,i*4+(k+1)%4,(i+1)*4+(k+1)%4,(i+1)*4+k])
    o=fixn(ob_(name,v,f)); o.data.shade_flat(); parts.append((mat,o,'body'))
def over(x,lift=.009):   # front of the chest, over the shoulder, down behind
    out=[]
    for a in np.linspace(-1.25,1.35,40):
        o_=np.array([x,(cf[1]+by)/2+.0,top-.10]); d=np.array([0,math.sin(a),math.cos(a)]); r=gb.ray_cast(Vector(o_+d*.6),Vector(-d)); 
        if r[0]: out.append(np.array(r[0])+d*lift)
    return out
for d in (-1,1):
    fr=[surf(d*(.112-.02*k/11),z) for k,z in enumerate(np.linspace(top-.36,top-.12,12))]; ribbon('strap',[p for p in fr if p is not None]+over(d*.112)[6:],.019,'strap')
    k_=surf(d*.106,top-.29); 
    if k_ is not None: parts.append(('metal',bevbox('buckle',k_+np.array([0,-.006,0]),(.050,.010,.034),.003),'body'))
if POSE=='stand':
    hz=(hip['L'][2]+conv(J('spine03____head'))[2])/2+.015; pts=[]
    for a in np.linspace(0,2*math.pi,72):
        d=np.array([math.cos(a),math.sin(a),0]); r=gb.ray_cast(Vector(np.array([0,0,hz])+d*.6),Vector(-d)); 
        if r[0] and np.linalg.norm(np.array(r[0])[:2])<.27: pts.append(np.array(r[0])+d*.009)
    pts+=pts[:2]; ribbon('belt',pts,.018,'strap'); k_=surf(0,hz); parts.append(('metal',bevbox('beltb',k_+np.array([0,-.008,0]),(.056,.012,.042),.004),'body'))
sL=lambda x,z: surf(x,z)
hs=0 if POSE=='stand' else -.40
tube('hoseA',[pc+np.array([.15,-.02+hs*.4,.22+hs]),np.array([.185,by-.06,top+.045]),np.array([.165,cf[1]+.05,top+.01]),surf(.150,top-.10)+np.array([0,-.018,0]),cf+np.array([.092,-.030,.02])],.0115,'blue'); tube('hoseB',[pc+np.array([-.15,-.02+hs*.4,.22+hs]),np.array([-.185,by-.06,top+.045]),np.array([-.165,cf[1]+.05,top+.01]),surf(-.150,top-.10)+np.array([0,-.018,0]),cf+np.array([-.092,-.030,.02])],.0115,'dark')
# ------------------------------------------------ shade in the folds, and out to a file
allv=[];allf=[];o_=0
for m,o,gp in parts:
    if o.name=='collar':
        v=arr(o); q=v-nr; a=np.arctan2(q[:,1],q[:,0]); z=q[:,2]; amt=np.clip((-z-.03)/.03,0,1); k_=1+amt*(.020*np.sin(z*150+np.sin(a*3)*2.2+a)+.012*np.sin(a*11+z*60)); q[:,:2]*=k_[:,None]; setv(o,q+nr)
    v=arr(o); allv+=[tuple(p) for p in v]; allf+=[[i+o_ for i in p.vertices] for p in o.data.polygons]; o_+=len(v)
full=BVHTree.FromPolygons(allv,allf); rg=np.random.default_rng(1); dirs=rg.normal(size=(40,3)); dirs/=np.linalg.norm(dirs,axis=1)[:,None]
out=[];blobs=[];tot=0
for m,o,gp in parts:
    me=o.data; me.calc_loop_triangles(); T=np.empty(len(me.loop_triangles)*3,int); me.loop_triangles.foreach_get('vertices',T); T=T.reshape(-1,3); LT=np.empty(len(T)*3,int); me.loop_triangles.foreach_get('loops',LT); LT=LT.reshape(-1,3)
    cn=np.empty(len(me.loops)*3); me.corner_normals.foreach_get('vector',cn); cn=cn.reshape(-1,3); v=arr(o); vn=nrm(o); ao=np.ones(len(v))
    if m!='visor':
        for i in range(len(v)):
            d=dirs*np.sign(dirs@vn[i])[:,None]; q=Vector(v[i]+vn[i]*.0025); k=0;wsum=0
            for e in d:
                c_=e@vn[i]; wsum+=c_; r=full.ray_cast(q,Vector(e),.16)
                if r[0] is not None: k+=c_*(1-(r[3]/.16)**.7*.75)
            ao[i]=1-k/max(wsum,1e-6)
    fn=np.cross(v[T[:,1]]-v[T[:,0]],v[T[:,2]]-v[T[:,0]]); axm=np.abs(fn).argmax(1)
    key={};pos=[];nor=[];uv=[];aa=[];ind=[]
    for t in range(len(T)):
        for c_ in range(3):
            i=T[t,c_]; nn=cn[LT[t,c_]]; kk=(i,axm[t],tuple(np.round(nn*20).astype(int)))
            if kk not in key:
                key[kk]=len(pos); p=v[i]; pos.append((p[0],p[2],-p[1])); nor.append((nn[0],nn[2],-nn[1])); uv.append({0:(p[1],p[2]),1:(p[0],p[2]),2:(p[0],p[1])}[axm[t]]); aa.append(ao[i])
            ind.append(key[kk])
    print(o.name,m,len(T),end='; ')
    pos=np.round(np.array(pos)*10000).astype('<i2'); nor=np.round(np.clip(np.array(nor),-1,1)*127).astype('i1'); uv=np.round(np.array(uv)*10000).astype('<i2'); aa=np.round(np.clip(aa,0,1)*255).astype('u1'); n=len(pos); assert n<65536
    b=pos.tobytes()+uv.tobytes()+np.array(ind,'<u2').tobytes(); 
    b+=nor.tobytes()+aa.tobytes(); b+=b'\0'*((-len(b))%4); out.append(dict(m=m,g=gp,n=n,i=len(ind),o=tot)); blobs.append(b); tot+=len(b)
head_=json.dumps(dict(parts=out,neck=[float(nr[0]),float(nr[2]),float(-nr[1])],hip=[0,float(hip['L'][2]),float(-hip['L'][1])])).encode(); head_+=b' '*((-len(head_))%4)
open(OUT,'wb').write(struct.pack('<I',len(head_))+head_+b''.join(blobs)); print('wrote',OUT,tot,'tris',sum(p['i'] for p in out)//3)
if PREV:
    COL=dict(cloth=(.62,.60,.55),glove=(.30,.31,.33),boot=(.55,.54,.50),dark=(.02,.02,.022),metal=(.5,.52,.55),hard=(.68,.67,.63),visor=(.75,.45,.12),strap=(.25,.17,.08),blue=(.03,.07,.2),red=(.4,.02,.01),lamp=(1,1,1),read=(1,.3,.1))
    body.hide_render=True
    for m,o,gp in parts:
        mt=bpy.data.materials.get(m) or bpy.data.materials.new(m); mt.use_nodes=True; b=mt.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*COL[m],1); b.inputs['Metallic'].default_value=1 if m in('metal','visor') else 0; b.inputs['Roughness'].default_value=.08 if m=='visor' else .3 if m=='metal' else .8; o.data.materials.clear(); o.data.materials.append(mt)
    w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.12,.14,.17,1); 
    def al(loc,e,s): bpy.ops.object.light_add(type='AREA',location=loc); L=bpy.context.object; L.data.energy=e; L.data.size=s; L.rotation_euler=(Vector((0,0,1.1))-Vector(loc)).to_track_quat('-Z','Y').to_euler()
    al((-2,-2.2,2.6),95,.8); al((2.4,1.0,2.2),70,.6)
    sc.render.engine='CYCLES'; sc.cycles.samples=24; sc.cycles.use_denoising=True; sc.render.resolution_x=520; sc.render.resolution_y=1000
    cd=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cd); sc.collection.objects.link(co); sc.camera=co; cd.lens=62
    for i,a in enumerate((8,50,185)):
        a=math.radians(a); at=Vector((0,0,.98)) if POSE=='stand' else Vector((0,-.1,.75)); co.location=at+Vector((math.sin(a)*3.9,-math.cos(a)*3.9,.25)); co.rotation_euler=(at-co.location).to_track_quat('-Z','Y').to_euler(); sc.render.filepath=PREV%i; bpy.ops.render.render(write_still=True)
