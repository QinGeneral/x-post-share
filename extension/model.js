'use strict';
// A single source for both renderers. No markup from a post is ever injected.
globalThis.Shitie = (() => {
  const base = { theme: 'mint', font: 'serif', size: 36, author: true, source: true };
  function preferences(input) {
    const prefs = { ...base };
    if (['mint', 'paper', 'night', 'white'].includes(input?.theme)) prefs.theme = input.theme;
    if (input?.font === 'sans') prefs.font = 'sans';
    if (Number.isInteger(input?.size) && input.size >= 24 && input.size <= 48) prefs.size = input.size;
    for (const key of ['author', 'source']) if (typeof input?.[key] === 'boolean') prefs[key] = input[key];
    return prefs;
  }

  function safeURL(value, origin = 'https://x.com/') {
    if (!value || !/^(https?:\/\/|\/(?!\/))/i.test(value)) return '';
    try {
      const u = new URL(value, origin);
      if (!['https:', 'http:'].includes(u.protocol) || u.username || u.password) return '';
      return u.href.replaceAll('(', '%28').replaceAll(')', '%29');
    } catch { return ''; }
  }

  function statusURL(url) {
    try {
      const u = new URL(url, 'https://x.com/');
      if (!/^(?:(?:www|mobile)\.)?(?:x|twitter)\.com$/i.test(u.hostname)) return null;
      const match = u.pathname.match(/^\/([a-z0-9_]{1,15}|i\/web)\/(status|article)\/(\d{1,22})\/?(?:photo\/\d+|video\/\d+)?$/i);
      if (!match) return null;
      const [, user, kind, id] = match;
      return { handle: /^(i|i\/web)$/i.test(user) ? '' : user, id,
        url: `https://x.com/${user}/${kind}/${id}` };
    } catch { return null; }
  }

  const dateFormat = new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' });
  function postDate(datetime, label, id) {
    const d = datetime && new Date(datetime);
    if (d && Number.isFinite(d.getTime())) return dateFormat.format(d);
    const explicit = label?.match(/\d{4}年\d{1,2}月\d{1,2}日/);
    if (explicit) return explicit[0];
    // Modern X time links may only show a relative date. Snowflake IDs carry UTC milliseconds.
    if (/^\d{15,21}$/.test(id)) {
      const timestamp = Number(BigInt(id) >> 22n) + 1288834974657;
      if (timestamp <= Date.now() + 86400000) return dateFormat.format(new Date(timestamp));
    }
    return (label || '').split('·').at(-1).trim().slice(0, 32);
  }

  function escapeText(s) {
    return s.replace(/([\\`*[\]<>|~])/g, '\\$1')
      .replace(/(?<![\p{L}\d])_|_(?![\p{L}\d])/gu, '\\_')
      .replace(/^([ \t]{0,3})(#{1,6}(?=\s|$)|[-+](?=\s)|-{3,}\s*$|=+\s*$)/gm, '$1\\$2')
      .replace(/^(\s*\d{1,9})([.)])(?=\s)/gm, '$1\\$2')
      .replace(/&(?=#?\w+;)/g, '&amp;');
  }

  function formatInline(item, links) {
    let s = escapeText(item.text);
    if (!s.trim()) return s;
    if (item.code) {
      const delimiter = '`'.repeat(Math.max(0, ...(item.text.match(/`+/g) || []).map(t => t.length)) + 1);
      s = delimiter + ' ' + item.text + ' ' + delimiter;
    } else {
      const marks = (item.bold ? '**' : '') + (item.italic ? '*' : '');
      if (marks) s = s.replace(/^(\s*)(.*?)(\s*)$/s, (_, a, b, c) => a + marks + b + marks + c);
    }
    const url = links && safeURL(item.href);
    return url ? '[' + s + '](' + url + ')' : s;
  }

  function quoteLines(s) { return s.split('\n').map(line => line ? '> ' + line : '>').join('\n'); }

  // An untranslated English paragraph must never become Chinese-only content.
  // Keep original Chinese, code and non-linguistic separators in their positions.
  function unchanged(block) {
    if (block.kind === 'rule' || block.kind === 'code' || block.same) return true;
    if (block.translation !== undefined) return false;
    const text = block.text.replace(/(?:https?:\/\/|www\.)\S+|\S+@\S+\.\S+/gi, '');
    const letters = text.match(/\p{L}/gu) || [];
    return !letters.length || (text.match(/\p{Script=Han}/gu) || []).length > letters.length / 2;
  }

  function languageInfo(blocks) {
    const info = { detected:false, ready:0, total:0, failed:0, missingOriginal:false };
    for (const block of blocks) {
      if (block.missingOriginal) info.missingOriginal = true;
      if (unchanged(block)) continue;
      info.total++;
      if (block.translation !== undefined) info.detected = true;
      if (block.translation) info.ready++;
      if (block.failed) info.failed++;
    }
    return info;
  }

  function localizedBlocks(blocks, language) {
    if (language === 'original') return blocks;
    const result = [];
    for (const [i, block] of blocks.entries()) {
      if (!block.translation) {
        if (language === 'both' || unchanged(block)) result.push(block);
        continue;
      }
      // OpenTranslate returns plain text. Never reuse the original rich runs for it.
      const translated = { kind:block.kind, level:block.level, number:block.number, depth:block.depth, text:block.translation };
      if (language === 'both' && block.text && block.text !== block.translation) {
        result.push({ ...block, pair:i }, { ...translated, pair:i, second:true });
      } else result.push(translated);
    }
    return result;
  }

  function formatBlock(block, links) {
    if (block.kind === 'rule') return '---';
    if (block.kind === 'code') {
      const fence = '`'.repeat(Math.max(2, ...(block.text.match(/`+/g) || []).map(t => t.length)) + 1);
      return fence + '\n' + block.text + '\n' + fence;
    }
    const runs = block.runs || [{ text: block.text }];
    let text = runs.map(item => formatInline(item, links)).join('').trim()
      .replace(/(?<=\S) *\n(?!\n)/g, '  \n');
    if (block.second) {
      if (block.kind !== 'item') return quoteLines(text);
      const indent = ' '.repeat((block.depth || 0) * 2 + (block.number ? String(block.number).length + 2 : 2));
      return indent + text.replaceAll('\n', '\n' + indent);
    }
    if (block.kind === 'quote') text = quoteLines(text);
    if (block.kind === 'heading') text = '#'.repeat(block.level || 2) + ' ' + text;
    if (block.kind === 'item') text = '  '.repeat(block.depth || 0) + (block.number ? block.number + '. ' : '- ') + text.replaceAll('\n', '\n  ');
    return text;
  }

  function markdown(post, opts) {
    const parts = [];
    const credit = [post.name, post.handle && '@' + post.handle].filter(Boolean).join(' ');
    if (opts.author) {
      const author = [credit && '**' + escapeText(credit) + '**', escapeText(post.date)].filter(Boolean);
      if (author.length) parts.push(author.join(' · '));
    }
    let body = '';
    let prev;
    for (const block of post.blocks) {
      const gap = prev === 'item' && block.kind === 'item' ? (block.second ? '  \n' : '\n') : '\n\n';
      body += (body ? gap : '') + formatBlock(block, opts.links !== false);
      prev = block.kind;
    }
    parts.push(opts.quote ? quoteLines(body) : body);
    if (opts.source && post.url) parts.push('[查看原帖](' + safeURL(post.url) + ')');
    return parts.join('\n\n') + '\n';
  }

  function plainBlocks(text) {
    return text.trim().split(/\n[ \t]*\n+/g).filter(Boolean).map(s => ({ kind: 'p', text: s }));
  }

  // A selection can span complete source/translation pairs. Only offer paired
  // variants when the selected text matches exactly, never expand a partial quote.
  function matchExcerpt(blocks, selected) {
    const normalize = s => s.replace(/\s+/g, '');
    const needle = normalize(selected);
    if (!needle || !blocks.some(b => b.translation)) return null;
    for (const language of ['original','zh','both']) {
      const pieces = blocks.map(b => normalize(localizedBlocks([b],language).map(item => item.text).join('')));
      for (let start = 0; start < pieces.length; start++) {
        let offset = 0;
        for (let i = start; i < pieces.length && pieces[i] && needle.startsWith(pieces[i],offset); i++) {
          offset += pieces[i].length;
          if (offset === needle.length) return { start, end:i+1, language };
        }
      }
    }
    return null;
  }

  return { preferences, safeURL, statusURL, postDate, markdown, plainBlocks, unchanged, languageInfo, localizedBlocks, matchExcerpt };
})();
if (typeof module !== 'undefined') module.exports = globalThis.Shitie;
