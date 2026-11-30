// Regression tests for the shared, non-destructive Info dialog.
const fs=require('node:fs'), vm=require('node:vm'), path=require('node:path');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const source=fs.readFileSync(path.join(root,'web/js/valhalla_speech_studio.js'),'utf8')
  .replaceAll('import.meta.url',JSON.stringify('http://127.0.0.1:8188/extensions/SpeechStudio/js/valhalla_speech_studio.js'))
  .replace(/^import .*;\s*$/gm,'');
const overlays=[],styles=[],handlers=new Set();
let extension;
const document={
  activeElement:null,
  head:{append(s){styles.push(s);}},
  body:{append(o){overlays.push(o);o.isConnected=true;}},
  addEventListener(type,fn){if(type==='keydown')handlers.add(fn);},
  removeEventListener(type,fn){if(type==='keydown')handlers.delete(fn);},
  createElement(tag){
    if(tag==='style')return {};
    assert.equal(tag,'div');
    const listeners={};
    const focusable=Array.from({length:4},()=>({
      isConnected:true, focus(){document.activeElement=this;},
      addEventListener(type,cb){this[type]=cb;}
    }));
    const panel={querySelectorAll(){return focusable;}};
    return {
      isConnected:false, focusable,
      querySelector(s){return s==='.tecl-info-panel'?panel:s==='[data-info-close]'?focusable[0]:null;},
      addEventListener(type,fn){listeners[type]=fn;},
      remove(){this.isConnected=false;const i=overlays.indexOf(this);if(i>=0)overlays.splice(i,1);},
      clickBackdrop(){listeners.click({target:this});}
    };
  }
};
const app={graph:{setDirtyCanvas(){}},registerExtension(v){extension=v;}};
const context={app,api:{},document,console,Set,Map,Math,JSON,structuredClone,
  V2_LIB_PATH:'assets/vector_library_v2.json',fetch: async()=>({ok:true,json:async()=>({styles:[],presets:[]})})};
vm.createContext(context);vm.runInContext(source,context);
const invoke=(expression)=>vm.runInContext(expression,context);
function key(key,shiftKey=false){
 const e={key,shiftKey,prevented:false,stopped:false,
   stopImmediatePropagation(){this.stopped=true;},preventDefault(){this.prevented=true;}};
 for(const cb of [...handlers]){cb(e);if(e.stopped)break;}
 return e;
}
(async()=>{
 const def={prototype:{}};
 await extension.beforeRegisterNodeDef(def,{name:'TheEmpireComicLettering'});
 const layoutJson='{"elements":[{"id":"unsaved","kind":"speech","text":"Do not change"}]}';
 const widget={name:'layout_json',value:layoutJson,options:{}};
 const buttons=[];
 const node=Object.assign(Object.create(def.prototype),{
   widgets:[widget],size:[410,400],properties:{},
   addWidget(type,name,value,callback,options){const w={type,name,callback,options};buttons.push(w);return w;},
   addCustomWidget(){},setDirtyCanvas(){}
 });
 node.onNodeCreated();
 const button=buttons.find(x=>x.name==='ⓘ Info');
 assert(button&&button.type==='button'&&button.serialize===false&&button.options.serialize===false);
 button.callback();
 assert.equal(overlays.length,1);assert.equal(styles.length,1);
 let modal=overlays[0];
 assert(modal.innerHTML.includes('v2.4.9'));
 assert(modal.innerHTML.includes('https://ko-fi.com/darkvalley'));
 assert(modal.innerHTML.includes('https://ko-fi.com/c/f6d9423b8b'));
 assert(modal.innerHTML.includes('MIT License'));
 assert(modal.innerHTML.includes('https://github.com/darkvalley/Valhalla-Speech-Studio/wiki'));
 assert.equal((modal.innerHTML.match(/target="_blank" rel="noopener noreferrer"/g)||[]).length,3);
 button.callback();assert.equal(overlays.length,1,'No duplicate dialog');
 assert.equal(handlers.size,1);
 document.activeElement=modal.focusable.at(-1);
 assert(key('Tab').prevented);assert.equal(document.activeElement,modal.focusable[0]);
 assert(key('Tab',true).prevented);assert.equal(document.activeElement,modal.focusable.at(-1));
 assert(key('Delete').stopped,'Help must swallow delete/graph shortcuts');
 modal.focusable[0].click();assert.equal(overlays.length,0);assert.equal(handlers.size,0);
 assert.equal(widget.value,layoutJson,'Opening Info must never change layout');
 // Exercise the editor path, including its actual keyboard guard.
 const editorOwner={inert:false,isConnected:true};
 const opener={closest(s){assert.equal(s,'.tecl-modal');return editorOwner;},isConnected:true,focus(){document.activeElement=this;}};
 context.opener=opener;
 const action=source.match(/if\(action==="info"\)\{[^\n]+\}/)[0];
 context.modal={querySelector(){return opener;},isConnected:true};
 invoke('function testToolbar(action){'+action+'}\ntestToolbar("info")');
 assert.equal(overlays.length,1);assert.equal(editorOwner.inert,true);
 assert(source.includes('data-act="info"'),'Editor toolbar has a real Info button');
 const start=source.indexOf('  function onKeydown(evt){');
 const end=source.indexOf('  document.addEventListener("keydown",onKeydown,true);',start);
 assert(start>=0&&end>start);
 invoke('let editorCancels=0;function actions(x){if(x==="cancel")editorCancels++;}\n'+source.slice(start,end));
 // Even when the editor's existing capture listener runs first, Escape
 // must not cancel the editor; it only closes Info.
 invoke('onKeydown({key:"Escape",preventDefault(){throw Error("Editor consumed Escape")}})');
 assert.equal(invoke('editorCancels'),0);
 assert(key('Escape').prevented);
 assert.equal(overlays.length,0);assert.equal(editorOwner.inert,false);
 assert.equal(document.activeElement,opener);
 assert.equal(widget.value,layoutJson);
 assert.equal(handlers.size,0);
 invoke('testToolbar("info")');overlays[0].clickBackdrop();
 assert.equal(overlays.length,0);assert.equal(editorOwner.inert,false);
 assert.equal(styles.length,1);
 console.log('PASS: node and editor open same read-only dialog; exact Ko-fi links; no duplicate; focus trap, Escape, and unsaved layout preservation');
})().catch(e=>{console.error(e);process.exitCode=1;});
