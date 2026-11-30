"""Valhalla Speech Studio Library v2: deterministic vector contours and tails.

Pure geometry helpers shared conceptually with web/js/valhalla_speech_vectors_v2.js.
No externally supplied raster speech-bubble assets are used.
"""
import json
import math
from pathlib import Path
from PIL import ImageDraw

LIBRARY_PATH = Path(__file__).resolve().parent / 'web/assets/vector_library_v2.json'
PRESETS = {p['id']: p for p in json.loads(LIBRARY_PATH.read_text(encoding='utf-8'))['presets']}
LEGACY_SHAPES = {
    'oval':'speech_classic_oval','box':'speech_rounded_box','cloud':'speech_whisper_cloud',
    'rough':'speech_rough_handdrawn','whisper':'speech_whisper_dashed','burst':'speech_shout_spike',
}
LEGACY_THOUGHT = {
    'oval':'thought_classic_cloud','cloud':'thought_classic_cloud','rough':'thought_anxious_thought',
    'box':'thought_caption_hybrid','whisper':'thought_whisper_thought','burst':'thought_panic_thought',
}

def old_preset(item):
    k=item.get('kind','speech')
    style=str(item.get('shape_style') or 'oval')
    if k == 'thought': return LEGACY_THOUGHT.get(style, 'thought_classic_cloud')
    if k in ('caption','narration'): return 'caption_box_empire' if k=='narration' else 'caption_box_classic'
    asset=str(item.get('asset_id') or '')
    if asset.startswith('balloons_'):
        if 'hand_drawn' in asset: return 'speech_rough_handdrawn'
        if 'halftone' in asset: return 'speech_organic_dialogue'
        if any(s in asset for s in ('inked_01','inked_20','inked_21')):return 'speech_shout_spike'
    return LEGACY_SHAPES.get(style,'speech_classic_oval')

def resolve_preset(item):
    return PRESETS.get(str(item.get('preset_id') or '')) or PRESETS[old_preset(item)]

def shape_points(item, preset, scale=1):
    x,y,w,h=(float(item.get(key, fallback))*scale for key,fallback in [('x',0),('y',0),('w',320),('h',150)])
    cx,cy=x+w*.5,y+h*.5;rx=max(3,w*.5);ry=max(3,h*.5)
    spec=preset['shape'];base=spec['base'];freq=max(2,int(item.get('lobes',spec.get('lobes',8))))
    amp=max(0,min(.45,float(item.get('amplitude',spec.get('amplitude',0)))))
    power=float(spec.get('power',2)); phase=float(spec.get('phase',0));n=(2*freq if base=='burst' else 256)
    pts=[]
    for i in range(n):
        a=-math.pi+2*math.pi*i/n
        c,s=math.cos(a),math.sin(a)
        if base in ('superellipse','scroll','note'):
            expo=2/max(1.7,power)
            u=math.copysign(abs(c)**expo,c);v=math.copysign(abs(s)**expo,s)
        elif base=='heart':
            u=16*math.sin(a)**3/17
            v=-(13*math.cos(a)-5*math.cos(2*a)-2*math.cos(3*a)-math.cos(4*a))/17
        else:u,v=c,s
        f=1.0
        if base=='burst':f=1 if i%2==0 else 1-amp
        elif base in ('cloud','stack'):
            f=.89+amp*(.5+.5*math.cos(freq*a+phase))
        elif base=='bean': f=1+amp*(.55*math.sin(a+phase)+.3*math.cos(2*a+phase))
        elif base=='blob':f=1+amp*(.58*math.cos(freq*a+phase)+.35*math.sin(3*a+.6))
        elif base in ('rough','torn'):
            f=1+amp*(.60*math.sin(freq*a+phase)+.25*math.cos((freq+7)*a+.8)+.15*math.sin((freq+11)*a))
        elif base in ('jagged','angular'):
            # symmetric triangular waveform; reliable angle-independent appearance
            frac=((a/(2*math.pi)*freq+phase/(2*math.pi))%1)
            tri=4*abs(frac-.5)-1
            f=1+amp*tri
        elif base=='wave':f=1+amp*(.6*math.sin(freq*a+phase)+.4*math.cos(3*a))
        elif base=='petal':f=1+amp*(.7*math.cos(freq*a+phase)+.3*math.sin(2*a))
        elif base=='droop':f=1+amp*(.5*math.cos(freq*a)+.5*math.sin(3*a))
        elif base=='spiral':f=1+amp*(.6*math.sin(freq*a)+.35*math.sin(a+phase))
        elif base=='scroll':f=1+amp*math.cos(freq*a+phase)
        elif base=='note':f=1+amp*(.7*math.sin(freq*a)+.3*math.cos(4*a))
        elif amp:f=1+amp*math.cos(freq*a+phase)
        if base=='flat':v=min(v,.77)
        if base=='droop':v+=.12*(.5+.5*c)
        if base=='bean':u+=.05*(1-v*v)
        if base=='spiral':u+=.065*math.sin(a*2)
        pts.append((cx+rx*u*f,cy+ry*v*f))
    return pts

