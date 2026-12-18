"""Set the type, animate the PayBayGo wallet, and finish the 24 fps film."""
from PIL import Image,ImageDraw,ImageFont
from functools import lru_cache
from math import sin, pi
import numpy as np
import subprocess,sys
W,H=1280,720
K=2
ink='#080f1b'; snow='#f9fbff'; grey='#bac8df'; aqua='#63ffd4'; blue='#82adff'
logo=Image.open('tex/logo.png').convert('RGBA')
mark=Image.open('tex/mark.png').convert('RGBA')
def ramp(t,a,b):return max(0,min(1,(t-a)/(b-a)))
def ease(t,a,b):
 x=ramp(t,a,b)
 return x*x*(3-2*x)
def u(a):return int(round(a*K))
def pt(*args):return tuple(map(u,args))
@lru_cache(maxsize=80)
def font(n,w=550,f='geist'):
 file='tex/'+f+str(w)+'.ttf' if f!='inr' else '/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf'
 return ImageFont.truetype(file,u(n))
def slab(w,h):
 global ui,d
 ui=Image.new('RGBA',pt(w,h),(0,0,0,0))
 d=ImageDraw.Draw(ui)
def text(x,y,s,n,w=550,c=snow,align='l',face='geist'):
 f=font(n,w,face)
 d.text(pt(x,y),s,font=f,fill=c,anchor=align+'s')
def amount(x,y,s,n,align='l',c=snow):
 rupee=font(n,550,'inr')
 w=rupee.getlength('₹')/K+1
 if align=='r':x-=w+font(n,550).getlength(s)/K
 text(x,y,'₹',n,550,c,'l','inr')
 text(x+w,y,s,n,550,c)
