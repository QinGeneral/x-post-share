'use strict';
// Integration regression. Use a clean Chrome for Testing profile and intercept all page traffic.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs/promises');
const extension = path.resolve(process.env.EXTENSION || path.join(__dirname,'../extension'));
const base = 'https://x.com/reader/status/30102';
const button = 'button[data-shitie="share"]';
const actions = '<div role="group"><button data-testid="reply">回复</button></div>';
const body = `<div data-testid="twitterArticleRichTextView">
  <div class="DraftEditor-root"><div class="DraftEditor-editorContainer"><div class="public-DraftEditor-content" contenteditable="false">
    <div data-contents="true">
      <div data-block="true"><div class="public-DraftStyleDefault-block"><span data-text="true">文章第一段。</span></div></div>
      <div data-block="true"><div class="public-DraftStyleDefault-block"><span data-text="true">最后一段。</span></div></div>
    </div>
  </div></div></div></div>`;
const story = `<article data-testid="twitterArticleReadView"><div data-testid="twitter-article-title">一篇长文</div>${body}</article>`;
const frame = (content, footer=actions) => `<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<main><article data-testid="tweet" id="post">
 <div data-testid="User-Name"><a href="/reader">读者</a><a href="/reader">@reader</a></div>
 <div id="article-slot">${content}</div>
 <a href="/reader/status/30102"><time datetime="2026-12-29T10:00:00Z">昨天</time></a>
 ${footer}
</article>
<article data-testid="tweet"><a href="/other/status/222"><time datetime="2026-12-30">今天</time></a>
 <div data-testid="tweetText">别人的回复</div>${actions}</article></main></html>`;

