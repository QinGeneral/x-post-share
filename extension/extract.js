'use strict';
((S) => {
  // X serves both a React Native Web layout and a newer semantic HTML layout.
  const DRAFT = '.public-DraftEditor-content:not([contenteditable="true"])';
  const LONG = '[data-article-body-html], [data-testid="twitterArticleRichTextView"], .x-article-body, [data-article-part="body"], ' + DRAFT;
  const READER = '[data-testid="twitterArticleReadView"]';
  const EDITOR = '[contenteditable]:not([contenteditable="false"]), [data-testid^="tweetTextarea_"]';
  const TITLE = '[data-article-part="title"], [data-testid="twitter-article-title"], [data-testid="twitterArticleTitle"], h1';
  const TEXT = '[data-testid="tweetText"], div[lang][dir].whitespace-pre-wrap, div[lang][dir="auto"], [id$="-text"][lang]';
  const EMBED = '[data-testid="quoteTweet"], [data-testid="card.wrapper"], [data-testid="tweetPreview"], [data-quoted-post], [data-testid="Tweet-User-Avatar"]';
  const MORE = '[data-testid="tweet-text-show-more-link"], [data-testid="noteTweetShowMore"]';
  const BYLINE = '[data-testid="User-Name"], [data-article-part="byline"]';
  const ACTIONS = '[data-engagement-action], [data-testid="reply"], [data-testid="like"], [data-testid="unlike"], [data-testid="retweet"], [data-testid="unretweet"]';
  const GROUP = '[role="group"]';
  const CARD = 'article, [role="article"], [data-testid="tweet"]';
  const OUTSIDE = EMBED + ', ' + EDITOR + ', [role="link"]:not(a), [hidden], [aria-hidden="true"]';

  // The signed-in layout nests the article reader inside the tweet. It owns the
  // title and Draft.js blocks, while the parent owns the byline, timestamp and actions.
  function isReader(el) {
    if (el.matches('[data-testid="tweet"], ' + OUTSIDE)) return false;
    if (el.matches(READER)) return true;
    return !!el.querySelector(LONG) && !el.querySelector('[data-testid="User-Name"], a[href*="/status/"] time, [data-testid="tweet"]');
  }

  // Walk only ancestors below the post boundary. The post itself can have role=link.
  function own(root, node) {
    for (let el = node; el && el !== root; el = el.parentElement) {
      if (el.matches(OUTSIDE) || (el.matches(CARD) && !isReader(el))) return false;
    }
    return true;
  }

  function first(root, selector) {
    for (const n of root.querySelectorAll(selector)) if (own(root, n)) return n;
    return null;
  }

  function rootFor(node) {
    let card = node.closest(CARD);
    if (card) {
      for (let outer = card.parentElement?.closest(CARD); outer; outer = card.parentElement?.closest(CARD)) {
        if (!isReader(card) || !own(outer, card)) return null;
        card = outer;
      }
      return card;
    }
    // Focus mode omits <article>. Find the smallest container with title and body.
    for (let el = node; el && el !== document.body; el = el.parentElement) {
      if (el.matches(READER) || (el.querySelector(TITLE) && first(el, LONG))) return el;
    }
    return null;
  }

  function contentOf(root) {
    const long = first(root, LONG);
    if (long) return { body: first(long, '[data-article-body-html], .x-article-body, ' + DRAFT) || long, long: true };
    return { body: first(root, '[data-testid="tweetText"]') || first(root, TEXT), long: false };
  }

  function getStatus(root) {
    const links = root.querySelectorAll('a[href*="/status/"], a[href*="/article/"]');
    let best = null;
    for (const link of links) {
      if (!own(root, link) || link.closest(TEXT + ', ' + LONG)) continue;
      const info = S.statusURL(link.href);
      if (!info) continue;
      const time = link.querySelector('time');
      const score = time ? 5 : link.id.endsWith('-time') ? 4
        : link.matches('[aria-current="page"]') ? 3 : /[年月:·]|^\d+[hms]$/.test(link.textContent) ? 2 : 1;
      if (!best || score > best.score) best = { ...info, link, time, score };
    }
    if (best) return best;
    // Never lend a parent tweet's permalink to a reply with incomplete metadata.
    if (!root.matches(CARD) || first(root, LONG) || document.querySelector(CARD) === root) {
      return S.statusURL(location.href);
    }
    return null;
  }

  function clean(value) {
    return (value || '').replace(/\r\n?/g, '\n').replaceAll('\u00a0', ' ').replace(/[\u200b\ufeff]/g, '');
  }

  function linkTarget(anchor) {
    const url = S.safeURL(anchor.getAttribute('href'));
    if (!url || !/^https?:\/\/t\.co\//i.test(url)) return url;
    return S.safeURL(anchor.getAttribute('data-expanded-url')) || S.safeURL(anchor.title) || url;
  }

  const SKIP = 'script,style,svg,button,[role="button"],noscript,[aria-hidden="true"],[hidden],.sr-only,[data-shitie],bt-trans,bt-fab,bt-toast,bt-captions,'
    + MORE + ',' + EMBED + ',' + EDITOR + ',[data-testid="placementTracking"],[data-shitie-exclude]';
  const BT = 'bt-trans.bt-wrapper';
  const hiddenOriginals = new WeakMap();

  // In translation-only mode OpenTranslate hides elements but clears bare text
  // nodes. Hold the latter only for the lifetime of that post's translation.
  function trackOriginal({target, oldValue}) {
    const parent = target.parentElement;
    hiddenOriginals.delete(target);
    if (target.nodeValue || !oldValue || !parent || parent.closest(EDITOR + ', bt-trans')
        || !parent.closest([TEXT, LONG, TITLE, BYLINE].join(','))) return;
    let wrapper = target.nextElementSibling;
    while (wrapper?.hasAttribute('data-bt-hidden')) wrapper = wrapper.nextElementSibling;
    if (wrapper?.matches(BT + '.bt-only[data-status="done"]')) hiddenOriginals.set(target, { wrapper, oldValue });
  }

  function originalText(node) {
    const saved = hiddenOriginals.get(node);
    if (saved && !node.nodeValue && saved.wrapper.parentElement === node.parentElement
        && saved.wrapper.matches('.bt-only[data-status="done"]')) return saved.oldValue;
    return node.nodeValue;
  }

  function inline(node) {
    const runs = [], units = [];
    let start = 0;
    function capture(wrapper) {
      if (!/^zh(?:-|$)/i.test(wrapper.lang)) return;
      const status = wrapper.dataset.status;
      const translation = status === 'done' ? clean(wrapper.querySelector(':scope > bt-inner.bt-inner')?.textContent).trim() : '';
      const original = runs.slice(start);
      const text = original.map(r => r.text).join('').trim();
      if (text || translation) units.push({ runs:original, text, translation,
        failed:status === 'error', pending:status === 'loading', same:status === 'same',
        missingOriginal:!text && !!translation });
      start = runs.length;
    }
    function append(text, format) {
      text = clean(text);
      if (!text) return;
      const last = runs.at(-1);
      if (runs.length > start && ['href', 'bold', 'italic', 'code'].every(k => last[k] === format[k])) last.text += text;
      else runs.push({ ...format, text });
    }
    function read(el, fmt) {
      if (el.nodeType === Node.TEXT_NODE) return append(originalText(el), fmt);
      if (el.nodeType !== Node.ELEMENT_NODE) return;
      if (el.matches(BT)) return capture(el);
      if (el.matches(SKIP)) return;
      if (el !== node && el.matches('ul,ol,article,[role="link"]:not(a)')) return;
      if (el.tagName === 'BR') return append('\n', {});
      if (el.tagName === 'IMG') {
        if (el.alt && (/emoji/.test(el.src) || /\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20e3/u.test(el.alt))) append(el.alt, fmt);
        return;
      }
      const next = { ...fmt };
      if (el.matches('a[href]')) next.href = linkTarget(el);
      if (el.matches('b,strong') || /^(bold|[6-9]00)$/.test(el.style.fontWeight)) next.bold = true;
      if (el.matches('em,i') || el.style.fontStyle === 'italic') next.italic = true;
      if (el.matches('code')) next.code = true;
      if (el !== node && el.matches('p,div[data-block]') && runs.length && !runs.at(-1).text.endsWith('\n')) append('\n', {});
      for (const child of el.childNodes) read(child, next);
    }
    read(node, {});
    // A title or a tweet can itself be the final inline sibling in a unit.
    if (!units.length && node.nextElementSibling?.matches(BT) && node.matches(TITLE + ', ' + TEXT)) capture(node.nextElementSibling);
    const data = { runs, text:runs.map(t => t.text).join('').trim() };
    if (!units.length) return data;
    const tail = runs.slice(start);
    const text = tail.map(t => t.text).join('').trim();
    if (text) units.push({ runs:tail, text });
    if (units.length === 1) return units[0];
    return { ...data, units, translation:units.every(u => u.translation) ? units.map(u => u.translation).join('\n') : '',
      failed:units.some(u => u.failed), pending:units.some(u => u.pending), missingOriginal:units.some(u => u.missingOriginal) };
  }

  function splitParagraphs(data) {
    // Keep OpenTranslate's alignment even if one unit contains several line breaks.
    if (data.units) return data.units.flatMap(splitParagraphs);
    if (data.translation !== undefined) return [{ ...data, kind:'p' }];
    const result = [];
    let runs = [];
    function flush() {
      const text = runs.map(t => t.text).join('').trim();
      if (text) result.push({ kind: 'p', text, runs });
      runs = [];
    }
    for (const run of data.runs) {
      const paragraphs = run.text.split(/\n[ \t]*\n+/);
      paragraphs.forEach((text, i) => {
        if (i) flush();
        if (text) runs.push({ ...run, text });
      });
    }
    flush();
    return result;
  }

  function articleBlocks(root, body) {
    const blocks = [];
    const title = first(root, TITLE);
    const head = title && inline(title);
    if (head?.text || head?.translation) blocks.push({ ...head, kind: 'heading', level: 1 });
    function read(el, depth = 0) {
      if (el === title || el.matches(SKIP + ',figure,figcaption,nav,aside') || (el !== body && el.matches(CARD))) return;
      const tag = el.tagName;
      if (tag === 'HR') { blocks.push({ kind: 'rule', text: '' }); return; }
      if (tag === 'OL' || tag === 'UL') {
        let counter = Number(el.getAttribute('start')) || 1;
        for (const li of el.children) {
          if (li.tagName !== 'LI') { read(li, depth); continue; }
          if (li.hasAttribute('value')) counter = Number(li.value) || counter;
          const data = inline(li);
          if (data.text || data.translation) blocks.push({ ...data, kind: 'item', depth: Math.min(depth, 5), number: tag === 'OL' ? counter++ : null });
          for (const sub of li.querySelectorAll(':scope > ol,:scope > ul')) read(sub, depth + 1);
        }
        return;
      }
      if (el.matches('p,h1,h2,h3,h4,h5,h6,blockquote,pre,[data-block="true"],.public-DraftStyleDefault-block,li')) {
        const data = inline(el);
        if ((!data.text && !data.translation && !data.units) || (data.text && blocks.length === 1 && blocks[0].text === data.text && el.matches('h1'))) return;
        if (/^H[1-6]$/.test(tag)) blocks.push({ ...data, kind: 'heading', level: Number(tag[1]) });
        else if (tag === 'BLOCKQUOTE') blocks.push({ ...data, kind: 'quote' });
        else if (tag === 'PRE') blocks.push({ kind: 'code', text: data.runs.map(r => r.text).join('').replace(/\n$/, '') });
        else blocks.push(...splitParagraphs(data));
        return;
      }
      if (el.querySelector('h1,h2,h3,h4,h5,h6,p,li,blockquote,pre,hr,[data-block],.public-DraftStyleDefault-block')) {
        for (const child of el.children) read(child, depth);
      } else if (el.textContent.trim()) blocks.push(...splitParagraphs(inline(el)));
    }
    read(body);
    return blocks;
  }

  function metadata(root) {
    const status = getStatus(root);
    const byline = first(root, BYLINE);
    const profileLinks = Array.from(root.querySelectorAll('a[href]')).filter(a =>
      /^\/[a-z0-9_]{1,15}\/?$/i.test(a.pathname) && /^(?:www\.|mobile\.)?(?:x|twitter)\.com$/.test(a.hostname)
        && own(root, a) && !a.closest(TEXT + ', ' + LONG));
    const atLink = profileLinks.find(a => /^@[\w]{1,15}$/.test(inline(a).text));
    const handle = status?.handle || (atLink && inline(atLink).text.slice(1))
      || (byline && inline(byline).text.match(/@(\w{1,15})/)?.[1]) || '';
    const nameLink = profileLinks.find(a => a.pathname.toLowerCase().replaceAll('/', '') === handle.toLowerCase()
      && a.textContent.trim() && !a.textContent.trim().startsWith('@'));
    const nameNode = nameLink || byline?.querySelector('[dir="ltr"],[dir="auto"]');
    const rawName = nameNode && inline(nameNode).text;
    const name = clean(rawName).trim().split('\n')[0].split('@' + handle)[0].trim();
    const time = status?.time || first(root, 'time[datetime]');
    const date = S.postDate(time?.dateTime, status?.link && inline(status.link).text, status?.id);
    return { name, handle, date, url: status?.url || '', id: status?.id || '' };
  }

  function excerpt(body) {
    const sel = window.getSelection();
    if (!sel?.rangeCount || sel.isCollapsed || !body.contains(sel.anchorNode) || !body.contains(sel.focusNode)) return '';
    return clean(sel.toString()).trim();
  }

  function extract(root, selected) {
    const { body, long } = contentOf(root);
    if (!body) return null;
    const blocks = long ? articleBlocks(root, body) : splitParagraphs(inline(body));
    if (!blocks.some(b => b.text || b.translation)) return null;
    const more = first(root, MORE) || Array.from(root.querySelectorAll('button,a,[role="button"]')).find(
      n => own(root, n) && /^(show more|read more|显示更多|顯示更多|展开全文|查看更多|もっと見る)$/i.test(n.textContent.trim()));
    return { ...metadata(root), blocks, selected: selected ?? excerpt(body), truncated: !!more, long };
  }

  // OpenTranslate fills in units asynchronously. Listen only while this particular
  // post is being previewed. A virtualized feed can reuse its DOM for another post.
  function watchTranslations(root, id, refresh) {
    const { body } = contentOf(root);
    let timer;
    const observer = new MutationObserver(records => {
      const touched = records.some(r => r.target.parentElement?.closest(BT) || r.target.matches?.(BT)
        || [...r.addedNodes, ...r.removedNodes].some(n => n.matches?.(BT) || n.querySelector?.(BT)));
      if (!touched || timer) return;
      timer = setTimeout(() => {
        timer = null;
        if (!root.isConnected || body !== contentOf(root).body) return;
        const latest = extract(root, '');
        if (latest && latest.id === id) refresh(latest);
      }, 180);
    });
    observer.observe(root, { childList:true, subtree:true, attributes:true, attributeFilter:['data-status','lang'], characterData:true });
    return () => { clearTimeout(timer); observer.disconnect(); };
  }

  Object.assign(S, { extract, excerpt, contentOf, getStatus, rootFor, own, trackOriginal, watchTranslations,
    selectors: { LONG, CARD, GROUP, ACTIONS, TEXT } });
})(globalThis.Shitie);
