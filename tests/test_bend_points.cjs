const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const code=fs.readFileSync(path.join(root,'web/js/valhalla_speech_vectors_v2.js'),'utf8').replace(/^export /gm,'');
const ctx={Math,Number,Array,Object,Set,Map,console};vm.createContext(ctx);
vm.runInContext(code+'\nthis.api={inkTailAttachments,inkContours,curvedTailCenter,curvedTailRibbon};',ctx);
const api=ctx.api;
const lib=JSON.parse(fs.readFileSync(path.join(root,'web/assets/vector_library_v2.json')));
const preset=lib.presets.find(p=>p.id==='speech_classic_oval');
const obj={kind:'speech',x:80,y:60,w:480,h:120,tail_points:[
 {x:430,y:460,width:.085,anchor:.76,bend_points:[{x:360,y:255,t:.35},{x:285,y:340,t:.69}]},
 {x:140,y:365,width:.12,anchor:.33}]};
const pts=api.inkContours(obj,preset),before=api.inkTailAttachments(pts,obj,preset);
assert.equal(before.length,2);
const arrow=before[0],mid=[(arrow.start[0]+arrow.end[0])/2,(arrow.start[1]+arrow.end[1])/2];
const center=api.curvedTailCenter(mid,arrow.tip,obj.tail_points[0].bend_points);
assert.equal(arrow.path.length,2*center.length-1);
const rootWidth=Math.hypot(arrow.start[0]-arrow.end[0],arrow.start[1]-arrow.end[1]);
for(let i=1;i<center.length-1;i++){
 const a=arrow.path[i],b=arrow.path.at(-(i+1)),actual=Math.hypot(a[0]-b[0],a[1]-b[1]);
 assert(Math.abs(actual-rootWidth*(1-center[i].t))<.001);
}
const changed=structuredClone(obj);changed.tail_points[0].bend_points[0].y-=25;
const after=api.inkTailAttachments(pts,changed,preset);
assert.deepEqual([...after[1].path],[...before[1].path]);
assert.equal(after[0].gap,before[0].gap);
assert.notDeepEqual([...after[0].path],[...before[0].path]);
const plain=structuredClone(obj);plain.tail_points[0].bend_points=[];
assert.equal(api.inkTailAttachments(pts,plain,preset)[0].path.length,2);
const editor=fs.readFileSync(path.join(root,'web/js/valhalla_speech_studio.js'),'utf8');
for(const literal of ['canvas.addEventListener("dblclick",evt=>','deleteActiveBend','bend_points.splice(','mode=`bend:${ti}:${bi}`','selectedBend','t.bend_points'])
 assert(editor.includes(literal),literal);
console.log('PASS: JS constant taper, independent sibling, legacy fallback, double-click/drag/delete editor hooks');
