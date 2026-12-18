from PIL import Image,ImageFont,ImageDraw
def tx(s,name,size=120,fg=(243,249,255),weight=650):
 f=ImageFont.truetype('tex/geist%d.ttf'%weight,size)
 l,t,r,b=f.getbbox(s);im=Image.new('RGBA',(r-l+10,b-t+10));d=ImageDraw.Draw(im)
 d.text((5-l,5-t),s,font=f,fill=fg);im=im.crop(im.getbbox());save(im,name)
def save(im,name):
 im=im.convert("RGBA")
 with open('tex/'+name+'.bin','wb') as f:
  f.write(('%s %s\n'%im.size).encode()); f.write(im.tobytes())
save(Image.open('tex/logo.png'),'logo')
save(Image.open('tex/mark.png'),'mark')
for i,s in enumerate(['ENTRY','EXIT','B06','B07','B08','B09','B05','P','CHECK IN','WELCOME','SCAN','PAID','B','DRIVE SLOW','PAYBAYGO','PARKING','B10','B04','B03','B02','B01']):tx(s,str(i),weight=760)
# Match the car's top surface and garage floor to the hero artwork.
from pathlib import Path
coupe=Image.open('assets/coupe.webp').convert('RGBA')
assert coupe.size==(1024,1536)
Path('tex/coupe.bin').write_bytes(coupe.tobytes())
road=Image.open('assets/pavement.webp').resize((1024,1024), Image.Resampling.LANCZOS)
Path('tex/road.bin').write_bytes(road.convert('L').tobytes())
