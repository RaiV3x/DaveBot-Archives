import {html,nothing,render,mount,get,param,icon,button,pic,scopeName,title,search,number,date,time,stamp,
  back,tools,metric,empty} from './ui.js';
import {playerMatches,recordLink,returnLink,bestName,formerNames,playerLink,recordSummary,dayRows,level,perHour,HOUR,monthDay,observedTrend} from './model.js';
import {face,standing} from './boards.js';
import {trend} from './charts.js';

const playerOf=async(db,uid)=>{
  if(!/^[1-9]\d{7,23}$/.test(uid))return null;
  const file=(await get(db.search)).find(p=>p.uid===uid)?.file;
  return file?get(file):null;
};
const missing=()=>render(html`<div class="panel glass centered">
    ${empty('此玩家档案不可用','尚未收录或已经匿名化。','EyeOff')}<a href="/players/" class="soft">返回玩家查询</a></div>`,document.querySelector('#page'));
function previousNames(p,paragraph=false){
  const names=formerNames(p);
  if(!names.length)return nothing;
  const text='曾用名 · '+names.join('、');
  return paragraph?html`<p class="muted">${text}</p>`:html`<span>${text}</span>`;
}
export async function searchPage(db){
  let q=history.state?.playerQuery||'',size=24;
  const index=await get(db.search);
  const change=v=>{q=v;size=24;history.replaceState({playerQuery:v},'');refresh()};
  const refresh=mount(()=>{
    const present=q.trim().length>0;
    const rows=playerMatches(index,q);
    return html`<div class="player-hub">
      <div class="search-hero">
        <span class="kicker">${icon('UsersRound',17)} 已收录 ${number(index.length)} 位玩家</span>
        <h1>玩家查询</h1>
        <p>通过 UID、昵称或历史昵称找到历届活动记录。</p>
        ${search('玩家查询','输入 UID 或玩家昵称',q,change)}
      </div>
      ${present?html`<section class="panel glass">
        ${title('搜索结果',html`<span class="count">${rows.length}</span>`)}
        ${rows.length?html`<div class="results">${rows.slice(0,size).map(p=>html`<a href=${playerLink(p.uid)}>
          ${face({...p,name:bestName(p)})}
          <div class="match-info"><strong>${bestName(p)}</strong><span>UID ${p.uid}</span>
            ${previousNames(p)}
          </div><span class="tag">${p.count} 期</span>${icon('ChevronRight')}</a>`)}</div>`:
          empty('未找到该玩家','请确认 UID 完整，或尝试更短的昵称关键词。','Search')}
        ${rows.length>size?html`<button class="soft load" @click=${()=>{size+=24;refresh()}}>显示更多</button>`:nothing}
      </section>`:html`<div class="search-help"><span>${icon('History')}历史昵称按 UID 关联</span>
          <span>${icon('EyeOff')}搜索仅在本机完成</span></div>`}
    </div>`;
  });
}

