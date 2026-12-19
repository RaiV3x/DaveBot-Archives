import {html,mount,nothing,get,param,icon,number,date,pic,select,empty,title,metric,tools,klass,eventLink,eventFilters,scopeName} from './ui.js';
import {compact,selectedStats,monthDay,HOUR,year,boundaryRanks,finalCutoffs} from './model.js';
import {progressRows,columns} from './charts.js';

function options(stats){
  const ranks=new Set(boundaryRanks);
  for(const s of stats)for(const [r] of [...s.top,...s.borders])ranks.add(r);
  return [...ranks].sort((a,b)=>a-b).map(r=>[r,'第 '+number(r)+' 名']);
}
const toRank=r=>eventLink(r.e.id,r.tab,r.chapter)+'&rank='+r.rank;

export function eventStats(db,e,scope,set,stats,state,refresh) {
  const {top,borders,hours,distribution}=set;
  const exact=new Map([...borders,...top].map(x=>[x.rank,x.pt]));
  const avail=[...exact.keys()].sort((a,b)=>a-b);
  if(avail.length&&!avail.includes(state.rank))state.rank=avail[0];
  const rank=state.rank;
  const same=scope.id?String(scope.char??'finale'):'';
  const matched=selectedStats(stats,db.events,{rank,unit:state.unit,character:same}).filter(r=>!!scope.id===!!r.chapter);
  const at=matched.findIndex(r=>r.e.id===e.id);
  const cutoffs=finalCutoffs(set);
  const adjacent=cutoffs.map(({rank,pt},i)=>({rank,pt,delta:i?cutoffs[i-1].pt-pt:null}));
  const peers=matched.filter(r=>r.e.id!==e.id);
  const chosen=peers.find(r=>r.e.id===state.compare)||peers[0];
  const count=hours.reduce((s,h)=>s+h[1],0);
  const observed=hours.filter(h=>h[3]>0);
  return html`<div class="stats-stack">
    <section class="metrics glass">
      ${metric('正式前百',top.length?top.length+' 人':'—')}
      ${metric('最终榜线',cutoffs.length?cutoffs.length+' 档':'—')}
      ${metric('采样玩家',set.samples.length?number(set.samples.length)+' 人':'—')}
      ${metric('记录周回',observed.length?number(count):'—')}
    </section>
    ${avail.length?html`<section class="panel glass">
      ${title('历史档位对比',html`<div class="tool-row">
        ${select('对比名次',rank,avail.map(n=>[n,'第 '+number(n)+' 名']),v=>{state.rank=+v;refresh()})}
        ${select('对比范围',state.unit,[['','全部组合'],[e.unit,'同组合活动']],v=>{state.unit=v;refresh()})}</div>`)}
      <div class="compared">${metric('本期 PT',number(exact.get(rank)))}
        ${metric('已收录活动中最高 PT',number(matched[0]?.pt))}
        ${metric('本期历史位次',at>=0?(matched.filter(x=>x.pt>exact.get(rank)).length+1)+' / '+matched.length:'—')}
      </div>
      ${peers.length?html`<div class="tool-row">${select('选择比较活动',chosen.e.id,peers.map(r=>[r.e.id,'#'+r.e.id+' · '+r.e.title]),v=>{state.compare=+v;refresh()})}</div>
        ${progressRows([{name:'#'+e.id,y:exact.get(rank)},{name:'#'+chosen.e.id,y:chosen.pt,link:toRank(chosen)}])}
        <p>相差 ${number(Math.abs(exact.get(rank)-chosen.pt))} PT</p>`:html`<p class="muted">暂无其他已确认同档位的活动可供对比。</p>`}
    </section>
    <section class="panel glass">
      ${title('最终榜线与相邻分差')}
      <div class="line-table"><div><span>名次</span><span>结榜 PT</span><span>距上一档</span></div>
      ${adjacent.map(item=>html`<div><b><a class="cutoff" href=${eventLink(e.id,'borders',scope.id)+'&rank='+item.rank}>${number(item.rank)} ${icon('ArrowUpRight',13)}</a></b><span>${number(item.pt)}</span><span>${number(item.delta)}</span></div>`)}</div></section>`:nothing}
    ${observed.length?html`<div class="two-up">
      <section class="panel glass">${title('每小时 PT 增长')}
        ${columns(Array.from({length:Math.floor((scope.end-Math.floor(scope.start/HOUR)*HOUR)/HOUR)+1},(_,i)=>{
          const t=(Math.floor(scope.start/HOUR)+i)*HOUR;
          return {value:hours.find(h=>h[0]===t)?.[2]??0,label:monthDay(t)+' '+new Date(t+8*HOUR).toISOString().slice(11,13)+'时'}
        }),'记录周回 PT 合计',compact)}
        <p class="muted">仅合计有记录的玩家，断档增量不计入小时涨分。</p>
      </section>
      <section class="panel glass">${title('周回数分布')}
        ${progressRows(['0 次','1–50','51–200','201–500','501–1,000','1,001–2,000','2,001+'].map((name,i)=>({name,y:distribution[i]??0})),x=>number(x)+' 人')}
      </section></div>`:nothing}
    ${!avail.length&&!observed.length?html`<div class="glass panel">${empty('本期暂无统计数据','仍可前往活动资料查看剧情、加成和奖励。','ChartSpline')}</div>`:nothing}
  </div>`;
}

