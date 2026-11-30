// Valhalla Speech Studio Library v2, original editable vector contours.
// Keep geometry aligned with vector_geometry.py. No raster speech bubbles.
export const V2_LIB_PATH = 'assets/vector_library_v2.json';
export function legacyPreset(e){
  const s=e.shape_style||'oval';
  if(e.kind==='thought')return ({oval:'thought_classic_cloud',cloud:'thought_classic_cloud',rough:'thought_anxious_thought',box:'thought_caption_hybrid',whisper:'thought_whisper_thought',burst:'thought_panic_thought'})[s]||'thought_classic_cloud';
  if(e.kind==='narration')return 'caption_box_empire';
  if(e.kind==='caption')return 'caption_box_classic';
  const asset=String(e.asset_id||'');
  if(asset.startsWith('balloons_')){
    if(asset.includes('hand_drawn'))return 'speech_rough_handdrawn';
    if(asset.includes('halftone'))return 'speech_organic_dialogue';
    if(/inked_(01|20|21)/.test(asset))return 'speech_shout_spike';
  }
  return ({oval:'speech_classic_oval',box:'speech_rounded_box',cloud:'speech_whisper_cloud',rough:'speech_rough_handdrawn',whisper:'speech_whisper_dashed',burst:'speech_shout_spike'})[s]||'speech_classic_oval';
}
export function upgradeElement(e,lib){
  if(!['speech','thought','narration','caption'].includes(e.kind))return e;
  if(!lib?.has(e.preset_id))e.preset_id=legacyPreset(e);
  // Keep text, colors, coordinates, speakers, and IDs; retire PNG balloon assets.
  if(String(e.asset_id||'').startsWith('balloons_'))delete e.asset_id;
  const p=lib?.get(e.preset_id);
  if(p){
    if(e.kind==='narration'||e.kind==='caption')e.kind='caption';
    if(e.tail2_x===undefined&&p.tail.type==='dual'){
      e.tail2_x=e.x+e.w*.28;e.tail2_y=e.y+e.h+65;
    }
    if(e.tail2_x===undefined&&p.tail.type==='triple'){
      e.tail2_x=e.x+e.w*.28;e.tail2_y=e.y+e.h+65;e.tail3_x=e.x+e.w*.5;e.tail3_y=e.y+e.h+92;
    }
  }
  return e;
}
export function getContours(e,p){
  const shape=p.shape,base=shape.base;
  const cx=e.x+e.w/2,cy=e.y+e.h/2,rx=e.w/2,ry=e.h/2;
  const freq=Math.max(2,Math.floor(Number.isFinite(+e.lobes)?+e.lobes:shape.lobes||8));
  const amp=Math.min(.45,Math.max(0,Number.isFinite(+e.amplitude)?+e.amplitude:shape.amplitude||0));
  const power=shape.power||2,phase=shape.phase||0;
  const n=base==='burst'?2*freq:256,pts=[];
  for(let i=0;i<n;i++){
    const a=-Math.PI+2*Math.PI*i/n,c=Math.cos(a),s=Math.sin(a);
    let u=c,v=s;
    if(['superellipse','scroll','note'].includes(base)){const expo=2/Math.max(1.7,power);u=Math.sign(c)*Math.abs(c)**expo;v=Math.sign(s)*Math.abs(s)**expo;}
    else if(base==='heart'){u=16*Math.sin(a)**3/17;v=-(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a))/17;}
    let f=1;
    if(base==='burst')f=i%2===0?1:1-amp;
    else if(base==='cloud'||base==='stack')f=.89+amp*(.5+.5*Math.cos(freq*a+phase));
    else if(base==='bean')f=1+amp*(.55*Math.sin(a+phase)+.3*Math.cos(2*a+phase));
    else if(base==='blob')f=1+amp*(.58*Math.cos(freq*a+phase)+.35*Math.sin(3*a+.6));
    else if(base==='rough'||base==='torn')f=1+amp*(.60*Math.sin(freq*a+phase)+.25*Math.cos((freq+7)*a+.8)+.15*Math.sin((freq+11)*a));
    else if(base==='jagged'||base==='angular'){const frac=((a/(2*Math.PI)*freq+phase/(2*Math.PI))%1+1)%1;f=1+amp*(4*Math.abs(frac-.5)-1);}
    else if(base==='wave')f=1+amp*(.6*Math.sin(freq*a+phase)+.4*Math.cos(3*a));
    else if(base==='petal')f=1+amp*(.7*Math.cos(freq*a+phase)+.3*Math.sin(2*a));
    else if(base==='droop')f=1+amp*(.5*Math.cos(freq*a)+.5*Math.sin(3*a));
    else if(base==='spiral')f=1+amp*(.6*Math.sin(freq*a)+.35*Math.sin(a+phase));
    else if(base==='scroll')f=1+amp*Math.cos(freq*a+phase);
    else if(base==='note')f=1+amp*(.7*Math.sin(freq*a)+.3*Math.cos(4*a));
    else if(amp)f=1+amp*Math.cos(freq*a+phase);
    if(base==='flat')v=Math.min(v,.77);
    if(base==='droop')v+=.12*(.5+.5*c);
    if(base==='bean')u+=.05*(1-v*v);
    if(base==='spiral')u+=.065*Math.sin(a*2);
    pts.push([cx+rx*u*f,cy+ry*v*f]);
  }
  return pts;
}
function edgeIndex(pts,tip,e){
  const cx=e.x+e.w/2,cy=e.y+e.h/2,rx=Math.max(1,e.w/2),ry=Math.max(1,e.h/2);
  const aim=Math.atan2((tip[1]-cy)/ry,(tip[0]-cx)/rx);let k=0,best=Infinity;
  for(let i=0;i<pts.length;i++){const a=Math.atan2((pts[i][1]-cy)/ry,(pts[i][0]-cx)/rx);const d=Math.abs(Math.atan2(Math.sin(a-aim),Math.cos(a-aim)));if(d<best){best=d;k=i;}}
  return k;
}
// New layouts store an arbitrary number of independent tail tips. Legacy
// tail_x / tail2_x / tail3_x layouts remain readable without migration.
export function tailHandles(e,p){
  if(Array.isArray(e.tail_points))return e.tail_points.slice(0,32)
    .filter(t=>t&&Number.isFinite(Number(t.x))&&Number.isFinite(Number(t.y)))
    .map(t=>[Number(t.x),Number(t.y)]);
  if(e.kind==='thought')return [[e.tail_x??e.x+e.w*.72,e.tail_y??e.y+e.h+60]];
  const t=p.tail.type;if(['none','chain'].includes(t))return [];
  const a=[[e.tail_x??e.x+e.w*.72,e.tail_y??e.y+e.h+60]];
  if(t==='dual'||t==='triple')a.push([e.tail2_x??e.x+e.w*.28,e.tail2_y??e.y+e.h+68]);
  if(t==='triple')a.push([e.tail3_x??e.x+e.w*.52,e.tail3_y??e.y+e.h+92]);
  return a;
}
export function tailContour(pts,e,p){
  const tips=tailHandles(e,p);if(!tips.length)return pts;
  const n=pts.length;
  let gap=Math.max(2,Math.min(Math.floor(n/12),Math.floor(n*Math.max(.012,Math.min(.15,e.tail_width??p.tail.width))*.5)));
  const indices=tips.map(tip=>edgeIndex(pts,tip,e));
  if(indices.length>1){let distance=n;for(let i=0;i<indices.length;i++)for(let j=i+1;j<indices.length;j++)distance=Math.min(distance,Math.abs(indices[i]-indices[j]),n-Math.abs(indices[i]-indices[j]));gap=Math.min(gap,Math.max(1,Math.floor((distance-3)/2)));}
  const zones=[];
  for(let i=0;i<tips.length;i++){const tip=tips[i],k=indices[i];if(zones.some(([other])=>Math.min(Math.abs(k-other),n-Math.abs(k-other))<2*gap+1))continue;zones.push([k,tip]);}
  zones.sort((a,b)=>a[0]-b[0]);const out=[];
  for(let i=0;i<n;i++){
    let skip=false;
    for(const [k,tip] of zones){const start=pts[(k-gap+n)%n],end=pts[(k+gap)%n];
      if((i-(k-gap)+n)%n===0){if(!out.length||out.at(-1)!==start)out.push(start);
        if(p.tail.type==='curved'){const m=[(start[0]+tip[0])*.5,(start[1]+tip[1])*.5];out.push([m[0]+(tip[1]-start[1])*.035,m[1]-(tip[0]-start[0])*.035]);}
        else if(p.tail.type==='zigzag')out.push([start[0]+(tip[0]-start[0])*.44+10,start[1]+(tip[1]-start[1])*.44-8]);
        out.push(tip);
        if(p.tail.type==='zigzag')out.push([end[0]+(tip[0]-end[0])*.42-10,end[1]+(tip[1]-end[1])*.42+8]);
        out.push(end);
      }
      if((i-k+n)%n<=gap||(k-i+n)%n<gap)skip=true;
    }
    if(!skip)out.push(pts[i]);
  }
  return out;
}
export function thoughtTrail(pts,e,p){
  const count=Math.max(1,Math.min(8,Math.floor(e.trail_count??p.tail.count??3)));
  const out=[];
  for(const [i,tip] of tailHandles(e,p).entries()){
    const anchor=e.tail_points?.[i]?.anchor;
    const index=Number.isFinite(Number(anchor))&&anchor!==undefined
      ?Math.round(Math.max(0,Math.min(1,Number(anchor)))*pts.length)%pts.length
      :edgeIndex(pts,tip,e);
    const start=pts[index];
    const bends=e.tail_points?.[i]?.bend_points;
    const curve=Array.isArray(bends)&&bends.length?curvedTailCenter(start,tip,bends):null;
    for(let i=0;i<count;i++){
      const t=(i+1)/(count+1);
      const location=curve?curve.reduce((best,v)=>Math.abs(v.t-t)<Math.abs(best.t-t)?v:best).p:
        [start[0]+(tip[0]-start[0])*t,start[1]+(tip[1]-start[1])*t];
      out.push([location[0],location[1],
        Math.max(2.5,12.5-8.8*i/Math.max(1,count-1))]);
    }
  }
  return out;
}
export function renderPreset(ctx,e,p){
  const pts=getContours(e,p),poly=e.kind==='thought'?pts:tailContour(pts,e,p);
  const line=p.shape.line||'solid';ctx.save();ctx.beginPath();poly.forEach((v,i)=>i?ctx.lineTo(v[0],v[1]):ctx.moveTo(v[0],v[1]));ctx.closePath();ctx.fill();
  if(line==='dashed')ctx.setLineDash([7,7]);if(line==='broken')ctx.setLineDash([19,7]);
  if(line==='thin'||line==='faint')ctx.lineWidth*=.7;if(line==='heavy')ctx.lineWidth*=1.6;
  ctx.stroke();ctx.setLineDash([]);
  if(e.kind==='thought'){
    for(const [x,y,r] of thoughtTrail(pts,e,p)){ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();ctx.stroke();}
  }
  if(p.shape.decoration==='ornate'){
    for(const x of [e.x+e.w*.15,e.x+e.w*.85])for(const y of [e.y+e.h*.19,e.y+e.h*.81]){
      const r=3.6;ctx.beginPath();ctx.moveTo(x,y-r);ctx.lineTo(x+r,y);ctx.lineTo(x,y+r);ctx.lineTo(x-r,y);ctx.closePath();ctx.fillStyle=e.stroke||'#50352a';ctx.fill();
    }
  }else if(p.shape.decoration==='memory'){
    ctx.save();ctx.lineWidth*=.45;ctx.beginPath();ctx.ellipse(e.x+e.w/2,e.y+e.h/2,e.w*.46,e.h*.45,0,0,Math.PI*2);ctx.stroke();ctx.restore();
  }
  if(p.family==='stack'&&e.kind==='thought'){
    for(const [k,r] of [[0,6],[1,4.8]]){ctx.beginPath();ctx.arc(e.x+16+k*17,e.y+13-k*9,r,0,Math.PI*2);ctx.fill();ctx.stroke();}
  }
  ctx.restore();
}

