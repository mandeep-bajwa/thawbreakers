// Builds src/campaign.js: 50 fixed levels in five biomes. Hand-made levels keep their place; the rest are generated, proven and playtested by bots.
const fs=require('fs'),S=require('../src/sim.js'),{LEVELS}=require('../src/levels.js');const by=n=>LEVELS.find(l=>l.name===n);
const play=(l,o)=>{const w=S.mkWorld(l,{mode:'coop',diff:'normal',players:[{id:0,slot:0,bot:1}],...o});let n=0;while(!w.over&&n++<60*200){S.stepWorld(w,()=>[]);w.ev.length=0}return w};
const N={1:['Spore Stair','The Damp Shelf',"Puffcap's Parlor",'Bramble Row','Hanging Gardens','Rootbound','Glowcap Alley','Thicket','Loam and Ladder','The Old Stump'],
2:['Cold Boiler','Moving Day','Wind It Up','Payroll Vault','Rivet Run','Assembly Line','Spare Parts','The Time Clock','Overtime','The Great Gear'],
3:['Low Tide','Kettle Reef','Something Drifting','Barnacle Steps','Leaky Hull','Undertow',"Diver's Lunch",'Steam and Salt','Lost Anchors','The Drowned Bell'],
4:['Dome Steps','Two Doors','Now You See It','Orrery','Cold Constellations','Meridian','The Long Lens','Eclipse','Zero Hour','Last Light']};
const hint={'2,1':'','11':'','13':'Puffcaps breathe out spores that slow you down. Wait for the cloud to fade.','12':'Thorns only stop you, not the creatures. A flare burns them away.','15':'New item: the glass dome absorbs one hit.',
'22':'Belts carry you along. Run against them or ride them.','23':'Windups charge when they see you on their floor. Melt a hole in their path.','24':'Find the key to open every gate.','25':'New item: a snare. Drop it, and the next creature to step there is stuck.',
'32':'Steam bursts on a beat. Wait for it to stop, then run.','33':'Drifters float over gaps and holes. The flash of melting ice stuns them.','35':'New item: the magnet pulls in embers around you.',
'42':'Stand in a doorway and press up to step through it.','43':"Blinkers appear where you were standing. When a ring marks your spot, move.",'45':'New item: the decoy lantern. Creatures chase it instead of you.','50':'Everything the cold has left. Bring everyone home.'};
const out=LEVELS.slice(0,10).map(l=>({name:l.name,hint:l.hint,biome:0,mon:[0,1,2],rows:l.rows}));
for(let b=1;b<5;b++)for(let k=1;k<=10;k++){
 const n=b*10+k,name=N[b][k-1],nw=b+2,old=[[0,1,2],[3,0,1],[4,3,0],[5,4,1]][b-1];
 const mon=k<3?old:k===3?[nw,nw]:k<6?[nw,old[0]]:k<9?[nw,old[0],old[1]]:[nw,old[0],nw,old[1]];
 if(name==='Undertow'||name==='Last Light'){const l=by(name);out.push({name,hint:hint[n]||l.hint,biome:b,mon:name==='Last Light'?[6,5,4,3]:mon,rows:l.rows});continue}
 const c=(a)=>a,obs={thorn:b===1?(k>1?1+(k>>2):0):(k%3===0?1+(k>>3):0),belt:b===2?(k>1?1+(k>>2):0):b>2&&k%4===0?1:0,gate:b===2&&(k===4||k===8||k===10)||b>2&&k%5===2&&k!==2||b>2&&k===9?1:0,vent:b===3?(k>1?1+(k>>2):0):b===4&&k%3===1&&k>1?2:0,port:b===4&&k>1&&k!==4?1:0};
 const pool='bzw'+(b>1||k>4?'s':'')+(b>2||(b===2&&k>4)?'t':'')+(b>3||(b===3&&k>4)?'m':'')+(b===4&&k>4?'d':''),must=k===5?['','s','t','m','d'][b]:'';
 const foes=k<3?2:k===3?1:k<8?2:3,lo=k<6?.5:.34;let best=null,bs=-9;
 for(let t=0;t<60;t++){const l=S.genLevel(n*1000+t*17,6+n/3|0,{biome:b,style:(n+(n/10|0))%5,obs,items:pool,must,foes,mon,embers:9+(k>>1)+(b>>1)});if(!l)continue;l.mon=mon;const a=play(l,{nofoes:1,seed:3});if(!a.over||!a.over.win||a.P[0].falls>1)continue;
  let win=0;for(let q=1;q<=8;q++){const g=play(l,{seed:q*91});if(g.over&&g.over.win)win++}
  const sec=a.t/60,sc=-Math.abs(win/8-(k<4?.95:k<8?.8:.65))*3-(sec<28?(28-sec)/10:0)+(sec>70?-1:0);if(win/8>=lo&&sc>bs){bs=sc;best=l;best.w=win;best.sec=sec|0}if(bs>-.4)break}
 if(!best){console.log('NO LEVEL',n,name,JSON.stringify(obs));process.exitCode=1;continue}
 console.log(n,name,'style',(n+(n/10|0))%5,'bot',best.w+'/8',best.sec+'s',JSON.stringify(obs));out.push({name,hint:hint[n]||'',biome:b,mon,rows:best.rows});
}
fs.writeFileSync('src/campaign.js','// Made by tools/bake.cjs. Letters are explained in levels.js and sim.js.\nconst CAMPAIGN = '+JSON.stringify(out,null,0).replace(/\{"name"/g,'\n{"name"').replace(/"rows":\[/g,'"rows":[\n').replace(/","(?=[^"]{28}")/g,'",\n"')+';\nif (typeof module !== \'undefined\') module.exports = { CAMPAIGN };\n');console.log(out.length);
