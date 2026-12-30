const {test} = require('node:test');
const assert = require('node:assert/strict');
const S = require('../extension/model.js');
require('../extension/cards.js');
require('../extension/archive.js');

test('canonical source strips tracking without converting an external link to an X post', () => {
  assert.deepEqual(S.statusURL('https://mobile.twitter.com/sample_1/status/81001/photo/1?q=123'),
    {handle:'sample_1',id:'81001',url:'https://x.com/sample_1/status/81001'});
  assert.equal(S.statusURL('https://x.com/han/article/1000').url,'https://x.com/han/article/1000');
  assert.equal(S.statusURL('https://notx.com/han/status/10'),null);
  assert.equal(S.statusURL('https://x.com/han/status/10/analytics'),null);
  assert.equal(S.statusURL('/i/web/status/123').handle,'');
  assert.equal(S.postDate(null,'4:50 · 2006年3月22日','20'),'2006年3月22日');
});

test('Markdown protects literals and links only to HTTP(S)', () => {
  const text = '中文 <img> [x] *摘录*\n换行 👨‍👩‍👧‍👦';
  const post = {name:'作者',handle:'alice_x',date:'2026年3月2日',url:'https://x.com/alice_x/status/40',
    blocks:[...S.plainBlocks(text),{kind:'p',text:'参考',runs:[{text:'参考',href:'https://example.org/(path)'},{text:'拒绝',href:'javascript:alert(1)'}]}]};
  const md = S.markdown(post,S.preferences());
  assert.ok(md.includes('**作者 @alice_x**'));
  assert.ok(md.includes('中文 \\<img\\> \\[x\\] \\*摘录\\*  \n换行 👨‍👩‍👧‍👦'));
  assert.ok(md.includes('[参考](https://example.org/%28path%29)拒绝'));
  assert.ok(!md.includes('javascript'));
  const bodyOnly = S.markdown(post,{author:false,source:false,links:false,quote:true});
  assert.ok(!bodyOnly.includes('https://') && bodyOnly.startsWith('> 中文'));
  assert.equal(S.safeURL('//bad.example/'),'');
  assert.equal(S.safeURL('https://user:pass@bad.example'),'');
});

test('code blocks can contain fences, lists and quotations remain separate', () => {
  const post = { blocks:[{kind:'heading',level:1,text:'标题'},{kind:'item',text:'第一',number:1},
    {kind:'item',text:'第二',number:2},{kind:'quote',text:'引用'},{kind:'code',text:'```\nx=2'}]};
  const md = S.markdown(post,{});
  assert.equal(md,'# 标题\n\n1. 第一\n2. 第二\n\n> 引用\n\n````\n```\nx=2\n````\n');
});

