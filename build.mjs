import fs from 'fs';
const r=f=>fs.readFileSync(f,'utf8');
const peer=r('node_modules/peerjs/dist/peerjs.min.js').replace(/\/\/# sourceMappingURL.*$/m,'').replace(/<\/script/gi,'<\\/script');
const strip=s=>s.replace(/^if \(typeof module.*$/m,'');
const js=['sim','levels','campaign','audio','draw','save','main'].map(n=>strip(r(`src/${n}.js`))).join('\n');
const html=r('src/shell.html').replace('/*SCRIPTS*/',()=>`<script>/* PeerJS (MIT License), (c) 2015 Michelle Bu and Eric Zhang, https://peerjs.com */\n${peer}</script>\n<script>(()=>{'use strict';\n${js}\n})();</script>`);
fs.writeFileSync('index.html',html);console.log(html.length);
