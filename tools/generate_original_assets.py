"""Original comic effect artwork for Valhalla Speech Studio.

Every asset is independently drawn using normalized geometry, variable-weight
ink strokes and lettering. No source sheet, tracing, external bitmap or
bundled font is used. Run from a Python environment with Pillow and DejaVu.
"""
from __future__ import annotations
import json, math, random
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT=Path(__file__).resolve().parents[1]
CAT=ROOT/'web/assets/catalog.json'
N=720
BLACK=(17,14,12,255)
FONT=Path('/usr/share/fonts/truetype/dejavu/DejaVuSansCondensed-Bold.ttf')
def pt(x,y): return (round(x*N),round(y*N))
def path(a): return [pt(x,y) for x,y in a]
def canvas(): return Image.new('RGBA',(N,N),(0,0,0,0))
def ellipse(d,x,y,rx,ry,stroke=.016,fill=None):
    d.ellipse((*pt(x-rx,y-ry),*pt(x+rx,y+ry)),outline=BLACK if stroke else None,width=max(1,round(stroke*N)),fill=fill)
def polygon(d,a,fill=BLACK): d.polygon(path(a),fill=fill)
def ink(d,points,width=.026, taper=False, smooth=True):
    # Catmull-Rom spline with varying pressure for organic brush strokes.
    if smooth and len(points)>2:
        p=[points[0],*points,points[-1]]
        q=[]
        for j in range(len(p)-3):
            a,b,c,e=p[j:j+4]
            for k in range(14):
                t=k/14; t2=t*t;t3=t2*t
                q.append(tuple(.5*((2*b[z])+(-a[z]+c[z])*t+(2*a[z]-5*b[z]+4*c[z]-e[z])*t2+(-a[z]+3*b[z]-3*c[z]+e[z])*t3) for z in range(2)))
        q.append(points[-1]);points=q
    for i,(a,b) in enumerate(zip(points,points[1:])):
        t=(i+.5)/max(1,len(points)-1)
        pressure=(.12+.88*math.sin(math.pi*t)**.65) if taper else (.82+.18*math.sin(math.pi*t))
        w=max(1,round(width*N*pressure))
        d.line([pt(*a),pt(*b)],fill=BLACK,width=w)
        d.ellipse((pt(b[0]-w/N/2,b[1]-w/N/2),pt(b[0]+w/N/2,b[1]+w/N/2)),fill=BLACK)
def arc(d,cx,cy,rx,ry,a,b,width=.025,taper=True):
    ink(d,[(cx+rx*math.cos(a+(b-a)*i/45),cy+ry*math.sin(a+(b-a)*i/45)) for i in range(46)],width,taper,False)
def diamond(d,cx,cy,r,angle=0):
    points=[(cx+r*math.cos(angle+i*math.pi/2),cy+r*math.sin(angle+i*math.pi/2)) for i in range(4)]
    polygon(d,points)
def sparkle(d,cx,cy,r,style=0):
    a=[]
    for i in range(8):
        theta=-math.pi/2+i*math.pi/4
        k=r*(1 if i%2==0 else .19)
        a.append((cx+k*math.cos(theta), cy+k*math.sin(theta)))
    if style: ink(d,a+[a[0]],.018,False,False)
    else: polygon(d,a)
def drop(d,cx,cy,rx,ry,solid=False):
    a=[(cx,cy-ry),(cx-rx*.8,cy-ry*.03),(cx-rx,cy+ry*.46),(cx-rx*.6,cy+ry*.85),(cx,cy+ry),(cx+rx*.68,cy+ry*.77),(cx+rx,cy+ry*.35),(cx+rx*.65,cy-ry*.16),(cx,cy-ry)]
    if solid: polygon(d,a)
    else: ink(d,a,.023,False)
def zig(d,cx,cy,sx,sy,n=4,width=.025,vertical=False):
    a=[]
    for i in range(n*2+1):
        t=i/(n*2)
        x=(t-.5)*sx;y=(1 if i%2 else -1)*sy/2
        a.append((cx+(y if vertical else x),cy+(x if vertical else y)))
    ink(d,a,width,False,False)
