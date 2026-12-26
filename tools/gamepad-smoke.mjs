import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const handlers = new Map();
const window = {
  addEventListener(name, callback) {
    if (!handlers.has(name)) handlers.set(name,[]);
    handlers.get(name).push(callback);
  }
};
const emit = (name,event={}) => handlers.get(name)?.forEach(listener => listener(event));
const document = {
  body:{classList:{toggle(){}}}, addEventListener(){}, dispatchEvent(){},
  hasFocus:()=>true, getElementById:()=>null
};
let pads=[];
const navigator = { getGamepads:()=>pads };
const context = vm.createContext({ window,document,navigator,CustomEvent:class {},Event });
const run = name => vm.runInContext(fs.readFileSync(new URL('../src/core/'+name+'.js', import.meta.url),'utf8'),context);
run('math');
run('engine');
const input = new window.NT.Engine.Input({ addEventListener(){} });
const button = (id,click) => ({
  id, click, focus(){ document.activeElement=this; },
  getClientRects:()=>[{}], scrollIntoView(){}
});
let changes = 0, resumes = 0;
const range = Object.assign(button('sensitivity'),{
  type:'range', value:1, stepUp(){ this.value++; }, stepDown(){ this.value--; },
  dispatchEvent(event){ assert.equal(event.type,'input'); changes++; }
});
const start = button('start-button',()=>game.state='playing');
const screen = { classList:{contains:()=>false}, querySelectorAll:()=>[start,range], querySelector:()=>null, scrollTop:0 };
const game = window.nexusGame = {
  input, state:'menu', ui:{mainMenu:screen},
  pause(){this.state='paused'; input.clearVirtualInputs();},
  resume(){ this.state='playing'; resumes++; }
};
run('gamepad');
const pad = input.pad;
const device = {index:1, connected:true, mapping:'standard', axes:[0,0,0,0],buttons:Array.from({length:16},()=>({pressed:false}))};
const tick = (buttons=[],axes=[0,0,0,0],dt=.016) => {
  input.endFrame();
  device.axes=axes;
  device.buttons.forEach((b,i)=>b.pressed=buttons.includes(i));
  pad.poll(dt);
};
pads=[null,{...device,mapping:''}];
tick([0]);
assert.equal(pad.active,false);
pads[1]=device;
tick([0]);
assert.equal(document.activeElement,undefined);
tick();
tick([],[.11,-.11,.12,.1]);
assert.equal(pad.active,false);
tick([0]);
assert.equal(document.activeElement,start);
assert.equal(game.state,'menu');
tick();
tick([13]);
assert.equal(document.activeElement,range);
tick();
for(let i=0;i<120;i++) tick([15]);
assert.equal(changes,1);
tick([],[0,0,0,1]);
assert.ok(screen.scrollTop>0);
tick([12]);
tick();
tick([0]);
assert.equal(game.state,'playing');
tick([0]);
assert.equal(input.consume('Space'),false);
assert.ok(input.combatReady() && await input.requestLock());
console.log('OK  Navigation manette, zone morte, activation délibérée, un changement par pression.');

tick();
tick([0,1,2,3,4,5,6,7,10,11,12],[.5,-.5,1,0]);
for(const key of ['Space','KeyE','KeyR','KeyC','KeyG','ShiftLeft','KeyV','KeyF']) assert.ok(input.consume(key),key);
assert.ok(input.mouse(0) && input.mouse(2) && input.consumeMouse(0));
assert.equal(input.wheel,1);
assert.ok(pad.forward>0 && pad.forward<.5 && pad.right===pad.forward);
const ads = input.mouseDX;
tick([3,7],[0,0,1,0]);
assert.ok(input.mouseDX>ads && ads>0);
assert.equal(input.consumeMouse(0),false);
assert.equal(input.wheel,0);
const speed = input.mouseDX;
tick([14],[0,0,1,0],.032);
assert.equal(input.mouseDX,speed*2);
assert.equal(input.wheel,-1);
tick([9,7]);
assert.equal(game.state,'paused');
tick([7]);
tick([7,9]);
tick([7]);
assert.equal(resumes,1);
assert.equal(input.mouse(0),false);
console.log('OK  Déplacement analogique, visée progressive, tir, arsenal et reprise sans tir fantôme.');

tick();
tick([7]);
input.keys.add('KeyW');
pads=[];
tick();
assert.equal(game.state,'paused');
assert.ok(input.key('KeyW') && !input.mouse(0) && !pad.active);
pads=[null,device];
tick();
tick([1]);
assert.equal(game.state,'playing');
tick();
tick([7]);
emit('pointerdown',{pointerType:'touch'});
input.setVirtualMouse(0,true);
tick([7]);
tick();
assert.ok(input.mouse(0) && input.touchMode && !pad.active);
input.setVirtualMouse(0,false);
tick([7]);
assert.ok(pad.active && !input.touchMode);
emit('blur');
emit('focus');
tick([7]);
assert.ok(!pad.active && !input.mouse(0));
tick();
tick([7]);
navigator.getGamepads=()=>{throw new Error('Permissions Policy');};
tick();
assert.equal(game.state,'paused');
assert.ok(!pad.active && !input.mouse(0));
console.log('OK  Débranchement, clavier, relais tactile, perte de focus et API refusée.');
