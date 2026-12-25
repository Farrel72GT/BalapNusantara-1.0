// Balap Nusantara - server Jaringan Lokal (tanpa paket tambahan): node server.js
const http=require('http'),fs=require('fs'),os=require('os'),crypto=require('crypto'),path=require('path');
const PORT=process.env.PORT||8080,rooms=new Map();let nextId=1;
const srv=http.createServer((q,r)=>{r.writeHead(200,{'content-type':'text/html; charset=utf-8'});fs.createReadStream(path.join(__dirname,'index.html')).pipe(r)});
function send(c,o){const d=Buffer.from(JSON.stringify(o)),n=d.length,h=n<126?Buffer.from([129,n]):n<65536?Buffer.from([129,126,n>>8,n&255]):null;if(h&&!c.s.destroyed)c.s.write(Buffer.concat([h,d]))}
const all=(R,o,skip)=>R.p.forEach(c=>c!==skip&&send(c,o));
const list=R=>R.p.map((c,i)=>({id:c.id,c:c.c,v:c.v,slot:i}));
const update=R=>R.p.forEach(c=>send(c,{t:'room',code:R.code,id:c.id,host:R.p[0].id,players:list(R)}));
function ready(R){if(R.run&&!R.go&&R.p.every(c=>c.ready)){R.go=Date.now();all(R,{t:'go'})}}
function leave(c){const R=c.R;if(!R)return;c.R=null;R.p=R.p.filter(x=>x!==c);if(!R.p.length)return rooms.delete(R.code);all(R,{t:'left',id:c.id});update(R);ready(R)}
function on(c,m){let R=c.R;if(m.t==='ping')return send(c,{t:'pong',at:m.at});
if(m.t==='join'){leave(c);let code=String(m.code||'');if(!code){do code=String(1000+crypto.randomInt(9000));while(rooms.has(code));rooms.set(code,{code,p:[]})}
R=rooms.get(code);if(!R||R.p.length>=4||R.run&&!R.done)return send(c,{t:'err',msg:'Room tidak ada, penuh, atau sedang balapan'});c.c=m.c?1:0;c.v=m.v?1:0;c.R=R;R.p.push(c);return update(R)}
if(!R)return;
if(m.t==='start'&&R.p[0]===c&&R.p.length>1){R.run=1;R.done=0;R.go=0;R.laps=[1,3,5].includes(m.l)?m.l:3;R.res=[];R.p.forEach(x=>x.ready=0);all(R,{t:'start',m:m.m?1:0,l:R.laps,players:list(R)})}
else if(m.t==='ready'){c.ready=1;ready(R)}
else if(m.t==='s'&&R.go&&[m.x,m.z,m.h,m.pr].every(Number.isFinite)){c.pr=m.pr;all(R,{t:'s',id:c.id,x:m.x,z:m.z,h:m.h,pr:m.pr},c)}
else if(m.t==='fin'&&R.go&&!R.res.some(r=>r.id===c.id)){const time=(Date.now()-R.go)/1000-3;
 // validasi dasar: jarak lap lengkap dan waktu masuk akal
 if(c.pr>=R.laps*600-40&&time>R.laps*12){R.res.push({id:c.id,time});if(R.res.length>=R.p.length)R.done=1;all(R,{t:'result',res:R.res})}}
else if(m.t==='leave')leave(c)}
srv.on('upgrade',(q,s)=>{const key=crypto.createHash('sha1').update(q.headers['sec-websocket-key']+'258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
s.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: '+key+'\r\n\r\n');s.setNoDelay(true);
const c={s,id:nextId++};let buf=Buffer.alloc(0);
s.on('data',d=>{buf=Buffer.concat([buf,d]);while(buf.length>=6){let n=buf[1]&127,o=2;if(n===126){n=buf.readUInt16BE(2);o=4}else if(n===127)return s.destroy();if(n>4096)return s.destroy();if(buf.length<o+4+n)return;
const op=buf[0]&15,k=buf.subarray(o,o+4),p=Buffer.from(buf.subarray(o+4,o+4+n));for(let i=0;i<n;i++)p[i]^=k[i&3];buf=buf.subarray(o+4+n);if(op===8)return s.end();if(op===1)try{on(c,JSON.parse(p))}catch(e){}}});
s.on('close',()=>leave(c));s.on('error',()=>{})});
srv.listen(PORT,'0.0.0.0',()=>{console.log('Buka di HP (Wi-Fi yang sama):');for(const a of Object.values(os.networkInterfaces()).flat())if(a.family==='IPv4'&&!a.internal)console.log('  http://'+a.address+':'+PORT)});
