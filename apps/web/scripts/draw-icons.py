# Run from apps/web with Pillow installed: python3 scripts/draw-icons.py
# Draws the app icon: a white gift on the brand accent (#b4235a). Same artwork for web and Android.
from PIL import Image, ImageDraw
ACCENT=(0xb4,0x23,0x5a,255); WHITE=(255,255,255,255)
def gift(size, pad_ratio, rounded):
    img=Image.new('RGBA',(size,size),(0,0,0,0)); d=ImageDraw.Draw(img)
    if rounded: d.rounded_rectangle([0,0,size-1,size-1],radius=int(size*0.22),fill=ACCENT)
    else: d.rectangle([0,0,size,size],fill=ACCENT)
    s=size*(1-2*pad_ratio); o=size*pad_ratio
    def R(x0,y0,x1,y1): return [o+s*x0,o+s*y0,o+s*x1,o+s*y1]
    d.rounded_rectangle(R(0.12,0.42,0.88,0.92),radius=int(s*0.05),fill=WHITE)   # box
    d.rounded_rectangle(R(0.06,0.28,0.94,0.44),radius=int(s*0.04),fill=WHITE)   # lid
    d.rectangle(R(0.45,0.28,0.55,0.92),fill=ACCENT)                              # ribbon
    d.rectangle(R(0.12,0.44,0.88,0.48),fill=ACCENT)                              # lid gap
    lw=max(2,int(s*0.07))
    d.ellipse(R(0.22,0.06,0.50,0.30),outline=WHITE,width=lw)                      # bow
    d.ellipse(R(0.50,0.06,0.78,0.30),outline=WHITE,width=lw)
    return img
out='public/icons/'
gift(192,0.16,True).save(out+'icon-192.png'); gift(512,0.16,True).save(out+'icon-512.png')
gift(512,0.24,False).save(out+'icon-maskable-512.png')   # content inside the 80% safe zone
gift(180,0.16,False).convert('RGB').save(out+'apple-touch-icon.png')
