import html2canvas from 'html2canvas-pro';
import {paintArt,paintCredit,prepareBackdrop} from './png-art.js';
import {decodeImage} from './rank-art.js';

const edge=18,footer=49;
export function exportSize(width,height,touch){
  const w=Math.ceil(width)+edge*2,h=Math.ceil(height)+edge*2+footer;
  if(!(width>0&&height>0&&Number.isFinite(w+h)))throw Error('导出区域尺寸无效');
  const pixels=touch?14500000:34000000;
  return {w,h,scale:Math.min(3,15360/h,3800/w,Math.sqrt(pixels/(w*h)))};
}
// Widen only the export if a single column would shrink hundreds of portraits
// into an unreadable strip at the browser's maximum canvas height.
export function sampleLayout(width,count){
  if(count<=54)return {width};
  const columns=Math.min(4,Math.max(2,Math.ceil(count/130),Math.floor(width/360)));
  return {width:Math.max(width,Math.min(1184,columns*360)),columns};
}
function mountExport(article,width,expanded){
  const holder=document.createElement(expanded?'iframe':'div');
  holder.inert=true;
  Object.assign(holder.style,{position:'fixed',inset:'0',overflow:'hidden',zIndex:'-999',pointerEvents:'none',border:'0'});
  if(expanded){
    // Give wide sample sheets an actual desktop viewport so the banner and
    // panels use the site's own media queries, including the mobile cutoffs.
    holder.width=Math.ceil(width/.91);
    holder.height=innerHeight;
  }
  document.body.append(holder);
  try{
    if(!expanded)holder.append(article);
    else{
      const doc=holder.contentDocument;
      doc.documentElement.lang=document.documentElement.lang;
      doc.documentElement.toggleAttribute('data-christmas',document.documentElement.hasAttribute('data-christmas'));
      if(document.documentElement.dataset.theme)doc.documentElement.dataset.theme=document.documentElement.dataset.theme;
      const styles=doc.createElement('style');
      styles.textContent=[...document.styleSheets].filter(sheet=>sheet.href&&new URL(sheet.href).origin===location.origin)
        .flatMap(sheet=>Array.from(sheet.cssRules,rule=>rule.cssText)).join('\n');
      doc.head.append(styles);
      doc.body.style.overflow='hidden';
      doc.body.append(article);
    }
    return holder;
  }catch(error){holder.remove();throw error}
}
function layout(source) {
  const article=source.cloneNode(true);
  article.removeAttribute('id');
  article.classList.add('export-mode');
  const samples=article.querySelector('.samples');
  const original=source.getBoundingClientRect().width;
  const {width,columns}=sampleLayout(original,samples?.childElementCount||0);
  article.style.width=width+'px';
  if(columns)samples.style.gridTemplateColumns='repeat('+columns+', minmax(0,1fr))';
  article.style.margin='0';
  const selects=article.querySelectorAll('select');
  source.querySelectorAll('select').forEach((s,i)=>{
    const text=document.createElement('span');
    text.textContent=s.selectedOptions[0]?.textContent||'';
    selects[i].closest('.picker')?.replaceWith(text);
  });
  for(const el of article.querySelectorAll('[data-omit],details:not([open]) > :not(summary)'))el.remove();
  for(const el of article.querySelectorAll('.rank-art')){
    el.replaceChildren();
    el.classList.add('painted');
  }
  for(const img of article.querySelectorAll('img'))img.loading='eager';
  return {article,holder:mountExport(article,width,width>original)};
}
async function prepareImage(img){
  const portrait=img.classList.contains('face-atlas');
  try{
    await decodeImage(img);
    if(portrait)img.classList.add('ready');
  }catch(err){
    if(!portrait)throw err;
    // A missing portrait must not obscure the name or the score.
    img.closest('.standing')?.querySelector('.rank-art')?.remove();
    img.parentElement.querySelector('.name-mask')?.remove();
    img.remove();
  }
}
async function decoration(url){
  if(!url)return null;
  const img=new Image();
  img.src=url;
  // A failed ornament should never prevent a report from being saved.
  try{await decodeImage(img);return img}catch{return null}
}
async function snapshot(article,holiday){
  const imgs=[...article.querySelectorAll('img')];
  const [hat,logo]=await Promise.all([
    decoration(holiday?.hat),decoration(holiday?.logo),
    article.ownerDocument.fonts.ready,...imgs.map(prepareImage)
  ]);
  await prepareBackdrop(article);
  const {width,height}=article.getBoundingClientRect();
  const {w,h,scale}=exportSize(width,height,navigator.maxTouchPoints>0||matchMedia('(pointer:coarse)').matches);
  const root=getComputedStyle(document.documentElement);
  // WebKit often skips nested images when rendering an SVG foreignObject.
  // Render HTML directly into the final bitmap, with room for the footer.
  const canvas=await html2canvas(article,{
    backgroundColor:root.backgroundColor,logging:false,scale,x:-edge,y:-edge,
    width:w,height:h,scrollX:0,scrollY:0,imageSmoothingQuality:'high',
    ignoreElements:el=>el.id==='app'||el.id==='notices',
    onclone:(_,copy)=>{
      for(const n of copy.querySelectorAll('.rank-art,.rank-frame,.rank-art~.place,.rank-art~.score,.face-atlas,.name-mask,.portrait-cap,.plot svg'))
        n.style.visibility='hidden';
    }
  });
  try{
    const ctx=canvas.getContext('2d');
    if(!ctx)throw Error('绘图空间不足');
    ctx.setTransform(scale,0,0,scale,edge*scale,edge*scale);
    ctx.imageSmoothingQuality='high';
    await paintArt(ctx,article,hat);
    ctx.setTransform(scale,0,0,scale,0,0);
    if(logo)ctx.drawImage(logo,edge,h-edge-37,37,37);
    paintCredit(ctx,root,w-edge,h-edge,w-2*edge-(logo?44:0));
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
    if(!blob)throw Error('导出尺寸超出浏览器支持范围');
    return blob;
  }finally{canvas.width=canvas.height=0}
}

export async function downloadPNG(node,name,holiday){
  if(!node)throw Error('没有导出区域');
  const {article,holder}=layout(node);
  try{
    const blob=await snapshot(article,holiday);
    const a=document.createElement('a');
    const url=URL.createObjectURL(blob);
    a.href=url;a.download='DaveBot-'+name.replace(/[\\/:*?"<>|]+/g,'-')+'.png';a.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  }finally{holder.remove()}
}
