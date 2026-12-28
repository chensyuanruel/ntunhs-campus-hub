import {build} from 'esbuild';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {gzipSync} from 'node:zlib';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const here=dirname(fileURLToPath(import.meta.url));
const destination=process.argv[2];
if(!destination)throw Error('Please specify a private build output directory.');
const data=await readFile(join(here,'../dist/courses.json'));
const spring=JSON.parse(await readFile(join(here,'../../data/public-courses/1152.json'),'utf8'));
if(spring.term!=='1152'||!spring.courses.length||spring.courses.length!==spring.courseCount||
   spring.courses.some(c=>c.term!==spring.term)||new Set(spring.courses.map(c=>c.code)).size!==spring.courseCount||
   spring.courses.reduce((sum,c)=>sum+c.schedules.length,0)!==spring.meetingCount)throw Error('1152 課程快照不完整');
const zipped=gzipSync(data).toString('base64');
const springZip=gzipSync(JSON.stringify(spring)).toString('base64');
const {outputFiles}=await build({
 entryPoints:[join(here,'main.js')],write:false,platform:'browser',bundle:true,minify:true,
 define:{'Buffer.byteLength':'utf8Size'},plugins:[{name:'public-data',setup(b){
 b.onLoad({filter:/courses\.json$/},()=>({contents:'export default publicCatalog;',loader:'js'}));
 }}]
});
const bootstrap=`async function openCampus(){
 const utf8Size=s=>new TextEncoder().encode(s).length;
 const encoded=new URLSearchParams(location.search).get('term')==='1152'?'${springZip}':'${zipped}';
 const packed=Uint8Array.from(atob(encoded),x=>x.charCodeAt(0));
 const stream=new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'));
 const publicCatalog=await new Response(stream).json();
 ${outputFiles[0].text}
}
openCampus().catch(()=>{document.getElementById('total').textContent='課程載入失敗，請使用最新版 Chrome 或 Safari 開啟。';});`;
const html=(await readFile(join(here,'template.html'),'utf8')).replace('/*BUNDLE*/',()=>bootstrap.replace(/<\/script/gi,'<\\/script'));
await mkdir(destination,{recursive:true});
await writeFile(join(destination,'index.html'),html);
console.log('Built public catalog',JSON.parse(data).courses.length,spring.courseCount,Buffer.byteLength(html));
