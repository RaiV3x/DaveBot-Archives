import {html,nothing,icon,number,pic,file,title,empty,search,eventLink,time,date,button} from './ui.js';
import {keyed} from 'lit-html/directives/keyed.js';
import {ref} from 'lit-html/directives/ref.js';
import {retryImage,watchArt} from './rank-art.js';
import {recordLink,tidy} from './model.js';

function loaded(e){
  const img=e.currentTarget;
  img.nextElementSibling.style.setProperty('--art','url("'+img.currentSrc+'")');
  img.classList.add('ready');
}
function failed(e){
  retryImage(e.currentTarget);
}
export function face(row,eager=false) {
  const alt=html`<span class="face-alt">${row.pt===null?nothing:html`<i>${icon(row.uid?'UsersRound':'EyeOff',24)}</i>`}<b>${row.name}</b></span>`;
  if(!row.face)return html`<span class="face missing-face" title=${row.uid?'本期没有头像记录':row.name}>${alt}</span>`;
  // Keep the nickname mask and the decoded portrait on the same keyed node
  // when search results change before the previous image finishes loading.
  return keyed(row.face,html`<span class="face" aria-label=${row.name}>
    <img class="face-atlas" src=${file(row.face)} alt="" width="784" height="116"
      loading=${eager?'eager':'lazy'} decoding="async" @load=${loaded} @error=${failed}>
    <span class="name-mask"></span><span class="portrait-cap" aria-hidden="true"></span>${alt}
  </span>`);
}
export function standing(db,row,eager=false) {
  const native=row.face&&db.common.rankSheet&&row.rank&&/^\d{1,11}$/.test(String(row.pt));
  return html`<span class="standing" role="img"
    aria-label=${[row.rank?'第 '+number(row.rank)+' 名':'',row.name?.trim(),row.pt==null?'暂无结榜记录':number(row.pt)+' PT'].filter(Boolean).join('，')}>
    ${native?html`<span class="rank-art" aria-hidden="true" data-sheet=${file(db.common.rankSheet)}
      data-place=${row.rank} data-points=${row.pt} ${ref(watchArt)}></span>`:nothing}
    <span class="place ${row.rank>100?'border-place':''} ${row.rank>9999?'high':''}">
      ${row.rank&&row.rank<=3?pic(db.common.medals[row.rank-1],'第 '+row.rank+' 名','medal',eager):html`<b>${row.rank||'—'}</b>`}
    </span>
    ${face(row,eager)}
    <span class="score">${row.pt!=null?html`<b>${row.pt}</b><small>P</small>`:html`<small>暂无结榜记录</small>`}</span>
    ${pic(row.frame,'','rank-frame',eager)}
  </span>`;
}
export function board(db,event,scope,rows,border=false) {
  const snapshot=!border&&!!scope.captured;
  const label=border?'最终榜线':snapshot?'前百快照':'最终前百';
  if(!rows?.length)return html`<section class="panel glass centered">
    ${empty(border?'暂无最终榜线':'暂无完整前百榜单',border?'本期未收录已确认的档位数据。':
        scope.histories?'本期仅保留了部分玩家的活动记录，无法还原同一时刻的完整前百。':'本期未收录最终前百或完整的榜单快照。','Trophy')}
    ${scope.histories?html`<a class="soft" href=${eventLink(event.id,'stats',scope.id)}>查看 ${number(scope.histories)} 名采样玩家 ${icon('ArrowRight',16)}</a>`:nothing}
    ${!border&&scope.borders?html`<a class="soft" href=${eventLink(event.id,'borders',scope.id)}>查看最终榜线 ${icon('ArrowRight',16)}</a>`:nothing}
  </section>`;
  const present=rows.filter(r=>r.pt!=null).length;
  const jump=(r)=>{
    const item=document.getElementById('rank-'+r);
    if(!item)return;
    item.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
    item.focus({preventScroll:true});
  };
  const slide=dir=>e=>{
    const list=e.currentTarget.parentElement.querySelector('.jump');
    list.scrollBy({left:dir*Math.max(120,list.clientWidth-48),
      behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  };
  return html`<section class="ranking-list panel glass">
    ${title(label,html`<span class="note">${snapshot?
      '北京时间 '+date(scope.captured)+' '+time(scope.captured,true)+' · 赛中采样':present?(present+(border?' 档':' 人')+' · 已结榜'):'暂无结榜数据'}</span>`)}
    ${border&&present<rows.length?html`<p class="muted boundary-note">未收录的名次保持为空，赛中快照不计入最终榜线。</p>`:nothing}
    <div class="jump-tools" data-omit>
      ${border?button('ChevronLeft','向前浏览名次',slide(-1)):nothing}
      <div class="jump ${border?'cutoffs':''}" role="group" aria-label="快速跳转">
        ${rows.filter(r=>border||r.rank===1||r.rank%10===0).map(r=>html`<button aria-label=${'跳到第 '+r.rank+' 名'} @click=${()=>jump(r.rank)}>${number(r.rank)}</button>`)}
      </div>
      ${border?button('ChevronRight','向后浏览名次',slide(1)):nothing}
    </div>
    <div class="rank-rows">
      ${rows.map((r,i)=>r.uid?html`<a class="rank-row" id=${'rank-'+r.rank}
            href=${recordLink(r.uid,event.id,scope.id,border?'borders':'top')} aria-label=${['第 '+r.rank+' 名',r.name?.trim(),r.pt+' PT'].filter(Boolean).join('，')}>${standing(db,r,i<5)}</a>`:
        html`<div class="rank-row" tabindex="-1" id=${'rank-'+r.rank}>${standing(db,r)}</div>`)}
    </div>
  </section>`;
}
export function samplesView(e,scope,samples,state,update){
  const term=tidy(state.q);
  const results=term?samples.filter(p=>p.uid===term||tidy(p.name).includes(term)):samples;
  const show=results.slice(0,state.take);
  return html`<section class="panel glass sample-panel" id="samples">
    ${title('采样玩家',html`<span class="note"><span class="export-count" hidden>${show.length<results.length?'已展示 '+show.length+' / ':''}</span>${number(results.length)} 人</span>`)}
    <div class="subtitle-line" data-omit><p class="muted">按昵称或 UID 查找本期有记录的玩家，点击查看周回明细。</p>
      ${search('搜索本期采样玩家','昵称或 UID',state.q,q=>{state.q=q;state.take=18;update()})}</div>
    <div class="samples">${show.map(r=>html`<a class="sample" href=${recordLink(r.uid,e.id,scope.id,'stats')}>
      ${face(r)}<span>${number(r.rounds)} 次 ${icon('ChevronRight',14)}</span></a>`)}</div>
    ${!results.length?empty('没有匹配的玩家','','Search'):nothing}
    ${results.length>state.take?html`<button class="soft load" data-omit @click=${()=>{state.take+=36;update()}}>更多玩家 ${icon('ChevronDown',15)}</button>`:nothing}
  </section>`;
}
