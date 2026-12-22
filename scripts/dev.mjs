import {createServer} from 'node:http';
import {readFile,stat,readdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const arg=process.argv.indexOf('--port');
const port=Number((arg>0&&process.argv[arg+1])||process.env.PORT||4173);
let ts=0,current;
async function worker(){
 const deps=['worker/source.mjs','scripts/genrank.mjs','scripts/bundle.mjs',...(await readdir('public')).map(f=>'public/'+f)];
 const version=Math.max(...await Promise.all(deps.map(async f=>(await stat(f)).mtimeMs)));
 if(ts!==version){
  await import('./bundle.mjs?v='+version);
  const code=await readFile('worker/index.js','base64');
  current=(await import('data:text/javascript;base64,'+code)).default;
  ts=version;
 }
 return current;
}
await worker();
createServer(async(req,res)=>{
 try{
  if(req.url.startsWith('/__qa/')){
   const width=Number(req.url.split('/')[2]);
   if([320,360,390,768,1024,1366].includes(width)){
    res.writeHead(200,{'Content-Type':'text/html;charset=utf-8'});
    res.end(`<!doctype html><meta charset=utf-8><style>*{margin:0;border:0} body{background:#394552}</style><iframe title="미리보기" src="/" width="${width}" height="830"></iframe>`);return;
   }
  }
  const server=await worker();
  const result=await server.fetch(new Request(new URL(req.url,'http://127.0.0.1:'+port),{method:req.method,headers:req.headers.range?{Range:req.headers.range}:{}}),{GENRANK_API_KEY:process.env.GENRANK_API_KEY},{});
  res.writeHead(result.status,Object.fromEntries(result.headers));
  res.end(Buffer.from(await result.arrayBuffer()));
 }catch(error){console.error(error.message.slice(0,100));res.writeHead(500);res.end('Preview error')}
}).listen(port,'0.0.0.0',()=>console.log('Listening on '+port));
