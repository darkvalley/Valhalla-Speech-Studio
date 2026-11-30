import { app } from "../../../scripts/app.js";
import { api } from "../../../scripts/api.js";
import { V2_LIB_PATH, legacyPreset, upgradeElement, tailHandles, inkContours, inkTailAttachments, curvedTailCenter, nearestContourAnchor, thoughtTrail, renderInkPreset } from "./valhalla_speech_vectors_v2.js";

// No window.open: the editor lives in the SAME ComfyUI tab.
// All edits are persisted in the node's layout_json widget (and therefore the workflow JSON).
// Stable node ID for workflows created before the rebrand.
const CLASS = "TheEmpireComicLettering";
const DISPLAY_NAME = "Valhalla Speech Studio";
const STUDIO_VERSION = "2.4.9";
const KOFI_URL = "https://ko-fi.com/darkvalley";
const FEATURE_REQUEST_URL = "https://ko-fi.com/c/f6d9423b8b";
const INFO_BUTTON_NAME = "ⓘ Info";
const EMPTY = { version: 2, library: `${DISPLAY_NAME} v${STUDIO_VERSION}`, coordinate_system: "width1000", elements: [] };
const STYLES = {
  empire: { fill: "#f6eedc", stroke: "#50352a", color: "#32251f", font: "serif" },
  classic: { fill: "#ffffff", stroke: "#171717", color: "#151515", font: "sans" },
};
let cssInjected = false;
let currentlyOpen = false;
let activeInfo = null;
// Monotonic revisions invalidate composed node previews after async assets load.
let ASSET_REVISION = 0;
let VECTOR_REVISION = 0;
// Resolve from the actual extension URL, including renamed install folders.
const ASSET_BASE=import.meta.url.split(/[?#]/,1)[0].split("/").slice(0,-2).join("/")+"/";
// Every category is an accessible inline accordion. A toggle only opens its
// gallery; a tile click is the sole action that adds/applies a lettering item.
const LIBRARY_CATEGORIES = [
  {id:"speech",title:"Speech balloon",subtitle:"Dialoog met staart",icon:"▣",kind:"speech",count:48,group:"lettering"},
  {id:"thought",title:"Thought balloon",subtitle:"Gedachten en wolken",icon:"☁",kind:"thought",count:24,group:"lettering"},
  {id:"narration",title:"Narrator bar",subtitle:"Vertelling en voice-over",icon:"▤",kind:"caption",count:6,group:"lettering"},
  {id:"caption",title:"Caption",subtitle:"Tijd, plaats of scène",icon:"▧",kind:"caption",count:6,group:"lettering"},
  {id:"sfx-lettering",title:"Lettered SFX",subtitle:"Bewerkbare geluidstekst",icon:"✦",kind:"sfx",count:12,group:"lettering"},
  {id:"sfx",title:"SFX-stempels",subtitle:"Handgetekende geluidseffecten",icon:"✶",count:12,group:"effects"},
  {id:"effects",title:"Action effects",subtitle:"Actie en impact",icon:"⚡",count:36,group:"effects"},
  {id:"motion",title:"Motion lines",subtitle:"Snelheid en beweging",icon:"➶",count:8,group:"effects"},
  {id:"emotion",title:"Emotion marks",subtitle:"Emoties en reacties",icon:"♡",count:10,group:"effects"},
  {id:"symbols",title:"Expressie-symbolen",subtitle:"Symbolen en gebaren",icon:"✳",count:65,group:"effects"},
];
function categoryAccordionMarkup(){
  const renderGroup=(group,title)=>`<div class="tecl-category-heading">${title}</div>`+
    LIBRARY_CATEGORIES.filter(item=>item.group===group).map(item=>`
      <section class="tecl-category" data-category="${item.id}">
        <button type="button" class="tecl-category-toggle" data-category-toggle="${item.id}"
          aria-expanded="false" aria-controls="tecl-gallery-${item.id}"
          title="Toon ${item.title} stijlen">
          <span class="tecl-category-icon" aria-hidden="true">${item.icon}</span>
          <span class="tecl-category-copy"><strong>${item.title}</strong><small>${item.subtitle}</small></span>
          <span class="tecl-category-count">${item.count}</span>
          <span class="tecl-category-chevron" aria-hidden="true">▾</span>
        </button>
        <div class="tecl-category-content" id="tecl-gallery-${item.id}" hidden>
          <input type="search" class="tecl-category-search" data-category-search="${item.id}"
            placeholder="Zoek ${item.title.toLowerCase()}..." aria-label="Zoek ${item.title} stijlen" autocomplete="off" />
          <div class="tecl-gallery" data-category-gallery="${item.id}" aria-label="${item.title} stijlen">
            <div class="tecl-empty">Stijlen laden...</div>
          </div>
          <div class="tecl-category-help">Klik een stijl om deze toe te voegen of toe te passen op je selectie.</div>
        </div>
      </section>`).join("");
  return renderGroup("lettering","Lettering & balloons")+renderGroup("effects","Effecten & symbolen");
}
let ASSETS=[];
const ASSET_BY_ID=new Map();
const ASSET_IMAGES=new Map();
const TINTED_ASSETS=new Map();
function rgb(hex, fallback){const code=/^#[0-9a-fA-F]{6}$/.test(hex||"")?hex:fallback;return [1,3,5].map(i=>parseInt(code.slice(i,i+2),16));}
function tintedAsset(image,e){
  if(!image?.naturalWidth)return image;
  const isStamp=e.kind==="stamp";
  const key=[e.asset_id,isStamp,e.fill,e.stroke,e.color].join("|");
  if(TINTED_ASSETS.has(key))return TINTED_ASSETS.get(key);
  const canvas=document.createElement("canvas");canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;
  const c=canvas.getContext("2d",{willReadFrequently:true});c.drawImage(image,0,0);
  const pixels=c.getImageData(0,0,canvas.width,canvas.height),arr=pixels.data;
  const fill=rgb(e.fill,"#f6eedc"),stroke=rgb(e.stroke,"#50352a"),color=rgb(e.color,"#50352a");
  for(let i=0;i<arr.length;i+=4){
    const ink=1-(arr[i]+arr[i+1]+arr[i+2])/(3*255);
    if(isStamp){arr[i]=color[0];arr[i+1]=color[1];arr[i+2]=color[2];arr[i+3]=Math.round(arr[i+3]*Math.min(1,ink*2.3));}
    else {for(let k=0;k<3;k++)arr[i+k]=Math.round(fill[k]*(1-ink)+stroke[k]*ink);}
  }
  c.putImageData(pixels,0,0);
  if(TINTED_ASSETS.size>160)TINTED_ASSETS.clear();
  TINTED_ASSETS.set(key,canvas);return canvas;
}
const VECTOR_BY_ID=new Map();
let vectorLibraryLoading=null;
function ensureVectorLibrary(){
  if(VECTOR_BY_ID.size)return Promise.resolve(VECTOR_BY_ID);
  if(!vectorLibraryLoading)vectorLibraryLoading=fetch(ASSET_BASE+V2_LIB_PATH,{cache:"no-cache"})
    .then(r=>{if(!r.ok)throw new Error(`Vector library HTTP ${r.status}`);return r.json();})
    .then(j=>{for(const p of j.presets||[])VECTOR_BY_ID.set(p.id,p);VECTOR_REVISION++;return VECTOR_BY_ID;})
    .catch(err=>{vectorLibraryLoading=null;console.error("Valhalla Speech Studio: presets unavailable",err);return VECTOR_BY_ID;});
  return vectorLibraryLoading;
}
function presetFor(e){return VECTOR_BY_ID.get(e.preset_id)||VECTOR_BY_ID.get(legacyPreset(e));}
let assetLoading=null;
const registeredNodes=new Set();
function assetUrl(meta){return ASSET_BASE+meta.file.replace(/^web\//,"");}
async function ensureAssets(){
  if(ASSETS.length)return ASSETS;
  if(!assetLoading)assetLoading=fetch(ASSET_BASE+"assets/catalog.json",{cache:"no-cache"}).then(r=>{if(!r.ok)throw new Error(`HTTP ${r.status}`);return r.json();}).then(j=>{
    ASSETS=Array.isArray(j.styles)?j.styles:[];
    ASSETS.forEach(item=>ASSET_BY_ID.set(item.id,item));ASSET_REVISION++;return ASSETS;
  }).catch(err=>{assetLoading=null;console.warn("Valhalla Speech Studio: assets unavailable",err);return [];});
  return assetLoading;
}
function assetImage(id,onLoad){
  if(!ASSET_BY_ID.has(id))return null;
  if(ASSET_IMAGES.has(id))return ASSET_IMAGES.get(id);
  const im=new Image();ASSET_IMAGES.set(id,im);
  im.onload=()=>{ASSET_REVISION++;if(typeof onLoad==="function")onLoad();app.graph?.setDirtyCanvas?.(true,true);};
  im.onerror=()=>console.warn("Valhalla Speech Studio: asset failed",id);
  im.src=assetUrl(ASSET_BY_ID.get(id));return im;
}


function styleOnce() {
  if (cssInjected) return;
  cssInjected = true;
  const tag = document.createElement("style");
  tag.id = "tecl-editor-css";
  tag.textContent = `
    .tecl-modal{position:fixed;inset:0;z-index:100000;background:#12151bcf;color:#e6e7e9;display:flex;justify-content:center;align-items:center;font-family:system-ui,Segoe UI,Arial,sans-serif;letter-spacing:normal}
    .tecl-shell{height:min(94vh,1150px);width:min(96vw,1900px);background:#1e2229;border:1px solid #545c66;border-radius:12px;box-shadow:0 24px 90px #000b;display:flex;flex-direction:column;overflow:hidden}
    .tecl-top{display:flex;align-items:center;gap:10px;padding:11px 16px;background:#282d35;border-bottom:1px solid #444a53;flex-wrap:wrap}
    .tecl-top h2{font-size:17px;font-weight:650;margin:0 14px 0 0;color:#f5e5c7}
    .tecl-top .tecl-spacer{flex:1}
    .tecl-top .tecl-state{font-size:12px;color:#b7c8da}
    .tecl-btn{border:1px solid #5c626d;border-radius:7px;color:#f2f2f4;background:#353c47;padding:8px 11px;cursor:pointer;font-size:13px;white-space:nowrap}
    .tecl-btn:hover{background:#495362}
    .tecl-btn:disabled{opacity:.4;cursor:default}
    .tecl-btn.tecl-primary{background:#286e78;color:#fff;border-color:#59a6a5;font-weight:650}
    .tecl-btn.tecl-accent{background:#644e38;border-color:#927253}
    .tecl-info-backdrop{position:fixed;inset:0;z-index:100010;background:#101217d9;display:grid;place-items:center;padding:16px;box-sizing:border-box;font-family:system-ui,Segoe UI,Arial,sans-serif;color:#eae3d8;letter-spacing:normal}
    .tecl-info-panel{width:min(100%,680px);max-height:90vh;overflow:auto;overscroll-behavior:contain;background:#24272e;border:1px solid #816d50;border-radius:12px;box-shadow:0 22px 80px #000c;box-sizing:border-box}
    .tecl-info-header{display:flex;align-items:flex-start;gap:20px;justify-content:space-between;padding:20px 22px;background:#302c28;border-bottom:1px solid #796547}
    .tecl-info-header h2{margin:0;color:#f6dfb2;font-size:21px;line-height:1.25}
    .tecl-info-header p{color:#c3b495;margin:6px 0 0;font-size:13px}
    .tecl-info-body{padding:18px 22px 22px;font-size:14px;line-height:1.55}
    .tecl-info-body h3{color:#f0d1a0;font-size:15px;margin:19px 0 6px}
    .tecl-info-body p{margin:6px 0 12px}
    .tecl-info-body ol,.tecl-info-body ul{margin:6px 0;padding-left:24px}
    .tecl-info-body li{margin:4px 0}
    .tecl-info-meta{color:#bdb6ab;font-size:12px}
    .tecl-info-section{padding:13px 15px;background:#32302c;border:1px solid #716047;border-radius:8px;margin-top:12px}
    .tecl-info-section h3{margin:0 0 5px}
    .tecl-info-section p{margin:5px 0 9px}
    .tecl-info-link{display:inline-flex;max-width:100%;align-items:center;gap:7px;padding:9px 13px;font-weight:650;line-height:1.35;border-radius:7px;border:1px solid #ac8d59;background:#5c4930;color:#fff0d3;text-decoration:none;box-sizing:border-box;overflow-wrap:anywhere}
    .tecl-info-link:hover{background:#725b3b;color:#fff7e7}
    .tecl-info-docs{color:#e5ca97}
    .tecl-info-panel a:focus-visible,.tecl-info-panel button:focus-visible{outline:2px solid #f3cc82;outline-offset:3px}
    .tecl-body{display:grid;grid-template-columns:290px minmax(0,1fr) 280px;min-height:0;flex:1}
    .tecl-left,.tecl-right{padding:12px;overflow-y:auto;background:#252a32}
    .tecl-left{border-right:1px solid #404751}
    .tecl-right{border-left:1px solid #404751}
    .tecl-paneltitle{font-size:12px;text-transform:uppercase;letter-spacing:.8px;color:#aeaba5;margin:5px 0 10px;font-weight:650}
    .tecl-merge-controls{display:flex;flex-direction:column;gap:8px;margin:12px 0;padding:12px;border:1px solid #917c59;border-radius:9px;background:#302e2b}
    .tecl-merge-controls strong{font-size:13px;color:#f4dfbb}
    .tecl-merge-controls small{color:#c6bdad;font-size:11px;line-height:1.35}
    .tecl-merge-controls select{width:100%;background:#171c22;border:1px solid #73777d;border-radius:5px;padding:8px;color:#f6f0e6;font-size:12px}
    /* Left sidebar: in-flow accordion, no popovers and no gallery overlapping the stage. */
    .tecl-left{scrollbar-gutter:stable;min-width:0}
    .tecl-category-heading{margin:17px 0 9px;font-size:11px;font-weight:700;letter-spacing:1.1px;text-transform:uppercase;color:#b8b5ac}
    .tecl-category{min-width:0;margin-bottom:7px;border:1px solid transparent;border-radius:9px}
    .tecl-category.is-open{background:#1b212a;border-color:#5f746f;box-shadow:0 0 0 1px #374a48}
    .tecl-category-toggle{width:100%;min-height:65px;display:flex;align-items:center;gap:10px;padding:10px 11px;cursor:pointer;text-align:left;border:1px solid #565f6c;border-radius:8px;background:#343b47;color:#f2f1ed;font-family:inherit}
    .tecl-category-toggle:hover{background:#434d5b;border-color:#8a999c}
    .tecl-category-toggle:focus-visible,.tecl-art:focus-visible{outline:2px solid #5fd4cf;outline-offset:2px}
    .tecl-category.is-open .tecl-category-toggle{border-color:#688f86;border-bottom-left-radius:0;border-bottom-right-radius:0;background:#3e5357}
    .tecl-category-icon{flex:0 0 31px;font-size:24px;text-align:center;color:#f1e7d3}
    .tecl-category-copy{display:flex;flex:1;flex-direction:column;gap:4px;min-width:0}
    .tecl-category-copy strong{font-size:13px;font-weight:650;line-height:1.2}
    .tecl-category-copy small{font-size:10px;line-height:1.3;color:#b8c3cc}
    .tecl-category-count{font-size:11px;color:#d6c8b5;background:#222b32;border:1px solid #59646c;border-radius:99px;padding:2px 6px;min-width:24px;text-align:center}
    .tecl-category-chevron{font-size:15px;color:#d5ddd8;transition:transform .16s ease}
    .tecl-category.is-open .tecl-category-chevron{transform:rotate(180deg)}
    .tecl-category-content{min-width:0;padding:10px;border:1px solid #5d716d;border-top:0;border-radius:0 0 8px 8px}
    .tecl-category-content[hidden]{display:none !important}
    .tecl-category-search{width:100%;box-sizing:border-box;border:1px solid #626e78;border-radius:6px;background:#131a23;color:#f7f4ee;padding:9px 10px;font-family:inherit;font-size:12px;margin-bottom:8px}
    .tecl-category-help{font-size:10px;line-height:1.5;color:#b1b9bd;margin-top:9px}
    .tecl-theme-block{padding:4px 0 8px}
    .tecl-theme-block select{display:block;width:100%;border-radius:7px;background:#171d26;color:#faf6ec;border:1px solid #65727c;padding:10px;font-family:inherit;font-size:12px}
    .tecl-stage{background:#131820;display:flex;flex-direction:column;min-width:0;min-height:0;overflow:auto;align-items:stretch;justify-content:flex-start;padding:14px;gap:12px;scrollbar-gutter:stable}
    .tecl-hint{font-size:12px;color:#c5c7ca;text-align:center;max-width:730px;line-height:1.45;align-self:center;flex:none}
    .tecl-stagecanvas{border:1px solid #58606b;display:block;max-width:none;max-height:none;width:auto;height:auto;flex:none;align-self:flex-start;margin-inline:auto;cursor:default;box-shadow:0 10px 30px #0007;touch-action:none;user-select:none}
    .tecl-gallery{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;max-height:340px;min-height:58px;overflow-y:auto;overscroll-behavior:contain;background:#131922;border:1px solid #46525d;border-radius:7px;padding:7px;align-content:start}
    .tecl-art{background:#faf7ef;color:#27211b;border:2px solid transparent;border-radius:7px;padding:5px 5px 6px;cursor:pointer;min-height:100px;display:flex;flex-direction:column;align-items:center;justify-content:center;min-width:0;gap:5px;transition:border-color .12s,transform .12s}
    .tecl-art:hover{border-color:#389b9e;transform:translateY(-1px)}
    .tecl-art img,.tecl-art canvas{display:block;width:100%;height:71px;object-fit:contain;flex:0 1 71px}
    .tecl-art span{font-size:10px;font-weight:600;white-space:nowrap;max-width:100%;overflow:hidden;text-overflow:ellipsis;line-height:1.2}
    .tecl-gallery>.tecl-empty{grid-column:1/-1;padding:12px 7px}
    .tecl-quick{display:flex;gap:5px;flex-wrap:wrap;align-items:center}
    .tecl-quick select,.tecl-quick input{background:#191c22;color:white;border:1px solid #646c78;border-radius:6px;padding:7px;width:100%;box-sizing:border-box}
    .tecl-layers{margin:14px 0}
    .tecl-layer{display:flex;align-items:center;gap:5px;padding:8px 7px;margin:5px 0;border:1px solid #4f535d;border-radius:6px;background:#30353d;color:#e8e8e8;font-size:12px;cursor:pointer}
    .tecl-layer.active{border-color:#64bab4;background:#36535a}
    .tecl-layer span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1}
    .tecl-actions{display:flex;gap:6px;flex-wrap:wrap}
    .tecl-actions .tecl-btn{flex:1;padding:7px;font-size:12px}
    .tecl-right label{display:block;font-size:12px;color:#c5c8cf;margin-top:12px;margin-bottom:4px}
    .tecl-right input,.tecl-right select,.tecl-right textarea{background:#191c22;color:#f5f6f9;border:1px solid #646c78;border-radius:6px;padding:7px 8px;box-sizing:border-box;min-width:0;width:100%;font-family:inherit;font-size:13px}
    .tecl-right textarea{min-height:110px;resize:vertical;line-height:1.35}
    .tecl-right input[type=color]{padding:2px;height:37px;cursor:pointer}
    .tecl-right input[type=range]{padding:0}
    .tecl-pair{display:grid;grid-template-columns:1fr 1fr;gap:10px}
    .tecl-empty{color:#9fa9b6;font-size:13px;line-height:1.5}
    .tecl-bottom{padding:8px 15px;background:#262b33;color:#b5bdc8;font-size:12px;border-top:1px solid #424c55;display:flex;gap:16px;flex-wrap:wrap}
    .tecl-danger{background:#573337;border-color:#8b585b}
    @media(max-width:1100px){.tecl-body{grid-template-columns:235px minmax(0,1fr) 230px}.tecl-shell{width:99vw;height:97vh}.tecl-category-toggle{gap:7px;padding:9px 7px;min-height:60px}.tecl-category-copy small{font-size:10px}.tecl-category-content{padding:7px}.tecl-art{min-height:92px}.tecl-art img,.tecl-art canvas{height:65px;flex-basis:65px}}
    @media(max-width:740px){.tecl-body{grid-template-columns:180px minmax(0,1fr)}.tecl-right{grid-column:1/-1;max-height:25vh;border-left:0;border-top:1px solid #404751}.tecl-body{grid-template-rows:minmax(0,1fr) auto}.tecl-left{padding:7px}.tecl-category-icon{flex-basis:20px;font-size:18px}.tecl-category-count{display:none}.tecl-gallery{grid-template-columns:1fr}.tecl-art{min-height:90px}}
  `;
  document.head.append(tag);
}

// One shared, read-only help dialog for the graph node and the editor.
// The editor stays mounted, with its unsaved layout and undo history untouched.
function showSpeechStudioInfo(opener=null){
  if(typeof document==="undefined"||!document.body)return;
  if(activeInfo){activeInfo.closeButton.focus();return activeInfo.close;}
  styleOnce();
  const previousFocus=opener||document.activeElement;
  const owner=opener?.closest?.(".tecl-modal")||null;
  const previousInert=owner?.inert||false;
  const overlay=document.createElement("div");overlay.className="tecl-info-backdrop";
  overlay.innerHTML=`
    <section class="tecl-info-panel" role="dialog" aria-modal="true" aria-labelledby="tecl-info-title" aria-describedby="tecl-info-description">
      <header class="tecl-info-header">
        <div><h2 id="tecl-info-title">Valhalla Speech Studio</h2><p>v${STUDIO_VERSION} · Comic lettering for ComfyUI</p></div>
        <button class="tecl-btn" type="button" data-info-close aria-label="Close information">Close ×</button>
      </header>
      <div class="tecl-info-body">
        <p id="tecl-info-description">Add editable speech and thought balloons, captions, narration, sound effects and expressive symbols to finished artwork without regenerating the source image.</p>
        <h3>Quick start</h3>
        <ol>
          <li>Connect an IMAGE and click <strong>Laad aangesloten afbeelding</strong> to load the input preview.</li>
          <li>Open the Speech Studio editor and choose a style from the asset library.</li>
          <li>Drag and resize objects; move each tail tip and attachment independently. Right-click to add a tail, double-click a tail to add a bend point.</li>
          <li>Merge overlapping balloons, adjust the fill and outline opacity independently, or rotate effects. Save the layout to the node, then save the workflow.</li>
          <li>Run the workflow for the final composite, separate lettering layer and lettering mask.</li>
        </ol>
        <h3>Editing shortcuts</h3>
        <p>Scroll to zoom · Ctrl+Z / Ctrl+Y: undo / redo · Ctrl+D: duplicate · Ctrl+C / Ctrl+V: copy / paste · Delete: remove selected element, tail or bend.</p>
        <p><a class="tecl-info-docs" href="https://github.com/darkvalley/Valhalla-Speech-Studio/wiki" target="_blank" rel="noopener noreferrer">Read the illustrated Wiki ↗</a></p>
        <p><strong>Conceived and created by Werner de Jong (Darkvalley).</strong><br>Free to use — MIT License. © 2026 Darkvalley.</p>
        <section class="tecl-info-section" aria-label="Support the creator">
          <h3>Support the creator</h3>
          <p>If you enjoy using Speech Studio, coffee tips are always welcome. :)</p>
          <a class="tecl-info-link" href="${KOFI_URL}" target="_blank" rel="noopener noreferrer">Buy me a coffee on Ko-fi ↗</a>
        </section>
        <section class="tecl-info-section" aria-label="Feature requests">
          <h3>Feature requests &amp; custom changes</h3>
          <p>Have an idea for a new feature, an improvement or a custom change? Submit your request through my Ko-fi commissions page.</p>
          <a class="tecl-info-link" href="${FEATURE_REQUEST_URL}" target="_blank" rel="noopener noreferrer">Request a custom change on Ko-fi ↗</a>
          <p class="tecl-info-meta">Support and requests are entirely optional. This node remains free to use under the MIT License.</p>
        </section>
      </div>
    </section>`;
  const panel=overlay.querySelector(".tecl-info-panel");
  const closeButton=overlay.querySelector("[data-info-close]");
  function close(restoreFocus=true){
    if(activeInfo?.overlay!==overlay)return;
    document.removeEventListener("keydown",onInfoKeydown,true);
    overlay.remove();
    activeInfo=null;
    if(owner)owner.inert=previousInert;
    if(restoreFocus&&previousFocus?.isConnected)previousFocus.focus?.({preventScroll:true});
  }
  function onInfoKeydown(event){
    // Stop editor and graph shortcuts while the help content has focus.
    // Enter on a link or button keeps its native default behavior.
    event.stopImmediatePropagation();
    if(event.key==="Escape"){event.preventDefault();close();return;}
    if(event.key==="Tab"){
      const focusable=Array.from(panel.querySelectorAll("a[href],button:not([disabled])"));
      const first=focusable[0],last=focusable[focusable.length-1],current=document.activeElement;
      if(!focusable.includes(current)||(event.shiftKey&&current===first)||(!event.shiftKey&&current===last)){
        event.preventDefault();(event.shiftKey?last:first)?.focus();
      }
    }
  }
  activeInfo={overlay,owner,close,closeButton};
  if(owner)owner.inert=true;
  closeButton.addEventListener("click",()=>close());
  overlay.addEventListener("click",event=>{if(event.target===overlay)close();});
  document.body.append(overlay);
  document.addEventListener("keydown",onInfoKeydown,true);
  closeButton.focus({preventScroll:true});
  return close;
}

function num(v, fallback, min, max) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
}
function parseLayout(value) {
  try {
    const x = JSON.parse(String(value || ""));
    if (!x || !Array.isArray(x.elements)) return structuredClone(EMPTY);
    return { version: 2, library: `${DISPLAY_NAME} v${STUDIO_VERSION}`, coordinate_system: "width1000", elements: x.elements.filter(e => e && typeof e === "object" && ["speech","thought","narration","caption","sfx","stamp"].includes(e.kind)).slice(0,150) };
  } catch { return structuredClone(EMPTY); }
}
function getWidget(node, name) { return node.widgets?.find(w => w.name === name); }

// Read the current IMAGE connection from the editor graph. No execution is needed
// for file-backed loaders or for previews already cached by ComfyUI.
function connectedInput(node) {
  const input = node.inputs?.find(x => x.name === "image");
  if (input?.link == null) return null;
  const link = node.graph?.links?.[input.link];
  const originId = Array.isArray(link) ? link[1] : link?.origin_id;
  const originSlot = Array.isArray(link) ? link[2] : link?.origin_slot;
  const upstream = originId != null ? node.graph?.getNodeById(originId) : null;
  return upstream ? { upstream, originSlot: Number(originSlot ?? 0) } : null;
}
function imageRefUrl(ref) {
  if (!ref?.filename) return null;
  const args = new URLSearchParams({filename:ref.filename, type:ref.type||"temp"});
  if (ref.subfolder) args.set("subfolder",ref.subfolder);
  return api.apiURL(`/view?${args.toString()}`);
}
function attachedImageUrl(node) {
  const connection = connectedInput(node);
  if (!connection) return null;
  const {upstream, originSlot} = connection;

  // The Valhalla Local Image Browser exposes a read-only thumbnail endpoint.
  // This is the selected input image, not the latest graph render.
  if (upstream.type === "ValhallaLocalImageBrowser") {
    const directory = String(getWidget(upstream,"directory")?.value||"");
    const image = String(getWidget(upstream,"image")?.value||"");
    if (directory && image && image !== "<no images>") {
      const args = new URLSearchParams({directory,image});
      return api.apiURL(`/valhalla_local_image/preview?${args.toString()}`);
    }
  }
  // Standard ComfyUI Load Image, including subfolders in the input directory.
  if (["LoadImage", "LoadImageMask"].includes(upstream.type)) {
    const image = getWidget(upstream,"image")?.value;
    if (typeof image === "string" && image.trim()) {
      return imageRefUrl({filename:image,type:"input"});
    }
  }
  // Image-producing upstream nodes may have a cached ComfyUI output or preview.
  const cached = app.nodeOutputs?.[upstream.id]?.images?.[0];
  if (cached) return imageRefUrl(cached);
  const img = upstream.imgs?.[0];
  if (typeof img?.src === "string" && img.src) return img.src;
  if (typeof upstream._teclPreviewUrl === "string" && upstream._teclPreviewUrl) return upstream._teclPreviewUrl;
  if (typeof upstream._valhallaLocal?.preview?.src === "string") return upstream._valhallaLocal.preview.src;
  return null;
}
async function loadAttachedInput(node) {
  if (!connectedInput(node)) {
    window.alert("Sluit eerst een IMAGE aan op de ingang van Valhalla Speech Studio.");
    return;
  }
  const url = attachedImageUrl(node);
  if (url) {
    try {
      await new Promise((resolve,reject) => {
        const image = new Image();
        image.onload=()=>{
          node._teclPreviewUrl = url;
          node._teclNodeImage = image;
          node._teclNodeZoom = 1;
          node._teclNodePan = {x:0,y:0};
          invalidateNodeComposite(node);
          prepareNodePreviewAssets(node);
          node.setDirtyCanvas?.(true,true);
          app.graph?.setDirtyCanvas?.(true,true);
          resolve();
        };
        image.onerror=()=>reject(new Error("Aangesloten afbeelding kon niet worden geladen."));
        image.src=url;
      });
    } catch(error) {
      console.error("Valhalla Speech Studio: input preview failed",error);
      window.alert("Kon de aangesloten afbeelding niet ophalen: "+(error?.message||error));
    }
    return;
  }
  // Computed IMAGE outputs are tensors: they have no URL until they have been
  // executed. Never queue the ENTIRE workflow silently. Explicitly offer a
  // targeted execution of this node + its necessary upstream dependencies.
  const allowed = window.confirm?.(
    "Deze IMAGE-ingang heeft geen direct leesbare bestands- of cachepreview.\n\n"+
    "Alleen deze Valhalla Speech Studio-node en de noodzakelijke voorgangers uitvoeren? " +
    "Dit kan een upstream beeldgenerator starten, maar niet de hele workflow."
  );
  if (allowed !== true) return;
  try {
    if (typeof app.queuePrompt !== "function") throw new Error("Gerichte queue is niet beschikbaar.");
    await app.queuePrompt(0,1,[String(node.id)]);
  } catch(error) {
    console.error("Valhalla Speech Studio: targeted preview queue failed",error);
    window.alert("Kon alleen deze node niet verversen: "+(error?.message||error));
  }
}
function getPreview(node) {
  if (node._teclPreviewUrl) return node._teclPreviewUrl;
  // Prefer the current IMAGE connection over an old saved output preview.
  const liveSource = attachedImageUrl(node);
  if (liveSource) return liveSource;
  return imageRefUrl(node.properties?.tecl_last_source);
}
// Copy an individual comic element without retaining any references to the
// original object's editable arrays. A copied balloon must not implicitly
// join the source's merge or connector group.
function cloneLetteringElement(source,newId,offsetX=32,offsetY=32){
  if(!source||typeof source!=="object"||!newId||newId===source.id)throw new Error("Ongeldige kopie");
  const copy=structuredClone(source);
  copy.id=newId;
  const shift=(target,key,delta)=>{
    if(typeof target[key]==="number"&&Number.isFinite(target[key]))target[key]+=delta;
  };
  shift(copy,"x",offsetX);shift(copy,"y",offsetY);
  // Legacy fixed tails and the newer independent tail/Bezier-point geometry.
  for(const [x,y] of [["tail_x","tail_y"],["tail2_x","tail2_y"],["tail3_x","tail3_y"]]){
    shift(copy,x,offsetX);shift(copy,y,offsetY);
  }
  if(Array.isArray(copy.tail_points))for(const tail of copy.tail_points){
    if(!tail||typeof tail!=="object")continue;
    shift(tail,"x",offsetX);shift(tail,"y",offsetY);
    if(Array.isArray(tail.bend_points))for(const bend of tail.bend_points){
      if(!bend||typeof bend!=="object")continue;
      shift(bend,"x",offsetX);shift(bend,"y",offsetY);
    }
    // width and normalized contour anchor are deliberately preserved.
  }
  delete copy.connect_to;
  delete copy.merge_with;
  return copy;
}

// v2.4.4 – rotation of every PNG effect/symbol and lettered SFX.
// Canvas coordinates are already normalized to the 1000-unit panel.
// The handle is fixed in the object's LOCAL coordinate system so that it
// follows the angle and remains unambiguous after repeated rotations.
function rotationAngle(value){
  const angle=Number(value);
  if(!Number.isFinite(angle))return 0;
  return ((angle+180)%360+360)%360-180;
}
function rotateLocal(x,y,cx,cy,degrees){
  const a=rotationAngle(degrees)*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
  return {x:cx+x*c-y*s,y:cy+x*s+y*c};
}
function rotatedElementPoint(e,x,y){
  return rotateLocal(x,y,e.x+e.w/2,e.y+e.h/2,e.rotation||0);
}
function rotationGrip(e){
  return rotatedElementPoint(e,0,-e.h/2-30);
}
function rotatedBottomRight(e){
  return rotatedElementPoint(e,e.w/2,e.h/2);
}
function pointInRotatedElement(p,e,pad=5){
  const local=rotateLocal(p.x-(e.x+e.w/2),p.y-(e.y+e.h/2),0,0,-(e.rotation||0));
  return Math.abs(local.x)<=e.w/2+pad&&Math.abs(local.y)<=e.h/2+pad;
}
function rotationDelta(start,point,cx,cy){
  const a=Math.atan2(start.y-cy,start.x-cx),b=Math.atan2(point.y-cy,point.x-cx);
  return Math.atan2(Math.sin(b-a),Math.cos(b-a))*180/Math.PI;
}
function fresh(kind, yMax, style) {
  const s = STYLES[style] || STYLES.empire;
  const id = `letter-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,9)}`;
  const positions = {
    speech:{x:75,y:45,w:330,h:150,tail_x:240,tail_y:240,font_size:32,text:"Your dialogue here"},
    thought:{x:75,y:45,w:320,h:145,tail_x:260,tail_y:248,font_size:30,text:"I wonder..."},
    narration:{x:50,y:40,w:450,h:110,tail_x:0,tail_y:0,font_size:29,text:"Narration goes here."},
    caption:{x:50,y:40,w:335,h:95,tail_x:0,tail_y:0,font_size:29,text:"Later that evening..."},
    sfx:{x:680,y:120,w:245,h:120,tail_x:0,tail_y:0,font_size:67,text:"CLICK"},
    stamp:{x:630,y:120,w:195,h:165,tail_x:0,tail_y:0,font_size:30,text:""},
  };
  const o = {...positions[kind]};
  o.y = Math.max(10, Math.min(o.y, yMax-80));
  if (kind === "sfx") {o.font_size=68;o.color=style==="classic"?"#ffffff":"#c99f65";o.stroke=style==="classic"?"#151515":"#35271e";o.rotation=-12;}
  const item={ id, kind, ...o, ...s, stroke_width:2.6, opacity:1, fill_opacity:1, outline_opacity:1, ink_roughness:.12, tail_curve:.4, rotation:kind==="sfx"?-12:0, speaker:"", visible:true };
  if(["speech","thought","narration","caption"].includes(kind)) {
    const presetId=kind==="speech"?"speech_classic_oval":kind==="thought"?"thought_classic_cloud":kind==="narration"?"caption_box_empire":"caption_box_classic";
    item.preset_id=presetId;
  }
  return item;
}
function rr(ctx,x,y,w,h,r){const radius=Math.max(0,Math.min(r,w/2,h/2));ctx.beginPath();ctx.moveTo(x+radius,y);ctx.lineTo(x+w-radius,y);ctx.quadraticCurveTo(x+w,y,x+w,y+radius);ctx.lineTo(x+w,y+h-radius);ctx.quadraticCurveTo(x+w,y+h,x+w-radius,y+h);ctx.lineTo(x+radius,y+h);ctx.quadraticCurveTo(x,y+h,x,y+h-radius);ctx.lineTo(x,y+radius);ctx.quadraticCurveTo(x,y,x+radius,y);ctx.closePath();}
// A shared contour is used for all editable vector balloons, not only ovals.
function bubbleContour(e){
  const cx=e.x+e.w/2,cy=e.y+e.h/2,rx=e.w/2,ry=e.h/2,shape=e.shape_style||"oval",pts=[];
  if(shape==="box"){
    const r=Math.max(4,Math.min(14,e.w*.07,e.h*.18));
    for(const [ox,oy,start] of [[e.x+e.w-r,e.y+r,-Math.PI/2],[e.x+e.w-r,e.y+e.h-r,0],[e.x+r,e.y+e.h-r,Math.PI/2],[e.x+r,e.y+r,Math.PI]]){
      for(let j=0;j<=12;j++){const a=start+j*Math.PI/2/12;pts.push([ox+r*Math.cos(a),oy+r*Math.sin(a)]);}
    }
  }else{
    for(let i=0;i<192;i++){
      const a=-Math.PI+2*Math.PI*i/192;
      const f=shape==="burst"?(i%12<6?1:.79):shape==="cloud"?.88+.11*Math.cos(12*a):shape==="rough"?.96+.028*Math.sin(15*a)+.018*Math.cos(23*a):1;
      pts.push([cx+rx*Math.cos(a)*f,cy+ry*Math.sin(a)*f]);
    }
  }
  return pts;
}
function bubblePath(ctx,e,withTail){
  const points=bubbleContour(e);let ordered=points;
  if(withTail){
    const cx=e.x+e.w/2,cy=e.y+e.h/2,rx=Math.max(1,e.w/2),ry=Math.max(1,e.h/2);
    const aim=Math.atan2((e.tail_y-cy)/ry,(e.tail_x-cx)/rx);
    let k=0,best=Infinity;
    for(let i=0;i<points.length;i++){
      const p=points[i],a=Math.atan2((p[1]-cy)/ry,(p[0]-cx)/rx);
      const d=Math.abs(Math.atan2(Math.sin(a-aim),Math.cos(a-aim)));
      if(d<best){best=d;k=i;}
    }
    const n=points.length,gap=Math.max(2,Math.round(n*.026));
    ordered=[];
    for(let i=0;i<n-2*gap+1;i++)ordered.push(points[(k+gap+i)%n]);
    ordered.push([e.tail_x,e.tail_y]);
  }
  ctx.beginPath();ordered.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();
}
function rasterTailVectorHint(asset){
  const id=asset?.id||"";
  if(id.includes("halftone_07")||id.includes("halftone_09")||id.includes("inked_01")||id.includes("inked_20")||id.includes("inked_21")||id.includes("hand_drawn_06"))return "burst";
  if(id.includes("hand_drawn_03"))return "whisper";
  if(id.includes("cloud")||id.includes("hand_drawn_02")||id.includes("inked_08")||id.includes("inked_09")||id.includes("inked_18"))return "cloud";
  if(id.includes("hand_drawn"))return "rough";
  if(id.includes("classic_sheet_08")||id.includes("classic_sheet_09")||id.includes("inked_03"))return "box";
  return "oval";
}
function linesFor(ctx, text, maxW) {
  const result=[];
  for(const para of String(text).replace(/\r/g,"").split("\n")){
    if(!para.trim()){result.push("");continue;}
    let line="";
    for(const word of para.split(" ")){
      const candidate=line?`${line} ${word}`:word;
      if(ctx.measureText(candidate).width<=maxW||!line)line=candidate;
      else{result.push(line);line=word;}
    }
    result.push(line);
  }
  return result;
}
// A merge never destroys the original speech/thought objects. Each balloon keeps
// its own text, arrows, anchors and edit handles; only overlapping visible ink is
// combined into a single outside contour. Links form undirected groups.
function mergeGroups(elements){
  const candidates=elements.filter(e=>e&&e.visible!==false&&["speech","thought"].includes(e.kind));
  const byId=new Map(candidates.map(e=>[e.id,e]));
  const adjacency=new Map(candidates.map(e=>[e.id,new Set()]));
  for(const e of candidates){
    if(e.merge_with&&e.merge_with!==e.id&&byId.has(e.merge_with)){
      adjacency.get(e.id).add(e.merge_with);adjacency.get(e.merge_with).add(e.id);
    }
  }
  const groups=[],seen=new Set();
  for(const e of candidates){
    if(seen.has(e.id))continue;
    const queue=[e.id],members=[];seen.add(e.id);
    while(queue.length){const id=queue.shift();members.push(byId.get(id));
      for(const next of adjacency.get(id)){if(!seen.has(next)){seen.add(next);queue.push(next);}}
    }
    if(members.length>1)groups.push(members);
  }
  return groups;
}
function polygonsOverlap(a,b){
  if(!a?.length||!b?.length)return false;
  const bounds=pts=>({minX:Math.min(...pts.map(v=>v[0])),maxX:Math.max(...pts.map(v=>v[0])),
    minY:Math.min(...pts.map(v=>v[1])),maxY:Math.max(...pts.map(v=>v[1]))});
  const ba=bounds(a),bb=bounds(b);
  if(Math.max(ba.minX,bb.minX)>=Math.min(ba.maxX,bb.maxX)-.15 ||
     Math.max(ba.minY,bb.minY)>=Math.min(ba.maxY,bb.maxY)-.15)return false;
  function inside(p,poly){
    let state=false;
    for(let i=0,j=poly.length-1;i<poly.length;j=i++){
      const q=poly[i],r=poly[j];
      if((q[1]>p[1])!==(r[1]>p[1])&&p[0]<(r[0]-q[0])*(p[1]-q[1])/(r[1]-q[1])+q[0])state=!state;
    }
    return state;
  }
  // Body intersection, not merely intersecting bounding rectangles or tails.
  for(let i=0;i<a.length;i+=2)if(inside(a[i],b))return true;
  for(let i=0;i<b.length;i+=2)if(inside(b[i],a))return true;
  const x1=Math.max(ba.minX,bb.minX),x2=Math.min(ba.maxX,bb.maxX);
  const y1=Math.max(ba.minY,bb.minY),y2=Math.min(ba.maxY,bb.maxY);
  for(let j=1;j<=6;j++)for(let i=1;i<=6;i++){
    const pt=[x1+(x2-x1)*i/7,y1+(y2-y1)*j/7];
    if(inside(pt,a)&&inside(pt,b))return true;
  }
  return false;
}
function balloonsOverlap(a,b){
  const pa=presetFor(a),pb=presetFor(b);
  return !!(pa&&pb)&&polygonsOverlap(inkContours(a,pa),inkContours(b,pb));
}
const MERGED_INK_CACHE=new Map();
function mergedInkBitmap(group){
  // Cache only ink geometry, not text; drag and resizing invalidate naturally.
  const key=JSON.stringify(group.map(e=>[e.id,e.kind,e.x,e.y,e.w,e.h,e.preset_id,e.lobes,e.amplitude,
    e.ink_style,e.ink_roughness,e.tail_x,e.tail_y,e.tail2_x,e.tail2_y,e.tail3_x,e.tail3_y,
    e.tail_points,e.tail_width,e.tail_curve,e.trail_count,e.fill,e.stroke,e.stroke_width,e.opacity,e.fill_opacity,e.outline_opacity,e.outline_style]));
  if(MERGED_INK_CACHE.has(key))return MERGED_INK_CACHE.get(key);
  const shapes=[],points=[];
  for(const e of group){
    const p=presetFor(e);if(!p)continue;
    const contour=inkContours(e,p),tails=e.kind==='thought'?[]:inkTailAttachments(contour,e,p),
      circles=e.kind==='thought'?thoughtTrail(contour,e,p):[];
    shapes.push({contour,tails,circles});points.push(...contour);
    for(const tail of tails)if(tail.kind!=='stem')points.push(tail.start,...tail.path);
    for(const [x,y,r] of circles)points.push([x-r,y-r],[x+r,y+r]);
  }
  if(!points.length)return null;
  const pad=14;
  const minX=Math.floor(Math.min(...points.map(pt=>pt[0]))-pad),maxX=Math.ceil(Math.max(...points.map(pt=>pt[0]))+pad);
  const minY=Math.floor(Math.min(...points.map(pt=>pt[1]))-pad),maxY=Math.ceil(Math.max(...points.map(pt=>pt[1]))+pad);
  const width=maxX-minX,height=maxY-minY;
  if(width<2||height<2||width>3600||height>3600)return null;
  const mask=document.createElement('canvas');mask.width=width;mask.height=height;
  const mctx=mask.getContext('2d',{willReadFrequently:true});if(!mctx)return null;
  mctx.translate(-minX,-minY);mctx.fillStyle='#fff';
  for(const {contour,tails,circles} of shapes){
    mctx.beginPath();contour.forEach((pt,i)=>i?mctx.lineTo(...pt):mctx.moveTo(...pt));mctx.closePath();mctx.fill();
    for(const tail of tails){
      if(tail.kind==='stem')continue;
      mctx.beginPath();mctx.moveTo(...tail.start);
      for(const pt of tail.path)mctx.lineTo(...pt);
      mctx.closePath();mctx.fill();
    }
    for(const [x,y,r] of circles){mctx.beginPath();mctx.arc(x,y,r,0,Math.PI*2);mctx.fill();}
  }
  const maskPixels=mctx.getImageData(0,0,width,height).data;
  const master=group[0],fill=rgb(master.fill,'#f6eedc');
  const opacity=num(master.opacity,1,0,1),fillOpacity=num(master.fill_opacity??presetFor(master)?.defaults?.fill_opacity??1,1,0,1);
  const widest=Math.max(0,...group.map(e=>num(e.stroke_width,2.6,0,40)));
  const radius=Math.max(1,Math.min(18,Math.round(widest)+2));
  const probes=[[radius,0],[-radius,0],[0,radius],[0,-radius],
    [radius,radius],[-radius,radius],[radius,-radius],[-radius,-radius]];
  const boundary=document.createElement('canvas');boundary.width=width;boundary.height=height;
  const bctx=boundary.getContext('2d');const border=bctx.createImageData(width,height);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const index=(y*width+x)*4,a=maskPixels[index+3];if(a<1)continue;
    let edge=false;
    for(const [dx,dy] of probes){const xx=x+dx,yy=y+dy;
      if(xx<0||xx>=width||yy<0||yy>=height||maskPixels[(yy*width+xx)*4+3]<120){edge=true;break;}
    }
    if(edge){border.data[index]=255;border.data[index+1]=255;
      border.data[index+2]=255;border.data[index+3]=255;}
  }
  bctx.putImageData(border,0,0);
  // Draw the shared fill once, then composite each balloon's original dashed
  // or solid outline ONLY where the union boundary remains exposed.
  const ink=document.createElement('canvas');ink.width=width;ink.height=height;
  const ictx=ink.getContext('2d');const img=ictx.createImageData(width,height),dst=img.data;
  for(let i=0;i<dst.length;i+=4){const a=maskPixels[i+3];if(!a)continue;
    dst[i]=fill[0];dst[i+1]=fill[1];dst[i+2]=fill[2];
    dst[i+3]=Math.round(opacity*fillOpacity*a);
  }
  ictx.putImageData(img,0,0);
  for(const member of group){
    const preset=presetFor(member);if(!preset)continue;
    const overlay=document.createElement('canvas');overlay.width=width;overlay.height=height;
    const octx=overlay.getContext('2d');if(!octx)continue;
    octx.save();octx.translate(-minX,-minY);
    octx.globalAlpha=num(member.opacity,1,0,1);
    octx.fillStyle=member.fill||'#f6eedc';octx.strokeStyle=member.stroke||'#50352a';
    octx.lineWidth=num(member.stroke_width,2.6,0,40);
    renderInkPreset(octx,{...member,fill_opacity:0},preset);
    octx.restore();
    octx.globalCompositeOperation='destination-in';
    octx.drawImage(boundary,0,0);
    octx.globalCompositeOperation='source-over';
    ictx.drawImage(overlay,0,0);
  }
  const result={ink,x:minX,y:minY};
  if(MERGED_INK_CACHE.size>10)MERGED_INK_CACHE.clear();
  MERGED_INK_CACHE.set(key,result);return result;
}
function drawLetteringScene(ctx,elements,onAssetLoad){
  const groups=mergeGroups(elements),groupOf=new Map();
  for(const group of groups)for(const e of group)groupOf.set(e.id,group);
  const drawn=new Set();
  for(const element of elements){
    const group=groupOf.get(element.id);
    if(!group){drawElement(ctx,element,onAssetLoad);continue;}
    if(drawn.has(group))continue;drawn.add(group);
    const bitmap=mergedInkBitmap(group);
    if(bitmap)ctx.drawImage(bitmap.ink,bitmap.x,bitmap.y);
    else for(const part of group)drawElement(ctx,part,onAssetLoad);
    if(bitmap)for(const part of group)drawElement(ctx,part,onAssetLoad,true);
  }
}
function drawElement(ctx,e,onAssetLoad,suppressBalloonShape=false){
  if(e.visible===false)return;
  ctx.save();ctx.globalAlpha=num(e.opacity,1,0,1);ctx.fillStyle=e.fill||"#f6eedc";ctx.strokeStyle=e.stroke||"#50352a";
  ctx.lineWidth=num(e.stroke_width,2.6,0,30);ctx.lineJoin="round";
  const art=!suppressBalloonShape&&e.asset_id?assetImage(e.asset_id,onAssetLoad):null;
  const hasArt=!!(art?.complete&&art.naturalWidth);
  if(hasArt){
    const colored=tintedAsset(art,e);
    if(e.kind==="stamp"&&e.rotation){
      ctx.translate(e.x+e.w/2,e.y+e.h/2);ctx.rotate(e.rotation*Math.PI/180);
      ctx.drawImage(colored,-e.w/2,-e.h/2,e.w,e.h);
    }else ctx.drawImage(colored,e.x,e.y,e.w,e.h);
  }else if(!suppressBalloonShape&&["speech","thought","narration","caption"].includes(e.kind)){
    const preset=presetFor(e);
    if(preset)renderInkPreset(ctx,e,preset);
    else{
      if(e.kind==="narration"||e.kind==="caption")rr(ctx,e.x,e.y,e.w,e.h,8);
      else bubblePath(ctx,e,e.kind==="speech");
      const fa=num(e.fill_opacity??1,1,0,1),oa=num(e.outline_opacity??1,1,0,1);
      if(fa>0){ctx.save();ctx.globalAlpha*=fa;ctx.fill();ctx.restore();}
      if(oa>0){ctx.save();ctx.globalAlpha*=oa;ctx.stroke();ctx.restore();}
    }
  }
  if(e.kind==="stamp"){ctx.restore();return;}
  if(String(e.text||"").trim()){
    ctx.fillStyle=e.color||"#32251f";
    if(e.kind==="sfx"){
      ctx.translate(e.x+e.w/2,e.y+e.h/2);ctx.rotate((e.rotation||0)*Math.PI/180);
      const mode=e.sfx_style||"classic",sz=num(e.font_size,67,6,300);
      const family=mode==="whisper"?'"Segoe Print","Comic Sans MS",cursive':mode==="scratch"?'"Comic Sans MS",sans-serif':"Impact,Arial Black,Arial,sans-serif";
      ctx.font=`${mode==="whisper"?"italic":mode==="classic"?"bold":"italic bold"} ${sz}px ${family}`;
      ctx.textAlign="center";ctx.textBaseline="middle";ctx.strokeStyle=e.stroke||"#50352a";
      ctx.lineJoin="round";ctx.lineWidth=mode==="heavy"?6:mode==="outline"?4:mode==="brush"?4:mode==="whisper"?0.8:2.5;
      const lines=String(e.text).split("\n"),lineH=sz*1.05;
      lines.forEach((line,i)=>{const yp=(i-(lines.length-1)/2)*lineH;
        ctx.save();if(mode==="tall")ctx.scale(.79,1.22);
        if(mode==="scratch"){ctx.translate(1,-1);ctx.strokeText(line,0,yp);ctx.translate(-1,1);}
        ctx.strokeText(line,0,yp);
        if(mode!=="outline")ctx.fillText(line,0,yp);
        ctx.restore();
      });
    }else{
      const padX=(e.kind==="speech"||e.kind==="thought")?(hasArt?38:19):17;
      const padY=(e.kind==="speech"||e.kind==="thought")?(hasArt?24:16):12;
      const maxW=Math.max(10,e.w-2*padX),maxH=Math.max(10,e.h-2*padY);
      let sz=num(e.font_size,32,6,300),lines=[];
      for(;sz>=Math.max(8,num(e.font_size,32,6,300)*.35);sz-=1){
        ctx.font=`${sz}px ${e.font==="serif"?"Georgia,serif":e.font==="comic"?'"Comic Sans MS",cursive':e.font==="hand"?'"Segoe Print","Comic Sans MS",cursive':e.font==="impact"?'Impact,Arial,sans-serif':"Arial,sans-serif"}`;
        lines=linesFor(ctx,e.text,maxW);
        if(lines.length*sz*1.22<=maxH&&lines.every(l=>ctx.measureText(l).width<=maxW+1))break;
      }
      ctx.font=`${sz}px ${e.font==="serif"?"Georgia,serif":e.font==="comic"?'"Comic Sans MS",cursive':e.font==="hand"?'"Segoe Print","Comic Sans MS",cursive':e.font==="impact"?'Impact,Arial,sans-serif':"Arial,sans-serif"}`;
      ctx.textAlign=(e.kind==="narration"||e.kind==="caption")?"left":"center";ctx.textBaseline="middle";
      const lineH=sz*1.22,cy=e.y+e.h/2;
      lines.forEach((line,i)=>{const yp=cy+(i-(lines.length-1)/2)*lineH;ctx.fillText(line,(e.kind==="narration"||e.kind==="caption")?e.x+padX:e.x+e.w/2,yp);});
    }
  }
  ctx.restore();
}


function connectionEndpoints(source,target){
  const sp=presetFor(source),tp=presetFor(target);
  if(!sp||!tp)return null;
  const sc=inkContours(source,sp),tc=inkContours(target,tp);
  if(!sc.length||!tc.length)return null;
  const targetCenter={x:target.x+target.w/2,y:target.y+target.h/2};
  const sourceCenter={x:source.x+source.w/2,y:source.y+target.h/2};
  const si=Math.round(nearestContourAnchor(sc,targetCenter)*sc.length)%sc.length;
  const ti=Math.round(nearestContourAnchor(tc,{x:source.x+source.w/2,y:source.y+source.h/2})*tc.length)%tc.length;
  return {start:sc[si],end:tc[ti]};
}
function connectionCurve(start,end,curve=.22){
  const dx=end[0]-start[0],dy=end[1]-start[1],len=Math.max(1,Math.hypot(dx,dy));
  const nx=-dy/len,ny=dx/len;
  const strength=Math.min(92,len*.20)*Math.max(0,Math.min(1,Number(curve??.22)));
  const cx=(start[0]+end[0])/2+nx*strength,cy=(start[1]+end[1])/2+ny*strength;
  const pts=[];
  for(let i=0;i<=20;i++){
    const t=i/20,s=1-t;
    pts.push([s*s*start[0]+2*s*t*cx+t*t*end[0],s*s*start[1]+2*s*t*cy+t*t*end[1]]);
  }
  return pts;
}
function drawConnections(ctx,elements){
  const lookup=new Map(elements.map(e=>[e.id,e]));
  const merged=new Map();
  mergeGroups(elements).forEach((group,i)=>group.forEach(e=>merged.set(e.id,i)));
  for(const element of elements){
    if(element.visible===false||!element.connect_to||!["speech","thought"].includes(element.kind))continue;
    const other=lookup.get(element.connect_to);
    if(merged.has(element.id)&&merged.get(element.id)===merged.get(element.connect_to))continue;
    if(!other||other.visible===false||!["speech","thought"].includes(other.kind)||other.id===element.id)continue;
    const endpoints=connectionEndpoints(element,other); if(!endpoints)continue;
    const points=connectionCurve(endpoints.start,endpoints.end,element.connector_curve??.22);
    const outer=Math.max(6,Number(element.connector_width??18)+(Number(element.stroke_width??2.6)*2));
    const inner=Math.max(3,Number(element.connector_width??18));
    const opacity=num(element.opacity??1,1,0,1),
      fillAlpha=num(element.fill_opacity??presetFor(element)?.defaults?.fill_opacity??1,1,0,1),
      outlineAlpha=num(element.outline_opacity??1,1,0,1);
    if(!opacity||(!fillAlpha&&!outlineAlpha))continue;
    const trace=(c,width,color,alpha)=>{
      c.globalAlpha=alpha;c.lineWidth=width;c.strokeStyle=color;
      c.beginPath();points.forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));c.stroke();
    };
    // Draw the connector offscreen, so cutting out the transparent core
    // never erases the source image or other lettering.
    const pad=Math.ceil(outer)+2;
    const x=Math.floor(Math.min(...points.map(p=>p[0])))-pad,
      y=Math.floor(Math.min(...points.map(p=>p[1])))-pad,
      w=Math.ceil(Math.max(...points.map(p=>p[0])))-x+pad,
      h=Math.ceil(Math.max(...points.map(p=>p[1])))-y+pad;
    if(w<1||h<1||w>6000||h>6000)continue;
    const layer=document.createElement('canvas');layer.width=w;layer.height=h;
    const c=layer.getContext('2d');if(!c)continue;
    c.translate(-x,-y);c.lineCap='round';c.lineJoin='round';
    if(outlineAlpha>0){
      trace(c,outer,element.stroke||'#50352a',outlineAlpha);
      c.globalCompositeOperation='destination-out';trace(c,inner,'#000',1);
      c.globalCompositeOperation='source-over';
    }
    if(fillAlpha>0)trace(c,inner,element.fill||'#f6eedc',fillAlpha);
    ctx.save();ctx.globalAlpha*=opacity;ctx.drawImage(layer,x,y);ctx.restore();
  }
}

function openEditor(node){
  if(currentlyOpen||activeInfo) return;
  currentlyOpen = true;styleOnce();
  const w = getWidget(node,"layout_json");
  if(!w){currentlyOpen=false;window.alert("Lettering widget not found. Restart ComfyUI and reload the node.");return;}
  const modal=document.createElement("div");modal.className="tecl-modal";
  modal.innerHTML=`
    <div class="tecl-shell" role="dialog" aria-modal="true" aria-label="Valhalla Speech Studio">
      <div class="tecl-top">
        <h2>Valhalla Speech Studio</h2>
        <button class="tecl-btn" data-act="undo" title="Ctrl+Z">↶ Undo</button>
        <button class="tecl-btn" data-act="redo" title="Ctrl+Y">↷ Redo</button>
        <button class="tecl-btn" data-act="fit" title="Passend">Fit</button><button class="tecl-btn" data-act="minus">−</button><span class="tecl-zoom">100%</span><button class="tecl-btn" data-act="plus">+</button>
        <button class="tecl-btn" data-act="import">Import JSON</button>
        <button class="tecl-btn" data-act="export">Export JSON</button>
        <span class="tecl-spacer"></span><span class="tecl-state">Bewerkt binnen ComfyUI · geen popup</span>
        <button class="tecl-btn tecl-accent" type="button" data-act="info" title="Usage instructions, license, support and feature requests" aria-label="Info — help and support">ⓘ Info</button>
        <button class="tecl-btn" data-act="cancel">Annuleren</button>
        <button class="tecl-btn tecl-primary" data-act="save">Opslaan in node</button>
      </div>
      <div class="tecl-body">
        <aside class="tecl-left">
          <p class="tecl-paneltitle">Toevoegen <span style="font-size:10px;font-weight:400;text-transform:none;letter-spacing:0">· kies eerst een categorie</span></p>
          <div class="tecl-category-accordion" id="tecl-category-accordion">${categoryAccordionMarkup()}</div>
          <div class="tecl-theme-block">
            <label class="tecl-paneltitle" for="tecl-preset" style="display:block;margin-top:15px">Stijl nieuwe elementen</label>
            <select id="tecl-preset"><option value="empire">Valhalla · Sepia</option><option value="classic">Classic · Zwart-wit</option></select>
          </div>
          <div class="tecl-layers"><p class="tecl-paneltitle">Lagen (achter → voor)</p><div id="tecl-layerlist"></div></div>
          <div class="tecl-actions"><button class="tecl-btn" data-act="duplicate" title="Maakt een zelfstandige kopie met eigen ID (Ctrl+D)">⧉ Kopieer als nieuw</button><button class="tecl-btn tecl-danger" data-act="delete">Verwijder</button></div>
          <div class="tecl-actions" style="margin-top:6px"><button class="tecl-btn" data-act="copy" title="Kopieer het geselecteerde element naar het interne editor-klembord (Ctrl+C)">Kopieer</button><button class="tecl-btn" data-act="paste" title="Plak een zelfstandig nieuw object (Ctrl+V)">Plak als nieuw</button></div>
          <div class="tecl-actions" style="margin-top:6px"><button class="tecl-btn" data-act="back">Naar achter</button><button class="tecl-btn" data-act="front">Naar voor</button></div>
        </aside>
        <div class="tecl-stage"><div class="tecl-hint" id="tecl-hint">Selecteer een speech- of thought-balloon · RECHTSKLIK = nieuwe pijl · ROOD bolletje op ballonrand = aanhechting · GEEL bolletje boven effect = draaien · gekleurd bolletje = pijlpunt · DUBBELKLIK op pijl = knikpunt · scroll = zoom.</div><canvas class="tecl-stagecanvas" id="tecl-canvas" width="1000" height="563"></canvas></div>
        <aside class="tecl-right"><p class="tecl-paneltitle">Eigenschappen</p><div id="tecl-properties"><div class="tecl-empty">Voeg links een element toe of selecteer er een op de afbeelding.</div></div></aside>
      </div>
      <div class="tecl-bottom"><span>De originele afbeelding wordt niet aangepast. · Ctrl+D: kopie · Ctrl+C/V: kopieer/plak</span><span>Wijzigingen worden pas definitief na Opslaan in node én ComfyUI-workflow opslaan.</span><span>Bronpreview laden vereist geen workflow-run; Queue Prompt is alleen nodig voor het uiteindelijke renderresultaat.</span></div>
      <input id="tecl-import-file" type="file" accept=".json,application/json" style="display:none" />
    </div>`;
  document.body.append(modal);
  const $=selector=>modal.querySelector(selector);
  let data=parseLayout(w.value),chosen=null,selectedBend=null,selectedTail=null,history=[],future=[],drag=null,dirty=false;
  let copiedElement=null,pasteCount=0; // Editor-local clipboard; no browser clipboard permissions needed.
  const canvas=$("#tecl-canvas"), ctx=canvas.getContext("2d");
  const source=new Image();let loaded=false,ratio=.5625, yMax=562.5;
  const imageUrl=getPreview(node);
  let displayZoom=1;
  function applyZoom(z){
    displayZoom=Math.max(.18,Math.min(5,z));
    canvas.style.width=`${Math.round(1000*displayZoom)}px`;
    canvas.style.height=`${Math.round(yMax*displayZoom)}px`;
    $(".tecl-zoom").textContent=`${Math.round(displayZoom*100)}%`;
  }
  function fitEditor(){
    const stage=$(".tecl-stage");
    applyZoom(Math.min(1.5,(stage.clientWidth-35)/1000,(stage.clientHeight-58)/yMax));
  }
  if(imageUrl){source.onload=()=>{loaded=true;ratio=source.naturalHeight/source.naturalWidth;yMax=1000*ratio;canvas.height=Math.round(yMax);draw();fitEditor();};source.onerror=()=>{loaded=false;draw();};source.src=imageUrl;}
  const setDirty=()=>{dirty=true;$(".tecl-state").textContent="Niet opgeslagen wijzigingen";};
  function selected(){return data.elements.find(e=>e.id===chosen);}
  function ensureEditableTails(e){
    if(!Array.isArray(e.tail_points)){
      const p=presetFor(e)||{tail:{type:"pointed",width:.085}};
      const tips=tailHandles(e,p),pts=inkContours(e,p);
      const geometry=inkTailAttachments(pts,e,p);
      e.tail_points=tips.map(([x,y],i)=>({x,y,width:Number(e.tail_width??p.tail.width??.085),
        anchor:geometry[i]?.k/pts.length}));
    }
    return e.tail_points;
  }
  function syncLegacyTails(e){
    for(let i=0;i<Math.min(3,e.tail_points?.length||0);i++){
      const x=i===0?"tail_x":`tail${i+1}_x`,y=i===0?"tail_y":`tail${i+1}_y`;
      e[x]=e.tail_points[i].x;e[y]=e.tail_points[i].y;
    }
  }
  function commitUndo(){history.push(JSON.stringify(data));if(history.length>50)history.shift();future=[];setDirty();}
  function tailGeometry(e){
    const p=presetFor(e)||{tail:{type:"pointed",width:.085}},contour=inkContours(e,p);
    return inkTailAttachments(contour,e,p).map((a,i)=>{
      const bends=e.tail_points?.[i]?.bend_points;
      const origin=e.kind==="thought"?contour[a.k]:[(a.start[0]+a.end[0])/2,(a.start[1]+a.end[1])/2];
      return {...a,centerline:curvedTailCenter(origin,a.tip,Array.isArray(bends)?bends:[])};
    });
  }
  function distanceToSegment(point,a,b){
    const dx=b[0]-a[0],dy=b[1]-a[1];
    const u=Math.max(0,Math.min(1,((point.x-a[0])*dx+(point.y-a[1])*dy)/Math.max(1e-6,dx*dx+dy*dy)));
    return {distance:Math.hypot(point.x-a[0]-dx*u,point.y-a[1]-dy*u),fraction:u};
  }
  function pointInPolygon(point,polygon){
    let inside=false;
    for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
      const a=polygon[i],b=polygon[j];
      if(((a[1]>point.y)!==(b[1]>point.y))&&
        point.x<(b[0]-a[0])*(point.y-a[1])/(b[1]-a[1])+a[0])inside=!inside;
    }
    return inside;
  }
  function findArrow(point,e){
    if(!e||!["speech","thought"].includes(e.kind))return null;
    const candidates=tailGeometry(e);let nearest=null;
    for(let i=0;i<candidates.length;i++){
      const a=candidates[i];let distance=Infinity,t=.5;
      const samples=a.centerline;
      for(let j=1;j<samples.length;j++){
        const close=distanceToSegment(point,samples[j-1].p,samples[j].p);
        if(close.distance<distance){distance=close.distance;
          t=samples[j-1].t+(samples[j].t-samples[j-1].t)*close.fraction;}
      }
      const polygon=[a.start,...a.path];
      const inShape=e.kind==="speech"&&a.kind!=="stem"&&pointInPolygon(point,polygon);
      // The tolerance also lets the user double-click a thin arrow outline.
      if(inShape||distance<=12){
        if(!nearest||distance<nearest.distance)nearest={tailIndex:i,t,distance};
      }
    }
    return nearest;
  }
  function activeBend(e=selected()){
    if(!e||!selectedBend||selectedBend.elementId!==e.id)return null;
    return e.tail_points?.[selectedBend.tailIndex]?.bend_points?.[selectedBend.bendIndex]||null;
  }
  function deleteActiveBend(){
    const e=selected(),bend=activeBend(e);if(!bend)return false;
    commitUndo();e.tail_points[selectedBend.tailIndex].bend_points.splice(selectedBend.bendIndex,1);
    selectedBend=null;refresh();return true;
  }
  function activeTail(e=selected()){
    if(!e||!selectedTail||selectedTail.elementId!==e.id)return null;
    return e.tail_points?.[selectedTail.tailIndex]||null;
  }
  function deleteActiveTail(){
    const e=selected(),tail=activeTail(e);if(!tail)return false;
    ensureEditableTails(e);
    if((e.tail_points?.length||0)<=0)return false;
    commitUndo();
    e.tail_points.splice(selectedTail.tailIndex,1);
    selectedTail=null;selectedBend=null;
    syncLegacyTails(e);
    refresh();
    return true;
  }
  function tailDeleteButtonRect(e=selected()){
    const tail=activeTail(e); if(!tail)return null;
    const x=tail.x+14,y=tail.y-28,w=20,h=20;
    return {x,y,w,h};
  }
  function pointInRect(point,rect){
    return !!rect && point.x>=rect.x && point.x<=rect.x+rect.w && point.y>=rect.y && point.y<=rect.y+rect.h;
  }
  function draw(){
    canvas.width=1000;canvas.height=Math.max(140,Math.round(yMax));
    ctx.clearRect(0,0,1000,yMax);
    if(loaded)ctx.drawImage(source,0,0,1000,yMax);
    else{ctx.fillStyle="#30353a";ctx.fillRect(0,0,1000,yMax);ctx.textAlign="center";ctx.fillStyle="#e6d6be";ctx.font="21px Arial";ctx.fillText("Geen afbeelding geladen",500,yMax/2-12);ctx.font="15px Arial";ctx.fillText("Klik eerst op Laad aangesloten afbeelding bij de node.",500,yMax/2+25);}
    drawConnections(ctx,data.elements);
    drawLetteringScene(ctx,data.elements,draw);
    const e=selected();if(e){ctx.save();ctx.setLineDash([7,4]);ctx.lineWidth=2;ctx.strokeStyle="#26cfe1";
      if(e.kind==="stamp"||e.kind==="sfx"){
        const cx=e.x+e.w/2,cy=e.y+e.h/2;
        ctx.translate(cx,cy);ctx.rotate(rotationAngle(e.rotation)*Math.PI/180);
        ctx.strokeRect(-e.w/2,-e.h/2,e.w,e.h);
        ctx.setLineDash([]);
        ctx.fillStyle="#ffffff";ctx.strokeStyle="#25959b";
        ctx.fillRect(e.w/2-8,e.h/2-8,16,16);ctx.strokeRect(e.w/2-8,e.h/2-8,16,16);
        ctx.beginPath();ctx.moveTo(0,-e.h/2);ctx.lineTo(0,-e.h/2-30);
        ctx.lineWidth=2;ctx.strokeStyle="#26cfe1";ctx.stroke();
        ctx.beginPath();ctx.arc(0,-e.h/2-30,10,0,Math.PI*2);
        ctx.fillStyle="#f6d087";ctx.strokeStyle="#563e28";ctx.lineWidth=2;
        ctx.fill();ctx.stroke();
        // Small rotation glyph. This is an EDITOR control, not a rendered mark.
        ctx.beginPath();ctx.arc(0,-e.h/2-30,5,-Math.PI*.75,Math.PI*.7);
        ctx.strokeStyle="#694a2c";ctx.lineWidth=1.5;ctx.stroke();
        ctx.restore();ctx.save();
      }else{
        ctx.strokeRect(e.x,e.y,e.w,e.h);ctx.setLineDash([]);
        ctx.fillStyle="#ffffff";ctx.strokeStyle="#25959b";ctx.lineWidth=2;
        ctx.fillRect(e.x+e.w-8,e.y+e.h-8,16,16);ctx.strokeRect(e.x+e.w-8,e.y+e.h-8,16,16);
      }
      if(["speech","thought","caption","narration"].includes(e.kind)){
        const tips=tailHandles(e,presetFor(e)||{tail:{type:"pointed"}});
        tips.forEach(([hx,hy],i)=>{
          const active=selectedTail?.elementId===e.id&&selectedTail?.tailIndex===i;
          ctx.beginPath();ctx.fillStyle=i===0?"#49e7a7":i===1?"#40b6ef":"#eabd5c";ctx.strokeStyle=active?"#fff7ce":"#0d352a";ctx.lineWidth=active?3:2;ctx.arc(hx,hy,active?9:8,0,Math.PI*2);ctx.fill();ctx.stroke();
          if(active){
            const btn=tailDeleteButtonRect(e);
            if(btn){
              ctx.save();
              ctx.fillStyle='#fff6ef';ctx.strokeStyle='#d45d57';ctx.lineWidth=2;
              rr(ctx,btn.x,btn.y,btn.w,btn.h,5);ctx.fill();ctx.stroke();
              ctx.strokeStyle='#b63f39';ctx.lineWidth=1.8;
              const bx=btn.x+6,by=btn.y+6;
              ctx.strokeRect(bx,by+3,8,8);
              ctx.beginPath();ctx.moveTo(bx+4,by+1);ctx.lineTo(bx+4,by+3);ctx.moveTo(bx+2,by+3);ctx.lineTo(bx+10,by+3);ctx.moveTo(bx+1,by+1);ctx.lineTo(bx+11,by+1);ctx.stroke();
              ctx.restore();
            }
          }
        });
        // Red outline handles are individual balloon/arrow attachment points.
        // They are drawn from the *actual* ink contour (also for thought clouds).
        // These controls never appear in the rendered/exported comic image.
        if(e.kind==="speech"||e.kind==="thought"){
          const preset=presetFor(e),contour=inkContours(e,preset);
          const geometry=inkTailAttachments(contour,e,preset);
          geometry.forEach((tail)=>{
            const anchor=contour[tail.k];if(!anchor)return;
            ctx.beginPath();ctx.arc(anchor[0],anchor[1],7,0,Math.PI*2);
            ctx.fillStyle="#f06362";ctx.strokeStyle="#fff2d6";ctx.lineWidth=2;
            ctx.fill();ctx.stroke();
            ctx.beginPath();ctx.arc(anchor[0],anchor[1],2,0,Math.PI*2);
            ctx.fillStyle="#592627";ctx.fill();
          });
        }
        e.tail_points?.forEach((tail,ti)=>{
          (tail.bend_points||[]).forEach((bend,bi)=>{
            const active=selectedBend?.elementId===e.id&&selectedBend.tailIndex===ti&&selectedBend.bendIndex===bi;
            ctx.beginPath();ctx.arc(bend.x,bend.y,active?7:6,0,Math.PI*2);
            ctx.fillStyle=active?"#ffe68a":"#ff9d62";ctx.strokeStyle="#744626";
            ctx.lineWidth=active?3:2;ctx.fill();ctx.stroke();
          });
        });
      }
      ctx.restore();}
  }
  function refreshList(){
    const holder=$("#tecl-layerlist");holder.replaceChildren();
    for(let i=data.elements.length-1;i>=0;i--){const e=data.elements[i];const button=document.createElement("button");button.className=`tecl-layer${e.id===chosen?' active':''}`;button.type="button";
      const flag=document.createElement("span");flag.style.flex="0 0 16px";flag.textContent=e.kind==="stamp"?"✶":e.kind==="sfx"?"✦":e.kind==="narration"?"▭":"◉";
      const title=document.createElement("span");title.textContent=`${e.kind}: ${(e.text||"").replaceAll("\n"," ").slice(0,38)}`;
      button.append(flag,title);button.onclick=()=>{chosen=e.id;selectedBend=null;refresh();};holder.append(button);}
    if(!data.elements.length)holder.innerHTML='<div class="tecl-empty">Nog geen lettering.</div>';
  }
  function properties(){
    const target=$("#tecl-properties");target.replaceChildren();const e=selected();
    if(!e){target.innerHTML='<div class="tecl-empty">Selecteer een ballon, tekst of narrator bar om deze te bewerken.</div>';return;}
    const field=(label,key,typ="text",opts={})=>{
      const wrap=document.createElement("div");const name=document.createElement("label");name.textContent=label;wrap.append(name);
      let input=typ==="textarea"?document.createElement("textarea"):typ==="select"?document.createElement("select"):document.createElement("input");
      if(typ==="select"){for(const [value,caption] of opts.options||[]){const option=document.createElement("option");option.value=value;option.textContent=caption;input.append(option);}}
      else if(typ!=="textarea")input.type=typ;
      if(opts.min!=null)input.min=opts.min;if(opts.max!=null)input.max=opts.max;if(opts.step!=null)input.step=opts.step;
      const owner=opts.owner||e;
      input.value=owner[key]??opts.defaultValue??"";
      input.dataset.teclField=key;
      const valueNote=(key==="fill_opacity"||key==="outline_opacity"||key==="opacity")?document.createElement("small"):null;
      if(valueNote){valueNote.style.cssText="display:inline-block;margin:4px 0 0;color:#b7c8d3;font-variant-numeric:tabular-nums";valueNote.textContent=`${Math.round(Number(input.value)*100)}%`;}
      let committed=false;
      const ensure=()=>{if(!committed){commitUndo();committed=true;}};
      input.oninput=()=>{ensure();
        if(key==="preset_id"){
          const preset=VECTOR_BY_ID.get(input.value);
          if(preset)applyNewPresetStyle(e,preset);
          requestAnimationFrame(()=>{if(modal.isConnected)properties();});
        }else owner[key]=typ==="number"||typ==="range"?Number(input.value):input.value;
        if(key==="rotation"){
          for(const peer of target.querySelectorAll('[data-tecl-field="rotation"]')){
            if(peer!==input)peer.value=String(e.rotation??0);
          }
        }
        if(valueNote)valueNote.textContent=`${Math.round(Number(input.value)*100)}%`;
        draw();refreshList();};
      input.onchange=()=>{committed=false;draw();};
      wrap.append(input);if(valueNote)wrap.append(valueNote);return wrap;};
    const append=(...els)=>els.forEach(el=>target.append(el));
    if(e.kind==="speech"||e.kind==="thought"){
      const quick=document.createElement("div");quick.className="tecl-merge-controls";
      const button=document.createElement("button");button.type="button";button.className="tecl-btn tecl-accent";
      button.textContent="⧉ Kopieer als nieuwe balloon";
      button.title="Kopieert tekst, stijl, alle pijlen en knikpunten naar een onafhankelijk object";
      button.onclick=()=>actions("duplicate");quick.append(button);
      const note=document.createElement("small");note.textContent="De kopie staat rechts/onder, is meteen geselecteerd en is onafhankelijk te bewerken (Ctrl+D).";
      quick.append(note);append(quick);
    }
    if(e.kind!=="stamp")append(field("Tekst", "text", "textarea"));
    if(["speech","thought","narration","caption"].includes(e.kind))append(field("Spreker / Character ID (optioneel)","speaker"));
    if(e.kind!=="stamp")append(field("Lettertype","font","select",{options:[["serif","Serif / European"],["sans","Sans"],["comic","Comic"],["hand","Handgeschreven / Segoe Print"],["impact","Impact / SFX"]]}));
    if(e.kind!=="stamp")append(field("Lettergrootte", "font_size","number",{min:6,max:300,step:1}));
    if(e.kind==="sfx")append(field("Lettering SFX-stijl", "sfx_style", "select", {options:[["classic","Classic (v2 compatibel)"],["brush","Brush Scream"],["tall","Tall Shout"],["outline","Outline Cry"],["scratch","Scratchy Yell"],["whisper","Rose Whisper"],["heavy","Heavy Impact"]]}));
    if(["speech","thought","narration","caption"].includes(e.kind)){
      const type=e.kind==="narration"?"caption":e.kind;
      const options=[...VECTOR_BY_ID.values()].filter(p=>p.kind===type).map(p=>[p.id,p.label]);
      if(options.length)append(field("Vectorstijl · Library v2", "preset_id", "select", {options}));
      const p=presetFor(e);
      if(e.kind==="thought")append(field("Gedachte-cirkels (1-8)","trail_count","number",{min:1,max:8,step:1,defaultValue:p?.tail?.count??3}));
      if(e.kind==="speech"||e.kind==="caption"||e.kind==="narration"){
        if(p?.tail?.type!=="none")append(field("Staartbreedte (0.01-0.20)","tail_width","number",{min:.01,max:.2,step:.01,defaultValue:p?.tail?.width??.085}));
      }
      if(e.kind==="speech"||e.kind==="thought")append(field("Bobbels / punten", "lobes", "number", {min:3,max:36,step:1,defaultValue:p?.shape?.lobes??8}));
      if(e.kind==="speech"||e.kind==="thought")append(field("Vormvariatie (0-0.45)","amplitude","number",{min:0,max:.45,step:.01,defaultValue:p?.shape?.amplitude??.05}));
      if(e.kind==="speech"||e.kind==="thought"){
        // Visual merge is different from the old connecting strip: overlapping
        // contours become one silhouette, while both text objects stay editable.
        const group=mergeGroups(data.elements).find(members=>members.some(member=>member.id===e.id));
        const candidates=data.elements.filter(other=>other.id!==e.id&&other.visible!==false&&
          ["speech","thought"].includes(other.kind)&&balloonsOverlap(e,other)&&
          !group?.some(member=>member.id===other.id));
        const section=document.createElement('div');section.className='tecl-merge-controls';
        const title=document.createElement('strong');title.textContent='Merge Balloons';section.append(title);
        const explanation=document.createElement('small');explanation.textContent=group
          ? `Samengevoegd: ${group.length} ballonnen · tekst en pijlen blijven los; vulling volgt de eerste ballon; contoureigenschappen blijven per ballon instelbaar.`
          : 'Sleep twee ballonnen over elkaar. Kies daarna met welke je de contour wilt samenvoegen.';
        section.append(explanation);
        if(candidates.length){
          const selector=document.createElement('select');selector.setAttribute('aria-label','Overlappende balloon kiezen');
          for(const other of candidates){const option=document.createElement('option');
            option.value=other.id;option.textContent=`${other.kind}: ${String(other.text||'').slice(0,32)}`;
            selector.append(option);}
          const merge=document.createElement('button');merge.type='button';merge.className='tecl-btn tecl-accent';
          merge.textContent='⛓ Merge geselecteerde ballonnen';
          merge.onclick=()=>{const other=data.elements.find(item=>item.id===selector.value);
            if(!other||!balloonsOverlap(e,other))return;
            commitUndo();e.merge_with=other.id;
            if(e.connect_to===other.id)delete e.connect_to;
            if(other.connect_to===e.id)delete other.connect_to;
            refresh();};
          section.append(selector,merge);
        }else if(!group){const note=document.createElement('small');note.textContent='Geen overlappende speech/thought-balloon gevonden.';section.append(note);}
        if(group){const split=document.createElement('button');split.type='button';split.className='tecl-btn';
          split.textContent='↶ Unmerge groep';
          split.onclick=()=>{commitUndo();for(const member of group)delete member.merge_with;refresh();};
          section.append(split);
        }
        append(section);
      }
      if(e.kind==="speech"||e.kind==="thought"){
        const targets=[["","Geen gekoppelde balloon"], ...data.elements
          .filter(o=>o.id!==e.id&&["speech","thought"].includes(o.kind))
          .map(o=>[o.id,`${o.kind}: ${String(o.text||"").replaceAll("\n"," ").slice(0,28)||o.id}`])];
        append(field("Connected balloon →", "connect_to", "select", {options:targets}));
        if(e.connect_to){
          append(field("Verbinder breedte", "connector_width", "number", {min:4,max:60,step:1,defaultValue:18}));
          append(field("Verbinder kromming", "connector_curve", "range", {min:0,max:1,step:.05,defaultValue:.22}));
        }
      }
    }
    if(e.kind==="sfx"||e.kind==="stamp"){
      append(field("Rotatie (graden)","rotation","number",{min:-180,max:180,step:1}));
      append(field("Draai effect (-180° tot +180°)","rotation","range",{min:-180,max:180,step:1,defaultValue:0}));
      const quick=document.createElement("div");quick.className="tecl-quick";
      for(const [label,angle] of [["−90°",-90],["0°",0],["+90°",90],["180°",180]]){
        const button=document.createElement("button");button.type="button";button.className="tecl-btn";
        button.style.cssText="padding:5px 8px;font-size:11px";button.textContent=label;
        button.onclick=()=>{commitUndo();e.rotation=rotationAngle(angle);properties();draw();};
        quick.append(button);
      }
      append(quick);
    }
    const opacityQuick=(owner,key,zeroLabel)=>{
      const row=document.createElement("div");row.className="tecl-quick";
      for(const [label,value] of [[zeroLabel,0],["25%",.25],["50%",.5],["Vol",1]]){
        const button=document.createElement("button");button.className="tecl-btn";button.style.cssText="padding:5px 7px;font-size:11px";
        button.textContent=label;button.type="button";button.onclick=()=>{commitUndo();owner[key]=value;properties();draw();};row.append(button);
      }
      return row;
    };
    append(field("Tekstkleur", "color","color"));
    if(e.kind!=="sfx"&&e.kind!=="stamp"){
      append(field("Vulling · kleur", "fill","color"));
      const group=mergeGroups(data.elements).find(members=>members.some(member=>member.id===e.id));
      // A merged silhouette has one shared fill, while every member keeps
      // its own outline. Editing its fill on ANY selected member works.
      const fillOwner=group?.[0]||e;
      append(field(group?"Vulling groep · dekking":"Vulling dekking","fill_opacity","range",{min:0,max:1,step:.05,defaultValue:presetFor(fillOwner)?.defaults?.fill_opacity??1,owner:fillOwner}));
      append(opacityQuick(fillOwner,"fill_opacity","Geen vulling"));
    }
    append(field("Contour", "stroke","color"),field("Lijndikte", "stroke_width","number",{min:0,max:40,step:.5}));
    if(["speech","thought","caption","narration"].includes(e.kind)){
      append(field("Contour dekking","outline_opacity","range",{min:0,max:1,step:.05,defaultValue:1}));
      append(opacityQuick(e,"outline_opacity","Geen contour"));
      append(field("Contouropmaak","outline_style","select",{options:[["preset","Volg vectorstijl"],["solid","Vaste lijn"],["dashed","Stippellijn"],["broken","Onderbroken lijn"]],defaultValue:e.outline_style||'preset'}));
    }
    append(field("Hele element dekking (inclusief contour en tekst)","opacity","range",{min:0,max:1,step:.05}));
    if(["speech","thought","caption","narration"].includes(e.kind)){
      const ink=presetFor(e);
      append(field("Inktstijl","ink_style","select",{defaultValue:ink?.shape?.ink_style||"clean",options:[["clean","Schoon / geometrisch"],["quill","Verenpen (variabele lijn)"],["hand_ink","Handgetekende inkt"],["brush","Zware penseelinkt"],["fine","Fijn / subtiel"],["scratch","Gekrast / nerveus"],["broken","Onderbroken rand"]]}));
      append(field("Contour-onregelmatigheid","ink_roughness","range",{min:0,max:1,step:.05,defaultValue:ink?.shape?.ink_roughness??.1}));
      if(e.kind!=="thought" && ink?.tail?.type!=="none")append(field("Staart: natuurlijke kromming", "tail_curve", "range",{min:0,max:1,step:.05,defaultValue:ink?.tail?.curve??.4}));
    }
    const grid=document.createElement("div");grid.className="tecl-pair";
    grid.append(field("X", "x","number",{step:1}),field("Y", "y","number",{step:1}),field("Breedte", "w","number",{min:20,step:1}),field("Hoogte", "h","number",{min:20,step:1}));
    append(grid);
    if((e.kind==="caption"||e.kind==="narration")&&presetFor(e)?.tail?.type!=="none"){
      const tail=document.createElement("div");tail.className="tecl-pair";
      tail.append(field("Staart X","tail_x","number",{step:1}),field("Staart Y","tail_y","number",{step:1}));append(tail);
    }
    if(e.kind==="speech"||e.kind==="thought"){
      const tips=tailHandles(e,presetFor(e)||{tail:{type:"pointed",width:.085}});
      const label=document.createElement("div");label.className="tecl-paneltitle";
      label.textContent=`Pijlen: ${tips.length} · rood bolletje op balloonrand = aanhechting · rechtermuisklik = pijl · dubbelklik = knikpunt`;append(label);
      if(activeTail(e)){
        const tailTools=document.createElement('div');tailTools.className='tecl-actions';
        const kill=document.createElement('button');kill.type='button';kill.className='tecl-btn tecl-danger';kill.textContent='🗑 Verwijder geselecteerde pijl';
        kill.onclick=()=>deleteActiveTail();
        tailTools.append(kill);append(tailTools);
      }
      tips.forEach(([x,y],idx)=>{
        const wrap=document.createElement("div");wrap.className="tecl-pair";
        for(const [coord,value] of [["X",x],["Y",y]]){
          const label=document.createElement("label");label.textContent=`Pijl ${idx+1} ${coord}`;
          const input=document.createElement("input");input.type="number";input.step=1;input.value=String(Math.round(value));
          input.onchange=()=>{
            if(!Number.isFinite(Number(input.value)))return;
            commitUndo();ensureEditableTails(e);e.tail_points[idx][coord.toLowerCase()]=Number(input.value);
            syncLegacyTails(e);refresh();
          };label.append(input);wrap.append(label);
        }append(wrap);
      });
      const bend=activeBend(e);
      if(bend){
        const tools=document.createElement("div");tools.className="tecl-pair";
        const label=document.createElement("span");label.textContent=`Knikpunt ${selectedBend.bendIndex+1} op pijl ${selectedBend.tailIndex+1} — (${Math.round(bend.x)}, ${Math.round(bend.y)})`;
        const remove=document.createElement("button");remove.type="button";
        remove.textContent="✕ Verwijder geselecteerd knikpunt";
        remove.title="Verwijder alleen dit knikpunt (ook: Delete / Backspace)";
        remove.onclick=deleteActiveBend;tools.append(label,remove);append(tools);
      }
    }
  }
  function refresh(){draw();refreshList();properties();}
  function add(kind){commitUndo();const e=fresh(kind,yMax,$("#tecl-preset").value);data.elements.push(e);chosen=e.id;selectedBend=null;refresh();}
  // Categories are galleries; only selecting a style creates an element.
  function applyNewPresetStyle(item,preset){
    const previous= item.preset_id;
    item.preset_id=preset.id;
    delete item.asset_id;
    if(previous!==preset.id){
      delete item.lobes;delete item.amplitude;delete item.tail_width;delete item.trail_count;
      item.fill_opacity=preset.defaults.fill_opacity??1;
      item.ink_style=preset.defaults.ink_style??'clean';
      item.ink_roughness=preset.defaults.ink_roughness??.12;
      item.tail_curve=preset.defaults.tail_curve??.4;
      if(preset.kind==="sfx"){
        item.sfx_style=preset.defaults.sfx_style;item.color=preset.defaults.color;item.stroke=preset.defaults.stroke;
        item.font_size=preset.defaults.font_size;item.rotation=preset.defaults.rotation;
      }
      // Keep center and approximate area, but change the aspect ratio (Round, Wide, Tall).
      const cx=item.x+item.w/2,cy=item.y+item.h/2;
      const area=Math.max(1600,item.w*item.h),ratio=preset.defaults.w/preset.defaults.h;
      const newW=Math.sqrt(area*ratio),newH=area/newW;
      item.w=Math.round(newW);item.h=Math.round(newH);
      item.x=Math.round(cx-item.w/2);item.y=Math.round(cy-item.h/2);
    }
    if(preset.tail.type==="dual"||preset.tail.type==="triple"){
      item.tail2_x??=item.x+item.w*.28;item.tail2_y??=item.y+item.h+65;
      if(preset.tail.type==="triple"){
        item.tail3_x??=item.x+item.w*.55;item.tail3_y??=item.y+item.h+92;
      }
    }
  }
  function addPreset(preset, category=preset.kind){
    commitUndo();const current=selected();
    const targetKind=category==="narration"?"narration":preset.kind;
    const comparable=current&&current.kind===targetKind;
    if(comparable){
      applyNewPresetStyle(current,preset);
    }else{
      const e=fresh(targetKind,yMax,$("#tecl-preset").value);
      e.preset_id=preset.id;
      if($("#tecl-preset").value==="empire"){
        e.fill=preset.defaults.fill;e.stroke=preset.defaults.stroke;e.color=preset.defaults.color;
      }
      e.w=preset.defaults.w;e.h=preset.defaults.h;
      e.font_size=preset.defaults.font_size;e.opacity=preset.defaults.opacity;
      e.stroke_width=preset.defaults.stroke_width;
      e.fill_opacity=preset.defaults.fill_opacity??1;
      e.ink_style=preset.defaults.ink_style??'clean';
      e.ink_roughness=preset.defaults.ink_roughness??.12;
      e.tail_curve=preset.defaults.tail_curve??.4;
      if(preset.kind==="sfx"){
        e.sfx_style=preset.defaults.sfx_style;e.color=preset.defaults.color;
        e.stroke=preset.defaults.stroke;e.rotation=preset.defaults.rotation;
        e.text="AAH!";
      }
      e.tail_x=preset.tail.type==="offscreen"?e.x+e.w+140:e.x+e.w*.72;
      e.tail_y=e.y+e.h+62;
      e.tail2_x=e.x+e.w*.27;e.tail2_y=e.y+e.h+69;
      e.tail3_x=e.x+e.w*.51;e.tail3_y=e.y+e.h+93;
      if(targetKind==="caption")e.text="Later that evening...";
      else if(targetKind==="narration")e.text="Narration goes here.";
      else if(preset.kind==="thought")e.text="I wonder...";
      else e.text="Your dialogue";
      data.elements.push(e);chosen=e.id;selectedBend=null;
    }
    refresh();
  }
  function addArt(asset){
    commitUndo();const e=fresh("stamp",yMax,$("#tecl-preset").value);
    e.asset_id=asset.id;e.text="";e.color=["sfx","motion","emotion","effects","symbols"].includes(asset.category)?"#50352a":"#372b25";
    e.w=asset.category==="symbols"?95:asset.category==="emotion"?120:asset.category==="motion"?240:185;
    e.h=Math.round(Math.min(260,Math.max(40,e.w/Math.max(.2,asset.aspect))));
    e.x=asset.category==="symbols"?680:asset.category==="emotion"?700:590;
    data.elements.push(e);chosen=e.id;selectedBend=null;refresh();
  }
  // One in-flow category panel open at a time. Buttons do not call addPreset/addArt;
  // only clicking a preview tile changes the panel's lettering elements.
  let expandedCategory=null;
  const accordion=$("#tecl-category-accordion");
  function categoryEntries(category,filter=""){
    const config=LIBRARY_CATEGORIES.find(item=>item.id===category);
    if(!config)return [];
    const words=filter.trim().toLowerCase();
    if(config.kind){
      return [...VECTOR_BY_ID.values()]
        .filter(p=>p.kind===config.kind&&(!words||`${p.label} ${p.id} ${p.recommended_usage||""} ${p.group||""}`.toLowerCase().includes(words)));
    }
    return ASSETS.filter(a=>a.category===category&&(!words||`${a.label} ${a.id}`.toLowerCase().includes(words)));
  }
  function renderGallery(category=expandedCategory){
    if(!category)return;
    const panel=accordion.querySelector(`[data-category="${category}"]`);
    const gallery=panel?.querySelector("[data-category-gallery]");
    const search=panel?.querySelector("[data-category-search]");
    if(!gallery||!search)return;
    gallery.replaceChildren();
    const entries=categoryEntries(category,search.value);
    const config=LIBRARY_CATEGORIES.find(item=>item.id===category);
    if(config?.kind){
      for(const preset of entries){
        const button=document.createElement("button");button.className="tecl-art";button.type="button";
        button.title=`${preset.label} — ${preset.recommended_usage||""} · klik om te plaatsen/toe te passen`;
        const view=document.createElement("canvas");view.width=160;view.height=100;
        const c=view.getContext("2d");
        const aspect=preset.defaults.w/preset.defaults.h;
        const sw=Math.min(127,Math.sqrt(120*65*aspect)),sh=Math.min(73,sw/aspect);
        const sample={...fresh(preset.kind,yMax,"empire"),kind:preset.kind,preset_id:preset.id,
          x:(160-sw)/2,y:9,w:sw,h:sh,tail_x:117,tail_y:92,
          tail2_x:42,tail2_y:92,tail3_x:77,tail3_y:96,
          fill_opacity:preset.defaults.fill_opacity??1,ink_style:preset.defaults.ink_style??'clean',
          ink_roughness:preset.defaults.ink_roughness??.12,tail_curve:preset.defaults.tail_curve??.4};
        c.fillStyle=preset.defaults.fill;c.strokeStyle=preset.defaults.stroke;c.lineWidth=2;
        if(preset.kind==="sfx"){
          c.save();c.fillStyle=preset.defaults.color;c.strokeStyle=preset.defaults.stroke;
          c.textAlign="center";c.textBaseline="middle";c.font="italic bold 24px Georgia,serif";
          c.lineWidth=preset.defaults.sfx_style==="heavy"?5:2;
          c.strokeText("AAH!",80,50);if(preset.defaults.sfx_style!=="outline")c.fillText("AAH!",80,50);
          c.restore();
        }else renderInkPreset(c,sample,preset);
        const caption=document.createElement("span");caption.textContent=preset.label;
        button.append(view,caption);button.onclick=()=>addPreset(preset,category);gallery.append(button);
      }
    }else{
      for(const asset of entries){
        const button=document.createElement("button");button.className="tecl-art";button.title=asset.label;button.type="button";
        const image=document.createElement("img");image.loading="lazy";image.src=assetUrl(asset);image.alt=asset.label;
        const caption=document.createElement("span");caption.textContent=asset.label;
        button.append(image,caption);button.onclick=()=>addArt(asset);gallery.append(button);
      }
    }
    if(!entries.length){const msg=document.createElement("div");msg.className="tecl-empty";
      msg.textContent="Geen stijlen gevonden. Probeer een andere zoekterm.";gallery.append(msg);}
  }
  function toggleCategory(category){
    const next=expandedCategory===category?null:category;
    expandedCategory=next;
    accordion.querySelectorAll("[data-category]").forEach(section=>{
      const isOpen=section.dataset.category===next;
      section.classList.toggle("is-open",isOpen);
      const button=section.querySelector("[data-category-toggle]");
      button.setAttribute("aria-expanded",String(isOpen));
      section.querySelector(".tecl-category-content").hidden=!isOpen;
    });
    if(next)renderGallery(next);
  }
  accordion.querySelectorAll("[data-category-toggle]").forEach(button=>
    button.addEventListener("click",()=>toggleCategory(button.dataset.categoryToggle)));
  accordion.querySelectorAll("[data-category-search]").forEach(input=>
    input.addEventListener("input",()=>renderGallery(input.dataset.categorySearch)));
  Promise.all([ensureAssets(),ensureVectorLibrary()]).then(()=>{
    if(!modal.isConnected)return;
    data.elements.forEach(e=>upgradeElement(e,VECTOR_BY_ID));
    data.version=2;data.library=`${DISPLAY_NAME} v${STUDIO_VERSION}`;
    refresh();renderGallery();
  });
  function actions(action){
    const i=data.elements.findIndex(e=>e.id===chosen);
    if(action==="info"){showSpeechStudioInfo(modal.querySelector('[data-act="info"]'));return;}
    if(action==="fit"){fitEditor();return;}
    if(action==="plus"){applyZoom(displayZoom*1.2);return;}
    if(action==="minus"){applyZoom(displayZoom/1.2);return;}
    if(action==="undo"){if(history.length){future.push(JSON.stringify(data));data=JSON.parse(history.pop());if(!data.elements.some(e=>e.id===chosen))chosen=null;selectedBend=null;selectedTail=null;setDirty();refresh();}return;}
    if(action==="redo"){if(future.length){history.push(JSON.stringify(data));data=JSON.parse(future.pop());if(!data.elements.some(e=>e.id===chosen))chosen=null;selectedBend=null;selectedTail=null;setDirty();refresh();}return;}
    if(action==="copy"&&i>=0){
      copiedElement=structuredClone(data.elements[i]);pasteCount=0;
      // Copy is read-only; preserve undo history and current panel layout.
      $(".tecl-state").textContent="Gekopieerd · Ctrl+V om als nieuw object te plakken";
      return;
    }
    if(action==="paste"&&copiedElement){
      if(data.elements.length>=150){window.alert("Maximaal 150 letteringobjecten per panel.");return;}
      const shift=32*(1+pasteCount%8);
      const obj=cloneLetteringElement(copiedElement,fresh("speech",yMax,"empire").id,shift,shift);
      commitUndo();data.elements.push(obj);
      pasteCount++;
      chosen=obj.id;selectedBend=null;selectedTail=null;refresh();return;
    }
    if(action==="duplicate"&&i>=0){
      if(data.elements.length>=150){window.alert("Maximaal 150 letteringobjecten per panel.");return;}
      const obj=cloneLetteringElement(data.elements[i],fresh("speech",yMax,"empire").id);
      commitUndo();data.elements.push(obj);
      chosen=obj.id;selectedBend=null;selectedTail=null;refresh();return;
    }
    if(action==="delete"&&i>=0){
      if(deleteActiveBend())return;
      if(deleteActiveTail())return;
      commitUndo();const removed=data.elements[i]?.id;data.elements.splice(i,1);data.elements.forEach(el=>{if(el.connect_to===removed)delete el.connect_to;if(el.merge_with===removed)delete el.merge_with;});chosen=null;selectedBend=null;selectedTail=null;refresh();return;
    }
    if(action==="front"&&i>=0&&i<data.elements.length-1){commitUndo();data.elements.push(data.elements.splice(i,1)[0]);refresh();return;}
    if(action==="back"&&i>0){commitUndo();data.elements.unshift(data.elements.splice(i,1)[0]);refresh();return;}
    if(action==="import"){$("#tecl-import-file").click();return;}
    if(action==="export"){
      const contents=JSON.stringify(data,null,2),blob=new Blob([contents],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");
      a.href=url;a.download="Valhalla_Speech_Studio_layout.json";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);return;
    }
    if(action==="save"){
      data.version=2;data.library=`${DISPLAY_NAME} v${STUDIO_VERSION}`;
      w.value=JSON.stringify(data);
      w.callback?.(w.value);
      node.properties ||= {};node.properties.tecl_layout_version=1;
      invalidateNodeComposite(node);
      prepareNodePreviewAssets(node);
      node.graph?.change?.();node.setDirtyCanvas?.(true,true);app.graph?.setDirtyCanvas?.(true,true);
      dirty=false;close();return;
    }
    if(action==="cancel"){if(!dirty||window.confirm("Wijzigingen weggooien?"))close();}
  }
  modal.querySelectorAll("[data-act]").forEach(b=>b.addEventListener("click",()=>actions(b.dataset.act)));
  $("#tecl-import-file").onchange=async evt=>{
    const file=evt.target.files?.[0];if(!file)return;
    try{const text=await file.text();const parsed=parseLayout(text);if(!parsed.elements.length&&!JSON.parse(text)?.elements)throw new Error("Ongeldig layoutbestand");commitUndo();data=parsed;chosen=null;selectedBend=null;refresh();}
    catch(err){window.alert("Kon layout niet openen: "+err.message);}
    evt.target.value="";
  };
  canvas.addEventListener("wheel",evt=>{
    if(!modal.isConnected)return;
    evt.preventDefault();evt.stopPropagation();
    const before=canvas.getBoundingClientRect();
    const stage=$(".tecl-stage");
    const clientX=evt.clientX,clientY=evt.clientY;
    const ux=(clientX-before.left)/before.width,uy=(clientY-before.top)/before.height;
    applyZoom(displayZoom*(evt.deltaY<0?1.13:1/1.13));
    const after=canvas.getBoundingClientRect();
    stage.scrollLeft+=(after.left+ux*after.width)-clientX;
    stage.scrollTop+=(after.top+uy*after.height)-clientY;
  },{passive:false});
  function mousePosition(evt){const r=canvas.getBoundingClientRect();return {x:(evt.clientX-r.left)*canvas.width/r.width,y:(evt.clientY-r.top)*canvas.height/r.height};}
  function hitElement(p){
    for(let i=data.elements.length-1;i>=0;i--){const e=data.elements[i];if(e.visible===false)continue;
      if(e.kind==="stamp"||e.kind==="sfx"){
        if(pointInRotatedElement(p,e,5))return e;
      }else if(p.x>=e.x-5&&p.x<=e.x+e.w+5&&p.y>=e.y-5&&p.y<=e.y+e.h+5)return e;}
    return null;
  }
  // Right-click anywhere on the panel creates an independent, editable tail
  // on the SELECTED balloon (not on the object under the mouse pointer).
  // No default browser context menu should obscure the clicked position.
  canvas.addEventListener("contextmenu",evt=>{
    const e=selected();
    if(!e||!["speech","thought"].includes(e.kind))return;
    evt.preventDefault();evt.stopPropagation();
    const point=mousePosition(evt);
    const current=tailHandles(e,presetFor(e)||{tail:{type:"pointed"}});
    if(current.length>=32){window.alert("Maximaal 32 pijlen per balloon.");return;}
    commitUndo();
    const tails=ensureEditableTails(e);
    const p=presetFor(e)||{tail:{type:"pointed",width:.085}};
    const contour=inkContours(e,p);
    const attachment=inkTailAttachments(contour,{...e,tail_points:[{x:point.x,y:point.y}]},p)[0];
    tails.push({x:Math.round(point.x),y:Math.round(point.y),
      width:Number(e.tail_width??p.tail.width??.085),anchor:attachment.k/contour.length});
    syncLegacyTails(e);selectedBend=null;refresh();
  });
  // Double-click on an existing speech arrow / thought trail to insert a
  // freely draggable bend. A bend changes the path, not the arrow's width.
  canvas.addEventListener("dblclick",evt=>{
    const e=selected();if(!e||!["speech","thought"].includes(e.kind))return;
    const point=mousePosition(evt),hit=findArrow(point,e);
    if(!hit)return;
    const old=e.tail_points?.[hit.tailIndex]?.bend_points||[];
    if(old.length>=24){window.alert("Maximaal 24 knikpunten per pijl.");return;}
    const t=Math.max(.035,Math.min(.965,hit.t));
    if(old.some(b=>Math.abs(b.t-t)<.022))return;
    evt.preventDefault();evt.stopPropagation();commitUndo();
    const tails=ensureEditableTails(e),target=tails[hit.tailIndex];
    target.bend_points??=[];
    const bend={x:Math.round(point.x),y:Math.round(point.y),t};
    target.bend_points.push(bend);target.bend_points.sort((a,b)=>a.t-b.t);
    selectedBend={elementId:e.id,tailIndex:hit.tailIndex,
      bendIndex:target.bend_points.indexOf(bend)};
    refresh();
  });
  canvas.onpointerdown=evt=>{
    if(evt.button!==0)return;const p=mousePosition(evt),e=selected();
    let mode=null,item=e;
    if(e&&(e.kind==="stamp"||e.kind==="sfx")){
      const grip=rotationGrip(e),corner=rotatedBottomRight(e);
      if(Math.hypot(p.x-grip.x,p.y-grip.y)<18)mode="rotate";
      else if(Math.hypot(p.x-corner.x,p.y-corner.y)<19)mode="resize-rotated";
    }
    if(e){if(["speech","thought","caption","narration"].includes(e.kind)){
        const tailButton=tailDeleteButtonRect(e);
        if(pointInRect(p,tailButton)){ deleteActiveTail(); return; }
        // Anchor handles take precedence when the pointer touches the balloon
        // contour. The two ends and all bends remain independent.
        if(e.kind==="speech"||e.kind==="thought"){
          const preset=presetFor(e),outline=inkContours(e,preset);
          const geometry=inkTailAttachments(outline,e,preset);
          for(let ti=0;ti<geometry.length;ti++){
            const anchor=outline[geometry[ti].k];
            if(anchor&&Math.hypot(p.x-anchor[0],p.y-anchor[1])<15){
              mode=`anchor:${ti}`;selectedTail={elementId:e.id,tailIndex:ti};selectedBend=null;break;
            }
          }
        }
        // Bend handles take precedence over the arrow itself, unless we have
        // clicked an explicit attachment handle.
        for(let ti=0;ti<(e.tail_points?.length||0)&&!mode;ti++){
          const bends=e.tail_points[ti].bend_points||[];
          for(let bi=0;bi<bends.length;bi++){
            if(Math.hypot(p.x-bends[bi].x,p.y-bends[bi].y)<15){
              mode=`bend:${ti}:${bi}`;
              selectedTail={elementId:e.id,tailIndex:ti};
              selectedBend={elementId:e.id,tailIndex:ti,bendIndex:bi};break;
            }
          }
        }
        if(!mode){const tips=tailHandles(e,presetFor(e)||{tail:{type:"pointed"}});
          for(let j=0;j<tips.length;j++)if(Math.hypot(p.x-tips[j][0],p.y-tips[j][1])<16){mode="tail"+j;selectedTail={elementId:e.id,tailIndex:j};selectedBend=null;break;}
        }
      }
      if(!mode&&!["stamp","sfx"].includes(e.kind)&&Math.hypot(p.x-(e.x+e.w),p.y-(e.y+e.h))<20)mode="resize";
      if(!mode&&findArrow(p,e)){
        // Don't deselect the balloon on the first click of a double-click.
        evt.preventDefault();return;
      }
    }
    if(!mode){item=hitElement(p);mode=item?"move":null;}
    if(!item){chosen=null;selectedBend=null;selectedTail=null;refresh();return;}
    if(chosen!==item.id){selectedBend=null;selectedTail=null;}
    if(!mode?.startsWith("bend:"))selectedBend=null;
    chosen=item.id;drag={mode,start:p,base:structuredClone(item),id:item.id,snapshotted:false};canvas.setPointerCapture(evt.pointerId);refresh();
  };
  canvas.onpointermove=evt=>{
    const p=mousePosition(evt);const e=selected();
    if(drag&&e){const dx=p.x-drag.start.x,dy=p.y-drag.start.y,b=drag.base;
      if(!drag.snapshotted){if(Math.abs(dx)+Math.abs(dy)<1.5)return;commitUndo();drag.snapshotted=true;
      }
      if(drag.mode==="move"){
        e.x=Math.round(b.x+dx);e.y=Math.round(b.y+dy);
        if(["speech","thought","caption","narration"].includes(e.kind)){
          if(Array.isArray(b.tail_points)){
            e.tail_points=b.tail_points.map(t=>({...t,x:Math.round(t.x+dx),y:Math.round(t.y+dy),
              bend_points:Array.isArray(t.bend_points)?t.bend_points.map(point=>({...point,
                x:Math.round(point.x+dx),y:Math.round(point.y+dy)})):t.bend_points}));
            syncLegacyTails(e);
          }else{
            for(const [ax,ay] of [["tail_x","tail_y"],["tail2_x","tail2_y"],["tail3_x","tail3_y"]]){
              if(Number.isFinite(b[ax])){e[ax]=Math.round(b[ax]+dx);e[ay]=Math.round(b[ay]+dy);}
            }
          }
        }
      }else if(drag.mode==="resize"){
        e.w=Math.max(35,Math.round(b.w+dx));e.h=Math.max(25,Math.round(b.h+dy));
      }else if(drag.mode==="rotate"){
        const cx=b.x+b.w/2,cy=b.y+b.h/2;
        let angle=rotationAngle((b.rotation||0)+rotationDelta(drag.start,p,cx,cy));
        // Hold Shift for neat 15° increments while dragging.
        if(evt.shiftKey)angle=rotationAngle(Math.round(angle/15)*15);
        e.rotation=Math.round(angle*10)/10;
      }else if(drag.mode==="resize-rotated"){
        // Project the drag vector onto the item's LOCAL axes. Rotation remains
        // unchanged while a selected effect is resized.
        const local=rotateLocal(dx,dy,0,0,-(b.rotation||0));
        e.w=Math.max(24,Math.round(b.w+local.x));
        e.h=Math.max(24,Math.round(b.h+local.y));
      }else if(drag.mode.startsWith("anchor:")){
        const ti=Number(drag.mode.slice("anchor:".length));
        // Convert old layouts in the immutable drag baseline; this creates
        // stable per-arrow anchors without changing their tips or widths.
        if(!Array.isArray(b.tail_points)){
          const preset=presetFor(b)||{tail:{type:"pointed",width:.085}};
          const contour=inkContours(b,preset);
          const originals=tailHandles(b,preset),geometry=inkTailAttachments(contour,b,preset);
          b.tail_points=originals.map(([x,y],i)=>({x,y,
            width:Number(b.tail_width??preset.tail.width??.085),anchor:geometry[i]?.k/contour.length}));
        }
        e.tail_points=structuredClone(b.tail_points);
        const target=e.tail_points[ti];
        if(target){
          const preset=presetFor(e)||{tail:{type:"pointed",width:.085}};
          const contour=inkContours(e,preset);
          target.anchor=nearestContourAnchor(contour,p);
        }
        syncLegacyTails(e);
      }else if(drag.mode.startsWith("bend:")){
        const [,ti,bi]=drag.mode.split(":").map(Number);
        if(Array.isArray(b.tail_points)){
          e.tail_points=structuredClone(b.tail_points);
          const point=e.tail_points[ti]?.bend_points?.[bi];
          if(point){point.x=Math.round(b.tail_points[ti].bend_points[bi].x+dx);
            point.y=Math.round(b.tail_points[ti].bend_points[bi].y+dy);}
        }
      }else if(drag.mode.startsWith("tail")){
        const j=Number(drag.mode.slice(4))||0;
        // Convert the selected balloon to an independent list at drag start.
        // The original coordinates are the immutable drag baseline.
        if(!Array.isArray(b.tail_points)){
          const original=tailHandles(b,presetFor(b)||{tail:{type:"pointed"}});
          const p=presetFor(b)||{tail:{type:"pointed",width:.085}},contour=inkContours(b,p);
          const geometry=inkTailAttachments(contour,b,p);
          b.tail_points=original.map(([x,y],i)=>({x,y,
            width:Number(b.tail_width??p.tail.width??.085),anchor:geometry[i]?.k/contour.length}));
        }
        e.tail_points=b.tail_points.map(t=>({...t}));
        if(e.tail_points[j]){
          e.tail_points[j].x=Math.round(b.tail_points[j].x+dx);
          e.tail_points[j].y=Math.round(b.tail_points[j].y+dy);
        }
        syncLegacyTails(e);
      }
      draw();return;
    }
    const tips=e&&["speech","thought","caption","narration"].includes(e.kind)?tailHandles(e,presetFor(e)||{tail:{type:"pointed"}}):[];
    const nearDelete=pointInRect(p,tailDeleteButtonRect(e));
    const nearBend=e?.tail_points?.some(t=>t.bend_points?.some(b=>Math.hypot(p.x-b.x,p.y-b.y)<15));
    let nearAnchor=false;
    if(e&&["speech","thought"].includes(e.kind)){
      const preset=presetFor(e),contour=inkContours(e,preset);
      nearAnchor=inkTailAttachments(contour,e,preset).some(t=>{
        const anchor=contour[t.k];
        return anchor&&Math.hypot(p.x-anchor[0],p.y-anchor[1])<15;
      });
    }
    const rotatable=e&&(e.kind==="stamp"||e.kind==="sfx");
    const rotate=rotatable&&Math.hypot(p.x-rotationGrip(e).x,p.y-rotationGrip(e).y)<18;
    const effectResize=rotatable&&Math.hypot(p.x-rotatedBottomRight(e).x,p.y-rotatedBottomRight(e).y)<19;
    canvas.style.cursor=rotate?"grab":effectResize?"nwse-resize":nearDelete?"pointer":nearAnchor?"grab":nearBend?"grab":e&&!rotatable&&Math.hypot(p.x-(e.x+e.w),p.y-(e.y+e.h))<20?"nwse-resize":
      tips.some(([x,y])=>Math.hypot(p.x-x,p.y-y)<16)?"crosshair":findArrow(p,e)?"copy":hitElement(p)?"move":"default";
  };
  const endDrag=()=>{if(!drag)return;drag=null;refresh();};canvas.onpointerup=endDrag;canvas.onpointercancel=endDrag;
  function onKeydown(evt){
    if(!modal.isConnected||activeInfo)return;
    if(evt.key==="Escape"){evt.preventDefault();actions("cancel");return;}
    const typing=["INPUT","TEXTAREA","SELECT"].includes(document.activeElement?.tagName);
    if((evt.ctrlKey||evt.metaKey)&&evt.key.toLowerCase()==="z"){evt.preventDefault();actions(evt.shiftKey?"redo":"undo");return;}
    if((evt.ctrlKey||evt.metaKey)&&evt.key.toLowerCase()==="y"){evt.preventDefault();actions("redo");return;}
    if(!typing&&(evt.ctrlKey||evt.metaKey)&&evt.key.toLowerCase()==="d"){
      evt.preventDefault();evt.stopPropagation();actions("duplicate");return;
    }
    if(!typing&&(evt.ctrlKey||evt.metaKey)&&evt.key.toLowerCase()==="c"&&selected()){
      evt.preventDefault();evt.stopPropagation();actions("copy");return;
    }
    if(!typing&&(evt.ctrlKey||evt.metaKey)&&evt.key.toLowerCase()==="v"&&copiedElement){
      evt.preventDefault();evt.stopPropagation();actions("paste");return;
    }
    if(!typing&&(evt.key==="Delete"||evt.key==="Backspace")){evt.preventDefault();actions("delete");}
  }
  document.addEventListener("keydown",onKeydown,true);
  function close(){if(activeInfo?.owner===modal)activeInfo.close(false);document.removeEventListener("keydown",onKeydown,true);modal.remove();currentlyOpen=false;}
  refresh();fitEditor();
}


