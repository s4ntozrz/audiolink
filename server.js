import 'dotenv/config';
import http from 'node:http';
import crypto from 'node:crypto';
import { WebSocketServer, WebSocket } from 'ws';
const PORT=Number(process.env.PORT||8080);
const origins=(process.env.ALLOWED_ORIGINS||'http://localhost:5500').split(',').map(s=>s.trim());
const TTL=Math.max(60000,Number(process.env.SESSION_TTL_MS)||600000);
const sessions=new Map(), attempts=new Map();
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const code=()=>Array.from(crypto.randomBytes(8),b=>alphabet[b%alphabet.length]).join('');
const send=(ws,obj)=>{if(ws?.readyState===WebSocket.OPEN)ws.send(JSON.stringify(obj));};
const fail=(ws,message)=>send(ws,{type:'error',message});
const server=http.createServer((req,res)=>{res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify({service:'AudioLink signaling',status:'ok'}));});
const wss=new WebSocketServer({server,maxPayload:100000,verifyClient:({origin},done)=>done(origins.includes(origin),403,'Origin denied')});
function closeSession(s,reason='Sessão encerrada') {if(s.closed)return;s.closed=true;sessions.delete(s.code);send(s.sender,{type:'ended',reason});send(s.receiver,{type:'ended',reason});for(const ws of [s.sender,s.receiver])if(ws){ws.session=null;ws.role=null;}}
function iceServers(){const list=[{urls:'stun:stun.l.google.com:19302'}];if(process.env.TURN_SECRET&&process.env.TURN_URLS){const username=`${Math.floor(Date.now()/1000)+3600}:audiolink`;const credential=crypto.createHmac('sha1',process.env.TURN_SECRET).update(username).digest('base64');list.push({urls:process.env.TURN_URLS.split(',').map(x=>x.trim()),username,credential});}return list;}
wss.on('connection',(ws,req)=>{
 ws.isAlive=true;ws.on('pong',()=>ws.isAlive=true);
 ws.on('message',raw=>{let m;try{m=JSON.parse(raw.toString());}catch{return fail(ws,'Mensagem JSON inválida');}
 if(!m||typeof m.type!=='string')return fail(ws,'Mensagem inválida');
 if(m.type==='create'){
 if(ws.session)return fail(ws,'Sessão já existe');
 let c;do{c=code();}while(sessions.has(c));
 const s={code:c,sender:ws,receiver:null,approved:false,created:Date.now(),closed:false};sessions.set(c,s);ws.session=s;ws.role='sender';send(ws,{type:'created',code:c,expiresAt:s.created+TTL,iceServers:iceServers()});return;
 }
 if(m.type==='join'){
 if(ws.session)return fail(ws,'Já conectado');
 const ip=req.socket.remoteAddress||'unknown';const a=attempts.get(ip)||{count:0,until:0};if(Date.now()>a.until){a.count=0;a.until=Date.now()+60000;}a.count++;attempts.set(ip,a);if(a.count>12)return fail(ws,'Muitas tentativas. Aguarde um minuto.');
 if(typeof m.code!=='string'||!/^[A-HJ-NP-Z2-9]{8}$/.test(m.code))return fail(ws,'Código inválido');
 const s=sessions.get(m.code);if(!s||s.closed||Date.now()-s.created>TTL)return fail(ws,'Código inexistente ou expirado');
 if(s.receiver)return fail(ws,'Esta sessão já possui receptor');
 s.receiver=ws;ws.session=s;ws.role='receiver';send(ws,{type:'pending'});send(s.sender,{type:'approval-request'});return;
 }
 const s=ws.session;if(!s||s.closed)return fail(ws,'Sem sessão ativa');
 if(m.type==='approve'&&ws===s.sender&&s.receiver){s.approved=true;send(s.receiver,{type:'approved',iceServers:iceServers()});send(s.sender,{type:'peer-ready'});return;}
 if(m.type==='reject'&&ws===s.sender){send(s.receiver,{type:'ended',reason:'Conexão recusada'});if(s.receiver){s.receiver.session=null;s.receiver.role=null;}s.receiver=null;s.approved=false;return;}
 if(m.type==='signal'){
 if(!s.approved)return fail(ws,'Aguardando autorização');
 const d=m.data;if(!d||!['offer','answer','candidate'].includes(d.type))return fail(ws,'Sinalização inválida');
 if(d.type==='candidate'){if(!d.candidate||typeof d.candidate.candidate!=='string'||d.candidate.candidate.length>3000)return fail(ws,'ICE inválido');}
 else if(typeof d.sdp!=='string'||d.sdp.length>80000)return fail(ws,'SDP inválido');
 send(ws===s.sender?s.receiver:s.sender,{type:'signal',data:d});return;
 }
 if(m.type==='leave'){if(ws===s.receiver){send(s.sender,{type:'peer-left'});s.receiver=null;s.approved=false;ws.session=null;ws.role=null;}else closeSession(s);return;}
 fail(ws,'Operação desconhecida');
 });
 ws.on('close',()=>{const s=ws.session;if(!s||s.closed)return;if(ws===s.sender)closeSession(s,'Transmissor desconectado');else{send(s.sender,{type:'peer-left'});s.receiver=null;s.approved=false;}});
});
setInterval(()=>{const now=Date.now();for(const s of sessions.values())if(now-s.created>TTL)closeSession(s,'Código expirado. Inicie nova sessão.');for(const [ip,a] of attempts)if(a.until<now)attempts.delete(ip);for(const ws of wss.clients){if(!ws.isAlive){ws.terminate();continue;}ws.isAlive=false;ws.ping();}},15000).unref();
server.listen(PORT,()=>console.log(`AudioLink signaling listening on ${PORT}`));
