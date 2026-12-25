import {createRequire} from 'module';const {chromium}=createRequire('/opt/npm-tools/')('playwright');
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const open=async(touch,init)=>{const c=await b.newContext({viewport:{width:844,height:390},hasTouch:touch,isMobile:touch});const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',e.message));if(init)await p.addInitScript(init);await p.goto('http://localhost:8123/');await p.click('#bsolo');await p.click('#bstart');await p.waitForFunction(()=>__T.w&&!__T.w.pre);await p.evaluate(()=>{const q=__T.w.P[0];q.x=20*60;q.sh=1e9;__T.w.F.length=0});return p};
const x=p=>p.evaluate(()=>__T.w.P[0].x);const moving=async p=>{const a=await x(p);await p.waitForTimeout(350);return Math.round(await x(p)-a)};
const say=(n,ok,v)=>console.log(ok?'ok  ':'BAD ',n,v);
// 1 touch: the finger-up event never arrives
let p=await open(true);const ev=(t,id,X,Y)=>p.evaluate(([t,id,X,Y])=>document.getElementById('stick').dispatchEvent(new PointerEvent(t,{pointerId:id,pointerType:'touch',clientX:X,clientY:Y,bubbles:true,cancelable:true,buttons:1})),[t,id,X,Y]);
await ev('pointerdown',50,120,280);await ev('pointermove',50,70,280);say('touch drag left moves',await moving(p)<0,'');
await p.evaluate(()=>document.dispatchEvent(new TouchEvent('touchend',{touches:[],changedTouches:[],bubbles:true})));let v=await moving(p);say('lost finger-up: stops',Math.abs(v)<=10,v);
await ev('pointerdown',50,120,280);await ev('pointermove',50,70,280);await ev('pointerdown',51,120,280);await ev('pointermove',51,170,280);v=await moving(p);say('new touch takes over from a stale one',v>0,v);
await ev('pointerup',51,170,280);v=await moving(p);say('stops after release',Math.abs(v)<=10,v);await p.context().close();
// 2 controller or odd device resting at full left
p=await open(false,()=>{window.__ax=[-1,0];navigator.getGamepads=()=>[{axes:window.__ax,buttons:[]}]});v=await moving(p);say('device resting at left is ignored',Math.abs(v)<=10,v);
await p.keyboard.down('ArrowRight');v=await moving(p);await p.keyboard.up('ArrowRight');say('keyboard still works with it',v>0,v);
await p.evaluate(()=>{window.__ax=[0,0]});await p.waitForTimeout(100);await p.evaluate(()=>{window.__ax=[-0.9,0]});v=await moving(p);say('a real controller still works',v<0,v);await p.context().close();
// 3 keyboard: key-up swallowed by a system shortcut
p=await open(false);const k=(t,c,o={})=>p.evaluate(([t,c,o])=>dispatchEvent(new KeyboardEvent(t,{code:c,key:c,...o})),[t,c,o]);
await k('keydown','ArrowLeft');await k('keydown','MetaLeft',{metaKey:true});await k('keyup','MetaLeft');v=await moving(p);say('Cmd or Windows key clears held keys',Math.abs(v)<=10,v);
await k('keydown','ArrowLeft');say('key left moves',await moving(p)<0,'');await k('keyup','ArrowLeft');v=await moving(p);say('stops on release',Math.abs(v)<=10,v);await b.close();
