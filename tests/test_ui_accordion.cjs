// Checks the category palette without invoking the ComfyUI graph or renderer.
const fs=require('fs'),vm=require('vm'),path=require('path'),assert=require('node:assert/strict');
const src=fs.readFileSync(path.join(__dirname,'../web/js/valhalla_speech_studio.js'),'utf8').replaceAll('import.meta.url',JSON.stringify('http://127.0.0.1:8188/extensions/CustomInstallFolder/js/valhalla_speech_studio.js')).replace(/^import .*;\s*$/gm,'');
const scope={app:{registerExtension(){}},api:{},document:{},console,Set,Map,Math,structuredClone};
vm.createContext(scope);vm.runInContext(src,scope);
const html=vm.runInContext('categoryAccordionMarkup()',scope);
const defs=vm.runInContext('LIBRARY_CATEGORIES.map(x=>({id:x.id,count:x.count,kind:x.kind||null}))',scope);
assert.equal(defs.length,10,'all ten categories should be visible');
assert.equal((html.match(/data-category-toggle=/g)||[]).length,10);
assert.equal((html.match(/class="tecl-category-content"/g)||[]).length,10);
assert.equal((html.match(/aria-expanded="false"/g)||[]).length,10);
assert.equal((html.match(/ hidden>/g)||[]).length,10,'all panels start collapsed');
assert(!src.includes('id="tecl-art-category"'),'the old disconnected dropdown should be gone');
assert(!src.includes('data-add="speech"'),'a speech category click must not create an element');
assert(src.includes('button.onclick=()=>addPreset(preset,category)'),'only the preview tile chooses a vector style');
assert(src.includes('button.onclick=()=>addArt(asset)'),'only the preview tile chooses a raster effect');
assert(src.includes('const targetKind=category==="narration"?"narration":preset.kind'),'Narrator must preserve its type');
for(const id of ['speech','thought','narration','caption','sfx-lettering','sfx','effects','motion','emotion','symbols'])
  assert(defs.some(x=>x.id===id),`missing category ${id}`);
// Validate that the accordion toggle has no access to data.elements or adding functions.
const start=src.indexOf('  function toggleCategory(category){');
const end=src.indexOf('  accordion.querySelectorAll("[data-category-toggle]")',start);
assert(start>0&&end>start);
const toggleSrc=src.slice(start,end);
assert(!/addPreset|addArt|data\.elements|commitUndo/.test(toggleSrc),'toggle must not alter a comic');
const sections=defs.map(d=>{
  const state={id:d.id,expanded:false,hidden:true};
  return {dataset:{category:d.id},classList:{toggle(name,value){assert.equal(name,'is-open');state.expanded=value;}},
    querySelector(selector){return selector==='[data-category-toggle]'?{setAttribute(name,value){assert.equal(name,'aria-expanded');state.aria=value;}}:{set hidden(v){state.hidden=v;}};},state};
});
const ctx={globalAccordion:{querySelectorAll(){return sections}},sections,calls:[],assert};
vm.createContext(ctx);
vm.runInContext('let expandedCategory=null;const accordion=globalAccordion;function renderGallery(x){calls.push(x)}\n'+toggleSrc+'\ntoggleCategory("speech");toggleCategory("thought");toggleCategory("thought");',ctx);
assert.deepEqual(Array.from(ctx.calls),['speech','thought']);
assert(sections.every(x=>x.state.expanded===false&&x.state.hidden===true),'all galleries should close');
console.log('PASS: ten accessible inline galleries, category toggle does not draw, only style tiles apply, narration distinct');
