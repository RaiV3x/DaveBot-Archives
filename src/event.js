import {html,nothing,pic,get,mount,back,param,icon,title,tools,stamp,klass,number,eventLink,period,attrName,scopeName,empty} from './ui.js';
import {initialTab,finalCutoffs} from './model.js';
import {hero} from './gallery.js';
import {board,samplesView} from './boards.js';
import {eventStats} from './stats.js';

const tabs=[['info','活动资料','BookOpen'],['top','前百榜单','Trophy'],['borders','最终榜线','ListOrdered'],['stats','数据统计','ChartSpline']];
const prizes=items=>html`<span class="reward-list">${items.map(r=>html`<span title=${r.name}>
  ${r.art?pic(r.art,r.name,'honor'):r.name}${r.count>1?' × '+number(r.count):''}</span>`)}</span>`;
function rewardTable(rewards){
  if(!rewards?.length)return nothing;
  return html`<section class="glass panel">
    <details class="prizes"><summary>${icon('Gift')}<h2>排名奖励与称号</h2><span>${rewards.length} 档</span>${icon('ChevronDown')}</summary>
    ${rewards.map(([from,to,items])=>html`<div class="prize-row"><b>${from===to?number(from):number(from)+' – '+number(to)}</b>${prizes(items)}</div>`)}
    </details></section>`;
}
function info(db,e,d,s){
  const ch=d.chapters.find(c=>c.id===s.id);
  const live=d.live;
  return html`<div class="info-grid">
    <div class="info-left">
      <section class="panel glass summary-card">
        ${title(ch?scopeName(db,s)+' · 章节资料':'活动资料',html`<span class="tag">${db.common.types[e.kind]}</span>`)}
        <div class="facts">
          <div><span>${ch?'章节时间':'活动时间'}</span><strong>${stamp(s.start)} – ${stamp(s.end)}</strong></div>
          <div><span>所属组合</span><strong>${db.common.units[e.unit]}</strong></div>
          <div><span>加成属性</span><strong>${e.attr?html`${pic(db.common.attrs[e.attr],attrName[e.attr])}${attrName[e.attr]}`:'未指定单一属性'}</strong></div>
        </div>
        ${d.bonuses?.length?html`<div class="bonus">${d.bonuses.map(([role,attr,pct])=>html`<span>${role&&attr?'角色与属性':role?'角色':'属性'} +${pct}%</span>`)}</div>`:nothing}
        <div class="roles">${e.chars.map(id=>html`<div>${pic(db.common.chars[id].art,'')}${db.common.chars[id].name}</div>`)}</div>
      </section>
      <section class="panel glass">
        ${title('活动成员',html`<span class="note">${d.cards.length} 张</span>`)}
        <div class="cards">${d.cards.map(c=>html`<div class="member">
          <div class="thumb">${pic(c.art,c.name)}${pic(db.common.attrs[c.attr],attrName[c.attr],'small-attr')}</div>
          <div><strong>${c.name}</strong><span>${db.common.chars[c.char]?.name}
            <span class="stars">${'★'.repeat(Number(c.stars)||0)}</span></span></div>
          ${c.cost?html`<span class="tag">奖励 · ${number(c.cost)} 点</span>`:nothing}
        </div>`)}</div>
      </section>
      ${rewardTable(ch?.prizes||d.prizes)}
    </div>
    <div class="info-right">
      <section class="panel glass">
        ${title('活动剧情',html`<span class="note">共 ${d.episodes.length} 话</span>`)}
        <p class="story">${d.intro}</p>
        <ol class="episodes">${d.episodes.map(([n,t])=>html`<li><span>${String(n).padStart(2,'0')}</span>${t}</li>`)}</ol>
      </section>
      <section class="panel glass release-info">
        ${title('关联招募')}
        ${d.gacha.length?d.gacha.map(g=>html`<div class="release">${icon('Sparkles',20)}<div><strong>${g.title}</strong>
          <span>${g.start?period(g):'由招募贴纸兑换记录关联'}</span></div></div>`):html`<p class="muted">暂无可确认的招募记录</p>`}
        ${d.songs.length?html`${title('活动歌曲')}${d.songs.map(m=>html`<div class="release">${m.art?pic(m.art,''):icon('Music2')}
          <div><strong>${m.title}</strong><span>${m.author}</span></div></div>`)}`:nothing}
      </section>
      ${live?html`<section class="panel glass">
        ${title('虚拟演唱会')}<div class="release">${icon('Mic2',21)}<div><strong>${live.title}</strong><span>${period(live)}</span></div></div>
        ${live.songs.length?html`<p>${live.songs.join(' · ')}</p>`:nothing}
        ${prizes(live.rewards)}
        ${live.schedule.length?html`<details class="schedule"><summary>演出日程 · ${live.schedule.length} 场 ${icon('ChevronDown',14)}</summary>
          ${live.schedule.map(([start,end])=>html`<p>${period({start,end})}</p>`)}</details>`:nothing}
      </section>`:nothing}
    </div>
  </div>`;
}

export async function eventPage(db,e){
  const scope=e.scopes.find(s=>s.id===Number(param('ch')))||e.scopes[0];
  const key=param('tab');
  const tab=tabs.find(([k])=>k===key)?.[0]||initialTab(scope);
  const [detail,set,stats]=await Promise.all([tab==='info'?get(e.detail):null,tab!=='info'?get(scope.file):null,tab==='stats'?get(db.stats):null]);
  const samples={q:'',take:18};
  const comparison={rank:100,unit:'',compare:0};
  const data=set||{top:[],borders:[],hours:[],distribution:[],samples:[]};
  function content(){
    if(tab==='info')return info(db,e,detail,scope);
    if(tab==='stats')return eventStats(db,e,scope,data,stats,comparison,()=>refresh());
    if(tab==='borders')return board(db,e,scope,finalCutoffs(data,{keepEmpty:true}),true);
    return board(db,e,scope,scope.captured?data.observed:data.top);
  }
  const refresh=mount(()=>html`<div class="subhead">
    <a class="back" href="/" @click=${()=>{try{sessionStorage.setItem('return-from-event','gallery')}catch{}}}>${icon('ChevronLeft',16)}活动画廊</a>
    ${tools(e.title+'-'+tabs.find(t=>t[0]===tab)[1])}
  </div>
  <div id="capture" class="event-detail">
    ${hero(db,e)}
    ${e.scopes.length>1?html`<div class="chapters" aria-label="World Link 章节">
      ${e.scopes.map(s=>html`<a class=${klass(s.id===scope.id)} href=${eventLink(e.id,tab,s.id)}>
        ${s.char?pic(db.common.chars[s.char].art,''):icon('Layers',16)}${scopeName(db,s)}</a>`)}
    </div>`:nothing}
    <nav class="tabs" data-omit aria-label="活动详情">
      ${tabs.map(([key,label,i])=>html`<a class=${klass(tab===key)} aria-current=${tab===key?'page':nothing} href=${eventLink(e.id,key,scope.id)}>
        ${icon(i,17)}${label}</a>`)}
    </nav>
    ${content()}
    ${tab==='stats'&&data.samples.length?samplesView(e,scope,data.samples,samples,()=>refresh()):nothing}
  </div>`);
  if(tab==='stats'&&location.hash==='#samples')requestAnimationFrame(()=>document.getElementById('samples')?.scrollIntoView());
  const rank=Number(param('rank'));
  if(rank>0)requestAnimationFrame(()=>document.getElementById('rank-'+rank)?.scrollIntoView({block:'center'}));
}
