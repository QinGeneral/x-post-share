'use strict';
((S) => {
  const paths = {
    close:'M6 6l12 12M18 6 6 18',
    image:'M5 3.5h14A2 2 0 0 1 21 5.5v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2ZM3.5 17l5-5 2.5 2.5L16 10l5 5M8.5 8.5h.3v.3h-.3z',
    file:'M6 2.5h8l5.5 5.6V20a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 20V4A1.5 1.5 0 0 1 6 2.5ZM14 3v5.5h5',
    copy:'M9 7h8a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2ZM9 4a2 2 0 0 1 2-2h6l5 5v9a2 2 0 0 1-1 1.7',
    save:'M12 3v12m-5-5 5 5 5-5M3 15v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4',
    check:'m5 12 4.5 4.5L19 7',
    prev:'m15 5-7 7 7 7', next:'m9 5 7 7-7 7',
    quote:'M27.1 17.5C19 20.9 13 28.1 13 37.2c0 6.3 3.6 9.7 8.4 9.7a7 7 0 1 0-1.3-13.9c.1-4.3 3.3-9 9-12.1zm21 0C40 20.9 34 28.1 34 37.2c0 6.3 3.6 9.7 8.4 9.7a7 7 0 1 0-1.3-13.9c.1-4.3 3.3-9 9-12.1z'
  };
  function el(tag, attrs = {}, ...children) {
    const n = tag === 'svg' || tag === 'path' || tag === 'rect'
      ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag);
    for (const [key, value] of Object.entries(attrs)) n.setAttribute(key, value);
    n.append(...children);
    return n;
  }
  function icon(name) {
    if (name === 'logo' || name === 'entry') {
      const logo = name === 'logo';
      return el('svg', { viewBox:'0 0 64 64', 'aria-hidden':true },
        el('rect', {x:3,y:3,width:58,height:58,rx:14,fill:logo?'#075021':'none',stroke:logo?'#075021':'currentColor','stroke-width':5}),
        el('path', {d:paths.quote,fill:logo?'white':'currentColor'}));
    }
    return el('svg', {viewBox:'0 0 24 24','aria-hidden':true, fill:'none',stroke:'currentColor',
      'stroke-linecap':'round','stroke-linejoin':'round','stroke-width':name === 'check'? 3 : 2 }, el('path',{d:paths[name]}));
  }
  const box = (cls, ...kids) => el('div', {class:cls}, ...kids);
  function button(label, glyph, fn, cls = '', onlyIcon = false) {
    const b = el('button', {type:'button',class:cls});
    if (glyph) b.append(icon(glyph));
    if (onlyIcon) { b.title = label; b.setAttribute('aria-label', label); }
    else b.append(label);
    b.addEventListener('click', fn);
    return b;
  }
  function download(blob, name) {
    const href = URL.createObjectURL(blob);
    const link = el('a', { href, download:name, referrerpolicy:'no-referrer' });
    link.click();
    setTimeout(() => URL.revokeObjectURL(href), 30000);
  }

  let active;
  function show(full, preferences, root) {
    if (active?.open) { active.focus(); return; }
    const match = full.selected && S.matchExcerpt(full.blocks,full.selected);
    let post, language = match?.language || 'original', info, stopWatching;
    const opts = { ...S.preferences(preferences), links:true, quote:false, tall:false };
    const short = full.selected ? { ...full, blocks:match ? full.blocks.slice(match.start,match.end) : S.plainBlocks(full.selected) } : null;
    let isShort = !!short;
    const translations = S.translationSession();
    const scope = () => isShort ? short : full;
    let provider, requested = false, translating = false, generation = 0, issue = '';
    const stale = '原页翻译等待超时，请重试以补译剩余段落。';
    let mode = 'picture', page = 0, plan, savedKey, timer, rendering, packing = false;
    const host = el('div', { 'data-shitie':'overlay', lang:'zh-CN', dir:'ltr', translate:'no', class:'notranslate' });
    const shadow = host.attachShadow({ mode:'open' });
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(S.styles);
    shadow.adoptedStyleSheets = [sheet];
    const dialog = el('dialog', { 'aria-label':'拾帖', lang:'zh-CN' });
    active = dialog;

    function toggle(label, key) {
      const input = el('input', {type:'checkbox',role:'switch','aria-label':label});
      input.checked = opts[key];
      input.addEventListener('change', () => {
        opts[key] = input.checked;
        update();
      });
      return el('label',{class:'toggle'},label,input);
    }

    function choices(cls, name, options, choose) {
      const group = box(cls);
      group.setAttribute('role','group');
      group.setAttribute('aria-label', name);
      for (const [value, label, glyph] of options) {
        const b = button(label, glyph, event => {
          if (!event.isTrusted) return;
          choose(value);
          update(group === themes || group === fonts);
        });
        b.dataset.value = value;
        if (cls === 'themes') b.prepend(el('span',{class:'swatch ' + value},icon('check')));
        group.append(b);
      }
      return group;
    }

    const modes = choices('segments modes', '分享格式', [['picture','图片','image'],['markdown','Markdown','file']], value => { mode = value; });
    const close = button('关闭','close', () => dialog.close(), 'close', true);
    const header = el('header', {}, box('logo',icon('logo'),'拾帖'), modes, close);
    const languages = choices('segments languages','分享语言',
      [['original','原文'],['zh','仅中文译文'],['both','中英对照']], value => {
        if (language !== value) page = 0;
        language = value;
        if (value === 'original') pause();
        else startTranslation();
      });
    const progress = el('span', { class:'progress', role:'status' });
    const languageBox = box('language',el('h3',{},'分享语言',progress),languages);
    const themes = choices('themes','主题',[['mint','薄荷'],['paper','纸笺'],['night','夜色'],['white','纯白']], value => { opts.theme = value; });
    const fonts = choices('segments fonts','字体',[['serif','宋体'],['sans','黑体']], value => { opts.font = value; });
    const size = el('input',{type:'range',min:24,max:48,step:1,value:opts.size,'aria-label':'字号'});
    const value = el('output');
    size.addEventListener('input', () => {
      opts.size = size.valueAsNumber;
      slider();
      cancelAnimationFrame(rendering);
      rendering = requestAnimationFrame(() => update(false));
    });
    size.addEventListener('change', persist);
    function slider() {
      value.textContent = opts.size;
      size.style.setProperty('--pct', (opts.size - 24) / 24 * 100 + '%');
    }
    const art = box('art', box('colors',el('h3',{},'主题'), themes),
      box('type', el('h3',{},'字体'),fonts,el('label',{class:'size'},'字号',size,value)));
    const mdSettings = box('md-settings',toggle('引用格式','quote'),toggle('正文链接','links'));
    const author = toggle('作者信息','author'), source = toggle('原帖链接','source');
    source.hidden = !full.url;
    author.hidden = !full.date && !full.name && !full.handle;
    const controls = box('controls',languageBox,art,mdSettings,box('toggles',author,source));
    const copy = button('复制图片','copy',copyCurrent);
    const save = button('保存 PNG','save',saveCurrent,'save');
    const aside = el('aside',{},controls,box('actions',copy,save));

    const canvas = el('canvas',{role:'button',tabindex:0,'aria-label':'放大预览',title:'放大预览'});
    const image = box('canvas-box',canvas);
    function zoom(on) {
      image.classList.toggle('z', on);
      image.scrollTop = image.scrollLeft = 0;
      canvas.title = on ? '缩小预览' : '放大预览';
      canvas.setAttribute('aria-label',canvas.title);
    }
    canvas.addEventListener('click', () => zoom(!image.classList.contains('z')));
    canvas.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); canvas.click(); }
    });
    const md = el('textarea', {readonly:'',spellcheck:'false','aria-label':'Markdown 源码',dir:'auto'});
    const dimensions = el('span',{class:'dimensions'});
    const previous = button('上一页','prev', () => go(page - 1), '', true);
    const next = button('下一页','next', () => go(page + 1), '', true);
    const select = el('select',{'aria-label':'跳转到图片'});
    select.addEventListener('change', () => go(select.selectedIndex));
    const paging = box('paging',previous,select,next);
    const tall = button('长图',null,() => { opts.tall = !opts.tall; page = 0; update(false); },'tall');
    tall.title = '合并为长图，过长时自动分张';
    const pack = button('打包全部','save',saveAll);
    const rail = box('rail',dimensions,paging,tall,pack);
    const banner = box('banner');
    const waiting = box('waiting');
    const stage = box('stage',banner,box('viewer',waiting,image,md),rail);
    const toast = box('toast');
    toast.hidden = true;
    toast.setAttribute('role','status');
    const shell = box('shell',header, box('work',stage,aside),toast);
    dialog.append(shell);
    shadow.append(dialog);
    document.documentElement.append(host);

    function showMessage(text, duration = 2400) {
      clearTimeout(timer);
      toast.textContent = text;
      toast.hidden = false;
      if (duration) timer = setTimeout(() => { toast.hidden = true; }, duration);
    }
    function persist() {
      try { chrome.storage.local.set({ layout: S.preferences(opts) }).catch(() => {}); } catch {}
    }
    function pause() {
      generation++;
      requested = false;
      translating = false;
      issue = '';
    }
    function startTranslation() {
      if (language === 'original' || translating) return;
      requested = true;
      if (!provider) return;
      const pending = S.languageInfo(translations.apply(scope().blocks));
      if (pending.ready === pending.total) return;
      const retryPending = issue === stale;
      issue = '';
      translating = true;
      const token = ++generation;
      const initialURL = location.href;
      async function run() {
        let waitingSince;
        try {
          while (token === generation && dialog.open) {
            if (!root.isConnected || location.href !== initialURL || (full.id && S.getStatus(root)?.id !== full.id)) {
              throw new Error('帖子已切换，请重新打开分享面板。');
            }
            const result = await translations.next(translations.apply(scope().blocks), provider, retryPending);
            if (token !== generation || !dialog.open || result === 'done') break;
            if (result === 'waiting') {
              waitingSince ??= Date.now();
              if (Date.now() - waitingSince > 120000) throw new Error(stale);
              await new Promise(resolve => setTimeout(resolve, 450));
            } else {
              savedKey = null;
              update(false);
            }
          }
        } catch (e) {
          if (token === generation) issue = e.message;
        } finally {
          if (token === generation && dialog.open) {
            translating = false;
            savedKey = null;
            update(false);
          }
        }
      }
      run();
    }
    function setContent() {
      const blocks = translations.apply(scope().blocks);
      info = S.languageInfo(blocks);
      if (info.missingOriginal && info.ready) language = 'zh';
      if (!provider && !info.ready) language = 'original';
      languageBox.hidden = (isShort && !match) || (!info.detected && ((!provider && !full.long) || !info.total));
      shell.classList.toggle('has-languages', !languageBox.hidden);
      for (const b of languages.children) {
        b.disabled = (b.dataset.value !== 'original' && !info.ready && !provider) || (b.dataset.value !== 'zh' && info.missingOriginal);
        b.title = b.dataset.value !== 'original' && provider && info.ready < info.total
          ? '用 OpenTranslate 自动补译，使用云端模型可能消耗额度' : '';
      }
      progress.textContent = translating ? `翻译中 ${info.ready} / ${info.total}`
        : info.detected ? `已译 ${info.ready} / ${info.total}`
        : provider ? 'OpenTranslate 自动翻译' : '请启用 OpenTranslate 1.4.1+';
      progress.title = provider ? '已连接 OpenTranslate' : '';
      progress.classList.toggle('complete', info.detected && info.ready === info.total);
      post = { ...scope(), blocks:S.localizedBlocks(blocks, language) };
    }
    function notice() {
      const warnings = [];
      if (!isShort && full.truncated) warnings.push('正文尚未展开，当前仅含可见部分。');
      if (info.missingOriginal) warnings.push('部分原文已隐藏，请将 OpenTranslate 切回双语模式。');
      const incomplete = language !== 'original' && info.total > info.ready;
      if (translating) {
        banner.hidden = false;
        banner.classList.remove('warn');
        banner.replaceChildren(isShort ? 'OpenTranslate 正在翻译选段' : full.truncated ? '正在翻译已展开的正文' : 'OpenTranslate 正在翻译全文',
          button('暂停',null,event => {
            if (!event.isTrusted) return;
            pause();
            issue = '翻译已暂停。';
            savedKey = null;
            update(false);
          }));
        return;
      }
      if (incomplete && provider) {
        warnings.push(issue || '还有段落未翻译。');
        if (info.ready) warnings.push(language === 'zh' ? '仅含已译部分。' : '未译段落保留原文。');
      } else if (info.detected && !provider && info.total > info.ready && (language !== 'original' || !info.ready)) {
        warnings.push(language === 'zh' ? '仅含已译部分。' : `还有 ${info.total - info.ready} 段未译。`);
        warnings.push('启用 OpenTranslate 1.4.1 以上版本可自动补译。');
      }
      banner.hidden = !short && !warnings.length;
      banner.classList.toggle('warn', !!warnings.length);
      banner.replaceChildren();
      if (short) {
        const label = isShort ? '正在分享选中的片段' : '正在分享全文';
        banner.append(warnings.join('') || label,
          button(isShort ? (full.truncated ? '使用可见正文' : '使用全文') : '使用选段',null,event => {
            if (!event.isTrusted) return;
            pause();
            isShort = !isShort;
            if (isShort && !match) language = 'original';
            startTranslation();
            page = 0;
            update(false);
          }));
      } else if (warnings.length) {
        banner.append(warnings.join(''));
        if (full.truncated && full.url) banner.append(el('a',{href:full.url,target:'_blank',rel:'noopener noreferrer'},'打开原帖'));
      }
      if (incomplete && provider) banner.append(button(issue === '翻译已暂停。' ? '继续翻译' : '重试',null,event => {
        if (!event.isTrusted) return;
        startTranslation();
        update(false);
      }));
    }
    function go(to) {
      page = Math.max(0, Math.min(plan.pages.length - 1,to));
      S.paint(canvas,post,opts,plan,page);
      canvas.textContent = plan.pages[page].rows.map(r => r.text).join('\n');
      const long = canvas.height > 2650;
      image.classList.toggle('landscape',canvas.width >= canvas.height);
      zoom(long);
      select.selectedIndex = page;
      previous.disabled = page === 0;
      next.disabled = page === plan.pages.length - 1;
      dimensions.textContent = `${canvas.width} × ${canvas.height} px`;
    }
    function update(remember = true) {
      const isMD = mode === 'markdown';
      if (remember) persist();
      setContent();
      for (const [group,val] of [[modes,mode],[themes,opts.theme],[fonts,opts.font],[languages,language]]) {
        for (const b of group.children) b.setAttribute('aria-pressed',b.dataset.value === val);
      }
      shell.classList.toggle('md-mode',isMD);
      art.hidden = image.hidden = isMD;
      md.hidden = mdSettings.hidden = !isMD;
      slider();
      notice();
      copy.replaceChildren(icon('copy'), isMD ? '复制 Markdown' : '复制图片');
      save.replaceChildren(icon('save'), isMD ? '保存 .md' : '保存 PNG');
      const empty = language !== 'original' && !info.ready;
      copy.disabled = save.disabled = translating || empty;
      pack.disabled = packing || translating || empty;
      waiting.hidden = !empty;
      rail.hidden = empty;
      if (empty) {
        image.hidden = md.hidden = true;
        waiting.textContent = translating ? '正在准备首批译文…' : '还没有可用的译文';
        return;
      }
      if (isMD) {
        md.value = S.markdown(post,opts);
        dimensions.textContent = md.value.length.toLocaleString('zh-CN') + ' 字符';
        paging.hidden = pack.hidden = tall.hidden = true;
        rail.classList.remove('multi');
        return;
      }
      // Reuse the measured lines for palette changes and tab switches.
      const key = [isShort, language, opts.author, opts.source, opts.font, opts.size, opts.tall].join('/');
      if (key !== savedKey) {
        plan = S.layout(post,opts);
        savedKey = key;
      }
      const count = plan.pages.length;
      if (select.options.length !== count) {
        select.replaceChildren(...plan.pages.map((_,i) => el('option',{},`${i+1} / ${count}`)));
      }
      paging.hidden = pack.hidden = count === 1;
      tall.hidden = !opts.tall && count === 1;
      tall.setAttribute('aria-pressed',opts.tall);
      rail.classList.toggle('multi',count > 1);
      go(page);
    }

    function prefix() {
      const suffix = { zh:'中文', both:'中英对照' }[language];
      return 'X-' + [post.handle, post.id, isShort && '选段', suffix].filter(Boolean).join('-');
    }
    function filename(base,i,total) {
      return base + (total > 1 ? '-' + String(i+1).padStart(Math.max(2,String(total).length),'0') : '') + '.png';
    }

    async function copyCurrent() {
      try {
        if (mode === 'markdown') {
          await navigator.clipboard.writeText(md.value);
          showMessage('已复制 Markdown');
        } else {
          await navigator.clipboard.write([new ClipboardItem({'image/png':S.png(canvas)})]);
          showMessage(plan.pages.length > 1 ? `已复制第 ${page+1} 张图片` : '已复制图片');
        }
      } catch {
        if (mode === 'markdown') { md.focus(); md.select(); showMessage('已选中内容，请按 ⌘C 或 Ctrl+C 复制'); }
        else showMessage('浏览器未能复制图片，请使用「保存 PNG」');
      }
    }
    async function saveCurrent() {
      try {
        const base = prefix();
        if (mode === 'markdown') download(new Blob([md.value], {type:'text/markdown;charset=utf-8'}),base + '.md');
        else {
          const name = filename(base,page,plan.pages.length);
          download(await S.png(canvas),name);
        }
      } catch { showMessage('保存失败，请重试'); }
    }
    async function saveAll() {
      if (packing) return;
      packing = pack.disabled = true;
      const target = document.createElement('canvas');
      const base = prefix(), data = post, settings = { ...opts }, work = plan;
      const count = work.pages.length;
      try {
        const zip = await S.archive(count,async (i) => {
          if (!dialog.open) throw new Error('已取消');
          showMessage(`正在打包 ${i+1} / ${count}`,0);
          const blob = await S.png(S.paint(target,data,settings,work,i));
          return { filename:filename(base,i,count),blob };
        });
        if (dialog.open) { download(zip,base + '.zip'); showMessage(`已打包 ${count} 张图片`); }
      } catch (e) { if (dialog.open) showMessage(e.message || '打包失败，可逐页保存'); }
      finally { packing = false; pack.disabled = translating || !waiting.hidden; target.width = 0; }
    }

    dialog.addEventListener('click', e => {
      if (e.target !== dialog) return;
      const r = dialog.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
    });
    dialog.addEventListener('keydown', e => {
      e.stopPropagation();
      if (e.target.matches('input,select,textarea') || mode !== 'picture' || !waiting.hidden) return;
      if (['ArrowLeft','ArrowRight'].includes(e.key) && plan.pages.length > 1) {
        e.preventDefault();
        go(page + (e.key === 'ArrowLeft' ? -1 : 1));
      }
    });
    dialog.addEventListener('close', () => {
      pause();
      stopWatching?.();
      cancelAnimationFrame(rendering);
      clearTimeout(timer);
      canvas.width = 0;
      host.remove();
      if (active === dialog) active = null;
    }, {once:true});
    try {
      update(false);
      dialog.showModal();
      const all = S.languageInfo(full.blocks);
      if (all.total) S.findTranslator().then(client => {
        if (!client || !dialog.open) return;
        provider = client;
        if (requested) startTranslation();
        update(false);
      });
      stopWatching = S.watchTranslations(root, full.id, latest => {
        full = latest;
        if (match) {
          const selected = full.blocks.slice(match.start,match.end);
          if (selected.length === short.blocks.length && selected.every((b,i) => b.text === short.blocks[i].text)) short.blocks = selected;
        } else if (isShort) return;
        savedKey = null;
        update(false);
      });
    } catch (error) {
      host.remove();
      active = null;
      throw error;
    }
  }
  Object.assign(S, { icon, show });
})(globalThis.Shitie);