def burst(d,cx,cy,rx,ry,n,rng,width=.024,filled=False,phase=0):
    a=[]
    for i in range(2*n):
        angle=phase+math.pi*i/n
        r=rng.uniform(.88,1.03) if i%2==0 else rng.uniform(.39,.62)
        a.append((cx+rx*r*math.cos(angle),cy+ry*r*math.sin(angle)))
    if filled: polygon(d,a)
    else: ink(d,a+[a[0]],width,False,False)
def ray(d,x,y,theta,length,width):
    ex=x+math.cos(theta)*length;ey=y+math.sin(theta)*length
    vx=-math.sin(theta)*width/2;vy=math.cos(theta)*width/2
    polygon(d,[(x,y),(x+math.cos(theta)*length*.68+vx,y+math.sin(theta)*length*.68+vy),(ex,ey),(x+math.cos(theta)*length*.68-vx,y+math.sin(theta)*length*.68-vy)])
def rays(d,rng,center=(.5,.5),rx=.25,ry=.25,start=0,span=math.tau,count=24,thick=.028):
    for i in range(count):
        a=start+span*(i+.4)/count+rng.uniform(-.04,.04)
        x=center[0]+math.cos(a)*rx;y=center[1]+math.sin(a)*ry
        ray(d,x,y,a,rng.uniform(.10,.23),rng.uniform(thick*.20,thick))
def lettering(im,word,cx=.5,cy=.5,w=.68,h=.32,variant=0):
    # Each character positioned/rotated individually; font is not included in distribution.
    f=ImageFont.truetype(str(FONT),180)
    glyphs=[]
    for i,ch in enumerate(word):
        box=f.getbbox(ch,stroke_width=3)
        g=Image.new('RGBA',(box[2]-box[0]+20,box[3]-box[1]+20),(0,0,0,0))
        dd=ImageDraw.Draw(g);dd.text((10-box[0],10-box[1]),ch,font=f,fill=BLACK,stroke_width=3,stroke_fill=BLACK)
        g=g.rotate([-8,5,-3,7,0][(i+variant)%5],Image.Resampling.BICUBIC,expand=True)
        glyphs.append(g)
    total=sum(g.width for g in glyphs)-int(7*(len(glyphs)-1))
    gh=max(g.height for g in glyphs)+35
    l=Image.new('RGBA',(total,gh),(0,0,0,0));x=0
    for i,g in enumerate(glyphs):
        l.alpha_composite(g,(x,round((gh-g.height)/2+10*math.sin(i*1.5+variant))));x+=g.width-7
    l=l.crop(l.getbbox());l.thumbnail((round(w*N),round(h*N)),Image.Resampling.LANCZOS)
    im.alpha_composite(l,(round(cx*N-l.width/2),round(cy*N-l.height/2)))
def sfx(im,d,i,rng):
    words=['OH!','WOW!','WHAM!','BANG!','OMG!','OUCH!','CRASH!','BOOM!','COOL!','POW!','YEAH!','OOPS!']
    word=words[i-1]
    if i in (1,5,9,11):
        a=[(.5+.40*(1+.045*math.sin(k*1.8))*math.cos(k*math.tau/100),.46+.29*(1+.09*math.sin(k*1.1))*math.sin(k*math.tau/100)) for k in range(100)]
        ink(d,a+[a[0]],.018,False,False)
        if i==1: 
            ellipse(d,.16,.77,.038,.026,.013);ellipse(d,.11,.84,.02,.014,.012)
        else: ink(d,[(.69,.71),(.77,.88),(.76,.71)],.019,False,False)
    elif i in (2,3,7):
        ink(d,[(.13,.29),(.87,.17),(.94,.67),(.61,.73),(.46,.89),(.48,.74),(.09,.78),(.13,.29)],.022,False,False)
        ink(d,[(.14,.82),(.37,.80)],.012,True)
    else:
        a=[]
        n=8+i%5
        for j in range(n*2):
            ang=.2+i*.13+math.pi*j/n
            r=rng.uniform(.94,1.02) if j%2==0 else rng.uniform(.72,.82)
            a.append((.5+.46*r*math.cos(ang),.5+.42*r*math.sin(ang)))
        ink(d,a+[a[0]],.019,False,False)
        if i in (4,8,10):
            rays(d,rng,(.5,.5),.41,.36,.1,math.tau,13,.012)
    lettering(im,word,w=.59,h=.24,variant=i)
    # Scattered ink dots lend print texture without copying any halftone asset.
    for j in range(17):
        x=rng.uniform(.16,.80);y=.80+rng.uniform(-.015,.035)
        if rng.random()<.65: ellipse(d,x,y,.004+rng.random()*.004,.004,0,BLACK)
    return word
