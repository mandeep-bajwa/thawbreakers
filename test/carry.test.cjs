// A creature carrying an ember must get stuck in any melted tile, drop the ember, and a player must be able to collect it.
const S=require('../src/sim.js'),{CAMPAIGN:LEVELS}=require('../src/campaign.js');const {W,T,B}=S;let n=0,got=0;const bad=[];
LEVELS.forEach(l=>{for(let i=W;i<W*15;i++)for(const d of[-1,1]){
 const w=S.mkWorld({rows:l.rows},{mode:'coop',diff:'normal',seed:3,players:[{id:0,slot:0}]});w.pre=0;const x=i%W,y=i/W|0,ok=a=>a>=0&&a<W&&!S.solid(w,a,y-1)&&!S.climb(w,a,y-1)&&w.g[(y-1)*W+a]<8&&w.g[y*W+a]<8&&![1,2].some(k=>w.g[(y+k-1)*W+a]===11)&&w.g[(y-1)*W+a]!==S.ROPE&&w.g[y*W+a]!==S.LAD&&S.solid(w,a,y)&&w.g[y*W+a]!==S.BRIT;
 if(w.g[i]!==S.ICE||![x-d,x,x+d,x+2*d,x+3*d].every(ok))continue;n++;
 const f=w.F[0],p=w.P[0];w.F=[f];w.emb.fill(0);w.items=[];w.key=true;S.resetBody(f,i-W+d*3);f.has=1;S.resetBody(p,i-W-d);p.sh=0;let trapped=0;
 for(let t=0;t<400&&!p.got&&p.st===1;t++){if(f.trap)trapped=1;S.stepWorld(w,()=>[t===0?(d>0?B.DR:B.DL):trapped&&!f.has?(d>0?B.R:B.L):0]);}
 if(p.got===1)got++;else bad.push(`${l.name} ${x},${y} trapped${trapped} has${f.has} alive${p.st}`)}});
console.log(`carrier trapped and ember collected: ${got}/${n}`,bad.slice(0,8));process.exit(bad.length?1:0);
