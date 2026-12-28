import json,subprocess,sys
cold=dict(size=[320,685],spp=26,key=[.86,.95,1],fill=[.55,.80,1],pad=[.10,.13,.15],shirt=[.55,.60,.62],sat=.72,val=.88)
S='skin_%s.jpg'
def p(i,sex,eth,skin,brow,hair,**k): return dict(id=str(i),seed=100+i*13,sex=sex,eth=eth,skin=S%skin,brow='eyebrow%03d'%brow,hair=hair,**{**cold,**k})
L=[
 p(7,'male','caucasian','young_caucasian_male',5,'short02',turn=14,tilt=8,hsat=.8,hval=1.0,shape={'head/head-square':.6,'chin/chin-width-incr':.5}),
 p(8,'female','african','middleage_african_female',3,'braid01',turn=-13,tilt=-9,hval=.5,old=.35),
 p(9,'female','caucasian','old_caucasian_female',2,'ponytail01',turn=6,tilt=9,old=.85,hsat=.05,hval=2.0),
 p(10,'male','asian','middleage_asian_male',7,'short02',turn=-12,tilt=5,old=.4,hsat=.3,hval=.35,shape={'head/head-round':.7}),
 p(11,'male','african','young_african_male',9,None,turn=10,tilt=-8,shape={'head/head-oval':.7}),
 p(12,'female','asian','young_asian_female',10,'toigo_blunt_bob_with_bangs',turn=-6,tilt=-7,hsat=.4,hval=.35),
 p(13,'male','caucasian','middleage_caucasian_male',6,None,turn=-15,tilt=-4,old=.5,shape={'head/head-fat-incr':.6}),
 p(14,'female','caucasian','young_caucasian_female2',12,'toigo_curled_under_bob',turn=12,tilt=-6,hsat=.62,hval=.75,shape={'head/head-round':.6}),
 p(15,'male','african','old_african_male',1,'short01',turn=5,tilt=8,old=.85,hsat=.05,hval=1.8),
 p(16,'female','asian','old_asian_female',2,'rehmanpolanski_hair_bun_brown',turn=-10,tilt=6,old=.8,hsat=.08,hval=1.7),
 p(17,'male','caucasian','young_caucasian_male2',8,'short04',turn=7,tilt=-9,hsat=.9,hval=.7,shape={'nose/nose-hump-incr':.7}),
 p(18,'female','african','young_african_female_bare',12,None,turn=13,tilt=7,shape={'head/head-diamond':.6}),
 p(19,'female','caucasian','middleage_caucasian_female_bare',4,'elvs_french_braid_variation',turn=-8,tilt=9,old=.25,hsat=.7,hval=.55),
 p(20,'male','asian','old_asian_male',3,None,turn=8,tilt=-5,old=.85),
 p(21,'male','african','middleage_african_male_bare',11,'short04',turn=-14,tilt=7,old=.3,hval=.4,shape={'head/head-square':.7,'head/head-fat-incr':.4}),
 p(22,'female','asian','middleage_asian_female_bare',9,'ponytail01',turn=11,tilt=5,old=.2,hsat=.3,hval=.3,shape={'head/head-rectangular':.6}),
 p(23,'male','caucasian','old_caucasian_male_bare',10,None,turn=-4,tilt=-9,old=.7,shape={'head/head-rectangular':.6}),
 p(24,'female','african','old_african_female',6,'afro01',turn=9,tilt=6,old=.8,hsat=.05,hval=2.2)]
for q in L:
    if len(sys.argv)>1 and q['id'] not in sys.argv[1].split(','): continue
    q['out']=f"/tmp/sl/p{q['id']}.png"; q['head']=.10+(q['seed']%7-3)*.004
    r=subprocess.run(['bash','/tmp/sl/t.sh',json.dumps(q)],capture_output=True,text=True); print(q['id'],[l for l in (r.stdout+r.stderr).split('\n') if 'rror' in l or 'MISSING' in l][:3],flush=True)
