// Export an offline demo without servers, imports or remotely hosted assets.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve, dirname, extname } from 'node:path';

const root = fileURLToPath(new URL('../dist/', import.meta.url));
const output = resolve(process.argv[2] || 'PayBayGo.html');
const read = file => fs.readFileSync(resolve(root, file), 'utf8');
const types = {'.mp4':'video/mp4','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2'};
const inline = file => {
  const type = types[extname(file)];
  if (!type || !/^assets\/[\w.-]+$/.test(file)) throw new Error('Invalid asset '+file);
  return 'data:'+type+';base64,'+fs.readFileSync(resolve(root,file)).toString('base64');
};
const license = ['assets/three-LICENSE.txt','assets/Geist-OFL.txt'].map(read).join('\n');
const js = [];
let doc = read('index.html')
  .replace(/\s*<link rel="preload"[^>]*>/g,'')
  .replace('<link rel="stylesheet" href="style.css">', () => '<style>\n' + read('style.css') + '\n</style>')
  .replace(/\s*<script defer src="([\w.-]+)"><\/script>/g, (_,name)=>{
    const code = read(name).replace(/<\/script/gi,'<\\/script');
    js.push('<script>\n'+code+'\n</script>');return '';
  })
  .replace(/"(assets\/[\w.-]+\.(?:webp|svg|woff2|mp4))"/g,(_,file)=>'"'+inline(file)+'"')
  .replace('</body>',()=>js.join('\n')+'\n<!--\n'+license+'\n-->\n</body>');
if(js.length!==3||/<script [^>]*src=/.test(doc)||/["']assets\//.test(doc))throw new Error('External dependencies remain');
fs.mkdirSync(dirname(output),{recursive:true});
fs.writeFileSync(output,doc,{encoding:'utf8',flag:'wx'});
console.log('Wrote '+output+' ('+Buffer.byteLength(doc)+' bytes)');

