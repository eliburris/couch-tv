const {test} = require('node:test');
const assert = require('node:assert/strict');
const e = require('../web/entertainment.js');
test('exact six destinations and fixed order',()=>assert.deepEqual(e.dockItems().map(x=>x.id),['home','movies','shows','discover','photos','cast']));
test('all catalog titles appear including missing films',()=>{const all=e.filter(e.fixture,'movie','For You',[]);assert.ok(all.some(x=>x.state==='requestable'));assert.ok(all.some(x=>x.state==='available'));});
test('library includes no request-only titles and partial shows',()=>{assert.ok(e.filter(e.fixture,null,'Library',[]).every(x=>['available','partial'].includes(x.state)));assert.ok(e.filter(e.fixture,'show','Library',[]).some(x=>x.state==='partial'));});
test('watchlist is independent of availability',()=>assert.equal(e.filter(e.fixture,'movie','Watchlist',['abyss'])[0].state,'requestable'));
test('unrecognized states are unknown',()=>assert.deepEqual(e.status({state:'bogus'}),['?','Unknown']));
const fs = require('node:fs');
const vm = require('node:vm');
function mount(){
  const panel={hidden:true,innerHTML:'',querySelectorAll(){return this.innerHTML.split('<div class="ent-row ').slice(1).map(chunk=>{
    const content=chunk.split('</button>').slice(0,-1);
    let buttons=content.map(s=>s.match(/data-key="([^"]+)"/)).filter(Boolean).map(m=>({getAttribute:()=>m[1],classList:{toggle(){}},focus(){},scrollIntoView(){}}));
    return {querySelectorAll:()=>buttons};
  });}};
  const window={};
  vm.runInNewContext(fs.readFileSync(require.resolve('../web/entertainment.js'),'utf8'),{window,clearInterval(){},document:{getElementById:()=>panel,documentElement:{classList:{add(){},remove(){}}},addEventListener(){}}});
  return {app:window.Entertainment,panel};
}
test('movie navigation, detail, back and restoration in stubbed DOM',()=>{
  const {app,panel}=mount();let closed=0;
  app.open('movies',true,()=>closed++);
  assert.match(panel.innerHTML,/The Far Shore/);
  app.move(0,1);app.move(1,0);app.activate();
  assert.match(panel.innerHTML,/Beneath the Tide/);
  assert.match(panel.innerHTML,/Request \(demo\)/);
  app.activate();assert.match(panel.innerHTML,/no playback, request or download was started/);
  app.back();assert.match(panel.innerHTML,/Browse titles/);
  app.back();assert.equal(closed,1);assert.equal(panel.hidden,true);
});
test('unconnected mode never presents invented catalog or actions',()=>{
  const {app,panel}=mount();
  app.open('movies',false,()=>{});
  assert.match(panel.innerHTML,/Server not connected/);
  assert.doesNotMatch(panel.innerHTML,/The Far Shore|Play \(demo\)|Request \(demo\)/);
  app.close();
  app.open('cast',false,()=>{});
  assert.match(panel.innerHTML,/Receiver and session status are unverified/);
});
