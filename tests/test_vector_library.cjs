const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const j=JSON.parse(fs.readFileSync(path.join(root,'web/assets/vector_library_v2.json'),'utf8'));
assert.equal(j.presets.length,90);
const src=fs.readFileSync(path.join(root,'web/js/valhalla_speech_vectors_v2.js'),'utf8').replace(/^export /gm,'');
const sandbox={Math,Number,Array,Object,Set,Map,console};
vm.createContext(sandbox);
vm.runInContext(src+'\nthis._test={getContours,tailContour,inkContours,inkTailContour,tailHandles,thoughtTrail,legacyPreset,upgradeElement};',sandbox);
const api=sandbox._test,by=new Map(j.presets.map(p=>[p.id,p]));
for(const p of j.presets){
  let e={kind:p.kind,preset_id:p.id,x:100,y:70,w:330,h:150,tail_x:305,tail_y:298,tail2_x:160,tail2_y:286,tail3_x:230,tail3_y:322};
  const pts=api.inkContours(e,p);
  assert(pts.length>=16,p.id);
  for(const [x,y] of pts){assert(Number.isFinite(x)&&Number.isFinite(y),p.id);}
  if(p.kind==='thought'){assert.equal(api.thoughtTrail(pts,e,p).length,p.tail.count,p.id);}
  else{
    const poly=api.inkTailContour(pts,e,p);
    const expected=api.tailHandles(e,p);
    if(p.tail.type==='stem')assert.equal(poly.length,pts.length);
    else for(const tip of expected)assert(poly.some(([x,y])=>Math.abs(x-tip[0])<1e-6&&Math.abs(y-tip[1])<1e-6),p.id);
  }
}
let old={kind:'speech',asset_id:'balloons_halftone_04',x:40,y:20,w:200,h:80,text:'Still here'};
api.upgradeElement(old,by);
assert.equal(old.preset_id,'speech_organic_dialogue');
assert.equal(old.asset_id,undefined);
assert.equal(old.text,'Still here');
assert.equal(old.x,40);
console.log('PASS: 90 JS vector contours and tail anchors; migration of old raster speech element');