def action(im,d,i,r):
    if i==1:
        ellipse(d,.32,.70,.12,.085,0,BLACK);ink(d,[(.43,.68),(.47,.25),(.60,.24),(.74,.43),(.64,.49),(.48,.29)],.028,False)
        ink(d,[(.76,.73),(.83,.78),(.75,.86)],.022,True);return 'Music note'
    if i in (2,3,4,5,6,7,8,9,10,11,14,20,21,22,23,33,34,35,36,37):
        if i in (4,5,6,10,11,14,34,37):
            a=[(.23,.14),(.48,.34),(.38,.42),(.69,.52),(.49,.57),(.80,.84),(.64,.56),(.83,.45),(.55,.40),(.66,.25),(.23,.14)]
            if i%2: a=[(1-x,y) for x,y in a]
            if i in (5,11,34):a=[(.12+.76*y,.08+.84*x) for x,y in a]
            ink(d,a,.023 if i%3 else .035,False,False)
            return 'Sharp movement'
        if i in (20,21,22,23):
            a=[(.06,.64)]
            for k in range(6):
                x=.09+.15*k; a.extend([(x,.40+r.uniform(-.10,.13)),(x+.06,.57+r.uniform(-.07,.09))])
            a.extend([(.93,.66),(.75,.71),(.42,.72),(.06,.64)])
            ink(d,a,.022,False,False)
            for k in range(4):ink(d,[(.12+.19*k,.76),(.2+.19*k,.78)],.012,True)
            return 'Ground impact'
        if i in (8,9):
            burst(d,.5,.5,.43,.25,5,r,filled=True,phase=.15+i*.2)
            return 'Ink impact'
        burst(d,.50,.52,.44,.32 if i%2 else .43,5+i%5,r,width=.023,phase=i*.2)
        if i in (33,35,36):
            for j in range(3): ray(d,.43+j*.07,.50,.8+j*.8,.17,.021)
        return 'Impact flash'
    if i in (12,13,16,25,29,38):
        count={12:2,13:3,16:7,25:10,29:13,38:17}[i]
        theta={12:-1.0,13:-.9,16:-math.pi/2,25:-2.1,29:.25,38:-2.4}[i]
        for j in range(count):
            o=(j-(count-1)/2)*.55/max(2,count)
            x=.5+math.cos(theta+math.pi/2)*o;y=.5+math.sin(theta+math.pi/2)*o
            length=r.uniform(.38,.75);ray(d,x-math.cos(theta)*length*.55,y-math.sin(theta)*length*.55,theta,length,.009+r.random()*.035)
        return 'Speed slash'
    if i==15:
        for x,y,rad in [(.22,.35,.105),(.52,.58,.068),(.76,.29,.10),(.36,.81,.06),(.82,.75,.05)]:
            a=[(x+rad*(1+.12*math.sin(k*1.9))*math.cos(k*math.tau/40),y+rad*.8*(1+.15*math.sin(k*2.1))*math.sin(k*math.tau/40)) for k in range(40)]
            ink(d,a+[a[0]],.015,False,False)
        return 'Dust puffs'
    start,span=(0,math.tau) if i in (31,32) else (i*.55,math.pi*1.4)
    rays(d,r,(.50,.50),.20 if i%2 else .26,.18 if i%3 else .26,start,span,32+i%9,.036)
    if i in (19,24,26,27,28,30):burst(d,.5,.5,.27,.24,10,r,width=.009,phase=i*.13)
    return 'Radiating impact'
