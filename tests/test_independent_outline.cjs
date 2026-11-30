// Preview regressions: opacity scopes all outlines (including decorations),
// and each independent fill remains unaffected. No draw calls at 0% opacity.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..');
const vectors=fs.readFileSync(path.join(root,'web/js/valhalla_speech_vectors_v2.js'),'utf8').replace(/^export /gm,'');
const editor=fs.readFileSync(path.join(root,'web/js/valhalla_speech_studio.js'),'utf8');
const presets=JSON.parse(fs.readFileSync(path.join(root,'web/assets/vector_library_v2.json'))).presets;
const sandbox={Math,Number,Array,Object,Set,Map,console};
vm.createContext(sandbox);
vm.runInContext(vectors+'\nthis.render=renderInkPreset;',sandbox);
function canvas(){
  const calls=[],stack=[];
  const c={calls,globalAlpha:.8,lineWidth:3,fillStyle:'#fff',strokeStyle:'#111',
    save(){stack.push([this.globalAlpha,this.lineWidth,this.fillStyle,this.strokeStyle]);},
    restore(){[this.globalAlpha,this.lineWidth,this.fillStyle,this.strokeStyle]=stack.pop();},
    beginPath(){},moveTo(){},lineTo(){},closePath(){},arc(){},ellipse(){},setLineDash(){},
    fill(){calls.push({type:'fill',alpha:this.globalAlpha,color:this.fillStyle});},
    stroke(){calls.push({type:'stroke',alpha:this.globalAlpha,color:this.strokeStyle});}};
  return c;
}
for(const preset of presets.filter(p=>['speech','thought','caption'].includes(p.kind))){
  const base={kind:preset.kind,x:120,y:80,w:300,h:150,tail_points:[{x:320,y:300,width:.08}],stroke:'#111',fill:'#fff'};
  for(const [f,o] of [[0,0],[1,0],[0,1],[.25,.5]]){
    const ctx=canvas();
    sandbox.render(ctx,{...base,fill_opacity:f,outline_opacity:o},preset);
    const fill=ctx.calls.filter(c=>c.type==='fill'&&c.color==='#fff');
    const outline=ctx.calls.filter(c=>c.type==='stroke'||(c.type==='fill'&&c.color==='#111'));
    assert.equal(fill.length>0,f>0,preset.id);
    assert.equal(outline.length>0,o>0,preset.id);
    assert(fill.every(c=>Math.abs(c.alpha-.8*f)<1e-12),preset.id);
    assert(outline.every(c=>Math.abs(c.alpha-.8*o)<1e-12),preset.id);
    assert.equal(ctx.globalAlpha,.8,'Do not leak opacity into text');
  }
}
assert(editor.includes('e.fill_opacity,e.outline_opacity,e.outline_style'),'Merged bitmap cache must depend on outline opacity');
assert(editor.includes('opacityQuick(e,"outline_opacity","Geen contour")'));
assert(editor.includes('opacityQuick(fillOwner,"fill_opacity","Geen vulling")'));
assert(editor.includes('owner:fillOwner'));
assert(editor.includes("renderInkPreset(octx,{...member,fill_opacity:0},preset)"));
console.log('PASS: independent canvas opacity for every balloon preset, restored alpha for text, merge cache, UI controls');
