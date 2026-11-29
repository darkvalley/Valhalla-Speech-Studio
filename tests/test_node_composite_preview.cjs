// Tests real editor drawElement() in the NODE preview (without any queue)
// and regression for oversized saved node heights.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const assert=require('node:assert/strict');
const source=fs.readFileSync(path.join(__dirname,'../web/js/valhalla_speech_studio.js'),'utf8')
 .replaceAll('import.meta.url',JSON.stringify('http://127.0.0.1:8188/extensions/CustomInstallFolder/js/valhalla_speech_studio.js')).replace(/^import .*;\s*$/gm,'');
const operations=[],queued=[];
let extension;
function context2d(tag){
 const rec=(method,...args)=>operations.push({tag,method,args});
 return {
   save(){rec('save');},restore(){rec('restore');},scale(x,y){rec('scale',x,y);},
   translate(x,y){rec('translate',x,y);},rotate(x){rec('rotate',x);},
   clearRect(){},fillRect(){},strokeRect(){},beginPath(){},rect(...args){rec('rect',...args);},clip(){},
   fill(){},stroke(){},moveTo(){},lineTo(){},quadraticCurveTo(){},arc(){},closePath(){},
   setLineDash(){},
   drawImage(obj,...params){rec('drawImage',obj.__tag||obj._src||'image',...params);},
   fillText(text){rec('fillText',text);},strokeText(text){rec('strokeText',text);},
   measureText(text){return {width:String(text).length*8};},
   getImageData(){return {data:new Uint8ClampedArray([255,255,255,255])};},
   putImageData(){}
 };
}
let canvasNo=0;
const document={
 addEventListener(){},
 createElement(tag){
   assert.equal(tag,'canvas');const id=`offscreen_${++canvasNo}`;
   return {__tag:id,width:0,height:0,getContext(){return context2d(id)}};
 }
};
class Img {
 constructor(){this.complete=false;this.naturalWidth=0;this.naturalHeight=0;}
 set src(s){this._src=s;this.complete=true;this.naturalWidth=1280;this.naturalHeight=720;this.onload?.();}
 get src(){return this._src;}
}
const graph={nodes:{},links:{},getNodeById(id){return this.nodes[id]},change(){},setDirtyCanvas(){}};
const app={graph,canvas:{canvas:{}},registerExtension(v){extension=v},async queuePrompt(...args){queued.push(args)}};
const api={apiURL(v){return `http://localhost:8188${v}`}};
const catalog={styles:[{id:'stamp_bang',category:'effects',file:'web/assets/styles/effects_action_marks_01.png'}]};
const fetch=async url=>({ok:true,async json(){return url.endsWith('catalog.json')?catalog:{presets:[]}}});
vm.runInNewContext(source,{app,api,document,Image:Img,fetch,window:{},console,
  V2_LIB_PATH:'assets/vector_library_v2.json',URLSearchParams,Math,JSON,Set,Map,structuredClone});