def _edge_index(points, tipx, tipy, item, scale):
    cx=(float(item.get('x',0))+float(item.get('w',320))/2)*scale
    cy=(float(item.get('y',0))+float(item.get('h',150))/2)*scale
    rx=max(1,float(item.get('w',320))*scale/2);ry=max(1,float(item.get('h',150))*scale/2)
    aim=math.atan2((tipy-cy)/ry,(tipx-cx)/rx)
    return min(range(len(points)),key=lambda j:abs(math.atan2(math.sin(math.atan2((points[j][1]-cy)/ry,(points[j][0]-cx)/rx)-aim), math.cos(math.atan2((points[j][1]-cy)/ry,(points[j][0]-cx)/rx)-aim))))

def _tail_anchors(item,preset,scale):
    custom=item.get('tail_points')
    if isinstance(custom,list):
        return [(float(t['x'])*scale,float(t['y'])*scale) for t in custom[:32]
                if isinstance(t,dict) and _finite(t.get('x')) and _finite(t.get('y'))]
    tail=preset['tail']['type']
    x=float(item.get('x',0));y=float(item.get('y',0));w=float(item.get('w',320));h=float(item.get('h',150))
    if item.get('kind')=='thought':
        return [(float(item.get('tail_x',x+w*.72))*scale,float(item.get('tail_y',y+h+60))*scale)]
    if tail in ('none','chain'):return []
    anchors=[(float(item.get('tail_x',x+w*.72)),float(item.get('tail_y',y+h+60)))]
    if tail in ('dual','triple'):
        anchors.append((float(item.get('tail2_x',x+w*.30)),float(item.get('tail2_y',y+h+68))))
    if tail=='triple':
        anchors.append((float(item.get('tail3_x',x+w*.52)),float(item.get('tail3_y',y+h+92))))
    return [(a*scale,b*scale) for a,b in anchors]

def _finite(value):
    try:return math.isfinite(float(value))
    except (TypeError,ValueError):return False

