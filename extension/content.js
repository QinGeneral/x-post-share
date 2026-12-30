'use strict';
((S) => {
  if (globalThis.__shitieInstalled === chrome.runtime) return;
  globalThis.__shitieInstalled = chrome.runtime;
  const { CARD, GROUP, ACTIONS, LONG } = S.selectors;
  const BUTTON = 'button[data-shitie="share"]';
  const mounted = new WeakSet();
  let options;
  try {
    chrome.storage.local.get('layout').then(data => { options = data.layout; }).catch(() => {});
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === 'local' && changes.layout) options = changes.layout.newValue;
    });
  } catch {}

  function open(root, selection) {
    if (!root?.isConnected) return { opened:false, message:'请刷新页面，再从帖子下方的双引号打开。' };
    try {
      const data = S.extract(root, selection);
      if (!data) return { opened:false, message:'没有找到正文，请展开帖子或打开文章后重试。' };
      S.show(data, options, root);
      return { opened:true };
    } catch (error) {
      console.error('拾帖 · 打开预览失败', error);
      return { opened:false, message:'打开预览失败，请刷新后重试。' };
    }
  }

  function makeButton(root) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.shitie = 'share';
    b.title = '拾帖 · 分享图片或 Markdown';
    b.setAttribute('aria-label', b.title);
    b.append(S.icon('entry'));
    bindButton(root, b);
    return b;
  }

  function bindButton(root, b) {
    let selection;
    b.addEventListener('pointerdown', e => {
      e.stopPropagation();
      const { body } = S.contentOf(root);
      selection = body ? S.excerpt(body) : '';
    });
    for (const event of ['mousedown','mouseup','keydown','keyup']) b.addEventListener(event,e => e.stopPropagation());
    b.addEventListener('click', e => {
      if (!chrome.runtime?.id) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.isTrusted) return;
      const result = open(root, selection);
      selection = undefined;
      if (!result.opened) {
        const original = b.title;
        b.title = result.message;
        const hint = document.createElement('span');
        hint.setAttribute('role','alert');
        hint.style.cssText = 'position:fixed;top:16px;left:50%;transform:translateX(-50%);background:#212c26;color:white;padding:10px 16px;border-radius:9px;z-index:2147483647;font:14px system-ui';
        hint.textContent = result.message;
        document.body.append(hint);
        setTimeout(() => { hint.remove(); b.title = original; }, 3200);
      }
    }, {capture:true});
    mounted.add(b);
  }

  function install(root) {
    if (!root?.isConnected || root.closest('[data-shitie]') || root.parentElement?.closest(CARD)) return;
    const { body, long } = S.contentOf(root);
    let group;
    for (const n of root.querySelectorAll(GROUP)) {
      if (!S.own(root,n)) continue;
      if (n.querySelector(ACTIONS)) { group = n; break; }
      if (n.hasAttribute('aria-label') && n.querySelectorAll('button').length >= 3) group = n;
    }
    const existing = Array.from(root.querySelectorAll(BUTTON)).find(n => S.own(root,n));
    const target = group || (long ? root : null);
    if (existing) {
      if (target && body && existing.parentNode === target) {
        // Adopt a previous version's entry without disturbing the translated DOM.
        if (!mounted.has(existing)) bindButton(root,existing);
        return;
      }
      existing.remove();
    }
    if (!target || !body) return;
    const btn = makeButton(root);
    if (!group) btn.dataset.floating = '';
    target.append(btn);
  }

  // Visit only new posts and their changed ancestors. X reuses feed cells on scroll.
  const pending = new Set();
  let frame;
  const watch = CARD + ', ' + LONG + ', ' + GROUP;
  function queue(el) {
    if (el.nodeType !== Node.ELEMENT_NODE || el.closest('[data-shitie]')) return;
    const card = el.closest(CARD);
    if (card) { pending.add(S.rootFor(card)); return; }
    if (el.matches(watch) || el.closest(LONG) || (location.pathname.includes('/article/') && el.closest(GROUP))) pending.add(S.rootFor(el));
    for (const node of el.querySelectorAll(watch)) pending.add(S.rootFor(node));
  }
  function flush() {
    frame = null;
    const batch = [...pending];
    pending.clear();
    for (const root of batch) install(root);
  }
  queue(document.documentElement);
  flush();
  const observer = new MutationObserver(records => {
    if (!chrome.runtime?.id) { observer.disconnect(); return; }
    for (const change of records) {
      if (change.type === 'characterData') {
        S.trackOriginal(change);
        continue;
      }
      for (const n of change.addedNodes) queue(n);
      if (change.removedNodes.length && change.target.nodeType === Node.ELEMENT_NODE) {
        const card = change.target.closest(CARD);
        if (card) pending.add(S.rootFor(card));
      }
    }
    if (pending.size && !frame) frame = requestAnimationFrame(flush);
  });
  observer.observe(document.documentElement, {subtree:true, childList:true, characterData:true, characterDataOldValue:true});

  function chooseRoot() {
    const sel = window.getSelection();
    const node = sel?.anchorNode?.parentElement;
    if (node && !sel.isCollapsed) {
      const root = S.rootFor(node);
      if (root && S.contentOf(root).body?.contains(node)) return root;
    }
    const current = S.statusURL(location.href);
    // A browser action must work even before the engagement row is mounted.
    // For a detail URL, resolve the original directly instead of relying on our buttons.
    const probes = current ? CARD + ', ' + LONG : BUTTON;
    const roots = new Set(Array.from(document.querySelectorAll(probes), n => S.rootFor(n)).filter(Boolean));
    if (current) {
      for (const root of roots) {
        if (S.getStatus(root)?.id === current.id && S.contentOf(root).body) return root;
      }
      // Never silently share a reply when the requested original is unavailable.
      return null;
    }
    let best, distance = Infinity;
    for (const root of roots) {
      const r = root.getBoundingClientRect();
      if (r.bottom <= 0 || r.top >= innerHeight || r.width === 0 || r.height === 0) continue;
      const d = Math.abs((Math.max(0,r.top) + Math.min(r.bottom,innerHeight) - innerHeight) / 2);
      if (d < distance) { best = root; distance = d; }
    }
    return best;
  }
  chrome.runtime.onMessage.addListener((message, sender, respond) => {
    if (sender.id !== chrome.runtime.id || message?.type !== 'shitie:open') return;
    const initialURL = location.href;
    const deadline = performance.now() + (S.statusURL(initialURL) ? 1500 : 0);
    function tryOpen() {
      const root = location.href === initialURL && chooseRoot();
      if (root && S.contentOf(root).body?.textContent.trim()) return respond(open(root));
      if (location.href === initialURL && performance.now() < deadline) return setTimeout(tryOpen,150);
      respond(root ? open(root) : { opened:false, message:'没有找到可分享的正文。请打开带文字的帖子，或点正文下方的双引号。' });
    }
    tryOpen();
    return true;
  });
})(globalThis.Shitie);
