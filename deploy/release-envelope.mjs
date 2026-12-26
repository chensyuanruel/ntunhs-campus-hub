import {readFileSync,writeFileSync,chmodSync,existsSync} from 'node:fs';
import {generateKeyPairSync,sign,verify} from 'node:crypto';
const [mode,a,b,c]=process.argv.slice(2);
try {
 if(mode==='keygen'){
  if(existsSync(a)||existsSync(b))throw Error('Key exists');
  const k=generateKeyPairSync('ed25519');
  writeFileSync(a,k.privateKey.export({type:'pkcs8',format:'pem'}),{mode:0o600});chmodSync(a,0o600);
  writeFileSync(b,k.publicKey.export({type:'spki',format:'pem'}));
 } else if(mode==='sign'){
  const payload=readFileSync(a);JSON.parse(payload);
  writeFileSync(c,JSON.stringify({payload:payload.toString('base64'),signature:sign(null,payload,readFileSync(b)).toString('base64')})+'\n');
 } else if(mode==='verify'){
  const e=JSON.parse(readFileSync(a==='-'?0:a));const payload=Buffer.from(e.payload,'base64');
  if(!verify(null,payload,readFileSync(b),Buffer.from(e.signature,'base64')))throw Error('Signature rejected');
  process.stdout.write(payload);
 } else throw Error('keygen private public | sign payload private output | verify envelope public');
} catch {console.error('Release envelope operation rejected');process.exitCode=1;}
