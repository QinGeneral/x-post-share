'use strict';
// Adopted inside one shadow root. Both sizing and typography are isolated from X.
globalThis.Shitie.styles = `
  :host { all:initial; color-scheme: light; }
  * { box-sizing:border-box; }
  [hidden] { display:none !important; }
  dialog {
    --ink:#15171b; --accent:#075021; --border:#d6d9df; --subtle:#545b68;
    --font:-apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif;
    font-family:var(--font); font-synthesis:none; text-align:left; direction:ltr;
    color:var(--ink); color-scheme:light; border:0; margin:auto; padding:0;
    inset:0; position:fixed; background:#fff; overflow:hidden;
    width:min(94vw, max(880px, min(87.5vw, 131.25dvh, 1344px)));
    max-width:100vw; max-height:94dvh; container-type:inline-size;
    border-radius:clamp(18px,1.95vw,30px);
    box-shadow:0 18px 50px #08112444, 0 5px 13px #0e172533;
    overscroll-behavior:contain;
  }
  dialog::backdrop { background:rgba(16,22,34,.64); backdrop-filter:blur(4px); }
  dialog[open] { animation:appear .16s ease-out; }
  @keyframes appear { from { opacity:.5; transform:translateY(5px) scale(.992); } }
  .shell {
    --body:clamp(14px,1.6cqw,22px);
    --small:clamp(13px,1.4cqw,19px);
    --radius:clamp(9px,1.06cqw,15px);
    height:min(62.65cqw,94dvh); min-height:min(94dvh,540px);
    font-size:var(--body); line-height:1.4; display:flex; flex-direction:column;
  }
  button, input, textarea, select { font:inherit; line-height:1.2; color:inherit; }
  button { margin:0; display:inline-flex; align-items:center; justify-content:center; gap:.62em;
    border:0; background:transparent; padding:0; border-radius:var(--radius); cursor:pointer; font-weight:530;
    white-space:nowrap; transition:background-color .14s, box-shadow .14s, color .14s; }
  button:not(:disabled):hover { background-color:#1017260a; }
  svg { display:block; flex:none; width:1.23em; height:1.23em; }
  button:disabled, select:disabled, input:disabled { cursor:default; opacity:.42; }
  :focus-visible { outline:2px solid #298452; outline-offset:3px; }
  header { height:7.65cqw; flex:none; display:grid; grid-template-columns:1fr auto 1fr;
    align-items:center; padding:0 2.2cqw 0 2.6cqw; border-bottom:1px solid var(--border); }
  .logo { display:flex; align-items:center; gap:1.55cqw; font-weight:710; font-size:2.7cqw; line-height:1; }
  .logo svg { width:3.86cqw; height:3.86cqw; }
  .close { justify-self:end; color:#4c5057; width:2em; height:2em; border-radius:50%; }
  .close svg { width:1.42em; height:1.42em; }
  .segments { display:grid; grid-template-columns:1fr 1fr; background:#ebebee; padding:.21cqw;
    border-radius:1.26cqw; min-height:3.8cqw; }
  .segments button { font-weight:420; color:#272a30; }
  .segments button[aria-pressed=true] { background:white; box-shadow:0 0 0 1px #151e3540,0 2px 5px #23252a26;
    color:#111419; font-weight:600; }
  .modes { width:31cqw; grid-template-columns:44% 56%; min-height:4.12cqw; }
  .work { flex:1; display:grid; grid-template-columns:64.3% 35.7%; min-height:0; }
  .stage { display:flex; flex-direction:column; padding:0 3.1cqw 2.3cqw; min-width:0; min-height:0;
    background-color:#f3f5fa; background-image:radial-gradient(#d8dbe6 .82px,transparent .93px);
    background-size:clamp(10px,.95cqw,14px) clamp(10px,.95cqw,14px);
    border-right:1px solid var(--border); }
  .viewer { flex:1; display:flex; flex-direction:column; min-height:0; min-width:0;
    justify-content:center; padding-top:3.2cqw; }
  .canvas-box { min-height:0; min-width:0; display:flex; justify-content:center; align-items:center;
    height:100%; width:100%; }
  canvas { max-width:100%; max-height:100%; height:auto; width:auto; object-fit:contain;
    border-radius:1.1cqw; box-shadow:0 7px 20px #17233826,0 2px 4px #1723381c;
    display:block; cursor:zoom-in; }
  .canvas-box.z { overflow:auto; display:block; overscroll-behavior:contain; border-radius:1.1cqw; }
  .z canvas { max-width:none; max-height:none; width:100%; cursor:zoom-out; margin:auto; box-shadow:none; }
  .rail, .rail button, .paging { display:flex; align-items:center; justify-content:center; }
  .rail { flex:none; min-height:3.75cqw; gap:1.1cqw; font-size:clamp(12px,1.23cqw,17px);
    color:#505765; font-variant-numeric:tabular-nums; }
  .rail button { padding:.4em .6em; font-size:inherit; color:var(--accent); gap:.33em; }
  .paging { gap:.1em; }
  .paging button { padding:.42em .22em; color:inherit; }
  .paging select { cursor:pointer; border:0; background:transparent; color:var(--ink); }
  .rail .tall[aria-pressed=true] { color:white; background:#075021; }
  .banner { margin-top:1.3cqw; padding:.62em .85em; border-radius:9px; display:flex; background:#e0f0e5;
    justify-content:space-between; align-items:center; gap:8px; font-size:.85em; color:#144a2a; }
  .banner.warn { background:#fff0ce; color:#764114; }
  .banner a, .banner button { color:inherit; font-weight:600; font-size:inherit; text-decoration:underline; text-underline-offset:3px; }
  .waiting { text-align:center; color:var(--subtle); font-size:var(--small); }
  textarea { width:100%; flex:1; min-height:0; resize:none; overscroll-behavior:contain;
    padding:2.25cqw; border-radius:var(--radius); background:white; color:#1e2a24; border:1px solid #dce1e3;
    font:clamp(14px,1.3cqw,18px)/1.78 "SFMono-Regular",Consolas,"PingFang SC",monospace;
    overflow-wrap:anywhere; box-shadow:0 4px 16px #16253b0c; }
  textarea::selection { background:#ccebd8; }
  aside { min-height:0; min-width:0; display:flex; flex-direction:column; }
  .controls { overflow:auto; overscroll-behavior:contain; scrollbar-width:thin;
    padding:2.07cqw 2.08cqw .6cqw 2.3cqw; flex:1; }
  h3 { margin:0 0 1.16cqw; font-size:1.09em; line-height:1.42; font-weight:630; }
  .language { margin-bottom:1.7cqw; }
  .language h3 { display:flex; align-items:center; justify-content:space-between; gap:.35em; }
  .progress { color:var(--subtle); font-size:clamp(11px,1.18cqw,16px); font-weight:450; font-variant-numeric:tabular-nums; }
  .progress.complete { color:var(--accent); }
  .languages { grid-template-columns:24fr 40fr 36fr; font-size:var(--small); }
  .themes { display:grid; grid-template-columns:repeat(4,1fr); gap:1.05cqw; margin:.2cqw .27cqw 2.95cqw; }
  .themes button { flex-direction:column; border-radius:9px; font-size:var(--small); gap:.76cqw; font-weight:400; }
  .themes button:hover { background:transparent; }
  .swatch { position:relative; width:100%; height:5.69cqw; border-radius:.9cqw; display:block; box-shadow:inset 0 0 0 1px #19213705; }
  .themes button:hover .swatch { box-shadow:inset 0 0 0 1px #12362b55; }
  .swatch.mint { background:linear-gradient(138deg,#b6dbc6 0%,#f3eed6 51%,#f9d4be); }
  .swatch.paper { background:#f8f2e7; }
  .swatch.night { background:#292929; }
  .swatch.white { background:white; border:1px solid #b9bec9; }
  .themes button[aria-pressed=true] .swatch { outline:2px solid var(--accent); outline-offset:.22cqw; }
  .swatch svg { position:absolute; right:.34cqw; top:.34cqw; color:white; background:var(--accent);
    padding:.22em; width:1.78cqw; height:1.78cqw; border-radius:50%; }
  .themes button[aria-pressed=false] svg { display:none; }
  .size { display:flex; align-items:center; font-weight:500; gap:2.38cqw; margin:2.6cqw 0 2.94cqw; }
  output { text-align:center; font-weight:400; min-width:1.3em; font-variant-numeric:tabular-nums; }
  input[type=range] { margin:0; appearance:none; height:1.25em; min-width:0; flex:1;
    background:linear-gradient(to right, var(--accent) var(--pct),#e1e2e6 var(--pct)) center/100% .24em no-repeat;
    border-radius:5px; cursor:pointer; }
  input[type=range]::-webkit-slider-thumb { appearance:none; background:white;
    width:1.1em; height:1.1em; border:1px solid #ccd0d6; border-radius:50%; box-shadow:0 2px 5px #15192330; }
  .toggles { display:grid; gap:2.3cqw; border-top:1px solid var(--border); padding-top:2.2cqw; }
  .toggle { display:flex; align-items:center; justify-content:space-between; cursor:pointer; font-weight:540; }
  .toggle input { cursor:pointer; appearance:none; margin:0 2px; width:2.66em; height:1.49em; border-radius:9em; background:#cfd3d7; padding:.13em; transition:background .15s; }
  .toggle input:checked { background:var(--accent); }
  .toggle input::after { content:''; display:block; height:1.23em; width:1.23em; border-radius:50%; background:white; box-shadow:0 1px 5px #10151740; transition:transform .15s; }
  .toggle input:checked::after { transform:translateX(1.17em); }
  .actions { display:grid; grid-template-columns:1fr 1.03fr; gap:1.26cqw; padding:1cqw 1.8cqw 3.68cqw; }
  .actions button { height:4.93cqw; min-height:42px; font-weight:590; border:1px solid #7a7e86; }
  .actions button:first-child:hover { background:#eff6f0; }
  .actions .save { border:1px solid var(--accent); background:var(--accent); color:white; }
  .actions .save:not(:disabled):hover { background:#09652c; }
  .actions button:disabled { opacity:.55; }
  .md-mode .actions { grid-template-columns:1.22fr 1fr; font-size:.86em; }
  .md-settings { display:grid; gap:2.3cqw; margin-bottom:2.6cqw; }
  .toast { position:absolute; bottom:3.2cqw; left:32.15%; transform:translateX(-50%);
    border-radius:10px; font-weight:510; background:#202722; padding:.68em 1.25em; color:white;
    box-shadow:0 6px 14px #1112; font-size:var(--small); text-align:center; pointer-events:none; }
  @container (min-width:831px) {
    .themes { margin-top:.42cqw; margin-bottom:3.11cqw; }
    .has-languages .controls { padding-top:1.6cqw; }
    .has-languages h3 { margin-bottom:.76cqw; font-size:1em; }
    .has-languages .swatch { height:4.15cqw; }
    .has-languages .themes { margin-bottom:1.6cqw; }
    .has-languages .themes button { gap:.52cqw; }
    .has-languages .size { margin:1.6cqw 0 1.85cqw; }
    .has-languages .toggles { padding-top:1.56cqw; gap:1.4cqw; }
    .has-languages .actions { padding-bottom:2.5cqw; }
    .has-languages .md-settings { margin-top:2.5cqw; }
    .rail:not(.multi) { position:relative; top:-.66cqw; }
  }
  .z.landscape canvas { width:max(100%,min(130cqw,1050px)); }
  @container (max-width:830px) {
    .shell { height:min(900px,94dvh); min-height:0; }
    header { height:60px; padding:0 13px; }
    .logo { font-size:19px; gap:7px; }
    .logo svg { width:27px; height:27px; }
    .modes { min-height:35px; width:215px; padding:3px; border-radius:11px; }
    .work { display:flex; flex-direction:column; overflow:auto; }
    .stage { flex:1; min-height:200px; border-right:none; border-bottom:1px solid var(--border); padding:0 18px 7px; }
    .viewer { padding-top:16px; }
    .rail { min-height:34px; flex-wrap:wrap; gap:5px; }
    .rail.multi .dimensions { display:none; }
    canvas { border-radius:8px; }
    aside { flex:none; }
    .controls { padding:16px 19px; }
    .art { display:grid; grid-template-columns:1fr 1fr; gap:10px 26px; }
    .themes { margin:4px 3px 0; gap:12px; }
    h3 { margin:0 0 9px; font-size:15px; }
    .language { margin-bottom:15px; }
    .fonts, .languages { min-height:35px; padding:2px; border-radius:10px; }
    .swatch { height:39px; border-radius:7px; }
    .swatch svg { width:16px; height:16px; top:2px; right:2px; }
    .size { margin:12px 0 0; }
    .toggles, .md-settings { display:grid; grid-template-columns:1fr 1fr; gap:24px; padding-top:14px; margin-top:14px; }
    .md-settings { padding-top:0; margin:0; }
    .actions, .md-mode .actions { padding:0 17px 16px; gap:12px; font-size:14px; }
    .actions button { min-height:44px; }
    .toast { bottom:36%; left:50%; width:max-content; max-width:90%; }
    .banner { margin-top:10px; }
    textarea { padding:15px; }
  }
  @container (max-width:525px) {
    .logo { font-size:0; }
    .art { display:block; }
    .art h3 { display:none; }
    .themes { margin:2px 4px 14px; gap:18px; }
    .swatch { height:31px; }
    .type { display:flex; gap:15px; align-items:center; }
    .fonts { flex:1.05; }
    .size { flex:1.2; min-width:0; margin:0; }
    .stage { padding:0 12px 4px; }
    .controls { padding:13px 16px; }
    .modes { width:min(205px,68cqw); }
    .md-mode .actions { font-size:13px; }
    .rail.multi { font-size:11px; }
    .toggle { font-size:13px; }
    .toggles, .md-settings { gap:16px; }
    .toggle input { margin:0; }
  }
  @media(prefers-reduced-motion:reduce){ * { animation:none!important; transition:none!important; } }
`;
