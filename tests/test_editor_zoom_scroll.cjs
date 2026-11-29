// Regression guard: centered overflow in a flex column creates an inaccessible
// negative left-hand scroll range. The scrollable stage must align oversized
// canvases to its start while centering only canvases that fit.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const source = fs.readFileSync(path.join(__dirname, '../web/js/valhalla_speech_studio.js'), 'utf8');
const match = (selector) => {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(escaped + '\\{([^}]+)\\}');
  return regex.exec(source)?.[1] || '';
};
const stage = match('.tecl-stage');
const canvas = match('.tecl-stagecanvas');
const hint = match('.tecl-hint');
assert.match(stage, /overflow:auto/, 'stage must scroll in both axes');
assert.match(stage, /align-items:stretch/, 'scroll origin must not be negative when zoomed');
assert.doesNotMatch(stage, /align-items:center/, 'old centered flex overflow bug must stay fixed');
assert.match(canvas, /align-self:flex-start/, 'oversized canvas must begin at start edge');
assert.match(canvas, /margin-inline:auto/, 'non-overflowing canvas must remain centered');
assert.match(canvas, /flex:none/, 'canvas size must not shrink when zooming');
assert.match(hint, /align-self:center/, 'editor hint remains centered independently');
assert.match(source, /stage\.scrollLeft\+=/, 'zoom must preserve horizontal cursor anchor');
assert.match(source, /stage\.scrollTop\+=/, 'zoom must preserve vertical cursor anchor');
console.log('PASS: scrollable editor stage has reachable left/right edges at any zoom');
