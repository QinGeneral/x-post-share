'use strict';
((S) => {
  const W = 744, SCALE = 1200 / W, EDGE = 41, TOP = 50, PAD = 39, X = EDGE + PAD, LINE = W - 2 * X;
  const SERIF = '"Georgia", "Songti SC", "STSong", "Noto Serif CJK SC", "SimSun", serif';
  const SANS = '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif';
  const MONO = '"SFMono-Regular", Consolas, "Liberation Mono", monospace';
  const THEMES = {
    mint:  { bg:'#dde5c6', sheet:'#fdf9f2', ink:'#161513', muted:'#505255', line:'#b8b5ae', quote:'#6d9271', avatar:'#607f5f' },
    paper: { bg:'#e4d2b3', sheet:'#fffaef', ink:'#392d20', muted:'#7b674e', line:'#cbbba4', quote:'#b08752', avatar:'#93744f' },
    night: { bg:'#111414', sheet:'#282a2a', ink:'#faf7f2', muted:'#c3c6c6', line:'#555857', quote:'#a1c5b4', avatar:'#4f7466' },
    white: { bg:'#ffffff', sheet:'#ffffff', ink:'#121417', muted:'#565c63', line:'#c9ced1', quote:'#88929c', avatar:'#465368' }
  };
  const grapheme = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
  const noStart = /^[，。、：；？！…）」】”’》〉』〕%,.\-?!;:)\]}]/u;
  const noEnd = /^[（「【“‘《〈『〔(\[{]$/u;
  const latin = /^[\p{Script=Latin}\p{N}_'’]+$/u;

  function wrap(text, width, measure) {
    const output = [];
    for (const para of text.split('\n')) {
      if (!para.trim()) { output.push(''); continue; }
      const words = [];
      let previousLatin = false;
      for (const item of grapheme.segment(para)) {
        const ch = item.segment;
        const currentLatin = latin.test(ch);
        const prev = words.at(-1);
        if (prev && (noStart.test(ch) || noEnd.test(prev) || (previousLatin && currentLatin))) words[words.length - 1] += ch;
        else words.push(ch);
        previousLatin = currentLatin;
      }
      let line = '', used = 0;
      function push(word, size) {
        if (line && used + size > width) {
          output.push(line.trimEnd());
          line = '';
          used = 0;
        }
        if (!line && !word.trim()) return;
        line += word;
        used += size;
      }
      for (const word of words) {
        const size = measure(word);
        if (size <= width) push(word, size);
        else for (const { segment } of grapheme.segment(word)) push(segment, measure(segment));
      }
      if (line.trim()) output.push(line.trimEnd());
    }
    return output;
  }

  function typeset(post, opts, ctx) {
    const family = opts.font === 'sans' ? SANS : SERIF;
    const rows = [];
    const widths = new Map();
    for (const b of post.blocks) {
      const heading = b.kind === 'heading';
      const size = Math.round(opts.size * (heading ? (b.level === 1 ? 1.32 : 1.15) : b.kind === 'code' ? .86 : 1)
        * (b.second ? .9 : 1));
      const boldCJK = opts.font === 'serif' && b.kind !== 'code' && /[\p{Script=Han}\p{Script=Katakana}\p{Script=Hiragana}]/u.test(b.text);
      const font = (heading ? '700 ' : boldCJK ? '600 ' : '400 ')
        + size + 'px ' + (b.kind === 'code' ? MONO : family);
      ctx.font = font;
      const measure = s => {
        const key = font + '/' + s;
        if (!widths.has(key)) widths.set(key, ctx.measureText(s).width);
        return widths.get(key);
      };
      const bullet = b.kind === 'item' ? (b.number ? b.number + '.' : '•') : '';
      const indent = bullet ? measure(bullet) + size * (.55 + .65 * (b.depth || 0))
        : b.kind === 'quote' || b.second ? .68 * size : 0;
      const width = LINE - indent;
      const lines = b.kind === 'rule' ? [''] : wrap(b.text, width, measure);
      const height = Math.round(size * (heading ? 1.36 : 1.43));
      lines.forEach((text, index) => rows.push({
        kind:b.kind, text, width, height, size, font, indent, bullet: index || b.second ? '' : bullet,
        pair:b.pair, second:b.second,
        gap: index ? 0 : Math.round(opts.size * (b.second ? .28 : heading ? 1.02 : b.kind === 'item' ? .34 : .72)),
        keepNext: (heading && !b.second) || (index === 0 && lines.length > 1)
          || (b.pair !== undefined && !b.second && index === lines.length - 1)
      }));
    }
    return rows;
  }

  function paginate(rows, limit) {
    const pages = [];
    let current = [], used = 0;
    function finish() {
      if (current.length) pages.push({ rows: current, used });
      current = [];
      used = 0;
    }
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i], next = rows[i + 1];
      let needed = row.height + row.gap + (row.keepNext && next ? next.height + next.gap : 0);
      // Move a complete pair to the next card if it can fit there. Very long
      // passages still flow line by line, including when exporting tall images.
      if (row.pair !== undefined && rows[i-1]?.pair !== row.pair) {
        let height = row.height;
        for (let j = i + 1; rows[j]?.pair === row.pair; j++) height += rows[j].height + rows[j].gap;
        if (height <= limit) needed = row.gap + height;
      }
      if (current.length && used + needed > limit) finish();
      if (current.length) used += row.gap;
      current.push({ ...row, y: used });
      used += row.height;
    }
    finish();
    // Balance a very short last page with the one before it.
    if (pages.length > 1 && pages.at(-1).used < limit * .38) {
      const a = pages.at(-2), b = pages.at(-1);
      while (a.rows.length > 2 && a.used > b.used + limit * .14) {
        if (a.rows.at(-1).pair !== undefined) break;
        const row = a.rows.pop();
        b.rows.unshift(row);
        a.used = a.rows.at(-1).y + a.rows.at(-1).height;
        b.used = 0;
        b.rows.forEach((r, index) => {
          if (index) b.used += r.gap;
          r.y = b.used;
          b.used += r.height;
        });
      }
    }
    return pages;
  }

  function layout(post, opts) {
    const ctx = document.createElement('canvas').getContext('2d');
    const rows = typeset(post, opts, ctx);
    const withName = opts.author && !!(post.name || post.handle);
    const bodyY = TOP + PAD + (withName ? 96 : 0);
    const hasMeta = (opts.source && post.url) || (opts.author && post.date);
    const maxH = opts.tall ? 7400 : 1400;
    const fixedH = bodyY + PAD + TOP;
    const hasPages = rows.reduce((sum, row, i) => sum + row.height + (i ? row.gap : 0), 0) > maxH - fixedH - (hasMeta ? 72 : 0);
    const footer = hasMeta || hasPages ? 72 : 0;
    const pages = paginate(rows, maxH - fixedH - footer);
    for (const page of pages) page.height = Math.ceil(fixedH + page.used + footer);
    return { pages, bodyY, footer, withName };
  }

  function rounded(ctx, x, y, w, h, radius) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.closePath();
  }

  let grain;
  function texture(ctx, opacity) {
    if (!grain) {
      grain = document.createElement('canvas');
      grain.width = grain.height = 192;
      const c = grain.getContext('2d'), noise = c.createImageData(192, 192);
      let seed = 934;
      for (let i = 0; i < noise.data.length; i += 4) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        noise.data[i] = noise.data[i+1] = noise.data[i+2] = seed >> 31 ? 255 : 0;
        noise.data[i+3] = (seed >> 8) & 255;
      }
      c.putImageData(noise, 0, 0);
    }
    ctx.save();
    ctx.resetTransform();
    ctx.fillStyle = ctx.createPattern(grain, 'repeat');
    ctx.globalAlpha = opacity;
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.restore();
  }

  function paper(ctx, theme, h, textured) {
    const p = THEMES[theme];
    ctx.fillStyle = p.bg;
    ctx.fillRect(0, 0, W, h);
    if (theme === 'mint') {
      const light = ctx.createLinearGradient(0, 0, W, Math.min(h * .44, 320));
      light.addColorStop(0, '#9eccae');
      light.addColorStop(.29, '#bedfc4');
      light.addColorStop(.55, '#e3e5ca');
      light.addColorStop(.83, '#ffd8b8');
      light.addColorStop(1, '#f8cda8');
      ctx.fillStyle = light;
      ctx.fillRect(0, 0, W, h);
      const haze = ctx.createLinearGradient(0, 0, 0, h);
      haze.addColorStop(0, 'rgba(255,255,240,0)');
      haze.addColorStop(1, 'rgba(255,249,236,.37)');
      ctx.fillStyle = haze;
      ctx.fillRect(0, 0, W, h);
    }
    if (theme !== 'white' && textured) texture(ctx, theme === 'night' ? .025 : .074);
    ctx.save();
    rounded(ctx, EDGE, TOP, W - 2 * EDGE, h - 2 * TOP, 22);
    if (theme !== 'white') {
      ctx.shadowColor = 'rgba(47,36,13,.20)';
      ctx.shadowOffsetY = 13 * SCALE;
      ctx.shadowBlur = 24 * SCALE;
    }
    ctx.fillStyle = p.sheet;
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = theme === 'night' ? '#393b3b' : '#fff';
    ctx.lineWidth = 1;
    ctx.stroke();
    if (theme !== 'white' && textured) {
      ctx.clip();
      texture(ctx, theme === 'night' ? .012 : .023);
    }
    ctx.restore();
  }

  function fit(ctx, s, available) {
    if (ctx.measureText(s).width <= available) return s;
    let out = '';
    for (const { segment } of grapheme.segment(s)) {
      if (ctx.measureText(out + segment + '…').width > available) break;
      out += segment;
    }
    return out + '…';
  }

  function author(ctx, post, colors, opts) {
    const y = TOP + PAD;
    ctx.fillStyle = colors.avatar;
    ctx.beginPath();
    ctx.arc(X + 33, y + 33, 33, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.font = 'bold 40px ' + SERIF;
    const initial = grapheme.segment(post.handle || post.name)[Symbol.iterator]().next().value?.segment;
    ctx.fillText(initial?.toUpperCase() || 'X', X + 33, y + 35, 49);
    ctx.textAlign = 'left';
    ctx.fillStyle = colors.ink;
    ctx.font = 'bold 30px ' + (opts.font === 'serif' ? SERIF : SANS);
    const two = post.handle && post.name;
    ctx.fillText(fit(ctx, post.name || '@' + post.handle, LINE - 176), X + 87, y + (two ? 15 : 33));
    if (two) {
      ctx.fillStyle = colors.muted;
      ctx.font = '21px ' + SANS;
      ctx.fillText('@' + post.handle, X + 87, y + 50);
    }
    ctx.fillStyle = colors.quote;
    const mark = new Path2D('M27 0C10 6 1 18 1 32C1 42 7 47 15 47A12 12 0 1 0 12 24C13 16 20 9 29 5Z');
    ctx.save();
    ctx.translate(W - X - 70, y - 3);
    ctx.fill(mark);
    ctx.translate(36, 0);
    ctx.fill(mark);
    ctx.restore();
  }

  function footer(ctx, post, opts, colors, y, index, count) {
    ctx.fillStyle = colors.line;
    ctx.fillRect(X, y, LINE, 1);
    ctx.fillStyle = colors.muted;
    ctx.font = '20px ' + SERIF;
    const left = [opts.author && post.date, count > 1 && `${index + 1} / ${count}`].filter(Boolean).join('  ·  ');
    const leftW = Math.min(ctx.measureText(left).width, opts.source && post.url ? LINE * .46 : LINE);
    if (left) ctx.fillText(left, X, y + 30, leftW);
    if (!opts.source || !post.url) return;
    const available = LINE - leftW - 46;
    const source = post.url.replace(/^https?:\/\//, '');
    ctx.font = '18px ' + SANS;
    const width = Math.min(available, ctx.measureText(source).width);
    ctx.fillText(source, W - X - width, y + 30, width);
    ctx.save();
    ctx.translate(W - X - width - 31, y + 20);
    ctx.fill(new Path2D('M0 0H5.8L11 7L17 0H19.4L12 8.4L20 19H14.2L8.6 11.6L2.1 19H0L7.7 10.2ZM3.1 1.6L15 17.4H16.9L5 1.6Z'), 'evenodd');
    ctx.restore();
  }

  function paint(canvas, post, opts, plan, index) {
    const page = plan.pages[index], p = THEMES[opts.theme];
    canvas.width = 1200;
    canvas.height = Math.round(page.height * SCALE);
    const ctx = canvas.getContext('2d', { alpha: false });
    ctx.scale(SCALE, SCALE);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    // Full-bleed noise costs several MB per long image. Keep it for short cards.
    paper(ctx, opts.theme, page.height, plan.pages.length === 1 && page.height < 1100);
    if (plan.withName) author(ctx, post, p, opts);
    for (const row of page.rows) {
      const top = plan.bodyY + row.y;
      const y = top + row.height / 2 + row.size * .04;
      ctx.font = row.font;
      if (row.kind === 'rule') {
        ctx.fillStyle = p.line;
        ctx.fillRect(X, y, LINE, 1);
        continue;
      }
      if (row.kind === 'quote' || row.second) {
        ctx.fillStyle = p.quote;
        ctx.fillRect(X, top, 4, row.height + .5);
      }
      if (row.bullet) {
        ctx.fillStyle = p.quote;
        ctx.fillText(row.bullet, X + row.indent - ctx.measureText(row.bullet).width - row.size * .45, y);
      }
      ctx.fillStyle = row.kind === 'quote' || row.second ? p.muted : p.ink;
      ctx.fillText(row.text, X + row.indent, y, row.width);
    }
    if (plan.footer) footer(ctx, post, opts, p, plan.bodyY + page.used + 32, index, plan.pages.length);
    return canvas;
  }

  function png(canvas) {
    return new Promise((resolve, reject) => canvas.toBlob(blob => {
      if (!blob) reject(new Error('生成图片失败'));
      else resolve(blob);
    }, 'image/png'));
  }

  Object.assign(S, { wrap, paginate, layout, paint, png });
})(globalThis.Shitie);
