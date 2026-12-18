const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),headless:true,args:['--no-sandbox']});
 const cases=[[280,650],[320,690],[375,812],[430,932],[440,956],[540,720],[620,860],[740,900],[780,900],[900,740],[1024,768],[844,390],[932,430],[1200,800]];
 const context=await browser.newContext({viewport:{width:430,height:932},hasTouch:true,isMobile:true,deviceScaleFactor:1});
 // Explicitly isolate all QA from real cloud services.
 await context.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:8765/')?r.continue():r.abort());
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/index.html'); await page.locator('.n-modal[data-modal=release]').waitFor(); 
 assert.equal(await page.locator('.n-release-card').count(),3);
 await page.locator('.n-modal [data-n-action=close]').first().click();
 for(const [width,height] of cases){
  await page.setViewportSize({width,height});await page.waitForTimeout(70);
  const d=await page.evaluate(()=>{const root=document.querySelector('#nova'),nav=document.querySelector('.n-bottom'),foot=document.querySelector('.n-foot'),scroll=document.querySelector('.n-scroll');const rect=e=>e.getBoundingClientRect().toJSON();return{w:innerWidth,h:innerHeight,root:rect(root),nav:rect(nav),foot:rect(foot),scroll:rect(scroll),scrollW:scroll.scrollWidth,clientW:scroll.clientWidth,columns:getComputedStyle(document.querySelector('.w-stats')).gridTemplateColumns,visible:getComputedStyle(nav).display}});
  assert(Math.abs(d.root.width-width)<=1,JSON.stringify(d));assert(Math.abs(d.nav.bottom-height)<=1,JSON.stringify(d));assert(d.nav.width>=width-1,JSON.stringify(d));assert(d.foot.bottom<=d.nav.top+1,JSON.stringify(d));assert(d.scroll.bottom<=d.foot.top+1,JSON.stringify(d));assert(d.scrollW<=d.clientW+1,JSON.stringify(d));
  const start=await page.locator('.n-foot').boundingBox();await page.locator('.n-scroll').evaluate(e=>e.scrollTop=e.scrollHeight);const end=await page.locator('.n-foot').boundingBox();assert.equal(start.y,end.y);
  console.log('PASS',width+'x'+height,'nav bottom',d.nav.bottom,'stats columns',d.columns);
  await page.locator('.n-bottom [data-n-action=add]').click();
  await page.locator('#nContent').fill('https://example.com/clipnest-test');
  await page.locator('#nTitle').fill('تجربة محفوظة');
  const m=await page.locator('.n-modal').boundingBox(),save=await page.locator('.n-modal .n-save').boundingBox();
  assert(m.x>=-1&&m.x+m.width<=width+1&&m.y>=-1&&m.y+m.height<=height+1,JSON.stringify(m));
  assert(save.y>=m.y&&save.y+save.height<=height+1,JSON.stringify({m,save,height}));
  if(width===430){await page.locator('.n-modal .n-save').click();await page.locator('.n-card').first().waitFor();}
  else await page.locator('.n-close').click();
 }
 // Resize editor mid-typing / fold, ensure unsaved content persists.
 await page.setViewportSize({width:430,height:932});await page.locator('.n-bottom [data-n-action=add]').click();
 await page.locator('#nContent').fill('draft survives resize');await page.setViewportSize({width:780,height:900});assert.equal(await page.locator('#nContent').inputValue(),'draft survives resize');
 // Simulate visual viewport resize while editable focused, not a physical iOS keyboard.
 await page.locator('#nContent').focus();
 await page.evaluate(()=>{Object.defineProperty(visualViewport,'height',{configurable:true,value:400});Object.defineProperty(visualViewport,'offsetTop',{configurable:true,value:0});visualViewport.dispatchEvent(new Event('resize'))});
 await page.waitForTimeout(100);assert(await page.locator('html').evaluate(el=>el.classList.contains('keyboard-open')));
 assert.equal(Math.round((await page.locator('#nova').boundingBox()).height),400);
 assert(await page.locator('.n-modal .n-save').isVisible());await page.locator('.n-close').click();
 await page.evaluate(()=>{delete visualViewport.height;delete visualViewport.offsetTop;visualViewport.dispatchEvent(new Event('resize'))});
 await page.reload();await page.locator('.n-card').first().waitFor();assert.equal(await page.locator('.n-modal[data-modal=release]').count(),0);
 // local persistence; open, edit, save, delete and restore; search focus stays on same element.
 await page.locator('.n-bottom [data-n-page=search]').click();await page.locator('#nSearch').fill('تجربة');assert.equal(await page.locator('.n-card').count(),1);
 assert.equal(await page.locator('#nSearch').evaluate(el=>document.activeElement===el),true);
 await page.locator('.n-card').click();await page.locator('[data-n-action=edit]').click();await page.locator('#nTitle').fill('تجربة معدلة');await page.locator('[data-n-action=save]').click();assert.equal(await page.locator('.n-card h3').textContent(),'تجربة معدلة');
 await page.locator('.n-card').click();page.once('dialog',d=>d.accept());await page.locator('[data-n-action=delete]').click();await page.locator('.n-empty').waitFor();
 await page.locator('.n-bottom [data-n-page=settings]').click();assert((await page.locator('.n-setting').allTextContents()).some(x=>x.includes('المزامنة مع الحساب معطلة')));
 await page.locator('[data-n-action=trash]').click();await page.locator('[data-n-restore]').click();await page.locator('.n-bottom [data-n-page=home]').click();assert.equal(await page.locator('.n-card h3').textContent(),'تجربة معدلة');
 const dbs=await page.evaluate(()=>indexedDB.databases());assert(dbs.some(x=>x.name==='clipnestNovaPreviewDB'&&x.version===7));assert(!dbs.some(x=>x.name==='clipnestDB'));assert.deepEqual(errors,[]);
 await page.locator('.n-foot button').click();assert.equal(await page.locator('.n-release-card').count(),3);await page.locator('.n-close').click();
 console.log('PASS editor keyboard mock, fold continuity, save/edit/search/delete/restore/reload, preview isolation and release summary');
 await context.close(); const desktop=await browser.newPage({viewport:{width:1440,height:900}});await desktop.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:8765/')?r.continue():r.abort());
 await desktop.goto('http://127.0.0.1:8765');await desktop.locator('.n-modal[data-modal=release]').waitFor();await desktop.locator('.n-close').click();assert(await desktop.locator('.w-side').isVisible());assert(!(await desktop.locator('.n-bottom').isVisible()));console.log('PASS desktop sidebar preserved');
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