// --- v2.1 premium hand ink: deterministic counterpart to vector_geometry.py.
export function inkContours(e,p){
  const pts=getContours(e,p),base=p.shape.base,style=e.ink_style||p.shape.ink_style||'clean';
  const rough=Math.max(0,Math.min(1,Number(e.ink_roughness??p.shape.ink_roughness??0)));
  const custom=['brush_oval','loose_oval','sweeping','ragged','sigh','smoke','falling','shout_right','scream','breakout','peel','ribbon','gash'].includes(base);
  if(!custom&&style==='clean')return pts;
  const cx=e.x+e.w*.5,cy=e.y+e.h*.5,freq=Math.max(6,p.shape.lobes||8);
  let samples=pts;
  const anchored=Array.isArray(p.shape.anchors)&&p.shape.anchors.length>3;
  if(anchored){
    const anchors=p.shape.anchors,k=anchors.length;samples=[];
    for(let i=0;i<k;i++){
      const p0=anchors[(i-1+k)%k],p1=anchors[i],p2=anchors[(i+1)%k],p3=anchors[(i+2)%k];
      for(let j=0;j<12;j++){
        const t=j/12,t2=t*t,t3=t2*t;
        const cat=(axis)=>{const a=p0[axis],b=p1[axis],c=p2[axis],d=p3[axis];return .5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t2+(-a+3*b-3*c+d)*t3);};
        samples.push([e.x+e.w*cat(0),e.y+e.h*cat(1)]);
      }
    }
  }else if(custom){samples=Array.from({length:256},(_,i)=>{const a=-Math.PI+2*Math.PI*i/256;
    let x=cx+e.w*.5*Math.cos(a),y=cy+e.h*.5*Math.sin(a);
    if(base==='ribbon'){
      x=cx+Math.sign(x-cx)*Math.abs((x-cx)/(e.w*.5))**.70*e.w*.5;
      y=cy+Math.sign(y-cy)*Math.abs((y-cy)/(e.h*.5))**.80*e.h*.5;
    }
    return [x,y];});}
  const n=samples.length;
  return samples.map(([x0,y0],i)=>{
    const a=-Math.PI+2*Math.PI*i/n,c=Math.cos(a),s=Math.sin(a);
    let x=x0,y=y0;
    let mod=1+rough*(.020*Math.sin(3*a+.7)+.012*Math.sin(7*a+1.7)+.005*Math.sin(19*a+2));
    if(anchored){}
    else if(base==='brush_oval')mod+=.014*Math.sin(3*a+.4)+.009*Math.cos(7*a+1.6);
    else if(base==='loose_oval')mod+=.023*Math.sin(3*a+.7)+.011*Math.cos(7*a);
    else if(base==='sweeping'){mod+=.033*Math.sin(2*a+.5)+.018*Math.sin(5*a);x+=(.12*Math.max(0,-s)-.05)*e.w*s;}
    else if(base==='ragged')mod+=.027*Math.sin(9*a+.9)+.009*Math.sin(26*a);
    else if(base==='sigh'){mod+=.016*Math.sin(4*a)+.013*Math.cos(7*a);y+=Math.max(0,s)*(.08+.05*c)*e.h;}
    else if(base==='smoke')mod+=.042*Math.sin(3*a+.8)+.015*Math.cos(6*a);
    else if(base==='falling'){mod+=.033*Math.sin(4*a)+.012*Math.cos(9*a);y+=Math.max(0,s)*(.04+.08*(.5+.5*c))*e.h;}
    else if(base==='peel')mod+=.038*Math.sin(12*a+1.1)+.016*Math.cos(29*a+.4);
    else if(base==='ribbon'){mod+=.016*Math.cos(5*a);y+=.06*e.h*c;}
    else if(base==='gash'){mod+=.036*Math.sin(11*a+1)+.024*Math.cos(17*a);y+=.025*e.h*c;}
    else if(['shout_right','scream','breakout'].includes(base)){
      const z=a/(2*Math.PI)*freq+.11,frac=z-Math.floor(z),tri=1-Math.abs(2*frac-1);
      const right=Math.max(0,c)**.7;
      const strength=base==='shout_right'?.56:base==='scream'?.55:.61;
      const weight=base==='shout_right'?right:base==='breakout'?.25+.75*right:1;
      mod+=strength*weight*(tri-.35);
    }
    return [cx+(x-cx)*mod,cy+(y-cy)*mod];
  });
}
function inkQuad(a,b,control,steps=10){
  const out=[];
  for(let i=1;i<=steps;i++){const t=i/steps,s=1-t;
    out.push([s*s*a[0]+2*s*t*control[0]+t*t*b[0],s*s*a[1]+2*s*t*control[1]+t*t*b[1]]);
  }
  return out;
}
function inkPath(start,end,tip,kind,curve){
  const vx=tip[0]-(start[0]+end[0])*.5,vy=tip[1]-(start[1]+end[1])*.5;
  const dist=Math.max(1,Math.hypot(vx,vy)),perp=[-vy/dist,vx/dist];
  let bend=(.035+.11*curve)*Math.min(100,dist);
  if(['stem','swoop','curved'].includes(kind)){
    if(kind==='stem')bend*=.65;if(kind==='swoop')bend*=1.9;
    const c1=[start[0]+vx*.39+perp[0]*bend,start[1]+vy*.39+perp[1]*bend];
    const c2=[end[0]+vx*.5+perp[0]*bend*.8,end[1]+vy*.5+perp[1]*bend*.8];
    return [...inkQuad(start,tip,c1),...inkQuad(tip,end,c2)];
  }
  if(kind==='zigzag')return [[start[0]+vx*.46+perp[0]*12,start[1]+vy*.46+perp[1]*12],tip,[end[0]+vx*.38-perp[0]*12,end[1]+vy*.38-perp[1]*12],end];
  return [tip,end];
}
export function inkTailContour(points,e,p){
  const tips=tailHandles(e,p);if(!tips.length||p.tail.type==='stem')return points;
  const n=points.length,kind=p.tail.type;
  let gap=Math.max(2,Math.min(Math.floor(n/12),Math.round(n*Math.max(.008,Math.min(.17,e.tail_width??p.tail.width))*.5)));
  const indices=tips.map(tip=>edgeIndex(points,tip,e));
  if(indices.length>1){let d=n;for(let i=0;i<indices.length;i++)for(let j=i+1;j<indices.length;j++)d=Math.min(d,Math.abs(indices[i]-indices[j]),n-Math.abs(indices[i]-indices[j]));gap=Math.min(gap,Math.max(1,Math.floor((d-3)/2)));}
  const zones=[];
  for(let i=0;i<tips.length;i++){const tip=tips[i],k=indices[i];if(zones.some(([other])=>Math.min(Math.abs(k-other),n-Math.abs(k-other))<2*gap+1))continue;zones.push([k,tip]);}
  if(!zones.length)return points;
  const at=new Map(),omit=new Set();
  for(const [k,tip] of zones){at.set((k-gap+n)%n,[k,tip]);for(let j=-gap+1;j<=gap;j++)omit.add((k+j+n)%n);}
  const out=[],curve=Math.max(0,Math.min(1,e.tail_curve??p.tail.curve??0));
  for(let i=0;i<n;i++){
    if(at.has(i)){const [k,tip]=at.get(i),start=points[(k-gap+n)%n],end=points[(k+gap)%n];out.push(start,...inkPath(start,end,tip,kind,curve));}
    else if(!omit.has(i))out.push(points[i]);
  }
  return out;
}
// Smooth, per-arrow centerline authored by optional bend_points [{x,y,t}].
// t is the fixed fraction of the arrow from shoulder to tip. It never changes
// when another bend moves. Width is a linear taper from the existing shoulder
// width to zero: a bend can curve an arrow but NEVER widen it.
export function curvedTailCenter(start,tip,bends=[],scale=1){
  const origin=[Number(start[0]),Number(start[1])],end=[Number(tip[0]),Number(tip[1])];
  const safe=Array.isArray(bends)?bends.slice(0,24).filter(b=>b&&
    [b.x,b.y,b.t].every(v=>Number.isFinite(Number(v)))):[];
  const knots=[{t:0,p:origin},...safe.map(b=>({t:Math.max(.001,Math.min(.999,Number(b.t))),
    p:[Number(b.x)*scale,Number(b.y)*scale]})).sort((a,b)=>a.t-b.t),{t:1,p:end}];
  // Older/imported layouts with near-coincident bend t values cannot create
  // zero-length interpolation intervals.
  for(let i=1;i<knots.length-1;i++)knots[i].t=Math.max(knots[i].t,knots[i-1].t+1e-4);
  const points=[];
  function evaluate(i,u){
    const a=knots[i],b=knots[i+1],prev=knots[Math.max(0,i-1)],next=knots[Math.min(knots.length-1,i+2)];
    const dt=Math.max(1e-5,b.t-a.t),u2=u*u,u3=u2*u;
    const ma=prev===a?[(b.p[0]-a.p[0])/dt,(b.p[1]-a.p[1])/dt]:
      [(b.p[0]-prev.p[0])/Math.max(1e-5,b.t-prev.t),(b.p[1]-prev.p[1])/Math.max(1e-5,b.t-prev.t)];
    const mb=next===b?[(b.p[0]-a.p[0])/dt,(b.p[1]-a.p[1])/dt]:
      [(next.p[0]-a.p[0])/Math.max(1e-5,next.t-a.t),(next.p[1]-a.p[1])/Math.max(1e-5,next.t-a.t)];
    return [0,1].map(k=>(2*u3-3*u2+1)*a.p[k]+(u3-2*u2+u)*dt*ma[k]+
      (-2*u3+3*u2)*b.p[k]+(u3-u2)*dt*mb[k]);
  }
  for(let i=0;i<knots.length-1;i++){
    const steps=Math.max(8,Math.ceil((knots[i+1].t-knots[i].t)*110));
    for(let j=i===0?0:1;j<=steps;j++){
      const u=j/steps;points.push({t:knots[i].t+(knots[i+1].t-knots[i].t)*u,p:evaluate(i,u)});
    }
  }
  return points;
}
export function curvedTailRibbon(start,end,tip,bends=[],scale=1){
  const mid=[(start[0]+end[0])/2,(start[1]+end[1])/2];
  const centerline=curvedTailCenter(mid,tip,bends,scale);
  const half=Math.hypot(end[0]-start[0],end[1]-start[1])/2;
  const firstDx=centerline[1].p[0]-centerline[0].p[0],firstDy=centerline[1].p[1]-centerline[0].p[1];
  const side=(-firstDy*(start[0]-mid[0])+firstDx*(start[1]-mid[1]))<0?-1:1;
  const left=[start],right=[end];
  for(let i=1;i<centerline.length-1;i++){
    const curr=centerline[i],before=centerline[i-1].p,after=centerline[i+1].p;
    const dx=after[0]-before[0],dy=after[1]-before[1],length=Math.max(1e-6,Math.hypot(dx,dy));
    const localNx=-dy/length*side,localNy=dx/length*side;
    // Smoothly rotate the section from the existing balloon shoulder.
    // Limit rotation to 40 degrees: sharp bends can never twist the two
    // arrow edges across each other or produce a sudden fat corner.
    const rootAngle=Math.atan2(start[1]-mid[1],start[0]-mid[0]);
    const localAngle=Math.atan2(localNy,localNx);
    let delta=Math.atan2(Math.sin(localAngle-rootAngle),Math.cos(localAngle-rootAngle));
    delta=Math.max(-.70,Math.min(.70,delta));
    const u=Math.min(1,curr.t/.23),blend=u*u*(3-2*u),angle=rootAngle+delta*blend;
    const nx=Math.cos(angle),ny=Math.sin(angle);
    const radius=half*(1-curr.t);
    left.push([curr.p[0]+nx*radius,curr.p[1]+ny*radius]);
    right.push([curr.p[0]-nx*radius,curr.p[1]-ny*radius]);
  }
  // The two sides meet in the original tip; no round cap and no extra width.
  return {path:[...left,tip,...right.reverse()],centerline};
}

