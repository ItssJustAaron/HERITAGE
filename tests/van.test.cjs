const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const script=fs.readFileSync(__dirname+'/../van.js','utf8');
function setup(reduced=false) {
  const element=()=>({dataset:{},attrs:{},events:{},addEventListener(k,f){this.events[k]=f;},setAttribute(k,v){this.attrs[k]=v;}});
  const drive=element(),toggle=element(),speed=element(),status=element();
  const nodes={'[data-van-toggle]':toggle,'[data-van-speed]':speed,'[data-van-status]':status};
  drive.querySelector=k=>nodes[k];
  const preference={matches:reduced,addEventListener(k,f){this.change=f;}};
  const document={hidden:false,querySelector:()=>drive,addEventListener(k,f){this[k]=f;}};
  let observed,intersection;
  const window={matchMedia:()=>preference,IntersectionObserver:true};
  class IntersectionObserver {constructor(fn){intersection=fn;}observe(node){observed=node;}}
  vm.runInNewContext(script,{window,document,IntersectionObserver});
  return {drive,toggle,speed,status,preference,document,intersection,observed};
}
test('starts cruising and exposes an accessible pause control',()=>{
  const a=setup();assert.equal(a.drive.dataset.paused,'false');assert.equal(a.drive.dataset.speed,'cruise');assert.equal(a.toggle.attrs['aria-label'],'Pause truck animation');assert.equal(a.observed,a.drive);
});
test('pause and resume update state, labels and live status',()=>{
  const a=setup();a.toggle.events.click();assert.equal(a.drive.dataset.paused,'true');assert.equal(a.toggle.attrs['aria-pressed'],'true');assert.match(a.status.textContent,/Parked/);a.toggle.events.click();assert.equal(a.drive.dataset.paused,'false');assert.equal(a.drive.dataset.userMotion,'true');
});
test('speed can be changed without resuming a parked truck',()=>{
  const a=setup();a.toggle.events.click();a.speed.events.click();assert.equal(a.drive.dataset.speed,'fast');assert.equal(a.drive.dataset.paused,'true');assert.equal(a.speed.attrs['aria-pressed'],'true');a.speed.events.click();assert.equal(a.drive.dataset.speed,'cruise');
});
test('reduced motion starts stationary and explicit play opts in',()=>{
  const a=setup(true);assert.equal(a.drive.dataset.paused,'true');a.toggle.events.click();assert.equal(a.drive.dataset.userMotion,'true');assert.equal(a.drive.dataset.paused,'false');a.preference.change({matches:true});assert.equal(a.drive.dataset.paused,'true');assert.equal(a.drive.dataset.userMotion,'false');
});
test('offscreen and background page states pause work without losing user state',()=>{
  const a=setup();a.intersection([{isIntersecting:false}]);assert.equal(a.drive.dataset.offscreen,'true');a.document.hidden=true;a.document.visibilitychange();assert.equal(a.drive.dataset.hidden,'true');a.intersection([{isIntersecting:true}]);assert.equal(a.drive.dataset.offscreen,'false');assert.equal(a.drive.dataset.paused,'false');
});
test('other pages without a scene are left alone',()=>{
  vm.runInNewContext(script,{document:{querySelector:()=>null}});
});
test('scene markup, responsive styling and repeatable generator reference the assets',()=>{
  const html=fs.readFileSync(__dirname+'/../index.html','utf8');
  const css=fs.readFileSync(__dirname+'/../van.css','utf8');
  assert.equal((html.match(/data-van-drive/g)||[]).length,1);
  assert.match(html,/van\.css\?v=1/);assert.match(html,/van\.js\?v=1/);
  assert.match(html,/heritage-truck-cutout\.png/);
  assert.match(css,/prefers-reduced-motion:reduce/);
  assert.match(css,/animation-play-state:var\(--motion-state\)/);
  assert.match(css,/@media\(max-width:560px\)/);
});
