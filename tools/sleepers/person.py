# Renders one invented sleeping person, from MakeHuman CC0 parts, with Blender's path tracer.
import bpy,gzip,json,struct,sys,math,random,os
import numpy as np
from mathutils import Matrix,Vector
A='/tmp/np/ara3d-data-1.4.0/package/assets/'; TX=A+'textures/'; TG='/tmp/mh/makehuman/data/targets/'
DT={'Uint32Array':'<u4','Float32Array':'<f4','Uint8Array':'u1','Int16Array':'<i2','Uint16Array':'<u2'}
def pack(f):
    d=gzip.decompress(open(A+f,'rb').read()); n=struct.unpack('<I',d[4:8])[0]; h=json.loads(d[8:8+n]); o=8+n
    return h['meta'],{a['name']:np.frombuffer(d,DT[a['type']],a['length'],o+a['offset']).copy() for a in h['arrays']}
def target(V,name,w):
    p=TG+name+'.target'
    if not os.path.exists(p): print('MISSING',name); return
    for l in open(p):
        if l[0]=='#' or not l.strip(): continue
        i,x,y,z=l.split(); V[int(i)]+=w*np.array([float(x),float(y),float(z)])
P=json.loads(sys.argv[sys.argv.index('--')+1]); rnd=random.Random(P['seed'])
M,B=pack('base.pack'); V=B['positions'].reshape(-1,3).astype(float)
g=P['sex']; e=P['eth']; ag=P.get('age','young'); o=P.get('old',0)
target(V,f'macrodetails/{e}-{g}-young',1-o); target(V,f'macrodetails/universal-{g}-young-averagemuscle-averageweight',1-o)
if o: target(V,f'macrodetails/{e}-{g}-old',o); target(V,f'macrodetails/universal-{g}-old-averagemuscle-averageweight',o)
for k,w in P.get('shape',{}).items(): target(V,k,w)
# nobody is symmetrical, and nobody is average
for s in 'lr':
    for n,a in [('cheek/%s-cheek-volume-incr',.25),('cheek/%s-cheek-bones-incr',.35),('eyes/%s-eye-bag-incr',.45),('eyes/%s-eye-eyefold-convex',.3)]: target(V,n%s,rnd.random()*a)
for n in ['nose/nose-hump-incr','nose/nose-width2-incr','nose/nose-point-up','chin/chin-width-incr','chin/chin-prominent-incr','mouth/mouth-upperlip-volume-incr','mouth/mouth-lowerlip-volume-incr','head/head-fat-decr','head/head-oval']: target(V,n,rnd.random()*.35)
E='expression/units/'+e+'/'
for s in ('left','right'): target(V,E+f'eye-{s}-closure',1.0)
target(V,E+'mouth-parling',P.get('part',.18)); target(V,E+'eyebrows-left-inner-up',.22); target(V,E+'eyebrows-right-inner-up',.18); target(V,E+'mouth-depression',.12)
rest=V.copy()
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
def rot(root,axis,deg):
    global V
    p=J(root+'____head'); ids=[k for k,n in enumerate(names) if under(n,root)]; w=W[:,ids].sum(1)[:,None]
    R=np.array(Matrix.Rotation(math.radians(deg),3,axis)); V=V*(1-w)+((V-p)@R.T+p)*w
# lying straight: arms down by the sides, chin a little sunk, head rolled to one shoulder
for s,d in (('L',1),('R',-1)):
    rot('clavicle.'+s,'Z',-6*d); rot('upperarm01.'+s,'Z',-P.get('arm',33)*d); rot('lowerarm01.'+s,'Z',-6*d); rot('lowerarm01.'+s,'X',-10)
rot('neck01','X',P.get('nod',5)); rot('head','Z',P.get('tilt',5)); rot('head','Y',P.get('turn',8)); rot('head','X',P.get('nod2',3))
S=.1
def fit(f):
    m,a=pack(f); r=a['refs'].reshape(-1,3); w=a['weights'].reshape(-1,3); off=a['offsets'].reshape(-1,3)
    sc=np.array([abs(rest[m['scale'][k][0]][k]-rest[m['scale'][k][1]][k])/m['scale'][k][2] for k in range(3)])
    # offsets are in the pose the head was in: turn them with the head
    p=(V[r]*w[...,None]).sum(1); R=headR; return m,a,p+(off*sc)@R.T
