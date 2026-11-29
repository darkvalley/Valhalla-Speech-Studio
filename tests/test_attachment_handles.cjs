const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const code=fs.readFileSync(path.join(root,'web/js/valhalla_speech_vectors_v2.js'),'utf8').replace(/^export /gm,'');
const context={Math,Number,Array,Object,Map,Set,console};vm.createContext(context);
vm.runInContext(code+'\nthis.api={nearestContourAnchor,inkTailAttachments,inkContours,thoughtTrail};',context);
const api=context.api;
const library=JSON.parse(fs.readFileSync(path.join(root,'web/assets/vector_library_v2.json'),'utf8'));
const preset=library.presets.find(p=>p.id==='speech_group_dialogue');
const item={kind:'speech',x:100,y:55,w:420,h:140,tail_points:[
  {x:210,y:350,width:.07,anchor:.25,bend_points:[{x:180,y:270,t:.5}]},
  {x:345,y:325,width:.14,anchor:.56},
  {x:460,y:370,width:.04,anchor:.83}
]};
const contour=api.inkContours(item,preset);
const before=api.inkTailAttachments(contour,item,preset);
const dest=contour[Math.floor(contour.length*.71)];
const anchor=api.nearestContourAnchor(contour,{x:dest[0]+.1,y:dest[1]-.1});
assert(Math.abs(anchor-.71)<.01,`correct contour target: ${anchor}`);
const moved=structuredClone(item);moved.tail_points[0].anchor=anchor;
const after=api.inkTailAttachments(contour,moved,preset);
assert.notEqual(after[0].k,before[0].k);
assert.equal(after[0].gap,before[0].gap,'moving attachment never changes width');
assert.deepEqual([...after[0].tip],[...before[0].tip],'moving attachment never moves tip');
assert.deepEqual(moved.tail_points[0].bend_points,item.tail_points[0].bend_points,'bends preserved');
for(let i=1;i<before.length;i++){
  assert.equal(after[i].k,before[i].k);assert.equal(after[i].gap,before[i].gap);
  assert.deepEqual([...after[i].path],[...before[i].path]);
}
const th=library.presets.find(p=>p.id==='thought_classic_cloud');
const t={...item,kind:'thought'};
const cloud=api.inkContours(t,th),oldCloud=api.thoughtTrail(cloud,t,th);
const tm=structuredClone(t);tm.tail_points[0].anchor=api.nearestContourAnchor(cloud,{x:cloud[175][0],y:cloud[175][1]});
const newCloud=api.thoughtTrail(cloud,tm,th);
assert.equal(newCloud.length,oldCloud.length);
assert.notDeepEqual([...newCloud[0]],[...oldCloud[0]],'thought connection also moves');
const count=th.tail.count;for(let j=count;j<oldCloud.length;j++)assert.deepEqual([...newCloud[j]],[...oldCloud[j]],'other thought trails stable');
const editor=fs.readFileSync(path.join(root,'web/js/valhalla_speech_studio.js'),'utf8');
for(const pattern of ['mode=`anchor:${ti}`','drag.mode.startsWith("anchor:")','target.anchor=nearestContourAnchor(contour,p);',
  'ctx.fillStyle="#f06362"','onpointermove','syncLegacyTails(e)'])assert(editor.includes(pattern),pattern);
console.log('PASS: draggable balloon-edge anchor, unchanged width/tip/bends/siblings, thought trail, editor wiring');
