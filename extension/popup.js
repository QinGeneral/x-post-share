'use strict';
(async () => {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const open = () => chrome.tabs.sendMessage(tab.id, { type: 'shitie:open' });
    let result;
    try {
      result = await open();
    } catch (error) {
      // Installing/updating disconnects tabs that already have OpenTranslate's
      // results. Only recover on an explicit toolbar click and a listed X URL.
      const scripts = chrome.runtime.getManifest().content_scripts[0];
      if (!scripts.matches.some(pattern => tab.url?.startsWith(pattern.slice(0,-1)))) throw error;
      const target = { tabId:tab.id };
      await chrome.scripting.insertCSS({ target, files:scripts.css });
      await chrome.scripting.executeScript({ target, files:scripts.js });
      result = await open();
    }
    if (result?.opened) return window.close();
    document.querySelector('#note').textContent = result?.message || '请在帖子正文加载后重试。';
  } catch {
    document.querySelector('#note').textContent = '请打开 X 或 Twitter，点击帖子下方的双引号。刚安装扩展时，请先刷新已经打开的页面。';
    document.querySelector('#home').hidden = false;
  }
})();