a0=[J('head____head'),J('head____tail')]
def basis(X): # from three far-apart head vertices
    a,b,c=[X[i] for i in HV]; x=(b-a)/np.linalg.norm(b-a); n=np.cross(x,c-a); n/=np.linalg.norm(n); return np.stack([x,np.cross(n,x),n],1)
HV=[791,5399,962]; HV=[5399,11998,962]
headR=basis(V)@basis(rest).T
def mesh(name,verts,fs,fv,uvs,fuv,mat,keep=None):
    faces=[];uvl=[];o=0
    for n in map(int,fs):
        v=fv[o:o+n]; u=fuv[o:o+n]; o+=n
        if len(set(v))<3 or (keep is not None and not all(keep[k] for k in v)): continue
        if n==4 and v[3]==v[0]: v=v[:3];u=u[:3]
        faces.append([int(k) for k in v]); uvl+= [tuple(uvs[k]) for k in u]
    me=bpy.data.meshes.new(name); me.from_pydata([(x*S,-z*S,y*S) for x,y,z in verts],[],faces); l=me.uv_layers.new()
    for i,u in enumerate(uvl): l.data[i].uv=u
    me.materials.append(mat); me.shade_smooth(); ob=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(ob); return ob
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
def material(name): m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree.nodes; return m,n,m.node_tree.links,n['Principled BSDF']
def img(n,f,cs='sRGB'): t=n.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(TX+f); t.image.colorspace_settings.name=cs; return t
# skin: a scan for the colour, blood under it, oil on it, pores in it
sk,n,l,b=material('skin'); t=img(n,P['skin']); hs=n.new('ShaderNodeHueSaturation'); hs.inputs['Saturation'].default_value=P.get('sat',.92); hs.inputs['Value'].default_value=P.get('val',.95); l.new(t.outputs[0],hs.inputs['Color']); l.new(hs.outputs[0],b.inputs['Base Color'])
b.inputs['Subsurface Weight'].default_value=.22; b.inputs['Subsurface Radius'].default_value=(1.0,.32,.16); b.inputs['Subsurface Scale'].default_value=.010; b.inputs['Roughness'].default_value=.46; b.inputs['Specular IOR Level'].default_value=.45
tc=n.new('ShaderNodeTexCoord'); prev=None
for scale,dist,st in ((900,.00035,.35),(260,.0007,.25),(60,.0015,.12)):
    no=n.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value=scale; no.inputs['Detail'].default_value=4; l.new(tc.outputs['Object'],no.inputs['Vector']); bu=n.new('ShaderNodeBump'); bu.inputs['Strength'].default_value=st; bu.inputs['Distance'].default_value=dist; l.new(no.outputs[0],bu.inputs['Height'])
    if prev: l.new(prev.outputs[0],bu.inputs['Normal'])
    prev=bu
