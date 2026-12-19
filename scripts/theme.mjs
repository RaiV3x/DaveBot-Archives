import {readFile} from 'node:fs/promises';
import {basename} from 'node:path';

// Compile our light-dark() literals to variables for older WebKit and canvas exports.
export function themeCSS(css,id){
  const colors=new Map();
  const source=css.replace(/light-dark\((#[0-9a-f]{3,8}|white),(#[0-9a-f]{3,8}|white)\)/gi,(s,light,dark)=>{
    if(!colors.has(s))colors.set(s,{key:'--'+id+'-'+colors.size,light,dark});
    return 'var('+colors.get(s).key+')';
  });
  if(source.includes('light-dark('))throw Error('双主题颜色必须为十六进制常量');
  const values=mode=>Array.from(colors.values(),c=>c.key+':'+c[mode]).join(';');
  return source+`\n:root{${values('light')}}:root[data-theme=dark]{${values('dark')}}@media(prefers-color-scheme:dark){:root:not([data-theme]){${values('dark')}}}`;
}
export const themePlugin={
  name:'archive-themes',
  setup(build){
    build.onLoad({filter:/\.css$/},async({path})=>({
      contents:themeCSS(await readFile(path,'utf8'),basename(path,'.css')),
      loader:'css'
    }));
  }
};