(async () => {
  const ctx = await chromium.launchPersistentContext('', {
    executablePath: process.env.CHROMIUM_PATH || undefined,
    channel:'chromium', headless:true,
    args:['--disable-extensions-except='+extension, '--load-extension='+extension]
  });
  try {
    const page = ctx.pages()[0];
    const popup = await ctx.newPage();
    await popup.goto('chrome://extensions/');
    const id = await popup.locator('extensions-item').filter({hasText:'拾帖'}).getAttribute('id');
    await popup.goto('chrome-extension://' + id + '/popup.html');
    await popup.locator('#note').filter({hasText:'请打开'}).waitFor();
    let html;
    await ctx.route('https://**/*', route => route.fulfill({status:200,contentType:'text/html; charset=utf-8',body:html}));
    const errors = [];
    page.on('pageerror',e => errors.push(e.message));
    page.setDefaultTimeout(3500);
    await page.bringToFront();
    const panel = page.locator('dialog[aria-label="拾帖"]');
    const option = name => panel.getByRole('button',{name,exact:true});
    const click = name => option(name).click();
    const close = async () => {
      await page.keyboard.press('Escape');
      await panel.waitFor({state:'detached'});
    };
    const save = async name => {
      const [download] = await Promise.all([page.waitForEvent('download'), click(name)]);
      return { name:download.suggestedFilename(), contents:await fs.readFile(await download.path()) };
    };
    const source = () => panel.locator('textarea').inputValue();
    const picture = async () => (await panel.locator('canvas').textContent()).replace(/\s/g,'');
    const entry = page.locator('#post '+button);
    const show = async () => {
      const result = await popup.evaluate(async () => {
        const [tab] = await chrome.tabs.query({currentWindow:true,active:true});
        return chrome.tabs.sendMessage(tab.id,{type:'shitie:open'});
      });
      assert.ok(result.opened, result.message);
    };
    const load = async (content,footer) => {
      html = frame(content,footer);
      await page.goto(base);
      await page.locator('main > article:last-child '+button).waitFor();
    };
    const verify = async () => {
      await panel.waitFor();
      await panel.getByRole('button',{name:'Markdown',exact:true}).click();
      const md = await panel.locator('textarea').inputValue();
      assert.match(md,/读者 @reader/);
      assert.match(md,/# 一篇长文\n\n文章第一段。\n\n最后一段。/);
      assert.ok(md.includes(base));
      assert.ok(!md.includes('别人的回复'));
      assert.equal(md.split('第一段').length,2);
      await page.keyboard.press('Escape');
      await panel.waitFor({state:'detached'});
    };
    await load(story);
    await show(); await verify();
    assert.equal(await entry.count(),1);
    await entry.click(); await verify();
    console.log('Nested X article · toolbar and inline share both read the parent metadata and complete body');
    await load(story,'');
    await show(); await verify();
    await load('<div data-testid="tweetText">没有操作栏的原帖</div>','');
    assert.equal(await entry.count(),0);
    await show();
    await panel.getByRole('button',{name:'Markdown',exact:true}).click();
    assert.match(await panel.locator('textarea').inputValue(),/没有操作栏的原帖/);
    await page.keyboard.press('Escape');
    await panel.waitFor({state:'detached'});
    console.log('No engagement bar · toolbar reads content independently of the injected button');
    await load('<article data-testid="twitterArticleReadView"><div data-testid="twitter-article-title">一篇长文</div></article>');
    await page.locator('#article-slot article').evaluate((el,html)=>{
      setTimeout(()=>el.insertAdjacentHTML('beforeend',html),300);
    },body);
    await show(); await verify();
    await entry.waitFor();
    await entry.click(); await verify();
    console.log('Late Draft.js content · host post is reconsidered after insertion');
    await load(`<div data-testid="tweetText">主帖自己的正文</div>
      <div role="link">${story}</div><div data-testid="quoteTweet">${story}</div>
      <article data-testid="tweet">${story}</article>
      <div class="public-DraftEditor-content" contenteditable="true">未发送的草稿</div>`);
    await show();
    await panel.getByRole('button',{name:'Markdown',exact:true}).click();
    const md = await panel.locator('textarea').inputValue();
    assert.ok(md.includes('主帖自己的正文'));
    assert.doesNotMatch(md,/别人的回复|未发送的草稿|文章第一段|一篇长文/);
    console.log('Quoted articles, replies and editable drafts excluded');
    await close();

    const tr = (s,lang='zh-CN') => `<bt-trans class="bt-wrapper bt-block" lang="${lang}" translate="no" data-status="done"><bt-inner class="bt-inner">${s}</bt-inner></bt-trans>`;
    const translated = story.replace('一篇长文','A walk'+tr('散步'))
      .replace('文章第一段。','Take a <strong>left</strong> turn.')
      .replace('</span>','</span>'+tr('向左转。'))
      .replace('最后一段。','Go home.'+tr('回家。','zh-TW'));
    await load(translated);
    await page.locator('#post [data-testid="User-Name"] a').first().evaluate((a,t)=>a.insertAdjacentHTML('beforeend',t),tr('译名'));
    await show();
    assert.equal(await panel.locator('.progress').innerText(),'已译 3 / 3');
    assert.equal(await picture(),'AwalkTakealeftturn.Gohome.');
    await click('仅中文译文');
    assert.equal(await picture(),'散步向左转。回家。');
    const png = await save('保存 PNG');
    assert.match(png.name,/-中文\.png$/);
    assert.equal(png.contents.readUInt32BE(16),1200);
    const samePixels = await panel.locator('canvas').evaluate(async (preview,base64)=>{
      const file = new Blob([Uint8Array.from(atob(base64),ch=>ch.charCodeAt(0))],{type:'image/png'});
      const bitmap = await createImageBitmap(file);
      const {width,height} = preview;
      if (width !== bitmap.width || height !== bitmap.height) return false;
      const decoded = new OffscreenCanvas(width,height).getContext('2d');
      decoded.drawImage(bitmap,0,0);
      const a = decoded.getImageData(0,0,width,height).data;
      const b = preview.getContext('2d').getImageData(0,0,width,height).data;
      return a.every((v,i)=>v === b[i]);
    },png.contents.toString('base64'));
    assert.ok(samePixels);
    await click('Markdown');
    assert.match(await source(),/# 散步\n\n向左转。\n\n回家。/);
    assert.doesNotMatch(await source(),/walk|Take|Go home|译名/);
    await click('中英对照');
    const both = await source();
    assert.match(both,/# A walk\n\n> 散步\n\nTake a \*\*left\*\* turn\.\n\n> 向左转。\n\nGo home\.\n\n> 回家。/);
    assert.doesNotMatch(both,/译名|别人的回复/);
    const file = await save('保存 .md');
    assert.match(file.name,/-中英对照\.md$/);
    assert.equal(file.contents.toString('utf8'),both);
    await click('图片');
    assert.equal(await picture(),'Awalk散步Takealeftturn.向左转。Gohome.回家。');
    await click('原文');
    await click('Markdown');
    assert.match(await source(),/Take a \*\*left\*\* turn\./);
    assert.doesNotMatch(await source(),/散步|向左|回家|译名/);
    await close();
    console.log('OpenTranslate · 3 languages in both formats, PNG and .md read back against previews');
    await page.locator('#article-slot [data-block]').first().evaluate(n=>{
      const range = document.createRange();
      range.selectNodeContents(n);
      getSelection().removeAllRanges();
      getSelection().addRange(range);
    });
    await entry.click();
    assert.match(await panel.locator('.banner').innerText(),/选中的片段/);
    await click('仅中文译文');
    assert.equal(await picture(),'向左转。');
    await click('Markdown');
    assert.match(await source(),/向左转。/);
    assert.doesNotMatch(await source(),/散步|回家|Take/);
    await click('使用全文');
    assert.match(await source(),/# 散步/);
    await close();
    console.log('Selected pair · language changes preserve the selection boundary');

    const pending = '<bt-trans class="bt-wrapper" lang="zh-CN" data-status="loading"><bt-inner class="bt-spinner"></bt-inner></bt-trans>';
    const failed = '<bt-trans class="bt-wrapper" lang="zh-CN" data-status="error"><bt-inner class="bt-error">⚠ 翻译失败，点击重试</bt-inner></bt-trans>';
    await load(`<div data-article-body-html><p>First${pending}</p><p>Second${failed}</p>
      <p>Third</p><p>Fourth${tr('Quatre','fr')}</p><p>中文原段</p><pre>let a = 5</pre></div>`);
    await entry.click();
    assert.ok(await option('仅中文译文').isDisabled());
    await page.locator('bt-trans[data-status="loading"]').evaluate((el,t)=>el.outerHTML=t,tr('第一段'));
    await panel.locator('.progress').filter({hasText:'已译 1 / 4'}).waitFor();
    await click('仅中文译文');
    await click('Markdown');
    assert.match(await source(),/第一段\n\n中文原段/);
    assert.doesNotMatch(await source(),/First|Second|Third|Fourth|Quatre|重试|⚠/);
    assert.match(await panel.locator('.banner').innerText(),/仅含已译部分/);
    await page.locator('bt-trans[data-status="error"]').evaluate((el,t)=>el.outerHTML=t,tr('第二段'));
    await panel.locator('.progress').filter({hasText:'已译 2 / 4'}).waitFor();
    assert.match(await source(),/第一段\n\n第二段/);
    await click('中英对照');
    assert.match(await source(),/Second\n\n> 第二段\n\nThird\n\nFourth/);
    assert.doesNotMatch(await source(),/Quatre|重试|⚠/);
    await close();
    console.log('Lazy translation · loading, another target language, failure and live completion isolated');

    await load(`<div data-testid="tweetText">In the morning${tr('早上')}<br><br><span>In the evening</span>${tr('晚上')}</div>`);
    await page.locator('[data-testid="tweetText"]').first().evaluate(n => {
      for (const el of n.querySelectorAll('bt-trans')) el.classList.add('bt-only');
      n.querySelector('span').setAttribute('data-bt-hidden','');
      n.firstChild.nodeValue = '';
    });
    await entry.click();
    await click('Markdown');
    assert.match(await source(),/In the morning\n\nIn the evening/);
    await click('中英对照');
    assert.match(await source(),/In the morning\n\n> 早上\n\nIn the evening\n\n> 晚上/);
    await close();
    await load(`<div data-testid="tweetText">${tr('只有译文').replace('bt-block','bt-block bt-only')}</div>`);
    await show();
    assert.ok(await option('原文').isDisabled());
    assert.ok(await option('中英对照').isDisabled());
    assert.equal(await picture(),'只有译文');
    assert.match(await panel.locator('.banner').innerText(),/双语模式/);
    await close();
    console.log('Hidden originals · preserved if available, otherwise explicit bilingual-mode hint');
    await load(`<div data-testid="tweetText">Pre-existing tab${tr('已打开的页面')}</div>`,
      `<div role="group"><button data-testid="reply">回复</button><button data-shitie="share">拾帖</button></div>`);
    await entry.click();
    await click('仅中文译文');
    assert.equal(await picture(),'已打开的页面');
    assert.equal(await entry.count(),1);
    await close();
    assert.deepEqual(errors,[]);
  } finally { await ctx.close(); }
})().catch(e=>{ console.error(e);process.exitCode=1; });