export async function profilePage(db){
  const p=await playerOf(db,param('uid'));
  if(!p)return missing();
  const summary=recordSummary(p.records);
  const pts=summary.confirmed.slice().reverse().map(r=>[r.end,r.rank,r.pt]);
  const start=pts[0]?.[0];
  const known=new Map(db.events.map(e=>[e.id,e]));
  mount(()=>html`<div class="subhead">${back('/players/','玩家查询')}${tools('历届玩家档案')}</div>
    <div class="stats-stack profile-page" id="capture">
      <section class="panel glass player-heading">
        <div><span class="kicker">${icon('UsersRound')} 玩家档案</span>
          <h1>${bestName(p)}</h1><span class="muted uid">UID ${p.uid}</span>
          ${!p.face&&!bestName(p)?html`<p class="muted">当期采样未保存玩家资料</p>`:nothing}
          ${previousNames(p,true)}
        </div>${face({...p,name:bestName(p)},true)}
      </section>
      <section class="metrics glass">${metric('已收录期数',summary.entries)}${metric('正式结榜记录',summary.confirmed.length)}
        ${metric('最高名次',number(summary.best))}${metric('最高结榜 PT',number(summary.highest))}</section>
      <section class="panel glass">${title('历届活动记录')}
        <div class="record-list">${p.records.map(r=>{
          const e=known.get(r.event);
          if(!e)return nothing;
          const s=e.scopes.find(c=>c.id===r.chapter);
          return html`<a class="stat-activity" href=${recordLink(p.uid,e.id,r.chapter)}>
            ${pic(e.cover,e.title)}
            <div><h3>${e.title}</h3><span>#${e.id} · ${date(r.start)} · ${scopeName(db,s)}</span></div>
            <b>${r.rank?html`<span>第 ${number(r.rank)} 名</span><small>${number(r.pt)} PT</small>`:r.observed?html`<span>采样第 ${number(r.observed[0])} 名</span><small>${number(r.observed[1])} PT</small>`:'暂无结榜记录'}</b>
            <span class="tag">${r.rounds!=null?number(r.rounds)+' 次周回':'无周回采样'}</span>${icon('ChevronRight')}
          </a>`;
        })}</div>
      </section>
      <section class="panel glass">${title('历届正式名次与 PT')}
        ${pts.length>1?trend({series:pts.map(([t,r,pt])=>[t-start,r,pt]),start,end:pts.at(-1)[0]}):
          empty('暂无足够的结榜记录','至少需要两期正式结榜数据才能展示跨期趋势。','ChartSpline')}
      </section>
    </div>`);
}

export function heatmap(history,state,refresh){
  if(!history?.hours?.length)return empty('暂无周回记录','本期没有可用的小时采样。','Activity');
  const days=dayRows(history);
  const peak=Math.max(...history.hours.map(c=>c[1]??0),0);
  const selected=days.flatMap(d=>d.hours).find(h=>h.at===state.hour);
  const confirmed=perHour(history.rounds,history.start,state.hour);
  const lost=perHour(history.breaks,history.start,state.hour);
  const rows=[...confirmed.map(r=>[...r,false]),...lost.map(r=>[...r,true])].sort((a,b)=>a[0]-b[0]);
  return html`<div class="heat">
    <div class="heat-header"><span>北京时间</span>
      <div class="heat-legend"><span><i class="lv0"></i>无采样</span>
        <span><i class="lv1"></i><i class="lv3"></i><i class="lv5"></i>0–32 次</span>
        <span><i class="lv6"></i><i class="lv8"></i><i class="lv9"></i>33 次及以上</span></div>
    </div>
    <div class="matrix"><div class="heat-row ticks"><b>日期</b>${Array.from({length:24},(_,i)=>html`<span>${i}</span>`)}</div>
      ${days.map(d=>html`<div class="heat-row"><b>${monthDay(d.day)}</b>
        ${d.hours.map(c=>{
          if(!c.active)return html`<i></i>`;
          const label=stamp(c.at)+' · '+(c.count==null?'无有效采样':number(c.count)+' 次周回')+(c.gap?' · 采样有断档':'');
          return html`<button class=${'lv'+level(c.count,peak)+(c.gap?' gap':'')+(c.count>99?' large-count':'')} title=${label} aria-label=${label} aria-pressed=${c.at===state.hour}
            @click=${()=>{state.hour=c.at;state.visible=10;refresh()}}>${c.count??''}</button>`;
        })}</div>`)}
    </div>
    <p class="count-note">连续采样每次涨分记 1 次，可能与实际游玩局数不同。</p>
    ${history.hours.some(c=>c[3])?html`<p class="gap-notice">${icon('Info',14)}右上角带点的时段存在采样断档。断档期间的分差单独列出。</p>`:nothing}
    ${selected?html`<section class="hour-detail">
      <div class="hour-main"><h3>${date(state.hour)}　${time(state.hour)} – ${time(state.hour+HOUR)}</h3>
        <span>${selected.count==null?'暂无有效采样':number(selected.count)+' 次周回'}</span>
        ${selected.count!=null?html`<strong>+${number(selected.gain)} PT</strong>`:nothing}
      </div>
      ${selected.uncertain?html`<p class="muted">断档前后另增加 ${number(selected.uncertain)} PT，未计入周回。</p>`:nothing}
      ${rows.length?html`<div class="round-table">
        <div class="round-head"><span>时间</span><span>PT 变化</span><span>累计 PT</span><span>名次</span></div>
        ${rows.slice(0,state.visible).map(([t,d,pt,r,gap])=>html`<div class=${gap?'gap-gain':''}><span>${time(history.start+t,true)}</span>
          <span>${gap?'断档 ':''}${d>0?'+':''}${number(d)}</span><span>${number(pt)}</span><span>${number(r)}</span></div>`)}
      </div>${rows.length>10?html`<button class="load soft" data-omit @click=${()=>{state.visible=state.visible===10?Infinity:10;refresh()}}>
        ${state.visible===10?'展开全部 '+rows.length+' 条':'收起明细'}${icon(state.visible===10?'ChevronDown':'ChevronUp',14)}</button>`:nothing}`:
      html`<p class="muted">${selected.count===0?'这一小时没有确认到周回。':'此时段没有有效采样。'}</p>`}
    </section>`:nothing}
  </div>`;
}