// The node preview must use exactly the lettering stored in layout_json, not
// merely the original IMAGE thumbnail. The editor and this preview call the same
// drawElement() function; there is no ComfyUI execution or workflow queue here.
function invalidateNodeComposite(node){
  node._teclComposedKey=null;
  node._teclComposedImage=null;
  node.setDirtyCanvas?.(true,true);
  app.graph?.setDirtyCanvas?.(true,true);
}
function prepareNodePreviewAssets(node){
  if(node._teclLibrariesRequested)return;
  node._teclLibrariesRequested=true;
  Promise.all([ensureAssets(),ensureVectorLibrary()]).then(()=>{
    invalidateNodeComposite(node);
  }).catch(error=>console.warn("Valhalla Speech Studio: node preview library",error));
}
function composedNodePreview(node){
  const source=node._teclNodeImage;
  if(!source?.complete||!source.naturalWidth)return null;
  const layout=String(getWidget(node,"layout_json")?.value||"");
  const key=[node._teclPreviewUrl||source.src||"",source.naturalWidth,source.naturalHeight,
    layout,ASSET_REVISION,VECTOR_REVISION].join("|#|");
  if(node._teclComposedKey===key&&node._teclComposedImage)return node._teclComposedImage;
  const data=parseLayout(layout);
  // An empty layout does not allocate a large offscreen canvas.
  if(!data.elements.length){node._teclComposedImage=source;node._teclComposedKey=key;return source;}
  try{
    const canvas=document.createElement("canvas");
    canvas.width=source.naturalWidth;canvas.height=source.naturalHeight;
    const context=canvas.getContext("2d");
    if(!context)throw new Error("Canvas 2D unavailable");
    context.drawImage(source,0,0);
    context.save();
    const scale=source.naturalWidth/1000;
    context.scale(scale,scale);
    // Existing v1/v2 layout items and all stamp assets use editor-compatible shapes.
    drawConnections(context,data.elements);
    drawLetteringScene(context,data.elements,()=>invalidateNodeComposite(node));
    context.restore();
    node._teclComposedImage=canvas;node._teclComposedKey=key;
    return canvas;
  }catch(error){
    console.warn("Valhalla Speech Studio: composed node preview failed",error);
    return source;
  }
}
// ComfyUI's layout system owns both the node boundary and the actual widget
// height. Do not set node.size inside draw(): doing so makes the node border and
// the widget disagree for at least one frame, and breaks manual resizing.
// computeLayoutSize (not computeSize) makes this a *growable* preview widget.
function nodePreviewLayoutSize(node){
  const image=node._teclNodeImage;
  const ratio=image?.naturalWidth && image?.naturalHeight
    ? image.naturalHeight/image.naturalWidth : 9/16;
  const width=Math.max(300,Number(node.size?.[0])||410);
  // A natural aspect-based minimum: widening the node gives its preview room to
  // grow instead of leaving the image stuck at the previous, tiny height.
  const minHeight=Math.max(170,Math.min(600,Math.ceil((width-28)*ratio+42)));
  return {minWidth:300,minHeight};
}
// Image-pan is expressed in *node canvas* pixels, not screen pixels. Clamp it
// against the visible photo so that a 152% zoom can reach both left and right
// edges but can never pan the whole image out of view.
function clampNodePreviewPan(node, box=node._teclBox, image=composedNodePreview(node)){
  const current=node._teclNodePan||{x:0,y:0};
  if(!box||!image){node._teclNodePan={x:0,y:0};return {x:0,y:0,maxX:0,maxY:0};}
  const iw=image.naturalWidth||image.width,ih=image.naturalHeight||image.height;
  if(!(iw>0&&ih>0))return {x:0,y:0,maxX:0,maxY:0};
  const roomW=Math.max(1,box.width-8),roomH=Math.max(1,box.height-28-8);
  const fit=Math.min(roomW/iw,roomH/ih),zoom=node._teclNodeZoom||1;
  const maxX=Math.max(0,(iw*fit*zoom-roomW)/2),maxY=Math.max(0,(ih*fit*zoom-roomH)/2);
  const x=Math.max(-maxX,Math.min(maxX,Number(current.x)||0));
  const y=Math.max(-maxY,Math.min(maxY,Number(current.y)||0));
  node._teclNodePan={x,y};
  return {x,y,maxX,maxY};
}
function previewHitTest(event){
  const graphCanvas=app.canvas?.canvas;
  if(!graphCanvas||event.target!==graphCanvas)return null;
  let p;
  try{p=app.canvas.convertEventToCanvasOffset(event);}catch{return null;}
  if(!p||p.length<2)return null;
  for(const node of [...registeredNodes].reverse()){
    if(node.graph!==app.graph||!node._teclBox||!node.pos)continue;
    const x=p[0]-node.pos[0],y=p[1]-node.pos[1],b=node._teclBox;
    if(x>=b.left&&y>=b.top+28&&x<=b.left+b.width&&y<=b.top+b.height)
      return node;
  }
  return null;
}
function redrawNodePreview(node){
  node.setDirtyCanvas?.(true,true);
  app.graph?.setDirtyCanvas?.(true,true);
}
function imageWidgetDraw(ctx,node,width,y,previewWidget){
  // ComfyUI's LGraphNode.drawWidgets passes NODE_WIDGET_HEIGHT (typically 20)
  // as the fifth draw() argument, EVEN FOR GROWABLE CUSTOM WIDGETS. That is
  // NOT the allocated row height: using it hid the entire image preview.
  // The actual layout height lives on the live widget as computedHeight.
  const nodeWidth=Math.max(0,Number(node.size?.[0])||width);
  const nodeHeight=Math.max(0,Number(node.size?.[1])||0);
  const left=10,top=y+5;
  const measured=Number(previewWidget?.computedHeight);
  const allocatedHeight=Number.isFinite(measured)&&measured>=50
    ? measured : Math.max(0,nodeHeight-y-12);
  // Clamp both axes to the node's true bounds, including during resize frames.
  const boxWidth=Math.max(0,Math.min(width,nodeWidth)-20);
  const boxHeight=Math.max(0,Math.min(allocatedHeight-10,nodeHeight-top-10));
  if(boxWidth<36||boxHeight<42){node._teclBox=null;return;}
  node._teclBox={left,top,width:boxWidth,height:boxHeight};
  ctx.save();
  // Outer clip is deliberately independent of scroll zoom; it also bounds the
  // image while the enclosing node is being dragged/resized.
  ctx.beginPath();ctx.rect(left,top,boxWidth,boxHeight);ctx.clip();
  ctx.fillStyle="#181b21";ctx.fillRect(left,top,boxWidth,boxHeight);
  ctx.strokeStyle="#58616a";ctx.strokeRect(left+0.5,top+0.5,boxWidth-1,boxHeight-1);
  const header=28;
  ctx.fillStyle="#e3d3bb";ctx.font="12px Arial, sans-serif";ctx.textAlign="left";
  ctx.fillText(`Preview · scroll zoom · middenklik slepen · ${Math.round((node._teclNodeZoom||1)*100)}%`,left+9,top+18);
  ctx.beginPath();ctx.rect(left+2,top+header,boxWidth-4,Math.max(0,boxHeight-header-2));ctx.clip();
  const image=composedNodePreview(node);
  if(image){
    const zoom=node._teclNodeZoom||1;
    const iw=image.naturalWidth||image.width,ih=image.naturalHeight||image.height;
    const roomW=Math.max(1,boxWidth-8),roomH=Math.max(1,boxHeight-header-8);
    const fit=Math.min(roomW/iw,roomH/ih);
    const dw=iw*fit*zoom,dh=ih*fit*zoom;
    const pan=clampNodePreviewPan(node,node._teclBox,image);
    const dx=left+(boxWidth-dw)/2+pan.x,dy=top+header+(boxHeight-header-dh)/2+pan.y;
    ctx.drawImage(image,dx,dy,dw,dh);
  }else{
    ctx.fillStyle="#afbac7";ctx.textAlign="center";ctx.font="13px Arial";
    ctx.fillText('Klik "Laad aangesloten afbeelding"',left+boxWidth/2,top+boxHeight/2);
  }
  ctx.restore();
}
function updateNodePreview(node,ref){
  if(!ref?.filename)return;
  const args=new URLSearchParams({filename:ref.filename,type:ref.type||"temp"});
  if(ref.subfolder)args.set("subfolder",ref.subfolder);
  args.set("tecl_cache",String(Date.now()));
  const url=api.apiURL(`/view?${args.toString()}`);
  node._teclPreviewUrl=url;
  node._teclNodePan={x:0,y:0};
  node._teclNodeZoom=1;
  invalidateNodeComposite(node);
  prepareNodePreviewAssets(node);
  const image=new Image();
  node._teclNodeImage=image;
  image.onload=()=>{invalidateNodeComposite(node);node.setDirtyCanvas?.(true,true);app.graph?.setDirtyCanvas?.(true,true);};
  image.onerror=()=>{node._teclNodeImage=null;node.setDirtyCanvas?.(true,true);};
  image.src=url;
}
let wheelReady=false;
function enableNodeWheel(){
  if(wheelReady)return;
  wheelReady=true;
  // Capture before LiteGraph's global canvas-zoom handler; suppress only inside our preview rectangle.
  document.addEventListener("wheel",event=>{
    const node=previewHitTest(event);
    if(!node)return;
    event.preventDefault();event.stopImmediatePropagation();
    node._teclNodeZoom=Math.max(.25,Math.min(10,(node._teclNodeZoom||1)*(event.deltaY<0?1.15:1/1.15)));
    clampNodePreviewPan(node);
    redrawNodePreview(node);
  },{capture:true,passive:false});
  // Intercept middle-button dragging *before* LiteGraph pans the whole workflow.
  // Pointer events cover current ComfyUI; mouse events are the fallback for
  // older frontends and are suppressed while a pointer drag is in progress.
  let drag=null,releaseMouse=false;
  const swallow=event=>{event.preventDefault();event.stopImmediatePropagation();};
  const start=(event,mode)=>{
    if(event.button!==1)return;
    if(drag){swallow(event);return;}
    const node=previewHitTest(event);
    if(!node)return;
    const pan=clampNodePreviewPan(node);
    drag={node,mode,pointerId:event.pointerId,startX:event.clientX,startY:event.clientY,x:pan.x,y:pan.y};
    swallow(event);
  };
  const move=(event,mode)=>{
    if(!drag||drag.mode!==mode)return;
    if(mode==='pointer'&&event.pointerId!==drag.pointerId)return;
    const scale=Math.max(.01,Number(app.canvas?.ds?.scale)||1);
    drag.node._teclNodePan={x:drag.x+(event.clientX-drag.startX)/scale,
      y:drag.y+(event.clientY-drag.startY)/scale};
    clampNodePreviewPan(drag.node);
    redrawNodePreview(drag.node);
    swallow(event);
  };
  const end=(event,mode)=>{
    if(!drag||drag.mode!==mode)return;
    if(mode==='pointer'&&event.pointerId!==drag.pointerId)return;
    drag=null;
    if(mode==='pointer')releaseMouse=true;
    swallow(event);
  };
  document.addEventListener('pointerdown',e=>start(e,'pointer'),{capture:true,passive:false});
  document.addEventListener('pointermove',e=>move(e,'pointer'),{capture:true,passive:false});
  document.addEventListener('pointerup',e=>end(e,'pointer'),{capture:true,passive:false});
  document.addEventListener('pointercancel',e=>end(e,'pointer'),{capture:true,passive:false});
  document.addEventListener('mousedown',e=>start(e,'mouse'),{capture:true,passive:false});
  document.addEventListener('mousemove',e=>{
    if(drag?.mode==='pointer'){swallow(e);return;}
    move(e,'mouse');
  },{capture:true,passive:false});
  document.addEventListener('mouseup',e=>{
    if(releaseMouse&&e.button===1){releaseMouse=false;swallow(e);return;}
    end(e,'mouse');
  },{capture:true,passive:false});
  document.addEventListener('auxclick',e=>{
    if(e.button!==1)return;
    if(previewHitTest(e)){swallow(e);releaseMouse=false;}
  },{capture:true,passive:false});
}

