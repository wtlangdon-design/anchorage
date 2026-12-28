import json,subprocess
base=dict(size=[320,685],spp=36)
cold=dict(key=[.86,.95,1],fill=[.55,.80,1],pad=[.10,.13,.15],shirt=[.55,.60,.62],sat=.72,val=.88)
L=[
 dict(id='w',seed=5,sex='female',eth='caucasian',skin='skin_young_caucasian_female_bare.jpg',brow='eyebrow012',hair='long01',hval=.62,hsat=.8,blanket=[.42,.34,.25],size=[640,1370],spp=48,key=[1,.80,.55],fill=[1,.62,.34],pad=[.30,.19,.11],shirt=[.70,.62,.50],kp=5.6,fp=2.2,ap=2.8,turn=6,tilt=7,nod=6,shape={'head/head-oval':.6,'nose/nose-scale-horiz-decr':.3,'mouth/mouth-lowerlip-volume-incr':.3}),
 dict(id='1',seed=21,sex='male',eth='african',skin='skin_middleage_african_male.jpg',brow='eyebrow006',hair='short04',turn=-7,tilt=-5,**cold),
 dict(id='2',seed=33,sex='female',eth='asian',skin='skin_middleage_asian_female.jpg',brow='eyebrow011',hair='long01',turn=5,tilt=6,hsat=.4,hval=.35,**cold),
 dict(id='3',seed=48,sex='male',eth='caucasian',skin='skin_old_caucasian_male.jpg',old=.8,brow='eyebrow001',hair='short02',turn=9,tilt=4,hsat=.1,hval=1.6,**cold),
 dict(id='4',seed=57,sex='female',eth='african',skin='skin_young_african_female.jpg',brow='eyebrow004',hair='afro01',turn=-9,tilt=-6,**cold),
 dict(id='5',seed=64,sex='male',eth='asian',skin='skin_young_asian_male.jpg',brow='eyebrow008',hair='culturalibre_hair_02',turn=4,tilt=-7,hsat=.4,hval=.4,**cold),
 dict(id='6',seed=79,sex='female',eth='caucasian',skin='skin_middleage_caucasian_female.jpg',brow='eyebrow011',hair='ponytail01',old=.3,turn=-5,tilt=5,**cold)]
import sys
for p in L:
    if len(sys.argv)>1 and p['id'] not in sys.argv[1]: continue
    q={**base,**p,'out':f"/tmp/sl/p{p['id']}.png"}; r=subprocess.run(['bash','/tmp/sl/t.sh',json.dumps(q)],capture_output=True,text=True); print(p['id'],[l for l in r.stdout.split('\n') if 'rror' in l or 'MISSING' in l][:3],flush=True)