def paste(bg,x,y,alpha=1):
 fg=ui.resize((ui.width//K,ui.height//K),Image.Resampling.LANCZOS)
 if alpha<1:fg.putalpha(fg.getchannel('A').point(lambda p:p*alpha))
 bg.paste(fg,(round(x),round(y)),fg)
@lru_cache(maxsize=12)
def brandmark(w,mono):
 orig=mark if mono else logo
 return orig.resize(pt(w,w*orig.height/orig.width),Image.Resampling.LANCZOS)
def brand(x,y,w,mono=False):
 ui.alpha_composite(brandmark(w,mono),pt(x,y))
def tick(x,y,r,p):
 d.ellipse(pt(x-r,y-r,x+r,y+r),aqua)
 a=(x-r*.48,y);b=(x-.106*r,y+.364*r);c=(x+.50*r,y-.325*r)
 for f,g,v in [(a,b,min(1,p*3)),(b,c,max(0,(p-.3333)*1.4999))]:
  if v>0:d.line([pt(*f),pt(f[0]+(g[0]-f[0])*v,f[1]+(g[1]-f[1])*v)],fill=ink,width=u(r*.175))
def notice(bg,t,parking=False):
 a,b,c=(13.45,14.08,16.48) if parking else (3.8,5.29,7.69)
 q=ease(t,a,a+.29)*ease(t,c,c-.26)
 if q<=.001:return
 end=t>=b
 slab(366,104)
 d.rounded_rectangle(pt(1,1,363,100),radius=u(17),fill=(3,10,23,233),outline=(111,154,225,152),width=u(1))
 if end: tick(44,51,22,ease(t,b,b+.273))
 else:
  x,y=44,51
  d.arc(pt(x-20,y-20,x+20,y+20),220*t,220*t+240,fill=blue,width=u(4))
  d.ellipse(pt(x-5,y-5,x+5,y+5),blue)
 if parking:
  m=round(60*ease(t,b+.33,15.96))
  text(86,43,'Parked in B07' if end else 'Bay B07',28,550)
  text(86,75,('%02d h  %02d min'%(m//60,m%60)) if end else 'Arriving',21,450,aqua if end else grey,'l','mono')
 else:
  text(86,43,'Checked in' if end else 'Checking in',28)
  text(86,74,'Vehicle recognised' if end else 'Scanning vehicle',22,450,aqua if end else grey)
 paste(bg,46,557+22*(1-q),q)
def receipt(bg,t):
 q=ease(t,16.58,17.03)*ease(t,21.832,21.50)
 if q<=.001:return
 transition=ease(t,19.74,19.99)
 slab(408,442)
 d.rounded_rectangle(pt(1,1,406,440),radius=u(27),fill=(4,10,23,246),outline=(118,149,205,169),width=u(1.25))
 brand(32,32,168)
 text(370,58,'Wallet',26,450,snow,'r')
 d.line(pt(32,97,374,97),fill='#34435b',width=u(1))
 text(31,143,'Parking fee',26,450,grey)
 amount(30,225,'40',79)
 text(368,189,'B07',29,550,snow,'r')
 text(368,224,'1 hour',24,450,grey,'r')
 d.line(pt(32,258,374,258),fill='#34435b',width=u(1))
 text(32,304,'Wallet balance',24,450,grey)
 amount(373,304,str(500-round(40*transition)),28,'r')
 if t>=19.84:
  tick(51,358,18,ease(t,19.84,20.12))
  text(83,367,'Paid automatically',26,550,aqua)
 else:
  d.arc(pt(35,342,67,374),t*270,t*270+238,fill=blue,width=u(3))
  text(83,367,'Automatic payment',26,550,blue)
 text(33,412,'Example transaction',19,450,'#95a9c9')
 paste(bg,44-33*(1-q),134+(1-q)*12,q)
def outro():
 x,y=np.meshgrid(np.linspace(-1,1,W),np.linspace(-1,1,H))
 spots=np.exp(-x*x*2.46-(y+1.28)**2*2.73)*.60+.35*np.exp(-x*x*3-(y-1.5)**2*4)
 a=np.array([3,7,16])[None,None,:]+np.array([12,37,110])[None,None,:]*spots[:,:,None]
 a+=np.random.default_rng(64).normal(0,.7,(H,W,1))
 return Image.fromarray(np.clip(a,0,255).astype(np.uint8))
endcard=outro()
def frame(k):
 t=k/24
 bg=Image.open('shots/f%.5f.ppm'%t).convert('RGB') if k<612 else endcard.copy()
 if 3.625<=t<7.708:notice(bg,t)
 if 13.45<=t<16.5:notice(bg,t,True)
 if 16.5<=t<21.875:receipt(bg,t)
 if t>=24.8:
  bg=Image.blend(bg,endcard,ease(t,24.8,25.5))
  a=ease(t,25.14,25.78);b=ease(t,25.46,26.04)
  slab(560,114)
  brand(25,4,510)
  paste(bg,360,268+(1-a)*36,a)
  slab(610,85)
  text(305,55,'Drive in. Park smart.',38,450,'#e2e9ff','m')
  paste(bg,335,379+22*(1-b),b)
 return bg
if __name__=='__main__':
 web='--web' in sys.argv
 if not web and len(sys.argv)>1:
  for t in sys.argv[1:]:frame(round(float(t)*24)).save('shots/styled%s.jpg'%t,quality=95)
  sys.exit(0)
 rate='-preset slow -crf 20 -g 10 -keyint_min 10 -maxrate 2840k -bufsize 3900k' if web else '-preset medium -crf 17 -g 6 -keyint_min 6 -maxrate 5300k -bufsize 6600k'
 audio='128k' if web else '160k'
 output='journey.mp4' if web else 'PayBayGo-Demo.mp4'
 proc=subprocess.Popen(('ffmpeg -loglevel error -y -f rawvideo -pix_fmt rgb24 -s 1280x720 -r 24 -i pipe:0 -i sound.wav '
  f'-map 0:v:0 -map 1:a:0 -c:v libx264 -threads 7 {rate} -sc_threshold 0 -bf 0 '
  '-vf scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p '
  f'-colorspace bt709 -color_trc bt709 -color_primaries bt709 -c:a aac -b:a {audio} -movflags +faststart '
  f'-metadata title=PayBayGo -metadata artist=PayBayGo {output}').split(),stdin=subprocess.PIPE)
 for i in range(672):
  im=frame(i)
  if i==0:im.save('journey.webp',quality=90,method=6)
  proc.stdin.write(im.tobytes())
  if not i%48:print('Finished',i,flush=True)
 proc.stdin.close()
 assert proc.wait()==0
