// Invented shops and products for the C1 signs. Everything is drawn twice: once in colour and
// once as light (white = lamp on, black = unlit), so the game can switch the signs on at night.
// Runs in a browser page; tools/signs/atlas.mjs turns the two canvases into the texture.
export const SIZE=2048
/** x, y, w, h of every design: 16 tall, 12 billboards, 16 long. */
export const TILES=[...Array.from({length:16},(_,i)=>[i*128,0,128,768]),...Array.from({length:12},(_,i)=>[i%4*512,768+(i>>2)*256,512,256]),...Array.from({length:16},(_,i)=>[i%4*512,1536+(i>>2)*128,512,128])]
const G='"Noto Sans JP"',M='"Yu Mincho"',R='"BIZ UDPGothic"'
export function draw(canvas,light){
 const a=canvas.getContext('2d'),b=light.getContext('2d'),both=f=>{f(a,0);f(b,1)},grey=e=>{const v=Math.round(e*255);return `rgb(${v},${v},${v})`}
 both(c=>{c.fillStyle='#000';c.fillRect(0,0,SIZE,SIZE)})
 const tile=(i,f)=>{const [x,y,w,h]=TILES[i];both(c=>{c.save();c.beginPath();c.rect(x,y,w,h);c.clip();c.translate(x,y)});f(w,h);both(c=>c.restore())}
 // e: how much light the painted area gives off
 const rect=(x,y,w,h,color,e=0,r=0)=>both((c,k)=>{c.fillStyle=k?grey(e):color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()})
 const path=(f,color,e,width=0,halo=0)=>both((c,k)=>{c.save();const v=k?grey(e):color;if(halo){c.shadowColor=v;c.shadowBlur=halo}c.beginPath();f(c);if(width){c.lineWidth=width;c.lineJoin=c.lineCap='round';c.strokeStyle=v;c.stroke()}else{c.fillStyle=v;c.fill()}c.restore()})
 const disc=(x,y,r,color,e,width=0,halo=0)=>path(c=>c.arc(x,y,r,0,7),color,e,width,halo)
 /** Text fitted into a box; `stroke` draws outlines only. */
 const text=(s,x,y,size,color,e,{font=G,weight=900,max=0,stroke=0,halo=0,slant=0}={})=>both((c,k)=>{
  c.save();c.translate(x,y);if(slant)c.transform(1,0,-slant,1,0,0);c.font=`${weight} ${size}px ${font}`;c.textAlign='center';c.textBaseline='middle';const w=c.measureText(s).width;if(max&&w>max)c.scale(max/w,1)
  const v=k?grey(e):color;if(halo){c.shadowColor=v;c.shadowBlur=halo}if(stroke){c.lineWidth=stroke;c.lineJoin='round';c.strokeStyle=v;c.strokeText(s,0,size*.05)}else{c.fillStyle=v;c.fillText(s,0,size*.05)}c.restore()})
 const column=(s,x,y0,y1,size,color,e,o={})=>{const l=[...s],step=(y1-y0)/l.length;l.forEach((t,i)=>{
  if(t==='ー'){both(c=>{c.save();c.translate(x,y0+step*(i+.5));c.rotate(Math.PI/2)});text(t,0,0,size,color,e,o);both(c=>c.restore())}else text(t,x,y0+step*(i+.5),size,color,e,o)})}
 // Glass tube: soft halo, coloured tube, bright core.
 const PALE={'#ff2f8e':'#ffc4e0','#20d8ff':'#cff7ff','#ffb020':'#fff0c4','#ff3a2c':'#ffd0c4','#35f08a':'#d4ffe6','#f4f7ff':'#ffffff','#b06bff':'#ecdcff'}
 const tube=(f,color,width=6)=>{path(f,color,.55,width*1.5,width*3.2);path(f,color,1,width);path(f,PALE[color],1,width*.38)}
 const neon=(s,x,y,size,color,o={})=>{o={font:R,weight:700,...o};text(s,x,y,size,color,.55,{...o,stroke:size*.1,halo:size*.34});text(s,x,y,size,color,1,{...o,stroke:size*.07});text(s,x,y,size,PALE[color],1,{...o,stroke:size*.022})}
 const neonColumn=(s,x,y0,y1,size,color,o={})=>{const l=[...s],step=(y1-y0)/l.length;l.forEach((t,i)=>{const y=y0+step*(i+.5);if(t==='ー'){both(c=>{c.save();c.translate(x,y);c.rotate(Math.PI/2)});neon(t,0,0,size,color,o);both(c=>c.restore())}else neon(t,x,y,size,color,o)})}
 const board=(w,h,color,e,rim='#22262b')=>{rect(0,0,w,h,rim);rect(5,5,w-10,h-10,color,e,3)}
 const night=(w,h)=>{rect(0,0,w,h,'#15171c');rect(4,4,w-8,h-8,'#0c0e13',.0,3)}
 const moon=(x,y,r,color,e,back,eb)=>{disc(x,y,r,color,e);disc(x+r*.42,y-r*.16,r*.84,back,eb)}
 // ---- tall signs --------------------------------------------------------------------------------
 const lit=(i,bg,e,head,name,ink,headBg,headInk,o={})=>tile(i,(w,h)=>{board(w,h,bg,e);rect(5,5,w-10,118,headBg,.75,3);const q=[...head];q.length>2?(text(q.slice(0,2).join(''),w/2,40,46,headInk,.9,{max:w-26}),text(q.slice(2).join(''),w/2,90,46,headInk,.9,{max:w-26})):text(head,w/2,64,54,headInk,.9,{max:w-24});column(name,w/2,138,h-18,Math.min(100,(h-160)/[...name].length*.94),ink,o.ink??.05,o)})
 lit(0,'#f6f3ea',.9,'居酒屋','月乃灯','#1b1a18','#c81e22','#fff6e6',{font:M,weight:800})
 lit(1,'#ffd21f',.95,'麺処','汐風亭','#c1121c','#c1121c','#ffe98a')
 tile(2,(w,h)=>{night(w,h);tube(c=>c.roundRect(14,14,w-28,h-28,18),'#20d8ff',6);neonColumn('カラオケ',w/2,46,470,82,'#ff2f8e');neon('夜',w/2,548,76,'#ffb020');neon('星',w/2,632,76,'#ffb020');neon('館',w/2,712,64,'#ffb020')})
 lit(3,'#f3efe2',.85,'純喫茶','ミモザ坂','#5a2c16','#5a2c16','#ffe3b0',{font:M,weight:800})
 lit(4,'#ffffff',.95,'くすり','みなと星','#0b7c43','#0b9a52','#ffffff')
 tile(5,(w,h)=>{night(w,h);tube(c=>c.roundRect(14,14,w-28,h-28,10),'#ff3a2c',6);neonColumn('焼肉',w/2,34,290,100,'#ff3a2c');neonColumn('炎の環',w/2,312,h-40,92,'#ffb020',{font:M,weight:800})})
 lit(6,'#14418f',.5,'寿司','波千鳥','#ffffff','#f4f4ee','#14418f',{font:M,weight:800,ink:1})
 // Stacked tenants: one small panel per floor.
 const tenants=(i,list)=>tile(i,(w,h)=>{rect(0,0,w,h,'#2a2d31');const k=h/list.length;list.forEach(([f,s,bg,ink],n)=>{rect(5,n*k+4,w-10,k-8,bg,.88,3);text(f,24,n*k+20,20,ink,.1,{font:R,weight:700});const l=[...s];if(l.length>3){text(l.slice(0,Math.ceil(l.length/2)).join(''),w/2,n*k+k*.44,34,ink,.1,{max:w-22});text(l.slice(Math.ceil(l.length/2)).join(''),w/2,n*k+k*.76,34,ink,.1,{max:w-22})}else text(s,w/2,n*k+k*.58,46,ink,.1,{max:w-22})})})
 tenants(7,[['8F','ほしぞら歯科','#ffffff','#1673b8'],['7F','整体','#e7f6e4','#1d7a3a'],['6F','囲碁ひだまり','#fff3cf','#7a3b10'],['5F','英会話','#1f4fa8','#ffffff'],['4F','個室酒蔵','#9d1b1b','#ffeec2'],['3F','占いの塔','#4d2a86','#ffe6ff'],['2F','喫茶','#f8efdc','#5a2c16']])
 tenants(8,[['7F','サウナ','#ffdf3a','#b3161c'],['6F','雀荘とら','#0d6b3c','#ffffff'],['5F','美容室','#ffe2ec','#b52468'],['4F','串かつ','#d3251f','#fff3d2'],['3F','ダーツ','#14181f','#4fe6ff'],['2F','古書七灯','#f3ecd8','#39281a'],['1F','おにぎり','#ffffff','#1b1b1b']])
 tile(9,(w,h)=>{night(w,h);neon('BAR',w/2,70,52,'#20d8ff',{max:w-34});tube(c=>{c.moveTo(34,130);c.lineTo(94,130);c.lineTo(64,172);c.closePath();c.moveTo(64,172);c.lineTo(64,210);c.moveTo(44,212);c.lineTo(84,212)},'#35f08a',5);neonColumn('蒼い雨',w/2,250,h-34,100,'#20d8ff',{font:M,weight:800})})
 lit(10,'#d9261c',.7,'串焼','鳥ぼんぼり','#fff4d8','#1a1512','#ffd76a',{ink:1})
 lit(11,'#ffffff',.95,'質屋','まるふく','#b01218','#b01218','#ffffff')
 tile(12,(w,h)=>{board(w,h,'#12366f',.35);rect(5,5,w-10,120,'#f2f5fa',.95,3);moon(w/2,66,42,'#e8b22c',.9,'#f2f5fa',.95);column('ホテル湾月',w/2,146,h-20,92,'#ffffff',1)})
 tile(13,(w,h)=>{night(w,h);tube(c=>{c.moveTo(20,120);c.quadraticCurveTo(64,30,108,120)},'#ffb020',6);tube(c=>{for(const x of [44,64,84]){c.moveTo(x,64);c.quadraticCurveTo(x-10,48,x,34);c.quadraticCurveTo(x+8,24,x,14)}},'#ff3a2c',4);neonColumn('湯けむり座',w/2,140,h-30,94,'#ff2f8e')})
 lit(14,'#0f6d6a',.55,'珈琲','夜汽車','#fff6da','#fff6da','#0f6d6a',{font:M,weight:800,ink:1})
 tile(15,(w,h)=>{board(w,h,'#ffd400',.95);rect(5,5,w-10,150,'#1451b5',.7,3);text('P',w/2,80,128,'#ffffff',1);column('空きあり',w/2,172,560,82,'#121212',.05);rect(5,580,w-10,h-585,'#16181c',.05,3);text('24',w/2,630,72,'#ff5a36',1,{font:R,weight:700});text('時間',w/2,706,46,'#ff5a36',1)})
 // ---- billboards --------------------------------------------------------------------------------
 tile(16,(w,h)=>{rect(0,0,w,h,'#b3121a',.55);for(let i=0;i<22;i++)path(c=>{const t=i/22*Math.PI*2;c.moveTo(120,150);c.arc(120,150,420,t,t+.14);c.closePath()},'#d8302c',.72);disc(120,150,74,'#ffe9a8',1);rect(78,98,74,104,'#f5a81c',1,8);rect(78,84,74,30,'#fffdf4',1,14);path(c=>c.roundRect(150,118,26,58,12),'#fffdf4',1,10);text('夜明ビール',346,104,62,'#ffffff',1,{max:310});text('一日の終わりに、最初の一杯。',346,178,24,'#ffe9a8',.95,{max:300,weight:700})})
 tile(17,(w,h)=>{night(w,h);tube(c=>c.roundRect(14,14,w-28,h-28,24),'#ff2f8e',7);neon('銀河座',w/2,100,104,'#20d8ff',{max:420});neon('CINEMA  ★  GINGAZA',w/2,196,38,'#ffb020',{max:420,weight:700})})
 tile(18,(w,h)=>{rect(0,0,w,h,'#f4f6f8',.92);rect(0,188,w,68,'#0f4fa8',.6);disc(106,98,70,'#15181c',.03);disc(106,98,40,'#cfd5da',.8);for(let i=0;i<5;i++)path(c=>{const t=i*1.2566;c.moveTo(106,98);c.lineTo(106+Math.cos(t)*38,98+Math.sin(t)*38)},'#15181c',.03,9);text('北辰タイヤ',340,98,66,'#0f2f66',.05,{max:300});text('雨の湾岸も、まっすぐ。',w/2,222,34,'#ffffff',1,{max:460})})
 tile(19,(w,h)=>{rect(0,0,w,h,'#0a1430',.12);both((c,k)=>{const g=c.createLinearGradient(0,0,w,0);if(k){g.addColorStop(0,'#555');g.addColorStop(1,'#aaa')}else{g.addColorStop(0,'#2a1b78');g.addColorStop(.6,'#8f2f9c');g.addColorStop(1,'#ff7a5c')}c.fillStyle=g;c.fillRect(0,0,w,h)});path(c=>{c.moveTo(36,196);c.lineTo(92,188);c.quadraticCurveTo(170,140,250,138);c.quadraticCurveTo(330,138,392,172);c.lineTo(470,186);c.lineTo(478,208);c.lineTo(36,210);c.closePath()},'#120a1e',.02);for(const x of [124,394])disc(x,208,26,'#120a1e',.02),disc(x,208,15,'#ffb27a',.9);path(c=>{c.moveTo(440,186);c.lineTo(474,190)},'#fff8e0',1,6,10);text('AKARI',w/2,66,92,'#ffffff',1,{slant:.22,max:400});text('TOKYO NIGHT RACING',w/2,118,26,'#ffe3d0',1,{slant:.22,weight:700})})
 tile(20,(w,h)=>{rect(0,0,w,h,'#ffcf1a',.95);text('カニづくし',338,92,74,'#c4161c',.05,{max:310});text('北のかに道場 潮騒',338,182,36,'#1a1a1a',.05,{max:306});path(c=>c.ellipse(84,140,52,36,0,0,7),'#d8231d',.35);for(const s of [-1,1]){path(c=>{c.moveTo(84+s*40,118);c.quadraticCurveTo(84+s*78,88,84+s*52,58)},'#d8231d',.35,12);disc(84+s*46,50,15,'#d8231d',.35);for(let i=0;i<3;i++)path(c=>{c.moveTo(84+s*40,142+i*12);c.lineTo(84+s*72,154+i*18)},'#d8231d',.35,8);disc(84+s*16,112,6,'#fff',.9)}})
 tile(21,(w,h)=>{night(w,h);neon('夜光時計',w/2+70,104,74,'#35f08a',{max:310});neon('YAKO WATCH',w/2+70,190,38,'#f4f7ff',{max:300,weight:700});tube(c=>c.arc(88,128,58,0,7),'#35f08a',7);tube(c=>{c.moveTo(88,128);c.lineTo(88,90);c.moveTo(88,128);c.lineTo(116,140)},'#ffb020',6)})
 tile(22,(w,h)=>{rect(0,0,w,h,'#0b7c6e',.6);disc(430,60,120,'#14a08c',.8);moon(86,98,52,'#fff2bd',1,'#0b7c6e',.6);text('月見だんご',310,90,74,'#ffffff',1,{max:340});text('つきよ堂',300,180,52,'#fff2bd',1,{font:M,weight:800})})
 tile(23,(w,h)=>{rect(0,0,w,h,'#eef2f6',.92);rect(0,0,150,h,'#e4572e',.7);both((c)=>{});path(c=>c.roundRect(28,86,94,74,10),'#ffffff',.95);disc(75,123,26,'#1c2b3a',.05);disc(75,123,13,'#7fd6ff',.9);text('流星カメラ',326,98,66,'#1c2b3a',.05,{max:320});text('買取・修理・現像',326,178,36,'#e4572e',.3,{max:300})})
 tile(24,(w,h)=>{night(w,h);neon('ダンスホール',w/2,70,62,'#ffb020',{max:420});neon('真珠星',w/2,166,110,'#ff2f8e',{font:M,weight:800,max:420});tube(c=>{c.moveTo(24,232);c.lineTo(w-24,232)},'#20d8ff',6)})
 tile(25,(w,h)=>{rect(0,0,w,h,'#ffffff',.95);rect(0,0,w,86,'#d6001c',.65);text('でんき 灯台',w/2,44,62,'#ffffff',1,{max:430});text('テレビ・冷蔵庫・ラジオ',w/2,132,38,'#1a1a1a',.05,{max:440});rect(60,172,392,58,'#ffd400',.95,29);text('3F〜8F　毎日夜10時まで',w/2,202,30,'#1a1a1a',.05,{max:360})})
 tile(26,(w,h)=>{rect(0,0,w,h,'#101a3c',.2);for(let i=0;i<46;i++)disc((i*97)%w,(i*i*31)%150,1+i%3*.7,'#dfe8ff',1);text('星降サイダー',w/2,82,76,'#8ff0ff',1,{max:440});rect(0,170,w,86,'#1e8fd0',.75);text('しゅわっと、夜空。',w/2,212,42,'#ffffff',1,{max:420})})
 tile(27,(w,h)=>{rect(0,0,w,h,'#1a1a1d',.02);rect(8,8,w-16,h-16,'#17181c',.04);text('潮路不動産',w/2,96,84,'#ffffff',1,{max:440});text('SHIOJI  ESTATE',w/2,186,36,'#e8c766',1,{weight:700,max:380})})
 // ---- long signs --------------------------------------------------------------------------------
 const long=(i,bg,e,s,ink,o={})=>tile(i,(w,h)=>{board(w,h,bg,e);text(s,w/2,h/2,o.size??74,ink,o.ink??.05,{max:w-44,...o})}),tubeLine=(i,s,color,rim)=>tile(i,(w,h)=>{night(w,h);tube(c=>c.roundRect(12,12,w-24,h-24,16),rim,5);neon(s,w/2,h/2,62,color,{max:w-76})})
 long(28,'#c81e22',.65,'大衆酒場 月乃灯','#fff3d0',{ink:1});long(29,'#ffd21f',.95,'中華そば 汐風亭','#b3161c');tubeLine(30,'カラオケ夜星館','#ff2f8e','#20d8ff');long(31,'#ffffff',.95,'みなと星薬局','#0b8a49')
 long(32,'#0f5fb8',.7,'コインランドリー 泡','#ffffff',{ink:1});long(33,'#f5efdf',.88,'パンと珈琲 夜汽車','#5a2c16',{font:M,weight:800});tubeLine(34,'スナック かもめ','#ffb020','#ff2f8e');long(35,'#1a1512',.05,'炭火焼肉 炎の環','#ff6a3c',{ink:1})
 long(36,'#12703c',.65,'八百屋 まちなか','#ffffff',{ink:1});long(37,'#ffffff',.95,'ほしぞら歯科','#1673b8');tubeLine(38,'BILLIARDS 九番','#35f08a','#f4f7ff');long(39,'#14418f',.6,'廻る寿司 波千鳥','#ffffff',{ink:1})
 long(40,'#f26a1b',.75,'お弁当 ひなた','#ffffff',{ink:1});long(41,'#2c2f35',.04,'潮路ビルヂング','#f2f2ee',{ink:1,font:M,weight:800});tubeLine(42,'ゲーム 銀河座','#20d8ff','#b06bff');long(43,'#ffe2ec',.9,'美容室 つむぎ','#b52468')
}