export async function recordPage(db){
  const p=await playerOf(db,param('uid'));
  const e=db.events.find(x=>x.id===Number(param('event')));
  const scope=e?.scopes.find(s=>s.id===Number(param('ch')));
  const r=p?.records.find(x=>x.event===e?.id&&x.chapter===scope?.id);
  if(!p||!e||!scope||!r)return missing();
  const history=await get(r.file);
  const observations=observedTrend(history);
  const latest=history?.hours.findLast(h=>h[1]>0)??history?.hours.findLast(h=>h[1]!=null)??history?.hours.at(-1);
  const state={hour:latest?.[0],visible:10};
  const sampled=!r.rank&&r.observed;
  const href=returnLink(e.id,scope,r,param('from'));
  const refresh=mount(()=>html`<div class="subhead">
      ${back(href,'活动详情')}${tools('活动记录-'+e.id)}
    </div>
    <div class="stats-stack single-record" id="capture">
      <section class="panel glass player-info">
        <div class="section-head"><h1><a href=${href}><span class="code">#${e.id}</span> ${e.title}</a></h1>
          <a class="text-link" href=${playerLink(p.uid)}>历届档案 ${icon('ArrowUpRight',16)}</a>
        </div>
        <div class="period-note">${scopeName(db,scope)} · ${stamp(r.start)} – ${stamp(r.end)}</div>
        <div class="rank-row">${standing(db,{...r,uid:p.uid,...sampled&&{rank:sampled[0],pt:sampled[1]}},true)}</div>
        <div class="player-note">${!r.face&&!r.name?html`<span>当期采样未保存玩家资料</span>`:nothing}${sampled?html`<span>前百快照 · ${date(scope.captured)} ${time(scope.captured,true)}</span>`:nothing}<span class="uid">UID ${p.uid}</span>${r.rounds!=null?html`<span>已记录 <b>${number(r.rounds)}</b> 次周回</span>`:nothing}</div>
      </section>
      <section class="panel glass heatmap">
        ${title('每小时周回数',tools('周回热力图-'+e.id,'.heatmap'))}
        ${heatmap(history,state,()=>refresh())}
      </section>
      <section class="panel glass trend-block">
        ${title('累计 PT 与名次',tools('积分与名次-'+e.id,'.trend-block'))}
        ${trend(observations)}
        ${observations?.series.length>1?html`<p class="muted">${observations.gainsOnly?'本期只保留了涨分时记录的名次和 PT。':''}名次越靠前，曲线越高。折线连接相邻采样点，空档内的具体变化未知。</p>`:nothing}
      </section>
    </div>`);
}
