# Ruiz, counting, under his own grave. He has been put back eight hundred times and this is what has lasted:
# the numbers go up by one, except that one is said twice, and one is missing. Then, if he is stood on, he stops,
# and starts again from the beginning.
#   python3 under.py lines -> lines.json    node say.mjs lines.json    python3 under.py press  -> assets/audio/under_*.mp3
# Voice: Kokoro-82M (Apache-2.0), run offline, as in crew.py. Nobody real is imitated.
import json,sys,os,subprocess,wave
import numpy as np
from scipy.signal import butter,sosfilt,fftconvolve
T='/tmp/tts/'; OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../assets/audio/'); SR=24000
A='Four hundred and twelve thousand, six hundred and '; UP=[A+n+'.' for n in ['eight','nine','ten','eleven','twelve','twelve','thirteen','fourteen','sixteen','seventeen','eighteen','nineteen']]; NEW=['One.','Two.','Three.','Four.','Five.','Six.','Seven.','Eight.','Nine.','Ten.','Eleven.','Twelve.','Thirteen.','Fourteen.']
ALL=UP+NEW
if sys.argv[1]=='lines': json.dump([dict(out=T+f'u_{i:02d}',voice='am_michael',speed=.80,parts=[[p,.1]]) for i,p in enumerate(ALL)],open(T+'lines.json','w'))
else:
    R=np.random.default_rng(9); m=int(.7*SR); ir=sosfilt(butter(2,900,fs=SR,output='sos'),R.normal(size=m))*np.exp(-np.arange(m)/SR/.13); ir/=np.sqrt((ir**2).sum())
    for i in range(len(ALL)):
        a=np.fromfile(T+f'u_{i:02d}.f32','<f4'); k=np.where(np.abs(a)>.02*np.abs(a).max())[0]; a=a[max(0,k[0]-600):k[-1]+1600]
        a=np.interp(np.arange(0,len(a),.86),np.arange(len(a)),a); a/=np.abs(a).max()                  # lower, and slower with it
        t=np.arange(len(a))/SR; rough=1+.28*np.sign(np.sin(2*np.pi*43*t+2*np.sin(7*t))); x=np.tanh(a*2.2*rough)
        x=np.r_[x,np.zeros(m)]; lo=sosfilt(butter(3,[90,1250],'bandpass',fs=SR,output='sos'),x); hi=sosfilt(butter(2,[1250,2900],'bandpass',fs=SR,output='sos'),x)*.30; x=lo+hi      # a good deal of earth, but the words get through it
        x=x+fftconvolve(x,ir)[:len(x)]*.45; x=x/np.abs(x).max()*.85; w=wave.open(T+'_u.wav','wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x*32767).astype('<i2').tobytes()); w.close()
        subprocess.run(['ffmpeg','-v','error','-y','-i',T+'_u.wav','-b:a','40k','-map_metadata','-1',OUT+f'under_{i:02d}.mp3'],check=True); print(ALL[i],round(len(x)/SR,2),os.path.getsize(OUT+f'under_{i:02d}.mp3')//1024,'KB')
