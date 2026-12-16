const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const html=read('index.html'),css=read('nova.css'),sw=read('sw.js'),manifest=JSON.parse(read('manifest.json'));
assert.equal(html,read('preview.html'));
assert(!html.includes('max-width:620px'));
assert.match(html,/const VERSION='4\.2\.0',DB_NAME=NOVA_PREVIEW\?'clipnestNovaPreviewDB':'clipnestDB',DB_VERSION=7/);
assert.match(sw,/const VERSION='4\.2\.0'/);
assert.match(html,/maximum-scale=1,user-scalable=no,viewport-fit=cover/);
assert.match(css,/#nova\{width:100%;max-width:none;height:100%;height:100dvh/);
assert.match(css,/#nova \.n-bottom\{position:relative;inset:auto;max-width:none/);
assert.match(html,/<\/main><footer class="n-foot">.*?<\/footer><nav/);
assert.equal(manifest.display,'standalone');assert.equal(manifest.orientation,'any');
assert.equal(manifest.scope,'./');assert.equal(manifest.start_url,'./');
for(const icon of manifest.icons)assert(fs.existsSync(path.join(root,icon.src)));
assert(fs.existsSync(path.join(root,'apple-touch-icon.png')));
const selector=html.match(/const NOVA_PREVIEW=.*?;/)[0];
for(const [url,preview] of [
 ['https://irumaithy.github.io/ClipNest/',false],['https://irumaithy.github.io/ClipNest/index.html',false],
 ['https://irumaithy.github.io/ClipNest/preview.html',true],['https://irumaithy.github.io/ClipNest/?preview=1',true],
 ['https://irumaithy.github.io/another-app/',true],['https://preview.example/ClipNest/',true],
 ['http://localhost:8765/',true]
])assert.equal(vm.runInNewContext(selector+'NOVA_PREVIEW',{location:new URL(url),URLSearchParams}),preview,url);
const listeners={};const cached={ok:true,label:'cached-shell'},online={ok:true,label:'online'};
const cache={match:async k=>typeof k==='string'&&k.endsWith('/index.html')?cached:undefined,put:async()=>{},addAll:async()=>{}};
const sandbox={self:{registration:{scope:'https://irumaithy.github.io/ClipNest/'},addEventListener:(n,fn)=>listeners[n]=fn,clients:{claim:async()=>{}},skipWaiting:async()=>{}},URL,Request,Response,caches:{open:async()=>cache,keys:async()=>[],delete:async()=>true},fetch:async()=>online};
vm.runInNewContext(sw,sandbox);
async function dispatch(url,mode='navigate'){
 let promise;listeners.fetch({request:{url,mode,method:'GET'},respondWith:p=>promise=p,waitUntil:()=>{}});
 return promise?await promise:undefined
}
(async()=>{
 assert.equal(await dispatch('https://irumaithy.github.io/ClipNest/'),cached);
 assert.equal(await dispatch('https://irumaithy.github.io/ClipNest/?url=https%3A%2F%2Fexample.com'),cached);
 assert.equal(await dispatch('https://irumaithy.github.io/ClipNest/preview.html'),undefined);
 assert.equal(await dispatch('https://irumaithy.github.io/ClipNest/?preview=1'),undefined);
 assert.equal(await dispatch('https://irumaithy.github.io/other/'),undefined);
 console.log('PASS: version, manifest/assets, responsive contracts, preview routing, immutable offline shell.');
})().catch(e=>{console.error(e);process.exit(1)});
