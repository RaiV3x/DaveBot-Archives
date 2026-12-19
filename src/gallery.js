import {html,nothing,icon,button,pic,cast,attrs,period,search,empty,eventFilters,eventLink,mount} from './ui.js';
import {filterEvents} from './model.js';

export function hero(db,e,{slider=false,go,position,count}={}){
  const scope=e.scopes[0];
  const ranked=scope.top||scope.captured||scope.borders;
  return html`<section class="hero ${slider?'slider':''}" aria-label=${slider?'近期活动':'活动主视觉'}>
    ${pic(e.hero||e.cover,'','hero-wash',true)}
    <div class="hero-art">${pic(e.hero||e.cover,'','',true)}</div><div class="hero-fade"></div>
    <div class="hero-body">
      <div class="kicker">
        ${slider?(position===0?'最新收录':'近期活动'):db.common.types[e.kind]}
        <i></i><span class="code">#${e.id}</span></div>
      <h1 class=${e.title.length>=17?'long':''}>${e.title}</h1>
      <div class="hero-time"><time>${period(e)}</time></div>
      ${slider?html`<div class="hero-actions">
        <a href=${eventLink(e.id)} class="primary">${ranked?'查看榜单':'活动资料'} ${icon('ChevronRight',17)}</a>
        ${ranked?html`<a class="secondary" href=${eventLink(e.id,'info')}>活动资料</a>`:
          scope.histories?html`<a class="secondary" href=${eventLink(e.id,'stats')}>采样记录</a>`:nothing}
        </div>`:
        html`<div class="hero-extras">${cast(db,e)}${attrs(db,e)}<span>${db.common.units[e.unit]}</span></div>`}
    </div>
    ${slider?html`<div class="hero-step">
      ${button('ChevronLeft','上一张活动主视觉',()=>go(-1))}
      <div class="dots">${Array.from({length:count},(_,i)=>html`<button @click=${()=>go(i-position)}
        aria-label=${'切换到第 '+(i+1)+' 张活动主视觉'} aria-pressed=${i===position}></button>`)}</div>
      ${button('ChevronRight','下一张活动主视觉',()=>go(1))}</div>`:''}
  </section>`;
}

export function card(db,e,i){
  const scope=e.scopes[0];
  const available=scope.top?'最终前百':scope.captured?'前百快照':scope.borders?'最终榜线':scope.histories?'采样记录':'';
  return html`<a href=${eventLink(e.id)} class="event-card glass" aria-label=${'第 '+e.id+' 期 '+e.title}>
    <div class="poster">${e.cover?pic(e.cover,e.title,'',i<3):html`<span class="no-cover">${icon('Images',22)} 暂无官方横幅</span>`}</div>
    <div class="card-body">
      <div class="card-kind"><span class="code">#${e.id}</span><i></i>${db.common.types[e.kind]}<span class="unit">${db.common.units[e.unit]}</span></div>
      <h3 title=${e.title}>${e.title}</h3>
      <div class="card-dates">${icon('CalendarDays',14)}${period(e)}</div>
      <div class="card-tail">${cast(db,e,6)}${attrs(db,e)}${available?html`<span class="status">${icon(scope.top||scope.borders?'Trophy':'History',14)}${available}</span>`:
        html`<span class="enter">${icon('ChevronRight',16)}</span>`}</div>
    </div>
  </a>`;
}

export function gallery(db){
  const params=new URLSearchParams(location.search);
  const clean={season:'',kind:'',unit:'',query:'',oldest:false};
  const state={...clean,season:params.get('year')||'',kind:params.get('type')||'',unit:params.get('unit')||'',query:params.get('q')||'',oldest:params.get('sort')==='asc'};
  let saved=null;
  try{
    if(history.state?.gallery)saved=history.state.gallery;
    else if(!params.toString() && sessionStorage.getItem('return-from-event')==='gallery'){
      saved=JSON.parse(sessionStorage.getItem('gallery-position'));
    }
    sessionStorage.removeItem('return-from-event');
  }catch{}
  if(saved?.state)Object.assign(state,saved.state);
  let position=saved?.position||0;
  const count=Math.min(5,db.events.length);
  position=Math.min(position,count-1);
  function remember(){
    const gallery={state,position,scroll:window.scrollY};
    history.replaceState({...history.state,gallery},'');
    try{sessionStorage.setItem('gallery-position',JSON.stringify(gallery))}catch{}
  }
  const slide=delta=>{position=(position+delta+count)%count;refresh();remember()};
  let x=0,y=0;
  const update=(k,v)=>{state[k]=v;refresh();remember()};
  const clear=()=>{Object.assign(state,clean);refresh();remember()};
  const refresh=mount(()=>{
    const results=filterEvents(db,state);
    return html`<div @touchstart=${e=>{x=e.touches[0].clientX;y=e.touches[0].clientY}} @touchend=${e=>{
      const d=e.changedTouches[0].clientX-x;
      if(Math.abs(d)>65&&Math.abs(d)>Math.abs(e.changedTouches[0].clientY-y))slide(d<0?1:-1);
    }}>${hero(db,db.events[position],{slider:true,go:slide,position,count})}</div>
    <section class="gallery" aria-label="活动画廊">
      <div class="gallery-head"><h2>活动画廊 <span class="count" aria-live="polite">${results.length} 期</span></h2>
        <div class="filters">${search('搜索活动','搜索活动名称、期数或角色',state.query,v=>update('query',v))}
          <div class="filter-line">${eventFilters(db,state,update)}
            ${button(state.oldest?'ArrowUpNarrowWide':'ArrowDownWideNarrow',state.oldest?'切换为最新在前':'切换为最早在前',()=>update('oldest',!state.oldest),'square')}</div>
        </div>
      </div>
      ${results.length?html`<div class="grid" @click=${remember}>${results.map((e,i)=>card(db,e,i))}</div>`:
        html`<div class="panel glass centered">${empty('没有符合条件的活动','可以调整筛选条件，或搜索其他角色。','Search')}<button class="soft" @click=${clear}>重置筛选</button></div>`}
    </section>`;
  });
  if(saved?.scroll)requestAnimationFrame(()=>window.scrollTo({top:saved.scroll,behavior:'instant'}));
  addEventListener('pagehide',remember);
}
