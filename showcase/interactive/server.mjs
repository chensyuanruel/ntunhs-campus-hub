import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const html=readFileSync(new URL('./index.html',import.meta.url));
const script=html.toString().match(/<script>([\s\S]*?)<\/script>/)[1];
const hash=createHash('sha256').update(script).digest('base64');
createServer((req,res)=>{
 const home=['/','/index.html'].includes(req.url.split('?')[0]);
 res.writeHead(home?200:404,{'Content-Type':'text/html; charset=utf-8','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',
 'Content-Security-Policy':"default-src 'none'; script-src 'sha256-"+hash+"'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; object-src 'none'"});
 res.end(home?html:'Not found');
}).listen(Number(process.env.PORT||3000),process.env.HOST||'0.0.0.0');
