import winterCap from './art/christmas-hat.webp';
import winterLogo from './art/christmas-dave.webp';
import {html,svg,nothing,render} from 'lit-html';
import {unsafeSVG} from 'lit-html/directives/unsafe-svg.js';
import {
  ArrowUpRight, ArrowLeft, ArrowRight, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Check,
  Moon, Sun, SunMoon, Monitor, Search, X, ArrowDownWideNarrow, ArrowUpNarrowWide, Disc3, Music2, UsersRound,
  Trophy, ListFilter, BarChart3, Sparkles, Images, Archive, Info, LibraryBig, Share2, ImageDown, EyeOff,
  ChevronUp, Clock3, Medal, Star, ChartSpline, Mail, ListOrdered, AudioLines, Dot, CircleHelp,
  BookOpen, Gift, ArrowDownToLine, Link2, Mic2, Activity, TriangleAlert, RotateCcw, ArrowUp, Layers, History
} from 'lucide';
import {number,time,date,stamp,eventLink,year} from './model.js';
export {html,svg,nothing,render,number,time,date,stamp,eventLink,year};

const paths={ArrowUpRight,ArrowLeft,ArrowRight,CalendarDays,ChevronDown,ChevronLeft,ChevronRight,Check,
  Moon,Sun,SunMoon,Monitor,Search,X,ArrowDownWideNarrow,ArrowUpNarrowWide,Disc3,Music2,UsersRound,
  Trophy,ListFilter,BarChart3,Sparkles,Images,Archive,Info,LibraryBig,Share2,ImageDown,EyeOff,ChevronUp,
  Clock3,Medal,Star,ChartSpline,Mail,ListOrdered,AudioLines,Dot,CircleHelp,BookOpen,Gift,ArrowDownToLine,Link2,Mic2,Activity,TriangleAlert,RotateCcw,ArrowUp,Layers,History};
const icons=new Map();
export function icon(id,size=18) {
  // Only imported, bundled Lucide path constants are used as raw SVG.
  if(!icons.has(id))icons.set(id,unsafeSVG(paths[id].map(([tag,props])=>'<'+tag+' '+Object.entries(props).map(([k,v])=>k+'="'+v+'"').join(' ')+'/>').join('')));
  return svg`<svg aria-hidden="true" width=${size} height=${size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${icons.get(id)}</svg>`;
}


const cache=new Map();
export const file=path=>path?'/data/'+path:'';
export async function fetchJSON(url){
  const res=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer'});
  if(!res.ok || !res.headers.get('content-type')?.includes('json')) throw Error('档案暂时无法加载');
  return res.json();
}
export function get(path){
  if(!path)return Promise.resolve(null);
  if(!/^j\/[a-f0-9]{32}\.json$/.test(path))throw Error('文件路径不完整');
  if(!cache.has(path)){
    const pending=fetchJSON(file(path)).catch(e=>{cache.delete(path);throw e});
    if(cache.size>=10)cache.delete(cache.keys().next().value);
    cache.set(path,pending);
  }
  return cache.get(path);
}
export const param=k=>new URLSearchParams(location.search).get(k)||'';
export const klass=(on,yes='active')=>on?yes:'';
export const pic=(path,alt='',className='',priority=false)=>path?html`<img src=${file(path)} class=${className} alt=${alt}
   loading=${priority?'eager':'lazy'} fetchpriority=${priority?'high':'auto'} decoding="async">`:nothing;
