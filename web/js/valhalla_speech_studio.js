import { app } from "../../../scripts/app.js";
import { api } from "../../../scripts/api.js";
import { V2_LIB_PATH, legacyPreset, upgradeElement, tailHandles, inkContours, inkTailAttachments, curvedTailCenter, nearestContourAnchor, thoughtTrail, renderInkPreset } from "./valhalla_speech_vectors_v2.js";

// No window.open: the editor lives in the SAME ComfyUI tab.
// All edits are persisted in the node's layout_json widget (and therefore the workflow JSON).
// Stable node ID for workflows created before the rebrand.
const CLASS = "TheEmpireComicLettering";
const DISPLAY_NAME = "Valhalla Speech Studio";
const STUDIO_VERSION = "2.8.3";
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
const EXPRESSION_FAMILIES={attention:"Attention & emphasis",surprise:"Surprise & alarm",stress:"Stress & agitation",delight:"Joy & affection",hesitation:"Hesitation & thought",gesture:"Gesture & punctuation"};
const LIBRARY_CATEGORIES = [
  {id:"speech",title:"Speech balloon",subtitle:"Dialogue with a tail",icon:"▣",kind:"speech",count:48,group:"lettering"},
  {id:"thought",title:"Thought balloon",subtitle:"Thoughts and clouds",icon:"☁",kind:"thought",count:24,group:"lettering"},
  {id:"narration",title:"Narrator bar",subtitle:"Narration and voice-over",icon:"▤",kind:"caption",count:6,group:"lettering"},
  {id:"caption",title:"Caption",subtitle:"Time, place or scene",icon:"▧",kind:"caption",count:6,group:"lettering"},
  {id:"sfx-lettering",title:"Lettered SFX",subtitle:"Editable sound lettering",icon:"✦",kind:"sfx",count:12,group:"lettering"},
  {id:"sfx",title:"SFX effects",subtitle:"16 editable vectors · 12 stamps",icon:"✶",count:28,group:"effects"},
  {id:"effects",title:"Action effects",subtitle:"18 editable vectors · 36 stamps",icon:"⚡",count:54,group:"effects"},
  {id:"motion",title:"Motion lines",subtitle:"30 motion designs · 8 stamps",icon:"➶",count:38,group:"effects"},
  {id:"emotion",title:"Emotion marks",subtitle:"16 editable vectors · 10 stamps",icon:"♡",count:26,group:"effects"},
  {id:"symbols",title:"Expression symbols",subtitle:"48 editable vectors · 65 stamps",icon:"✳",count:113,group:"effects"},
];
function categoryAccordionMarkup(){
  const renderGroup=(group,title)=>`<div class="tecl-category-heading">${title}</div>`+
    LIBRARY_CATEGORIES.filter(item=>item.group===group).map(item=>`
      <section class="tecl-category" data-category="${item.id}">
        <button type="button" class="tecl-category-toggle" data-category-toggle="${item.id}"
          aria-expanded="false" aria-controls="tecl-gallery-${item.id}"
          title="Show ${item.title.toLowerCase()} styles">
          <span class="tecl-category-icon" aria-hidden="true">${item.icon}</span>
          <span class="tecl-category-copy"><strong>${item.title}</strong><small>${item.subtitle}</small></span>
          <span class="tecl-category-count">${item.count}</span>
          <span class="tecl-category-chevron" aria-hidden="true">▾</span>
        </button>
        <div class="tecl-category-content" id="tecl-gallery-${item.id}" hidden>
          <input type="search" class="tecl-category-search" data-category-search="${item.id}"
            placeholder="Search ${item.title.toLowerCase()}..." aria-label="Search ${item.title.toLowerCase()} styles" autocomplete="off" />
          ${item.id==="motion"?`<select data-motion-family aria-label="Filter motion family" class="tecl-category-search"><option value="all">All motion families</option>${Object.entries(MOTION_FAMILIES).map(([k,v])=>`<option value="${k}">${v}</option>`).join("")}<option value="raster">Raster stamps (legacy)</option></select>`:""}
          ${item.id==="symbols"?`<select data-expression-family aria-label="Filter expression family" class="tecl-category-search"><option value="all">All expression families</option>${Object.entries(EXPRESSION_FAMILIES).map(([k,v])=>`<option value="${k}">${v}</option>`).join("")}<option value="raster">Raster stamps (legacy)</option></select>`:""}
          <div class="tecl-gallery" data-category-gallery="${item.id}" aria-label="${item.title} styles">
            <div class="tecl-empty">Loading styles...</div>
          </div>
          <div class="tecl-category-help">Click a style to add/apply it. Drag a VECTOR effect onto the canvas.</div>
        </div>
      </section>`).join("");
  return renderGroup("lettering","Lettering & balloons")+renderGroup("effects","Effects & symbols");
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
          <li>Connect an IMAGE and click <strong>Load connected image</strong> to load the input preview.</li>
          <li>Open the Speech Studio editor and choose a style from the asset library.</li>
          <li>Drag and resize objects; move each tail tip and attachment independently. Right-click to add a tail, double-click a tail to add a bend point.</li>
          <li>Merge overlapping balloons, adjust the fill and outline opacity independently, or rotate effects. Save the layout to the node, then save the workflow.</li>
          <li>Run the workflow for the final composite, separate lettering layer and lettering mask.</li>
        </ol>
        <h3>Free lettering</h3>
        <p><strong>Aa · Free lettering</strong> adds text without a balloon. Choose a path preset and a size profile, drag blue points to reshape the path, double-click the guide to insert a point, right-click a point to delete it, or Shift-drag a letter to reposition it.</p>
        <h3>Editable vector effects</h3>
        <p>128 original vector designs in SFX, Action, Motion, Emotion and Expression. Drag a VECTOR tile onto the image. Select the effect, drag gold component diamonds to reposition parts or blue nodes to reshape the selected part. Shift-drag the orange text handle for separate sound lettering. Duplicate/add/delete components and modify colors, opacity, ink width and rotation in Properties.</p>
        <p><strong>Expression symbols:</strong> filter 48 original vector designs by six expression families. Drag any vector tile onto the canvas and edit its components independently.</p>
        <p><strong>Letter backgrounds:</strong> choose Follow letter contours for a glyph halo or Follow path contour for a continuous ribbon along the editable curve. Drag a magenta top/bottom handle to resize an individual glyph and its contour without reflow. Drag orange S / E diamonds to create smooth pointed ends, adjust Tip curvature, or right-click to round an end again. Then set margin, background color, border and opacity. <strong>Connected balloons:</strong> the bridge and balloons share one seamless silhouette. Drag purple S / T anchors independently or M to reposition both without changing the connector width.</p>
        <p><strong>Motion Designer:</strong> filter 30 vector designs by five motion families. Drag origin / direction / path points to shape the motion. Change line count, length, spread, taper and weight, then protect a face with the editable clear ellipse. Switch to manual mode to edit individual ribbons. Existing layouts retain their paths.</p>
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
    return { version: 2, library: `${DISPLAY_NAME} v${STUDIO_VERSION}`, coordinate_system: "width1000", elements: x.elements.filter(e => e && typeof e === "object" && ["speech","thought","narration","caption","sfx","stamp","free_text","vector_effect"].includes(e.kind)).slice(0,150).map(e=>e.kind==="free_text"?normalizedFree(e):e.kind==="vector_effect"&&(Array.isArray(e.effect_parts)||EFFECT_BY_ID.has(e.effect_id))?normalizedFX(e):e) };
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
    window.alert("Connect an IMAGE to the Valhalla Speech Studio input first.");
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
        image.onerror=()=>reject(new Error("The connected image could not be loaded."));
        image.src=url;
      });
    } catch(error) {
      console.error("Valhalla Speech Studio: input preview failed",error);
      window.alert("Could not retrieve the connected image: "+(error?.message||error));
    }
    return;
  }
  // Computed IMAGE outputs are tensors: they have no URL until they have been
  // executed. Never queue the ENTIRE workflow silently. Explicitly offer a
  // targeted execution of this node + its necessary upstream dependencies.
  const allowed = window.confirm?.(
    "This IMAGE input has no directly accessible file or cached preview.\n\n"+
    "Run only this Valhalla Speech Studio node and its required upstream nodes? " +
    "This may start an upstream image generator, but not the entire workflow."
  );
  if (allowed !== true) return;
  try {
    if (typeof app.queuePrompt !== "function") throw new Error("Targeted execution is not available.");
    await app.queuePrompt(0,1,[String(node.id)]);
  } catch(error) {
    console.error("Valhalla Speech Studio: targeted preview queue failed",error);
    window.alert("Could not refresh this node only: "+(error?.message||error));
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
  if(!source||typeof source!=="object"||!newId||newId===source.id)throw new Error("Invalid copy");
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
  delete copy.connect_to;delete copy.connector_start_anchor;delete copy.connector_end_anchor;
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
// v2.5 — independent free lettering. Keep this deterministic geometry aligned
// with lettering.py. Normalized path points survive resizing and JSON export.
const FREE_PATHS={
  straight:[[.08,.5],[.5,.5],[.92,.5]],
  rise:[[.08,.82],[.45,.50],[.92,.18]],
  fall:[[.08,.18],[.45,.50],[.92,.82]],
  arch:[[.08,.78],[.30,.30],[.50,.16],[.70,.30],[.92,.78]],
  valley:[[.08,.18],[.32,.65],[.50,.82],[.68,.65],[.92,.18]],
  wave:[[.08,.55],[.24,.18],[.43,.48],[.62,.82],[.80,.53],[.92,.22]],
  vertical:[[.5,.08],[.5,.50],[.5,.92]]
};
const FREE_PROFILES={
  constant:[1,1,1], grow:[.35,1,1.65], shrink:[1.65,1,.35],
  dip:[1.55,.4,1.55], peak:[.4,1.55,.4]
};
function freeTextChars(e){return Array.from(String(e.text||"").normalize("NFC").replace(/[\r\n\t]/g," ")).slice(0,120);}
function normalizedFree(e){
  const f={...e};
  for(const [key,def,lo,hi] of [["x",80,-1000,2000],["y",70,-1000,3000],["w",280,20,2500],["h",140,20,2000],["font_size",35,6,300],["stroke_width",0,0,40],["rotation",0,-180,180],["opacity",1,0,1]])f[key]=num(e[key]??def,def,lo,hi);
  let p=Array.isArray(e.path_points)?e.path_points.slice(0,12).filter(p=>Array.isArray(p)&&p.length===2).map(p=>p.map(v=>num(v??.5,.5,0,1))):[];
  f.path_points=p.length>=2?p:structuredClone(FREE_PATHS.straight);
  f.text=freeTextChars(e).join("");
  for(const key of ["size_start","size_mid","size_end"])f[key]=num(e[key]??1,1,.15,3);
  f.follow_path=e.follow_path!==false;f.fit_path=e.fit_path!==false;
  f.outline_opacity=num(e.outline_opacity??1,1,0,1);
  f.free_bg_enabled=e.free_bg_enabled==="path"?"path":e.free_bg_enabled==="yes"||e.free_bg_enabled===true?"yes":"no";
  f.free_bg_color=/^#[0-9a-f]{6}$/i.test(e.free_bg_color||"")?e.free_bg_color:(e.fill||"#f6eedc");
  f.free_bg_border=/^#[0-9a-f]{6}$/i.test(e.free_bg_border||"")?e.free_bg_border:"#50352a";
  for(const side of ["start","end"]){
    const key="free_bg_"+side+"_tip",p=e[key];
    f[key]=Array.isArray(p)&&p.length===2?p.map(v=>num(v??0,0,-4,4)):null;
  }
  for(const [k,d,lo,hi] of [["free_bg_margin",10,0,80],["free_bg_border_width",2.5,0,30],["free_bg_opacity",1,0,1],["free_bg_border_opacity",1,0,1],["free_bg_tip_curve",.75,0,1]])f[k]=num(e[k]??d,d,lo,hi);
  f.font=e.font||"comic";f.color=e.color||"#322720";f.stroke=e.stroke||"#49342c";
  f.glyph_overrides={};
  for(let i=0,n=freeTextChars(f).length;i<n;i++){
    const g=e.glyph_overrides?.[i];
    if(!g||typeof g!=="object"||Array.isArray(g))continue;
    f.glyph_overrides[i]={scale:num(g.scale??1,1,.15,3),contour_scale:num(g.contour_scale??1,1,.15,4),stretch:num(g.stretch??1,1,.25,3),stretch_y:num(g.stretch_y??1,1,.25,3),
      angle:num(g.angle??0,0,-180,180),dx:num(g.dx??0,0,-1,1),dy:num(g.dy??0,0,-1,1)};
  }
  return f;
}
function freePathSamples(e){
  const pts=e.path_points.map(([x,y])=>[e.x+x*e.w,e.y+y*e.h]);
  const samples=[{x:pts[0][0],y:pts[0][1],segment:0,length:0}];let length=0;
  for(let i=0;i<pts.length-1;i++){
    const a=pts[Math.max(0,i-1)],b=pts[i],c=pts[i+1],d=pts[Math.min(i+2,pts.length-1)];
    for(let j=1;j<=24;j++){
      const t=j/24,xy=[0,1].map(k=>.5*(2*b[k]+(-a[k]+c[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t*t+(-a[k]+3*b[k]-3*c[k]+d[k])*t*t*t));
      const prev=samples[samples.length-1];length+=Math.hypot(xy[0]-prev.x,xy[1]-prev.y);
      samples.push({x:xy[0],y:xy[1],segment:i,length});
    }
  }
  return samples;
}
function freeGlyphLayout(item){
  const e=normalizedFree(item),chars=freeTextChars(e);
  if(!chars.length)return [];
  const samples=freePathSamples(e),length=samples[samples.length-1].length;
  const entries=chars.map((glyph,index)=>{
    const t=chars.length>1?index/(chars.length-1):.5;
    let [a,b,u]=t<=.5?[e.size_start,e.size_mid,t*2]:[e.size_mid,e.size_end,t*2-1];
    u=u*u*(3-2*u);
    const g=e.glyph_overrides[index]||{};
    const size=Math.min(900,num(e.font_size,85,6,300)*(a+(b-a)*u)*(g.scale??1));
    let weight=glyph===" "?.40:"Iil1!|.,:".includes(glyph)?.43:"MW@%mw".includes(glyph)?1.0:.84;
    if(!e.follow_path&&glyph!==" ")weight=Math.max(.94,weight);
    return {glyph,index,g,size,width:Math.max(1,size*weight*(g.stretch??1))};
  });
  const total=entries.reduce((n,g)=>n+g.width,0),fit=e.fit_path&&length>1?Math.min(1,length/total):1;
  let cursor=0,j=1;
  return entries.map(({glyph,index,g,size,width})=>{
    const distance=(cursor+width/2)/total*length;cursor+=width;
    while(j<samples.length-1&&samples[j].length<distance)j++;
    const a=samples[j-1],b=samples[j],u=b.length>a.length?(distance-a.length)/(b.length-a.length):0;
    const pathAngle=Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI,angle=e.follow_path?pathAngle:0;
    return {glyph,index,x:a.x+(b.x-a.x)*u+(g.dx??0)*e.w,y:a.y+(b.y-a.y)*u+(g.dy??0)*e.h,
      size:Math.max(1,Math.min(900,Math.max(1,size*fit)*(g.contour_scale??1))),contour_base_size:Math.max(1,size*fit),stretch:g.stretch??1,stretch_y:g.stretch_y??1,angle:angle+(g.angle??0),path_distance:distance,path_angle:pathAngle,path_x:a.x+(b.x-a.x)*u,path_y:a.y+(b.y-a.y)*u};
  });
}
function freeFont(e,size){
  return `${e.font==="bold"?"bold ":""}${size}px ${({serif:"Georgia,serif",comic:'"Comic Sans MS",cursive',hand:'"Segoe Print","Comic Sans MS",cursive',impact:"Impact,Arial Black,sans-serif",bold:"Arial,sans-serif"})[e.font]||"Arial,sans-serif"}`;
}
// A glyph-following halo is a union of expanded glyph silhouettes, not a text box.
// Composite each color only once so overlapping letters never darken the fill.
function freeGlyphMetrics(ctx,e,g){
  ctx.font=freeFont(e,g.size);
  const m=ctx.measureText(g.glyph);
  const left=m.actualBoundingBoxLeft??0,right=m.actualBoundingBoxRight??m.width,
      ascent=m.actualBoundingBoxAscent??g.size*.7,descent=m.actualBoundingBoxDescent??0;
  return {x:(left-right)/2,y:(ascent-descent)/2,w:left+right,h:ascent+descent};
}
function traceFreeGlyph(ctx,e,g,cx,cy,strokeWidth,ink,stroke,strokeAlpha=1){
  ctx.save();ctx.translate(g.x-cx,g.y-cy);ctx.rotate(g.angle*Math.PI/180);ctx.scale(g.stretch,g.stretch_y);
  ctx.textAlign="left";ctx.textBaseline="alphabetic";ctx.lineJoin="round";ctx.lineCap="round";
  const m=freeGlyphMetrics(ctx,e,g);
  if(strokeWidth>0&&strokeAlpha>0){ctx.save();ctx.globalAlpha*=strokeAlpha;ctx.strokeStyle=stroke;ctx.lineWidth=strokeWidth*2;ctx.strokeText(g.glyph,m.x,m.y);ctx.restore();}
  ctx.fillStyle=ink;ctx.fillText(g.glyph,m.x,m.y);ctx.restore();
}
// Same variable-radius spline ribbon geometry as lettering.py.
function freePathContour(item,glyphs=null){
  const e=normalizedFree(item);glyphs=glyphs??freeGlyphLayout(e);
  if(!glyphs.length||!e.text.trim())return [];
  const stroke=e.outline_opacity>0?e.stroke_width:0;
  const anchors=glyphs.map(g=>{
    const a=(g.angle-g.path_angle)*Math.PI/180;
    const half=(g.size/2+stroke)*(Math.abs(Math.sin(a))*g.stretch+Math.abs(Math.cos(a))*g.stretch_y);
    return [g.path_distance,Math.max(.5,half)];
  });
  const samples=freePathSamples(e);
  if(samples.at(-1).length<=1e-9)return [[samples[0].x,samples[0].y,Math.max(...anchors.map(a=>a[1]))]];
  if(Object.values(e.glyph_overrides).some(g=>g.contour_scale!==1)){
    samples.push(...glyphs.map(g=>({x:g.path_x,y:g.path_y,segment:0,length:g.path_distance})));
    samples.sort((a,b)=>a.length-b.length);
  }
  let j=0;
  return samples.map(p=>{
    while(j<anchors.length-1&&anchors[j+1][0]<=p.length)j++;
    let [d,r]=anchors[j];
    if(j<anchors.length-1&&p.length>d){const [end,r2]=anchors[j+1];let t=end>d?Math.min(1,(p.length-d)/(end-d)):0;t=t*t*(3-2*t);r+=(r2-r)*t;}
    return [p.x,p.y,r];
  });
}
// Curved end regions share the cap's exact tangent and a smooth tapered shoulder.
function freePathTipPolygons(item,ribbon=null,added=null){
  const e=normalizedFree(item);ribbon=ribbon??freePathContour(e);added=added??e.free_bg_margin;
  if(!ribbon.length||e.free_bg_enabled!=="path")return [];
  const polygons=[],curve=e.free_bg_tip_curve;
  for(const [side,endpoint] of [["start",ribbon[0]],["end",ribbon.at(-1)]]){
    const tip=e["free_bg_"+side+"_tip"];if(!tip)continue;
    const [x,y,r]=endpoint,dx=tip[0]*e.w,dy=tip[1]*e.h,d=Math.hypot(dx,dy),inside=Math.max(.5,r+e.free_bg_margin);
    if(d<=inside+1e-6)continue;
    const ux=dx/d,uy=dy/d,extra=Math.max(0,added-e.free_bg_margin);
    const world=(a,b)=>[x+ux*a-uy*b,y+uy*a+ux*b];
    if(curve<=1e-9){
      const radius=Math.max(.5,r+added),length=d+extra*Math.min(8,d/inside),theta=Math.acos(Math.min(1,radius/length)),bx=radius*Math.cos(theta),half=radius*Math.sin(theta);
      polygons.push([world(bx,-half),world(length,0),world(bx,half)]);continue;
    }
    const radius=inside,length=d,theta=Math.acos(Math.min(1,radius/length))*(1-.25*curve),bx=radius*Math.cos(theta),half=radius*Math.sin(theta);
    const span=length-bx,tangent=Math.min(span*.42,half*.82/Math.max(.00001,Math.cos(theta)));
    const p0=[bx,-half],p1=[bx+tangent*Math.sin(theta),-half+tangent*Math.cos(theta)],p2=[length-span*.24,-half*(.22-.13*curve)],p3=[length,0];
    const top=Array.from({length:33},(_,i)=>{
      const t=i/32,u=1-t,[a,b]=[0,1].map(k=>u*u*u*p0[k]+3*u*u*t*p1[k]+3*u*t*t*p2[k]+t*t*t*p3[k]);
      const [da,db]=[0,1].map(k=>3*u*u*(p1[k]-p0[k])+6*u*t*(p2[k]-p1[k])+3*t*t*(p3[k]-p2[k])),speed=Math.max(1e-9,Math.hypot(da,db));
      return i===32?[length+extra*Math.min(12,speed/Math.max(1e-9,db)),0]:[a+extra*db/speed,b-extra*da/speed];
    });
    polygons.push([...top.map(([a,b])=>world(a,b)),...top.slice(0,-1).reverse().map(([a,b])=>world(a,-b))]);
  }
  return polygons;
}
// Orange handles originate at the outer rim and are otherwise at the saved tip.
function freePathTipHandles(item){
  if(item?.kind!=="free_text"||item.free_bg_enabled!=="path")return [];
  const e=normalizedFree(item),ribbon=freePathContour(e);
  if(!ribbon.length)return [];
  return ["start","end"].map(side=>{
    const first=side==="start",p=first?ribbon[0]:ribbon.at(-1),[x,y,r]=p,inside=r+e.free_bg_margin;
    const tip=e["free_bg_"+side+"_tip"],dx=(tip?.[0]??0)*e.w,dy=(tip?.[1]??0)*e.h;
    let tx,ty;
    if(Math.hypot(dx,dy)>inside+1e-6){tx=x+dx;ty=y+dy;}
    else{
      const other=(first?ribbon:ribbon.slice().reverse()).find(q=>Math.hypot(q[0]-x,q[1]-y)>1e-6);
      const vx=other?x-other[0]:first?-1:1,vy=other?y-other[1]:0,len=Math.hypot(vx,vy)||1;
      // Keep even tiny cap handles clear of the numbered blue path points.
      const reach=Math.max(26,inside+(e.free_bg_border_opacity>0?e.free_bg_border_width:0));
      tx=x+vx/len*reach;ty=y+vy/len*reach;
    }
    const rotated=rotatedElementPoint(e,tx-e.x-e.w/2,ty-e.y-e.h/2);
    return {...rotated,side,localX:tx,localY:ty};
  });
}
function freePathTipHit(e,p){
  let best=null;
  for(const h of freePathTipHandles(e)){
    const d=Math.hypot(p.x-h.x,p.y-h.y);
    if(d<15&&(!best||d<best.d))best={...h,d};
  }
  return best;
}
function freePathTipFromPoint(item,side,p){
  const e=normalizedFree(item),ribbon=freePathContour(e);
  if(!ribbon.length)return null;
  const [x,y,r]=side==="start"?ribbon[0]:ribbon.at(-1),cx=e.x+e.w/2,cy=e.y+e.h/2;
  const q=rotateLocal(p.x-cx,p.y-cy,0,0,-e.rotation),dx=q.x+cx-x,dy=q.y+cy-y;
  if(Math.hypot(dx,dy)<=r+e.free_bg_margin+1)return null;
  return [num(dx/e.w,0,-4,4),num(dy/e.h,0,-4,4)];
}
function freePathBackgroundHit(item,p){
  if(item.free_bg_enabled!=="path")return false;
  const e=normalizedFree(item),ribbon=freePathContour(e);
  if(!ribbon.length||e.opacity<=0||(!e.free_bg_opacity&&!(e.free_bg_border_opacity&&e.free_bg_border_width)))return false;
  const cx=e.x+e.w/2,cy=e.y+e.h/2,q=rotateLocal(p.x-cx,p.y-cy,0,0,-e.rotation),x=q.x+cx,y=q.y+cy;
  const added=e.free_bg_margin+(e.free_bg_border_opacity>0?e.free_bg_border_width:0);
  if(ribbon.some(([px,py,r])=>Math.hypot(x-px,y-py)<=r+added+5))return true;
  return freePathTipPolygons(e,ribbon,added).some(poly=>{
    let inside=false;
    for(let i=0,j=poly.length-1;i<poly.length;j=i++){
      const a=poly[i],b=poly[j];
      if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])inside=!inside;
    }
    return inside;
  });
}
// Local contour width follows each glyph's post-fit size, without reflow.
function freeSizeHandles(item){
  if(item?.kind!=="free_text")return [];
  const e=normalizedFree(item),glyphs=freeGlyphLayout(e),pathMode=e.free_bg_enabled==="path";
  const ribbon=pathMode?freePathContour(e,glyphs):[];
  const added=(e.free_bg_enabled!=="no"?e.free_bg_margin+(e.free_bg_border_opacity>0?e.free_bg_border_width:0):0),stroke=e.outline_opacity>0?e.stroke_width:0;
  const handles=[];
  // Ray-circle union near the glyph's path section. This puts handles on the
  // visible ribbon even when a neighboring larger letter overlaps its radius.
  function edgeDistance(x,y,nx,ny,nominal){
    const intervals=[];
    for(const [px,py,rr] of ribbon){
      const dx=px-x,dy=py-y,r=rr+added,along=dx*nx+dy*ny,perp=dx*ny-dy*nx;
      if(Math.abs(perp)>r)continue;
      const half=Math.sqrt(Math.max(0,r*r-perp*perp)),start=along-half,end=along+half;
      if(end>=0)intervals.push([start,end]);
    }
    intervals.sort((a,b)=>a[0]-b[0]);
    let edge=0;for(const [a,b] of intervals){if(a>edge+1e-5)break;edge=Math.max(edge,b);}
    return Math.max(nominal,edge);
  }
  for(const g of glyphs){
    if(!g.glyph.trim())continue;
    const a=(pathMode?g.path_angle:g.angle)*Math.PI/180,delta=(g.angle-g.path_angle)*Math.PI/180;
    const projection=Math.max(.01,pathMode?Math.abs(Math.sin(delta))*g.stretch+Math.abs(Math.cos(delta))*g.stretch_y:g.stretch_y);
    const center=pathMode?[g.path_x,g.path_y]:[g.x,g.y];
    const nominal=pathMode?(g.size/2+stroke)*projection+added:(g.size/2+stroke+added)*projection;
    for(const side of [-1,1]){
      const nx=-Math.sin(a)*side,ny=Math.cos(a)*side;
      // For tightly spaced characters show small editor-only handles at
      // each normal cross section; do not shift the underlying path.
      const radius=pathMode?edgeDistance(center[0],center[1],nx,ny,nominal):nominal;
      const local=[center[0]+nx*Math.max(9,radius),center[1]+ny*Math.max(9,radius)];
      const pos=rotatedElementPoint(e,local[0]-e.x-e.w/2,local[1]-e.y-e.h/2);
      const normal=rotateLocal(nx,ny,0,0,e.rotation);
      handles.push({...pos,index:g.index,side,nx:normal.x,ny:normal.y,projection,size:g.size,baseSize:g.contour_base_size});
    }
  }
  return handles;
}
function freeSizeHandleHit(e,p,selected=-1){
  let best=null;
  for(const h of freeSizeHandles(e)){
    const d=Math.hypot(p.x-h.x,p.y-h.y);
    if(d<10&&(!best||d<best.d-1e-6||(Math.abs(d-best.d)<1e-6&&h.index===selected)))best={...h,d};
  }
  return best;
}
function freeSizeScaleFromDrag(handle,dx,dy){
  const delta=dx*handle.nx+dy*handle.ny;
  const desired=Math.min(900,Math.max(1,handle.size+2*delta/handle.projection));
  return num(desired/handle.baseSize,1,.15,4);
}
function drawFreeSizeGuide(ctx,e,selected=-1){
  for(const h of freeSizeHandles(e)){
    ctx.save();ctx.beginPath();ctx.arc(h.x,h.y,h.index===selected?6:4.5,0,Math.PI*2);
    ctx.fillStyle=h.index===selected?"#f994e9":"#d75cba";ctx.strokeStyle="#49233f";ctx.lineWidth=1.5;ctx.fill();ctx.stroke();ctx.restore();
  }
}
function drawFreeTipGuide(ctx,e){
  for(const h of freePathTipHandles(e)){
    ctx.save();
    ctx.beginPath();ctx.moveTo(h.x,h.y-10);ctx.lineTo(h.x+10,h.y);ctx.lineTo(h.x,h.y+10);ctx.lineTo(h.x-10,h.y);ctx.closePath();
    ctx.fillStyle="#ffae55";ctx.strokeStyle="#603817";ctx.lineWidth=2;ctx.fill();ctx.stroke();
    ctx.fillStyle="#432710";ctx.font="bold 10px Arial";ctx.textAlign="center";ctx.textBaseline="middle";
    ctx.fillText(h.side==="start"?"S":"E",h.x,h.y+.5);ctx.restore();
  }
}
function tracePathRibbon(ctx,ribbon,cx,cy,added,color,triangles=[]){
  // All subpaths have the same winding, so the fill is a union, not an XOR.
  // Draw on one opaque mask before applying adjustable opacity.
  const pts=ribbon.map(([x,y,r])=>[x-cx,y-cy,Math.max(.5,r+added)]);
  ctx.beginPath();
  for(const [x,y,r] of pts){ctx.moveTo(x+r,y);ctx.arc(x,y,r,0,Math.PI*2);ctx.closePath();}
  for(let i=1;i<pts.length;i++){
    const [x,y,r]=pts[i-1],[u,v,q]=pts[i],length=Math.hypot(u-x,v-y);
    if(length<=1e-9)continue;
    const nx=-(v-y)/length,ny=(u-x)/length;
    ctx.moveTo(x-nx*r,y-ny*r);ctx.lineTo(u-nx*q,v-ny*q);ctx.lineTo(u+nx*q,v+ny*q);ctx.lineTo(x+nx*r,y+ny*r);ctx.closePath();
  }
  for(const t of triangles){
    ctx.moveTo(t[0][0]-cx,t[0][1]-cy);for(let i=1;i<t.length;i++)ctx.lineTo(t[i][0]-cx,t[i][1]-cy);ctx.closePath();
  }
  ctx.fillStyle=color;ctx.fill();
}
function drawFreeBackground(ctx,e,glyphs,cx,cy){
  if(!["yes","path"].includes(e.free_bg_enabled)||!glyphs.some(g=>g.glyph.trim())||(!e.free_bg_opacity&&!(e.free_bg_border_width&&e.free_bg_border_opacity)))return;
  const pathMode=e.free_bg_enabled==="path",ribbon=pathMode?freePathContour(e,glyphs):null;
  const margin=e.free_bg_margin+(pathMode?0:e.outline_opacity>0?e.stroke_width:0),border=e.free_bg_border_width;
  const ext=margin+border+3;
  let x=Infinity,y=Infinity,right=-Infinity,bottom=-Infinity;
  ctx.save();
  if(pathMode){
    for(const [px,py,rr] of ribbon){const r=rr+ext;x=Math.min(x,px-cx-r);right=Math.max(right,px-cx+r);y=Math.min(y,py-cy-r);bottom=Math.max(bottom,py-cy+r);}
    for(const triangle of freePathTipPolygons(e,ribbon,margin+border))for(const [px,py] of triangle){
      x=Math.min(x,px-cx-3);right=Math.max(right,px-cx+3);y=Math.min(y,py-cy-3);bottom=Math.max(bottom,py-cy+3);
    }
  }
  else for(const g of glyphs){
    if(!g.glyph.trim())continue;
    const m=freeGlyphMetrics(ctx,e,g),r=Math.hypot((m.w/2+ext)*g.stretch,(m.h/2+ext)*g.stretch_y)+4;
    x=Math.min(x,g.x-cx-r);right=Math.max(right,g.x-cx+r);
    y=Math.min(y,g.y-cy-r);bottom=Math.max(bottom,g.y-cy+r);
  }
  ctx.restore();
  x=Math.floor(x);y=Math.floor(y);const w=Math.ceil(right-x),h=Math.ceil(bottom-y);
  if(!(w>0&&h>0&&Number.isFinite(w+h)))return;
  // Bound temporary bitmap size even for very large manually enlarged glyphs.
  const scale=Math.min(1,4096/w,4096/h,Math.sqrt(9e6/(w*h)));
  function mask(radius,color){
    const canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.ceil(w*scale));canvas.height=Math.max(1,Math.ceil(h*scale));
    const c=canvas.getContext("2d");if(!c)return null;
    c.scale(scale,scale);c.translate(-x,-y);
    if(pathMode)tracePathRibbon(c,ribbon,cx,cy,radius,color,freePathTipPolygons(e,ribbon,radius));
    else for(const g of glyphs)if(g.glyph.trim())traceFreeGlyph(c,e,g,cx,cy,radius,color,color);
    return canvas;
  }
  const inner=mask(margin,e.free_bg_color);if(!inner)return;
  if(border>0&&e.free_bg_border_opacity>0){
    const outer=mask(margin+border,e.free_bg_border);
    if(outer){
      const o=outer.getContext("2d");o.save();o.setTransform(1,0,0,1,0,0);
      o.globalCompositeOperation="destination-out";o.drawImage(inner,0,0);o.restore();
      ctx.save();ctx.globalAlpha*=e.free_bg_border_opacity;ctx.drawImage(outer,x,y,w,h);ctx.restore();
    }
  }
  if(e.free_bg_opacity>0){ctx.save();ctx.globalAlpha*=e.free_bg_opacity;ctx.drawImage(inner,x,y,w,h);ctx.restore();}
}
function drawFreeText(ctx,e){
  e=normalizedFree(e);
  const cx=e.x+e.w/2,cy=e.y+e.h/2;
  const glyphs=freeGlyphLayout(e);
  ctx.translate(cx,cy);ctx.rotate(rotationAngle(e.rotation)*Math.PI/180);
  drawFreeBackground(ctx,e,glyphs,cx,cy);
  for(const g of glyphs)if(g.glyph.trim())traceFreeGlyph(ctx,e,g,cx,cy,e.stroke_width,e.color,e.stroke,e.outline_opacity);
}
function freePathHandle(e,p){
  return rotatedElementPoint(e,(p[0]-.5)*e.w,(p[1]-.5)*e.h);
}
function freeLocalPoint(e,p){
  const q=rotateLocal(p.x-e.x-e.w/2,p.y-e.y-e.h/2,0,0,-(e.rotation||0));
  return [num(q.x/e.w+.5,.5,0,1),num(q.y/e.h+.5,.5,0,1)];
}
function drawFreePathGuide(ctx,e){
  const f=normalizedFree(e),cx=e.x+e.w/2,cy=e.y+e.h/2;
  ctx.save();ctx.translate(cx,cy);ctx.rotate(rotationAngle(e.rotation)*Math.PI/180);
  const points=freePathSamples(f);ctx.beginPath();
  points.forEach((p,i)=>i?ctx.lineTo(p.x-cx,p.y-cy):ctx.moveTo(p.x-cx,p.y-cy));
  ctx.setLineDash([5,4]);ctx.lineWidth=2;ctx.strokeStyle="#f6d087";ctx.stroke();ctx.setLineDash([]);
  f.path_points.forEach(([x,y],i)=>{
    x=(x-.5)*e.w;y=(y-.5)*e.h;ctx.beginPath();ctx.arc(x,y,8,0,Math.PI*2);
    ctx.fillStyle="#26cfe1";ctx.strokeStyle="#132e36";ctx.fill();ctx.stroke();
    ctx.fillStyle="#122b32";ctx.font="bold 9px Arial";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(String(i+1),x,y);
  });ctx.restore();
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
    free_text:{x:130,y:50,w:560,h:Math.max(80,Math.min(240,yMax-70)),tail_x:0,tail_y:0,font_size:100,text:"ZZZZ"},
    stamp:{x:630,y:120,w:195,h:165,tail_x:0,tail_y:0,font_size:30,text:""},
    vector_effect:{x:630,y:120,w:250,h:180,tail_x:0,tail_y:0,font_size:32,text:""},
  };
  const o = {...positions[kind]};
  o.y = Math.max(10, Math.min(o.y, yMax-80));
  if (kind === "sfx") {o.font_size=68;o.color=style==="classic"?"#ffffff":"#c99f65";o.stroke=style==="classic"?"#151515":"#35271e";o.rotation=-12;}
  const item={ id, kind, ...o, ...s, stroke_width:2.6, opacity:1, fill_opacity:1, outline_opacity:1, ink_roughness:.12, tail_curve:.4, rotation:kind==="sfx"?-12:0, speaker:"", visible:true };
  if(["speech","thought","narration","caption"].includes(kind)) {
    const presetId=kind==="speech"?"speech_classic_oval":kind==="thought"?"thought_classic_cloud":kind==="narration"?"caption_box_empire":"caption_box_classic";
    item.preset_id=presetId;
  }
  if(kind==="free_text"){item.font="bold";item.stroke_width=0;item.fill_opacity=0;item.path_points=structuredClone(FREE_PATHS.rise);[item.size_start,item.size_mid,item.size_end]=FREE_PROFILES.grow;return normalizedFree(item);}
  return item;
}
// Original component-editable vector FX. The preset is only a template:
// each placed object owns its normalized points and independent part styling.
const EFFECT_BY_ID=new Map();
let effectLibraryLoading=null,EFFECT_REVISION=0;
const FX_DRAG_TYPE="application/x-valhalla-vector-effect";
function ensureEffectLibrary(){
  if(EFFECT_BY_ID.size){registerMotionPresets();return Promise.resolve(EFFECT_BY_ID);}
  if(!effectLibraryLoading)effectLibraryLoading=fetch(ASSET_BASE+"assets/effect_library.json",{cache:"no-cache"})
    .then(r=>{if(!r.ok)throw new Error(`Effect library HTTP ${r.status}`);return r.json();})
    .then(j=>{for(const p of j.presets||[])if(typeof p.id==="string"&&p.id.startsWith("fx_")&&Array.isArray(p.parts))EFFECT_BY_ID.set(p.id,p);registerMotionPresets();EFFECT_REVISION++;return EFFECT_BY_ID;})
    .catch(err=>{effectLibraryLoading=null;console.warn("Valhalla Speech Studio: vector effects unavailable",err);return EFFECT_BY_ID;});
  return effectLibraryLoading;
}
// Motion Designer v1: deterministic original geometry, materialized as existing
// vector components. Saved legacy/manual components are never regenerated on load.
const MOTION_FAMILIES={speed:"Speed",impact:"Impact",trailing:"Trailing",tremor:"Tremor & ghost",background:"Background motion"};
const MOTION_STYLES={
  "Graphic novel":{count:8,thickness:.85,taper:.82,variation:.27,fade:.15},
  "Manga":{count:28,thickness:.4,taper:.95,variation:.52,fade:.25},
  "Heroic":{count:12,thickness:1.85,taper:.9,variation:.32,fade:.07},
  "Noir":{count:4,thickness:.55,taper:.55,variation:.18,fade:.55}
};
const MOTION_DEFS=[
  ["fx_speed_ink","Speed ink","speed","parallel",2.5,{count:11,length:.85,variation:.65}],
  ["fx_diagonal_speed","Diagonal speed","speed","parallel",1.6,{path:[[.1,.85],[.9,.15]],count:12}],
  ["fx_fall_streaks","Fall streaks","speed","parallel",.6,{path:[[.5,.06],[.5,.94]],count:9}],
  ["fx_sweep_ribbons","Sweep ribbons","trailing","route",1.8,{path:[[.08,.82],[.39,.22],[.94,.29]],count:4,thickness:1.7}],
  ["fx_counter_sweep","Counter sweep","trailing","route",1.7,{path:[[.92,.12],[.55,.8],[.08,.65]],count:5}],
  ["fx_bounce_trail","Bounce trail","trailing","bounce",2.5,{path:[[.02,.85],[.24,.12],[.43,.85],[.58,.36],[.74,.88],[.87,.56],[.98,.85]],count:3,length:1,spread:.12}],
  ["fx_ricochet","Ricochet","trailing","angular",1.9,{path:[[.04,.85],[.36,.1],[.6,.86],[.94,.25]],count:3,length:1,spread:.17}],
  ["fx_rotation_loop","Rotation loop","trailing","orbit",1.3,{path:[[.5,.5],[.9,.5]],count:3,length:.89,spread:.2}],
  ["fx_spiral_motion","Spiral motion","trailing","spiral",1,{path:[[.5,.5],[.94,.5]],count:4,length:.85,spread:.27}],
  ["fx_vibration","Vibration","tremor","wave",1.1,{path:[[.1,.48],[.9,.48]],count:5,amplitude:.11,frequency:5,spread:.8}],
  ["fx_dust_trail","Dust trail","trailing","dust",2.2,{path:[[.05,.76],[.4,.49],[.95,.29]],count:18,spread:.43,thickness:1.1}],
  ["fx_updraft","Updraft","trailing","route",.65,{path:[[.35,.96],[.67,.55],[.36,.04]],count:6,spread:.55}],
  ["fx_arrow_sweep","Arrow sweep","trailing","arrow",1.9,{path:[[.07,.85],[.46,.18],[.94,.37]],count:3,spread:.22,thickness:1.6}],
  ["fx_afterimage","Afterimage","tremor","ghost",1.6,{path:[[.16,.25],[.5,.12],[.57,.86],[.17,.75]],count:6,spread:.9,fade:.8}],
  ["fx_tumble","Tumble","trailing","tumble",1.7,{path:[[.13,.57],[.86,.5]],count:4,length:.87,spread:.65,thickness:1.2}],
  ["fx_focus_zoom","Focus zoom","background","radial",1.5,{path:[[.5,.5],[.99,.5]],count:26,length:.85,spread:1,inner:.32}],
  ["fx_skid","Skid","trailing","skid",2.7,{path:[[.04,.32],[.48,.7],[.96,.82]],count:6,spread:.32,variation:.7}],
  ["fx_wave_train","Wave train","trailing","wave",2.4,{path:[[.04,.5],[.96,.5]],count:4,frequency:3,amplitude:.17,spread:.38}],
  ["fx_motion_velocity","Velocity streaks","speed","parallel",2.7,{count:19,length:1,spread:1,variation:.55,thickness:.55}],
  ["fx_motion_acceleration","Acceleration fan","speed","converge",2.2,{count:13,length:.92,spread:.9,convergence:.85}],
  ["fx_motion_braking","Abrupt braking","speed","skid",2.4,{path:[[.05,.25],[.65,.65],[.92,.78]],count:10,fade:.65,length:.55,thickness:1.4}],
  ["fx_motion_contact","Contact burst","impact","radial",1,{path:[[.5,.5],[.97,.5]],count:15,inner:.1,length:.9,spread:1,thickness:1.55}],
  ["fx_motion_force","Directional impact","impact","radial",1.3,{path:[[.2,.51],[.94,.51]],count:11,inner:.05,spread:.46,length:1,thickness:2}],
  ["fx_motion_shockwave","Shockwave rings","impact","shock",1.3,{path:[[.5,.5],[.92,.5]],count:4,spread:.9,length:.92,fade:.65}],
  ["fx_motion_rebound","Rebound path","trailing","angular",1.9,{path:[[.04,.1],[.51,.9],[.94,.24]],count:5,spread:.16,length:1}],
  ["fx_motion_pendulum","Pendulum arc","trailing","route",1.6,{path:[[.08,.22],[.22,.64],[.5,.8],[.78,.64],[.92,.22]],count:4,spread:.25,length:1}],
  ["fx_motion_shiver","Nervous shiver","tremor","wave",.8,{path:[[.5,.05],[.5,.95]],count:8,frequency:7,amplitude:.05,spread:.9,thickness:.65}],
  ["fx_motion_ghost","Ghost contours","tremor","ghost",1.4,{path:[[.05,.84],[.1,.36],[.26,.08],[.47,.28],[.48,.83]],count:7,spread:.8,fade:.9}],
  ["fx_motion_vanishing","Vanishing point","background","radial",1.8,{path:[[.39,.44],[.98,.44]],count:36,inner:.42,length:1,spread:1,thickness:.5}],
  ["fx_motion_pan","Camera pan","background","parallel",2.6,{path:[[.01,.5],[.99,.5]],count:30,spread:1,length:1,variation:.7,thickness:.48,protected:1,zone:[.5,.5,.22,.34]}]
];
const MOTION_BY_ID=new Map(MOTION_DEFS.map(([id,label,family,variant,aspect,defaults])=>[id,{id,label,family,variant,aspect,defaults}]));
const MOTION_RADIAL=new Set(["radial","orbit","spiral","shock"]);
const MOTION_ROUTE=new Set(["route","angular","dust","arrow","skid","wave","ghost","bounce"]);
const MOTION_RANGES=[
  ["count","Line count",1,48,1,8],["length","Stroke / trail length",.1,1,.01,.85],
  ["spread","Spread",.02,1,.01,.75],["thickness","Line thickness",.12,3,.05,1],
  ["taper","Taper",0,1,.05,.8],["variation","Length / weight variation",0,1,.05,.3],
  ["fade","Fade across lines",0,1,.05,.18],["inner","Inner gap",0,.85,.01,.18],
  ["convergence","Perspective convergence",0,1,.05,.65],["amplitude","Wave amplitude",.01,.35,.01,.12],
  ["frequency","Wave / turn frequency",1,9,.1,3],["seed","Pattern seed",1,999999,1,17]
];
function motionConfig(id,raw={}){
  const d=MOTION_BY_ID.get(id);if(!d)return null;
  raw=raw&&typeof raw==="object"?raw:{};
  const src={...d.defaults,...raw},out={};
  for(const [k,,lo,hi,,fallback] of MOTION_RANGES)out[k]=num(src[k]??fallback,fallback,lo,hi);
  out.count=Math.round(out.count);out.seed=Math.round(out.seed);
  out.reverse=src.reverse===1||src.reverse==="1"?1:0;
  out.protected=src.protected===1||src.protected==="1"?1:0;
  const fallback=d.defaults.path||[[.06,.5],[.94,.5]];
  const path=Array.isArray(src.path)?src.path.slice(0,MOTION_ROUTE.has(d.variant)?8:2).filter(q=>Array.isArray(q)&&q.length===2).map(q=>q.map(v=>num(v??.5,.5,-1.5,2.5))):[];
  out.path=path.length>=2?path:structuredClone(fallback);
  const z=Array.isArray(src.zone)&&src.zone.length===4?src.zone:[.5,.5,.19,.24];
  out.zone=z.map((v,i)=>num(v??(i<2?.5:.2),i<2?.5:.2,i<2?-1.5:.025,i<2?2.5:1.5));
  return out;
}
const motionAdd=(a,b)=>[a[0]+b[0],a[1]+b[1]];
const motionSub=(a,b)=>[a[0]-b[0],a[1]-b[1]];
const motionMul=(p,k)=>[p[0]*k,p[1]*k];
const motionMix=(a,b,t)=>motionAdd(a,motionMul(motionSub(b,a),t));
const motionNorm=v=>{const l=Math.hypot(...v);return l>1e-8?motionMul(v,1/l):[1,0];};
const motionNormal=v=>[-v[1],v[0]];
function motionPathSample(points,angular=false){
  return fxSamples({points,closed:false,smooth:!angular});
}
function motionArc(points){
  const ds=[0];for(let i=1;i<points.length;i++)ds.push(ds.at(-1)+Math.hypot(...motionSub(points[i],points[i-1])));
  const length=ds.at(-1)||1e-6;
  return t=>{const x=num(t,0,0,1)*length;let i=1;while(i<ds.length-1&&ds[i]<x)i++;return motionMix(points[i-1],points[i],(x-ds[i-1])/Math.max(1e-8,ds[i]-ds[i-1]));};
}
// Clip straight polyline segments analytically outside an expanded ellipse.
// Expanding by the maximum ribbon half-width keeps even thick ink out of the zone.
function motionClip(points,zone,margin){
  if(!zone)return [points];
  const [cx,cy,rx,ry]=zone,Rx=rx+margin,Ry=ry+margin;
  const q=p=>[(p[0]-cx)/Rx,(p[1]-cy)/Ry],out=[];let run=[];
  const end=()=>{if(run.length>1)out.push(run);run=[];};
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],u=q(a),v=motionSub(q(b),u);
    const A=v[0]**2+v[1]**2,B=2*(u[0]*v[0]+u[1]*v[1]),C=u[0]**2+u[1]**2-1,D=B*B-4*A*C;
    const splits=[0,1];if(A>1e-12&&D>0){for(const t of [(-B-Math.sqrt(D))/(2*A),(-B+Math.sqrt(D))/(2*A)])if(t>0&&t<1)splits.push(t);}
    splits.sort((a,b)=>a-b);
    for(let j=1;j<splits.length;j++){
      const t0=splits[j-1],t1=splits[j],mid=q(motionMix(a,b,(t0+t1)/2));
      if(mid[0]**2+mid[1]**2>=1){
        const p=motionMix(a,b,t0),r=motionMix(a,b,t1);
        if(!run.length)run.push(p);else if(Math.hypot(...motionSub(run.at(-1),p))>1e-7){end();run.push(p);}
        run.push(r);
      }else end();
    }
  }end();return out;
}
function motionGeometry(id,raw){
  const d=MOTION_BY_ID.get(id),p=motionConfig(id,raw);if(!p)return [];
  let seed=p.seed>>>0;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const parts=[],v=d.variant,zone=p.protected?p.zone:null;
  const path=p.path,first=path[0],last=path.at(-1),direction=motionNorm(motionSub(last,first)),normal=motionNormal(direction);
  const arc=motionArc(motionPathSample(path,v==="angular")),span=Math.max(.04,Math.hypot(...motionSub(last,first)));
  const radii=motionSub(last,first),radius=Math.max(.025,Math.hypot(...radii)),angle=Math.atan2(radii[1],radii[0]);
  const N=p.count,pointCount=31;
  const sampled=(f,n=pointCount)=>Array.from({length:n},(_,i)=>f(i/(n-1)));
  function stroke(name,pts,i,scale=1){
    if(parts.length>=64)return;
    const weight=p.thickness*scale*.017*(1+p.variation*(rand()-.5));
    const fade=1-p.fade*(N<=1?0:i/(N-1))*.93;
    if(p.reverse)pts=pts.slice().reverse();
    for(const run of motionClip(pts,zone,weight*1.3)){
      if(parts.length>=64)break;
      // Tapered ribbons are ordinary ink-filled editable polygons, so both
      // renderers see exactly the same paths; no canvas-only effects.
      const seq=run.length>32?sampled(motionArc(run),32):run;
      if(Math.hypot(...motionSub(seq[0],seq.at(-1)))<1e-8&&seq.length<3)continue;
      const sides=[[],[]];
      seq.forEach((q,j)=>{
        const tangent=motionNorm(motionSub(seq[Math.min(seq.length-1,j+1)],seq[Math.max(0,j-1)])),n=motionNormal(tangent);
        const t=j/(seq.length-1),width=weight*(1-p.taper*t)*.5;
        sides[0].push(motionAdd(q,motionMul(n,width)));sides[1].push(motionAdd(q,motionMul(n,-width)));
      });
      const part=normalizeFXPart({name:`${name} ${i+1}`,points:[...sides[0],...sides[1].reverse()],closed:true,fill:"ink",weight:0,opacity:fade});
      if(part)parts.push(part);
    }
  }
  for(let i=0;i<N;i++){
    const u=N===1?.5:v==="radial"&&p.spread===1?i/N:i/(N-1),s=(u-.5),jitter=(rand()-.5)*p.variation;
    const L=p.length*(1-p.variation*rand()*.65);
    let pts;
    if(v==="parallel"||v==="converge"){
      const offset=(s+jitter/N)*p.spread,begin=Math.max(0,(1-L)*rand()),end=Math.min(1,begin+L);
      pts=[begin,end].map(t=>motionAdd(motionMix(first,last,t),motionMul(normal,offset*(v==="converge"?1-p.convergence*t:1))));
    }else if(v==="radial"){
      const a=angle+(s+jitter/N)*2*Math.PI*p.spread,dir=[Math.cos(a),Math.sin(a)];
      const outer=radius*(1-jitter*.15),inner=outer*Math.max(0,p.inner);
      // Impact radiates from its contact; zoom converges inward. Reverse flips taper.
      pts=[motionAdd(first,motionMul(dir,inner)),motionAdd(first,motionMul(dir,inner+(outer-inner)*L))];
      if(d.family==="background")pts.reverse();
    }else if(v==="orbit"||v==="spiral"||v==="shock"){
      const r=radius*(1-p.spread*.86*u),start=angle+i*.13+jitter;
      const turns=v==="spiral"?Math.max(.65,p.frequency*.6):1;
      pts=sampled(t=>{const a=start+t*L*2*Math.PI*turns,rr=v==="spiral"?r*(.12+.88*t):r;return motionAdd(first,[Math.cos(a)*rr,Math.sin(a)*rr]);},32);
    }else if(v==="tumble"){
      const center=motionMix(first,last,u),r=Math.min(span*.19,.28)*(1-p.spread*.48*u),a0=angle+i*.6;
      pts=sampled(t=>motionAdd(center,[Math.cos(a0+t*L*2*Math.PI)*r,Math.sin(a0+t*L*2*Math.PI)*r*.85]),31);
    }else if(v==="dust"){
      const t=u,c=arc(t),r=.012+(.04+.06*rand())*(1-t)*p.spread;
      const pos=motionAdd(c,motionMul(normal,(rand()-.5)*p.spread*.7));
      pts=sampled(k=>{const a=k*Math.PI*1.65+rand()*.12;return motionAdd(pos,[Math.cos(a)*r,Math.sin(a)*r*.8]);},10);
    }else if(v==="bounce"){
      // Alternating contact / apex / contact points generate actual arches.
      // Vary height, not lateral displacement, so nested arcs meet at contact.
      const bounce=[path[0]],segments=Math.floor((path.length-1)/2),steps=Math.max(4,Math.floor(30/Math.max(1,segments)));
      for(let j=0;j<segments;j++){
        const a=path[j*2],b=path[j*2+2],middle=motionMix(a,b,.5);
        const peak=motionMix(middle,path[j*2+1],1+s*p.spread*1.7);
        // Quadratic Bézier through the actual draggable midpoint.
        const control=motionSub(motionMul(peak,2),middle);
        for(let k=1;k<=steps;k++){const t=k/steps;bounce.push(motionAdd(motionAdd(motionMul(a,(1-t)**2),motionMul(control,2*t*(1-t))),motionMul(b,t*t)));}
      }
      if(path.length%2===0)bounce.push(last);
      const route=motionArc(bounce);
      pts=p.length>=.999&&bounce.length<=32?bounce:sampled(t=>route(t*L),31);
    }else if(v==="ghost"){
      const offset=(u-.5)*p.spread*.8;
      pts=sampled(t=>motionAdd(arc(t*L),[offset,Math.sin(u*Math.PI)*p.amplitude*.35]));
    }else {
      const offset=s*p.spread*.7;
      const start=v==="skid"?(1-L)*rand():0;
      // Preserve exact angular control points for rebounds rather than rounding the corner.
      const sample=v==="angular"?[...path]:sampled(t=>arc(start+(1-start)*L*t));
      pts=sample.map((q,j)=>{
        const t=j/(sample.length-1),tan=motionNorm(motionSub(sample[Math.min(sample.length-1,j+1)],sample[Math.max(0,j-1)]));
        const wiggle=v==="wave"?Math.sin(t*Math.PI*2*p.frequency+i*.21)*p.amplitude:0;
        const taper=v==="skid"?.25+.75*t:1;
        return motionAdd(motionAdd(q,motionMul(normal,offset*taper)),motionMul(motionNormal(tan),wiggle));
      });
    }
    stroke(d.label,pts,i,v==="dust"?.6:1);
    if(v==="arrow"&&i===Math.floor(N/2)){
      const tip=p.reverse?pts[0]:pts.at(-1),prev=p.reverse?pts[1]:pts.at(-2),dir=motionNorm(motionSub(tip,prev)),n=motionNormal(dir);
      const base=motionAdd(tip,motionMul(dir,-.11*p.thickness));
      stroke("Arrow head",[motionAdd(base,motionMul(n,.055*p.thickness)),tip,motionAdd(base,motionMul(n,-.055*p.thickness))],i,1.3);
    }
  }
  return parts;
}
function rebuildMotion(e,raw=e.motion_params){
  const p=motionConfig(e.effect_id,raw);if(!p)return;
  // Keep the same parameter object while a property slider is being dragged.
  if(e.motion_params&&typeof e.motion_params==="object"){
    const old=e.motion_params;
    if(Array.isArray(old.path)&&old.path.length===p.path.length){old.path.forEach((q,i)=>{q[0]=p.path[i][0];q[1]=p.path[i][1];});p.path=old.path;}
    if(Array.isArray(old.zone)&&old.zone.length===4){p.zone.forEach((x,i)=>old.zone[i]=x);p.zone=old.zone;}
    Object.assign(old,p);
  }
  else e.motion_params=p;
  e.motion_mode="parametric";e.effect_parts=motionGeometry(e.effect_id,p);
}
function registerMotionPresets(){
  for(const d of MOTION_BY_ID.values()){
    const old=EFFECT_BY_ID.get(d.id);
    if(old?.motion_family)continue;
    if(old){EFFECT_BY_ID.set(d.id,{...old,motion_family:d.family,description:`${old.description||""} · ${MOTION_FAMILIES[d.family]} Motion Designer`});continue;}
    EFFECT_BY_ID.set(d.id,{id:d.id,label:d.label,category:"motion",description:`${MOTION_FAMILIES[d.family]} · original parameterized motion geometry`,aspect:d.aspect,parts:motionGeometry(d.id),text_box:[.5,.5,.6,.36],text:"",motion_family:d.family});
  }
}
function motionHandleHit(e,point,shift=false){
  if(e.motion_mode!=="parametric"||!MOTION_BY_ID.has(e.effect_id))return null;
  const m=e.motion_params;let best=null;
  const test=(q,mode,index,threshold=13)=>{const p=fxWorldPoint(e,q),d=Math.hypot(p.x-point.x,p.y-point.y);if(d<threshold&&(!best||d<best.d))best={mode,index,node:0,d};};
  if(!shift)m.path.forEach((q,i)=>test(q,"motion-path",i));
  if(m.protected){const [x,y,rx,ry]=m.zone;test([x,y],"motion-zone",0);test([x+rx,y],"motion-zone",1);test([x,y+ry],"motion-zone",2);}
  return best;
}
function drawMotionGuide(ctx,e){
  const m=e.motion_params,d=MOTION_BY_ID.get(e.effect_id);
  if(!m||!d)return;
  const points=m.path.map(q=>fxWorldPoint(e,q));
  ctx.save();ctx.strokeStyle="#45e0ed";ctx.lineWidth=1.5;ctx.setLineDash([6,4]);
  ctx.beginPath();points.forEach((q,i)=>i?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y));ctx.stroke();ctx.setLineDash([]);
  for(let i=0;i<points.length;i++){const q=points[i];ctx.beginPath();ctx.arc(q.x,q.y,6,0,Math.PI*2);ctx.fillStyle=i===0?"#f9bb67":"#45e0ed";ctx.fill();ctx.strokeStyle="#183941";ctx.stroke();}
  if(m.protected){
    const [x,y,rx,ry]=m.zone,c=fxWorldPoint(e,[x,y]);ctx.save();ctx.translate(c.x,c.y);ctx.rotate(e.rotation*Math.PI/180);
    ctx.beginPath();ctx.ellipse(0,0,rx*e.w,ry*e.h,0,0,Math.PI*2);ctx.strokeStyle="#b7ee82";ctx.setLineDash([5,4]);ctx.stroke();ctx.restore();
    for(const q of [[x,y],[x+rx,y],[x,y+ry]]){const p=fxWorldPoint(e,q);ctx.fillStyle="#b7ee82";ctx.fillRect(p.x-5,p.y-5,10,10);}
  }
  if(e.text.trim()){const q=fxWorldPoint(e,e.effect_text_box);ctx.fillStyle="#fa996a";ctx.fillRect(q.x-6,q.y-6,12,12);}
  ctx.restore();
}

