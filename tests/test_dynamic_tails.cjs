const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const source=fs.readFileSync(path.join(root,'web/js/valhalla_speech_vectors_v2.js'),'utf8').replace(/^export /gm,'');
const data=JSON.parse(fs.readFileSync(path.join(root,'web/assets/vector_library_v2.json')));
const ctx={Math,Number,Array,Object,Set,Map,console};vm.createContext(ctx);
vm.runInContext(source+'\nthis.api={tailHandles,inkContours,inkTailAttachments,renderInkPreset,thoughtTrail};',ctx);
const api=ctx.api;
const preset=data.presets.find(p=>p.id==='speech_group_dialogue');
const e={kind:'speech',x:100,y:60,w:370,h:130,preset_id:preset.id,
  tail_points:[{x:140,y:340,width:.12},{x:210,y:330,width:.035},
    {x:245,y:331,width:.15},{x:400,y:340,width:.10},{x:445,y:345,width:.11}]};
const shape=api.inkContours(e,preset);
const original=api.inkTailAttachments(shape,e,preset);
assert.equal(original.length,5);
let moved=structuredClone(e);moved.tail_points[2].x=210;moved.tail_points[2].y=330;
const after=api.inkTailAttachments(shape,moved,preset);
assert.equal(after.length,5);
for(const i of [0,1,3,4]){
  assert.equal(after[i].gap,original[i].gap);
  assert.deepEqual([...after[i].start],[...original[i].start]);
  assert.deepEqual([...after[i].end],[...original[i].end]);
  assert.deepEqual([...after[i].tip],[...original[i].tip]);
}
assert.equal(api.tailHandles(e,preset).length,5);
const anchored=structuredClone(e);
anchored.tail_points.forEach((t,i)=>t.anchor=original[i].k/shape.length);
const anchoredOriginal=api.inkTailAttachments(shape,anchored,preset);
anchored.tail_points[1].x=445;anchored.tail_points[1].y=345;
const anchoredMoved=api.inkTailAttachments(shape,anchored,preset);
assert.deepEqual([...anchoredMoved.map(t=>t.k)],[...anchoredOriginal.map(t=>t.k)]);
assert.deepEqual([...anchoredMoved.map(t=>t.gap)],[...anchoredOriginal.map(t=>t.gap)]);
const thought=data.presets.find(p=>p.id==='thought_classic_cloud');
const t={...e,kind:'thought'};
assert.equal(api.thoughtTrail(api.inkContours(t,thought),t,thought).length,5*thought.tail.count);
// Legacy group dialogue presets still expose exactly three control points.
const legacy={kind:'speech',x:100,y:60,w:370,h:130,tail_x:140,tail_y:340,tail2_x:210,tail2_y:330,tail3_x:445,tail3_y:345};
assert.equal(api.tailHandles(legacy,preset).length,3);
const editor=fs.readFileSync(path.join(root,'web/js/valhalla_speech_studio.js'),'utf8');
assert(editor.includes('canvas.addEventListener("contextmenu",evt=>'));
assert(editor.includes('tails.push({x:Math.round(point.x),y:Math.round(point.y)'));
assert(editor.includes('e.tail_points=b.tail_points.map(t=>({...t}))'));
console.log('PASS: independent JS attachment widths/anchors, unlimited arrays, thought chain, right click handler wired');
