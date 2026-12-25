import {createRequire} from 'module';const {chromium}=createRequire('/opt/npm-tools/')('playwright');
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-features=WebRtcHideLocalIpsWithMdns']});
const pg=async()=>{const p=await (await b.newContext({viewport:{width:1100,height:640}})).newPage();p.on('pageerror',e=>console.log('ERR',e.stack.slice(0,300)));await p.goto('http://localhost:8123/?ps=9123');return p};
const say=(n,ok,v='')=>console.log(ok?'ok  ':'BAD ',n,v);const me=p=>p.evaluate(()=>{const q=__T.w.P.find(a=>a.slot===__T.slot);return [q.x,q.y]});
const go=p=>p.waitForFunction(()=>__T.w&&!__T.w.pre,null,{timeout:20000});
const all=async(p,host,n)=>{ // First Thaw: ladder at column 9, rows 12 to 14
 await host.evaluate(()=>{__T.w.F.length=0;__T.w.P.forEach(q=>{q.x=5*60;q.y=14*60;q.sh=1e6})});await p.waitForTimeout(400);const a=await me(p);
 await p.keyboard.down('ArrowRight');await p.waitForTimeout(300);await p.keyboard.up('ArrowRight');await p.waitForTimeout(150);const r=await me(p);await p.keyboard.down('ArrowLeft');await p.waitForTimeout(200);await p.keyboard.up('ArrowLeft');await p.waitForTimeout(150);const l=await me(p);
 await host.evaluate(()=>__T.w.P.forEach(q=>{q.x=9*60;q.y=14*60}));await p.waitForTimeout(400);await p.keyboard.down('ArrowUp');await p.waitForTimeout(350);await p.keyboard.up('ArrowUp');await p.waitForTimeout(150);const u=await me(p);await p.keyboard.down('ArrowDown');await p.waitForTimeout(200);await p.keyboard.up('ArrowDown');await p.waitForTimeout(150);const d=await me(p);
 say(n+': right, left, up, down',r[0]>a[0]&&l[0]<r[0]&&u[1]<14*60&&d[1]>u[1],JSON.stringify([a,r,l,u,d]))};
let p=await pg();await p.click('#bsolo');await p.click('#bstart');await go(p);await all(p,p,'solo by mouse');
await p.keyboard.press('Escape');await p.click('#presume');await all(p,p,'after pausing');
await p.evaluate(()=>{__T.w.P[0].x=300;__T.w.P[0].y=840});const n0=await me(p);await p.evaluate(()=>dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',code:'Numpad6'})));await p.waitForTimeout(250);await p.evaluate(()=>dispatchEvent(new KeyboardEvent('keyup',{key:'ArrowRight',code:'Numpad6'})));await p.waitForTimeout(100);const n1=await me(p);await p.waitForTimeout(200);const n2=await me(p);say('number pad arrows move and stop',n1[0]>n0[0]&&n1[0]===n2[0]);
const h=await pg();await h.fill('#name','Host');await h.click('#bhost');await h.waitForFunction(()=>__T.room);const room=await h.evaluate(()=>__T.room);
const c=await pg();await c.fill('#name','Cuz');await c.fill('#code',room);await c.keyboard.press('Enter');await c.waitForFunction(()=>__T.role==='client');await h.click('#bstart');await go(c);await all(c,h,'guest who joined by pressing Enter');await all(h,h,'host');
await p.context().close();await c.context().close();await b.close();
