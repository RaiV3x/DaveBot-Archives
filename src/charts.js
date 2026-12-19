import {html,svg,nothing,number,date,empty,icon,title} from './ui.js';
import {compact,monthDay,firstDay,DAY,scales} from './model.js';

function pathOf(series,x,y) {
  return series.map((point,i)=>(i?'L':'M')+x(point).toFixed(2)+','+y(point).toFixed(2)).join('');
}
const grid=i=>svg`<line x1="0" x2="1000" y1=${i*60} y2=${i*60} class="guide"/>`;
function plot(d,kind) {
  return svg`<path class=${kind} fill="none" vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round" d=${d}/>`;
}
export function trend(h){
  const {series,start,end}=h||{};
  if(!series||series.length<2)return empty('暂无足够的趋势采样','至少需要两次带有名次和累计 PT 的记录。','ChartSpline');
  const scale=scales(series);
  const x=([t])=>1000*t/(end-start);
  const score=pathOf(series,x,([,,v])=>scale.score(v)*240);
  const rank=pathOf(series,x,([,r])=>scale.rank(r)*240);
  const percent=(n)=>Math.round(n*10000)/100+'%';
  const ticks=[start];
  const step=Math.max(1,Math.ceil((end-start)/DAY/5));
  for(let day=firstDay(start)+step*DAY;day<end;day+=step*DAY) {
    if(day-start>(end-start)*.12 && end-day>(end-start)*.13)ticks.push(day);
  }
  ticks.push(end);
  const rows=[0,1,2,3,4];
  return html`<div class="trend" role="img" aria-label="累计 PT 与名次，名次越靠前曲线越高">
    <div class="legend"><span><b></b>累计 PT</span><span><b></b>名次</span></div>
    <div class="plot">
      <div class="y-left">${rows.map(i=>html`<span style=${'top:'+i*25+'%'}>${compact(Math.round(scale.high-(scale.high-scale.low)*i/4))}</span>`)}</div>
      <svg viewBox="0 0 1000 240" preserveAspectRatio="none">
        ${rows.map(grid)}
        ${plot(score,'pt-line')}
        ${plot(rank,'rank-line')}
      </svg>
      <div class="y-right">${rows.map(i=>html`<span style=${'top:'+i*25+'%'}>${Math.round(scale.best+(scale.worst-scale.best)*i/4)}</span>`)}</div>
      <div class="x-axis">${ticks.map(t=>html`<span style=${'left:'+percent((t-start)/(end-start))}>${monthDay(t)}</span>`)}</div>
    </div></div>`;
}

export function columns(series,label,format=number){
  if(!series.length)return empty('暂无可用统计');
  const max=Math.max(1,...series.map(s=>s.value));
  const pick=Math.max(1,Math.ceil(series.length/6));
  return html`<div aria-label=${label} class="columns">
    <span class="limit">${format(max)}</span>
    <div class="bars">${series.map((r,i)=>html`<div class="bar" title=${r.label+' · '+format(r.value)}>
      <div style=${'height:'+Math.max(0,r.value/max*100)+'%'}></div>
      ${i%pick===0?html`<small>${r.label}</small>`:nothing}
    </div>`)}</div></div>`;
}
export function progressRows(items,format=number){
  const max=Math.max(1,...items.map(v=>v.y));
  return html`<div class="compare-bars">${items.map(({name,y,link})=>html`<div class="compare-row">
    <span>${link?html`<a href=${link}>${name}</a>`:name}</span>
    <em><i style=${'width:'+y/max*100+'%'}></i></em>
    <b>${format(y)}</b></div>`)}</div>`;
}
