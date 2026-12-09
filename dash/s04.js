
(function(){


const PRESET={"261014 snap0036.jpg": [0.50558, 0.52232, 0.78634], "261014 snap0038.jpg": [0.51786, 0.52232, 0.78947], "261014 snap0040.jpg": [0.5692, 0.52083, 0.79574], "261014 snap0044.jpg": [0.51562, 0.52232, 0.80514], "261014 snap0046.jpg": [0.51339, 0.5253, 0.80201], "261014 snap0065.jpg": [0.49107, 0.55281, 0.89438], "261014 snap0067.jpg": [0.41853, 0.55205, 0.89589], "261014 snap0069.jpg": [0.4654, 0.55281, 0.89438], "261014 snap0073.jpg": [0.49554, 0.55205, 0.89589], "261014 snap0075.jpg": [0.50223, 0.54674, 0.90652], "261014 snap0094.jpg": [0.48549, 0.5558, 0.76284], "261014 snap0095.jpg": [0.53013, 0.5573, 0.76942], "261014 snap0097.jpg": [0.57589, 0.55283, 0.77224], "261014 snap0100.jpg": [0.50223, 0.55357, 0.78634], "261014 snap0101.jpg": [0.49665, 0.55432, 0.77538], "261014 snap0119.jpg": [0.49219, 0.55509, 0.88982], "261014 snap0121.jpg": [0.44531, 0.54902, 0.90197], "261014 snap0123.jpg": [0.47879, 0.55129, 0.89741], "261014 snap0125.jpg": [0.44085, 0.54826, 0.90349], "261014 snap0127.jpg": [0.50781, 0.5437, 0.9126]};
const $=id=>document.getElementById('cmp-'+id);
const KOV=()=>typeof LANG!=='undefined'&&LANG==='ko';
const POSES={en:['Front','Three-quarter','Side','Other side','Other three-quarter'],ko:['정면','사선','측면','반대 측면','반대 사선']};
const KINDS={en:['Fashion full-length','Fashion snap','Under full-length','Under snap'],ko:['패션 전신','패션 스냅','언더 전신','언더 스냅']};
const poses=new Proxy([],{get:(t,k)=>POSES[KOV()?'ko':'en'][k]});
const kinds=new Proxy([],{get:(t,k)=>{const a=KINDS[KOV()?'ko':'en'];return k==='forEach'?a.forEach.bind(a):a[k];}});
const emptySlot=()=>({asset:null,zoom:1,x:0,y:0});
/* 1.2.330: meas = her measurements under the name, logo = 'on' | 'off' | 'both' (both = save a Logo and a No logo card) */
const MEAS0=()=>({h:'',b:'',w:'',hp:'',s:'',hair:''});
let state={name:'',nameSize:80,showName:true,meas:MEAS0(),showMeas:true,logo:'on',logoAt:'bottom',nameAt:'photo',measStyle:'table',active:1,selected:0,groups:Array.from({length:4},()=>Array.from({length:5},emptySlot))};
let assets=[],history=[],busy=false,dirty=false,drag=null,wheelTimer=null,wheelPending=false;const canvas=$('canvas'),ctx=canvas.getContext('2d');
const SHOWN=()=>!document.getElementById('pane-cmp').hidden;
const clone=x=>JSON.parse(JSON.stringify(x));
const TW={};function twice(k,msg){const now=Date.now();if(TW[k]&&now-TW[k]<4000){TW[k]=0;return true;}TW[k]=now;toast(msg);return false;}
function toast(s){$('toast').textContent=s;$('toast').hidden=false;clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('toast').hidden=true,4500);$('status').textContent=s;}
function checkpoint(){history.push(clone(state));if(history.length>40)history.shift();$('undo').disabled=false;dirty=true;}
function undo(){if(!history.length)return;state=history.pop();$('undo').disabled=!history.length;dirty=true;render();}
async function task(message,fn){if(busy)return;busy=true;$('busy').hidden=false;$('busyText').textContent=message;await new Promise(r=>setTimeout(r,40));try{await fn();}catch(e){console.error(e);toast('Could not finish: '+e.message);}finally{busy=false;$('busy').hidden=true;}}
function setBusy(s){$('busyText').textContent=s;}
/* 1.2.330 (user, 7 Dec 2026: "I need it to fit on a A4 paper. let's have the details vertically on the far right of the design"):
   every card is A4 landscape (2828 x 2000 px, about 240 dpi on A4). With the logo, a white strip 200 px wide on the far right
   holds the agency's logo and details turned upright; the photos fill the rest. Snap: the big photo is half of the photo area,
   the four small ones in two rows beside it. Full-length: the five photos side by side. Without the logo the photos fill the page. */
/* user: "I want the Model name portion to take up less space" - the white band under the big photo is 250 px (was 330) */
const NAMEBAND=250,NAMEONLY=190,BOTBAND=150,STRIPW=200,GAP=12,OUT=170; /* user, 8 Dec: "make the all around border thicker" (120 -> 170 px, about 15 mm on A4) */
const MEASMID=(g,lg)=>!!(g%2&&state.logoAt==='mid'&&!lg&&state.nameAt==='below'&&state.showMeas&&measRows().length);
/* 1.2.330 (user, 7 Dec 2026, after printing: "there was too much spacing on the right side. adjust the images to make the comp card
   more full and leave just a little whitening around the borders. on the right side, I don't need that extra spacing"): a thin
   white margin (MARGIN px) all round the A4 page; the photos fill everything inside it. The strip for the logo is on both cards;
   the No logo card leaves it white, so the photos are the same size on both. */
const MARGIN=0; /* user, after trying a 44 px border: "let's go back to this version" - no outer border */
function geometry(g=state.active,lg=state.logo!=='off'){const W=2828,H=2000,M=MARGIN,IW=W-2*M,IH=H-2*M;let rects;
  /* 1.2.330 (user: "try moving the logo and information in the middle of the comp card to split the main photo and the rest of
     the photos"): logoAt 'mid' puts the strip between the big photo and the four small ones (kept on the No logo card too) */
  /* 1.2.330 (user, 8 Dec 2026: "Get rid of that middle space and bring down the agency name and information to align on the bottom
     with the Model name and measurements"): logoAt 'bottom' - no strip; the photos use the full width and a white band of the same
     height runs under the big photo (her name and measurements) and under the four small ones (MDI MODEL and the agency details) */
  /* user, 8 Dec 2026 (back to the card with the strip in the middle): logoAt 'strip' - the big photo on the left with a white band under
     it as tall as the strip is wide (user: "make sure the model name border size is the same as the agency name border size"), the
     white strip down the middle, the four small photos on the right at full height */
  /* user, 8 Dec: "create a thin border around each photo" - a thin white line (GAP px) round the page edge and between the photos */
  if(g%2&&state.logoAt==='strip'){const G=GAP,sw=STRIPW,pw=W-2*G-sw,bw=Math.round(pw/2),x0=G+bw+sw,sm=(pw-bw-G)/2,sh=(H-3*G)/2;
    return {w:W,h:H,m:0,ih:H,strip:[G+bw,0,sw,H],band:[G,H-sw,bw,sw],foot:null,rects:[[G,G,bw,H-sw-G],[x0,G,sm,sh],[x0+sm+G,G,sm,sh],[x0,2*G+sh,sm,sh],[x0+sm+G,2*G+sh,sm,sh]]};}
  const bot=!!(g%2&&state.logoAt==='bottom');
  const mid=g%2&&state.logoAt==='mid',sw=bot?0:200,pw=IW-sw; /* user: "for a no logo, I just want that space to be blank instead of changing the image size" - the strip is always there; on the No logo card it is left white */
  /* 1.2.330 (user: "have it separated from the main photo"): nameAt 'below' leaves a white band under the big photo for her name
     and measurements */
  /* 1.2.330 (user: "for the no logo, let's actually try moving the measurements to the middle of the page where the logo/information
     would normally be and adjust the size of the main photo + model name to fit accordingly"): on the No logo card with the strip in
     the middle, the measurements go upright in the strip and the band under the big photo holds only her name (a narrower band, so
     the big photo is taller) */
  const measMid=MEASMID(g,lg);
  const nb=bot?NAMEBAND:state.nameAt==='below'?(measMid?NAMEONLY:NAMEBAND):0;
  /* user, 8 Dec 2026: "I want the bottom space to be lower and for the rest of the design to be enlarged ... I also want a very thin
     spacing around each photo (like a border)": on the Bottom layout the white band is 190 px (was 250) so the photos are taller,
     and a thin white line (GAP px, about 1.3 mm on A4) runs round the page and between the photos */
  if(bot){/* user, 8 Dec 2026 (with a picture of the 250 px band card): "go back to this ratio, but I want the bottom portion to be lowered to fit
       inside that border space ... a thin layer of a border for each photo ... the overall design slightly enlarged": the photos keep that
       card's proportions (the photo block 2828 x 1750), a white border OUT px round the page and GAP px between the photos, and her name,
       the measurements and the agency sit in the white space between the photos and the bottom edge */
    const O=OUT,G=GAP,X=O,Y=O,AW=W-2*O,ph=H-2*O,AH=H-O,band=O, /* user: "an even border around the whole composite card that matches the bottom portion" - the same white border on all four sides; the name, measurements and agency sit inside the bottom one */bw=Math.round((AW-G)/2),x1=X+bw+G,sm=(AW-bw-G-G)/2,sh=(ph-G)/2;
    rects=[[X,Y,bw,ph],[x1,Y,sm,sh],[x1+sm+G,Y,sm,sh],[x1,Y+sh+G,sm,sh],[x1+sm+G,Y+sh+G,sm,sh]];return {w:W,h:H,m:O,ih:H-O,foot:[x1,Y+ph,AW-bw-G,band],strip:null,rects};}
  if(g%2){const bw=Math.round(pw/2),sm=(pw-bw)/2,o=mid?sw:0;const sh=bot?(IH-nb)/2:IH/2;rects=[[M,M,bw,IH-nb],[M+bw+o,M,sm,sh],[M+bw+o+sm,M,sm,sh],[M+bw+o,M+sh,sm,sh],[M+bw+o+sm,M+sh,sm,sh]];return {w:W,h:H,m:M,ih:IH,foot:bot?[M+bw,M+IH-nb,pw-bw,nb]:null,strip:sw?(mid?[M+bw,M,sw,IH]:[M+pw,M,sw,IH]):null,rects};}
  const cw=pw/5;rects=Array.from({length:5},(_,i)=>[M+i*cw,M,cw,IH]);
  return {w:W,h:H,m:M,ih:IH,strip:sw?[M+pw,M,sw,IH]:null,rects};}
function asset(id){return assets.find(a=>a.id===id);}
function selected(){return state.groups[state.active][state.selected];}
/* 1.2.330 (user, 7 Dec 2026: "why does the 02 (wedding photo) keep getting cut off on the top (white lining)"): a photo always
   covers its whole box - it is never drawn smaller than the box, and never moved so far that a white strip shows at an edge */
function transform(a,s,r,g){let crop=a.preset||((g%2)?[.5,.5,1]:[.5,.52,.84]); /* user, 8 Dec 2026: "the images are cut off from what the images originally looked like" - on the snap card a photo first shows whole, only trimmed as little as the box needs */let scale=Math.max(Math.max(r[3]/(a.h*crop[2]),r[2]/a.w)*s.zoom,r[3]/a.h,r[2]/a.w);let w=a.w*scale,h=a.h*scale;let x=r[0]+r[2]/2-w*crop[0]+s.x*r[2],y=r[1]+r[3]/2-h*crop[1]+s.y*r[3];x=Math.min(r[0],Math.max(r[0]+r[2]-w,x));y=Math.min(r[1],Math.max(r[1]+r[3]-h,y));return [x,y,w,h];}
function drawPhoto(c,img,a,s,r,g){const b=transform(a,s,r,g);c.save();c.beginPath();c.rect(...r);c.clip();c.drawImage(img,...b);c.restore();}
/* 1.2.330 (user, 7 Dec 2026: "I just need a space to put the model name, measurements" ... "I want this style for the comp card,
   but I want to input the information here"): the card keeps its look - her name in white on the big photo - and the
   measurements go under the name in the same white: HEIGHT 171cm  BUST 30  WAIST 24  HIP 35 / SHOES 240  HAIR D.BLONDE */
/* user, 8 Dec 2026: "Show me the shoes in mm" - a EU size (30-50) becomes Korean mm on the usual chart (36 = 230, each size +5 mm,
   so 37 = 235mm); a number already in mm (150+) gets "mm"; anything else is shown as typed */
function shoeMM(v){const n=parseFloat(String(v).replace(',','.'));if(!/^\d+([.,]5)?$/.test(v)||!isFinite(n))return v;if(n>=30&&n<=50)return Math.round(230+(n-36)*5)+'mm';if(n>=150&&n<=350)return n+'mm';return v;}
/* the side layout (Bottom): Bust / Waist / Hip grouped together (user: "the Bust/Waist/Hip need to be grouped together") */
function sideItems(){if(!state.showMeas)return[];const m=state.meas||{},t=v=>String(v||'').trim(),o=[];
  if(t(m.h))o.push(['HEIGHT',/^\d+([.,]\d+)?$/.test(t(m.h))?t(m.h)+'cm':t(m.h)]);
  const bwh=[['BUST',t(m.b)],['WAIST',t(m.w)],['HIP',t(m.hp)]].filter(x=>x[1]);const BW=window.__cmpBWH||'sizes'; /* chosen: SIZES 79 · 60 · 88 */if(bwh.length){if(BW==='each')o.push(['',bwh]);else if(BW==='letters')o.push(['',bwh.map(x=>[x[0][0],x[1]])]);else if(BW==='sizes')o.push(['SIZES',bwh.map(x=>x[1]).join(' · ')]);else if(BW==='dash')o.push(['B-W-H',bwh.map(x=>x[1]).join('-')]);else o.push([bwh.map(x=>x[0]).join(' / '),bwh.map(x=>x[1]).join(' / ')]);}
  if(t(m.s))o.push(['SHOES',shoeMM(t(m.s))]);if(t(m.hair))o.push(['HAIR',t(m.hair).toUpperCase()]);return o;}
/* user, 8 Dec 2026: "move the model name to the far left and have the measurements to the right of that. show me a few designs":
   in the band under the big photo, her name on the left and the measurements beside it, both centred on the band's middle line.
   Styles: table (label above value, thin lines between), stack (one per line, label then value), inline (one line, grey labels,
   thin lines between), lines (two lines) */
function drawSide(c,geo,R,k){const items=sideItems(),hasName=state.showName&&state.name.trim(),bandTop=R[1]+R[3],bandH=geo.m+geo.ih-bandTop,cy=bandTop+bandH/2,pad=R[2]*.045;
  let size=state.nameSize*.52*k,ms=Math.max(8,state.nameSize*.13)*k;{const cap=bandH*.45/.72;if(geo.foot){ms*=cap/size;size=cap;}else if(size>cap){ms*=cap/size;size=cap;}} /* user: "make the font bigger all around" - on the bordered card the name is sized to the border */LBL={ns:size,ms};let x=R[0]+pad;
  c.save();c.fillStyle='#000';c.shadowColor='transparent';c.textBaseline='alphabetic';c.textAlign='left';
  if(hasName){const n=state.name.trim();c.font=`700 ${size}px Arial, sans-serif`;const nw=c.measureText(n).width,lim=R[2]*.42;if(nw>lim){size*=lim/nw;c.font=`700 ${size}px Arial, sans-serif`;}const SPL=!!items.length; /* the bordered card always uses the one-row measurements */if(!SPL)c.fillText(n,x,cy+size*.36);x+=c.measureText(n).width+pad*1.1;}
  if(!items.length){c.restore();return;}const W=R[0]+R[2]-pad-x,ST='lines',muted='#7a7a7a',LF=f=>`700 ${f}px Arial, Helvetica, sans-serif`,VF=f=>`400 ${f}px Arial, Helvetica, sans-serif`;
  const sp=f=>{try{c.letterSpacing=(f*.12)+'px';}catch(e){}},nsp=()=>{try{c.letterSpacing='0px';}catch(e){}};
  if(ST==='stack'){let ls=ms*.6,vs=ms*.95,lh=vs*1.42;c.font=LF(ls);sp(ls);let lw=Math.max(...items.map(i=>c.measureText(i[0]).width));nsp();c.font=VF(vs);let vw=Math.max(...items.map(i=>c.measureText(i[1]).width));
    const tot=lw+ms*.8+vw;if(tot>W){const r=W/tot;ls*=r;vs*=r;lh*=r;lw*=r;vw*=r;}const top=cy-lh*(items.length-1)/2;
    items.forEach(([l,v],i)=>{const y=top+lh*i+vs*.36;c.font=LF(ls);sp(ls);c.fillStyle=muted;c.fillText(l,x,y);nsp();c.font=VF(vs);c.fillStyle='#000';c.fillText(v,x+lw+ms*.8,y);});}
  else if(ST==='inline'||ST==='divided'||ST==='lines'){let rows=ST==='lines'?[items.slice(0,2),items.slice(2)].filter(r=>r.length):[items];let f=ms*1.0;
    const seg=(l,v,x,y,f,draw)=>{let w=0;const one=(L,V,gap)=>{if(L){c.font=LF(f*.7);sp(f*.7);if(draw){c.fillStyle=muted;c.fillText(L,x+w,y);}w+=c.measureText(L).width+f*.3;nsp();}c.font=VF(f);if(draw){c.fillStyle='#000';c.fillText(V,x+w,y);}w+=c.measureText(V).width+gap;};
      if(Array.isArray(v)){if(l)one(l,'',0);v.forEach(([L,V],j)=>one(L,V,j<v.length-1?f*.75:0));}else one(l,v,0);return w;};
    const rw=(r,f)=>{let w=0;r.forEach(([l,v],i)=>{w+=seg(l,v,0,0,f,false)+(i<r.length-1?f*1.3:0);});return w;};
    const MODE=window.__cmpSideMode||'';if(MODE==='match')f=ms*.78;const mw=Math.max(...rows.map(r=>rw(r,f)));if(mw>W||MODE==='fill')f*=W/mw;if(window.__cmpSideScale)f*=window.__cmpSideScale;if(rows.length>1){f=geo.foot?bandH*.5/2.35:Math.min(f,bandH*.5/2.35);const room=R[2]-pad*2-(hasName?(c.font=`700 ${size}px Arial, sans-serif`,c.measureText(state.name.trim()).width):0)-pad*2.2,mw0=Math.max(...rows.map(r=>rw(r,f)));if(mw0>room)f*=room/mw0;} /* on the bordered card the two lines are sized to the border, as long as they fit beside her name */ /* the two lines fit inside the bottom border *//* user, 8 Dec 2026: "for the no logo, I want the measurements to fill up the space where the agency name and information would be":
       on the No logo card the measurements move under the four small photos (on one line when it fits) and her name is centred
       under the big photo */
    const FT=geo.foot,NL=!!FT; /* user, 8 Dec: agency moved to the top border, so both cards put the measurements under the four small photos */if(NL&&FT){rows=[items];f=Math.min(bandH*.36,FT[2]*.98/rw(items,1));} /* user: "increase the measurements size slightly to fit bottom bar border" */ /* user: "I want the measurements to be lined up in a row instead of stacked" */ /* user: "make the measurements font bigger" - two lines, as big as the border allows */
    const lh=f*(MODE==='match'?1.38:1.6),top=cy-lh*(rows.length-1)/2;
    /* user, 8 Dec: "have the model name and measurements divided in that space below (provide a divider) ... the measurements moved to
       the far right ... the model name centered in that new space": the measurements end at the band's right edge, a thin line
       before them, and her name centred in the space to the left of the line */
    {const mwF=Math.max(...rows.map(r=>rw(r,f))),xm=NL&&FT?FT[0]+(FT[2]-mwF)/2:R[0]+R[2]-pad-mwF,dvx=xm-pad*.9,dH=Math.max(lh*(rows.length-1)+f*.95,size*.72)*1.15;x=xm;
     if(!NL){c.save();c.fillStyle='#9a9a9a';c.fillRect(dvx-Math.max(1,size*.01),cy-dH/2,Math.max(2,size*.02),dH);c.restore();}
     if(hasName){const n=state.name.trim();c.font=`700 ${size}px Arial, sans-serif`;c.textAlign='center';c.fillStyle='#000';c.fillText(n,NL&&FT?R[0]+R[2]/2:(R[0]+dvx)/2,cy+size*.36);c.textAlign='left';}}
    rows.forEach((r,ri)=>{let xx=x;const y=top+lh*ri+f*.36;r.forEach(([l,v],i)=>{xx+=seg(l,v,xx,y,f,true);
      if(i<r.length-1){c.fillStyle=muted;c.globalAlpha=.6;c.fillRect(xx+f*.65-f*.025,y-f*.78,f*.05,f*.95);c.globalAlpha=1;xx+=f*1.3;}});});}
  else{let ls=ms*.62,vs=ms*1.12;const ws=()=>items.map(([l,v])=>{c.font=LF(ls);sp(ls);const a=c.measureText(l).width;nsp();c.font=VF(vs);return Math.max(a,c.measureText(v).width);});let w=ws(),g=ms*1.1,tot=w.reduce((a,b)=>a+b,0)+g*(items.length-1);
    if(tot>W){const r=W/tot;ls*=r;vs*=r;g*=r;w=ws();tot=w.reduce((a,b)=>a+b,0)+g*(items.length-1);}const h=ls*1.55+vs,top=cy-h/2;let xx=x;
    items.forEach(([l,v],i)=>{c.textAlign='left';c.font=LF(ls);sp(ls);c.fillStyle=muted;c.fillText(l,xx,top+ls);nsp();c.font=VF(vs);c.fillStyle='#000';c.fillText(v,xx,top+ls*1.55+vs*.86);xx+=w[i];
      if(i<items.length-1){c.fillStyle=muted;c.globalAlpha=.6;c.fillRect(xx+g/2-ms*.025,top,ms*.05,h);c.globalAlpha=1;xx+=g;}});}
  c.restore();}
function measRows(){if(!state.showMeas)return[];const m=state.meas||{},t=v=>String(v||'').trim();const a=[],b=[];
  if(t(m.h))a.push(['HEIGHT',/^\d+([.,]\d+)?$/.test(t(m.h))?t(m.h)+'cm':t(m.h)]);if(t(m.b))a.push(['BUST',t(m.b)]);if(t(m.w))a.push(['WAIST',t(m.w)]);if(t(m.hp))a.push(['HIP',t(m.hp)]);
  if(t(m.s))b.push(['SHOES',shoeMM(t(m.s))]);if(t(m.hair))b.push(['HAIR',t(m.hair).toUpperCase()]);return [a,b].filter(r=>r.length);}
function drawRow(c,row,cx,y,fs,maxW,div){const F=(w,f)=>`${w} ${f}px Arial, Helvetica, sans-serif`,gp=div?1.5:.9;const wOf=f=>{let w=0;for(const [k,[l,v]] of row.entries()){c.font=F(700,div?f*.78:f);w+=c.measureText(l).width+f*.3;c.font=F(400,f);w+=c.measureText(v).width+(k<row.length-1?f*gp:0);}return w;};
  let w=wOf(fs);if(w>maxW){fs*=maxW/w;w=wOf(fs);}let x=cx-w/2;c.textAlign='left';const col=c.fillStyle,muted=MUTED(col);
  for(const [k,[l,v]] of row.entries()){c.font=F(700,div?fs*.78:fs);if(div)c.fillStyle=muted;c.fillText(l,x,y);x+=c.measureText(l).width+fs*.3;c.fillStyle=col;c.font=F(400,fs);c.fillText(v,x,y);x+=c.measureText(v).width;
    if(k<row.length-1){if(div){c.save();c.shadowColor='transparent';c.fillStyle=muted;c.fillRect(x+fs*gp/2-fs*.03,y-fs*.78,fs*.06,fs*.9);c.restore();}x+=fs*gp;}}}
/* labels a shade lighter than the values: grey on the white band, soft white on the photo */
const MUTED=col=>String(col).toLowerCase()==='#000'||String(col)==='#000000'?'#7a7a7a':'rgba(255,255,255,.78)';
/* "table": the six measurements side by side, the label small above its value, thin lines between them */
function measItems(){return measRows().flat();}
function drawTable(c,items,cx,top,ms,W){const n=items.length;if(!n)return;const cw=W/n,ls=ms*.62,vs=ms*1.12,col=c.fillStyle,muted=MUTED(col);c.textAlign='center';
  items.forEach(([l,v],i)=>{const x=cx-W/2+cw*(i+.5);c.font=`700 ${ls}px Arial, Helvetica, sans-serif`;try{c.letterSpacing=(ls*.12)+'px';}catch(e){}c.fillStyle=muted;c.fillText(l,x,top+ls);try{c.letterSpacing='0px';}catch(e){}
    let f=vs;c.font=`400 ${f}px Arial, Helvetica, sans-serif`;const mw=cw*.9;if(c.measureText(v).width>mw){f*=mw/c.measureText(v).width;c.font=`400 ${f}px Arial, Helvetica, sans-serif`;}c.fillStyle=col;c.fillText(v,x,top+ls*1.55+vs);
    if(i<n-1){c.save();c.shadowColor='transparent';c.fillStyle=muted;c.globalAlpha=.6;c.fillRect(cx-W/2+cw*(i+1)-ms*.025,top+ls*.1,ms*.05,ls*1.55+vs*.95);c.restore();}});}
let LGNOW=null,LBL=null;
/* the measurements upright in the middle strip (read from the bottom up, like the agency details on the Logo card) - the table style
   (label above value) or the chosen style, sized to the strip */
function drawMeasMid(c,g){const geo=geometry(g,false),S=geo.strip;if(!S)return;const items=measItems();if(!items.length)return;
  c.save();c.fillStyle='#000';c.shadowColor='transparent';c.textBaseline='alphabetic';c.translate(S[0]+S[2]/2,S[1]+S[3]/2);c.rotate(-Math.PI/2);
  const L=S[3]*.86,T=S[2]*.74,ms=T/2.6;drawTable(c,items,0,-T/2,ms,L);c.restore();}
function drawLabel(c,g){LBL=null;if(!(g%2))return;if(state.logoAt==='strip'){const gb=geometry(g,true);if(gb.band){drawBand(c,gb);return;}}const LG=LGNOW!=null?LGNOW:state.logo!=='off',MM=MEASMID(g,LG);if(MM)drawMeasMid(c,g);const rows=MM?[]:measRows(),hasName=state.showName&&state.name.trim();if(!hasName&&!rows.length)return;
  /* sizes as on the 1000 x 800 card, scaled to the big photo's width (it was 500 px wide there) */
  const geo=geometry(g,LGNOW!=null?LGNOW:state.logo!=='off'),R=geo.rects[0],k=R[2]/500,cx=R[0]+R[2]/2;
  if(geo.foot){drawSide(c,geo,R,k);return;}
  if(geo.band){drawBand(c,geo);return;}
  c.save();c.textBaseline='alphabetic';c.shadowColor='rgba(0,0,0,.4)';c.shadowBlur=8*k;c.shadowOffsetY=3*k;c.fillStyle='#fff';
  const BOT=!!geo.foot,BAND=state.nameAt==='below'||BOT;if(BAND){c.shadowColor='transparent';c.fillStyle='#000';}
  /* user: "measurements a little smaller", then "make the measurement font and model name a little smaller": the name is drawn at
     0.85 of the Name size setting, the measurements at 0.21 of it */const f1=BOT?.52:BAND?.6:.85,f2=BOT?.13:BAND?.15:.21, /* user, 8 Dec: "Lower the Model Name and Measurements slightly. Also make the font a little smaller for both" */ /* user: "let's make the measurement font a little smaller" (.17 -> .15 below the photo) */NS=state.nameSize*f1,ms=(BOT?Math.max(8,state.nameSize*f2):Math.max(12,Math.round(state.nameSize*f2)))*k,gap=Math.round(Math.max(12,Math.round(state.nameSize*f2))*1.35)*k;let base=R[1]+R[3]-34*k-(rows.length?rows.length*gap+4*k:0);
  /* below the photo: the name and measurements in black, centred in the white band */
  const ST=state.measStyle||'table',TB=ST==='table'&&rows.length,tH=ms*.62*1.55+ms*1.12+ms*.5;if(TB&&!BAND)base=R[1]+R[3]-34*k-tH;
  if(BAND&&MM){const nsz=(geo.m+geo.ih-R[1]-R[3])*.5/.72;base=R[1]+R[3]+(geo.m+geo.ih-R[1]-R[3]-nsz*.72)/2+nsz*.72;}else if(BAND){const blockH=NS*k*.72+(TB?tH+ms*.4:rows.length?rows.length*gap+4*k:0);base=R[1]+R[3]+(geo.m+geo.ih-R[1]-R[3]-blockH)/2+NS*k*.72+(BOT?(geo.m+geo.ih-R[1]-R[3])*.035:0);}
  LBL={base,ns:NS*k,ms,vb:TB?base+ms*.55+ms*.62*1.55+ms*1.12:rows.length?base+gap*rows.length+(hasName?4*k:0):base};if(hasName){let n=state.name.trim();let size=MM?(geo.m+geo.ih-R[1]-R[3])*.5/.72:NS*k;c.font=`700 ${size}px Arial, sans-serif`;if(c.measureText(n).width>(MM?R[2]*.86:460*k)){size*=(MM?R[2]*.86:460*k)/c.measureText(n).width;c.font=`700 ${size}px Arial, sans-serif`;}c.textAlign='center';c.fillText(n,cx,base);}
  if(!BAND){c.shadowBlur=6*k;c.shadowOffsetY=2*k;}
  /* 1.2.330 (user: "can we actually try changing the measurement design as well"): measStyle 'lines' (two lines), 'table' (label above
     value, side by side) or 'divided' (two lines, grey labels, thin lines between) */
  if(TB)drawTable(c,measItems(),cx,base+ms*.55,ms,Math.min(490*k,R[2]*.96));else rows.forEach((r,i)=>drawRow(c,r,cx,base+gap*(i+1)+(hasName?4*k:0),ms,470*k,ST==='divided'));c.restore();}
/* 1.2.330 (user: "I also need to be able to have a Logo and No Logo card" ... "need the exact agency logo, and agency
   information"): the agency's own MDI MODEL logo with its line and details (cut from the agency's card) in white, in the
   bottom right corner of the card */
const LOGOS={};try{const L=window.__illuCmpLogo;for(const k of ['logo','info','logoTextOnly'])if(L&&L[k]){const im=new Image();im.onload=()=>{LOGOS[k]=im;if(SHOWN())paint();};im.src=L[k].src;}}catch(e){}
/* 1.2.330 (user, 7 Dec 2026: "Have the agency name (logo) vertical on the far right side of the comp card" ... "I want the logo
   to be smaller (size of the bottom photos) and the information to be fit inside the size of the top photos"): in the white
   strip on the far right, MDI MODEL runs upright (read from the bottom up) beside the two bottom photos, and the agency's details
   run upright beside the two top photos - the logo and details exactly as on the agency's cards, in black */
/* 1.2.330 (user, 8 Dec 2026: "Change the Agency font to the Model name font. Get rid of the Logo and put back the M"): in the band
   under the four small photos, MDI MODEL in the same bold font as her name, on the same line as her name, and the agency details
   in two lines whose last line sits level with the measurement values. The No logo card leaves the band white. */
/* user, 8 Dec: "I want the agency name and the information to be side by side, not on top of each other": MDI MODEL on the left,
   a thin line, then the details in four short lines on its right; the bottoms of both sit level with the measurement values */
const AGENCY2=['www.mdient.com  /  @mdi_models_official  /  Tel. 02 2068 4431','#106, 15, Seonyu-ro 33-gil, Yeongdeungpo-gu, Seoul, KOREA'];
const AGENCY={name:'MDI MODEL',lines:['www.mdient.com  /  @mdi_models_official','Tel. 02 2068 4431','#106, 15, Seonyu-ro 33-gil,','Yeongdeungpo-gu, Seoul, KOREA']};
/* user, 8 Dec 2026: "move the agency name to the left side (lined up with the model name) and move the information to the right
   side on the top of the border (center the information on the right top side)": in the top border, MDI MODEL (the agency's own
   lettering, as tall as her name) centred over the big photo - straight above her name - and the agency details on two lines centred
   over the four small photos */
/* user, 8 Dec 2026 (with the No logo card as the main reference): the agency's MDI MODEL lettering, a thin line and the details as one
   row, placed (AGAT) 'right' - upright in the right border, starting level with the bottom of the photos and reading upwards;
   'left' - the same in the left border; 'top' - in the top border, ending at the right edge of the photos */
/* the 'strip' card. Her name the same height as MDI MODEL on both cards. Logo card: the name with the measurements table under it
   (label above value) in the band under the big photo, and the agency (MDI MODEL lettering, thin line, details) upright in the strip,
   starting near the bottom and reading upwards. No logo card: the name alone in the band, and the measurements as one row
   (grey label then value, thin lines between) upright in the strip the same way (user: "for no logo, use the measurement style
   from image 2 instead of below the model name") */
function stripSizes(geo){const B=geo.band;const cap=B[3]*.36;return {cap,size:cap/.72,ms:B[3]*.14};}
function drawBand(c,geo){const B=geo.band,LG=LGNOW!=null?LGNOW:state.logo!=='off',items=LG?measItems():[],hasName=state.showName&&state.name.trim();if(!hasName&&!items.length)return;
  const z=stripSizes(geo);let size=z.size,ms=z.ms;const cx=B[0]+B[2]/2,tH=ms*(.62*1.55+1.12),gap=ms*.55;
  c.save();c.shadowColor='transparent';c.textBaseline='alphabetic';c.fillStyle='#000';c.textAlign='center';
  c.font=`700 ${size}px Arial, sans-serif`;const n=hasName?state.name.trim():'';if(n&&c.measureText(n).width>B[2]*.86){size*=B[2]*.86/c.measureText(n).width;c.font=`700 ${size}px Arial, sans-serif`;}
  const blockH=(n?size*.72:0)+(items.length?(n?gap:0)+tH:0),top=B[1]+(B[3]-blockH)/2;
  if(n)c.fillText(n,cx,top+size*.72);
  if(items.length)drawTable(c,items,cx,top+(n?size*.72+gap:0)-ms*.1,ms,B[2]*.94);c.restore();}
function measLine(c,items,f,draw){const muted='#7a7a7a',sp=v=>{try{c.letterSpacing=v+'px';}catch(e){}};let x=0;
  items.forEach(([l,v],i)=>{c.font=`700 ${f*.7}px Arial, Helvetica, sans-serif`;sp(f*.7*.12);if(draw){c.fillStyle=muted;c.fillText(l,x,f*.36);}x+=c.measureText(l).width+f*.3;sp(0);
    c.font=`400 ${f}px Arial, Helvetica, sans-serif`;if(draw){c.fillStyle='#000';c.fillText(v,x,f*.36);}x+=c.measureText(v).width;
    if(i<items.length-1){if(draw){c.fillStyle=muted;c.globalAlpha=.6;c.fillRect(x+f*.65-f*.025,-f*.5,f*.05,f*.95);c.globalAlpha=1;}x+=f*1.3;}});return x;}
function drawStrip(c,geo,on){const S=geo.strip,z=stripSizes(geo),T=S[2]*.72,pad=S[2]*.14;
  c.save();c.shadowColor='transparent';c.textBaseline='alphabetic';c.textAlign='left';const B=geo.band,y0=B[1],len=y0-S[1]-pad; /* user: start level with the bottom of the main photo */c.translate(S[0]+S[2]/2,y0);c.rotate(-Math.PI/2);
  if(on){let size=z.size,lines=AGENCY.lines,fs=T/(1.38*3+.75);let m=agRow(c,size,lines,fs,false);if(m.w>len){const q=len/m.w;size*=q;fs*=q;}agRow(c,size,lines,fs,true);}
  else{const items=measItems();if(items.length){const ms=z.ms,TW=Math.min(geo.band[2]*.94,len),tH=ms*(.62*1.55+1.12); /* user, 8 Dec: "for the no logo, have the measurements be the same style and font size" as under her name on the Logo card - the same table, upright, starting at the bottom of the main photo */
    c.fillStyle='#000';drawTable(c,items,TW/2,-tH/2-ms*.1,ms,TW);}}
  c.restore();}
function agRow(c,size,lines,fs,draw){const LT=LOGOS.logoTextOnly,r=LT?window.__illuCmpLogo.logoTextOnly.w/window.__illuCmpLogo.logoTextOnly.h:0,h=size*.72,gp=size*.35;
  c.font=`700 ${size}px Arial, sans-serif`;const nw=LT?h*r:c.measureText(AGENCY.name).width;c.font=`400 ${fs}px Arial, Helvetica, sans-serif`;const iw=Math.max(...lines.map(l=>c.measureText(l).width)),lh=fs*1.38,iH=lh*(lines.length-1)+fs*.75;
  if(draw){c.fillStyle='#000';if(LT)c.drawImage(LT,0,-h/2,nw,h);else{c.font=`700 ${size}px Arial, sans-serif`;c.textAlign='left';c.fillText(AGENCY.name,0,size*.36);}
    const dH=Math.max(iH,h)*1.05;c.fillStyle='#9a9a9a';c.fillRect(nw+gp-1,-dH/2,Math.max(2,size*.02),dH);
    c.font=`400 ${fs}px Arial, Helvetica, sans-serif`;c.textAlign='left';c.fillStyle='#4a4a4a';lines.forEach((l,i)=>c.fillText(l,nw+gp*2,-iH/2+fs*.75+lh*i));}
  return {w:nw+gp*2+iw,t:Math.max(h,iH)};}
function drawFoot(c,geo){const F=geo.foot,R=geo.rects[0],O=geo.m,k=R[2]/500,W=geo.w;let size=(LBL&&LBL.ns)||state.nameSize*.52*k;const AT=window.__cmpAgAt||'left'; /* user, 8 Dec 2026: "let's go with this version" - the agency upright in the left border */
  const photoBottom=R[1]+R[3],photoTop=R[1],avail=AT==='top'?F[2]:AT==='topleft'?R[2]:photoBottom-photoTop;
  /* the details on two lines when they fit, otherwise four; everything fits inside the border */
  let lines=AGENCY2,fs=O*.5/(1.38+.75);let m=agRow(c,size,lines,fs,false);if(m.w>avail*.98){lines=AGENCY.lines;fs=O*.62/(1.38*3+.75);m=agRow(c,size,lines,fs,false);}
  if(m.w>avail*.98){const q=avail*.98/m.w;size*=q;fs*=q;m=agRow(c,size,lines,fs,false);}
  c.save();c.shadowColor='transparent';c.textBaseline='alphabetic';
  if(AT==='top'){c.translate(F[0]+F[2]-m.w,O/2);}
  else if(AT==='topleft'){c.translate(R[0],O/2);} /* user: "agency name + information on the top left of the border" - starting at the left edge of the photos */
  else{const cx=AT==='left'?O/2:W-O/2;c.translate(cx,photoBottom);c.rotate(-Math.PI/2);}
  agRow(c,size,lines,fs,true);c.restore();}
function drawLogo(c,g,on){const L=window.__illuCmpLogo;{const gf=geometry(g,true);if(gf.foot){if(on)drawFoot(c,gf);return;}if(gf.band){drawStrip(c,gf,on);return;}}if(!on||!L||!LOGOS.logo||!LOGOS.info)return; /* the No logo card leaves the strip white (user: "let's go back to this version") */const geo=geometry(g,true),S=geo.strip;if(!S)return;
  const half=S[3]/2,pad=half*.06,L1=half-2*pad,T1=L1*L.logo.h/L.logo.w,L2=half-2*pad,T2=L2*L.info.h/L.info.w,cx=S[0]+S[2]/2;
  c.save();c.fillStyle='#fff';c.fillRect(...S);
  const up=(im,len,th,cy)=>{c.save();c.translate(cx,cy);c.rotate(-Math.PI/2);c.drawImage(im,-len/2,-th/2,len,th);c.restore();};
  up(LOGOS.info,L2,T2,S[1]+half/2);up(LOGOS.logo,L1,T1,S[1]+half+half/2);c.restore();}
function paint(){let geo=geometry();canvas.width=geo.w;canvas.height=geo.h;canvas.style.aspectRatio=geo.w+'/'+geo.h;canvas.style.maxHeight='none';canvas.parentElement.style.width='min(100%, '+Math.max(300,window.innerHeight-350)*geo.w/geo.h+'px)';ctx.fillStyle='#fff';ctx.fillRect(0,0,geo.w,geo.h);geo.rects.forEach((r,i)=>{let s=state.groups[state.active][i],a=asset(s.asset);if(a){drawPhoto(ctx,a.preview,a,s,r,state.active);}else{ctx.fillStyle=i===state.selected?'#eef2e5':'#f5f6f0';ctx.fillRect(...r);ctx.save();ctx.strokeStyle='#dfe4d4';ctx.setLineDash([6,6]);ctx.lineWidth=1;ctx.strokeRect(r[0]+12,r[1]+12,r[2]-24,r[3]-24);ctx.fillStyle='#8a967b';ctx.textAlign='center';ctx.font=`500 ${state.active%2?44:40}px sans-serif`;ctx.fillText(String(i+1).padStart(2,'0')+' '+poses[i],r[0]+r[2]/2,r[1]+r[3]/2);ctx.restore();}});drawLabel(ctx,state.active);drawLogo(ctx,state.active,state.logo!=='off');if(assets.length){let r=geo.rects[state.selected];ctx.save();ctx.strokeStyle='#7a9849';ctx.lineWidth=7;ctx.strokeRect(r[0]+2,r[1]+2,r[2]-4,r[3]-4);ctx.restore();}}
function renderLibrary(){let used=new Set(state.groups.flat().map(s=>s.asset));$('photos').replaceChildren();for(let a of assets){let b=document.createElement('button');b.className='cmp-photo'+(used.has(a.id)?' used':'');b.title='Put in the selected box: '+a.name;b.draggable=true;b.dataset.id=a.id;let im=document.createElement('img');im.src=a.thumb;im.alt=a.name;let caption=document.createElement('small');caption.textContent=a.name;b.append(im,caption);b.onclick=()=>assign(a.id);b.ondragstart=e=>e.dataTransfer.setData('text/plain',a.id);$('photos').append(b);}$('photoCount').textContent=assets.length;}
function render(){const geo=geometry();$('dimensions').textContent=geo.w+' × '+geo.h+' px';$('modelName').value=state.name;$('nameSize').value=state.nameSize;$('nameSizeValue').textContent=state.nameSize+' px';$('showName').checked=state.showName;renderMeas();$('tabs').replaceChildren();kinds.forEach((k,g)=>{let b=document.createElement('button');b.className='cmp-tab'+(state.active===g?' active':'');b.textContent=k;b.setAttribute('aria-pressed',state.active===g);b.onclick=()=>{state.active=g;state.selected=0;render();};$('tabs').append(b);});$('slots').replaceChildren();state.groups[state.active].forEach((s,i)=>{let b=document.createElement('button');b.className='cmp-slot'+(state.selected===i?' active':'');let title=document.createElement('b');title.textContent=String(i+1).padStart(2,'0')+' '+poses[i];let name=document.createElement('small');name.textContent=asset(s.asset)?.name||'Choose a photo';b.append(title,name);b.onclick=()=>{state.selected=i;render();};b.ondragover=e=>e.preventDefault();b.ondrop=e=>{e.preventDefault();state.selected=i;let id=e.dataTransfer.getData('text/plain');if(asset(id))assign(id);};$('slots').append(b);});renderControls();renderLibrary();paint();}
function renderControls(){let s=selected(),a=asset(s.asset);$('selectedPose').textContent=String(state.selected+1).padStart(2,'0')+' '+poses[state.selected];$('selectedFile').textContent=a?.name||'Choose a photo on the left';for(let [id,key] of [['zoom','zoom'],['panX','x'],['panY','y']]){$(id).value=s[key];$(id).disabled=!a;}$('zoomValue').textContent=Math.round(s.zoom*100)+'%';$('panXValue').textContent=Math.round(s.x*100);$('panYValue').textContent=Math.round(s.y*100);$('swapPrev').disabled=state.selected===0;$('swapNext').disabled=state.selected===4;}
function assign(id){checkpoint();state.groups[state.active][state.selected]={...emptySlot(),asset:id};render();}
async function decode(blob){if(window.createImageBitmap){try{return await createImageBitmap(blob);}catch(bitmapError){/* Safari can require the image element decoder for camera JPGs. */}}let url=URL.createObjectURL(blob);try{return await new Promise((resolve,reject)=>{let im=new Image();im.onload=()=>resolve(im);im.onerror=()=>reject(Error('The image could not be read.'));im.src=url;});}finally{URL.revokeObjectURL(url);}}
async function makeAsset(file,id){if(!file.size)throw Error('The photo file is empty or could not be found');let im=await decode(file);let w=im.width||im.naturalWidth,h=im.height||im.naturalHeight;if(w*h>120000000){im.close?.();throw Error('The photo is too large: '+file.name);}let scale=Math.min(1,1800/Math.max(w,h));let preview=document.createElement('canvas');preview.width=Math.round(w*scale);preview.height=Math.round(h*scale);preview.getContext('2d').drawImage(im,0,0,preview.width,preview.height);im.close?.();let thumb=document.createElement('canvas');thumb.width=100;thumb.height=Math.round(h/w*100);thumb.getContext('2d').drawImage(preview,0,0,thumb.width,thumb.height);return {id:id||crypto.randomUUID?.()||'a'+Date.now()+Math.random(),name:file.name,file,w,h,preview,thumb:thumb.toDataURL('image/jpeg',.75),preset:null};}
async function loadPhotos(list){let files=Array.from(list).filter(f=>/\.(jpe?g|png|webp)$/i.test(f.name));if(!files.length){toast('Please choose JPG, PNG or WebP photos.');return;}if(files.length+assets.length>100){toast('Up to 100 photos can be loaded.');return;}await task('Loading photos…',async()=>{let added=[],failed=[];for(let [i,f] of files.entries()){setBusy(`Loading photos ${i+1} / ${files.length}`);if(assets.some(a=>a.name===f.name&&a.file.size===f.size))continue;try{added.push(await makeAsset(f));}catch(e){console.error('Photo load failed: '+f.name+' / '+e.message);failed.push(f.name+' ('+e.message+')');}}if(!added.length){toast(failed.length?'Could not read the photo: '+failed[0]:'Those photos are already loaded.');return;}checkpoint();assets.push(...added);assets.sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true}));let names=Object.keys(PRESET);let alina=names.every(n=>assets.some(a=>a.name===n));if(alina){for(let a of assets)a.preset=PRESET[a.name]||null;if(state.groups.flat().every(s=>!s.asset)){state.name='ALINA O';for(let g=0;g<4;g++)state.groups[g]=names.slice(g*5,g*5+5).map(n=>({...emptySlot(),asset:assets.find(a=>a.name===n).id}));toast('ALINA O placed in all 4 types. Check the positions and save.');}}else if(state.groups.flat().every(s=>!s.asset)&&(assets.length===5||assets.length===20)){fillSorted(false);toast('Placed in file-name order. Check the types and the photo order.');}else toast(added.length+' photos loaded. Choose a box, then press a photo.');if(failed.length)toast(failed.length+' could not be read: '+failed.slice(0,3).join(', '));render();});}
function fillSorted(ask=true){if(assets.length!==5&&assets.length!==20){toast('Arranging in order works with 5 or 20 photos. You can also place photos box by box.');return;}if(ask&&state.groups.flat().some(s=>s.asset)&&!twice('fill','Press again to replace the layout with file-name order'))return;if(ask)checkpoint();if(assets.length===20){for(let g=0;g<4;g++)state.groups[g]=assets.slice(g*5,g*5+5).map(a=>({...emptySlot(),asset:a.id}));}else state.groups[state.active]=assets.map(a=>({...emptySlot(),asset:a.id}));render();}
function point(e){let r=canvas.getBoundingClientRect();return [(e.clientX-r.left)*canvas.width/r.width,(e.clientY-r.top)*canvas.height/r.height];}
function hit(p){return geometry().rects.findIndex(r=>p[0]>=r[0]&&p[0]<r[0]+r[2]&&p[1]>=r[1]&&p[1]<r[1]+r[3]);}
canvas.onpointerdown=e=>{if(busy)return;let p=point(e),i=hit(p);if(i<0)return;state.selected=i;render();if(!selected().asset)return;checkpoint();drag={start:p,x:selected().x,y:selected().y};canvas.setPointerCapture(e.pointerId);};
canvas.onpointermove=e=>{if(!drag)return;let p=point(e),r=geometry().rects[state.selected];selected().x=Math.max(-1,Math.min(1,drag.x+(p[0]-drag.start[0])/r[2]));selected().y=Math.max(-1,Math.min(1,drag.y+(p[1]-drag.start[1])/r[3]));renderControls();paint();};canvas.onpointerup=canvas.onpointercancel=()=>drag=null;
canvas.addEventListener('wheel',e=>{if(busy)return;e.preventDefault();let i=hit(point(e));if(i<0||!state.groups[state.active][i].asset)return;if(!wheelPending){checkpoint();wheelPending=true;}state.selected=i;selected().zoom=Math.max(.5,Math.min(3,selected().zoom*Math.exp(-e.deltaY*.001)));clearTimeout(wheelTimer);wheelTimer=setTimeout(()=>wheelPending=false,300);render();},{passive:false});
canvas.ondragover=e=>e.preventDefault();canvas.ondrop=e=>{e.preventDefault();let i=hit(point(e));if(i>=0)state.selected=i;let id=e.dataTransfer.getData('text/plain');if(asset(id))assign(id);else if(e.dataTransfer.files.length)loadPhotos(e.dataTransfer.files);};
for(let [id,key] of [['zoom','zoom'],['panX','x'],['panY','y']]){let el=$(id);el.onpointerdown=()=>checkpoint();el.onkeydown=e=>{if(e.key.startsWith('Arrow'))checkpoint();};el.oninput=()=>{selected()[key]=+el.value;dirty=true;renderControls();paint();};}
$('modelName').onfocus=()=>checkpoint();$('modelName').oninput=e=>{state.name=e.target.value;dirty=true;paint();};$('nameSize').onpointerdown=()=>checkpoint();$('nameSize').onkeydown=e=>{if(e.key.startsWith('Arrow'))checkpoint();};$('nameSize').oninput=e=>{state.nameSize=+e.target.value;dirty=true;$('nameSizeValue').textContent=state.nameSize+' px';paint();};$('showName').onchange=e=>{checkpoint();state.showName=e.target.checked;paint();};
function renderMeas(){const MF={mH:'h',mB:'b',mW:'w',mHp:'hp',mS:'s',mHair:'hair'};state.meas=Object.assign(MEAS0(),state.meas||{});for(const id in MF){const el=$(id);if(el&&document.activeElement!==el)el.value=state.meas[MF[id]]||'';}$('showMeas').checked=state.showMeas!==false;
  document.querySelectorAll('#cmp-logoSeg [data-cmplogo]').forEach(b=>b.classList.toggle('on',b.dataset.cmplogo===(state.logo||'on')));document.querySelectorAll('#cmp-logoAt [data-cmpat]').forEach(b=>b.classList.toggle('on',b.dataset.cmpat===(state.logoAt||'right')));document.getElementById('cmp-logoAt').hidden=state.logo==='off';{const B=state.logoAt==='bottom';document.getElementById('cmp-nameAt').hidden=B;document.getElementById('cmp-measStyle').hidden=B;} /* the bordered card has its own fixed name and measurement places */document.querySelectorAll('#cmp-measStyle [data-cmpms]').forEach(b=>b.classList.toggle('on',b.dataset.cmpms===(state.measStyle||'table')));document.querySelectorAll('#cmp-nameAt [data-cmpname]').forEach(b=>b.classList.toggle('on',b.dataset.cmpname===(state.nameAt||'photo')));
  $('logoNote').textContent=state.logo==='both'?'Saving makes two cards: one with the MDI MODEL logo and details, one without.':state.logo==='off'?'The card is saved without the logo and agency details.':state.logoAt==='bottom'?'MDI MODEL and the agency details upright in the left border.':'MDI MODEL upright on the far right, the agency details beside it.';}
{const MF={mH:'h',mB:'b',mW:'w',mHp:'hp',mS:'s',mHair:'hair'};for(const id in MF){$(id).onfocus=()=>checkpoint();$(id).oninput=e=>{state.meas=Object.assign(MEAS0(),state.meas||{});state.meas[MF[id]]=e.target.value;dirty=true;paint();};}}
$('showMeas').onchange=e=>{checkpoint();state.showMeas=e.target.checked;paint();};
document.getElementById('cmp-measStyle').onclick=e=>{const b=e.target.closest('[data-cmpms]');if(!b)return;checkpoint();state.measStyle=b.dataset.cmpms;renderMeas();paint();};
document.getElementById('cmp-nameAt').onclick=e=>{const b=e.target.closest('[data-cmpname]');if(!b)return;checkpoint();state.nameAt=b.dataset.cmpname;renderMeas();paint();};
document.getElementById('cmp-logoAt').onclick=e=>{const b=e.target.closest('[data-cmpat]');if(!b)return;checkpoint();state.logoAt=b.dataset.cmpat;renderMeas();paint();};
document.getElementById('cmp-logoSeg').onclick=e=>{const b=e.target.closest('[data-cmplogo]');if(!b)return;checkpoint();state.logo=b.dataset.cmplogo;renderMeas();paint();};
$('swapPrev').onclick=()=>swap(-1);$('swapNext').onclick=()=>swap(1);function swap(delta){let i=state.selected,j=i+delta;if(j<0||j>4)return;checkpoint();let g=state.groups[state.active];[g[i],g[j]]=[g[j],g[i]];state.selected=j;render();}
$('resetPhoto').onclick=()=>{checkpoint();Object.assign(selected(),{zoom:1,x:0,y:0});render();};$('removePhoto').onclick=()=>{checkpoint();state.groups[state.active][state.selected]=emptySlot();render();};$('undo').onclick=undo;document.addEventListener('keydown',e=>{if(SHOWN()&&(e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'&&!['INPUT','TEXTAREA'].includes(document.activeElement.tagName)){e.preventDefault();undo();}});
window.addEventListener('resize',()=>{if(SHOWN())paint();});$('newProject').onclick=()=>{if(dirty&&!twice('new','Unsaved work — press New work again to clear it'))return;assets=[];history=[];state={name:'',nameSize:80,showName:true,meas:MEAS0(),showMeas:state.showMeas!==false,logo:state.logo||'on',logoAt:state.logoAt||'bottom',nameAt:state.nameAt||'photo',measStyle:state.measStyle||'table',active:1,selected:0,groups:Array.from({length:4},()=>Array.from({length:5},emptySlot))};dirty=false;$('undo').disabled=true;render();toast('Import the new model\'s photos.');};
$('addPhotos').onclick=()=>$('fileInput').click();$('fileInput').onchange=async e=>{await loadPhotos(e.target.files);e.target.value='';};$('autoFill').onclick=()=>fillSorted();let dz=$('dropzone');dz.ondragover=e=>{e.preventDefault();dz.classList.add('over');};dz.ondragleave=()=>dz.classList.remove('over');dz.ondrop=e=>{e.preventDefault();dz.classList.remove('over');loadPhotos(e.dataTransfer.files);};
function filename(s){return (s.trim()||'MODEL').replace(/[\\/:*?"<>|\x00-\x1f]/g,'_');}function timestamp(){let d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0'),'_',String(d.getHours()).padStart(2,'0'),String(d.getMinutes()).padStart(2,'0'),String(d.getSeconds()).padStart(2,'0')].join('');}
function download(blob,name){if(typeof DOWN!=='undefined'&&DOWN){DOWN.save({filename:name,data:blob}).catch(e=>toast(e&&e.code==='declined'?'Save cancelled':'The save did not go through'));return;}let url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
async function renderCanvas(g,logo){let geo=geometry(g,logo),out=document.createElement('canvas');out.width=geo.w;out.height=geo.h;let c=out.getContext('2d',{colorSpace:'srgb'});c.fillStyle='#fff';c.fillRect(0,0,geo.w,geo.h);for(let [i,s] of state.groups[g].entries()){let a=asset(s.asset);if(!a)throw Error(kinds[g]+': fill the empty boxes first.');let im=await decode(a.file);try{drawPhoto(c,im,a,s,geo.rects[i],g);}finally{im.close?.();}}LGNOW=logo;try{drawLabel(c,g);}finally{LGNOW=null;}drawLogo(c,g,logo);return out;}
const blobOf=(cv,type,q)=>new Promise((resolve,reject)=>cv.toBlob(b=>b?resolve(b):reject(Error('The card could not be made.')),type,q));
async function renderJpeg(g){return blobOf(await renderCanvas(g,state.logo!=='off'),'image/jpeg',.98);}
/* 1.2.330 (user, 7 Dec 2026: "I need to be able to save as jpeg, png, pdf, (all files)"): the card in the chosen file types,
   with and/or without the logo. The PDF is one A4 landscape page. */
async function cardFiles(g){const fmt=$('fmt').value,types=fmt==='all'?['jpg','png','pdf']:[fmt],logos=state.logo==='both'?[true,false]:[state.logo!=='off'];const out=[];
  for(const lg of logos){const cv=await renderCanvas(g,lg);const base=filename(state.name)+'_'+kinds[g].replace(/ /g,'-')+(lg?'_logo':'_no-logo'); /* user, 8 Dec: a Logo card and a No logo card saved one after the other must not share a file name */
    for(const t of types){let b;if(t==='jpg')b=await blobOf(cv,'image/jpeg',.98);else if(t==='png')b=await blobOf(cv,'image/png');else{const J=(await bvLib('mkpdf')).jsPDF;const doc=new J({orientation:'landscape',unit:'mm',format:'a4',compress:true});doc.addImage(cv.toDataURL('image/jpeg',.95),'JPEG',0,0,297,210,undefined,'FAST');b=doc.output('blob');}
      out.push({name:base+'.'+t,blob:b});}}
  return out;}
const fmtWord=()=>({jpg:'JPG',png:'PNG',pdf:'PDF',all:'JPG, PNG and PDF'})[$('fmt').value];
$('exportOne').onclick=()=>task('Making the card from the original photos…',async()=>{const f=await cardFiles(state.active);if(f.length===1){download(f[0].blob,f[0].name);toast(fmtWord()+' saved.');}else{download(await zip(f),filename(state.name)+'_'+kinds[state.active].replace(/ /g,'-')+'_'+timestamp()+'.zip');toast(f.length+' files saved as a ZIP ('+fmtWord()+(state.logo==='both'?', logo and no logo':'')+').');}});
$('exportAll').onclick=()=>task('Making the card set…',async()=>{let groups=state.groups.map((g,i)=>g.every(s=>asset(s.asset))?i:-1).filter(i=>i>=0);if(!groups.length)throw Error('No type has all 5 boxes filled yet.');let entries=[];for(let [i,g] of groups.entries()){setBusy(`Saving ${kinds[g]} ${i+1} / ${groups.length}`);entries.push(...await cardFiles(g));}download(await zip(entries),filename(state.name)+'_composite_'+timestamp()+'.zip');toast(groups.length+' types saved as a ZIP ('+fmtWord()+(state.logo==='both'?', logo and no logo':'')+').');});
// Standard uncompressed ZIP: local files only, no dependencies or network calls.
const enc=new TextEncoder(),dec=new TextDecoder();const crcTable=Array.from({length:256},(_,i)=>{let c=i;for(let n=0;n<8;n++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0;});
function crc32(b){let c=0xffffffff;for(let x of b)c=crcTable[(c^x)&255]^(c>>>8);return (c^0xffffffff)>>>0;}
function header(size){let b=new Uint8Array(size);return [b,new DataView(b.buffer)];}
async function zip(entries){let parts=[],central=[],offset=0;for(let e of entries){let name=enc.encode(e.name),data=new Uint8Array(await e.blob.arrayBuffer()),crc=crc32(data);if(data.length>0xffffffff)throw Error('The file is too large.');let [h,v]=header(30);v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x800,true);v.setUint32(14,crc,true);v.setUint32(18,data.length,true);v.setUint32(22,data.length,true);v.setUint16(26,name.length,true);parts.push(h,name,e.blob);let [ch,cv]=header(46);cv.setUint32(0,0x02014b50,true);cv.setUint16(4,20,true);cv.setUint16(6,20,true);cv.setUint16(8,0x800,true);cv.setUint32(16,crc,true);cv.setUint32(20,data.length,true);cv.setUint32(24,data.length,true);cv.setUint16(28,name.length,true);cv.setUint32(42,offset,true);central.push(ch,name);offset+=30+name.length+data.length;}let length=central.reduce((n,x)=>n+x.length,0);let [end,v]=header(22);v.setUint32(0,0x06054b50,true);v.setUint16(8,entries.length,true);v.setUint16(10,entries.length,true);v.setUint32(12,length,true);v.setUint32(16,offset,true);return new Blob([...parts,...central,end],{type:'application/zip'});}
async function unzip(blob){if(blob.size>1200000000)throw Error('Work files up to 1.2 GB can be opened.');let files=new Map(),offset=0;while(offset+30<=blob.size){let v=new DataView(await blob.slice(offset,offset+30).arrayBuffer());if(v.getUint32(0,true)!==0x04034b50)break;if(v.getUint16(8,true)!==0||v.getUint16(6,true)&8)throw Error('Only .snap files saved by this tool can be opened.');let len=v.getUint32(18,true),n=v.getUint16(26,true),extra=v.getUint16(28,true),start=offset+30+n+extra;if(start+len>blob.size)throw Error('The work file is damaged.');let name=dec.decode(await blob.slice(offset+30,offset+30+n).arrayBuffer());if(files.has(name))throw Error('The work file has duplicate entries.');let data=blob.slice(start,start+len);if(crc32(new Uint8Array(await data.arrayBuffer()))!==v.getUint32(14,true))throw Error('The work file is damaged: '+name);files.set(name,data);offset=start+len;if(files.size>101)throw Error('Too many photos.');}return files;}
$('saveProject').onclick=()=>task('Saving the photos and layout together…',async()=>{if(!assets.length)throw Error('Import photos first.');let manifest={format:'MDI_SNAP',version:1,state,assets:assets.map((a,i)=>({id:a.id,name:a.name,type:a.file.type,preset:a.preset,path:'photos/'+i}))};let entries=[{name:'manifest.json',blob:new Blob([JSON.stringify(manifest)])},...assets.map((a,i)=>({name:'photos/'+i,blob:a.file}))];download(await zip(entries),filename(state.name)+'_'+timestamp()+'.snap');dirty=false;toast('Photos and layout saved. Use ‘Open task’ to carry on editing.');});
function validateProject(m,files){if(m.format!=='MDI_SNAP'||m.version!==1||!Array.isArray(m.assets)||m.assets.length>100)throw Error('This work file is not supported.');let s=m.state,ids=new Set();if(!s||typeof s.name!=='string'||s.name.length>60||!Number.isFinite(s.nameSize)||s.nameSize<30||s.nameSize>120||typeof s.showName!=='boolean'||!Number.isInteger(s.active)||s.active<0||s.active>3||!Number.isInteger(s.selected)||s.selected<0||s.selected>4||!Array.isArray(s.groups)||s.groups.length!==4)throw Error('The work settings are not valid.');for(let a of m.assets){if(typeof a.id!=='string'||ids.has(a.id)||typeof a.name!=='string'||!files.has(a.path))throw Error('The photo details are not valid.');ids.add(a.id);if(a.preset!==null&&(!Array.isArray(a.preset)||a.preset.length!==3||!a.preset.every(Number.isFinite)||a.preset[2]<=0))throw Error('The crop settings are not valid.');}for(let g of s.groups){if(!Array.isArray(g)||g.length!==5)throw Error('The layout is not valid.');for(let slot of g){if(!slot||(slot.asset!==null&&!ids.has(slot.asset))||!Number.isFinite(slot.zoom)||slot.zoom<.5||slot.zoom>3||!Number.isFinite(slot.x)||Math.abs(slot.x)>1||!Number.isFinite(slot.y)||Math.abs(slot.y)>1)throw Error('The photo positions are not valid.');}}}
$('openProject').onclick=()=>{if(dirty&&!twice('open','Unsaved work — press Open task again to replace it'))return;$('projectInput').click();};$('projectInput').onchange=async e=>{let file=e.target.files[0];e.target.value='';if(!file)return;await task('Opening the saved work…',async()=>{let contents=await unzip(file);if(!contents.has('manifest.json'))throw Error('The work settings are missing.');let m=JSON.parse(await contents.get('manifest.json').text());validateProject(m,contents);let next=[];for(let [i,a] of m.assets.entries()){setBusy(`Opening photos ${i+1} / ${m.assets.length}`);let item=await makeAsset(new File([contents.get(a.path)],a.name,{type:a.type}),a.id);item.preset=a.preset;next.push(item);}assets=next;state=Object.assign({meas:MEAS0(),showMeas:true,logo:'on',logoAt:'bottom',nameAt:'photo',measStyle:'table'},m.state);history=[];dirty=false;$('undo').disabled=true;render();toast('The saved photos and layout are back.');});};
/* Photos straight from a Booking card: the viewing copies already in the page (the same
   ones the viewer's Dropbox button shows), so nothing is picked or uploaded by hand. */
async function bkFill(){const sel=$('bkSel');const keep=sel.value;const opts=['<option value="">Choose a model…</option>'];
  try{for(const c of [...BOOK.values()].filter(c=>c.st!=='canc'))opts.push('<option value="'+esc(c.id)+'">'+esc(c.nm||'(unnamed)')+(c.ag?' · '+esc(c.ag):'')+'</option>');}catch(e){}
  sel.innerHTML=opts.join('');sel.value=keep;}
$('bkLoad').onclick=()=>task('Loading the booking photos…',async()=>{const id=$('bkSel').value;if(!id){toast('Choose a model first.');return;}
  const c=BOOK.get(id);
  /* 1.2.330: her measurements from the booking card, into the boxes that are still empty */
  if(c){const m=state.meas=Object.assign(MEAS0(),state.meas||{}),v=x=>x==null||x===''?'':String(x);if(!m.h)m.h=v(c.ht);if(!m.b)m.b=v(c.bu);if(!m.w)m.w=v(c.wa);if(!m.hp)m.hp=v(c.hp);if(!m.s)m.s=v(c.eu);if(!m.hair)m.hair=v(c.hcol).toUpperCase();}
  renderMeas();paint();let d=null;try{d=DB?docOf(await DB.doc('bvmirror/'+id).get()):null;}catch(e){}
  if(!d||!d.g){toast('No photos from this model\'s booking folder are in the page yet.');return;}
  const want=$('bkTab').value;const rows=(d.g[want]||[]).filter(r=>r.k==='img');
  if(!rows.length){toast('Nothing in '+want+' for this model.');return;}
  const files=[];for(const [i,r] of rows.entries()){setBusy('Loading '+(i+1)+' / '+rows.length);const res=await fetch('/_blob/'+r.i);if(!res.ok)continue;files.push(new File([await res.blob()],r.n,{type:'image/jpeg'}));}
  busy=false;$('busy').hidden=true;
  if(c&&!state.name.trim()){state.name=String(c.nm||'').toUpperCase();}
  await loadPhotos(files);});
/* 1.2.330 (user, 7 Dec 2026: "side panel positioning is off"): while the page scrolls down the card, both side panels follow
   along at the top of the window (each scrolls on its own when it is taller than the window) */
function stickSides(){const wide=innerWidth>1100;document.querySelectorAll('#pane-cmp .cmp-stick').forEach(el=>{if(!wide||!SHOWN()){el.style.transform='';el.style.maxHeight='';return;}
  const col=el.parentElement,r=col.getBoundingClientRect(),top=r.top,hdr=64;let off=Math.max(0,hdr-top);const room=Math.min(innerHeight,r.bottom)-Math.max(hdr,top)-8;
  el.style.maxHeight=Math.max(200,room)+'px';el.style.transform=off?'translateY('+Math.round(off)+'px)':'';});}
addEventListener('scroll',()=>{if(SHOWN())requestAnimationFrame(stickSides);},{capture:true,passive:true});addEventListener('resize',()=>requestAnimationFrame(stickSides));
window.cmpShow=()=>{bkFill();render();requestAnimationFrame(stickSides);};
render();
})();
