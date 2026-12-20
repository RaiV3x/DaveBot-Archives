import {html,render,icon,button,empty,file,fetchJSON,klass,nothing,stamp} from './ui.js';
import {observeChristmas} from './christmas.js';
import winterLogo from './art/christmas-dave.webp';
import {gallery} from './gallery.js';
import {eventPage} from './event.js';
import {searchPage,profilePage,recordPage} from './players.js';
import {statsPage} from './stats.js';

const app=document.getElementById('app');
const themes=[['auto','跟随系统','Monitor'],['light','浅色','Sun'],['dark','深色','Moon']];
function themeMenu(){
  const root=document.documentElement;
  const pref=root.dataset.theme||'auto';
  const use=mode=>{
    if(mode==='auto')delete root.dataset.theme;
    else root.dataset.theme=mode;
    try{localStorage.setItem('archive-theme',mode)}catch{}
    document.querySelector('.appearance').open=false;
    render(themeMenu(),document.getElementById('themer'));
  };
  return html`<details class="appearance">
    <summary class="circle" aria-label="切换浅深色" title="外观">${icon(themes.find(t=>t[0]===pref)?.[2]||'SunMoon',19)}</summary>
    <div class="menu glass">${themes.map(([key,name,id])=>html`<button aria-pressed=${pref===key} @click=${()=>use(key)}>
      ${icon(id,16)}${name}${pref===key?icon('Check',15):nothing}</button>`)}</div></details>`;
}
function logoURL(db){
  return document.documentElement.hasAttribute('data-christmas')?winterLogo:file(db.common.brand);
}
function shell(db,path){
  const pages=[['/','活动画廊','Images'],['/players/','玩家查询','UsersRound'],['/stats/','历届统计','BarChart3'],['/about/','关于本站','Info']];
  const current=path.startsWith('/events/')?'/':['/player/','/record/'].includes(path)?'/players/':path;
  return html`<a class="skip" href="#page">跳到正文</a>
    <header class="mast"><div class="wrap topbar">
      <a href="/" class="brand" aria-label="DaveBot Archives 首页">
        <img class="logo" src=${logoURL(db)} alt="">
        <span><b>DaveBot <strong>Archives</strong></b><small>世界计划国服活动档案</small></span>
      </a>
      <nav aria-label="主导航">${pages.map(([to,label,i])=>html`<a class=${klass(to===current)}
        aria-current=${to===current?'page':nothing} href=${to}>${icon(i,18)}<span>${label}</span></a>`)}</nav>
      <div class="top-actions">
        <a class="circle" href="/players/" aria-label="查找玩家" title="查找玩家">${icon('Search',19)}</a>
        <div id="themer"></div>
      </div>
    </div></header>
    <main id="page" class="wrap" tabindex="-1"><div class="boot" aria-label="正在打开档案"></div></main>
    <footer class="wrap"><span>DaveBot Archives</span><span>国服 · 北京时间</span><a href="/about/">数据说明 ${icon('ArrowUpRight',13)}</a></footer>
    ${button('ArrowUp','回到顶部',()=>window.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'}),'circle to-top')}`;
}
function about(db){
  return html`<section class="about">
    <div class="about-brand"><img class="logo" src=${logoURL(db)} alt=""><h1>DaveBot Archives</h1><p>世界计划国服活动档案</p></div>
    <article class="panel glass prose">
      <h2>收录范围</h2>
      <p>收录国服公测以来已结束的剧情活动，共 ${db.events.length} 期。页面的 # 编号对应国服活动 ID，按实际开榜时间排序。所有时间均为北京时间。</p>
      <p>活动日程、剧情简介、成员、奖励与美术资源来自国服游戏资料。关联招募按当期成员匹配，只有兑换记录的招募单独注明来源。</p>
      <h2>数据从哪里来</h2><p>榜单由 DaveBot 在活动期间采样。结榜后优先显示最终前百。只有赛中快照时会标明采样时刻，快照不计入最终榜线和历届纪录。不同活动、不同 WL 章节的采样覆盖范围各不相同。未收录的玩家或时段无法判断是否参与。</p>
      <p>连续采样中，每条正向 PT 变化记作一次周回。积分变动可能合并或拆分，不能直接等同实际游玩局数。断档前后的 PT 差额会单列。灰色空格表示没有可用采样，数字 0 表示采样时段内没有记录到涨分。</p>
      <p>活动结束 30 分钟后开始读取最终榜线和前百，失败后每小时重试。最终榜线包含第 1 至 10、20、30、40、50、100 名和国服发布的其他档位。本站最近一次数据更新于 ${stamp(db.updatedAt)}。</p>
      <h2>隐私与纠错</h2><p>站内搜索在浏览器中完成。本站未接入访客统计。公开档案仅使用游戏榜单中的个人展示信息与积分记录。经核实可匿名化个人档案，保留结榜名次和 PT。</p>
      ${db.feedback?html`<p>如需纠正记录或申请匿名化，请写信至 <a href="mailto:archives@raivex.xyz">archives@raivex.xyz</a>，附上活动编号和相关记录链接。请勿发送账号凭据。</p>`:nothing}
      <h2>素材与许可</h2><p>本项目为非官方活动资料站。原始前端代码采用 MIT 许可。游戏内素材、角色、音乐、字体及玩家资料不在此许可范围内，权利归原权利人所有。</p>
      <a href="/THIRD_PARTY.txt">第三方代码许可 ${icon('ArrowUpRight',15)}</a>
    </article></section>`;
}

async function start(){
  const db=await fetchJSON(document.querySelector('meta[name="archive-index"]').content);
  const path=location.pathname;
  const font=new FontFace('Sekai','url('+file(db.common.font)+')',{weight:'700 950',display:'swap'});
  document.fonts.add(font);
  font.load().catch(()=>{});
  observeChristmas(active=>{
    document.documentElement.toggleAttribute('data-christmas',active);
    const url=logoURL(db);
    document.querySelector('link[rel=icon]').href=url;
    document.querySelectorAll('img.logo').forEach(img=>{img.src=url});
  });
  app.replaceChildren();render(shell(db,path),app);
  render(themeMenu(),document.getElementById('themer'));
  function dismiss(){const el=document.querySelector('.appearance');if(el)el.open=false}
  document.addEventListener('click',e=>{if(!e.target.closest('.appearance'))dismiss()});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')dismiss()});
  const scrolled=()=>document.body.classList.toggle('scrolled',window.scrollY>510);
  window.addEventListener('scroll',scrolled,{passive:true});
  scrolled();
  const page=document.querySelector('#page');
  page.replaceChildren();
  const m=path.match(/^\/events\/(\d+)\/$/);
  if(path==='/')gallery(db);
  else if(m&&db.events.some(e=>e.id===Number(m[1])))await eventPage(db,db.events.find(e=>e.id===Number(m[1])));
  else if(path==='/players/')await searchPage(db);
  else if(path==='/player/')await profilePage(db);
  else if(path==='/record/')await recordPage(db);
  else if(path==='/stats/')await statsPage(db);
  else if(path==='/about/')render(about(db),page);
  else render(html`${empty('找不到此页面')}<a class="primary" href="/">返回画廊</a>`,page);
}
start().catch(error=>{
  console.error(error);
  const target=document.getElementById('page')||app;
  target.querySelector(".boot")?.remove();
  render(html`<div class="error-box">${empty('暂时无法打开这份档案','请检查连接后重试。','TriangleAlert')}
    <button class="primary" @click=${()=>location.reload()}>${icon('RotateCcw',16)}重新加载</button> <a href="/">返回活动画廊</a></div>`,target);
});
