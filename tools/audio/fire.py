# The burn going past: a roar that swells and dies, and wood splitting in it. python3 tools/audio/fire.py
import numpy as np, subprocess, wave, os
from scipy.signal import butter, sosfilt
SR=44100; N=SR*17; R=np.random.default_rng(8); t=np.arange(N)/SR
band=lambda x,a,b: sosfilt(butter(2,[a,b],'bandpass',fs=SR,output='sos'),x)
env=np.interp(t,[0,2,7.5,10,12.5,17],[0,.18,1,.85,.22,0])**1.3
out=[]
for ch in range(2):
    n=R.normal(size=N); flut=1+.35*np.sin(2*np.pi*1.7*t+ch)+.2*np.sin(2*np.pi*4.3*t+ch*2); roar=(band(n,38,170)*3.2+band(n,170,900)*.8*flut+band(n,2200,7000)*.13*flut)*env
    c=np.zeros(N)
    for i in R.integers(0,N-6000,900):
        if R.random()<env[i]**.6+.05: L=R.integers(200,2600); c[i:i+L]+=R.normal(size=L)*np.exp(-np.arange(L)/(L/6))*R.random()**3*.9
    out.append(roar+band(c,500,9000)*1.1)
y=np.stack(out,1); y=np.tanh(y/np.abs(y).max()*2)*.7
w=wave.open('/tmp/_f.wav','wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((y*32767).astype('<i2').tobytes()); w.close()
subprocess.run(['ffmpeg','-v','error','-y','-i','/tmp/_f.wav','-b:a','96k','-map_metadata','-1',os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../assets/audio/fire.mp3')],check=True)