// ComfyUI's native $$canvas-image-preview widget is independent of the
// single editable lettering preview above. It may remain from an older
// graph execution after an upgrade, so remove it from THIS node only.
function removeDuplicateComfyPreview(node){
  if(!node)return;
  const widgets=node.widgets;
  if(Array.isArray(widgets))for(let i=widgets.length-1;i>=0;i--){
    const w=widgets[i];
    if(w?.name!=="$$canvas-image-preview")continue;
    w.onRemove?.();
    widgets.splice(i,1);
  }
  // Clear legacy image display state without touching _teclNodeImage, which
  // is the separate source used by the lettering-composite preview.
  node.imgs=undefined;
  node.images=undefined;
  node.imageIndex=null;
  if(node.previewMediaType==="image")node.previewMediaType=undefined;
}

app.registerExtension({
  name:"Valhalla.SpeechStudio",
  afterConfigureGraph(){
    // Older saved sessions may restore an already-created native preview.
    // Remove that widget after ComfyUI has configured existing graph nodes.
    for(const node of app.graph?._nodes||[]){
      if(node?.comfyClass===CLASS||node?.type===CLASS){
        if(["The Empire | Comic Lettering","The Empire · Comic Lettering","The Empire Comic Lettering"].includes(node.title))node.title=DISPLAY_NAME;
        removeDuplicateComfyPreview(node);
      }
    }
  },
  async beforeRegisterNodeDef(nodeType,nodeData){
    if(nodeData.name!==CLASS)return;
    const originalOnCreated=nodeType.prototype.onNodeCreated;
    nodeType.prototype.onNodeCreated=function(...args){
      const result=originalOnCreated?.apply(this,args);
      const widget=getWidget(this,"layout_json");
      if(widget){widget.hidden=true;widget.serialize=true;widget.type="hidden";widget.computeSize=()=>[0,-4];widget.options ||= {};widget.options.serialize=true;
        if(widget.element)widget.element.style.display="none";if(widget.inputEl)widget.inputEl.style.display="none";}
      this.addWidget("button","✎ Open Speech Studio Editor",null,()=>openEditor(this),{serialize:false});
      this.addWidget("button","↻ Laad aangesloten afbeelding",null,()=>loadAttachedInput(this),{serialize:false});
      const infoWidget=this.addWidget("button",INFO_BUTTON_NAME,null,()=>showSpeechStudioInfo(),{serialize:false});
      if(infoWidget){infoWidget.serialize=false;infoWidget.options ||= {};infoWidget.options.serialize=false;infoWidget.tooltip="Usage instructions, license, support and feature requests";}
      this._teclNodeZoom=1;
      this._teclNodePan={x:0,y:0};
      const node=this;
      this.addCustomWidget({
        name:"valhalla_speech_studio_preview",type:"valhalla_speech_studio_preview",options:{serialize:false},
        computeLayoutSize(){return nodePreviewLayoutSize(node);},
        draw(ctx,node,width,y){imageWidgetDraw(ctx,node,width,y,this);}
      });
      registeredNodes.add(this);enableNodeWheel();
      removeDuplicateComfyPreview(this);
      // Never shrink the node in the draw callback. Establish a sane minimum
      // once on creation; ComfyUI's growable widget layout handles later resizes.
      this.size=[Math.max(this.size?.[0]||250,410),this.size?.[1]||400];
      this.expandToFitContent?.();
      prepareNodePreviewAssets(this);
      return result;
    };
    const originalOnExecuted=nodeType.prototype.onExecuted;
    nodeType.prototype.onExecuted=function(result){
      // New backend versions send private metadata, not `images`: otherwise
      // the frontend creates an unwanted SECOND preview under this node.
      // Keep reading old-style results for already running ComfyUI sessions.
      const sourcePreview=result?.tecl_source_preview?.[0]||result?.images?.[0];
      const nativeResult={...(result||{})};
      delete nativeResult.images;
      delete nativeResult.tecl_source_preview;
      originalOnExecuted?.call(this,nativeResult);
      removeDuplicateComfyPreview(this);
      if(sourcePreview?.filename){
        this.properties ||= {};
        this.properties.tecl_last_source={filename:sourcePreview.filename,subfolder:sourcePreview.subfolder||"",type:sourcePreview.type||"temp"};
        updateNodePreview(this,this.properties.tecl_last_source);
      }
    };
  }
});
