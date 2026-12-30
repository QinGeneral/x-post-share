'use strict';
((S) => {
  // Stable release ID and the pre-existing unpacked local installation. No
  // webpage-supplied extension IDs, URLs, API credentials or model settings.
  const providers = ['kndmkebmmkionoidhnpheboamgdgnpfe', 'jandpdofmehocnkcaopeakfgohijhpnd'];
  const protocol = 'shitie:zh:v1';
  const normalize = s => s.replace(/\s+/g, ' ').trim();
  const errors = {
    key:'请在 OpenTranslate 中检查 API Key 或模型设置。',
    quota:'翻译服务限流或额度不足，请在 OpenTranslate 中检查。',
    invalid:'段落过长，请缩小选段后重试。',
    provider:'翻译未完成，请检查 OpenTranslate 的服务连接后重试。'
  };

  async function findTranslator() {
    for (const id of providers) {
      try {
        const config = await chrome.runtime.sendMessage(id, { type:protocol, action:'check' });
        if (config?.ok && config.batchSize > 0 && config.batchChars > 0) return { ...config, id };
      } catch { /* Not installed, or a version without the sharing interface. */ }
    }
    return null;
  }

  // Keep one copy per paragraph for this preview only. OpenTranslate handles
  // its own persistent cache. Match by source text, never by shifting DOM index.
  function translationSession() {
    const results = new Map();
    let flight;
    function apply(blocks) {
      for (const b of blocks) {
        if (b.translation && b.text) results.set(normalize(b.text), b.translation);
      }
      return blocks.map(b => {
        if (b.translation || S.unchanged(b)) return b;
        const translation = results.get(normalize(b.text));
        return translation ? { ...b, translation, failed:false, pending:false } : b;
      });
    }

    async function next(blocks, provider, retryPending = false) {
      // Switching formats, pausing or resuming never starts a duplicate request.
      if (flight) return flight;
      const pending = new Set(retryPending ? [] : blocks.filter(b => b.pending && !b.translation).map(b => normalize(b.text)));
      const batch = new Set();
      let size = 0;
      for (const b of blocks) {
        if (b.translation || S.unchanged(b) || !b.text) continue;
        const text = normalize(b.text);
        if (pending.has(text) || batch.has(text) || results.has(text)) continue;
        if (batch.size && (batch.size >= provider.batchSize || size + text.length > provider.batchChars)) break;
        batch.add(text);
        size += text.length;
      }
      if (!batch.size) return pending.size ? 'waiting' : 'done';
      const texts = Array.from(batch);
      flight = send(provider.id, texts).finally(() => { flight = null; });
      return flight;
    }

    async function send(id, texts) {
      let response;
      try {
        response = await chrome.runtime.sendMessage(id, { type:protocol, action:'translate', texts });
      } catch { throw new Error('未连接到 OpenTranslate，请检查扩展是否已启用。'); }
      if (!response?.ok || !Array.isArray(response.translations) || response.translations.length !== texts.length) {
        throw new Error(errors[response?.reason] || errors.provider);
      }
      let missing = false;
      response.translations.forEach((value, i) => {
        if (typeof value === 'string' && value.trim()) results.set(texts[i], value.trim());
        else missing = true;
      });
      if (missing) throw new Error('部分段落没有返回译文，请重试。');
      return 'progress';
    }
    return { apply, next };
  }

  Object.assign(S, { findTranslator, translationSession });
})(globalThis.Shitie);
