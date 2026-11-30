// Regression tests: the preview button must NOT queue the entire workflow.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../web/js/valhalla_speech_studio.js'), 'utf8')
  .replaceAll('import.meta.url',JSON.stringify('http://127.0.0.1:8188/extensions/CustomInstallFolder/js/valhalla_speech_studio.js?v=rebrand')).replace(/^import .*;\s*$/gm, '');

let extension, wheelHandler;
const queued=[], alerts=[];
let allowTargetedQueue=false;
const graph={ links:{}, nodes:{}, setDirtyCanvas(){}, getNodeById(id){return this.nodes[id]||null;}, change(){} };
const canvas={canvas:{tagName:'CANVAS'},convertEventToCanvasOffset(){return [160,240];},ds:{scale:1}};
const app={graph,canvas,registerExtension(ext){extension=ext;},async queuePrompt(...args){queued.push(args);}};
const api={apiURL(s){return 'http://127.0.0.1:8188'+s;}};
class Img {
  constructor(){this.naturalWidth=0;this.complete=false;}
  set src(url){this._src=url;this.naturalWidth=256;this.naturalHeight=144;this.complete=true;this.onload?.();}
  get src(){return this._src;}
}
const document={addEventListener(type,handler){if(type==='wheel')wheelHandler=handler;},createElement(){return {getContext(){return {drawImage(){},getImageData(){return {data:new Uint8ClampedArray(4)};},putImageData(){}};}};}};
const context={app,api,document,Image:Img,V2_LIB_PATH:"assets/vector_library_v2.json",
  window:{alert(msg){alerts.push(msg);},confirm(){return allowTargetedQueue;}},
  URLSearchParams,console,Set,Map,Math,JSON,structuredClone,
  fetch:async()=>({ok:true,json:async()=>({styles:[]})})};
vm.runInNewContext(source,context);
assert.equal(extension.name,'Valhalla.SpeechStudio');
assert.equal(vm.runInContext('ASSET_BASE',context),'http://127.0.0.1:8188/extensions/CustomInstallFolder/');
assert.equal(vm.runInContext('assetUrl({file:"web/assets/styles/test.png"})',context),'http://127.0.0.1:8188/extensions/CustomInstallFolder/assets/styles/test.png');
assert.equal(vm.runInContext('EMPTY.library',context),'Valhalla Speech Studio v2.4.9');
const oldTitle={type:'TheEmpireComicLettering',title:'The Empire | Comic Lettering'};
const customTitle={type:'TheEmpireComicLettering',title:'My custom panel'};
const otherNode={type:'OtherNode',title:'The Empire | Comic Lettering'};
graph._nodes=[oldTitle,customTitle,otherNode];
extension.afterConfigureGraph();
assert.equal(oldTitle.title,'Valhalla Speech Studio');
assert.equal(customTitle.title,'My custom panel');
assert.equal(otherNode.title,'The Empire | Comic Lettering');
const def={prototype:{}};
(async()=>{
  await extension.beforeRegisterNodeDef(def,{name:'TheEmpireComicLettering'});
  const widgets=[],custom=[];
  const node=Object.create(def.prototype);
  Object.assign(node,{
    id:20, graph,pos:[100,100],size:[200,200],properties:{},
    widgets:[{name:'layout_json',value:'{"elements":[]}',options:{}}],
    inputs:[{name:'image',link:null}],
    addWidget(_type,name,_value,callback){const widget={name,callback};widgets.push(widget);return widget;},
    addCustomWidget(value){custom.push(value);},
    setDirtyCanvas(){},
  });
  node.onNodeCreated();
  assert.equal(widgets.length,3);
  assert(widgets.some(w=>w.name==='ⓘ Info'&&w.serialize===false&&w.options.serialize===false));
  assert(widgets.some(w=>w.name.includes("Open Speech Studio Editor")));
  assert(!widgets.some(w=>w.name.includes("Preview 100%")));
  assert.equal(custom.length,1);
  assert(node.size[0]>=410);
  const load=widgets.find(w=>w.name.includes('Laad aangesloten afbeelding'));
  assert(load);

  // No connection: warn the user but DO NOT queue.
  await load.callback();
  assert.equal(queued.length,0);
  assert.equal(alerts.length,1);

  // Valhalla Local Image Browser: fetch its preview directly.
  graph.nodes[10]={id:10,type:'ValhallaLocalImageBrowser',widgets:[
    {name:'directory',value:'C:\\Panels & scenes'},{name:'image',value:'panel 01.png'}]};
  graph.links[30]=[30,10,0,20,0];
  node.inputs[0].link=30;
  await load.callback();
  assert.equal(queued.length,0,'Valhalla preview must NOT queue any nodes');
  assert(node._teclPreviewUrl.includes('/valhalla_local_image/preview?'));
  assert(node._teclPreviewUrl.includes('panel+01.png'));
  assert.equal(node._teclNodeImage.naturalWidth,256);
  assert.equal(node._teclNodeZoom,1);

  // Standard ComfyUI LoadImage: the /view?type=input endpoint is used.
  graph.nodes[11]={id:11,type:'LoadImage',widgets:[{name:'image',value:'inputs/test.png'}]};
  graph.links[31]=[31,11,0,20,0];
  node.inputs[0].link=31;
  await load.callback();
  assert.equal(queued.length,0);
  assert(node._teclPreviewUrl.includes('type=input'));
  assert(node._teclPreviewUrl.includes('inputs%2Ftest.png'));

  // A generated IMAGE with a cached upstream thumbnail also loads without queue.
  graph.nodes[12]={id:12,type:'PreviewImage',widgets:[],imgs:[{src:'http://127.0.0.1:8188/view?filename=generated.png&type=temp'}]};
  graph.links[32]=[32,12,0,20,0];
  node.inputs[0].link=32;
  await load.callback();
  assert.equal(queued.length,0);
  assert(node._teclPreviewUrl.includes('generated.png'));

  // A computed IMAGE with no cache may ONLY trigger a TARGETED queue after approval.
  graph.nodes[13]={id:13,type:'SomeImageGenerator',widgets:[]};
  graph.links[33]=[33,13,0,20,0];
  node.inputs[0].link=33;
  allowTargetedQueue=false;
  await load.callback();
  assert.equal(queued.length,0,'Cancelling must never queue the workflow');
  allowTargetedQueue=true;
  await load.callback();
  assert.equal(queued.length,1);
  assert.equal(queued[0][0],0);
  assert.equal(queued[0][1],1);
  assert.equal(queued[0][2][0],'20');
  assert.equal(queued[0][2].length,1,'Queue only this node, not the full workflow');

  // On execution, still load the full-resolution runtime preview from the backend.
  node.onExecuted({images:[{filename:'input-test.png',type:'temp'}]});
  assert(node._teclPreviewUrl.includes('input-test.png'));
  assert(node._teclNodeImage.naturalWidth===256);
  const draw={save(){},restore(){},fillRect(){},strokeRect(){},fillText(){},beginPath(){},rect(){},clip(){},drawImage(){}};
  custom[0].draw(draw,node,410,100,310);
  assert(node._teclBox);
  let prevented=false;
  wheelHandler({target:canvas.canvas,deltaY:-100,preventDefault(){prevented=true;},stopImmediatePropagation(){}});
  assert(prevented);
  assert(node._teclNodeZoom>1);
  assert(!widgets.some(w=>w.name.includes('100%')),'removed preview button must stay removed');
  console.log('PASS: Valhalla/LoadImage/cached preview without queue, targeted fallback, native preview, wheel zoom');
})().catch(e=>{console.error(e);process.exitCode=1;});
