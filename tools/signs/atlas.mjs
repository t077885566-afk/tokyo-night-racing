// Draws the sign texture: node tools/signs/atlas.mjs <out .webp> [preview .png]
// Colour plus light in alpha (alpha = 77 + 178 * light, never zero so that no colour is lost).
import {serve,launch} from '../browser/cdp.mjs'
import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
import {SIZE,TILES} from '../../src/c1/sign-tiles.js'
const sharp=createRequire(new URL('../c1/build.mjs',import.meta.url))('sharp'),[,,out,preview]=process.argv
const s=await serve(fileURLToPath(new URL('../..',import.meta.url))),b=await launch(null,{flags:['--headless=new']})
await b.send('Page.navigate',{url:s.url+'tools/signs/designs.js'});await b.until(`document.readyState==='complete'`)
const [a,l]=(await b.evaluate(`(async()=>{document.documentElement.lang='ja';const m=await import('${s.url}tools/signs/designs.js'),c=[0,1].map(()=>document.body.appendChild(Object.assign(document.createElement('canvas'),{width:${SIZE},height:${SIZE},lang:'ja'})));m.draw(...c);if(!document.fonts.check('40px "Noto Sans JP"'))throw Error('Noto Sans JP is missing');return c.map(x=>x.toDataURL('image/png').split(',')[1])})()`)).map(x=>Buffer.from(x,'base64'))
await b.close();s.close()
const light=await sharp(l).greyscale().raw().toBuffer(),colour=await sharp(a).removeAlpha().raw().toBuffer(),px=Buffer.alloc(SIZE*SIZE*4)
for(let i=0;i<SIZE*SIZE;i++){colour.copy(px,i*4,i*3,i*3+3);px[i*4+3]=77+Math.round(light[i]*178/255)}
const r=await sharp(px,{raw:{width:SIZE,height:SIZE,channels:4}}).webp({quality:88,alphaQuality:90,effort:6}).toFile(out);if(preview)await sharp(a).toFile(preview)
// Mean glowing colour of each design, for the light it throws on the wall.
const mean=TILES.map(([x,y,w,h])=>{const m=[0,0,0];let n=0;for(let q=y;q<y+h;q+=2)for(let p=x;p<x+w;p+=2){const i=q*SIZE+p,e=light[i]/255;for(let k=0;k<3;k++)m[k]+=(colour[i*3+k]/255)**2.2*e;n++}return m.map(v=>+(v/n).toFixed(3))})
console.log((r.size/1e3).toFixed(0)+' kB',JSON.stringify(mean));process.exit()
