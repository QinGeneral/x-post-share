# 拾帖 · X / Twitter 分享

从当前网页的一条帖子或一篇 X 文章生成 Markdown 和排版后的 PNG。可只分享选中的几段，支持长图、多页导出和本地 ZIP 打包。配合 [OpenTranslate](https://github.com/QinGeneral/OpenTranslate) 可自动翻译全文，导出中文或中英对照。

[下载最新安装包](https://github.com/QinGeneral/x-post-share/releases/latest) · [图片示例](examples/分享示例.png) · [Markdown 示例](examples/分享示例.md)

## 安装到 Chrome

1. 在 [Releases](https://github.com/QinGeneral/x-post-share/releases/latest) 的 Assets 中下载 `Shitie-版本号.zip` 并解压。GitHub 自动生成的 Source code 压缩包供开发使用。
2. 在 Chrome 地址栏输入 `chrome://extensions/`，开启「开发者模式」，点击「加载已解压的扩展程序」，选择解压后直接包含 `manifest.json` 的文件夹。
3. 刷新已经打开的 X 标签页。在含有正文的帖子下方，点击原有分享图标右边的 **双引号**，就能预览。
4. 也可将「拾帖」固定到工具栏。帖子详情页优先打开原帖，信息流中优先打开选中文字所在的帖子，否则选靠近屏幕中央的一条。

加载后请保留文件夹。更新本地文件后，到扩展程序管理页点「重新加载」。如果正在阅读的页面已有译文，点一下工具栏中的拾帖即可尝试原地启用新版，保留当前翻译。详见 [Chrome 官方安装说明](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world?hl=zh-cn#load-unpacked)。

Dia 用户可在 `dia://extensions/` 中管理扩展。

### 配套安装自动翻译

两个插件通过固定的扩展 ID 识别对方。请在同一个浏览器配置中加载两个 Release 的 ZIP 解压目录。安装拾帖后，从 [OpenTranslate Releases](https://github.com/QinGeneral/OpenTranslate/releases/latest) 下载 `OpenTranslate-版本号.zip`，按上面的方式解压并加载。无需在本机运行打包脚本。

每个插件只启用一个副本。原先直接加载源码的用户请注意，扩展 ID 改变时浏览器会为新副本分配独立的设置和缓存。请保留原副本，确认新副本配置可用后再决定是否移除。

## 分享 OpenTranslate 译文

自动翻译需要拾帖 1.2.0 及以上和 OpenTranslate 1.4.1 及以上。先在 OpenTranslate 中配置好翻译服务。打开完整的 X 文章，在拾帖的「分享语言」中选择「仅中文译文」或「中英对照」即可自动翻译全文，无需先打开网页翻译，也无需滚动到文末。默认预览原文，打开面板或只导出原文不会请求模型。

- **原文**　去除 OpenTranslate 插入的译文和提示，保留原有标题、正文和链接。
- **仅中文译文**　使用已经完成的中文翻译，保留原本就是中文的段落和代码。署名和原帖链接可分别关闭。译文来自 OpenTranslate 的纯文本，原文内的链接和强调样式不会套用到译文上。
- **中英对照**　每段原文下方紧跟对应译文。Markdown 用引用区分译文，列表在同一项内换行。图片用竖线区分译文，分页时优先将同一组放在一起。

分享面板优先复用网页上已有的中文译文，再由 OpenTranslate 分批补齐尚未翻译的段落。面板显示翻译进度，图片和 Markdown 共用同一份译文。翻译期间可以预览和切换格式，完成后即可复制、保存或打包。暂停、切回原文或关闭面板会停止后续批次，已经发出的请求可能继续完成。失败时点「重试」可补译剩余段落。中途暂停或失败后若导出部分内容，「仅中文译文」会跳过未译段落，「中英对照」会保留未译原文。

只有在 X 页面已加载的正文才能参与翻译。自动翻译结果用于分享预览，不改变网页显示模式和阅读位置。OpenTranslate 的中文目标沿用简繁设置，其他目标在这次分享中使用简体中文。使用云端模型可能消耗服务额度。未连接到配套版本时仍可读取网页上已有的译文。如果在仅译文模式下启用拾帖时原文已经被清空，请把 OpenTranslate 切回双语，再打开拾帖。

## 如何分享

- **图片**　选择薄荷、纸笺、夜色或纯白，调整字体、字号，按需隐藏作者信息和原帖链接。点「复制图片」后直接粘贴到聊天窗口，或用「保存 PNG」下载。图片宽 1200 像素，高度按正文调整。点击预览可以放大或缩小。
- **多页与长图**　当文字超过一页，预览下方会出现翻页和打包按钮。左右方向键也可翻页。复制、保存只针对当前页。「打包全部」会下载包含所有页面的 ZIP。点「长图」会合并为更长的图片，超长文章会分成多张，每张高度控制在 12000 像素以内。生成期间请保留面板，关闭会取消打包。
- **Markdown**　查看源码，按需打开引用格式、保留正文链接，点「复制 Markdown」或「保存 .md」。默认使用 UTF-8，可粘贴到支持 Markdown 的笔记或编辑器。
- **选段**　先在同一条帖子正文中选中文字，再点双引号。选中可完整匹配的原文、中文或对照段落可以切换分享语言。其他选段保留所选纯文本，点「使用全文」即可切换回整篇文章。
- **关闭**　按 Esc、点右上角的关闭按钮或点空白遮罩。

## 支持范围和隐私

- 读取 X / Twitter 页面已经加载的文字。遇到「显示更多」或长文摘要，请先在原站展开、进入详情或文章专注模式。部分折叠状态无法自动识别，分享前请检查预览。
- 处理单条帖子的正文，跳过回复区、嵌套引用帖、附带的照片和视频。不自动合并串推。作者头像使用账号首字母，避免额外下载图片。字体依赖本机可用字体。
- 关闭「作者信息」会同时隐藏头像、名字、账号和日期。保留「原帖链接」时，链接里仍会出现账号。正文内的提及和文件名也可能包含账号。
- 只在清单列出的 X 和 Twitter 地址运行。`storage` 用于记住排版设置。刚安装或更新、旧页面尚未连接时，点工具栏图标会使用 `activeTab` 和 `scripting` 在当前 X 页面重新加载拾帖。拾帖只在内存中临时保留当前正文和译文，不保存剪贴板历史，不会自动发帖。
- 点选翻译版本后，拾帖只把需要翻译的标题和正文段落交给 OpenTranslate。API Key 和服务地址由 OpenTranslate 管理，译文缓存和计费统计遵循它的设置。原始链接、署名、回复、草稿不会作为额外字段发送。
- 若浏览器或系统阻止写入剪贴板，可下载文件。页面结构改变可能影响入口或提取结果，可先刷新并尝试工具栏图标。

## 开发与验证

运行扩展无需安装依赖或编译。Chrome 111 及以上，Manifest V3。扩展源码均在 `extension/`。开发检查和打包在项目根目录运行。

```sh
node --test test/core.test.cjs
python3 tools/package.py
```

打包脚本只收录扩展所需文件，并逐个读回核对。工具栏 PNG 已随包提供，仅重绘图标时才需安装 sharp 并运行 `node tools/icons.cjs`。

已安装 Playwright 和 Chromium 时，可用 `node test/extension.cjs` 离线测试登录页的嵌套长文、延迟渲染、引用帖隔离、OpenTranslate 译文状态、选段和导出文件。可以设置 `CHROMIUM_PATH` 指定 Chrome for Testing 的可执行文件，用 `EXTENSION` 指向解压后的安装包。

发布前在独立的 Chrome 测试配置加载 `extension/`，分别检查普通帖子、长文、专注模式以及动态插入的新帖子。核对链接与换行、选段切换、剪贴板内容和文件、分页顺序及 ZIP 解压，并检查窄窗口下按钮可见。

联测使用 `node test/translate.cjs`，用 `EXTENSION` 和 `OPENTRANSLATE` 指定两个解压目录。测试使用临时浏览器配置和仅监听本机的模拟翻译服务。可分别在两个仓库运行 `python3 tools/package.py` 和 `python3 tools/package_extension.py` 重建安装包。安装包内的公开密钥保证扩展 ID 固定。直接加载源码中的 `extension/` 目录时，开发版 ID 会随路径变化。

## 自动打包与发布

推送到 `main` 或在 [Actions](https://github.com/QinGeneral/x-post-share/actions/workflows/release.yml) 手动运行工作流，都会执行单元测试并生成 ZIP，构建产物保留 14 天。正式发布时，先更新 `extension/manifest.json` 中的 `version`，再为对应提交推送 `v版本号` 标签。工作流会核对版本，发布含 ZIP 和 SHA-256 校验文件的 GitHub Release，并下载附件核验。