def tail_polygon(points,item,preset,scale):
    """Build a closed contour with one or more independently movable tail tips."""
    tips=_tail_anchors(item,preset,scale)
    if not tips or preset["tail"]["type"]=="stem":return points
    n=len(points);width=float(item.get('tail_width',preset['tail']['width']))
    gap=max(2,min(n//12,int(n*max(.012,min(.15,width))*.5)))
    # When multiple tails are close together, narrow the individual attachment arcs
    # rather than silently dropping the second/third tail.
    indices=[_edge_index(points,*tip,item,scale) for tip in tips]
    if len(indices)>1:
        distances=[min(abs(a-b),n-abs(a-b)) for i,a in enumerate(indices) for b in indices[i+1:]]
        if distances:gap=min(gap,max(1,int((min(distances)-3)/2)))
    zones=[]
    for k,tip in zip(indices,tips):
        if any(min(abs(k-other),n-abs(k-other))<2*gap+1 for other in [z[0] for z in zones]):continue
        zones.append((k,tip))
    zones.sort()
    if not zones:return points
    out=[]
    for i in range(n):
        skip=False
        for k,tip in zones:
            # At k-gap insert base -> tip -> base, skipping central arc.
            if (i-(k-gap))%n==0:
                start=points[(k-gap)%n]; end=points[(k+gap)%n]
                if not out or out[-1]!=start:out.append(start)
                kind=preset['tail']['type']
                if kind=='curved':
                    m=((start[0]+tip[0])*.5,(start[1]+tip[1])*.5)
                    out.append((m[0]+(tip[1]-start[1])*.035,m[1]-(tip[0]-start[0])*.035))
                elif kind=='zigzag':
                    out.append((start[0]+(tip[0]-start[0])*.44+10*scale,start[1]+(tip[1]-start[1])*.44-8*scale))
                out.append(tip)
                if kind=='zigzag':out.append((end[0]+(tip[0]-end[0])*.42-10*scale,end[1]+(tip[1]-end[1])*.42+8*scale))
                out.append(end)
            if (i-k)%n <= gap or (k-i)%n < gap:skip=True
        if not skip:out.append(points[i])
    return out

def thought_trail(points,item,preset,scale):
    count=max(1,min(8,int(item.get('trail_count',preset['tail'].get('count',3)))))
    out=[]
    custom=item.get('tail_points') if isinstance(item.get('tail_points'),list) else []
    for j,tip in enumerate(_tail_anchors(item,preset,scale)):
        anchor=custom[j].get('anchor') if j<len(custom) and isinstance(custom[j],dict) else None
        index=round(max(0,min(1,float(anchor)))*len(points))%len(points) if _finite(anchor) else _edge_index(points,*tip,item,scale)
        start=points[index]
        bends=custom[j].get('bend_points') if j<len(custom) and isinstance(custom[j],dict) else None
        path=curved_tail_center(start,tip,bends,scale) if isinstance(bends,list) and bends else None
        for i in range(count):
            t=(i+1)/(count+1)
            if path:
                _,x,y=min(path,key=lambda v:abs(v[0]-t))
            else:x=start[0]+(tip[0]-start[0])*t;y=start[1]+(tip[1]-start[1])*t
            out.append((x,y,max(2.5*scale,(12.5-8.8*i/max(1,count-1))*scale)))
    return out

def _polygon_lines(draw,points,stroke,width,line):
    if not points:return
    closed=points+[points[0]]
    if line=='dashed':
        for i in range(0,len(points),13):draw.line(closed[i:min(i+8,len(closed))],fill=stroke,width=width,joint='curve')
    elif line=='broken':
        for i in range(0,len(points),29):draw.line(closed[i:min(i+25,len(closed))],fill=stroke,width=width,joint='curve')
    else:
        draw.line(closed,fill=stroke,width=width,joint='curve')

def draw_vector(draw,item,preset,scale,fill,stroke,width):
    shape=preset['shape'];pts=shape_points(item,preset,scale)
    line=item.get('outline_style') if item.get('outline_style') in ('solid','dashed','broken','heavy','thin','faint') else shape.get('line','solid')
    if line=='thin':width=max(1,int(width*.65))
    if line=='faint':width=max(1,int(width*.7))
    if line=='heavy':width=max(1,int(width*1.6))
    if item.get('kind')=='thought':poly=pts
    else:poly=tail_polygon(pts,item,preset,scale)
    draw.polygon(poly,fill=fill)
    _polygon_lines(draw,poly,stroke,width,line)
    if item.get('kind')=='thought':
        for x,y,r in thought_trail(pts,item,preset,scale):
            draw.ellipse((x-r,y-r,x+r,y+r),fill=fill,outline=stroke,width=width)
    if shape.get('decoration') in ('ornate','memory'):
        x=float(item.get('x',0))*scale;y=float(item.get('y',0))*scale
        w=float(item.get('w',320))*scale;h=float(item.get('h',154))*scale
        if shape['decoration']=='ornate':
            for xx in (x+w*.15,x+w*.85):
                for yy in (y+h*.19,y+h*.81):
                    r=3.6*scale
                    draw.polygon([(xx,yy-r),(xx+r,yy),(xx,yy+r),(xx-r,yy)],fill=stroke)
        elif shape['decoration']=='memory':
            draw.arc((x+w*.04,y+h*.05,x+w*.96,y+h*.95),0,360,fill=stroke,width=max(1,int(width*.45)))
    if preset['family']=='stack' and item.get('kind')=='thought':
        x=float(item['x'])*scale;y=float(item['y'])*scale
        for k in (0,1):
            px=x+(16+k*17)*scale; py=y+(13-k*9)*scale;r=(6-k*1.2)*scale
            draw.ellipse((px-r,py-r,px+r,py+r),fill=fill,outline=stroke,width=max(1,int(width*.7)))

# -- v2.1: authored ink contours and curved natural tails -----------------
# Deliberately deterministic: browser preview and Python output agree on geometry.
_BASE_SHAPE_POINTS = shape_points

def shape_points(item, preset, scale=1):
    base = preset['shape']['base']
    points = _BASE_SHAPE_POINTS(item, preset, scale)
    style = str(item.get('ink_style') or preset['shape'].get('ink_style') or 'clean')
    rough = max(0, min(1, float(item.get('ink_roughness',preset['shape'].get('ink_roughness',0)))))
    custom = base in ('brush_oval','loose_oval','sweeping','ragged','sigh','smoke','falling',
                      'shout_right','scream','breakout','peel','ribbon','gash')
    if not custom and style=='clean':return points
    x=float(item.get('x',0))*scale;y=float(item.get('y',0))*scale
    w=float(item.get('w',320))*scale;h=float(item.get('h',160))*scale
    cx=x+w*.5;cy=y+h*.5
    anchored=bool(preset['shape'].get('anchors'))
    if anchored:
        anchors=preset['shape']['anchors'];k=len(anchors);points=[]
        for i in range(k):
            p0=anchors[(i-1)%k];p1=anchors[i];p2=anchors[(i+1)%k];p3=anchors[(i+2)%k]
            for j in range(12):
                t=j/12;t2=t*t;t3=t2*t
                def cat(axis):
                    a,b,c,d=p0[axis],p1[axis],p2[axis],p3[axis]
                    return .5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t2+(-a+3*b-3*c+d)*t3)
                points.append((x+w*cat(0),y+h*cat(1)))
    elif custom:
        points=[(cx+w*.5*math.cos(-math.pi+2*math.pi*i/256),
                 cy+h*.5*math.sin(-math.pi+2*math.pi*i/256)) for i in range(256)]
        if base=='ribbon':
            points=[(cx+math.copysign(abs((px-cx)/(w*.5))**.70,px-cx)*w*.5,
                     cy+math.copysign(abs((py-cy)/(h*.5))**.80,py-cy)*h*.5) for px,py in points]
    result=[];n=len(points); freq=max(6,int(preset['shape'].get('lobes',8)))
    for i,(px,py) in enumerate(points):
        a=-math.pi+2*math.pi*i/n
        c=math.cos(a);s=math.sin(a)
        # A family of broad curved, slightly imperfect ink strokes; not a regular sine-wave oval.
        mod=1+rough*(.020*math.sin(3*a+.7)+.012*math.sin(7*a+1.7)+.005*math.sin(19*a+2))
        if anchored:pass
        elif base=='brush_oval':mod+=.014*math.sin(3*a+.4)+.009*math.cos(7*a+1.6)
        elif base=='loose_oval':mod+=.023*math.sin(3*a+.7)+.011*math.cos(7*a)
        elif base=='sweeping':mod+=.033*math.sin(2*a+.5)+.018*math.sin(5*a);px+=(.12*max(0,-s)-.05)*w*s
        elif base=='ragged':mod+=.027*math.sin(9*a+.9)+.009*math.sin(26*a)
        elif base=='sigh':mod+=.016*math.sin(4*a)+.013*math.cos(7*a);py+=max(0,s)*(.08+.05*c)*h
        elif base=='smoke':mod+=.042*math.sin(3*a+.8)+.015*math.cos(6*a)
        elif base=='falling':mod+=.033*math.sin(4*a)+.012*math.cos(9*a);py+=max(0,s)*(.04+.08*(.5+.5*c))*h
        elif base=='peel':mod+=.038*math.sin(12*a+1.1)+.016*math.cos(29*a+.4)
        elif base=='ribbon':mod+=.016*math.cos(5*a);py+=.06*h*c
        elif base=='gash':mod+=.036*math.sin(11*a+1)+.024*math.cos(17*a);py+=.025*h*c
        elif base in ('shout_right','scream','breakout'):
            z=(a/(2*math.pi)*freq + .11)
            frac=z-math.floor(z)
            tri=1-abs(2*frac-1) # smooth triangular teeth
            right=max(0,c)**.7
            strength=.56 if base=='shout_right' else .55 if base=='scream' else .61
            weight=(right if base=='shout_right' else .25+.75*right if base=='breakout' else 1)
            mod+=strength*weight*(tri-.35)
        result.append((cx+(px-cx)*mod,cy+(py-cy)*mod))
    return result

def _quadratic(a,b,control,steps=8):
    return [((1-t)**2*a[0]+2*(1-t)*t*control[0]+t*t*b[0],
             (1-t)**2*a[1]+2*(1-t)*t*control[1]+t*t*b[1]) for t in [i/steps for i in range(1,steps+1)]]

def _ink_tail_path(start,end,tip,kind,curve,scale):
    # From left shoulder to the tip, then back into the shape on the right shoulder.
    vx=tip[0]-(start[0]+end[0])*.5; vy=tip[1]-(start[1]+end[1])*.5
    dist=max(1,math.hypot(vx,vy)); perp=(-vy/dist,vx/dist)
    bend=(.035+.11*curve)*min(100*scale,dist)
    # S-curves and fine stems show continuity of the nib and do not look like a pasted triangle.
    if kind in ('stem','swoop','curved'):
        if kind=='stem':bend*=.65
        if kind=='swoop':bend*=1.9
        c1=(start[0]+vx*.39+perp[0]*bend,start[1]+vy*.39+perp[1]*bend)
        c2=(end[0]+vx*.50+perp[0]*bend*.8,end[1]+vy*.50+perp[1]*bend*.8)
        return _quadratic(start,tip,c1,10)+_quadratic(tip,end,c2,10)
    if kind=='zigzag':
        return [(start[0]+vx*.46+perp[0]*12*scale,start[1]+vy*.46+perp[1]*12*scale),tip,
                (end[0]+vx*.38-perp[0]*12*scale,end[1]+vy*.38-perp[1]*12*scale),end]
    return [tip,end]

def tail_polygon(points,item,preset,scale):
    tips=_tail_anchors(item,preset,scale)
    if not tips or preset["tail"]["type"]=="stem":return points
    n=len(points)
    width=float(item.get('tail_width',preset['tail']['width']))
    gap=max(2,min(n//12,round(n*max(.008,min(.17,width))*.5)))
    indices=[_edge_index(points,*tip,item,scale) for tip in tips]
    if len(indices)>1:
        distances=[min(abs(a-b),n-abs(a-b)) for i,a in enumerate(indices) for b in indices[i+1:]]
        if distances:gap=min(gap,max(1,int((min(distances)-3)/2)))
    zones=[]
    for k,tip in zip(indices,tips):
        if any(min(abs(k-other),n-abs(k-other))<2*gap+1 for other,_ in zones):continue
        zones.append((k,tip))
    if not zones:return points
    kmap={(k-gap)%n:(k,tip) for k,tip in zones}
    omit=set()
    for k,_ in zones:
        omit.update((k+j)%n for j in range(-gap+1,gap+1))
    out=[];kind=preset['tail']['type']
    curve=max(0,min(1,float(item.get('tail_curve',preset['tail'].get('curve',0)))))
    for i,p in enumerate(points):
        if i in kmap:
            k,tip=kmap[i];start=points[(k-gap)%n];end=points[(k+gap)%n]
            out.append(start);out.extend(_ink_tail_path(start,end,tip,kind,curve,scale))
        elif i not in omit:
            out.append(p)
    return out

def curved_tail_center(start,tip,bends=None,scale=1):
    """Return (t,x,y) samples of a smooth authored centerline in render pixels."""
    knots=[(0.,tuple(start))]
    for b in (bends if isinstance(bends,list) else [])[:24]:
        if not isinstance(b,dict) or not all(_finite(b.get(k)) for k in ('x','y','t')):continue
        knots.append((max(.001,min(.999,float(b['t']))),(float(b['x'])*scale,float(b['y'])*scale)))
    knots[1:]=sorted(knots[1:],key=lambda v:v[0])
    knots.append((1.,tuple(tip)))
    for i in range(1,len(knots)-1):
        if knots[i][0]<=knots[i-1][0]+1e-4:
            knots[i]=(knots[i-1][0]+1e-4,knots[i][1])
    samples=[]
    for i in range(len(knots)-1):
        a,ap=knots[i];b,bp=knots[i+1];prev,pp=knots[max(0,i-1)];nxt,np=knots[min(len(knots)-1,i+2)]
        dt=max(1e-5,b-a)
        ma=tuple((bp[k]-ap[k])/dt if i==0 else (bp[k]-pp[k])/max(1e-5,b-prev) for k in (0,1))
        mb=tuple((bp[k]-ap[k])/dt if i==len(knots)-2 else (np[k]-ap[k])/max(1e-5,nxt-a) for k in (0,1))
        steps=max(8,math.ceil(dt*110))
        for j in range(0 if i==0 else 1,steps+1):
            u=j/steps;u2=u*u;u3=u2*u
            pos=tuple((2*u3-3*u2+1)*ap[k]+(u3-2*u2+u)*dt*ma[k]+
                      (-2*u3+3*u2)*bp[k]+(u3-u2)*dt*mb[k] for k in (0,1))
            samples.append((a+dt*u,*pos))
    return samples

def curved_tail_ribbon(start,end,tip,bends=None,scale=1):
    """A single tapered ribbon; every radius <= old half shoulder width."""
    mid=((start[0]+end[0])/2,(start[1]+end[1])/2)
    curve=curved_tail_center(mid,tip,bends,scale)
    half=math.hypot(end[0]-start[0],end[1]-start[1])/2
    first_dx=curve[1][1]-curve[0][1];first_dy=curve[1][2]-curve[0][2]
    side=-1 if (-first_dy*(start[0]-mid[0])+first_dx*(start[1]-mid[1]))<0 else 1
    left=[start];right=[end]
    for i in range(1,len(curve)-1):
        t,x,y=curve[i];dx=curve[i+1][1]-curve[i-1][1];dy=curve[i+1][2]-curve[i-1][2]
        length=max(1e-6,math.hypot(dx,dy));local_nx,local_ny=-dy/length*side,dx/length*side
        root_angle=math.atan2(start[1]-mid[1],start[0]-mid[0]);local_angle=math.atan2(local_ny,local_nx)
        delta=math.atan2(math.sin(local_angle-root_angle),math.cos(local_angle-root_angle))
        delta=max(-.70,min(.70,delta))
        u=min(1,t/.23);blend=u*u*(3-2*u);angle=root_angle+delta*blend
        nx,ny=math.cos(angle),math.sin(angle)
        radius=half*(1-t)
        left.append((x+nx*radius,y+ny*radius));right.append((x-nx*radius,y-ny*radius))
    return [*left,tip,*reversed(right)]

def independent_tail_segments(points,item,preset,scale):
    """Each pointer has a fixed attachment width unaffected by sibling pointers."""
    n=len(points);tips=_tail_anchors(item,preset,scale)
    custom=item.get('tail_points') if isinstance(item.get('tail_points'),list) else []
    raw_kind=preset['tail']['type'];kind='pointed' if raw_kind in ('none','chain') else raw_kind
    curve=max(0,min(1,float(item.get('tail_curve',preset['tail'].get('curve',0)))))
    result=[]
    for i,tip in enumerate(tips):
        individual=custom[i].get('width') if i<len(custom) and isinstance(custom[i],dict) else None
        width=float(individual if _finite(individual) else item.get('tail_width',preset['tail'].get('width',.085)))
        gap=max(2,min(n//12,round(n*max(.008,min(.17,width))*.5)))
        anchor=custom[i].get('anchor') if i<len(custom) and isinstance(custom[i],dict) else None
        k=round(max(0,min(1,float(anchor)))*n)%n if _finite(anchor) else _edge_index(points,*tip,item,scale)
        start=points[(k-gap)%n];end=points[(k+gap)%n]
        bends=custom[i].get('bend_points') if i<len(custom) and isinstance(custom[i],dict) else None
        path=curved_tail_ribbon(start,end,tip,bends,scale) if isinstance(bends,list) and bends else _ink_tail_path(start,end,tip,kind,curve,scale)
        result.append({'k':k,'gap':gap,'start':start,'end':end,'tip':tip,'kind':kind,'path':path,
                       'bends':bends})
    return result

def _ink_line(draw,points,stroke,width,line,ink,closed=True,scale=1):
    if not points:return
    path=points+([points[0]] if closed else [])
    if line in ('dashed','broken') or ink=='broken':
        # Dash lengths are measured in canvas pixels, not contour sample indices.
        # Keep them in lockstep with the JS canvas preview (13/9 and 27/7
        # at the editor's virtual 1000px width). Sampling-point-based dashes
        # became nearly solid at large render resolutions.
        run,gap=(13,9) if line=='dashed' else (27,7)
        lengths=(max(.5,run*scale),max(.5,gap*scale))
        on=True;remaining=lengths[0];segment=[]
        for a,b in zip(path,path[1:]):
            dx=b[0]-a[0];dy=b[1]-a[1];dist=math.hypot(dx,dy)
            if dist<=1e-9:continue
            pos=0.0
            while pos<dist-1e-9:
                step=min(remaining,dist-pos)
                start=(a[0]+dx*(pos/dist),a[1]+dy*(pos/dist))
                stop=(a[0]+dx*((pos+step)/dist),a[1]+dy*((pos+step)/dist))
                if on:
                    if not segment:segment.append(start)
                    segment.append(stop)
                pos+=step;remaining-=step
                if remaining<1e-8:
                    if segment:
                        draw.line(segment,fill=stroke,width=width,joint='curve')
                        segment=[]
                    on=not on;remaining=lengths[0 if on else 1]
        if segment:draw.line(segment,fill=stroke,width=width,joint='curve')
        return
    if ink in ('hand_ink','quill','brush','scratch'):
        # Broad confident nib, punctuated by restrained width variation.
        total=len(points)
        base_factor=1.30 if ink=='brush' else 1.0
        for i in range(0,total,2):
            j=min(total,i+2)
            mod=1+.26*math.sin(i*.063+.7)+.11*math.sin(i*.171+.4)
            if ink=='quill':mod=1+.18*math.sin(i*.057)
            if ink=='scratch':mod=.76+.35*abs(math.sin(i*.155))
            draw.line(path[i:j+1],fill=stroke,width=max(1,round(width*base_factor*mod)),joint='curve')
    else:draw.line(path,fill=stroke,width=width,joint='curve')

def draw_vector(draw,item,preset,scale,fill,stroke,width,outline_draw=None):
    shape=preset['shape'];pts=shape_points(item,preset,scale)
    # An individually chosen dotted/solid outline must override the preset,
    # just as it already does in the JavaScript editor preview.
    requested=item.get('outline_style')
    line=requested if requested in ('solid','dashed','broken','heavy','thin','faint') else shape.get('line','solid')
    ink=str(item.get('ink_style') or shape.get('ink_style') or 'clean')
    if line=='thin':width=max(1,int(width*.65))
    if line=='faint':width=max(1,int(width*.7))
    if line=='heavy':width=max(1,int(width*1.35))
    fill_opacity=max(0,min(1,float(item.get('fill_opacity',preset.get('defaults',{}).get('fill_opacity',1)))))
    fill_alpha=int(fill[3]*fill_opacity)
    outline_opacity=max(0,min(1,float(item.get('outline_opacity',preset.get('defaults',{}).get('outline_opacity',1)))))
    stroke=(*stroke[:3],int(stroke[3]*outline_opacity))
    # Never paint a zero-alpha outline: Pillow would erase the fill beneath it.
    ink_draw=outline_draw if outline_draw is not None else draw
    n=len(pts)
    tails=[] if item.get('kind')=='thought' else independent_tail_segments(pts,item,preset,scale)
    if fill_alpha>0:
        draw.polygon(pts,fill=(*fill[:3],fill_alpha))
        for t in tails:
            if t['kind']!='stem':
                draw.polygon([t['start'],*t['path']],fill=(*fill[:3],fill_alpha))
    # The outline is split at tail attachment arcs. Its remaining segments
    # plus all tail sides are stroked separately, without competing for width.
    blocked=set()
    for t in tails:
        if t['kind']!='stem':
            blocked.update((t['k']+j)%n for j in range(-t['gap'],t['gap']))
    pivot=(next(iter(blocked))+1)%n if blocked else 0
    paths=[];current=[]
    for j in range(n):
        i=(pivot+j)%n
        if i in blocked:
            if len(current)>1:paths.append(current)
            current=[];continue
        if not current:current=[pts[i]]
        current.append(pts[(i+1)%n])
    if len(current)>1:paths.append(current)
    for t in tails:
        if t['kind']=='stem':
            if isinstance(t.get('bends'),list) and t['bends']:
                paths.append([(x,y) for _,x,y in curved_tail_center(pts[t['k']],t['tip'],t['bends'],scale)])
                continue
            a=pts[t['k']];tip=t['tip'];vx=tip[0]-a[0];vy=tip[1]-a[1]
            curve=max(0,min(1,float(item.get('tail_curve',.5))))
            control=(a[0]+vx*.47+vy*.085*curve,a[1]+vy*.50-vx*.085*curve)
            paths.append([a]+_quadratic(a,tip,control,32))
        else:paths.append([t['start'],*t['path']])
    if stroke[3]>0:
        for path in paths:_ink_line(ink_draw,path,stroke,width,line,ink,closed=False,scale=scale)
    if item.get('kind')=='thought':
        for x,y,r in thought_trail(pts,item,preset,scale):
            bounds=(x-r,y-r,x+r,y+r)
            if fill_alpha:draw.ellipse(bounds,fill=(*fill[:3],fill_alpha))
            if stroke[3]:ink_draw.ellipse(bounds,outline=stroke,width=width)
    if stroke[3] and shape.get('decoration') in ('ornate','memory'):
        x=float(item.get('x',0))*scale;y=float(item.get('y',0))*scale
        w=float(item.get('w',320))*scale;h=float(item.get('h',154))*scale
        if shape['decoration']=='ornate':
            for xx in (x+w*.15,x+w*.85):
                for yy in (y+h*.19,y+h*.81):
                    r=3.6*scale
                    ink_draw.polygon([(xx,yy-r),(xx+r,yy),(xx,yy+r),(xx-r,yy)],fill=stroke)
        elif shape['decoration']=='memory':
            ink_draw.arc((x+w*.04,y+h*.05,x+w*.96,y+h*.95),0,360,fill=stroke,width=max(1,int(width*.45)))
    if preset['family']=='stack' and item.get('kind')=='thought':
        x=float(item['x'])*scale;y=float(item['y'])*scale
        for k in (0,1):
            px=x+(16+k*17)*scale;py=y+(13-k*9)*scale;r=(6-k*1.2)*scale
            bounds=(px-r,py-r,px+r,py+r)
            if fill_alpha:draw.ellipse(bounds,fill=(*fill[:3],fill_alpha))
            if stroke[3]:ink_draw.ellipse(bounds,outline=stroke,width=max(1,int(width*.7)))
