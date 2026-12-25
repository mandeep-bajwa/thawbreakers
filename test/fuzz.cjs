const S=require('../src/sim.js'),{ARENAS}=require('../src/levels.js'),{CAMPAIGN:LEVELS}=require('../src/campaign.js');const {W,H,T}=S;
const bad={};const note=(k,x)=>{(bad[k]=bad[k]||[]).push(x)};let games=0,ticks=0;const R=()=>Math.random();
for(const mode of ['coop','rush','frost'])for(let g=0;g<153;g++){
 const maps=mode==='coop'?LEVELS.concat([S.genLevel(g+9,1+g%20)]):ARENAS,l=maps[g%maps.length],n=mode==='coop'?1+g%6:2+g%5;
 const w=S.mkWorld(l,{mode,diff:['chill','normal','fierce'][g%3],seed:g+1,teams:g%2,players:Array.from({length:n},(_,i)=>({id:i,slot:i,bot:i%3===2}))});
 const hold=w.P.map(()=>[0,0]);let still={};games++;
 for(let t=0;t<60*200&&!w.over;t++){ticks++;
  S.stepWorld(w,p=>{const h=hold[p.slot];if(--h[1]<0){const r=R();h[0]=r<.33?1:r<.66?2:r<.8?4:r<.93?8:0;if(R()<.25)h[0]|=[16,32,64,3,12,48][R()*6|0];h[1]=R()*40|0}return R()<.05?[]:R()<.05?[h[0],h[0]]:[h[0]]});w.ev.length=0;
  for(const p of w.P.concat(w.F)){if(p.st!==1)continue;if(!isFinite(p.x+p.y))note('nan',l.name);const cx=Math.round(p.x/T),cy=Math.round(p.y/T);if(cx<0||cx>=W||cy<0||cy>=H)note('out',l.name+mode);else if(S.solid(w,cx,cy)&&w.hole[cy*W+cx]===0&&!(p.foe&&p.kind===5))note('inwall '+(p.foe?'foe':'pl'),`${l.name} ${mode} ${cx},${cy} trap${p.trap} out${p.out}`);
   if(p.foe){const k='f'+p.id,q=still[k]||{x:0,y:0,n:0};if(q.x===p.x&&q.y===p.y)q.n++;else q.n=0;q.x=p.x;q.y=p.y;still[k]=q;if(q.n===900)note('foe idle 15s',`${l.name} ${mode} ${cx},${cy} trap${p.trap} goal${p.goal} lock${p.lock} alive${w.P.filter(a=>a.st===1).length}`)}}
  if(mode==='coop'&&!w.open){const c=w.emb.reduce((a,b)=>a+b,0)+w.F.reduce((a,f)=>a+f.has,0)+w.P.reduce((a,p)=>a+p.got,0);if(c!==w.total)note('ember count',`${l.name} ${c}/${w.total}`)}
 }}
console.log(games,'games',(ticks/60/60|0)+' minutes of play');for(const k in bad)console.log(k,bad[k].length,[...new Set(bad[k])].slice(0,6));
