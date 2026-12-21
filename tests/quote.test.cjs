const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'quote.html'), 'utf8');
const script = fs.readFileSync(path.join(root, 'quote.js'), 'utf8');

// Small DOM test double: the fields and service options come from the actual HTML.
class Element {
  constructor(attrs = {}) {this.attrs=attrs;this.name=attrs.name;this.value=attrs.value||'';this.dataset={};this.handlers={};this.children=[];this.disabled=false;this.checked=false;this.hidden=false;this.textContent='';}
  addEventListener(name, fn) {this.handlers[name]=fn;}
  setAttribute(name, value) {this.attrs[name]=value;}
  removeAttribute(name) {delete this.attrs[name];}
  setCustomValidity(message) {this.error=message;}
  checkValidity() {
    if(this.disabled) return true;
    if(this.error) return false;
    if(this.attrs.type==='radio') return this.group.some(el=>el.checked);
    if('required' in this.attrs && !this.value.trim()) return false;
    if(this.attrs.type==='number') return Number.isInteger(Number(this.value)) && Number(this.value)>=Number(this.attrs.min) && Number(this.value)<=Number(this.attrs.max);
    return true;
  }
  reportValidity() {this.reported=true;return this.checkValidity();}
  focus() {this.focused=true;}
  before() {}
  append(...els) {this.children.push(...els);}
  replaceChildren(...els) {this.children=els;}
}
function attrs(raw) {
  const result={};for(const match of raw.matchAll(/([\w-]+)(?:="([^"]*)")?/g)) result[match[1]]=match[2]??'';return result;
}
function setup(host='example.test') {
  const form=new Element(), fields={}, steps=[], controls={}, progress=Array.from({length:4},()=>new Element());
  const radioTitles=new Map([...html.matchAll(/<input type="radio"([^>]+)><span><strong>([^<]+)<\/strong>/g)].map(m=>[attrs(m[1]).value,m[2]]));
  for(const fieldset of html.matchAll(/<fieldset data-step="(\d)">([\s\S]*?)<\/fieldset>/g)) {
    const section=new Element(), elements=[], legend=new Element();
    for(const input of fieldset[2].matchAll(/<(input|select|textarea)\b([^>]*)>/g)) {
      const a=attrs(input[2]);if(!a.name)continue;const el=new Element(a);
      if(input[1]==='select') el.value=fieldset[2].slice(input.index).match(/<option>([^<]*)/)[1];
      if('data-item' in a)el.dataset.item=a['data-item'];
      if('data-service' in a)el.dataset.service=a['data-service'];
      if(a.type==='radio') {
        const title=new Element();title.textContent=radioTitles.get(a.value);
        el.closest=()=>({querySelector:()=>title});
      }
      elements.push(el); if(a.type!=='radio')fields[a.name]=el;
    }
    if(Number(fieldset[1])===3) elements.push(controls['[data-edit-route]']=new Element());
    section.elements=elements;section.querySelectorAll=()=>elements;
    section.querySelector=selector=>selector==='legend'?legend:null;
    steps.push(section);
  }
  const all=steps.flatMap(s=>s.elements), radios=all.filter(el=>el.attrs.type==='radio');
  radios.forEach(el=>{el.group=radios;});
  for(const key of ['.progress','#quote-back','#quote-next','[type="submit"]','.form-navigation','#quote-status','#quote-confirmation','#move-review','#new-request']) controls[key]=new Element();
  const confirmationParts=Object.fromEntries(['h2','.reference','p:not(.reference)','a'].map(key=>[key,new Element()]));
  controls['#quote-confirmation'].querySelector=key=>confirmationParts[key];
  form.querySelector=selector=>selector==='[name="move_kind"]:checked'?radios.find(el=>el.checked):controls[selector];
  form.querySelectorAll=selector=>selector==='[data-step]'?steps:selector==='[data-progress]'?progress:selector==='[name="move_kind"]'?radios:selector==='[data-item]'?all.filter(el=>el.dataset.item):all;
  form.elements={namedItem:name=>fields[name]};
  form.reset=()=>{all.forEach(el=>{el.value=el.attrs.value||'';el.checked=false;el.error='';});};
  let serial=0, response={ok:true,status:201,json:async()=>({reference:'test-reference'})}, calls=[];
  const context={document:{querySelector:()=>form,createElement:()=>new Element()},location:{hostname:host,search:''},URLSearchParams,TextEncoder,AbortController,setTimeout,clearTimeout,crypto:{randomUUID:()=>`request-${++serial}`},fetch:async(url,options)=>{calls.push(JSON.parse(options.body));if(response instanceof Error)throw response;return response;}};
  vm.runInNewContext(script,context);
  const click=selector=>controls[selector].handlers.click();
  const submit=()=>form.handlers.submit({preventDefault(){}});
  function choose(index=0){radios.forEach((el,i)=>{el.checked=i===index;});form.handlers.change({target:radios[index]});}
  function complete(){choose();click('#quote-next');fields.collection.value='SW1A 1AA';fields.delivery.value='BT1 1AA';fields.collection_address.value='12 High Street';click('#quote-next');fields.item_boxes.value='6';fields.details.value='Fragile mirror <special care>';click('#quote-next');fields.name.value='Test Customer';fields.phone.value='+447450171603';}
  return {form,fields,steps,controls,confirmationParts,calls,click,submit,choose,complete,setResponse:r=>response=r};
}

test('requires a service and locations before continuing; retains data when going back',()=>{
  const app=setup();app.click('#quote-next');assert.equal(app.steps[0].hidden,false);
  app.choose();app.click('#quote-next');assert.equal(app.steps[1].hidden,false);
  app.click('#quote-next');assert.equal(app.steps[1].hidden,false);
  app.fields.collection.value='London';app.fields.delivery.value='Paris';app.click('#quote-next');assert.equal(app.steps[2].hidden,false);
  app.click('#quote-back');assert.equal(app.fields.delivery.value,'Paris');
});
test('serializes the complete request to the existing PHP contract and shows its reference',async()=>{
  const app=setup();app.complete();await app.submit();
  assert.equal(app.calls.length,1);const data=app.calls[0];
  assert.equal(data.service,'Residential move');assert.equal(data.delivery,'BT1 1AA');
  assert.match(data.details,/Collection address: 12 High Street/);assert.match(data.details,/Boxes: 6/);
  assert.match(data.details,/Fragile mirror <special care>/);
  assert.equal(app.controls['#quote-confirmation'].hidden,false);
  assert.match(app.confirmationParts['.reference'].textContent,/test-reference/);
});
test('rejects invalid quantities and telephone numbers before sending',async()=>{
  const app=setup();app.complete();app.fields.item_boxes.value='-1';await app.submit();assert.equal(app.calls.length,0);assert.equal(app.steps[2].hidden,false);
  app.fields.item_boxes.value='3';app.click('#quote-next');app.fields.phone.value='123abc';await app.submit();assert.equal(app.calls.length,0);assert.equal(app.steps[3].hidden,false);
});
test('network and 503 retries retain the idempotency key and keep customer details',async()=>{
  const app=setup();app.complete();app.setResponse(new Error('offline'));await app.submit();
  assert.match(app.controls['#quote-status'].textContent,/could not confirm/);
  app.setResponse({ok:false,status:503,json:async()=>({error:'Please retry'})});await app.submit();
  assert.equal(app.calls[0].id,app.calls[1].id);assert.equal(app.fields.name.value,'Test Customer');
  assert.equal(app.controls['[type="submit"]'].disabled,false);
});
test('409 conflict retries use a new request identifier',async()=>{
  const app=setup();app.complete();app.setResponse({ok:false,status:409,json:async()=>({error:'Changed request'})});await app.submit();await app.submit();assert.notEqual(app.calls[0].id,app.calls[1].id);
});
test('GitHub Pages prepares a WhatsApp request without claiming or making a saved booking',async()=>{
  const app=setup('itssjustaaron.github.io');app.complete();await app.submit();
  assert.equal(app.calls.length,0);assert.match(app.confirmationParts['.reference'].textContent,/not been sent or saved/);
  const url=new URL(app.confirmationParts.a.href);assert.equal(url.hostname,'wa.me');assert.equal(url.pathname,'/447450171603');
  const message=url.searchParams.get('text');assert.match(message,/SW1A 1AA/);assert.match(message,/Boxes: 6/);assert.match(message,/Test Customer/);
  app.click('#new-request');assert.equal(app.steps[0].hidden,false);assert.equal(app.controls['#quote-confirmation'].hidden,true);
});
