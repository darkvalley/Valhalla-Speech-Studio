// Regression: independently copy an existing balloon and all arrow geometry.
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const src=fs.readFileSync(path.join(__dirname,'../web/js/valhalla_speech_studio.js'),'utf8').replaceAll('import.meta.url',JSON.stringify('http://127.0.0.1:8188/extensions/CustomInstallFolder/js/valhalla_speech_studio.js')).replace(/^import .*;\s*$/gm,'');
const scope={app:{registerExtension(){}},api:{},document:{},console,Set,Map,Math,structuredClone};
vm.createContext(scope);vm.runInContext(src,scope);
const clone=(src,id,dx,dy)=>vm.runInContext('cloneLetteringElement(__src,__id,__dx,__dy)',Object.assign(scope,{__src:src,__id:id,__dx:dx,__dy:dy}));
const source={
  id:'source-balloon',kind:'speech',x:120,y:60,w:320,h:150,
  text:'An original balloon',speaker:'CHAR_02',preset_id:'speech_classic_oval',
  font:'hand',font_size:29,stroke:'#50352a',fill:'#f6eedc',outline_style:'dashed',
  opacity:.85,fill_opacity:.5,stroke_width:2.6,
  tail_x:165,tail_y:245,tail2_x:320,tail2_y:270,tail3_x:380,tail3_y:305,
  connect_to:'other-id',merge_with:'third-id',
  tail_points:[
    {x:165,y:245,width:.085,anchor:.36,bend_points:[{x:171,y:205,t:.25},{x:181,y:220,t:.6}]},
    {x:320,y:270,width:.04,anchor:.57,bend_points:[]},
    {x:380,y:305,width:.07,anchor:.62}
  ]
};
const original=JSON.stringify(source);
const copied=clone(source,'copied-object',32,32);
assert.equal(copied.id,'copied-object');assert.notEqual(copied.id,source.id);
for(const key of ['kind','text','speaker','preset_id','font','font_size','stroke','fill','outline_style','opacity','fill_opacity','stroke_width','w','h'])
  assert.equal(copied[key],source[key],key+' preserved');
assert.equal(copied.x,152);assert.equal(copied.y,92);
assert.equal(copied.tail_x,197);assert.equal(copied.tail_y,277);
assert.equal(copied.tail2_x,352);assert.equal(copied.tail3_y,337);
assert.equal(copied.tail_points[0].x,197);
assert.equal(copied.tail_points[0].y,277);
assert.equal(copied.tail_points[0].bend_points[0].x,203);
assert.equal(copied.tail_points[0].bend_points[0].y,237);
assert.equal(copied.tail_points[0].bend_points[0].t,.25);
assert.equal(copied.tail_points[0].anchor,.36);
assert.equal(copied.tail_points[1].width,.04);
assert.equal(copied.connect_to,undefined);
assert.equal(copied.merge_with,undefined);
assert.equal(JSON.stringify(source),original,'copy must not mutate original');
copied.text='New text';copied.tail_points[0].bend_points[0].x=999;
assert.equal(source.text,'An original balloon');
assert.equal(source.tail_points[0].bend_points[0].x,171);
// Re-pasting from a clipboard snapshot yields a fresh independent copy each time.
const twice=clone(source,'another-new-id',60,40);
assert.equal(twice.x,180);assert.equal(twice.y,100);
twice.tail_points[0].bend_points.push({x:50,y:50,t:.75});
assert.equal(source.tail_points[0].bend_points.length,2);
// Legacy fixed-tail layouts must remain valid and cannot gain NaN coordinates.
const legacy={id:'legacy',kind:'thought',x:10,y:20,w:220,h:125,tail_x:120,tail_y:205};
const legacyCopy=clone(legacy,'legacy-new',30,45);
assert.equal(legacyCopy.tail_x,150);assert.equal(legacyCopy.tail_y,250);
assert.equal(legacyCopy.tail2_x,undefined);
assert.equal(legacyCopy.tail_points,undefined);
assert(src.includes('actions("duplicate")'),'properties must expose direct duplicate action');
assert(src.includes('actions("copy")'),'keyboard copy must be wired');
assert(src.includes('actions("paste")'),'keyboard paste must be wired');
assert(src.includes('data-act="duplicate"'),'left-hand copy action must exist');
assert(src.includes('data.elements.push(obj)'),'copy inserted as new layer');
console.log('PASS: copy as new, deep clone, independent geometry, tail offsets, no merge links, legacy layouts, copy/paste controls');
