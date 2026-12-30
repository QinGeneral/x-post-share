'use strict';
// Real MV3 extensions, disposable Chrome profile, an intercepted X tab and a
// loopback-only model fixture. Neither cloud credentials nor an X login are used.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const http = require('node:http');
const source = path.resolve(__dirname, '..');
const extensions = [
  process.env.EXTENSION || path.join(source,'extension'),
  process.env.OPENTRANSLATE || path.join(source,'../OpenTranslate')
].map(p=>path.resolve(p)).join(',');
const calls = [];
let speed = 110, rejectNext = false;
const samples = [
  ['Mountain diary','山行日记'],
  ...Array.from({length:36},(_,i)=>[`Walking past marker ${i+1} today.`,`今天走过了第 ${i+1} 号路标。`])
];
const dict = new Map(samples);
const server = http.createServer(async (req,res)=>{
  if (req.url !== '/v1/chat/completions' || req.method !== 'POST') { res.writeHead(404); res.end(); return; }
  let raw = '';
  for await (const buf of req) raw += buf;
  const messages = JSON.parse(raw).messages;
  const texts = JSON.parse(messages.at(-1).content);
  calls.push(texts);
  const reject = rejectNext;
  rejectNext = false;
  await new Promise(r=>setTimeout(r,speed));
  res.writeHead(reject?401:200, {'Content-Type':'application/json; charset=utf-8'});
  res.end(JSON.stringify(reject ? { error:{message:'Invalid API key: PRIVATE_TEST_MARKER'} }
    : { choices:[{message:{role:'assistant',content:JSON.stringify(texts.map(s=>dict.get(s) || s))}}] }));
});
const translated = text=>`<bt-trans lang="zh-CN" class="bt-wrapper bt-block" data-status="done"><bt-inner class="bt-inner">${text}</bt-inner></bt-trans>`;
const fixture = (withPageTranslation=false)=>`<!doctype html><html><meta charset="utf-8"><title>Story</title>
<style>body{font:18px/1.6 system-ui;width:min(580px,95vw);margin:0 auto}h1{padding-top:130px} [data-block]{min-height:330px}main{border-inline:1px solid #ddd;padding:10px 25px}</style>
<main><article data-testid="tweet" id="post"><div role="group"><button data-testid="reply">Reply</button></div>
  <div data-testid="User-Name"><a href="/test">Author</a><a href="/test">@test</a></div>
  <a href="/test/status/900009"><time datetime="2026-12-28T10:00:00Z">28</time></a>
  <article data-testid="twitterArticleReadView">
   <h1 data-testid="twitter-article-title">${samples[0][0]}</h1>
   <div data-testid="twitterArticleRichTextView"><div class="public-DraftEditor-content" contenteditable="false">
   ${samples.slice(1).map(([text,tr],i)=>`<div data-block="true"><div class="public-DraftStyleDefault-block"><span data-text="true">${text}</span>${withPageTranslation && i===0?translated(tr):''}</div></div>`).join('')}
   <p>${samples[2][0]}</p><p>这段本来就是中文。</p><pre>doNotSendCode()</pre>
   </div></div>
   <div data-testid="quoteTweet"><p>Private quote.</p></div>
  </article>
  <div contenteditable="true">Do not send this draft.</div>
</article>
<article data-testid="tweet"><div data-testid="tweetText">Unrelated reply.</div></article></main></html>`;

