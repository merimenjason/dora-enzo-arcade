import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const base = process.env.BASE_URL ?? 'http://localhost:3000';
const browser = await chromium.launch();
try {
  const p = await browser.newPage({reducedMotion:'reduce', viewport:{width:1280,height:800}});
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.on('response', r => { if (r.url().includes('nine-lives-high') && r.status() >= 400) errors.push(r.url()); });
  await p.goto(base);
  await p.locator('.arcade-card[href="/nine-lives-high"]').click();
  const ready = () => p.waitForSelector('main[data-ready="true"]');
  await ready();
  const end = async () => {
    await p.click('#end');
    await p.waitForSelector('main[data-moving="false"]');
  };
  async function place(i,n){
    await p.locator('.tools button').nth(i).click();
    const box = await p.locator('#street').boundingBox();
    const x = Math.floor(n/10), y = n%10;
    await p.mouse.click(box.x+(820+81*x-66*y)*box.width/1672,box.y+(410+19*x+38*y)*box.height/941);
  }
  // Record canvas draws at normal speed before switching to fast puzzle checks.
  await p.emulateMedia({reducedMotion:'no-preference'});
  await p.reload();
  await ready();
  await p.evaluate(()=>{
    const ctx=document.querySelector('#street').getContext('2d');
    window.swats=[];
    const draw=ctx.drawImage;
    ctx.drawImage=function(image,...args){
      if(image.src?.endsWith('/paw2.webp')){
        const m=ctx.getTransform();
        window.swats.push([m.e,m.f]);
      }
      return draw.call(ctx,image,...args);
    };
  });
  const eye=()=>p.evaluate(()=>document.querySelector('#street').getContext('2d').getImageData(838,252,1,1).data[0]);
  await place(0,4);
  await p.waitForTimeout(400);
  const left=await eye();
  await place(0,50);
  await p.waitForTimeout(400);
  assert.ok(await eye()>left+50,'pupil follows the laser to the right');
  await place(0,4);
  await end();
  const swats=await p.evaluate(()=>window.swats);
  for(const [x,y] of [[556,562],[997,505]]){
    assert.ok(swats.some(([a,b])=>Math.hypot(a-x,b-y)<8),'paw lands at '+x+','+y);
  }
  await p.emulateMedia({reducedMotion:'reduce'});
  await p.reload();
  await ready();
  await p.click('#help');
  await p.click('#go');
  await end();
  await end();
  assert.match(await p.innerText('dialog'), /close call/);
  await p.click('#go');
  await p.click('#undo');
  const runs = [
    [null,0,'fish',5,[34,50],25,25,25],
    [0,[32,0],10,25,'fish',24,45,15,35],
    [0,0,[32,0],40,25,30,'fish',15,34,44]
  ];
  for (const [stage, moves] of runs.entries()) {
    if (stage) { await p.reload(); await ready(); }
    assert.equal(await p.getAttribute('main','data-crossing'),String(stage+1));
    if (stage===2) await p.setViewportSize({width:390,height:844});
    for (const move of moves) {
      if (Array.isArray(move)) await place(2,move[0]);
      if (move==='fish') await place(1,0);
      else if (move!==null) await place(0,Array.isArray(move)?move[1]:move);
      await end();
      assert.equal(await p.locator('dialog:visible').filter({hasText:'close call'}).count(),0);
    }
    assert.equal(await p.innerText('#counter'),'3/3');
    await p.click('#go');
  }
  await p.locator('.back').click();
  await p.waitForSelector('.arcade-grid');
  assert.deepEqual(errors,[]);
  console.log('Nine Lives High passed menu, undo, all three crossings, saves and mobile layout');
} finally { await browser.close(); }
