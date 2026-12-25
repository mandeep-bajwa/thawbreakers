import {createRequire} from 'module';const {chromium}=createRequire('/opt/npm-tools/')('playwright');
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-features=WebRtcHideLocalIpsWithMdns']});
const errs=[];const pg=async(o={})=>{const c=await b.newContext({viewport:{width:1100,height:640},...o});const p=await c.newPage();p.on('pageerror',e=>errs.push(e.stack.slice(0,300)));await p.goto('http://localhost:8123/?ps=9123');return p};
const X=p=>p.evaluate(()=>__T.w.P.map(q=>[Math.round(q.x),Math.round(q.y)]));
// real keyboard, two on one device
let p=await pg();await p.click('#bsolo');await p.click('#bcouch');await p.click('#bstart');await p.waitForFunction(()=>__T.w&&!__T.w.pre);let a=await X(p);
await p.keyboard.down('KeyD');await p.keyboard.down('ArrowLeft');await p.waitForTimeout(400);await p.keyboard.up('KeyD');await p.keyboard.up('ArrowLeft');console.log('couch before/after',a,await X(p));
await p.evaluate(()=>{const q=__T.w.P[0];q.x=120;q.y=7*60;q.sh=900});await p.waitForTimeout(100);await p.keyboard.press('KeyE');await p.waitForTimeout(150);console.log('dig right hole?',await p.evaluate(()=>__T.w.hole[8*28+3]));
await p.keyboard.press('Escape');const t0=await p.evaluate(()=>__T.w.t);await p.waitForTimeout(400);console.log('paused',t0===await p.evaluate(()=>__T.w.t));await p.screenshot({path:'shots/pause.png'});await p.click('#presume');await p.waitForTimeout(300);console.log('resumed',t0<await p.evaluate(()=>__T.w.t));
await p.keyboard.press('Escape');await p.click('#plobby');await p.evaluate(()=>{});await p.click('#bleave');console.log('home',await p.evaluate(()=>!document.getElementById('home').hidden));await p.context().close();
// touch
p=await pg({viewport:{width:844,height:390},hasTouch:true,isMobile:true,deviceScaleFactor:2});await p.tap('#bsolo');await p.tap('#bstart');await p.waitForFunction(()=>__T.w&&!__T.w.pre);const cdp=await p.context().newCDPSession(p);
const te=(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts});a=await X(p);await te('touchStart',[{x:120,y:280,id:1}]);await te('touchMove',[{x:165,y:282,id:1}]);await p.waitForTimeout(500);const mid=await X(p);
await te('touchStart',[{x:165,y:282,id:1},{x:790,y:325,id:2}]);await p.waitForTimeout(80);await te('touchEnd',[{x:165,y:282,id:1}]);await p.screenshot({path:'shots/touch.png'});await te('touchEnd',[]);await p.waitForTimeout(150);const e1=await X(p);await p.waitForTimeout(200);console.log('touch',a,mid,'stops',JSON.stringify(e1)===JSON.stringify(await X(p)));await p.context().close();
// six players, host tab hidden
const h=await pg();await h.fill('#name','Host');await h.click('#bhost');await h.waitForFunction(()=>__T.room);const room=await h.evaluate(()=>__T.room),cs=[];
for(let i=0;i<6;i++){const c=await pg({viewport:{width:420,height:260}});await c.evaluate(r=>{document.getElementById('name').value='<b>Cuz'+Math.random();document.getElementById('code').value=r;document.getElementById('bjoin').click()},room);cs.push(c);if(i<5)await c.waitForFunction(()=>__T.role==='client',null,{timeout:15000})}
await cs[5].waitForTimeout(1500);console.log('7th player:',await cs[5].evaluate(()=>document.getElementById('err').textContent));
await h.evaluate(()=>{__T.lob.mode='rush';__T.lob.level=2;__T.begin();Object.defineProperty(document,'hidden',{get:()=>true,configurable:true})});await h.waitForTimeout(3500);const q=()=>cs[0].evaluate(()=>__T.w.t);const t1=await q();await h.waitForTimeout(3000);const t2=await q();console.log('hidden host ticks per second',Math.round((t2-t1)/3));
await cs[0].setViewportSize({width:1100,height:640});await cs[0].waitForTimeout(500);await cs[0].screenshot({path:'shots/six.png'});
await h.goto('about:blank');await cs[0].waitForTimeout(1500);console.log('host left:',await cs[0].evaluate(()=>__T.role+' '+document.getElementById('err').textContent));
console.log('errors',errs);await b.close();
