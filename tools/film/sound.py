"""Original 28 s stereo score, vehicle sound and gate cues."""
import numpy as np
from scipy.signal import butter,sosfilt,fftconvolve
from scipy.io.wavfile import write
sr=48000
n=28*sr
clock=np.arange(n)/sr
sound=np.zeros((n,2))
rng=np.random.default_rng(723)
sin=np.sin
p=np.pi*2
def hz(k): return 440*(2**((k-69)/12))
def phase(f,t):
 return p*f*t if np.isscalar(f) else (p/sr)*np.cumsum(f)
def window(t,attack=0.02,release=0.04):
 return np.sin(np.pi*.5*np.clip(t/attack,0,1))**2*np.sin(np.pi*.5*np.clip((t[-1]-t)/release,0,1))**2
def ts(d):return np.arange(int(sr*d))/sr
def mix(start,signal,pan=0):
 left=int(sr*start);right=min(n,left+len(signal));v=signal[:right-left]
 sound[left:right,0]+=v*np.sqrt(.5-.5*pan)
 sound[left:right,1]+=v*np.sqrt(.5+.5*pan)
def noise(t,cutoff):
 z=sosfilt(butter(3,cutoff,fs=sr,btype='bandpass',output='sos'),rng.normal(size=len(t)))
 return z/np.std(z)
def pluck(a,k,gain,d=2.1,pan=0,tail=.49):
 t=ts(d)
 y=phase(hz(k),t)
 v=sin(y+.43*sin(2.01*y)*np.exp(-6*t))+.25*sin(y*2.004)*np.exp(-3*t)+.115*sin(y*3.012)*np.exp(-14*t)
 mix(a,v*np.exp(-t/tail)*window(t,.008,.18)*gain,pan)
def signal(time,notes):
 for i,k in enumerate(notes):
  a=time+.133*i
  pluck(a,k,.135,1.63,(-1)**i*.19,.38)
  pluck(a+.014,k+12,.041,1.18,.35*(-1)**(i+1),.23)
  pluck(a+.35,k,.018,1.2,.42*(-1)**(i+1),.27)
# A gentle pulse and sustained, slightly detuned chords.
beat=2/3
chords=[(30,[54,57,61,68]),(26,[50,57,61,66]),(33,[52,57,61,71]),(28,[52,56,59,66]),(30,[54,57,61,68]),(26,[50,57,61,66]),(33,[52,57,61,71]),(28,[52,56,59,66]),(26,[50,57,61,66]),(28,[52,56,59,66])]
for i,(key,notes) in enumerate(chords):
 a=i*4*beat
 if i==9:a=23.34
 t=ts(4.15 if i<9 else 3.1)
 for j,k in enumerate(notes):
  for r in [-1,1]:
   y=phase(hz(k)*(1+r*.0021+.0009*sin(3*t+j)),t)
   v=.021 if k<64 else .012
   mix(a+.021*j,(sin(y)+.107*sin(y*2.001))*v*window(t,.75,1.54),r*.64)
 t=ts(2.78 if i<9 else 1.74)
 y=phase(hz(key),t)
 v=sin(y)+.31*sin(y*2)+.11*sin(y*3)
 mix(a,v*window(t,.11,.64)*.115*(.88-.12*np.cos(t*p/beat)))
 for kk in range(4):
  when=a+kk*beat
  if 13.6<when<16 or 19.4<when<21.3 or when>24.9:continue
  if kk==0 or kk==2 or (kk==3 and i in [2,3,8]):
   t=ts(.58);k=sin(phase(52+65*np.exp(-t*32),t))
   mix(when,k*np.exp(-t*8.8)*window(t,.006,.08)*.205)
  if i>=1 and kk in [1,3]:
   t=ts(.16)
   mix(when,(noise(t,[500,3480])+.58*noise(t,[140,350]))*.021*np.exp(-t*24)*window(t,.004,.05),.16)
  if i in [0,2,3,4,6,8,9]:
   t=ts(.13)
   mix(when+beat/2,noise(t,[4640,8400])*np.exp(-t*26)*window(t,.002,.06)*.013,-.43)
 for off,ind in [(0,0),(1.5,2),(2,1),(3.5,3)]:
  when=a+off*beat
  if 13.5<when<16.2 or 19.3<when<21.5 or 4<when<6.7 or when>24.4:continue
  pluck(when,notes[ind]+12,.034,2,.35*(-1)**ind)
  pluck(when+.32,notes[ind]+12,.014,1.27,-.7*(-1)**ind)