def punctuation(im,i,word,outlined=False):
    # Specific punctuation, not copied glyph artwork.
    f=ImageFont.truetype(str(FONT),440)
    g=Image.new('RGBA',(N,N),(0,0,0,0));d=ImageDraw.Draw(g)
    b=d.textbbox((0,0),word,font=f,stroke_width=6)
    d.text(((N-(b[2]-b[0]))/2-b[0],(N-(b[3]-b[1]))/2-b[1]),word,font=f,fill=(0,0,0,0) if outlined else BLACK,stroke_width=7,stroke_fill=BLACK)
    g=g.crop(g.getbbox());g.thumbnail((round(.84*N),round(.72*N)),Image.Resampling.LANCZOS)
    im.alpha_composite(g,((N-g.width)//2,(N-g.height)//2))
def swirls(d,i,count=3):
    for j in range(count):
        x=.5+(j-(count-1)/2)*.19
        ink(d,[(x,.18),(x-.08,.34),(x+.045,.50),(x-.052,.67),(x+.035,.83)],.028+(.007*(j%2)),True)
def cross(d,i):
    for j in range(2):
        arc(d,.47+.14*j,.55,.36,.32,-2.75,-.1,.023,True)
        ink(d,[(.32+j*.18,.24),(.40+j*.18,.47),(.27+j*.18,.68)],.026,True)
def scribble(d,i):
    for j in range(4):
        a=[(.5+(.25-j*.025)*math.cos(k*math.tau/60+j*.5),.46+(.19-j*.02)*math.sin(k*math.tau/60+j*.8)+.03*math.cos(3*k*math.tau/60)) for k in range(61)]
        ink(d,a,.019,False,False)
    ink(d,[(.46,.63),(.37,.73),(.48,.80),(.44,.88)],.021,True)
def wedges(d,i,n=4,orientation=0):
    for j in range(n):
        th=orientation+(j-(n-1)/2)*.22
        x=.50+.12*math.cos(th);y=.55+.12*math.sin(th)
        ray(d,x,y,th,.29+.1*math.sin(j+i),.045+.013*(j%2))
def expression(im,d,i,r):
    if i<=10:
        words=['??','!?','!','!!!','?!','!!','?!','!?','!','?!']
        punctuation(im,i,words[i-1],i in (2,3,6,7))
        return ['Confusion','Surprise','Warning','Shock','Disbelief','Surprise','Disbelief','Alarm','Exclamation','Question'][i-1]
    if i in (11,20):
        if i==11:wedges(d,i,3,-.4)
        else:
            for x,y in [(.31,.52),(.68,.32),(.67,.73)]:sparkle(d,x,y,.13)
        return 'Emphasis'
    if i in (12,18):
        cross(d,i);return 'Embarrassment hatch'
    if i in (13,14):
        for t in range(4):
            a=t*math.pi/2+.3;cx=.5+.16*math.cos(a);cy=.5+.16*math.sin(a)
            arc(d,cx,cy,.19,.19,a+.8,a+2.7,.046,True)
        if i==13:sparkle(d,.79,.20,.09,1)
        return 'Anger marks'
    if i==15:
        for j in range(5):ray(d,.23+.135*j,.86,-math.pi/2,.40+.21*math.sin((j+1)*math.pi/6),.042)
        return 'Gloom lines'
    if i==16:
        swirls(d,i);return 'Uneasy waves'
    if i==17:
        scribble(d,i);return 'Frustration scribble'
    if i==19:
        for x,y,rr in [(.30,.32,.08),(.65,.23,.055),(.70,.68,.085),(.40,.73,.045)]:drop(d,x,y,rr,rr*1.65)
        return 'Sweat drops'
    if i==21:
        ink(d,[(.11,.67),(.33,.33),(.52,.65),(.70,.40),(.90,.57)],.025,True)
        return 'Nervous bounce'
    if i in (22,25):
        n=75;ink(d,[(.5+(.34*(1-k/n)+.06)*math.cos(k*math.tau*1.5/n),.5+(.30*(1-k/n)+.06)*math.sin(k*math.tau*1.5/n)) for k in range(n)],.028,True,False)
        ink(d,[(.67,.29),(.79,.25),(.88,.34)],.014,True);return 'Dizzy swirl'
    if i==23:
        ink(d,[(.08,.31),(.24,.15),(.41,.72),(.62,.37),(.78,.72),(.91,.60)],.035,True);return 'Uneasy motion'
    for j in range(2):ink(d,[(.15,.72-j*.14),(.44,.38-j*.03),(.86,.18+j*.06)],.028,True)
    return 'Motion accent'
def manga(im,d,i,r):
    if i in (1,2,20):
        cross(d,i)
        if i==20:ink(d,[(.19,.35),(.82,.35)],.021,True)
        return 'Cross-hatching'
    if i in (3,13):
        a=[(.25,.65),(.38,.48),(.58,.20),(.75,.25),(.78,.47),(.57,.55),(.74,.70),(.60,.80),(.44,.72),(.30,.80),(.25,.65)]
        ink(d,a,.023,False);return 'Puff'
    if i in (4,21,22,23,26,27,28,34,35):
        orient={4:-.7,21:-2.4,22:-1.6,23:-.7,26:-2.35,27:-1.5,28:-1.9,34:math.pi,35:0}[i]
        wedges(d,i,3+i%4,orient);return 'Brush emphasis'
    if i==5:
        ellipse(d,.51,.40,.21,.23,.022)
        ink(d,[(.39,.55),(.43,.67),(.58,.67),(.63,.55)],.024,False)
        for j in range(3):ink(d,[(.43,.70+j*.045),(.59,.70+j*.045)],.017,False)
        ink(d,[(.45,.51),(.44,.35),(.53,.45),(.57,.33),(.55,.54)],.014,False,False)
        rays(d,r,(.51,.40),.28,.29,0,math.tau,12,.018);return 'Idea lightbulb'
    if i==6:
        drop(d,.35,.48,.10,.25);drop(d,.71,.68,.065,.17);return 'Sweat'
    if i==7:
        for j in range(9):ray(d,.16+.085*j,.83,-math.pi/2,.38+.22*math.sin(j*math.pi/8),.02+.012*(j%2))
        return 'Dread'
    if i in (8,10,17):
        swirls(d,i,2 if i==8 else 3)
        if i==10:scribble(d,i)
        return 'Spiral agitation'
    if i==9:
        zig(d,.50,.47,.59,.20,3,.04);zig(d,.53,.68,.43,.12,3,.018)
        return 'Electric irritation'
    if i==11:
        ink(d,[(.23,.32),(.75,.66)],.045,False,False);ink(d,[(.31,.71),(.65,.21)],.045,False,False)
        arc(d,.53,.77,.31,.12,3.5,6,.022,True)
        return 'Dizzy cross'
    if i in (12,14,15,18):
        for j,(x,y) in enumerate([(.29,.67),(.62,.32),(.77,.65)]):
            if (j+i)%2:sparkle(d,x,y,.09+j*.022,1)
            else:ellipse(d,x,y,.05,.05,.016)
        if i in (14,15):ink(d,[(.12,.92),(.38,.58),(.58,.34)],.022,True)
        else:arc(d,.52,.52,.35,.23,.3,4.5,.018,True)
        return 'Stars and sparks'
    if i==16:
        ellipse(d,.39,.42,.23,.26,.019);ellipse(d,.68,.67,.14,.16,.022)
        return 'Floating bubbles'
    if i==19:
        for j in range(5,0,-1):
            rad=.044*j;a=[(.49+rad*(1+.20*math.cos(5*k*math.tau/80+j))*math.cos(k*math.tau/80),.46+rad*(1+.20*math.cos(5*k*math.tau/80+j))*math.sin(k*math.tau/80)) for k in range(81)]
            ink(d,a,.013,False,False)
        ink(d,[(.51,.67),(.45,.90)],.018,True)
        for a in [[(.47,.76),(.26,.67),(.16,.80),(.44,.83)],[(.48,.76),(.66,.68),(.81,.77),(.54,.86)]]:ink(d,a,.015,False)
        return 'Rose'
    if i in (24,29,30):
        arc(d,.62 if i==30 else .38,.51,.29,.41,-1.45 if i==30 else 1.65,1.45 if i==30 else 4.65,.023,True)
        if i==29:
            for x in (.18,.30):ellipse(d,x,.51,.04,.09,.016)
        return 'Gesture bracket'
    if i==25:
        for k in range(16):
            x=.22+(k%4)*.16+(.035 if (k//4)%2 else 0);y=.19+(k//4)*.19
            arc(d,x,y,.055,.07,-2.65,.05,.015,True)
        return 'Shivering'
    if i in (31,32,33,36,37,38,39,40):
        a=[]
        for j in range(7):
            x=.14+.12*j;y=.52+(.18 if j%2 else -.18)*(.8+.2*math.sin(j+i))
            a.append((x,y))
        if i in (39,40):a=[(y,x) for x,y in a]
        if i in (36,38):a=[(x,.83-.6*y-.4*x) for x,y in a]
        if i in (31,33,37):a=[(x,1-y) for x,y in a]
        ink(d,a,.062,True);return 'Brush flutter'
    raise ValueError(i)
def finish(im,aspect):
    box=im.getbbox()
    if box is None:raise ValueError('empty design')
    cropped=im.crop(box)
    # Preserve original asset aspect/placement compatibility; pad rather than stretch.
    limit=512
    w=round(limit if aspect>=1 else limit*aspect); h=round(limit/aspect if aspect>=1 else limit)
    w=max(48,w);h=max(48,h)
    cropped.thumbnail((round(w*.92),round(h*.92)),Image.Resampling.LANCZOS)
    final=Image.new('RGBA',(w,h),(0,0,0,0))
    final.alpha_composite(cropped,((w-cropped.width)//2,(h-cropped.height)//2))
    return final
def main():
    data=json.loads(CAT.read_text())
    count=0
    for a in data['styles']:
        ident=a['id']
        if not ident.startswith(('sfx_pop_words_','effects_action_marks_','symbols_expressions_','symbols_manga_marks_')): continue
        i=int(ident.rsplit('_',1)[1])
        rng=random.Random('Valhalla original asset '+ident)
        im=canvas();d=ImageDraw.Draw(im)
        if ident.startswith('sfx'): name=sfx(im,d,i,rng)
        elif ident.startswith('effects'): name=action(im,d,i,rng)
        elif ident.startswith('symbols_expressions'): name=expression(im,d,i,rng)
        else:name=manga(im,d,i,rng)
        if a['category']=='symbols':
            im=im.rotate((i%7-3)*2.5,Image.Resampling.BICUBIC,expand=False)
        finish(im,a['aspect']).quantize(colors=32,method=Image.Quantize.FASTOCTREE).save(ROOT/a['file'],optimize=True)
        a['label']=f'{name} · {i:02d}'
        a['source']='original_valhalla_procedural_ink'
        a['cut_method']='independently_drawn_raster'
        count+=1
    assert count==113,count
    CAT.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
    print(f'Regenerated {count} original PNGs; retained all preset IDs and aspect ratios.')
if __name__=='__main__':main()
