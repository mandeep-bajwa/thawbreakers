const S=require('../src/sim.js'),{CAMPAIGN}=require('../src/campaign.js');
const mk=()=>{const w=S.mkWorld(CAMPAIGN[7],{mode:'coop',players:[0,1,2].map(i=>({id:i,slot:i}))});w.pre=0;w.F.length=0;w.emb.fill(0);w.open=true;return w};const run=(w,n)=>{let t=0;while(!w.over&&t<n){S.stepWorld(w,()=>[0]);t++}return t};
let w=mk();w.P[0].st=2;w.P[1].st=2;w.hearts=0;w.P[2].st=0;w.P[2].wait=130;console.log('no one can return, ends after ticks:',run(w,9999));
w=mk();w.P[0].st=2;w.hearts=2;w.P[2].st=0;w.P[2].wait=130;const t=run(w,9999);console.log('teammates still climbing get seconds:',(t/60)|0);
if(t<2600)process.exit(1);
const seen=new Set(mk().P.map(p=>p.x+','+p.y));console.log('separate starting spots:',seen.size===3);
