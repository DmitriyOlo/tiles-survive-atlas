const storage=new Map();
function embedded(key){
 let cached=storage.get(key);if(cached)return cached;
 const asset=document.getElementById('payload-'+key);
 if(!asset)throw new Error('В файле нет данных для '+key);
 const chunk=atob(asset.textContent.trim()),u8=new Uint8Array(chunk.length);
 for(let i=0;i<chunk.length;i++)u8[i]=chunk.charCodeAt(i);
 const blob=new Blob([u8],{type:asset.dataset.mime});
 const uri=URL.createObjectURL(blob);
 storage.set(key,uri);
 asset.textContent='';
 return uri
}
const proofKeys=new Map(JSON.parse(document.getElementById('review-ui').content.getElementById('data').textContent).map((r,i)=>[[r[0],r[8],r[9],r[10]].join(':'),i]));
const sheetKey=p=>'proof/'+Math.floor(p/64)+'.webp';
function showEvidence(ctx,p,img,w,h){
 const j=p%64;
 ctx.drawImage(img,j%4*512,Math.floor(j/4)*88,w,h,0,0,ctx.canvas.width,ctx.canvas.height);
}
function packedPhoto(path){
 let k=path.match(/(?:mini|mid|maps)\/(\d+)\.jpg$/);
 return k?embedded((path.includes('mini/')?'mini/'+k[1]+'.jpg':'states/'+k[1]+'.webp')):embedded(path)
}
function downloadPacked(e,file){
 e.preventDefault();const a=document.createElement('a');
 a.href=embedded(file);a.download=file.split('/').at(-1);a.click()
}
for(let a of document.querySelectorAll('#files a[download]')){
 a.onclick=e=>downloadPacked(e,a.getAttribute('href'))
}