export const attrName={cute:'可爱',happy:'快乐',pure:'纯真',cool:'帅气',mysterious:'神秘'};
export function attrs(db,e){
  return e.attr?html`<span class="attr" title=${attrName[e.attr]}>${pic(db.common.attrs[e.attr],attrName[e.attr])}</span>`:nothing;
}
export function cast(db,e,max=6){
  return html`<span class="cast" aria-label="活动角色">${e.chars.slice(0,max).map(id=>{
    const c=db.common.chars[id];
    return c?html`<span class="portrait" title=${c.name}>${pic(c.art,c.name)}</span>`:nothing;
  })}${e.chars.length>max?html`<span class="more-chars">+${e.chars.length-max}</span>`:nothing}</span>`;
}
export function period(e,short=false){
  return [date(e.start,!short),short?'':time(e.start),'–',date(e.end,year(e.start)!==year(e.end)),short?'':time(e.end)].filter(Boolean).join(' ');
}
let noticeTimer;
export function toast(text) {
  const el=document.getElementById('notices');
  clearTimeout(noticeTimer);
  el.textContent=text;
  el.classList.add('open');
  noticeTimer=setTimeout(()=>el.classList.remove('open'),2400);
}
export function button(name,label,act,extra='circle'){
  return html`<button class=${extra} type="button" aria-label=${label} title=${label} @click=${act}>${icon(name)}</button>`;
}
export function select(label,current,values,onChange,leading=null){
  return html`<label class="picker">${leading?icon(leading,16):nothing}
    <select aria-label=${label} @change=${e=>onChange(e.currentTarget.value)}>
      ${values.map(([value,text])=>html`<option value=${String(value)} ?selected=${String(value)===String(current)}>${text}</option>`)}
    </select>${icon('ChevronDown',14)}</label>`;
}
export function search(label,placeholder,value,action){
  return html`<label class="search">${icon('Search',18)}
    <input type="search" aria-label=${label} autocomplete="off" autocorrect="off" spellcheck="false"
      placeholder=${placeholder} .value=${value} @input=${e=>{if(!e.isComposing)action(e.currentTarget.value)}}
      @compositionend=${e=>action(e.currentTarget.value)}>
    ${value?button('X','清空搜索',e=>{const input=e.currentTarget.closest('label').querySelector('input');action('');input.focus()},'clear'):nothing}</label>`;
}
export const empty=(title,desc='',ico='Archive')=>html`<div class="empty">
  <div class="empty-icon">${icon(ico,28)}</div><strong>${title}</strong>${desc?html`<p>${desc}</p>`:nothing}</div>`;
export const title=(text,side=nothing)=>html`<div class="section-head"><h2>${text}</h2>${side}</div>`;
export function metric(label,value,small=''){
  return html`<div class="metric"><span>${label}</span><b>${value}</b>${small?html`<small>${small}</small>`:nothing}</div>`;
}
export function back(href,text){
  return html`<a class="back" href=${href}>${icon('ChevronLeft',16)}${text}</a>`;
}
async function share(){
  const url=location.href;
  try{
    if(navigator.share && matchMedia('(pointer: coarse)').matches){await navigator.share({title:document.title,url});return}
    await navigator.clipboard.writeText(url);
    toast('已复制分享链接');
  }catch(e){
    if(e.name!=='AbortError')prompt('复制分享链接',url);
  }
}
let exporting=false;
export function tools(name,selector='#capture',download=true){
  const run=async e=>{
    const btn=e.currentTarget;
    if(exporting)return toast('正在导出，请稍候…');
    exporting=btn.disabled=true;
    const node=document.querySelector(selector);
    btn.setAttribute('aria-busy','true');
    toast('正在生成高清长图…');
    try{
      const {downloadPNG}=await import('./png.js');
      const holiday=document.documentElement.hasAttribute('data-christmas');
      await downloadPNG(node,name,holiday?{hat:winterCap,logo:winterLogo}:null);
      toast('已导出 PNG');
    }catch(err){console.error(err);toast('长图生成失败，请稍后重试')}
    finally{exporting=btn.disabled=false;btn.removeAttribute('aria-busy')}
  };
  return html`<div class="tools omit" data-omit>
     ${button('Share2','分享链接',share)}
     ${download?button('ImageDown','导出高清 PNG',run):nothing}</div>`;
}
export function scopeName(db,s){
  return !s?.id?'活动总榜':s.char?db.common.chars[s.char]?.name||'角色章节':'终章';
}
export function eventFilters(db,state,update){
  const seasons=[...new Set(db.events.map(e=>year(e.start)))].map(y=>[y,y+' 年']);
  return html`${select('年份',state.season,[['','全部年份'],...seasons],v=>update('season',v))}
    ${select('组合',state.unit,[['','全部组合'],...Object.entries(db.common.units)],v=>update('unit',v))}
    ${select('活动类型',state.kind,[['','全部类型'],...Object.entries(db.common.types)],v=>update('kind',v))}`;
}
export function mount(draw){
  const target=document.querySelector('#page');
  const refresh=()=>render(draw(),target);
  refresh();
  return refresh;
}
