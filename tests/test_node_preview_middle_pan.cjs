// Regression: wheel zoom + middle-mouse pan inside the *single* node preview.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const assert=require('node:assert/strict');
const source=fs.readFileSync(path.join(__dirname,'../web/js/valhalla_speech_studio.js'),'utf8')
 .replaceAll('import.meta.url',JSON.stringify('http://127.0.0.1:8188/extensions/CustomInstallFolder/js/valhalla_speech_studio.js')).replace(/^import .*;\s*$/gm,'');
const handlers=new Map();let extension;
const operations=[];
const doc={
 addEventListener(type,handler){const a=handlers.get(type)||[];a.push(handler);handlers.set(type,a);},
 createElement(tag){assert.equal(tag,'canvas');return {width:0,height:0,getContext(){return ctx}};}
};
const ctx={save(){},restore(){},beginPath(){},rect(){},clip(){},fillRect(){},strokeRect(){},fillText(){},drawImage(...args){operations.push(args);},setLineDash(){}};
const graph={getNodeById(){return null;},setDirtyCanvas(){}};
const graphCanvas={name:'mainGraphCanvas'};
const app={graph,canvas:{canvas:graphCanvas,ds:{scale:2},convertEventToCanvasOffset(event){return event.graphPoint||[250,320]}},
 registerExtension(x){extension=x;}};
const api={apiURL(s){return s}};
class ImageStub {set src(s){this._src=s;this.naturalWidth=1000;this.naturalHeight=560;this.complete=true;this.onload?.();}get src(){return this._src}}
vm.runInNewContext(source,{document:doc,app,api,Image:ImageStub,window:{},console,
 URLSearchParams,Map,Set,Math,JSON,structuredClone, V2_LIB_PATH:'assets/vector_library_v2.json',
 fetch:async()=>({ok:true,json:async()=>({styles:[],presets:[]})})});
const mkEvent=(type,x,y,props={})=>{
 const event={type,button:1,buttons:4,pointerId:37,target:graphCanvas,clientX:x,clientY:y,graphPoint:[250,320],
 prevented:false,stopped:false,preventDefault(){this.prevented=true},stopImmediatePropagation(){this.stopped=true},...props};
 return event;
};
const emit=(type,event)=>{for(const f of handlers.get(type)||[])f(event)};
(async()=>{
 const def={prototype:{}};
 await extension.beforeRegisterNodeDef(def,{name:'TheEmpireComicLettering'});
 const node=Object.create(def.prototype);const custom=[];
 Object.assign(node,{id:6,pos:[0,0],graph,size:[450,575],properties:{},widgets:[{name:'layout_json',value:'{"elements":[]}',options:{}}],
 addWidget(){return {}},addCustomWidget(w){custom.push(w)},setDirtyCanvas(){}});
 node.onNodeCreated();
 node._teclNodeImage={naturalWidth:1000,naturalHeight:560,complete:true,src:'panel.png'};
 node._teclPreviewUrl='panel.png';
 const widget=custom[0];widget.computedHeight=390;
 widget.draw(ctx,node,450,160);
 assert(node._teclBox, 'draw allocated preview bounds');
 assert(handlers.has('pointerdown'),'pan listener must exist');
 node._teclNodeZoom=2;
 widget.draw(ctx,node,450,160);
 const before=operations.at(-1).slice();
 const start=mkEvent('pointerdown',100,140);
 emit('pointerdown',start);
 assert(start.prevented&&start.stopped,'must intercept middle mouse before ComfyUI pans');
 const move=mkEvent('pointermove',300,140);
 emit('pointermove',move);
 assert(move.prevented&&move.stopped,'must swallow middle-button moves');
 widget.draw(ctx,node,450,160);
 const after=operations.at(-1);
 assert(after[1]>before[1]+90,`middle-pan x expected +100 node px at graph zoom=2: ${after[1]-before[1]}`);
 assert.equal(Math.round(after[2]-before[2]),0,'horizontal drag should not move vertically');
 emit('pointerup',mkEvent('pointerup',300,140));
 // Extreme mouse movement must clamp at the image edge, not disappear beyond it.
 emit('pointerdown',mkEvent('pointerdown',100,140));
 emit('pointermove',mkEvent('pointermove',9000,140));
 widget.draw(ctx,node,450,160);
 const maximal=operations.at(-1);
 assert(maximal[1]<=after[1]+250,'right edge must be clamped');
 emit('pointerup',mkEvent('pointerup',9000,140));
 // Zooming back to fit resets horizontal/vertical pan automatically.
 node._teclNodeZoom=1;
 widget.draw(ctx,node,450,160);
 assert.equal(node._teclNodePan.x,0);
 assert.equal(node._teclNodePan.y,0);
 assert.equal(node.size[0],450,'panning must not resize node');
 assert.equal(node.size[1],575,'panning must not resize node');
 console.log('PASS: middle-button preview pan works with graph zoom, clamps at edges, does not move node or graph');
})().catch(e=>{console.error(e);process.exitCode=1});