# Engine and rolling sound follow the car's movement.
tt=clock
def curve(t,v):return np.interp(tt,t,v)
speed=curve([0,1.9,3.94,6.01,7.9,12.55,14.24,16,17.42,19,21.04,23.4,25.6,28],[.77,.77,0,0,.65,.65,0,0,.5,0,0,1,1,0])
power=curve([0,1.97,3.57,5.9,6.3,7.85,8.8,10.48,11.7,14.1,15.91,16.53,18.94,20.73,21.3,23.3,23.55,25.2,25.7,28],[.35,.56,.09,.07,.44,.63,.39,.59,.42,.03,.04,.41,.02,.02,.61,1,.67,1,.0,0])
vol=curve([0,2.9,4.23,6.22,7.45,8.8,9.86,11.27,14.15,17.5,19.4,21.06,22.5,24,25.63,28],[.38,.79,.23,.37,.6,.97,.88,.48,.24,.37,.16,.31,.89,.44,0,0])
y=phase(35+speed*19+power*44+.45*sin(tt*12)+.2*noise(tt,[1,35]),tt)
hum=0
for i,l in [(1,.53),(2,.76),(2.5,.12),(3,.44),(4,.18),(5,.094),(6,.081),(7,.046),(8,.061)]:
 hum+=l*sin(y*i+.27*sin(y*.5+i)+.16*np.cos(42*tt+i)+i)
v=vol*(.072*hum+.028*noise(tt,[58,320])+.022*speed*noise(tt,[350,1580])+.005*speed*noise(tt,[3000,6200]))
sound[:,0]+=v*(.78+.18*sin(1.64*tt))
sound[:,1]+=v*(.78-.18*sin(1.64*tt))
# Gate mechanism, recognition sweep and confirmations.
for when in [5.35,20.0]:
 t=ts(1.26)
 freq=phase(149+48*sin(t*2.6),t)
 mix(when,(sin(freq)+.28*sin(2.06*freq)+.18*sin(3*freq)+.6*noise(t,[220,760]))*.026*window(t,.16,.31),-.5)
 for off in [0,1.18]:
  t=ts(.24);mix(when+off,(noise(t,[120,670])+.72*sin(t*p*75))*window(t,.003,.08)*np.exp(-t*25)*.079,-.36)
t=ts(1.35)
mix(3.97,(sin(phase(480+t*280,t))*.017+noise(t,[1700,2640])*.009)*window(t,.5,.59),.265)
for when in [3.62,7.78,10.39,16.5,21.9,25.43]:
 t=ts(1.15)
 mix(when-.59,(noise(t,[70,310])*.029+noise(t,[540,1700])*.007)*window(t,.59,.56),-.18)
signal(5.28,[78,81]);signal(14.1,[73,78]);signal(19.86,[76,81,85])
for i,k in enumerate([45,52,57,61,69,76]):pluck(25.35+.046*i,k,.065 if i<4 else .047,3,.3*(-1)**i,.89)
for c in [0,1]:
 t=ts(1.32)
 rv=noise(t,[110,4600])*np.exp(-5.8*t)*window(t,.051,.12)
 rv=rv/np.linalg.norm(rv)
 sound[:,c]+=.178*fftconvolve(sound[:,c],rv)[:n]
sound*=window(clock,.084,.964)[:,None]
sound=np.tanh(sound*1.21)
sound=.84*sound/np.max(np.abs(sound))
write('sound.wav',sr,(sound*32767).astype(np.int16))
