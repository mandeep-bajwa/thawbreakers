import http from 'http';import fs from 'fs';import {createRequire} from 'module';
const {PeerServer}=createRequire('/home/claude/lib/')('peer');
http.createServer((q,s)=>{s.setHeader('content-type','text/html');s.end(fs.readFileSync('/home/claude/thaw/dist/index.html'))}).listen(8123,'127.0.0.1');
PeerServer({port:9123,host:'127.0.0.1',path:'/'});