export async function statsPage(db){
  const stats=await get(db.stats);
  const state={rank:Number(param('rank'))||100,unit:'',kind:'',season:'',character:'',eventA:0,eventB:0};
  const optionsForStats=options(stats);
  const roles=[...new Set(db.events.flatMap(e=>e.scopes.map(c=>c.char)).filter(Boolean))].sort((a,b)=>a-b);
  if(!optionsForStats.some(([r])=>r===state.rank))state.rank=100;
  const finale=db.events.some(e=>e.scopes.some(s=>s.id&&s.char==null));
  const scopeOptions=[['','活动总榜'],...roles.map(n=>[String(n),'WL · '+db.common.chars[n].name]),...(finale?[['finale','WL · 终章']]:[])];
  for(const key of ['unit','kind','season','character']){
    const value=param(key);
    const valid={unit:Object.keys(db.common.units),kind:Object.keys(db.common.types),season:db.events.map(e=>year(e.start)),character:scopeOptions.map(([k])=>k)};
    if(valid[key].includes(value))state[key]=value;
  }
  const update=(key,value)=>{
    state[key]=value;state.eventA=0;state.eventB=0;
    const params=new URLSearchParams();
    for(const k of ['rank','season','unit','kind','character'])if(state[k])params.set(k,state[k]);
    history.replaceState(history.state,'','?'+params);
    refresh();
  };
  const refresh=mount(()=>{
    const matches=selectedStats(stats,db.events,{rank:state.rank,unit:state.unit,season:state.season,type:state.kind,character:state.character});
    const peak=matches[0];
    const r=matches.find(x=>x.e.id===state.eventA)??peak;
    const r2=matches.find(x=>x.e.id===state.eventB&&x.e.id!==r.e.id)??matches.find(x=>x.e.id!==r?.e.id);
    const ranked=matches.map((m,i)=>html`<a class="stat-activity" href=${toRank(m)}>
      <span class="place-index">${i>0&&m.pt===matches[i-1].pt?matches.findIndex(r=>r.pt===m.pt)+1:i+1}</span>
      ${pic(m.e.cover,m.e.title)}
      <div><h3>${m.e.title}</h3><span>#${m.e.id} · ${date(m.e.start)} · ${db.common.units[m.e.unit]}</span></div>
      <b>${number(m.pt)} <small>PT</small></b>${icon('ChevronRight')}</a>`);
    const compared=[r,r2].filter(Boolean);
    return html`<div id="capture" class="stats-stack">
      <div class="page-head"><div><h1>历届统计</h1><p>相同名次的历届结榜积分，按 PT 从高到低排列。</p></div>${tools('历届统计-'+state.rank)}</div>
      <div class="filters stats-filter" data-omit>${select('榜单档位',state.rank,optionsForStats,v=>update('rank',+v),'Trophy')}
        ${eventFilters(db,state,update)}
        ${select('榜单范围',state.character,scopeOptions,v=>update('character',v))}</div>
      ${peak?html`<section class="stats-hero panel glass">
        <div class="metric"><span>${scopeOptions.find(([key])=>key===state.character)[1]} · 第 ${number(state.rank)} 名最高纪录</span>
          <b>${number(peak.pt)} <small>PT</small></b><a href=${toRank(peak)}>#${peak.e.id} · ${peak.e.title} ${icon('ArrowUpRight',16)}</a></div>
        ${pic(peak.e.cover,peak.e.title,'',true)}
      </section>
      ${matches.length>1?html`<section class="panel glass">
        ${title('跨活动对比')}
        <div class="tool-row">${compared.map((item,i)=>select(i?'活动二':'活动一',item.e.id,
              matches.filter(m=>!i||m.e.id!==r.e.id).map(m=>[m.e.id,'#'+m.e.id+' · '+m.e.title]),v=>{state[i?'eventB':'eventA']=+v;refresh()}))}</div>
        ${progressRows(compared.map(item=>({name:'#'+item.e.id,y:item.pt,link:toRank(item)})))}
        <strong>相差 ${number(Math.abs(r.pt-r2.pt))} PT</strong>
      </section>`:nothing}
      <section class="panel glass">${title('同档位历史排名',html`<span class="note">共 ${matches.length} 期</span>`)}
        ${ranked}${matches.length<2?html`<p class="muted">当前条件下仅有 1 期正式记录，暂无其他活动可对比。</p>`:nothing}
      </section>`:html`<section class="panel glass">${empty('暂无该档位的结榜记录','只有正式结榜的 PT 会进入统计。','ChartSpline')}</section>`}
    </div>`;
  });
}