function normalizeFXPart(p){
  if(!p||!Array.isArray(p.points))return null;
  const points=p.points.slice(0,64).filter(q=>Array.isArray(q)&&q.length===2).map(q=>q.map(v=>num(v??.5,.5,-1.5,2.5)));
  if(points.length<2)return null;
  const closed=p.closed===true&&points.length>=3;
  return {name:String(p.name||"Ink stroke").slice(0,80),points,closed,smooth:p.smooth===true,
    fill:closed&&["ink","paper"].includes(p.fill)?p.fill:"none",weight:num(p.weight??1,1,0,4),opacity:num(p.opacity??1,1,0,1)};
}
function normalizedFX(item){
  const p=EFFECT_BY_ID.get(item.effect_id)||{},e={...item};
  for(const [k,d,l,h] of [["x",80,-1000,2000],["y",70,-1000,3000],["w",280,20,2500],["h",140,20,2000],["rotation",0,-180,180],["opacity",1,0,1],["effect_weight",1,.1,4],["effect_fill_alpha",1,0,1],["effect_text_size",1,.15,3],["effect_text_outline",.8,0,8],["effect_text_angle",p.text_angle??0,-180,180]])e[k]=num(item[k]??d,d,l,h);
  const parts=Array.isArray(item.effect_parts)?item.effect_parts:p.parts||[];
  e.effect_parts=parts.slice(0,64).map(normalizeFXPart).filter(Boolean);
  const box=Array.isArray(item.effect_text_box)&&item.effect_text_box.length===4?item.effect_text_box:p.text_box||[.5,.5,.6,.36];
  e.effect_text_box=box.map((v,i)=>i<2?num(v??.5,.5,-1.5,2.5):num(v??(i===2?.6:.36),i===2?.6:.36,.03,2));
  e.effect_id=String(item.effect_id||"").slice(0,100);
  e.text=Array.from(String(item.text||"")).slice(0,120).join("");
  e.text_stroke=item.text_stroke||"#f6eedc";
  if(MOTION_BY_ID.has(e.effect_id)){
    if(item.motion_params||item.motion_mode==="parametric")e.motion_params=motionConfig(e.effect_id,item.motion_params);
    e.motion_mode=item.motion_mode==="parametric"?"parametric":"manual";
    if(e.motion_mode==="parametric"&&!Array.isArray(item.effect_parts))rebuildMotion(e);
  }
  return e;
}
function fxSamples(part){
  const pts=part.points,n=pts.length,closed=part.closed;
  if(!part.smooth||n<3)return closed?[...pts,pts[0]]:pts.slice();
  const at=i=>pts[closed?(i+n)%n:Math.max(0,Math.min(n-1,i))],out=[pts[0]];
  for(let i=0;i<(closed?n:n-1);i++){
    const a=at(i-1),b=at(i),c=at(i+1),d=at(i+2);
    for(let j=1;j<=8;j++){
      const t=j/8;
      out.push([0,1].map(k=>.5*(2*b[k]+(-a[k]+c[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t*t+(-a[k]+3*b[k]-3*c[k]+d[k])*t*t*t)));
    }
  }
  return out;
}
function fxWorldPoint(e,p){return rotatedElementPoint(e,(p[0]-.5)*e.w,(p[1]-.5)*e.h);}
function fxLocalPoint(e,p){
  const q=rotateLocal(p.x-e.x-e.w/2,p.y-e.y-e.h/2,0,0,-(e.rotation||0));
  return [num(q.x/e.w+.5,.5,-1.5,2.5),num(q.y/e.h+.5,.5,-1.5,2.5)];
}
function fxPartCenter(part){
  const xs=part.points.map(p=>p[0]),ys=part.points.map(p=>p[1]);
  return [(Math.min(...xs)+Math.max(...xs))/2,(Math.min(...ys)+Math.max(...ys))/2];
}
function fxWidth(e,part){return Math.max(.5,Math.min(e.w,e.h)*.021)*e.effect_weight*part.weight;}
function fxTextItem(e){
  const [x,y,w,h]=e.effect_text_box,p=fxWorldPoint(e,[x,y]),ww=Math.max(20,e.w*w),hh=Math.max(20,e.h*h);
  return {kind:"free_text",text:e.text,x:p.x-ww/2,y:p.y-hh/2,w:ww,h:hh,font:e.font||"bold",
    font_size:Math.max(6,Math.min(300,hh*.95*e.effect_text_size)),path_points:[[.02,.5],[.5,.5],[.98,.5]],
    fit_path:true,follow_path:false,size_start:1,size_mid:1,size_end:1,glyph_overrides:{},
    rotation:rotationAngle(e.rotation+e.effect_text_angle),opacity:e.opacity,color:e.color||"#32251f",
    stroke:e.text_stroke,stroke_width:e.effect_text_outline,outline_opacity:1};
}
function traceFX(ctx,e,part){
  ctx.beginPath();
  fxSamples(part).forEach((point,i)=>{const p=fxWorldPoint(e,point);if(i)ctx.lineTo(p.x,p.y);else ctx.moveTo(p.x,p.y);});
  if(part.closed)ctx.closePath();
}
function drawVectorEffect(ctx,item){
  const e=normalizedFX(item);
  for(const part of e.effect_parts){
    if(part.opacity<=0)continue;
    ctx.save();ctx.globalAlpha*=part.opacity;ctx.lineJoin="round";ctx.lineCap="round";
    traceFX(ctx,e,part);
    if(part.closed&&part.fill!=="none"){
      ctx.save();ctx.fillStyle=part.fill==="paper"?(e.fill||"#f6eedc"):(e.stroke||"#50352a");
      if(part.fill==="paper")ctx.globalAlpha*=e.effect_fill_alpha;
      ctx.fill();ctx.restore();
    }
    const sw=fxWidth(e,part);
    if(sw>0){ctx.strokeStyle=e.stroke||"#50352a";ctx.lineWidth=sw;ctx.stroke();}
    ctx.restore();
  }
  if(e.text.trim())drawFXText(ctx,e);
}
function drawFXText(ctx,e){
  const label=fxTextItem(e),word=freeTextChars(label).join("").trim();
  if(!word)return;
  const size=label.font_size;
  ctx.save();ctx.translate(label.x+label.w/2,label.y+label.h/2);ctx.rotate(label.rotation*Math.PI/180);
  ctx.textAlign="center";ctx.textBaseline="alphabetic";
  ctx.font=freeFont(label,size);
  let m=ctx.measureText(word),h=(m.actualBoundingBoxAscent??size*.72)+(m.actualBoundingBoxDescent??size*.18);
  const sw=label.stroke_width,fit=Math.min(1,label.w/Math.max(1,m.width+sw*2),label.h/Math.max(1,h+sw*2));
  ctx.font=freeFont(label,Math.max(1,size*fit));m=ctx.measureText(word);
  const y=((m.actualBoundingBoxAscent??size*fit*.72)-(m.actualBoundingBoxDescent??size*fit*.18))/2;
  ctx.lineJoin="round";
  if(sw>0){ctx.strokeStyle=label.stroke;ctx.lineWidth=sw*2;ctx.strokeText(word,0,y);}
  ctx.fillStyle=label.color;ctx.fillText(word,0,y);ctx.restore();
}
function makeFX(preset,yMax,style,point=null){
  const e=fresh("vector_effect",yMax,style);
  e.effect_id=preset.id;e.effect_parts=structuredClone(preset.parts);
  e.effect_text_box=structuredClone(preset.text_box);e.text=preset.text||"";
  e.font="bold";e.rotation=preset.rotation||0;e.effect_text_angle=preset.text_angle||0;
  const ratio=num(preset.aspect,1.2,.45,3.5),area=ratio>1.65?36000:49000;
  e.w=Math.round(Math.min(390,Math.sqrt(area*ratio)));e.h=Math.max(40,Math.round(e.w/ratio));
  if(point){e.x=Math.round(point.x-e.w/2);e.y=Math.round(point.y-e.h/2);}
  else{e.x=Math.max(12,Math.min(610,1000-e.w-20));e.y=Math.max(12,Math.min(120,yMax-e.h-15));}
  e.text_stroke=style==="classic"?"#ffffff":"#f6eedc";
  if(MOTION_BY_ID.has(e.effect_id))rebuildMotion(e);
  return normalizedFX(e);
}
// Editor-only handles. Gold diamonds move a complete component; blue nodes
// reshape the selected component. Orange handle moves the independent word.
function fxHandleHit(item,point,selectedPart,shift=false){
  const e=normalizedFX(item),parts=e.effect_parts;let best=null;
  const test=(p,mode,index,node,threshold)=>{
    const d=Math.hypot(point.x-p.x,point.y-p.y);
    if(d<threshold&&(!best||d<best.d))best={mode,index,node,d};
  };
  if(shift&&e.text.trim()){
    test(fxWorldPoint(e,e.effect_text_box),"fx-text",-1,-1,16);
    if(best)return best;
  }
  if(e.motion_mode==="parametric"&&MOTION_BY_ID.has(e.effect_id))return motionHandleHit(e,point,shift);
  if(!shift&&parts[selectedPart]){
    parts[selectedPart].points.forEach((p,i)=>test(fxWorldPoint(e,p),"fx-node",selectedPart,i,12));
    if(best)return best;
  }
  if(e.text.trim())test(fxWorldPoint(e,e.effect_text_box),"fx-text",-1,-1,11);
  parts.forEach((p,i)=>test(fxWorldPoint(e,fxPartCenter(p)),"fx-part",i,-1,11));
  return best;
}
function drawFXGuide(ctx,item,selectedPart){
  const e=normalizedFX(item),parts=e.effect_parts;
  if(e.motion_mode==="parametric"&&MOTION_BY_ID.has(e.effect_id)){drawMotionGuide(ctx,e);return;}
  ctx.save();
  if(parts[selectedPart]){
    const part=parts[selectedPart];
    ctx.setLineDash([4,3]);ctx.strokeStyle="#47d3e6";ctx.lineWidth=2;traceFX(ctx,e,part);ctx.stroke();ctx.setLineDash([]);
  }
  parts.forEach((part,i)=>{
    const p=fxWorldPoint(e,fxPartCenter(part)),r=i===selectedPart?6:4;
    ctx.beginPath();ctx.moveTo(p.x,p.y-r);ctx.lineTo(p.x+r,p.y);ctx.lineTo(p.x,p.y+r);ctx.lineTo(p.x-r,p.y);ctx.closePath();
    ctx.fillStyle=i===selectedPart?"#ffd67d":"#bd9a60";ctx.strokeStyle="#332c24";ctx.lineWidth=1.5;ctx.fill();ctx.stroke();
  });
  if(parts[selectedPart])parts[selectedPart].points.forEach(q=>{
    const p=fxWorldPoint(e,q);ctx.beginPath();ctx.arc(p.x,p.y,5,0,Math.PI*2);ctx.fillStyle="#45e0ed";ctx.strokeStyle="#183941";ctx.lineWidth=1.5;ctx.fill();ctx.stroke();
  });
  if(e.text.trim()){
    const p=fxWorldPoint(e,e.effect_text_box);ctx.fillStyle="#fa996a";ctx.strokeStyle="#542d26";ctx.lineWidth=1.5;
    ctx.fillRect(p.x-6,p.y-6,12,12);ctx.strokeRect(p.x-6,p.y-6,12,12);
  }
  ctx.restore();
}
function fxMovePart(item,index,dx,dy){
  const e=normalizedFX(item),part=e.effect_parts[index],l=rotateLocal(dx,dy,0,0,-e.rotation);
  if(part){
    const xs=part.points.map(q=>q[0]),ys=part.points.map(q=>q[1]);
    const dx=num(l.x/e.w,0,-1.5-Math.min(...xs),2.5-Math.max(...xs));
    const dy=num(l.y/e.h,0,-1.5-Math.min(...ys),2.5-Math.max(...ys));
    part.points=part.points.map(([x,y])=>[x+dx,y+dy]);
  }
  return e.effect_parts;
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
function mergeGroups(elements,includeConnections=false){
  const candidates=elements.filter(e=>e&&e.visible!==false&&["speech","thought"].includes(e.kind));
  const byId=new Map(candidates.map(e=>[e.id,e]));
  const adjacency=new Map(candidates.map(e=>[e.id,new Set()]));
  for(const e of candidates){
    for(const target of [e.merge_with,...(includeConnections?[e.connect_to]:[])]){
      if(target&&target!==e.id&&byId.has(target)){
        adjacency.get(e.id).add(target);adjacency.get(target).add(e.id);
      }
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
    e.tail_points,e.tail_width,e.tail_curve,e.trail_count,e.fill,e.stroke,e.stroke_width,e.opacity,e.fill_opacity,e.outline_opacity,e.outline_style,e.connect_to,e.connector_width,e.connector_curve,e.connector_start_anchor,e.connector_end_anchor]));
  if(MERGED_INK_CACHE.has(key))return MERGED_INK_CACHE.get(key);
  const shapes=[],points=[],bridges=connectionBridges(group);
  for(const e of group){
    const p=presetFor(e);if(!p)continue;
    const contour=inkContours(e,p),tails=e.kind==='thought'?[]:inkTailAttachments(contour,e,p),
      circles=e.kind==='thought'?thoughtTrail(contour,e,p):[];
    shapes.push({contour,tails,circles});points.push(...contour);
    for(const tail of tails)if(tail.kind!=='stem')points.push(tail.start,...tail.path);
    for(const [x,y,r] of circles)points.push([x-r,y-r],[x+r,y+r]);
  }
  for(const bridge of bridges)for(const q of bridge.maskPoints){
    const r=bridge.width/2;points.push([q[0]-r,q[1]-r],[q[0]+r,q[1]+r]);
  }
  if(!points.length)return null;
  const pad=bridges.length?Math.max(14,...group.map(e=>num(e.stroke_width??2.6,2.6,0,40)/2+4)):14;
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
  mctx.strokeStyle="#fff";mctx.fillStyle="#fff";
  for(const bridge of bridges)traceBridge(mctx,bridge,bridge.width);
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
  // Uniform clean, solid outlines are generated from the complete union.
  // Mixed ink/dash styles keep their independently editable balloon outlines.
  const uniform=bridges.length>0&&uniformConnectionOutline(group);
  const paintRing=(member,bridge=null)=>{
    const sw=num(member.stroke_width??2.6,2.6,0,40),alpha=num(member.opacity??1,1,0,1)*num(member.outline_opacity??1,1,0,1);
    if(sw<=0||alpha<=0)return;
    const ring=unionOutlineBitmap(maskPixels,width,height,sw),c=ring.getContext("2d");
    if(bridge){
      const region=document.createElement("canvas");region.width=width;region.height=height;
      const r=region.getContext("2d");r.translate(-minX,-minY);r.strokeStyle=r.fillStyle="#fff";
      traceBridge(r,bridge,bridge.width+sw*2,connectorLineStyle(member));
      c.globalCompositeOperation="destination-in";c.drawImage(region,0,0);
    }
    c.globalCompositeOperation="source-in";c.fillStyle=member.stroke||"#50352a";c.fillRect(0,0,width,height);
    ictx.save();ictx.globalAlpha=alpha;ictx.drawImage(ring,0,0);ictx.restore();
  };
  if(uniform)paintRing(master);
  else {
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
  for(const bridge of bridges)paintRing(bridge.source,bridge);
  }
  const result={ink,x:minX,y:minY};
  if(MERGED_INK_CACHE.size>10)MERGED_INK_CACHE.clear();
  MERGED_INK_CACHE.set(key,result);return result;
}
function drawLetteringScene(ctx,elements,onAssetLoad){
  const groups=mergeGroups(elements,true),groupOf=new Map();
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
  if(e.kind==="free_text"){drawFreeText(ctx,e);ctx.restore();return;}
  if(e.kind==="vector_effect"){drawVectorEffect(ctx,e);ctx.restore();return;}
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


function contourPoint(points,anchor){
  const f=((anchor%1+1)%1)*points.length,i=Math.floor(f),u=f-i,a=points[i],b=points[(i+1)%points.length];
  return [a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u];
}
function contourNormal(points,anchor,center){
  const a=contourPoint(points,anchor-1/points.length),b=contourPoint(points,anchor+1/points.length),q=contourPoint(points,anchor);
  let nx=b[1]-a[1],ny=a[0]-b[0],len=Math.hypot(nx,ny);
  if(len<1e-9){nx=q[0]-center.x;ny=q[1]-center.y;len=Math.hypot(nx,ny)||1;}
  if(nx*(q[0]-center.x)+ny*(q[1]-center.y)<0){nx=-nx;ny=-ny;}
  return [nx/len,ny/len];
}
function connectionEndpoints(source,target){
  const sp=presetFor(source),tp=presetFor(target);
  if(!sp||!tp)return null;
  const sc=inkContours(source,sp),tc=inkContours(target,tp);
  if(!sc.length||!tc.length)return null;
  const targetCenter={x:target.x+target.w/2,y:target.y+target.h/2};
  const sourceCenter={x:source.x+source.w/2,y:source.y+source.h/2};
  const a=source.connector_start_anchor==null?nearestContourAnchor(sc,targetCenter):num(source.connector_start_anchor,0,0,1);
  const b=source.connector_end_anchor==null?nearestContourAnchor(tc,sourceCenter):num(source.connector_end_anchor,0,0,1);
  return {start:contourPoint(sc,a),end:contourPoint(tc,b),startAnchor:a,endAnchor:b,startNormal:contourNormal(sc,a,sourceCenter),endNormal:contourNormal(tc,b,targetCenter)};
}
function connectionCurve(start,end,curve=.22,startNormal=null,endNormal=null){
  const dx=end[0]-start[0],dy=end[1]-start[1],len=Math.max(1,Math.hypot(dx,dy));
  const nx=-dy/len,ny=dx/len;
  const strength=Math.min(92,len*.20)*num(curve??.22,.22,0,1);
  const reach=Math.max(8,len*.38);
  const sn=startNormal||[dx/len,dy/len],en=endNormal||[-dx/len,-dy/len];
  const c1=[start[0]+sn[0]*reach+nx*strength,start[1]+sn[1]*reach+ny*strength];
  const c2=[end[0]+en[0]*reach+nx*strength,end[1]+en[1]*reach+ny*strength];
  const pts=[];
  for(let i=0;i<=32;i++){
    const t=i/32,s=1-t;
    pts.push([0,1].map(k=>s*s*s*start[k]+3*s*s*t*c1[k]+3*s*t*t*c2[k]+t*t*t*end[k]));
  }
  return pts;
}
function connectionBridges(elements){
  const valid=elements.filter(e=>e?.visible!==false&&["speech","thought"].includes(e?.kind));
  const lookup=new Map(valid.map(e=>[e.id,e]));
  return valid.flatMap(source=>{
    const target=lookup.get(source.connect_to);
    if(!target||target===source)return [];
    const ends=connectionEndpoints(source,target);if(!ends)return [];
    const width=num(source.connector_width??18,18,4,60);
    const points=connectionCurve(ends.start,ends.end,source.connector_curve??.22,ends.startNormal,ends.endNormal);
    // Extend the round caps into their own balloons; no visible bump is left
    // outside an attachment when the user slides the anchor around the contour.
    const inset=width/2+Math.max(2,num(source.stroke_width??2.6,2.6,0,40));
    const maskPoints=[[ends.start[0]-ends.startNormal[0]*inset,ends.start[1]-ends.startNormal[1]*inset],
      ...points,[ends.end[0]-ends.endNormal[0]*inset,ends.end[1]-ends.endNormal[1]*inset]];
    return [{source,target,...ends,width,points,maskPoints}];
  });
}
function connectorAnchorHit(elements,selected,point){
  if(!selected)return null;let best=null;
  for(const bridge of connectionBridges(elements)){
    if(bridge.source.id!==selected.id&&bridge.target.id!==selected.id)continue;
    for(const side of ["start","end","middle"]){
      const p=side==="middle"?bridge.points[Math.floor(bridge.points.length/2)]:bridge[side];
      if(side==="middle"&&Math.min(Math.hypot(p[0]-bridge.start[0],p[1]-bridge.start[1]),Math.hypot(p[0]-bridge.end[0],p[1]-bridge.end[1]))<22)continue;
      const d=Math.hypot(point.x-p[0],point.y-p[1]);
      if(d<14&&(!best||d<best.d))best={source:bridge.source,target:bridge.target,side,d};
    }
  }
  return best;
}
function drawConnectionGuides(ctx,elements,selected){
  if(!selected)return;
  for(const bridge of connectionBridges(elements)){
    if(bridge.source.id!==selected.id&&bridge.target.id!==selected.id)continue;
    ctx.save();ctx.strokeStyle="#bc8ff5";ctx.lineWidth=1.5;ctx.setLineDash([4,4]);
    ctx.beginPath();bridge.points.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.stroke();ctx.setLineDash([]);
    const mid=bridge.points[Math.floor(bridge.points.length/2)];
    const handles=[[bridge.start,"S"],[bridge.end,"T"]];
    if(Math.min(Math.hypot(mid[0]-bridge.start[0],mid[1]-bridge.start[1]),Math.hypot(mid[0]-bridge.end[0],mid[1]-bridge.end[1]))>=22)handles.push([mid,"M"]);
    for(const [p,label] of handles){
      ctx.fillStyle="#a57aec";ctx.strokeStyle="#fff2e1";ctx.lineWidth=2;
      ctx.fillRect(p[0]-8,p[1]-8,16,16);ctx.strokeRect(p[0]-8,p[1]-8,16,16);
      ctx.font="bold 10px Arial";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillStyle="#221a37";ctx.fillText(label,p[0],p[1]);
    }
    ctx.restore();
  }
}
function traceBridge(ctx,bridge,width,style="solid"){
  if(style!=="solid"){
    ctx.lineWidth=width;ctx.lineJoin="round";ctx.lineCap="butt";
    ctx.setLineDash(style==="dashed"?[13,9]:[27,7]);
    ctx.beginPath();bridge.points.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.stroke();ctx.setLineDash([]);return;
  }
  // Swept disks + explicit quads avoid gaps at nearly-collinear raster joins.
  const points=bridge.maskPoints||bridge.points,r=width/2;
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy);
    if(l<1e-9)continue;const nx=-dy*r/l,ny=dx*r/l;
    ctx.beginPath();ctx.moveTo(a[0]+nx,a[1]+ny);ctx.lineTo(b[0]+nx,b[1]+ny);
    ctx.lineTo(b[0]-nx,b[1]-ny);ctx.lineTo(a[0]-nx,a[1]-ny);ctx.closePath();ctx.fill();
  }
  for(const q of points){ctx.beginPath();ctx.arc(q[0],q[1],r,0,Math.PI*2);ctx.fill();}
}
function connectorLineStyle(e){
  const p=presetFor(e);
  const line=e.outline_style&&e.outline_style!=="preset"?e.outline_style:p?.shape?.line||"solid";
  return line==="dashed"?"dashed":line==="broken"||(e.ink_style||p?.shape?.ink_style)==="broken"?"broken":"solid";
}
function uniformConnectionOutline(group){
  const first=group[0],style=e=>[e.stroke||"#50352a",num(e.stroke_width??2.6,2.6,0,40),num(e.opacity??1,1,0,1),num(e.outline_opacity??1,1,0,1)];
  const key=JSON.stringify(style(first));
  return group.every(e=>connectorLineStyle(e)==="solid"&&(e.ink_style||presetFor(e)?.shape?.ink_style||"clean")==="clean"&&JSON.stringify(style(e))===key);
}
// Centered outline of the actual union, rather than strokes on the individual
// component edges. Sampling around the pixel makes join thickness independent
// of the connector width and leaves no crossbar at an attachment.
function unionOutlineBitmap(maskPixels,width,height,strokeWidth){
  const result=document.createElement("canvas");result.width=width;result.height=height;
  const c=result.getContext("2d"),image=c.createImageData(width,height);
  const r=Math.max(1,Math.round(strokeWidth/2)),d=Math.max(1,Math.round(r*Math.SQRT1_2));
  const offsets=[[r,0],[-r,0],[0,r],[0,-r],[d,d],[d,-d],[-d,d],[-d,-d]];
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const i=(y*width+x)*4;let lo=maskPixels[i+3],hi=lo;
    for(const [dx,dy] of offsets){
      const a=x+dx>=0&&x+dx<width&&y+dy>=0&&y+dy<height?maskPixels[((y+dy)*width+x+dx)*4+3]:0;
      lo=Math.min(lo,a);hi=Math.max(hi,a);
    }
    if(hi>lo){image.data[i]=image.data[i+1]=image.data[i+2]=255;image.data[i+3]=hi-lo;}
  }
  c.putImageData(image,0,0);return result;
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
        <button class="tecl-btn" data-act="fit" title="Fit to canvas">Fit</button><button class="tecl-btn" data-act="minus">−</button><span class="tecl-zoom">100%</span><button class="tecl-btn" data-act="plus">+</button>
        <button class="tecl-btn" data-act="import">Import JSON</button>
        <button class="tecl-btn" data-act="export">Export JSON</button>
        <span class="tecl-spacer"></span><span class="tecl-state">Editing inside ComfyUI</span>
        <button class="tecl-btn tecl-accent" type="button" data-act="info" title="Usage instructions, license, support and feature requests" aria-label="Info — help and support">ⓘ Info</button>
        <button class="tecl-btn" data-act="cancel">Cancel</button>
        <button class="tecl-btn tecl-primary" data-act="save">Save to node</button>
      </div>
      <div class="tecl-body">
        <aside class="tecl-left">
          <p class="tecl-paneltitle">Add elements <span style="font-size:10px;font-weight:400;text-transform:none;letter-spacing:0">· choose a category first</span></p>
          <button type="button" class="tecl-btn tecl-accent" style="width:100%;margin:4px 0 10px;padding:10px" data-act="free-text" title="Text without a balloon along a freely editable path">Aa · Free lettering</button>
          <div class="tecl-category-accordion" id="tecl-category-accordion">${categoryAccordionMarkup()}</div>
          <div class="tecl-theme-block">
            <label class="tecl-paneltitle" for="tecl-preset" style="display:block;margin-top:15px">Style for new elements</label>
            <select id="tecl-preset"><option value="empire">Valhalla · Sepia</option><option value="classic">Classic · Black and white</option></select>
          </div>
          <div class="tecl-layers"><p class="tecl-paneltitle">Layers (back → front)</p><div id="tecl-layerlist"></div></div>
          <div class="tecl-actions"><button class="tecl-btn" data-act="duplicate" title="Creates an independent copy with its own ID (Ctrl+D)">⧉ Duplicate</button><button class="tecl-btn tecl-danger" data-act="delete">Delete</button></div>
          <div class="tecl-actions" style="margin-top:6px"><button class="tecl-btn" data-act="copy" title="Copy the selected element to the editor clipboard (Ctrl+C)">Copy</button><button class="tecl-btn" data-act="paste" title="Paste as an independent new object (Ctrl+V)">Paste as new</button></div>
          <div class="tecl-actions" style="margin-top:6px"><button class="tecl-btn" data-act="back">Send backward</button><button class="tecl-btn" data-act="front">Bring forward</button></div>
        </aside>
        <div class="tecl-stage"><div class="tecl-hint" id="tecl-hint">Select a speech or thought balloon · RIGHT-CLICK = add tail · RED handle on outline = attachment · YELLOW handle above effect = rotate · colored handle = tail tip · DOUBLE-CLICK tail = add bend point · free lettering: drag blue points, Shift-drag letter · connected balloons: purple S/T/M handles · free text: magenta size handles, orange tips · vectors: drag gold parts, blue nodes or orange text · scroll = zoom.</div><canvas class="tecl-stagecanvas" id="tecl-canvas" width="1000" height="563"></canvas></div>
        <aside class="tecl-right"><p class="tecl-paneltitle">Properties</p><div id="tecl-properties"><div class="tecl-empty">Add an element from the left panel or select one on the image.</div></div></aside>
      </div>
      <div class="tecl-bottom"><span>The original image is not modified. · Ctrl+D: duplicate · Ctrl+C/V: copy/paste</span><span>To keep changes, click Save to node and save the ComfyUI workflow.</span><span>Loading the source preview does not require a workflow run; Queue Prompt is only needed for the final render.</span></div>
      <input id="tecl-import-file" type="file" accept=".json,application/json" style="display:none" />
    </div>`;
  document.body.append(modal);
  const $=selector=>modal.querySelector(selector);
  let data=parseLayout(w.value),chosen=null,selectedBend=null,selectedTail=null,history=[],future=[],drag=null,dirty=false;
  let selectedGlyph=0,selectedEffectPart=0;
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
  const setDirty=()=>{dirty=true;$(".tecl-state").textContent="Unsaved changes";};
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
    else{ctx.fillStyle="#30353a";ctx.fillRect(0,0,1000,yMax);ctx.textAlign="center";ctx.fillStyle="#e6d6be";ctx.font="21px Arial";ctx.fillText("No image loaded",500,yMax/2-12);ctx.font="15px Arial";ctx.fillText("Click Load connected image on the node first.",500,yMax/2+25);}
    drawLetteringScene(ctx,data.elements,draw);
    const e=selected();if(e){ctx.save();ctx.setLineDash([7,4]);ctx.lineWidth=2;ctx.strokeStyle="#26cfe1";
      if(["stamp","sfx","free_text","vector_effect"].includes(e.kind)){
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
      if(e.kind==="vector_effect")drawFXGuide(ctx,e,selectedEffectPart);
      if(e.kind==="free_text"){
        const g=freeGlyphLayout(e)[selectedGlyph];
        if(g){const p=rotatedElementPoint(e,g.x-e.x-e.w/2,g.y-e.y-e.h/2);
          ctx.save();ctx.setLineDash([3,3]);ctx.strokeStyle="#f6d087";ctx.lineWidth=2;ctx.beginPath();
          ctx.arc(p.x,p.y,Math.max(12,Math.min(100,g.size*.48)),0,Math.PI*2);ctx.stroke();ctx.restore();}
        drawFreePathGuide(ctx,e);
        drawFreeSizeGuide(ctx,e,selectedGlyph);
        drawFreeTipGuide(ctx,e);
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
      if(["speech","thought"].includes(e.kind))drawConnectionGuides(ctx,data.elements,e);
      ctx.restore();}
  }
  function refreshList(){
    const holder=$("#tecl-layerlist");holder.replaceChildren();
    for(let i=data.elements.length-1;i>=0;i--){const e=data.elements[i];const button=document.createElement("button");button.className=`tecl-layer${e.id===chosen?' active':''}`;button.type="button";
      const flag=document.createElement("span");flag.style.flex="0 0 16px";flag.textContent=e.kind==="vector_effect"?"✧":e.kind==="stamp"?"✶":e.kind==="sfx"?"✦":e.kind==="free_text"?"Aa":e.kind==="narration"?"▭":"◉";
      const title=document.createElement("span");title.textContent=e.kind==="vector_effect"?`FX: ${EFFECT_BY_ID.get(e.effect_id)?.label||"Custom effect"}${e.text?" · "+e.text.slice(0,22):""}`:`${e.kind}: ${(e.text||"").replaceAll("\n"," ").slice(0,38)}`;
      button.append(flag,title);button.onclick=()=>{chosen=e.id;selectedBend=null;selectedEffectPart=0;refresh();};holder.append(button);}
    if(!data.elements.length)holder.innerHTML='<div class="tecl-empty">No lettering yet.</div>';
  }
  function properties(){
    const target=$("#tecl-properties");target.replaceChildren();const e=selected();
    if(!e){target.innerHTML='<div class="tecl-empty">Select a balloon, text or narration box to edit it.</div>';return;}
    const field=(label,key,typ="text",opts={})=>{
      const wrap=document.createElement("div");const name=document.createElement("label");name.textContent=label;wrap.append(name);
      let input=typ==="textarea"?document.createElement("textarea"):typ==="select"?document.createElement("select"):document.createElement("input");
      if(typ==="select"){for(const [value,caption] of opts.options||[]){const option=document.createElement("option");option.value=value;option.textContent=caption;input.append(option);}}
      else if(typ!=="textarea")input.type=typ;
      if(opts.min!=null)input.min=opts.min;if(opts.max!=null)input.max=opts.max;if(opts.step!=null)input.step=opts.step;
      const owner=opts.owner||e;
      input.value=owner[key]??opts.defaultValue??"";
      input.dataset.teclField=key;
      const valueNote=typ==="range"&&(["free_text","vector_effect"].includes(e.kind)||["fill_opacity","outline_opacity","opacity"].includes(key))?document.createElement("small"):null;
      const valueCaption=()=>["opacity","fill_opacity","outline_opacity","free_bg_opacity","free_bg_border_opacity","dx","dy"].includes(key)?`${Math.round(Number(input.value)*100)}%`:String(input.value);
      if(valueNote){valueNote.style.cssText="display:inline-block;margin:4px 0 0;color:#b7c8d3;font-variant-numeric:tabular-nums";valueNote.textContent=valueCaption();}
      let committed=false;
      const ensure=()=>{if(!committed){commitUndo();committed=true;}};
      input.oninput=()=>{ensure();
        if(key==="preset_id"){
          const preset=VECTOR_BY_ID.get(input.value);
          if(preset)applyNewPresetStyle(e,preset);
          requestAnimationFrame(()=>{if(modal.isConnected)properties();});
        }else owner[key]=typ==="number"||typ==="range"?Number(input.value):input.value;
        if(opts.onEdit)opts.onEdit(owner[key]);
        if(key==="rotation"){
          for(const peer of target.querySelectorAll('[data-tecl-field="rotation"]')){
            if(peer!==input)peer.value=String(e.rotation??0);
          }
        }
        if(valueNote)valueNote.textContent=valueCaption();
        draw();refreshList();};
      input.onchange=()=>{committed=false;
        if(["free_text","vector_effect"].includes(e.kind)&&typ==="number"&&owner===e){e[key]=num(e[key],0,opts.min??-1000,opts.max??3000);input.value=e[key];}
        draw();if(opts.refresh)properties();};
      wrap.append(input);if(valueNote)wrap.append(valueNote);return wrap;};
    const append=(...els)=>els.forEach(el=>target.append(el));
    if(e.kind==="vector_effect"){
      if(!Array.isArray(e.effect_parts)&&!EFFECT_BY_ID.has(e.effect_id)){target.textContent="Loading vector effect…";return;}
      Object.assign(e,normalizedFX(e));
      const heading=label=>{const n=document.createElement("div");n.className="tecl-paneltitle";n.textContent=label;return n;};
      const note=txt=>{const n=document.createElement("small");n.style.cssText="display:block;color:#b7c8d3;line-height:1.45";n.textContent=txt;return n;};
      const button=(label,fn)=>{const n=document.createElement("button");n.className="tecl-btn";n.type="button";n.textContent=label;n.onclick=fn;return n;};
      const preset=EFFECT_BY_ID.get(e.effect_id);
      append(heading(preset?.label||"Custom vector effect"),
        note(e.motion_mode==="parametric"?"Drag the orange origin and blue direction / path points. Shift-drag the text handle if present. Drag elsewhere to move the whole effect.":"Gold diamonds: move individual components. Blue dots: reshape selected component. Shift-drag orange square: move text. Drag elsewhere to move the whole effect."),
        heading("1 · Effect styling"),
        field("Ink color","stroke","color"),field("Paper fill color","fill","color"),
        field("Paper fill opacity","effect_fill_alpha","range",{min:0,max:1,step:.05}),
        ...(e.motion_mode==="parametric"?[]:[field("Outline width multiplier","effect_weight","range",{min:.1,max:4,step:.05})]),
        field("Overall opacity","opacity","range",{min:0,max:1,step:.05}),
        field("Rotation (°)","rotation","range",{min:-180,max:180,step:1}));
      const grid=document.createElement("div");grid.className="tecl-pair";
      grid.append(field("X","x","number",{step:1}),field("Y","y","number",{step:1}),field("Width","w","number",{min:20,max:2500,step:1}),field("Height","h","number",{min:20,max:2000,step:1}));append(grid);
      const md=MOTION_BY_ID.get(e.effect_id);
      if(md){
        append(heading("2 · Motion Designer / "+MOTION_FAMILIES[md.family]));
        if(e.motion_mode!=="parametric"){
          append(note("Manual vector geometry. Rebuild from Motion Designer only when you want to replace these paths. Undo restores your exact edits."),
            button("Enable / rebuild Motion Designer",()=>{commitUndo();rebuildMotion(e);selectedEffectPart=0;refresh();}));
        }else{
          const m=e.motion_params,v=md.variant,rebuild=()=>rebuildMotion(e,m);
          append(note(MOTION_RADIAL.has(v)?"Drag the origin to place the focus / contact point and the blue point to set radius and direction.":v==="bounce"?"Alternate contact and apex points to shape each bounce. Double-click a guide segment to add a point; right-click to remove a point (2–8 points).":MOTION_ROUTE.has(v)?"Drag path points to direct movement. Double-click a guide segment to add a bend; right-click a point to remove it (2–8 points).":"Drag the origin and endpoint to set the direction and span."));
          const row=document.createElement("div");row.className="tecl-actions";row.style.flexWrap="wrap";
          for(const [name,values] of Object.entries(MOTION_STYLES))row.append(button(name,()=>{commitUndo();Object.assign(m,values);rebuild();refresh();}));
          append(note("Quick ink styles (keep your guide points)"),row);
          for(const [key,label,min,max,step] of MOTION_RANGES){
            if(key==="inner"&&v!=="radial"||key==="convergence"&&v!=="converge"||key==="amplitude"&&!["wave","ghost"].includes(v)||key==="frequency"&&!["wave","spiral"].includes(v)||key==="length"&&["angular","dust"].includes(v))continue;
            append(field(label,key,key==="seed"?"number":"range",{owner:m,min,max,step,onEdit:rebuild}));
          }
          append(field("Reverse taper / arrow direction","reverse","select",{owner:m,options:[["0","Forward"],["1","Reverse"]],onEdit:rebuild}),
            field("Protect face / subject","protected","select",{owner:m,options:[["0","Off"],["1","On · clear ellipse"]],onEdit:rebuild,refresh:true}));
          if(m.protected){
            append(note("Green handles: move and resize the clear zone. Shift-drag a green handle if it overlaps a guide point."),
              field("Protected horizontal radius","2","range",{owner:m.zone,min:.025,max:1.5,step:.01,onEdit:rebuild}),
              field("Protected vertical radius","3","range",{owner:m.zone,min:.025,max:1.5,step:.01,onEdit:rebuild}));
          }
          // Numeric coordinates make endpoints accessible without precise pointer work.
          m.path.forEach((q,i)=>{
            const pair=document.createElement("div");pair.className="tecl-pair";
            pair.append(field(`Point ${i+1} X`,"0","number",{owner:q,min:-1.5,max:2.5,step:.01,onEdit:rebuild,refresh:true}),
              field(`Point ${i+1} Y`,"1","number",{owner:q,min:-1.5,max:2.5,step:.01,onEdit:rebuild,refresh:true}));append(pair);
          });
          const motionTools=document.createElement("div");motionTools.className="tecl-actions";motionTools.style.flexWrap="wrap";
          motionTools.append(button("Shuffle pattern",()=>{commitUndo();m.seed=m.seed%999999+1;rebuild();refresh();}),
            button("Reset motion preset",()=>{commitUndo();delete e.motion_params;rebuildMotion(e);refresh();}),
            button("Edit individual components",()=>{commitUndo();e.motion_mode="manual";selectedEffectPart=0;refresh();}));
          append(motionTools,note("Motion Designer generates editable paths, not pixels. Freeze to manual mode to edit every component; use Undo to reverse a rebuild. Maximum 64 vector components per effect."));
        }
      }
      if(e.motion_mode!=="parametric"){
      append(heading(md?"3 · Edit components":"2 · Edit components"));
      if(e.effect_parts.length){
        selectedEffectPart=Math.max(0,Math.min(selectedEffectPart,e.effect_parts.length-1));
        const selector=document.createElement("select");selector.setAttribute("aria-label","Select effect component");
        e.effect_parts.forEach((part,i)=>{const opt=document.createElement("option");opt.value=String(i);opt.textContent=`${i+1} · ${part.name}`;selector.append(opt);});
        selector.value=String(selectedEffectPart);selector.onchange=()=>{selectedEffectPart=Number(selector.value);properties();draw();};append(selector);
        const part=e.effect_parts[selectedEffectPart];
        append(field("Component ink width","weight","range",{min:0,max:4,step:.05,owner:part}),field("Component opacity","opacity","range",{min:0,max:1,step:.05,owner:part}),
          field("Component fill","fill","select",{options:[["none","None"],["ink","Ink"],["paper","Paper"]],owner:part,onEdit:v=>{if(v!=="none"&&part.points.length>=3)part.closed=true;},refresh:true}),
          field("Path shape","smooth","select",{owner:{smooth:part.smooth?"yes":"no"},options:[["no","Angular"],["yes","Smooth"]],onEdit:v=>part.smooth=v==="yes"}),
          field("Closed path","closed","select",{owner:{closed:part.closed?"yes":"no"},options:[["no","Open"],["yes","Closed"]],onEdit:v=>{part.closed=v==="yes"&&part.points.length>=3;if(!part.closed)part.fill="none";},refresh:true}),
          note("Double-click a selected path segment to insert a node. Right-click a blue node to delete it."));
        const tools=document.createElement("div");tools.className="tecl-actions";
        tools.append(button("Duplicate part",()=>{if(e.effect_parts.length>=64)return;commitUndo();const c=structuredClone(part);c.points=c.points.map(([x,y])=>[num(x+.04,.5,-1.5,2.5),num(y+.04,.5,-1.5,2.5)]);e.effect_parts.splice(selectedEffectPart+1,0,c);selectedEffectPart++;refresh();}),
          button("Delete part",()=>{commitUndo();e.effect_parts.splice(selectedEffectPart,1);selectedEffectPart=Math.max(0,selectedEffectPart-1);refresh();}));
        append(tools);
      }
      const tools=document.createElement("div");tools.className="tecl-actions";
      tools.append(button("+ Add stroke",()=>{if(e.effect_parts.length>=64)return;commitUndo();e.effect_parts.push(normalizeFXPart({name:"Custom stroke",points:[[.20,.5],[.5,.32],[.8,.5]],smooth:true,weight:1}));selectedEffectPart=e.effect_parts.length-1;refresh();}),
        button("+ Add shape",()=>{if(e.effect_parts.length>=64)return;commitUndo();e.effect_parts.push(normalizeFXPart({name:"Custom shape",points:[[.30,.30],[.54,.21],[.73,.52],[.50,.73],[.27,.54]],closed:true,fill:"ink",weight:0}));selectedEffectPart=e.effect_parts.length-1;refresh();}));
      append(tools);
      if(preset)append(button("Reset vector geometry",()=>{commitUndo();e.effect_parts=structuredClone(preset.parts);selectedEffectPart=0;refresh();}));
      }
      append(heading(md?"Editable sound / text":"3 · Editable sound / text"),field("Text (optional)","text","textarea",{onEdit:v=>e.text=Array.from(v).slice(0,120).join(""),refresh:true}),
        field("Font","font","select",{options:[["bold","Bold"],["impact","Impact"],["comic","Comic"],["serif","Serif"],["sans","Sans"],["hand","Handwritten"]]}),
        field("Text color","color","color"),field("Text outline color","text_stroke","color"),field("Text outline width","effect_text_outline","range",{min:0,max:8,step:.2}),
        field("Text size multiplier","effect_text_size","range",{min:.15,max:3,step:.05}),field("Text rotation (°)","effect_text_angle","range",{min:-180,max:180,step:1}));
      const box=e.effect_text_box;
      for(const [i,desc,min,max] of [[0,"Text anchor X",-1.5,2.5],[1,"Text anchor Y",-1.5,2.5],[2,"Text span",.03,2],[3,"Text height",.03,2]])append(field(desc,String(i),"range",{min,max,step:.01,owner:box}));
      return;
    }
    if(e.kind==="free_text"){
      const heading=label=>{const node=document.createElement("div");node.className="tecl-paneltitle";node.textContent=label;return node;};
      const note=text=>{const node=document.createElement("small");node.style.cssText="display:block;color:#b7c8d3;line-height:1.4";node.textContent=text;return node;};
      const quick=(choices,apply)=>{
        const row=document.createElement("div");row.className="tecl-quick";row.style.flexWrap="wrap";
        for(const [key,name] of choices){const b=document.createElement("button");b.type="button";b.className="tecl-btn";
          b.style.cssText="padding:5px 7px;font-size:11px";b.textContent=name;
          b.onclick=()=>{commitUndo();apply(key);refresh();};row.append(b);}
        return row;
      };
      append(heading("Free lettering · no balloon"),
        field("Text (max. 120 characters, one line)","text","textarea",{refresh:true,onEdit:v=>{e.text=freeTextChars({text:v}).join("");for(const i of Object.keys(e.glyph_overrides||{}))if(Number(i)>=freeTextChars(e).length)delete e.glyph_overrides[i];}}),
        field("Font","font","select",{options:[["bold","Bold"],["serif","Serif"],["sans","Sans"],["comic","Comic"],["hand","Handwritten"],["impact","Impact"]]}),
        field("Base font size","font_size","number",{min:6,max:300,step:1}),
        heading("1 · Text path shape"),
        quick([["straight","Straight"],["rise","Rising"],["fall","Falling"],["arch","Arch"],["valley","Valley"],["wave","Wave"],["vertical","Vertical"]],key=>{
          e.path_points=structuredClone(FREE_PATHS[key]);e.follow_path=key!=="vertical";
        }),
        note("Drag the numbered blue points. Double-click the yellow line to add a point; right-click a point to remove it (2–12 points)."),
        field("Letter orientation","follow_path","select",{owner:{follow_path:e.follow_path!==false?"follow":"upright"},options:[["follow","Follow the curve"],["upright","Keep upright"]],onEdit:v=>{e.follow_path=v==="follow";}}),
        field("Auto-fit to path","fit_path","select",{owner:{fit_path:e.fit_path!==false?"yes":"no"},options:[["yes","On · prevent oversized letters"],["no","Off · unrestricted size"]],onEdit:v=>{e.fit_path=v==="yes";}}),
        heading("2 · Size profile"),
        quick([["constant","Constant"],["grow","Small → large"],["shrink","Large → small"],["dip","Large → small → large"],["peak","Small → large → small"]],key=>{
          [e.size_start,e.size_mid,e.size_end]=FREE_PROFILES[key];
        }),
        field("Start × base","size_start","range",{min:.15,max:3,step:.05}),
        field("Middle × base","size_mid","range",{min:.15,max:3,step:.05}),
        field("End × base","size_end","range",{min:.15,max:3,step:.05}),
        heading("3 · Shape individual letters"));
      const chars=freeTextChars(e);
      if(chars.length){
        selectedGlyph=Math.min(Math.max(0,selectedGlyph),chars.length-1);
        const glyphIndex=selectedGlyph;
        const selection=document.createElement("select");
        selection.setAttribute("aria-label","Select individual letter");
        chars.forEach((ch,i)=>{const option=document.createElement("option");option.value=String(i);option.textContent=`${i+1} · ${ch===" "?"(space)":ch}`;selection.append(option);});
        selection.value=String(glyphIndex);selection.onchange=()=>{selectedGlyph=Number(selection.value);properties();draw();};append(selection);
        const g={scale:1,contour_scale:1,stretch:1,stretch_y:1,angle:0,dx:0,dy:0,...e.glyph_overrides?.[glyphIndex]};
        const edit=(label,key,min,max,step)=>field(label,key,"range",{min,max,step,owner:g,onEdit:()=>{
          e.glyph_overrides??={};e.glyph_overrides[glyphIndex]={...g};
        }});
        append(edit("Letter size × (reflow)","scale",.15,3,.05),edit("Contour resize × (no reflow)","contour_scale",.15,4,.05),edit("Horizontal stretch ×","stretch",.25,3,.05),edit("Vertical stretch ×","stretch_y",.25,3,.05),
          edit("Extra tilt (°)","angle",-180,180,1),
          edit("Horizontal offset (% of width)","dx",-1,1,.01),
          edit("Vertical offset (% of height)","dy",-1,1,.01),
          quick([["letter","Reset letter"],["all","Reset all letters"]],key=>{if(key==="all")e.glyph_overrides={};else delete e.glyph_overrides?.[glyphIndex];}));
        append(note("Drag a magenta top/bottom point to resize just that letter and its contour, without moving the other letters. Shift-drag a letter to move it. Right-click a magenta point to reset its contour size. The yellow ring shows the selected letter."));
      }
      const f=normalizedFree(e);
      append(heading("4 · Background & outline"),
        field("Background shape","free_bg_enabled","select",{defaultValue:f.free_bg_enabled,options:[["no","None"],["yes","Follow letter contours"],["path","Follow path contour"]],refresh:true}),
        note(f.free_bg_enabled==="path"?"A continuous rounded band follows the full editable text path, adapting to letter size and stretch. Spaces are filled; individual letter offsets do not move the path.":"A single outline and fill follow the actual bent, stretched and sized letters. Overlapping backgrounds fuse without internal borders. Spaces remain open unless the margin joins them."));
      if(f.free_bg_enabled!=="no"){
        append(field("Background color","free_bg_color","color",{defaultValue:f.free_bg_color}),
          field("Background opacity","free_bg_opacity","range",{min:0,max:1,step:.05,defaultValue:f.free_bg_opacity}),
          field(f.free_bg_enabled==="path"?"Margin around path":"Margin around letters","free_bg_margin","range",{min:0,max:80,step:1,defaultValue:f.free_bg_margin}),
          field("Background border color","free_bg_border","color",{defaultValue:f.free_bg_border}),
          field("Background border width","free_bg_border_width","range",{min:0,max:30,step:.5,defaultValue:f.free_bg_border_width}),
          field("Background border opacity","free_bg_border_opacity","range",{min:0,max:1,step:.05,defaultValue:f.free_bg_border_opacity}));
      }
      if(f.free_bg_enabled==="path"){
        append(field("Tip curvature","free_bg_tip_curve","range",{min:0,max:1,step:.05,defaultValue:f.free_bg_tip_curve}),note("Drag the orange S (start) or E (end) diamond to create a smooth pointed end. The letters and blue path points stay fixed. Drag inward or right-click the diamond to restore the rounded end."),
          quick([["start","Round start"],["end","Round end"],["both","Round both ends"]],side=>{
            if(side!=="end")e.free_bg_start_tip=null;
            if(side!=="start")e.free_bg_end_tip=null;
          }));
      }
      append(heading("5 · Color & position"),
        field("Text color","color","color"),field("Letter outline","stroke","color"),
        field("Letter outline width (0 = none)","stroke_width","number",{min:0,max:40,step:.5}),
        field("Letter outline opacity","outline_opacity","range",{min:0,max:1,step:.05,defaultValue:1}),
        field("Opacity","opacity","range",{min:0,max:1,step:.05}),
        field("Overall rotation (°)","rotation","range",{min:-180,max:180,step:1}));
      const grid=document.createElement("div");grid.className="tecl-pair";
      grid.append(field("X","x","number",{step:1}),field("Y","y","number",{step:1}),field("Width","w","number",{min:20,max:2500,step:1}),field("Height","h","number",{min:20,max:2000,step:1}));append(grid);
      return;
    }

    if(e.kind==="speech"||e.kind==="thought"){
      const quick=document.createElement("div");quick.className="tecl-merge-controls";
      const button=document.createElement("button");button.type="button";button.className="tecl-btn tecl-accent";
      button.textContent="⧉ Duplicate balloon";
      button.title="Copies text, style, all tails and bend points into an independent object";
      button.onclick=()=>actions("duplicate");quick.append(button);
      const note=document.createElement("small");note.textContent="The copy is offset down and to the right, selected immediately and independently editable (Ctrl+D).";
      quick.append(note);append(quick);
    }
    if(e.kind!=="stamp")append(field("Text", "text", "textarea"));
    if(["speech","thought","narration","caption"].includes(e.kind))append(field("Speaker / Character ID (optional)","speaker"));
    if(e.kind!=="stamp")append(field("Font","font","select",{options:[["serif","Serif / European"],["sans","Sans"],["comic","Comic"],["hand","Handwritten / Segoe Print"],["impact","Impact / SFX"]]}));
    if(e.kind!=="stamp")append(field("Font size", "font_size","number",{min:6,max:300,step:1}));
    if(e.kind==="sfx")append(field("Lettered SFX style", "sfx_style", "select", {options:[["classic","Classic (v2 compatible)"],["brush","Brush Scream"],["tall","Tall Shout"],["outline","Outline Cry"],["scratch","Scratchy Yell"],["whisper","Rose Whisper"],["heavy","Heavy Impact"]]}));
    if(["speech","thought","narration","caption"].includes(e.kind)){
      const type=e.kind==="narration"?"caption":e.kind;
      const options=[...VECTOR_BY_ID.values()].filter(p=>p.kind===type).map(p=>[p.id,p.label]);
      if(options.length)append(field("Vector style · Library v2", "preset_id", "select", {options}));
      const p=presetFor(e);
      if(e.kind==="thought")append(field("Thought trail bubbles (1-8)","trail_count","number",{min:1,max:8,step:1,defaultValue:p?.tail?.count??3}));
      if(e.kind==="speech"||e.kind==="caption"||e.kind==="narration"){
        if(p?.tail?.type!=="none")append(field("Tail width (0.01-0.20)","tail_width","number",{min:.01,max:.2,step:.01,defaultValue:p?.tail?.width??.085}));
      }
      if(e.kind==="speech"||e.kind==="thought")append(field("Lobes / points", "lobes", "number", {min:3,max:36,step:1,defaultValue:p?.shape?.lobes??8}));
      if(e.kind==="speech"||e.kind==="thought")append(field("Shape variation (0-0.45)","amplitude","number",{min:0,max:.45,step:.01,defaultValue:p?.shape?.amplitude??.05}));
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
          ? `Merged: ${group.length} balloons · text and tails remain independent; fill follows the first balloon; outline properties remain editable per balloon.`
          : 'Overlap two balloons, then choose which balloon to merge outlines with.';
        section.append(explanation);
        if(candidates.length){
          const selector=document.createElement('select');selector.setAttribute('aria-label','Select overlapping balloon');
          for(const other of candidates){const option=document.createElement('option');
            option.value=other.id;option.textContent=`${other.kind}: ${String(other.text||'').slice(0,32)}`;
            selector.append(option);}
          const merge=document.createElement('button');merge.type='button';merge.className='tecl-btn tecl-accent';
          merge.textContent='⛓ Merge selected balloons';
          merge.onclick=()=>{const other=data.elements.find(item=>item.id===selector.value);
            if(!other||!balloonsOverlap(e,other))return;
            commitUndo();e.merge_with=other.id;
            if(e.connect_to===other.id)delete e.connect_to;
            if(other.connect_to===e.id)delete other.connect_to;
            refresh();};
          section.append(selector,merge);
        }else if(!group){const note=document.createElement('small');note.textContent='No overlapping speech or thought balloon found.';section.append(note);}
        if(group){const split=document.createElement('button');split.type='button';split.className='tecl-btn';
          split.textContent='↶ Unmerge group';
          split.onclick=()=>{commitUndo();for(const member of group)delete member.merge_with;refresh();};
          section.append(split);
        }
        append(section);
      }
      if(e.kind==="speech"||e.kind==="thought"){
        const targets=[["","No connected balloon"], ...data.elements
          .filter(o=>o.id!==e.id&&["speech","thought"].includes(o.kind))
          .map(o=>[o.id,`${o.kind}: ${String(o.text||"").replaceAll("\n"," ").slice(0,28)||o.id}`])];
        append(field("Connected balloon →", "connect_to", "select", {options:targets,refresh:true,onEdit:()=>{delete e.connector_start_anchor;delete e.connector_end_anchor;}}));
        if(e.connect_to){
          append(field("Connector width", "connector_width", "number", {min:4,max:60,step:1,defaultValue:18}));
          append(field("Connector curvature", "connector_curve", "range", {min:0,max:1,step:.05,defaultValue:.22}));
          const note=document.createElement("small");note.textContent="Drag the purple S / T handles along either outline, or M to move both anchors together. Width remains fixed. Both balloons and the bridge use one silhouette and shared fill.";append(note);
          const reset=document.createElement("button");reset.type="button";reset.className="tecl-btn";reset.textContent="Reset connector anchors";
          reset.onclick=()=>{commitUndo();delete e.connector_start_anchor;delete e.connector_end_anchor;refresh();};append(reset);
        }
      }
    }
    if(e.kind==="sfx"||e.kind==="stamp"){
      append(field("Rotation (degrees)","rotation","number",{min:-180,max:180,step:1}));
      append(field("Rotate effect (-180° to +180°)","rotation","range",{min:-180,max:180,step:1,defaultValue:0}));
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
      for(const [label,value] of [[zeroLabel,0],["25%",.25],["50%",.5],["Full",1]]){
        const button=document.createElement("button");button.className="tecl-btn";button.style.cssText="padding:5px 7px;font-size:11px";
        button.textContent=label;button.type="button";button.onclick=()=>{commitUndo();owner[key]=value;properties();draw();};row.append(button);
      }
      return row;
    };
    append(field("Text color", "color","color"));
    if(e.kind!=="sfx"&&e.kind!=="stamp"){
      const group=mergeGroups(data.elements,true).find(members=>members.some(member=>member.id===e.id));
      // A merged silhouette has one shared fill, while every member keeps
      // its own outline. Editing its fill on ANY selected member works.
      const fillOwner=group?.[0]||e;
      append(field(group?"Group fill color":"Fill color","fill","color",{owner:fillOwner}));
      append(field(group?"Group fill opacity":"Fill opacity","fill_opacity","range",{min:0,max:1,step:.05,defaultValue:presetFor(fillOwner)?.defaults?.fill_opacity??1,owner:fillOwner}));
      append(opacityQuick(fillOwner,"fill_opacity","No fill"));
    }
    append(field("Outline", "stroke","color"),field("Outline width", "stroke_width","number",{min:0,max:40,step:.5}));
    if(["speech","thought","caption","narration"].includes(e.kind)){
      append(field("Outline opacity","outline_opacity","range",{min:0,max:1,step:.05,defaultValue:1}));
      append(opacityQuick(e,"outline_opacity","No outline"));
      append(field("Outline style","outline_style","select",{options:[["preset","Follow vector style"],["solid","Solid line"],["dashed","Dashed line"],["broken","Broken line"]],defaultValue:e.outline_style||'preset'}));
    }
    append(field("Overall opacity (including outline and text)","opacity","range",{min:0,max:1,step:.05}));
    if(["speech","thought","caption","narration"].includes(e.kind)){
      const ink=presetFor(e);
      append(field("Ink style","ink_style","select",{defaultValue:ink?.shape?.ink_style||"clean",options:[["clean","Clean / geometric"],["quill","Quill (variable line)"],["hand_ink","Hand-drawn ink"],["brush","Heavy brush ink"],["fine","Fine / subtle"],["scratch","Scratchy / nervous"],["broken","Broken outline"]]}));
      append(field("Outline roughness","ink_roughness","range",{min:0,max:1,step:.05,defaultValue:ink?.shape?.ink_roughness??.1}));
      if(e.kind!=="thought" && ink?.tail?.type!=="none")append(field("Tail: natural curvature", "tail_curve", "range",{min:0,max:1,step:.05,defaultValue:ink?.tail?.curve??.4}));
    }
    const grid=document.createElement("div");grid.className="tecl-pair";
    grid.append(field("X", "x","number",{step:1}),field("Y", "y","number",{step:1}),field("Width", "w","number",{min:20,step:1}),field("Height", "h","number",{min:20,step:1}));
    append(grid);
    if((e.kind==="caption"||e.kind==="narration")&&presetFor(e)?.tail?.type!=="none"){
      const tail=document.createElement("div");tail.className="tecl-pair";
      tail.append(field("Tail X","tail_x","number",{step:1}),field("Tail Y","tail_y","number",{step:1}));append(tail);
    }
    if(e.kind==="speech"||e.kind==="thought"){
      const tips=tailHandles(e,presetFor(e)||{tail:{type:"pointed",width:.085}});
      const label=document.createElement("div");label.className="tecl-paneltitle";
      label.textContent=`Tails: ${tips.length} · red handle on outline = attachment · right-click = add tail · double-click = add bend point`;append(label);
      if(activeTail(e)){
        const tailTools=document.createElement('div');tailTools.className='tecl-actions';
        const kill=document.createElement('button');kill.type='button';kill.className='tecl-btn tecl-danger';kill.textContent='🗑 Delete selected tail';
        kill.onclick=()=>deleteActiveTail();
        tailTools.append(kill);append(tailTools);
      }
      tips.forEach(([x,y],idx)=>{
        const wrap=document.createElement("div");wrap.className="tecl-pair";
        for(const [coord,value] of [["X",x],["Y",y]]){
          const label=document.createElement("label");label.textContent=`Tail ${idx+1} ${coord}`;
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
        const label=document.createElement("span");label.textContent=`Bend point ${selectedBend.bendIndex+1} on tail ${selectedBend.tailIndex+1} — (${Math.round(bend.x)}, ${Math.round(bend.y)})`;
        const remove=document.createElement("button");remove.type="button";
        remove.textContent="✕ Delete selected bend point";
        remove.title="Delete only this bend point (also: Delete / Backspace)";
        remove.onclick=deleteActiveBend;tools.append(label,remove);append(tools);
      }
    }
  }
  function refresh(){const e=selected();if(e?.kind==="vector_effect")selectedEffectPart=Math.max(0,Math.min(selectedEffectPart,(e.effect_parts?.length||0)-1));draw();refreshList();properties();}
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
  function addEffect(preset,point=null){
    if(data.elements.length>=150){window.alert("Maximum 150 lettering objects per panel.");return;}
    commitUndo();const e=makeFX(preset,yMax,$("#tecl-preset").value,point);
    data.elements.push(e);chosen=e.id;selectedEffectPart=0;selectedBend=null;selectedTail=null;refresh();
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
  function categoryEntries(category,filter="",family="all"){
    const config=LIBRARY_CATEGORIES.find(item=>item.id===category);
    if(!config)return [];
    const words=filter.trim().toLowerCase();
    if(config.kind){
      return [...VECTOR_BY_ID.values()]
        .filter(p=>p.kind===config.kind&&(!words||`${p.label} ${p.id} ${p.recommended_usage||""} ${p.group||""}`.toLowerCase().includes(words)));
    }
    return [...EFFECT_BY_ID.values(),...ASSETS].filter(a=>a.category===category&&(!["motion","symbols"].includes(category)||family==="all"||(family==="raster"?!a.parts:(category==="motion"?MOTION_BY_ID.get(a.id)?.family:a.family)===family))&&(!words||`${a.label} ${a.id} ${a.description||""} ${a.parts?"vector editable":"stamp raster"} ${MOTION_FAMILIES[MOTION_BY_ID.get(a.id)?.family]||EXPRESSION_FAMILIES[a.family]||""}`.toLowerCase().includes(words)));
  }
  function renderGallery(category=expandedCategory){
    if(!category)return;
    const panel=accordion.querySelector(`[data-category="${category}"]`);
    const gallery=panel?.querySelector("[data-category-gallery]");
    const search=panel?.querySelector("[data-category-search]");
    if(!gallery||!search)return;
    gallery.replaceChildren();
    const entries=categoryEntries(category,search.value,(category==="motion"?panel.querySelector("[data-motion-family]")?.value:category==="symbols"?panel.querySelector("[data-expression-family]")?.value:null)||"all");
    const config=LIBRARY_CATEGORIES.find(item=>item.id===category);
    if(config?.kind){
      for(const preset of entries){
        const button=document.createElement("button");button.className="tecl-art";button.type="button";
        button.title=`${preset.label} — ${preset.recommended_usage||""} · click to add/apply`;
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
        if(Array.isArray(asset.parts)){
          button.title=`${asset.label} — ${asset.description} · Click or drag to canvas`;
          button.draggable=true;
          button.addEventListener("dragstart",evt=>{evt.dataTransfer.setData(FX_DRAG_TYPE,asset.id);evt.dataTransfer.effectAllowed="copy";});
          const view=document.createElement("canvas");view.width=200;view.height=125;const c=view.getContext("2d");
          const ratio=num(asset.aspect,1.2,.45,3.5),w=Math.min(164,103*ratio),h=w/ratio;
          c.fillStyle="#f6eedc";c.fillRect(0,0,view.width,view.height);
          const sample={...makeFX(asset,yMax,"empire"),x:(200-w)/2,y:(125-h)/2,w,h,stroke:"#50352a",color:"#32251f",fill:"#f6eedc",effect_text_outline:.4};
          if((MOTION_BY_ID.has(asset.id)||asset.category==="symbols")&&sample.effect_parts.length){
            const points=sample.effect_parts.flatMap(part=>part.points),xs=points.map(q=>q[0]),ys=points.map(q=>q[1]);
            const l=Math.min(...xs),r=Math.max(...xs),t=Math.min(...ys),b=Math.max(...ys);
            const scale=Math.min(176/Math.max(1,(r-l)*w),103/Math.max(1,(b-t)*h));
            sample.w=w*scale;sample.h=h*scale;sample.x=100-(l+r)*sample.w/2;sample.y=62.5-(t+b)*sample.h/2;
          }
          drawElement(c,sample,()=>{});
          const caption=document.createElement("span");caption.textContent=`✧ ${asset.label}`;
          const badge=document.createElement("small");badge.textContent=MOTION_BY_ID.has(asset.id)?`${MOTION_FAMILIES[MOTION_BY_ID.get(asset.id).family].toUpperCase()} · DRAG`:asset.family?`${EXPRESSION_FAMILIES[asset.family].toUpperCase()} · DRAG`:"VECTOR · DRAG";badge.style.cssText="font-size:9px;letter-spacing:.6px;color:#7cbdbb";
          button.append(view,caption,badge);button.onclick=()=>addEffect(asset);gallery.append(button);continue;
        }
        const image=document.createElement("img");image.loading="lazy";image.src=assetUrl(asset);image.alt=asset.label;
        const caption=document.createElement("span");caption.textContent=asset.label;
        button.append(image,caption);button.onclick=()=>addArt(asset);gallery.append(button);
      }
    }
    if(!entries.length){const msg=document.createElement("div");msg.className="tecl-empty";
      msg.textContent="No styles found. Try a different search term.";gallery.append(msg);}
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
  accordion.querySelectorAll("[data-motion-family]").forEach(input=>input.addEventListener("change",()=>renderGallery("motion")));
  accordion.querySelectorAll("[data-expression-family]").forEach(input=>input.addEventListener("change",()=>renderGallery("symbols")));
  Promise.all([ensureAssets(),ensureVectorLibrary(),ensureEffectLibrary()]).then(()=>{
    if(!modal.isConnected)return;
    data.elements.forEach(e=>{upgradeElement(e,VECTOR_BY_ID);if(e.kind==="vector_effect")Object.assign(e,normalizedFX(e));});
    data.version=2;data.library=`${DISPLAY_NAME} v${STUDIO_VERSION}`;
    refresh();renderGallery();
  });
  function actions(action){
    const i=data.elements.findIndex(e=>e.id===chosen);
    if(action==="free-text"){if(data.elements.length>=150){window.alert("Maximum 150 lettering objects per panel.");return;}selectedGlyph=0;add("free_text");return;}
    if(action==="info"){showSpeechStudioInfo(modal.querySelector('[data-act="info"]'));return;}
    if(action==="fit"){fitEditor();return;}
    if(action==="plus"){applyZoom(displayZoom*1.2);return;}
    if(action==="minus"){applyZoom(displayZoom/1.2);return;}
    if(action==="undo"){if(history.length){future.push(JSON.stringify(data));data=JSON.parse(history.pop());if(!data.elements.some(e=>e.id===chosen))chosen=null;selectedBend=null;selectedTail=null;setDirty();refresh();}return;}
    if(action==="redo"){if(future.length){history.push(JSON.stringify(data));data=JSON.parse(future.pop());if(!data.elements.some(e=>e.id===chosen))chosen=null;selectedBend=null;selectedTail=null;setDirty();refresh();}return;}
    if(action==="copy"&&i>=0){
      copiedElement=structuredClone(data.elements[i]);pasteCount=0;
      // Copy is read-only; preserve undo history and current panel layout.
      $(".tecl-state").textContent="Copied · Ctrl+V to paste as a new object";
      return;
    }
    if(action==="paste"&&copiedElement){
      if(data.elements.length>=150){window.alert("Maximum 150 lettering objects per panel.");return;}
      const shift=32*(1+pasteCount%8);
      const obj=cloneLetteringElement(copiedElement,fresh("speech",yMax,"empire").id,shift,shift);
      commitUndo();data.elements.push(obj);
      pasteCount++;
      chosen=obj.id;selectedBend=null;selectedTail=null;refresh();return;
    }
    if(action==="duplicate"&&i>=0){
      if(data.elements.length>=150){window.alert("Maximum 150 lettering objects per panel.");return;}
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
    if(action==="cancel"){if(!dirty||window.confirm("Discard changes?"))close();}
  }
  modal.querySelectorAll("[data-act]").forEach(b=>b.addEventListener("click",()=>actions(b.dataset.act)));
  $("#tecl-import-file").onchange=async evt=>{
    const file=evt.target.files?.[0];if(!file)return;
    try{const text=await file.text();const parsed=parseLayout(text);if(!parsed.elements.length&&!JSON.parse(text)?.elements)throw new Error("Invalid layout file");commitUndo();data=parsed;chosen=null;selectedBend=null;refresh();}
    catch(err){window.alert("Could not open layout: "+err.message);}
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
  canvas.addEventListener("dragover",evt=>{
    if(Array.from(evt.dataTransfer?.types||[]).includes(FX_DRAG_TYPE)){evt.preventDefault();evt.stopPropagation();evt.dataTransfer.dropEffect="copy";}
  });
  canvas.addEventListener("drop",evt=>{
    const id=evt.dataTransfer?.getData(FX_DRAG_TYPE),preset=EFFECT_BY_ID.get(id);
    if(!preset)return;evt.preventDefault();evt.stopPropagation();addEffect(preset,mousePosition(evt));
  });
  function freeHandleIndex(e,p){
    if(e?.kind!=="free_text")return -1;
    return normalizedFree(e).path_points.findIndex(q=>{const h=freePathHandle(e,q);return Math.hypot(p.x-h.x,p.y-h.y)<15;});
  }
  function freeSegmentHit(e,p){
    if(e?.kind!=="free_text")return null;
    const samples=freePathSamples(normalizedFree(e)).map(q=>({...rotatedElementPoint(e,q.x-e.x-e.w/2,q.y-e.y-e.h/2),segment:q.segment}));
    let nearest=null;
    for(let j=1;j<samples.length;j++){
      const a=samples[j-1],b=samples[j],hit=distanceToSegment(p,[a.x,a.y],[b.x,b.y]);
      if(hit.distance<14&&(!nearest||hit.distance<nearest.distance))nearest={...hit,segment:b.segment};
    }
    return nearest;
  }
  function hitElement(p){
    for(let i=data.elements.length-1;i>=0;i--){const e=data.elements[i];if(e.visible===false)continue;
      if(["stamp","sfx","free_text","vector_effect"].includes(e.kind)){
        if(pointInRotatedElement(p,e,5))return e;
        if(e.kind==="vector_effect"&&normalizedFX(e).effect_parts.some(part=>part.points.some(q=>{const v=fxWorldPoint(e,q);return Math.hypot(p.x-v.x,p.y-v.y)<12;})))return e;
        if(e.kind==="free_text"&&freePathBackgroundHit(e,p))return e;
        if(e.kind==="free_text"&&freeGlyphLayout(e).some(g=>{
          if(!g.glyph.trim())return false;
          const q=rotatedElementPoint(e,g.x-e.x-e.w/2,g.y-e.y-e.h/2);
          const local=rotateLocal(p.x-q.x,p.y-q.y,0,0,-(g.angle+(e.rotation||0)));
          return Math.abs(local.x)<=g.size*g.stretch*.6+5&&Math.abs(local.y)<=g.size*g.stretch_y*.6+5;
        }))return e;
      }else if(p.x>=e.x-5&&p.x<=e.x+e.w+5&&p.y>=e.y-5&&p.y<=e.y+e.h+5)return e;}
    return null;
  }
  // Right-click anywhere on the panel creates an independent, editable tail
  // on the SELECTED balloon (not on the object under the mouse pointer).
  // No default browser context menu should obscure the clicked position.
  canvas.addEventListener("contextmenu",evt=>{
    const e=selected();
    if(e?.kind==="vector_effect"){
      evt.preventDefault();evt.stopPropagation();const hit=fxHandleHit(e,mousePosition(evt),selectedEffectPart);
      if(e.motion_mode==="parametric"){
        const d=MOTION_BY_ID.get(e.effect_id),m=e.motion_params;
        if(MOTION_ROUTE.has(d?.variant)&&hit?.mode==="motion-path"&&m.path.length>2){commitUndo();m.path.splice(hit.index,1);rebuildMotion(e);refresh();}
        return;
      }
      if(hit?.mode==="fx-node"){const part=e.effect_parts[hit.index];if(part&&part.points.length>(part.closed?3:2)){commitUndo();part.points.splice(hit.node,1);refresh();}}
      return;
    }
    if(e?.kind==="free_text"){
      const point=mousePosition(evt),index=freeHandleIndex(e,point),tip=freePathTipHit(e,point);
      evt.preventDefault();evt.stopPropagation();
      if(tip){if(e["free_bg_"+tip.side+"_tip"]){commitUndo();e["free_bg_"+tip.side+"_tip"]=null;refresh();}return;}
      const sizeHit=freeSizeHandleHit(e,point,selectedGlyph);
      if(sizeHit&&(index<0||Math.hypot(point.x-freePathHandle(e,e.path_points[index]).x,point.y-freePathHandle(e,e.path_points[index]).y)>sizeHit.d+2)){
        const g=e.glyph_overrides?.[sizeHit.index];
        if(g&&g.contour_scale!==1){commitUndo();g.contour_scale=1;refresh();}return;
      }
      if(index>=0&&e.path_points.length>2){commitUndo();e.path_points.splice(index,1);refresh();}
      return;
    }
    if(!e||!["speech","thought"].includes(e.kind))return;
    evt.preventDefault();evt.stopPropagation();
    const point=mousePosition(evt);
    const current=tailHandles(e,presetFor(e)||{tail:{type:"pointed"}});
    if(current.length>=32){window.alert("Maximum 32 tails per balloon.");return;}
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
    const e=selected();
    if(e?.kind==="vector_effect"){
      if(e.motion_mode==="parametric"){
        const d=MOTION_BY_ID.get(e.effect_id),m=e.motion_params,point=mousePosition(evt);
        if(!MOTION_ROUTE.has(d?.variant)||m.path.length>=8||motionHandleHit(e,point))return;
        let best=null;
        for(let i=1;i<m.path.length;i++){
          const a=fxWorldPoint(e,m.path[i-1]),b=fxWorldPoint(e,m.path[i]),dist=distanceToSegment(point,[a.x,a.y],[b.x,b.y]).distance;
          if(dist<18&&(!best||dist<best.dist))best={i,dist};
        }
        if(best){evt.preventDefault();evt.stopPropagation();commitUndo();m.path.splice(best.i,0,fxLocalPoint(e,point));rebuildMotion(e);refresh();}
        return;
      }
      const part=e.effect_parts?.[selectedEffectPart];if(!part||part.points.length>=64)return;
      const point=mousePosition(evt),hit=fxHandleHit(e,point,selectedEffectPart);
      if(hit?.mode==="fx-node")return;
      let best=null;
      const sampled=fxSamples(part),stride=part.smooth&&part.points.length>=3?8:1;
      for(let j=1;j<sampled.length;j++){
        const a=fxWorldPoint(e,sampled[j-1]),b=fxWorldPoint(e,sampled[j]),dist=distanceToSegment(point,[a.x,a.y],[b.x,b.y]).distance;
        const i=Math.floor((j-1)/stride);
        if(dist<18&&(!best||dist<best.dist))best={i,dist};
      }
      if(best){evt.preventDefault();evt.stopPropagation();commitUndo();part.points.splice(best.i+1,0,fxLocalPoint(e,point));refresh();}
      return;
    }
    if(e?.kind==="free_text"){
      const point=mousePosition(evt),hit=freeSegmentHit(e,point);
      if(!hit||freeHandleIndex(e,point)>=0||freePathTipHit(e,point)||freeSizeHandleHit(e,point,selectedGlyph)||e.path_points.length>=12)return;
      evt.preventDefault();evt.stopPropagation();commitUndo();
      e.path_points.splice(hit.segment+1,0,freeLocalPoint(e,point));refresh();return;
    }
    if(!e||!["speech","thought"].includes(e.kind))return;
    const point=mousePosition(evt),hit=findArrow(point,e);
    if(!hit)return;
    const old=e.tail_points?.[hit.tailIndex]?.bend_points||[];
    if(old.length>=24){window.alert("Maximum 24 bend points per tail.");return;}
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
    let mode=null,item=e,sizeHandle=null;
    const connector=connectorAnchorHit(data.elements,e,p);
    if(connector){item=connector.source;mode="connector-"+connector.side;}
    if(!mode&&e?.kind==="free_text"&&!evt.shiftKey){
      const hit=freePathTipHit(e,p);
      if(hit)mode="free-bg-tip:"+hit.side;
      else{
        const sizeHit=freeSizeHandleHit(e,p,selectedGlyph),blue=freeHandleIndex(e,p);
        if(sizeHit&&(blue<0||Math.hypot(p.x-freePathHandle(e,e.path_points[blue]).x,p.y-freePathHandle(e,e.path_points[blue]).y)>sizeHit.d+2)){
          selectedGlyph=sizeHit.index;sizeHandle=sizeHit;mode="free-size:"+sizeHit.index+":"+sizeHit.side;
        }
      }
    }
    if(!mode&&e&&(["stamp","sfx","free_text","vector_effect"].includes(e.kind))){
      const grip=rotationGrip(e),corner=rotatedBottomRight(e);
      if(Math.hypot(p.x-grip.x,p.y-grip.y)<18)mode="rotate";
      else if(Math.hypot(p.x-corner.x,p.y-corner.y)<19)mode="resize-rotated";
    }
    if(!mode&&e?.kind==="vector_effect"){
      const hit=fxHandleHit(e,p,selectedEffectPart,evt.shiftKey);
      if(hit){if(hit.index>=0&&hit.mode.startsWith("fx-"))selectedEffectPart=hit.index;mode=hit.mode==="fx-text"?"fx-text":`${hit.mode}:${hit.index}:${hit.node}`;}
    }
    if(!mode&&e?.kind==="free_text"){
      const index=freeHandleIndex(e,p);
      if(index>=0&&!evt.shiftKey)mode=`free-path:${index}`;
      // Shift+drag a glyph to reposition just that letter, rather than the path.
      else if(evt.shiftKey){
        const glyphs=freeGlyphLayout(e);
        let best=null;
        for(const g of glyphs){if(!g.glyph.trim())continue;
          const q=rotatedElementPoint(e,g.x-e.x-e.w/2,g.y-e.y-e.h/2),d=Math.hypot(p.x-q.x,p.y-q.y);
          if(d<Math.max(15,g.size*.55)&&(!best||d<best.d))best={index:g.index,d};
        }
        if(best){selectedGlyph=best.index;mode=`free-glyph:${best.index}`;}
      }
    }
    if(e&&!mode){if(["speech","thought","caption","narration"].includes(e.kind)){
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
      if(!mode&&!["stamp","sfx","free_text","vector_effect"].includes(e.kind)&&Math.hypot(p.x-(e.x+e.w),p.y-(e.y+e.h))<20)mode="resize";
      if(!mode&&findArrow(p,e)){
        // Don't deselect the balloon on the first click of a double-click.
        evt.preventDefault();return;
      }
    }
    if(!mode){item=hitElement(p);mode=item?"move":null;}
    if(!item){chosen=null;selectedBend=null;selectedTail=null;refresh();return;}
    if(chosen!==item.id){selectedBend=null;selectedTail=null;selectedEffectPart=0;}
    if(!mode?.startsWith("bend:"))selectedBend=null;
    chosen=item.id;drag={mode,start:p,base:structuredClone(item),id:item.id,snapshotted:false,sizeHandle};canvas.setPointerCapture(evt.pointerId);refresh();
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
      }else if(drag.mode.startsWith("motion-path:")){
        const index=Number(drag.mode.split(":")[1]),m=structuredClone(b.motion_params);
        m.path[index]=fxLocalPoint(b,p);rebuildMotion(e,m);
      }else if(drag.mode.startsWith("motion-zone:")){
        const index=Number(drag.mode.split(":")[1]),m=structuredClone(b.motion_params),q=fxLocalPoint(b,p);
        if(index===0){m.zone[0]=q[0];m.zone[1]=q[1];}
        else if(index===1)m.zone[2]=num(Math.abs(q[0]-m.zone[0]),.2,.025,1.5);
        else m.zone[3]=num(Math.abs(q[1]-m.zone[1]),.2,.025,1.5);
        rebuildMotion(e,m);
      }else if(drag.mode.startsWith("fx-part:")){
        const index=Number(drag.mode.split(":")[1]);e.effect_parts=fxMovePart(b,index,dx,dy);
      }else if(drag.mode.startsWith("fx-node:")){
        const [,index,node]=drag.mode.split(":").map(Number);e.effect_parts=structuredClone(b.effect_parts);
        const part=e.effect_parts[index];if(part)part.points[node]=fxLocalPoint(b,p);
      }else if(drag.mode==="fx-text"){
        e.effect_text_box=structuredClone(b.effect_text_box);
        const local=rotateLocal(dx,dy,0,0,-(b.rotation||0));e.effect_text_box[0]=num(b.effect_text_box[0]+local.x/b.w,.5,-1.5,2.5);e.effect_text_box[1]=num(b.effect_text_box[1]+local.y/b.h,.5,-1.5,2.5);
      }else if(drag.mode.startsWith("free-size:")){
        const [,index,side]=drag.mode.split(":").map(Number),handle=drag.sizeHandle;
        if(handle){const g=b.glyph_overrides?.[index]||{};e.glyph_overrides={...b.glyph_overrides,[index]:{...g,contour_scale:freeSizeScaleFromDrag(handle,dx,dy)}};}
      }else if(drag.mode.startsWith("free-bg-tip:")){
        const side=drag.mode.split(":")[1],handle=freePathTipHandles(b).find(h=>h.side===side);
        if(handle)e["free_bg_"+side+"_tip"]=freePathTipFromPoint(b,side,{x:handle.x+dx,y:handle.y+dy});
      }else if(drag.mode.startsWith("free-path:")){
        const index=Number(drag.mode.split(":")[1]);
        e.path_points=structuredClone(b.path_points);
        e.path_points[index]=freeLocalPoint(b,p);
      }else if(drag.mode.startsWith("free-glyph:")){
        const index=Number(drag.mode.split(":")[1]),local=rotateLocal(dx,dy,0,0,-(b.rotation||0));
        const g=b.glyph_overrides?.[index]||{};
        e.glyph_overrides={...b.glyph_overrides,[index]:{...g,dx:num((g.dx??0)+local.x/b.w,0,-1,1),dy:num((g.dy??0)+local.y/b.h,0,-1,1)}};
      }else if(drag.mode==="connector-middle"){
        const target=data.elements.find(o=>o.id===e.connect_to),ends=target?connectionEndpoints(b,target):null;
        if(ends){
          const sc=inkContours(e,presetFor(e)),tc=inkContours(target,presetFor(target));
          e.connector_start_anchor=nearestContourAnchor(sc,{x:ends.start[0]+dx,y:ends.start[1]+dy});
          e.connector_end_anchor=nearestContourAnchor(tc,{x:ends.end[0]+dx,y:ends.end[1]+dy});
        }
      }else if(drag.mode==="connector-start"||drag.mode==="connector-end"){
        const side=drag.mode==="connector-start"?"start":"end",target=side==="start"?e:data.elements.find(o=>o.id===e.connect_to);
        if(target){const preset=presetFor(target);if(preset)e["connector_"+side+"_anchor"]=nearestContourAnchor(inkContours(target,preset),p);}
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
    const rotatable=e&&(["stamp","sfx","free_text","vector_effect"].includes(e.kind));
    const rotate=rotatable&&Math.hypot(p.x-rotationGrip(e).x,p.y-rotationGrip(e).y)<18;
    const effectResize=rotatable&&Math.hypot(p.x-rotatedBottomRight(e).x,p.y-rotatedBottomRight(e).y)<19;
    canvas.style.cursor=connectorAnchorHit(data.elements,e,p)?"grab":!evt.shiftKey&&freePathTipHit(e,p)?"grab":!evt.shiftKey&&freeSizeHandleHit(e,p,selectedGlyph)?"ns-resize":rotate?"grab":effectResize?"nwse-resize":e?.kind==="vector_effect"&&fxHandleHit(e,p,selectedEffectPart,evt.shiftKey)?"grab":freeHandleIndex(e,p)>=0?"grab":nearDelete?"pointer":nearAnchor?"grab":nearBend?"grab":e&&!rotatable&&Math.hypot(p.x-(e.x+e.w),p.y-(e.y+e.h))<20?"nwse-resize":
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
  Promise.all([ensureAssets(),ensureVectorLibrary(),ensureEffectLibrary()]).then(()=>{
    invalidateNodeComposite(node);
  }).catch(error=>console.warn("Valhalla Speech Studio: node preview library",error));
}
function composedNodePreview(node){
  const source=node._teclNodeImage;
  if(!source?.complete||!source.naturalWidth)return null;
  const layout=String(getWidget(node,"layout_json")?.value||"");
  const key=[node._teclPreviewUrl||source.src||"",source.naturalWidth,source.naturalHeight,
    layout,ASSET_REVISION,VECTOR_REVISION,EFFECT_REVISION].join("|#|");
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
  ctx.fillText(`Preview · scroll zoom · middle-click drag · ${Math.round((node._teclNodeZoom||1)*100)}%`,left+9,top+18);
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
    ctx.fillText('Click "Load connected image"',left+boxWidth/2,top+boxHeight/2);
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
      this.addWidget("button","↻ Load connected image",null,()=>loadAttachedInput(this),{serialize:false});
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
