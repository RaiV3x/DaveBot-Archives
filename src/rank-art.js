// Keep the dimensions and glyph positions in sync with DaveBot's live board.
// Split the crown from the tinted base. Never apply the dark filter to a card.
const sheets=new Map();
export function retryImage(img){
  const url=new URL(img.src);
  if(url.origin!==location.origin||url.searchParams.has('retry'))return false;
  url.searchParams.set('retry','1');
  img.src=url.href;
  return true;
}
export async function decodeImage(img){
  try{await img.decode()}
  catch(error){
    if(!retryImage(img))throw error;
    await img.decode();
  }
}
export async function atlas(url){
  if(!sheets.has(url)){
    const image=new Image();
    image.src=url;
    sheets.set(url,decodeImage(image).then(()=>{
      if(image.naturalWidth!==1560||image.naturalHeight!==1520)throw Error('榜单图集尺寸错误');
      return image;
    }).catch(e=>{sheets.delete(url);throw e}));
  }
  return sheets.get(url);
}
export function drawBase(ctx,sheet,rank,pt){
  ctx.clearRect(0,0,1560,160);
  ctx.drawImage(sheet,0,0,1560,160,0,0,1560,160);
  const i=rank-1;
  if(i>=3&&i<100)
    ctx.drawImage(sheet,i%12*128,160+Math.floor(i/12)*112,128,112,44,24,128,112);
  const edge=n=>432-Math.round(n*37.643428571);
  for(let n=0;n<pt.length;n++){
    const digit=Number(pt[pt.length-1-n]),start=edge(n+1),width=edge(n)-start;
    ctx.drawImage(sheet,digit%3*440+start,1168+Math.floor(digit/3)*88,width,88,1018+start,40,width,88);
  }
}
function drawCrown(ctx,sheet,rank){
  ctx.clearRect(0,0,128,112);
  ctx.drawImage(sheet,(rank-1)*128,160,128,112,0,0,128,112);
}
function canvas(name,w,h){
  const el=document.createElement('canvas');
  el.className=name;el.width=w;el.height=h;
  el.setAttribute('aria-hidden','true');
  return el;
}
function paint(el,sheet){
  const {place,points}=el.dataset;
  const base=canvas('rank-base',1560,160);
  drawBase(base.getContext('2d'),sheet,Number(place),points);
  el.append(base);
  if(place<=3){
    const badge=canvas('rank-crown',128,112);
    drawCrown(badge.getContext('2d'),sheet,Number(place));
    el.append(badge);
  }
  el.classList.add('painted');
}
function release(el){
  el.classList.remove('painted');
  for(const node of el.querySelectorAll('canvas')){
    node.width=node.height=0;
    node.remove();
  }
}
let observer;
const visible=new WeakSet();
// Use the accessible text layout until the sprites decode. A hundred full
// resolution row canvases would cost ~95 MiB on a phone, so keep only nearby rows.
export function watchArt(el){
  if(!el)return;
  if(!('IntersectionObserver' in window))return;
  observer??=new IntersectionObserver(entries=>{
    for(const {target,isIntersecting} of entries){
      if(!isIntersecting){
        visible.delete(target);
        release(target);
        continue;
      }
      visible.add(target);
      atlas(target.dataset.sheet).then(sheet=>{
        if(target.isConnected&&visible.has(target)&&!target.querySelector('canvas'))paint(target,sheet);
      }).catch(()=>release(target));
    }
  },{rootMargin:'500px 0px'});
  observer.observe(el);
}
