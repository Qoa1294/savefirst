import {readFile,writeFile,readdir,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
const root=fileURLToPath(new URL('../',import.meta.url));
const read=(s,c='utf8')=>readFile(resolve(root,s),c);
const files={};
for(const f of ['index.html','discovery.js','discovery.css','overview.js','overview.css','logo.svg','style.css','app.js','studio.js','studio.css','mlt.js','cut.js','policy.js','probe.js','train.js','week.js']){
 files['/'+f]=await read('public/'+f);
}
for(const jpg of (await readdir(resolve(root,'public/og'))).sort()){
 if(/^[a-z]+\.jpg$/.test(jpg))files['/og/'+jpg]=await read('public/og/'+jpg,'base64');
}
const sample=[];
for(const [id,seconds,title] of [['coast',61,'바닷가'],['train',82,'해안 열차'],['sunset',98,'노을']]){
 const name=id+'.webm';
 for(const ext of ['jpg','webm'])files['/sample/'+id+'.'+ext]=await read('public/sample/'+id+'.'+ext,'base64');
 sample.push({name,seconds,title,mb:Buffer.from(files['/sample/'+name],'base64').length/1e6});
}
files['/studio.js']='window.SAMPLE_CLIPS='+JSON.stringify(sample)+';\n'+files['/studio.js'];
// Send a usable first view without waiting on eleven stylesheet and script requests.
const poster=await read('public/sample/start.jpg','base64');
const css=['style','studio','overview','discovery'].map(name=>files['/'+name+'.css']).join('\n');
const client=['policy','train','probe','cut','mlt','discovery','overview','app','studio'].map(name=>files['/'+name+'.js']).join('\n;\n');
if(css.includes('</style>')||client.includes('</script>'))throw Error('Unexpected markup in application source');
files['/index.html']=files['/index.html']
 .replace(/<link rel="stylesheet" href="style.css">.*?\n/,()=>'<style>'+css+'\n#scene{background:center 52% / cover url(data:image/jpeg;base64,'+poster+')}</style>\n')
 .replace(/<script defer src="policy.js">.*?\n/,'\n')
 .replace('</body>',()=>'<script>\n'+client+'\n</script>\n</body>');
const seed=JSON.parse(files['/week.js'].replace(/^window\.GEN_WEEK\s*=\s*/,'').replace(/;\s*$/,''));
const sources=[
 'const ASSETS = '+JSON.stringify(files)+';',
 'const SEEDED = '+JSON.stringify(seed)+';',
 (await read('scripts/genrank.mjs')).replace(/^export /gm,''),
 files['/policy.js'].replace(/^if\(typeof module.*$/gm,''),
 files['/discovery.js'],
 files['/overview.js'],
 await read('worker/source.mjs'),
 'export default handler;\n'
];
await mkdir(resolve(root,'worker'),{recursive:true});
await writeFile(resolve(root,'worker/index.js'),sources.join('\n'));