async function main() {
  await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve));
  const ctx=await chromium.launchPersistentContext('',{
    executablePath:process.env.CHROMIUM_PATH || undefined, channel:'chromium',headless:true,
    args:['--disable-extensions-except='+extensions,'--load-extension='+extensions,'--disable-background-networking'],
    viewport:{width:1440,height:960}, locale:'zh-CN', acceptDownloads:true
  });
  const page=ctx.pages()[0];
  page.setDefaultTimeout(8500);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{ if(m.type()==='error' && m.location().url.startsWith('chrome-extension:')) errors.push(m.text()); });
  const panel=page.locator('dialog[aria-label="拾帖"]');
  const button=name=>panel.getByRole('button',{name,exact:true});
  const click=name=>button(name).click();
  const progress=label=>panel.locator('.progress').filter({hasText:label}).waitFor();
  const close=async()=>{await page.keyboard.press('Escape');await panel.waitFor({state:'detached'});};
  const open=async()=>{
    await page.locator('#post button[data-shitie="share"]').click();
    await panel.waitFor();
    await page.waitForFunction(()=>document.querySelector('[data-shitie=overlay]')?.shadowRoot?.querySelector('[data-value=zh]:enabled'));
  };
  const shot=async name=>{
    if (process.env.ART) await page.screenshot({path:path.join(process.env.ART,name+'.png'),animations:'disabled'});
  };
  let doc=fixture();
  try {
    await ctx.route('https://**/*',r=>r.request().resourceType()==='document'
      ? r.fulfill({status:200,contentType:'text/html; charset=utf-8',body:doc}) : r.fulfill({status:204}));
    const worker=ctx.serviceWorkers()[0] || await ctx.waitForEvent('serviceworker',{timeout:7000});
    assert.equal(await worker.evaluate(()=>chrome.runtime.getManifest().name),'OpenTranslate');
    const configure=patch=>worker.evaluate(opts=>chrome.storage.sync.set(opts),patch);
    await configure({ baseUrl:'http://127.0.0.1:'+server.address().port+'/v1', model:'test-share', autoSites:[],
      targetLang:'ja', batchSize:4, enableCache:true,showFab:false });
    await page.bringToFront();
    const navigate=()=>page.goto('https://x.com/test/status/900009');
    await navigate();
    assert.ok(await page.evaluate(()=>document.documentElement.scrollHeight>innerHeight*10));
    await open();
    assert.equal(await page.locator('bt-trans').count(),0);
    await click('Markdown');
    await panel.locator('[data-value=zh]').evaluate(el=>el.click());
    assert.equal(calls.length,0);
    assert.equal(await button('原文').getAttribute('aria-pressed'),'true');
    await shot('share-auto');
    await click('仅中文译文');
    assert.ok(await button('保存 .md').isDisabled());
    await progress(/翻译中 [1-9]/);
    await click('中英对照');
    await click('图片');
    await shot('share-translating');
    await progress('已译 38 / 38');
    assert.ok(await button('保存 PNG').isEnabled());
    await shot('share-automatic-done');
    const pages=panel.locator('select');
    const count=await pages.locator('option').count();
    let rows='';
    for (let i=0;i<count;i++) {
      await pages.selectOption({index:i});
      rows+=await panel.locator('canvas').textContent();
    }
    const flat=s=>s.replace(/\s/g,'');
    const end='这段本来就是中文。doNotSendCode()';
    assert.ok(flat(rows)===flat(samples.flat().join('') + samples[2].join('') + end));
    assert.equal(await page.evaluate(()=>scrollY),0);
    assert.equal(await page.locator('bt-trans').count(),0);
    assert.deepEqual(calls.flat(),samples.map(([s])=>s));
    assert.ok(calls.every(batch=>batch.length<=4));
    assert.equal(await worker.evaluate(async()=>(await chrome.storage.sync.get('targetLang')).targetLang),'ja');
    await click('Markdown');
    await click('仅中文译文');
    const [download]=await Promise.all([page.waitForEvent('download'),click('保存 .md')]);
    const md=await fs.readFile(await download.path(),'utf8');
    assert.equal(md,await panel.locator('textarea').inputValue());
    assert.doesNotMatch(md,/marker|Walking|Mountain|Unrelated|Private|draft/);
    for (const [,tr] of samples) assert.ok(md.includes(tr));
    assert.equal(md.split(samples[2][1]).length,3);
    console.log('No page translation · 38/38 including one repeated paragraph,',calls.length,'batches,',count,'PNG pages, Markdown file, scrollY=0');
    await close();
    const delivered=calls.length;
    await open();
    await click('中英对照');
    await progress('已译 38 / 38');
    assert.equal(calls.length,delivered);
    await close();
    console.log('Second share · OpenTranslate cache satisfied every request, original target language preserved');

    calls.length=0; speed=250;
    await configure({ model:'test-interrupted',enableCache:false,targetLang:'zh-CN' });
    doc=fixture(true);await navigate();
    await open();
    await click('仅中文译文');
    await progress(/翻译中 [5-9]/);
    await click('暂停');
    const paused=calls.length;
    await page.waitForTimeout(450);
    assert.equal(calls.length,paused);
    rejectNext=true;
    await click('继续翻译');
    await panel.locator('.banner').filter({hasText:'API Key'}).waitFor();
    assert.doesNotMatch(await panel.innerText(),/PRIVATE_TEST_MARKER/);
    const failed=calls.at(-1);
    speed=25;
    await click('重试');
    await progress('已译 38 / 38');
    assert.ok(!calls.flat().includes(samples[1][0]));
    assert.deepEqual(calls.flat().filter(t=>!failed.includes(t)),samples.map(([s])=>s).filter(s=>s!==samples[1][0] && !failed.includes(s)));
    assert.ok(failed.every(s=>calls.flat().filter(v=>v===s).length===2));
    await close();
    console.log('Existing translation skipped · pause, resume, redacted error, retry of missing paragraphs only');

    calls.length=0; speed=220;
    await open();await click('中英对照');
    await progress(/翻译中 [5-9]/);
    await close();
    const stopped=calls.length;
    await page.waitForTimeout(500);
    assert.ok(stopped>0 && stopped<10);
    assert.equal(calls.length,stopped);
    assert.equal(await page.evaluate(()=>scrollY),0);
    console.log('Closing stops subsequent batches · no extension errors');

    // Exercise the genuine OpenTranslate IntersectionObserver path, with only
    // the top of the page in view and no scroll-to-bottom setup.
    calls.length=0;
    speed=340;
    await configure({ model:'test-lazy', autoSites:['x.com'],enableCache:false });
    doc=fixture();await navigate();
    const units=page.locator('.public-DraftEditor-content bt-trans');
    await units.first().waitFor({state:'attached'});
    await page.locator('.public-DraftEditor-content bt-trans[data-status="loading"]').first().waitFor({state:'attached'});
    const idle=await page.locator('.public-DraftEditor-content bt-trans:not([data-status])').count();
    assert.ok(idle>20);
    await open();
    await click('中英对照');
    await progress('已译 38 / 38');
    assert.equal(await page.evaluate(()=>scrollY),0);
    const seen=calls.flat();
    for(const [s] of samples) assert.equal(seen.filter(t=>t===s).length,1,s);
    assert.ok(await page.locator('.public-DraftEditor-content bt-trans:not([data-status])').count()>20);
    await click('Markdown');
    assert.match(await panel.locator('textarea').inputValue(),/marker 36 today\.\n\n> 今天走过了第 36 号路标。/);
    await close();
    console.log('Real OpenTranslate lazy loading ·',idle,'units outside initial viewport, all 38 in preview, original scroll position, no duplicate requests');
    assert.deepEqual(errors,[]);
  } catch(e) {
    console.error('Requests',calls.length,'progress',await panel.locator('.progress').allTextContents(),'banner',await panel.locator('.banner').allTextContents(),errors);
    throw e;
  } finally { await ctx.close(); }
}
main().catch(e=>{ console.error(e);process.exitCode=1; }).finally(()=>server.close());
