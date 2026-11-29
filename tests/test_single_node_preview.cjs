// Regression: the single editable preview is not accompanied by ComfyUI's
// automatic $$canvas-image-preview, even after an old result was restored.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const assert=require('node:assert/strict');
const source=fs.readFileSync(path.join(__dirname,'../web/js/valhalla_speech_studio.js'),'utf8').replaceAll('import.meta.url',JSON.stringify('http://127.0.0.1:8188/extensions/CustomInstallFolder/js/valhalla_speech_studio.js')).replace(/^import .*;\s*$/gm,'');
let extension, nativeCalls=[];let destroyed=0;
const app={graph:{setDirtyCanvas(){}},canvas:{canvas:{}},registerExtension(e){extension=e}};
class Img{constructor(){this.complete=false;this.naturalWidth=0;this.naturalHeight=0;}set src(value){this._src=value;this.complete=true;this.naturalWidth=800;this.naturalHeight=500;this.onload?.();}get src(){return this._src;}}
const document={addEventListener(){},createElement(type){return {getContext(){return {}},width:0,height:0}}};
const api={apiURL:x=>`http://localhost:8188${x}`};
const fetch=async()=>({ok:true,json:async()=>({styles:[],presets:[]})});
vm.runInNewContext(source,{app,api,document,Image:Img,fetch,console,window:{},URLSearchParams,structuredClone,Set,Map,JSON,Math,V2_LIB_PATH:'assets/vector_library_v2.json'});
(async()=>{
 const def={prototype:{onExecuted(output){nativeCalls.push(output)}}};
 await extension.beforeRegisterNodeDef(def,{name:'TheEmpireComicLettering'});
 const node=Object.create(def.prototype);const widgets=[{name:'layout_json',value:'{"elements":[]}',options:{}}];
 Object.assign(node,{id:4,size:[440,500],widgets,properties:{},graph:app.graph,
   imgs:[{src:'old-preview.png'}],previewMediaType:'image',
   addWidget(_type,name,_value,callback){const w={name,callback};this.widgets.push(w);return w},
   addCustomWidget(widget){this.widgets.push(widget)},setDirtyCanvas(){}});
 widgets.push({name:'$$canvas-image-preview',onRemove(){destroyed++}});
 node.onNodeCreated();
 assert(!node.widgets.some(w=>w.name==='$$canvas-image-preview'));
 assert.equal(node.imgs,undefined);
 assert.equal(destroyed,1);
 node.widgets.push({name:'$$canvas-image-preview',onRemove(){destroyed++}});
 node.imgs=[{src:'stale.png'}];
 node.onExecuted({tecl_source_preview:[{filename:'panel.png',type:'temp'}]});
 assert(node._teclPreviewUrl.includes('panel.png'));
 assert.equal(node._teclNodeImage.naturalWidth,800);
 assert.equal(node.imgs,undefined);
 assert(!node.widgets.some(w=>w.name==='$$canvas-image-preview'));
 assert.equal(nativeCalls.length,1);
 assert(!('images' in nativeCalls[0]));
 assert(!('tecl_source_preview' in nativeCalls[0]));
 node.onExecuted({images:[{filename:'legacy.png',type:'temp'}]});
 assert(node._teclPreviewUrl.includes('legacy.png'));
 assert(!('images' in nativeCalls[1]));
 console.log('PASS: only one user preview; legacy native widget removed; custom runtime result updates top image');
})().catch(e=>{console.error(e);process.exitCode=1;});
