import json,subprocess,sys
suit=(.42,.40,.34); S='skin_%s.jpg'
base=dict(size=[560,700],wide=.335,head=.045,spp=56,shirt=suit)
def p(i,sex,eth,skin,brow,hair,**k): return dict(base,id=i,seed=k.pop('seed'),sex=sex,eth=eth,skin=S%skin,brow='eyebrow%03d'%brow,hair=hair,**k)
def soft(sm=.6,lid=.18,**k): return {**{f'eye-{a}-closure':lid for a in ('left','right')},**{f'eyebrows-{a}-inner-up':.22 for a in ('left','right')},'mouth-corner-puller':sm,**k}
L=[p('ruiz','male','caucasian','middleage_caucasian_male',12,'culturalibre_hair_02',seed=21,ringup=-.030,old=.12,eyes='darkbrown',val=.80,sat=1.12,hval=.55,turn=-9,tilt=4,gaze=[4,1],look=soft(.85,.20),shape={'nose/nose-hump-incr':.45,'head/head-oval':.4,'chin/chin-prominent-incr':.3}),
 p('okonkwo','female','african','young_african_female',1,'afro01',seed=33,eyes='darkbrown',hval=.34,turn=8,tilt=-5,gaze=[-3,1],look=soft(.75,.27),shape={'head/head-round':.35,'eyes/l-eye-bag-incr':.6,'eyes/r-eye-bag-incr':.6}),
 p('demir','male','caucasian','middleage_caucasian_male_bare',9,'short01',seed=47,ringup=-.034,old=.42,eyes='brown',val=.84,sat=1.05,hval=.42,turn=11,tilt=-2,gaze=[-5,1],look=soft(.35,.22),shape={'head/head-square':.35,'head/head-fat-incr':.45,'nose/nose-width2-incr':.6,'nose/nose-hump-incr':.4,**{f'ears/{a}-ear-{k}':x for a in 'lr' for k,x in (('scale-decr',2.6),('scale-depth-decr',1.6),('wing-decr',1.5))}}),
 p('raman','female','caucasian','middleage_asian_female',1,'culturalibre_hair_01',seed=58,old=.05,eyes='brown',val=.66,sat=1.12,hval=.6,turn=-12,tilt=-5,gaze=[4,1],look=soft(.55,.18),shape={'head/head-oval':.7,'eyes/l-eye-scale-incr':.3,'eyes/r-eye-scale-incr':.3}),
 p('lind','female','caucasian','old_caucasian_female',1,'toigo_blunt_bob',seed=64,old=.60,eyes='grey',hval=1.7,hsat=.10,bval=1.7,bsat=.3,turn=9,tilt=5,gaze=[-4,1],look=soft(.75,.22),shape={'head/head-round':.3,'eyes/l-eye-trans-down':3.0,'eyes/l-eye-trans-out':.6}),
 p('vantaa','female','caucasian','middleage_caucasian_female',1,'ponytail01',seed=77,black=1,old=.34,eyes='bluegreen',hval=1.25,hsat=.55,bval=1.3,turn=-3,tilt=1,gaze=[1,0],look=soft(.30,.14),shape={'head/head-diamond':.3,'cheek/l-cheek-bones-incr':.5,'cheek/r-cheek-bones-incr':.5,'chin/chin-prominent-incr':.3})]
for q in L:
    if len(sys.argv)>1 and q['id'] not in sys.argv[1].split(','): continue
    q['out']=f"/tmp/fc/{q['id']}_w.png"
    r=subprocess.run(['/tmp/bv/bin/python','/tmp/fc/portrait.py','--',json.dumps(q)],capture_output=True,text=True); print(q['id'],[l for l in (r.stdout+r.stderr).split('\n') if 'rror' in l or 'MISSING' in l][:3],flush=True)
