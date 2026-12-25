import {createRequire} from 'module';const {chromium}=createRequire('/opt/npm-tools/')('playwright');
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-features=WebRtcHideLocalIpsWithMdns']});
const errs=[];const pg=async(lag,n)=>{const c=await b.newContext({viewport:{width:560,height:340}});const p=await c.newPage();p.on('pageerror',e=>errs.push(n+': '+e.stack.slice(0,300)));await p.goto(`http://localhost:8123/?ps=9123&lag=${lag}`);await p.fill('#name',n);return p};
const lag=+process.argv[2]||60,N=+process.argv[3]||3;
const h=await pg(lag,'Host');await h.click('#bhost');await h.waitForFunction(()=>__T.room);const room=await h.evaluate(()=>__T.room);
const cs=[];for(let i=1;i<=N;i++){const c=await pg(lag,'P'+i);await c.fill('#code',room);await c.click('#bjoin');await c.waitForFunction(()=>__T.role==='client',null,{timeout:15000});cs.push(c)}
const all=[h,...cs];const st=p=>p.evaluate(()=>__T.w&&({t:__T.w.t,over:__T.w.over,mode:__T.w.mode,P:__T.w.P.map(p=>[p.slot,p.score,p.falls,p.bot?1:0,Math.round(p.x),Math.round(p.y)].join('/')),em:__T.w.emb.reduce((a,b)=>a+b,0),h:__T.w.hearts,stats:{...__T.stats}}));
for(const p of all)await p.evaluate(()=>{__T.auto=1});
const modes=process.argv[4]?process.argv[4].split(','):['coop','rush','frost'];
for(const m of modes){
 await h.evaluate(m=>{__T.lob.mode=m;__T.lob.level=m==='coop'?0:1;__T.begin();},m);await h.waitForTimeout(12000);
 console.log(m,'host',JSON.stringify(await st(h)));for(const c of cs)console.log('   client',JSON.stringify(await st(c)));
 if(m==='rush'){ // drop one client, watch it return
  await cs[0].evaluate(()=>__T.cut());await h.waitForTimeout(600);console.log('after cut: bot?',await h.evaluate(()=>__T.w.P[1].bot));await h.waitForTimeout(5000);console.log('back? bot',await h.evaluate(()=>__T.w.P[1].bot),'client role',await cs[0].evaluate(()=>__T.role),'has world',await cs[0].evaluate(()=>!!__T.w));
 }
 await h.evaluate(()=>{if(__T.w.mode!=='coop')__T.w.left=60;else{__T.w.emb.fill(0);__T.w.F.forEach(f=>f.has=0)}});
 await h.waitForFunction(()=>!document.getElementById('end').hidden,null,{timeout:60000}).catch(()=>console.log('NO END'));await h.waitForTimeout(700);
 console.log('  end shown:',await Promise.all(all.map(p=>p.evaluate(()=>document.getElementById('end').hidden?'NO':document.getElementById('endt').textContent))));
}
await cs[0].screenshot({path:'shots/end.png'});
await h.close();await cs[0].waitForTimeout(16000);console.log('host gone:',await cs[0].evaluate(()=>[__T.role,document.getElementById('err').textContent]));
console.log('errors',errs);await b.close();
