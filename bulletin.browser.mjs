// Local-only browser release checks. No external network, real users, or production mutation.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {resolve,extname,sep} from 'node:path';
import {chromium,webkit,devices} from 'playwright';
const root=fileURLToPath(new URL('.',import.meta.url));
const oldWorker=execFileSync('git',['show','b476c5d4eb4b2f9ece4028db201e1c54faa64fe2:service-worker.js'],{cwd:root});
const newWorker=await readFile(resolve(root,'service-worker.js'));
const now=new Date();
const dateParts=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'America/Chicago',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now).map(p=>[p.type,p.value]));
const today=`${dateParts.year}-${dateParts.month}-${dateParts.day}`;
const tomorrow=new Date(Date.parse(today+'T12:00:00Z')+86400000).toISOString().slice(0,10);
const fixture={verified_at:now.toISOString(),events:[
 {date:tomorrow,title:'Robotics class',title_es:'Clase de robótica',category:'Education',category_es:'Educación',address:'Dallas TX 75208',details:'Workshop',details_es:'Taller',source_url:'https://example.test/class',verified:true,organizer:'Test organizer'},
 {date:tomorrow,title:'Food pantry',title_es:'Despensa de alimentos',category:'Food assistance',category_es:'Ayuda alimentaria',address:'Oak Cliff TX 75216',details:'Food',details_es:'Alimentos',source_url:'https://example.test/food',verified:true,organizer:'Test organizer'}]};
const stale={verified_at:'2020-01-01T00:00:00Z',events:[]};
let workerVersion=9;
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml'};
const server=createServer(async(req,res)=>{try{
 const u=new URL(req.url,'http://localhost');const path=u.pathname==='/'?'/index.html':u.pathname;
 if(path==='/community-events.json'){res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(fixture));return;}
 if(path==='/service-worker.js'){res.writeHead(200,{'Content-Type':'text/javascript','Cache-Control':'no-store'});res.end(workerVersion===6?oldWorker:newWorker);return;}
 const name=resolve(root,'.'+path),type=types[extname(name)];
 if(!name.startsWith(root.endsWith(sep)?root:root+sep)||!type){res.writeHead(404);res.end();return;}
 const content=await readFile(name);res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-store'});res.end(content);
 }catch{res.writeHead(404);res.end();}});
await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
const base=`http://127.0.0.1:${server.address().port}`;
const bulletin=base+'/today-in-dallas.html';
async function controlled(page){await page.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:30000});}
async function ready(page){await page.waitForFunction(()=>document.querySelector('#items')?.getAttribute('aria-busy')==='false',null,{timeout:30000});}
async function counts(page,n){await page.waitForFunction(n=>document.querySelectorAll('#items article').length===n&&document.querySelector('#items').getAttribute('aria-busy')==='false',n,{timeout:15000});}
async function v9(page){await page.waitForFunction(async()=>{const keys=await caches.keys();return keys.includes('joinprojectsol-community-preview-v9')&&!keys.includes('joinprojectsol-community-preview-v6')&&!!navigator.serviceWorker.controller;},null,{timeout:30000});}
async function check(browserType,label,opts){
 const browser=await browserType.launch();const context=await browser.newContext({...opts,timezoneId:'America/Chicago',serviceWorkers:'allow'});const page=await context.newPage();page.setDefaultTimeout(15000);const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 try{
  // Seed the real production v6 worker, confirm the regression, and open the updated bulletin directly.
  workerVersion=6;await page.goto(base+'/');await controlled(page);
  await page.evaluate(async data=>{const cache=await caches.open('joinprojectsol-community-preview-v6');await cache.put(new URL('./community-events.json',location.href),new Response(JSON.stringify(data),{headers:{'Content-Type':'application/json'}}));},stale);
  assert.equal(await page.evaluate(async()=> (await (await fetch('community-events.json',{cache:'no-store'})).json()).verified_at),stale.verified_at,'legacy worker must reproduce stale data');
  await page.goto(bulletin);await ready(page);await page.locator('[data-filter="upcoming"]').click();await counts(page,2);
  assert.match(await page.locator('#update').innerText(),/Last reviewed/);assert.doesNotMatch(await page.locator('#update').innerText(),/2020/);
  console.log(`${label}: old v6 direct-entry fresh feed PASS`);
  // Serve v9 and request update, then verify migration, real interactions and persistence.
  workerVersion=9;await page.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration();await r.update();});await v9(page);await page.reload();await ready(page);
  await page.locator('[data-filter="today"]').click();await counts(page,0);await page.locator('[data-filter="tomorrow"]').click();await counts(page,2);await page.locator('[data-filter="week"]').click();await counts(page,2);await page.locator('[data-filter="upcoming"]').click();await counts(page,2);
  await page.locator('#event-category').selectOption('Education');await page.locator('#event-search').fill('robotica 75208');await counts(page,1);assert.match(await page.locator('#items h2').innerText(),/Robotics class/);
  await page.locator('#language').click();assert.equal(await page.locator('html').getAttribute('lang'),'es');assert.match(await page.locator('#items h2').innerText(),/robótica/);
  await page.locator('#event-search').fill('no such event');await counts(page,0);assert.match(await page.locator('#items').innerText(),/No hay anuncios que coincidan/);
  await page.locator('#clear-filters').click();await counts(page,2);assert.equal(await page.locator('[data-filter="upcoming"]').getAttribute('aria-pressed'),'true');
  assert.equal(await page.locator('#items a').first().getAttribute('href'),'https://example.test/class');
  await page.locator('#event-search').focus();await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>document.activeElement.id),'event-category');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,'horizontal overflow');
  await page.reload();await ready(page);assert.equal(await page.locator('html').getAttribute('lang'),'es');await page.locator('[data-filter="upcoming"]').click();await counts(page,2);
  console.log(`${label}: v9 migration, filters, bilingual persistence and layout PASS`);
  // Warmed v9 page must show a real error during network loss and recover on reconnect.
  await context.setOffline(true);
  await page.reload({waitUntil:'domcontentloaded'});await ready(page);await counts(page,0);assert.match(await page.locator('#update').innerText(),/no están disponibles/);
  await page.locator('#language').click();assert.match(await page.locator('#update').innerText(),/temporarily unavailable/);
  await context.setOffline(false);await page.reload();await ready(page);await page.locator('[data-filter="upcoming"]').click();await counts(page,2);
  assert.deepEqual(errors,[]);console.log(`${label}: real browser offline/reconnect PASS`);
 }finally{await browser.close();}
}
try{await check(chromium,'Chromium desktop',{viewport:{width:1365,height:900}});await check(webkit,'WebKit iPhone-style emulation',devices['iPhone 13']);}finally{server.close();}