l.new(prev.outputs[0],b.inputs['Normal'])
rn=n.new('ShaderNodeTexNoise'); rn.inputs['Scale'].default_value=22; l.new(tc.outputs['Object'],rn.inputs['Vector']); mr=n.new('ShaderNodeMapRange'); mr.inputs['To Min'].default_value=.36; mr.inputs['To Max'].default_value=.60; l.new(rn.outputs[0],mr.inputs['Value']); l.new(mr.outputs[0],b.inputs['Roughness'])
fs=np.full(len(B['faceVerts'])//4,4); uv=B['uvs'].reshape(-1,2)
BODY=1; 
# a thin sleeping shirt: the body's own surface, let out, with cloth folds in it
cl,n,l,b=material('shirt'); c=P.get('shirt',(.62,.64,.62)); b.inputs['Base Color'].default_value=(*c,1); b.inputs['Roughness'].default_value=.92; b.inputs['Sheen Weight'].default_value=.3
tc=n.new('ShaderNodeTexCoord'); mp=n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(1.0,1,.42); l.new(tc.outputs['Object'],mp.inputs['Vector']); w1=n.new('ShaderNodeTexNoise'); w1.inputs['Scale'].default_value=9; w1.inputs['Detail'].default_value=3; w1.inputs['Distortion'].default_value=1.6; l.new(mp.outputs[0],w1.inputs['Vector']); bu=n.new('ShaderNodeBump'); bu.inputs['Strength'].default_value=.85; bu.inputs['Distance'].default_value=.011; l.new(w1.outputs[0],bu.inputs['Height'])
wv=n.new('ShaderNodeTexNoise'); wv.inputs['Scale'].default_value=1400; l.new(tc.outputs['Object'],wv.inputs['Vector']); b2=n.new('ShaderNodeBump'); b2.inputs['Strength'].default_value=.3; b2.inputs['Distance'].default_value=.0006; l.new(wv.outputs[0],b2.inputs['Height']); l.new(bu.outputs[0],b2.inputs['Normal']); l.new(b2.outputs[0],b.inputs['Normal'])
neck=J('neck01____head'); ank=J('lowerleg01.L____tail'); el=[J('lowerarm01.%s____head'%s) for s in 'LR']; sh=[J('upperarm01.%s____head'%s) for s in 'LR']
arm=np.zeros(len(V))
for s in 'LR': arm=np.maximum(arm,W[:,[k for k,nm in enumerate(names) if under(nm,'lowerarm01.'+s)]].sum(1))
hd=W[:,[k for k,nm in enumerate(names) if under(nm,'neck01')]].sum(1)
collar=neck[1]+.02+.55*np.abs(V[:,0])/abs(sh[0][0]); keep=(arm<.35)&(hd<.45)&(V[:,1]<collar)&(V[:,1]>ank[1])
inner=(arm<.25)&(hd<.30)&(V[:,1]<collar-.35)&(V[:,1]>ank[1])
fvb=B['faceVerts'].reshape(-1,4); kb=~inner[fvb].all(1)
body=mesh('body',V,fs[kb],fvb[kb].reshape(-1),uv,B['faceUVs'].reshape(-1,4)[kb].reshape(-1),sk); md=body.modifiers.new('s','SUBSURF'); md.levels=md.render_levels=2
sv=V.copy(); ce=J('spine01____head'); 
shirt=mesh('shirt',sv,fs,B['faceVerts'],uv,B['faceUVs'],cl,keep); d=shirt.modifiers.new('w','DISPLACE'); d.strength=.010; d.mid_level=0
sm=shirt.modifiers.new('sm','SMOOTH'); sm.iterations=6; sm.factor=.6; d2=shirt.modifiers.new('w2','DISPLACE'); d2.strength=.004; d2.mid_level=0; so=shirt.modifiers.new('so','SOLIDIFY'); so.thickness=.003; md=shirt.modifiers.new('s','SUBSURF'); md.levels=md.render_levels=2
tx=bpy.data.textures.new('f','CLOUDS'); tx.noise_scale=.11; d3=shirt.modifiers.new('w3','DISPLACE'); d3.texture=tx; d3.strength=.007; d3.mid_level=.5
def cards(f,texfile,tint,rough,dye=None,sat=1,val=1):
    m,a,p=fit(f); mt,n,l,b=material(f); t=img(n,texfile); h=n.new('ShaderNodeHueSaturation'); h.inputs['Saturation'].default_value=sat; h.inputs['Value'].default_value=val; l.new(t.outputs[0],h.inputs['Color'])
    mx=n.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='MULTIPLY'; mx.inputs[0].default_value=1; l.new(h.outputs[0],mx.inputs[6]); mx.inputs[7].default_value=(*tint,1); l.new(mx.outputs[2],b.inputs['Base Color']); l.new(t.outputs[1],b.inputs['Alpha']); b.inputs['Roughness'].default_value=rough; b.inputs['Specular IOR Level'].default_value=.35
    ob=mesh(f,p,a['faceSizes'],a['faceVerts'],a['uvs'].reshape(-1,2),a['faceUVs'],mt); 
    return ob
cards('proxies/eyebrows_%s.pack'%P['brow'],'eyebrows_%s.png'%P['brow'],P.get('browtint',(1,1,1)),.8)
cards('proxies/eyelashes_%s.pack'%P.get('lash','eyelashes02'),'eyelashes_%s.png'%P.get('lash','eyelashes02'),(1,1,1),.6)
if P.get('hair'): cards('proxies/hair_%s.pack'%P['hair'],'hair_%s.png'%P['hair'],P.get('hairtint',(1,1,1)),.66,sat=P.get('hsat',1),val=P.get('hval',1))
# the bed of the pod: padded, close behind, so that the light has something to fall on
pd,n,l,b=material('pad'); b.inputs['Base Color'].default_value=(*P.get('pad',(.20,.22,.23)),1); b.inputs['Roughness'].default_value=.7
back=max(-V[(V[:,1]>ce[1])&(arm<.2)][:,2])*S
top=V[B['faceVerts']].max(0)[1]*S
bpy.ops.mesh.primitive_plane_add(size=1); pl=bpy.context.object; pl.rotation_euler=(math.pi/2,0,0); pl.scale=(1.5,3,1); pl.location=(0,back+.035,top-.9); pl.data.materials.append(pd)
tc=n.new('ShaderNodeTexCoord'); vo=n.new('ShaderNodeTexWave'); vo.inputs['Scale'].default_value=2.6; vo.bands_direction='Z' ; vo.wave_profile='SIN'; l.new(tc.outputs['Object'],vo.inputs['Vector']); mp=n.new('ShaderNodeMapping'); mp.inputs['Rotation'].default_value=(math.pi/2,0,0); l.new(tc.outputs['Object'],mp.inputs['Vector']); l.new(mp.outputs[0],vo.inputs['Vector']); bu=n.new('ShaderNodeBump'); bu.inputs['Distance'].default_value=.05; l.new(vo.outputs[1],bu.inputs['Height']); l.new(bu.outputs[0],b.inputs['Normal'])
# a thermal blanket, drawn up to the chest: the smoothed envelope of whoever is under it
import numpy.random as npr; R_=npr.default_rng(P['seed'])
nx,nz=260,420; hw=.46; ztop=(sh[0][1]*S)-P.get('tuck',.015); zbot=ztop-1.25
X=np.linspace(-hw,hw,nx); Z=np.linspace(ztop,zbot,nz); H=np.full((nz,nx),-(back+.03))
bv=V[:13380]; bx,by,bz=bv[:,0]*S,bv[:,2]*S,bv[:,1]*S
for f_ in B['faceVerts'].reshape(-1,4):
    if f_.max()>=13380: continue
    for u_ in (.17,.5,.83):
        for v_ in (.17,.5,.83):
            q_=bv[f_[0]]*(1-u_)*(1-v_)+bv[f_[1]]*u_*(1-v_)+bv[f_[2]]*u_*v_+bv[f_[3]]*(1-u_)*v_
            i=int((ztop-q_[1]*S)/(ztop-zbot)*(nz-1)+.5); j=int((q_[0]*S+hw)/(2*hw)*(nx-1)+.5)
            if 0<=i<nz and 0<=j<nx: H[i,j]=max(H[i,j],q_[2]*S)
def mx(a,r):
    for ax in (0,1):
        b=a.copy()
        for k in range(1,r+1):
            b=np.maximum(b,np.roll(a,k,ax)); b=np.maximum(b,np.roll(a,-k,ax))
        a=b
    return a
def bl(a,sg):
    k=np.arange(-int(sg*3),int(sg*3)+1); w=np.exp(-k*k/(2*sg*sg)); w/=w.sum()
    for ax in (0,1): a=np.apply_along_axis(lambda v: np.convolve(np.pad(v,len(k)//2,'edge'),w,'valid'),ax,a)
    return a
H0_=bl(mx(H,15),9)+.030
def noise(sx,sz):
    n=R_.normal(size=(nz,nx)); n=bl2(n,sx,sz); return n/n.std()
def bl2(a,sx,sz):
    for ax,sg in ((0,sz),(1,sx)):
        k=np.arange(-int(sg*3)-1,int(sg*3)+2); w=np.exp(-k*k/(2*sg*sg)); w/=w.sum(); a=np.apply_along_axis(lambda v: np.convolve(np.pad(v,len(k)//2,'wrap'),w,'valid'),ax,a)
    return a
fold=-np.abs(noise(30,8))*.0045-np.abs(noise(10,40))*.0035+noise(5,4)*.0008
H2=H0_+bl(fold,1.6); edge=np.exp(-((Z-ztop)/.010)**2)[:,None]; hem=np.exp(-((Z-(ztop-.045))/.0035)**2)[:,None]; H2+=edge*.004-hem*.003
sag=(bl2(R_.normal(size=(1,nx)).repeat(3,0),16,.4)[0]); sag=sag/abs(sag).max()*.010
vb=[(X[j],-H2[i,j],Z[i]+sag[j]*max(0,1-i/60)-.03*(1-(X[j]/.22)**2 if abs(X[j])<.22 else 0)*max(0,1-i/90)) for i in range(nz) for j in range(nx)]
fb=[(i*nx+j,i*nx+j+1,(i+1)*nx+j+1,(i+1)*nx+j) for i in range(nz-1) for j in range(nx-1)]
bm=bpy.data.meshes.new('blanket'); bm.from_pydata(vb,[],fb); bm.shade_smooth(); bo=bpy.data.objects.new('blanket',bm); sc.collection.objects.link(bo)
bk,n,l,b=material('blanket'); b.inputs['Base Color'].default_value=(*P.get('blanket',(.34,.40,.43)),1); b.inputs['Roughness'].default_value=.85; b.inputs['Sheen Weight'].default_value=.5
tc=n.new('ShaderNodeTexCoord'); wv=n.new('ShaderNodeTexNoise'); wv.inputs['Scale'].default_value=700; l.new(tc.outputs['Object'],wv.inputs['Vector']); b2=n.new('ShaderNodeBump'); b2.inputs['Strength'].default_value=.5; b2.inputs['Distance'].default_value=.0012; l.new(wv.outputs[0],b2.inputs['Height']); l.new(b2.outputs[0],b.inputs['Normal']); bm.materials.append(bk); so=bo.modifiers.new('so','SOLIDIFY'); so.thickness=.007; so.offset=-1
# light: a strip over the head and to one side, and what comes back off the lid
def area(loc,at,size,size_y,power,col):
    L=bpy.data.lights.new('a','AREA'); L.shape='RECTANGLE'; L.size=size; L.size_y=size_y; L.energy=power; L.color=col; o=bpy.data.objects.new('a',L); o.location=loc; o.rotation_euler=(Vector(at)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); sc.collection.objects.link(o)
face=(0,-J('head____head')[2]*S-.09,top-.12); k=P.get('key',(1,.98,.95)); q=P.get('fill',(.75,.88,1))
area((-.34,face[1]-.42,top+.12),face,.55,.10,P.get('kp',5.5),k); area((.36,face[1]-.30,top-.75),(0,face[1],top-.45),.10,.9,P.get('fp',1.6),q); area((0,face[1]-1.0,top-.5),(0,face[1],top-.45),1.0,1.6,P.get('ap',3.2),q)
sc.world=bpy.data.worlds.new('w'); sc.world.use_nodes=True; sc.world.node_tree.nodes['Background'].inputs[0].default_value=(.02,.025,.03,1)
W0,H0=P['size']; wid=P.get('wide',.50); cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); sc.camera=co
hh=wid*H0/W0; dist=2.4; cy=top+P.get('head',.10)-hh/2; co.location=(0,face[1]-dist,cy); co.rotation_euler=(math.pi/2,0,0); cam.sensor_fit='VERTICAL'; cam.sensor_height=24; cam.lens=24*dist/hh
if P.get('crop'): cam.lens*=P['crop']; co.location=(0,face[1]-dist,top-.13)
r=sc.render; r.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=P.get('spp',48); sc.cycles.use_denoising=True; sc.cycles.max_bounces=5; sc.cycles.transparent_max_bounces=24; r.resolution_x=W0; r.resolution_y=H0; r.image_settings.file_format='PNG'; r.filepath=P['out']; sc.view_settings.view_transform='AgX' if P.get('agx',1) else 'Standard'; sc.view_settings.exposure=P.get('ev',0)
bpy.ops.render.render(write_still=True)
