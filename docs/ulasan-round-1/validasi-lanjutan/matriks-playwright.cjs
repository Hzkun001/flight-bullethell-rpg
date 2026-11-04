// PLAYWRIGHT_MODULE=/path/to/playwright GAME_URL=http://127.0.0.1:port/game TMPDIR=... node ...
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const pw=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root=path.resolve(__dirname,'..');
const scripts=[path.join(__dirname,'persiapan-browser.js'),path.join(root,'browser/uji-browser.js')].map(p=>fs.readFileSync(p,'utf8'));
const configs=[['desktop-hd',1366,768,false],['desktop-fhd',1920,1080,false],
 ['mobile-small',360,640,true],['mobile-portrait',390,844,true],
 ['mobile-landscape',844,390,true],['tablet',820,1180,true]];
(async()=>{
 const results=[];
 for(const name of ['firefox','webkit']) {
  const browser=await pw[name].launch({headless:true});
  try {
   for(const [id,width,height,touch] of configs) {
    const context=await browser.newContext({viewport:{width,height},hasTouch:touch,deviceScaleFactor:touch?2:1});
    const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
    try {
     await page.goto(process.env.GAME_URL,{waitUntil:'networkidle'});
     await page.waitForFunction(()=>window.GameMain && window.AssetManager?.isPreloaded);
     const preparation=await page.evaluate(scripts[0]);
     const result=await page.evaluate(scripts[1]);
     const live=await page.evaluate(fs.readFileSync(path.join(root,'browser/uji-pertempuran-berjalan.js'),'utf8'));
     assert.equal(result.passed,17);assert.equal(errors.length,0);
     await page.screenshot({path:path.join(__dirname,`${name}-${id}.png`),fullPage:true});
     results.push({engine:name,version:browser.version(),configuration:id,preparation,
      physicalDevice:false,...result,liveBattle:live,pageErrors:errors,status:'LULUS'});
     console.log(name,id,'17/17 PASS');
    } catch(e) { results.push({engine:name,version:browser.version(),configuration:id,status:'GAGAL',error:String(e),pageErrors:errors}); }
    finally {await context.close();}
   }
  } finally {await browser.close();}
 }
 fs.writeFileSync(path.join(__dirname,'hasil-firefox-webkit.json'),JSON.stringify({
  executedAt:new Date().toISOString(),revision:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),
  host:process.platform+' '+process.arch,physicalDevicesTested:1,
  note:'Viewport/touch emulation on one Linux host; WebKit is a Playwright build, not Safari on Apple hardware.',results},null,2)+'\n');
 assert.equal(results.length,12);assert.ok(results.every(r=>r.status==='LULUS'),JSON.stringify(results.filter(r=>r.status!=='LULUS')));
})();
