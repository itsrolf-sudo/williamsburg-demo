from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
from shutil import copyfile
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',20)
width=1440;height=810
canvas=Image.new('RGB',(width,2*(height+46)),(27,29,30))
draw=ImageDraw.Draw(canvas)
for i,(path,label) in enumerate([('checks/previous-intersection.jpg','Previous build'),('checks/high.jpg','Revised golden-hour lighting')]):
 y=i*(height+46);draw.text((18,y+10),label,fill=(238,234,225),font=font)
 with Image.open(path) as im:canvas.paste(im.resize((width,height),Image.Resampling.LANCZOS),(0,y+46))
canvas.save('release/Before and after.jpg',quality=92,optimize=True)
copyfile('release/Before and after.jpg','build/comparison.jpg')