test('three language views preserve original runs and align each translation exactly once', () => {
  const blocks = [
    {kind:'heading',level:1,text:'A walk',translation:'散步'},
    {kind:'p',text:'Start here',runs:[{text:'Start ',bold:true},{text:'here',href:'https://example.com'}],translation:'从这里开始'},
    {kind:'item',number:1,text:'Turn left',translation:'左转'},
    {kind:'item',number:2,text:'Go home',translation:'回家'},
    {kind:'quote',text:'Wait',translation:'等一等'},
    {kind:'p',text:'原本就是中文。'}, {kind:'code',text:'print(42)'}
  ];
  const render = mode => S.markdown({ blocks:S.localizedBlocks(blocks, mode) }, {});
  const original = render('original');
  assert.match(original,/\*\*Start\*\* \[here\]\(https:\/\/example.com\/\)/);
  assert.doesNotMatch(original,/从这里|散步/);
  assert.equal(render('zh'),'# 散步\n\n从这里开始\n\n1. 左转\n2. 回家\n\n> 等一等\n\n原本就是中文。\n\n```\nprint(42)\n```\n');
  const both = render('both');
  assert.match(both,/# A walk\n\n> 散步/);
  assert.match(both,/1\. Turn left  \n   左转\n2\. Go home  \n   回家/);
  assert.equal(both.split('原本就是中文。').length,2);
  assert.equal(render('original'),original);
});

test('only Chinese excludes unavailable text, reports missing source and preserves neutral blocks', () => {
  const blocks = [{kind:'p',text:'An untranslated sentence'}, {kind:'p',text:'Loading',translation:''},
    {kind:'p',text:'Bad request',translation:'',failed:true}, {kind:'p',text:'',translation:'已译内容',missingOriginal:true},
    {kind:'p',text:'中文段落'}, {kind:'p',text:'123 🍀'}, {kind:'rule',text:''}];
  assert.deepEqual(S.languageInfo(blocks), {detected:true,total:4,ready:1,failed:1,missingOriginal:true});
  assert.equal(S.markdown({blocks:S.localizedBlocks(blocks,'zh')},{}),'已译内容\n\n中文段落\n\n123 🍀\n\n---\n');
});

test('only whole selected paragraphs can be switched to the matching translation', () => {
  const blocks = [{kind:'heading',text:'An article',translation:'一篇文章'},
    {kind:'p',text:'Keep this.',translation:'保留这段。'}, {kind:'p',text:'And this.',translation:'还有这段。'}];
  assert.deepEqual(S.matchExcerpt(blocks,'Keep this.\n保留这段。\n\nAnd this.\n还有这段。'),{start:1,end:3,language:'both'});
  assert.equal(S.matchExcerpt(blocks,'保留这段。').language,'zh');
  assert.equal(S.matchExcerpt(blocks,'Keep this.').language,'original');
  assert.equal(S.matchExcerpt(blocks,'Keep this'),null);
});

test('preference sanitation excludes previous posts and invalid inputs', () => {
  assert.deepEqual(S.preferences({theme:'night',font:'bad',size:99,author:false,text:'private'}),{
    theme:'night',font:'serif',size:36,author:false,source:true
  });
});

test('wrap preserves graphemes, Chinese punctuation, Latin words and long links', () => {
  const seg = new Intl.Segmenter('zh',{granularity:'grapheme'});
  const width = s => Array.from(seg.segment(s)).length;
  for (const text of ['中文，一段。中文！','好👩🏽‍💻👌🏽👨‍👩‍👧‍👦好','https://example.com/long_link','here are some words']){
    const lines = S.wrap(text,5,width);
    assert.equal(lines.join('').replaceAll(' ',''),text.replaceAll(' ',''));
    assert.ok(lines.every(s=>width(s)<=5 && !/^[，。！]/.test(s)));
  }
  assert.deepEqual(S.wrap('写作最有趣的地方，是你坐下来时，并不知道自己到底在想什么。',16,width),
    ['写作最有趣的地方，是你坐下来时，','并不知道自己到底在想什么。']);
});

test('pagination keeps line order and bounds even with hanging headings', () => {
  for (let length=1;length<=250;length++) {
    const rows = Array.from({length},(_,i)=>({id:i, height:42+i%5,gap:i%4?0:24,keepNext:i%7===0}));
    const pages = S.paginate(rows,620);
    assert.deepEqual(pages.flatMap(page=>page.rows.map(line=>line.id)),rows.map(line=>line.id));
    assert.ok(pages.every(page=>page.used<=620 && page.rows[0].y===0));
  }
});

test('bilingual pagination keeps fitting pairs together without clipping oversized pairs', () => {
  const rows = [null,0,0,0,1,1,2,2,2,2,2,2,2,2,2].map((pair,i) =>
    ({pair:pair ?? undefined, height:35,gap:i===0 ? 0 : 5,text:i}));
  const pages = S.paginate(rows,130);
  assert.deepEqual(pages[1].rows.map(r=>r.text),[1,2,3]);
  assert.deepEqual(pages.flatMap(p=>p.rows.map(row=>row.text)),rows.map(row=>row.text));
  assert.ok(pages.every(p=>p.used<=130));
});

test('ZIP directory lists every UTF-8 file and stores correct offsets and CRC32', async () => {
  const file = await S.archive(2, i=>({filename:'第'+i+'.png',blob:new Blob(['123456789'])}));
  const b = Buffer.from(await file.arrayBuffer());
  assert.equal(b.readUInt32LE(0),0x04034b50);
  assert.equal(b.readUInt32LE(14),0xcbf43926);
  assert.equal(b.readUInt16LE(b.length-12),2);
  const offset=b.readUInt32LE(b.length-6);
  assert.equal(b.readUInt32LE(offset),0x02014b50);
  assert.equal(b.subarray(offset+46,offset+46+b.readUInt16LE(offset+28)).toString(),'第0.png');
});