(async()=>{
  const def={prototype:{}};
  await extension.beforeRegisterNodeDef(def,{name:'TheEmpireComicLettering'});
  const widgets=[];const custom=[];
  const layout={version:2,coordinate_system:'width1000',elements:[
    {id:'bangtext',kind:'sfx',text:'BANG!',x:200,y:60,w:220,h:130,font_size:50,rotation:0},
    {id:'bangicon',kind:'stamp',asset_id:'stamp_bang',x:500,y:80,w:180,h:160,fill:'#f6eedc',stroke:'#50352a',color:'#32251f'}
  ]};
  const saved={name:'layout_json',value:JSON.stringify(layout),options:{}};
  const node=Object.create(def.prototype);
  Object.assign(node,{id:21,graph,pos:[0,0],size:[410,730],widgets:[saved],properties:{},
    inputs:[{name:'image',link:15}],addWidget(type,name,v,callback){const w={name,callback};widgets.push(w);return w;},
    addCustomWidget(w){custom.push(w);},setDirtyCanvas(){}});
  graph.nodes[11]={id:11,type:'LoadImage',widgets:[{name:'image',value:'panel.png'}]};
  graph.links[15]=[15,11,0,21,0];
  node.onNodeCreated();
  const load=widgets.find(x=>x.name.includes('Laad aangesloten'));
  await load.callback();
  await Promise.resolve();await Promise.resolve();
  const widget=custom[0];
  const expectedHeight=widget.computeLayoutSize(node).minHeight;
  assert(expectedHeight>=240&&expectedHeight<=270,`Incorrect aspect-based preview: ${expectedHeight}`);
  // ComfyUI actually passes a constant 20px draw argument for custom widgets,
  // despite allocating a much taller computedHeight for growable rows.
  widget.computedHeight=expectedHeight;
  widget.draw(context2d('widget'),node,410,190,20);
  assert(node._teclBox?.height>=150, 'The real 20px draw argument must not hide the preview');
  assert(operations.some(x=>x.method==='fillText'&&x.args[0]==='BANG!'),
    'Saved BANG lettering must be drawn on preview without queue');
  assert(operations.some(x=>x.method==='drawImage'&&String(x.args[0]).includes('offscreen')),
    'Rendered composition must be displayed (not only the raw source)');
  assert.equal(node.size[1],730,'Drawing may not change node height or erase a manual resize');
  assert.equal(queued.length,0,'Rendering node thumbnail must not queue workflow');
  // Modify the saved layout without executing the graph: next draw must see the edit.
  layout.elements[0].text='BOOM!';saved.value=JSON.stringify(layout);
  widget.draw(context2d('widget'),node,410,190,20);
  assert(operations.some(x=>x.method==='fillText'&&x.args[0]==='BOOM!'),
    'Layout modifications must invalidate the cached thumbnail');
  // Native ComfyUI growable widgets fill the available height when the node is
  // resized. Simulate both a larger free-space allocation and a stale widget
  // height; neither may leak beyond the enclosing node rectangle.
  const sizes=[
    [410,480,410,200,270],
    [680,720,680,200,510],
    [410,280,410,200,250],
  ];
  const imageWidths=[];
  for(const [nodeW,nodeH,widgetW,widgetY,widgetH] of sizes){
    node.size=[nodeW,nodeH];
    const from=operations.length;
    widget.computedHeight=widgetH;
    widget.draw(context2d('widget'),node,widgetW,widgetY,20);
    assert.equal(node.size[0],nodeW,'No width mutation during draw');
    assert.equal(node.size[1],nodeH,'No height mutation during draw');
    if(node._teclBox){
      assert(node._teclBox.left+node._teclBox.width<=nodeW,
        'Preview may not overflow to the right');
      assert(node._teclBox.top+node._teclBox.height<=nodeH-9,
        'Preview may not escape below the node');
    }
    const crop=operations.slice(from).filter(o=>o.tag==='widget'&&o.method==='drawImage'
      &&String(o.args[0]).startsWith('offscreen'));
    if(crop.length)imageWidths.push(crop.at(-1).args[3]);
  }
  assert(imageWidths.length>=2,'Preview image must be rendered in resized nodes');
  assert(imageWidths[1]>imageWidths[0]*1.3,
    'Growing the node must actually enlarge its preview image');
  // Compatibility fallback: if a frontend does not set computedHeight, use
  // the remaining node body instead of accepting the 20px legacy argument.
  delete widget.computedHeight;
  const fallbackStart=operations.length;
  widget.draw(context2d('widget'),node,410,190,20);
  assert(operations.slice(fallbackStart).some(x=>x.method==='drawImage'),
    'Missing computedHeight must not make the preview disappear');
  node.size=[410,730];
  const smallMinHeight=widget.computeLayoutSize(node).minHeight;
  assert(smallMinHeight>160,'Aspect-aware preview needs a minimum');
  node.size=[680,730];
  assert(widget.computeLayoutSize(node).minHeight>smallMinHeight,
    'Preview minimum should adapt to node width');
  assert.equal(queued.length,0);
  console.log('PASS: node preview composites saved SFX/stamp without queue, responds to save, grows on resize and stays inside node');
})().catch(e=>{console.error(e);process.exitCode=1});