// Find the closest point on the actual rendered balloon outline. The stored
// anchor uses the same normalized contour position as the JS/Python renderers.
// Dragging this handle never edits the tip, bends, or shoulder width.
export function nearestContourAnchor(points,point){
  if(!Array.isArray(points)||!points.length)return 0;
  let nearest=0,best=Infinity;
  const x=Number(point.x),y=Number(point.y),n=points.length;
  for(let i=0;i<n;i++){
    const a=points[i],b=points[(i+1)%n];
    const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.max(1e-12,dx*dx+dy*dy);
    const u=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/len));
    const px=a[0]+dx*u,py=a[1]+dy*u,d=(x-px)**2+(y-py)**2;
    if(d<best){best=d;nearest=(i+u)/n;}
  }
  return nearest>=1?0:nearest;
}
// Crucially, every arrow keeps its OWN fixed attachment gap, independent of
// all other tips. No global gap shrinking and no discarded colliding zones.
export function inkTailAttachments(points,e,p){
  const kind=p.tail.type==='none'||p.tail.type==='chain'?'pointed':p.tail.type;
  const n=points.length,curve=Math.max(0,Math.min(1,e.tail_curve??p.tail.curve??0));
  return tailHandles(e,p).map((tip,i)=>{
    const individual=Array.isArray(e.tail_points)?e.tail_points[i]?.width:undefined;
    const width=Math.max(.008,Math.min(.17,Number(individual??e.tail_width??p.tail.width??.085)));
    const gap=Math.max(2,Math.min(Math.floor(n/12),Math.round(n*width*.5)));
    const anchor=Array.isArray(e.tail_points)?e.tail_points[i]?.anchor:undefined;
    const k=anchor!==undefined&&Number.isFinite(Number(anchor))
      ?Math.round(Math.max(0,Math.min(1,Number(anchor)))*n)%n:edgeIndex(points,tip,e);
    const start=points[(k-gap+n)%n],end=points[(k+gap)%n];
    const bends=Array.isArray(e.tail_points)?e.tail_points[i]?.bend_points:undefined;
    const ribbon=Array.isArray(bends)&&bends.length?curvedTailRibbon(start,end,tip,bends):null;
    return {k,gap,start,end,tip,kind,path:ribbon?.path|| (kind==='stem'?[tip]:inkPath(start,end,tip,kind,curve)),
      centerline:ribbon?.centerline};
  });
}
export function renderInkPreset(ctx,e,p){
  const pts=inkContours(e,p),n=pts.length;
  const tails=e.kind==='thought'?[]:inkTailAttachments(pts,e,p);
  const line=(e.outline_style&&e.outline_style!=='preset'?e.outline_style:(p.shape.line||'solid')),ink=e.ink_style||p.shape.ink_style||'clean';
  const opacityValue=(value,fallback)=>Number.isFinite(Number(value))?Math.max(0,Math.min(1,Number(value))):fallback;
  const alpha=opacityValue(e.fill_opacity??p.defaults.fill_opacity??1,1);
  const outlineAlpha=opacityValue(e.outline_opacity??p.defaults.outline_opacity??1,1);
  ctx.save();ctx.lineJoin='round';ctx.lineCap='round';
  const original=ctx.lineWidth;
  if(line==='thin'||line==='faint')ctx.lineWidth*=.7;else if(line==='heavy')ctx.lineWidth*=1.35;
  const width=ctx.lineWidth;
  // Fill all overlapping tail wedges in the same path to keep fill opacity
  // consistent. Then stroke every tail independently.
  ctx.beginPath();pts.forEach((v,i)=>i?ctx.lineTo(v[0],v[1]):ctx.moveTo(v[0],v[1]));ctx.closePath();
  for(const t of tails){
    if(t.kind==='stem')continue;
    ctx.moveTo(...t.start);for(const point of t.path)ctx.lineTo(...point);ctx.closePath();
  }
  if(alpha>0){ctx.save();ctx.globalAlpha*=alpha;ctx.fill();ctx.restore();}
  const blocked=new Set();
  for(const t of tails){
    if(t.kind==='stem')continue;
    for(let j=-t.gap;j<t.gap;j++)blocked.add((t.k+j+n)%n);
  }
  const paths=[];let current=[];
  const pivot=blocked.size?([...blocked][0]+1)%n:0;
  for(let j=0;j<n;j++){
    const i=(pivot+j)%n;
    if(blocked.has(i)){if(current.length>1)paths.push(current);current=[];continue;}
    if(!current.length)current=[pts[i]];
    current.push(pts[(i+1)%n]);
  }
  if(current.length>1)paths.push(current);
  for(const t of tails){
    if(t.kind==='stem'){
      const bends=e.tail_points?.[tails.indexOf(t)]?.bend_points;
      if(Array.isArray(bends)&&bends.length){
        paths.push(curvedTailCenter(pts[t.k],t.tip,bends).map(sample=>sample.p));continue;
      }
      const a=pts[t.k],tip=t.tip,vx=tip[0]-a[0],vy=tip[1]-a[1],curve=Math.max(0,Math.min(1,e.tail_curve??.5));
      const control=[a[0]+vx*.47+vy*.085*curve,a[1]+vy*.50-vx*.085*curve];
      paths.push([a,...inkQuad(a,tip,control,32)]);
    }else paths.push([t.start,...t.path]);
  }
  // Scope contour alpha separately; fills and text never inherit it.
  if(outlineAlpha>0){
  ctx.save();ctx.globalAlpha*=outlineAlpha;
  if(line==='dashed'||line==='broken'||ink==='broken')ctx.setLineDash(line==='dashed'?[13,9]:[27,7]);
  if(['hand_ink','quill','brush','scratch'].includes(ink)&&line!=='dashed'&&line!=='broken'){
    for(const path of paths){
      for(let i=0;i<path.length-1;i+=2){
        const j=Math.min(path.length-1,i+2);
        let mod=1+.26*Math.sin(i*.063+.7)+.11*Math.sin(i*.171+.4);
        if(ink==='quill')mod=1+.18*Math.sin(i*.057);
        if(ink==='scratch')mod=.76+.35*Math.abs(Math.sin(i*.155));
        ctx.lineWidth=Math.max(.55,width*(ink==='brush'?1.30:1)*mod);
        ctx.beginPath();ctx.moveTo(...path[i]);for(let k=i+1;k<=j;k++)ctx.lineTo(...path[k]);ctx.stroke();
      }
    }
  }else{
    ctx.beginPath();for(const path of paths){ctx.moveTo(...path[0]);for(let i=1;i<path.length;i++)ctx.lineTo(...path[i]);}ctx.stroke();
  }
  ctx.setLineDash([]);ctx.lineWidth=original;ctx.restore();
  }
  ctx.lineWidth=original;
  if(e.kind==='thought'){
    for(const [x,y,r] of thoughtTrail(pts,e,p)){
      ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);
      if(alpha>0){ctx.save();ctx.globalAlpha*=alpha;ctx.fill();ctx.restore();}
      if(outlineAlpha>0){ctx.save();ctx.globalAlpha*=outlineAlpha;ctx.stroke();ctx.restore();}
    }
  }
  if(outlineAlpha>0){
  ctx.save();ctx.globalAlpha*=outlineAlpha;
  if(p.shape.decoration==='ornate'){
    for(const x of [e.x+e.w*.15,e.x+e.w*.85])for(const y of [e.y+e.h*.19,e.y+e.h*.81]){
      const r=3.6;ctx.beginPath();ctx.moveTo(x,y-r);ctx.lineTo(x+r,y);ctx.lineTo(x,y+r);ctx.lineTo(x-r,y);ctx.closePath();ctx.fillStyle=e.stroke||'#50352a';ctx.fill();
    }
  }else if(p.shape.decoration==='memory'){
    ctx.save();ctx.lineWidth*=.45;ctx.beginPath();ctx.ellipse(e.x+e.w/2,e.y+e.h/2,e.w*.46,e.h*.45,0,0,Math.PI*2);ctx.stroke();ctx.restore();
  }
  ctx.restore();
  }
  if(p.family==='stack'&&e.kind==='thought'){
    for(const [k,r] of [[0,6],[1,4.8]]){
      ctx.beginPath();ctx.arc(e.x+16+k*17,e.y+13-k*9,r,0,Math.PI*2);
      if(alpha>0){ctx.save();ctx.globalAlpha*=alpha;ctx.fill();ctx.restore();}
      if(outlineAlpha>0){ctx.save();ctx.globalAlpha*=outlineAlpha;ctx.stroke();ctx.restore();}
    }
  }
  ctx.restore();
}
