'use strict';
const sync = window.YQSync;
const $ = s => document.querySelector(s);
const art = {
 home:'M3 10 12 3l9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z',
 star:'m12 2.5 3 6.1 6.8 1-4.9 4.8 1.1 6.8-6-3.2-6 3.2 1.1-6.8-4.9-4.8 6.8-1z',
 game:'M9 6h6c4-1 5 1 6 6l1 5q0 5-4 2l-3-3H9l-3 3q-4 3-4-2l1-5C4 7 5 5 9 6ZM6 11h4m-2-2v4m7-1h.3m2-2h.3',
 book:'M12 6q-5-3-10-1v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
 check:'m5 12 5 5L20 6',
 list:'M10 6h11M10 12h11m-11 6h11M2 5l2 2 3-3M2 11l2 2 3-3M2 17l2 2 3-3',
 calendar:'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2ZM7 3v4m10-4v4M3 10h18M7 14h1m3 0h1m3 0h1m-9 3h1m3 0h1',
 search:'M17.5 10.5a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM16 16l5 5',
 qr:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3zM21 14v3m-7 4h.5m4.5 0h2v-1',
 copy:'M9 8h10q2 0 2 2v10q0 2-2 2H9q-2 0-2-2V10q0-2 2-2ZM3 16V4q0-2 2-2h10',
 arrow:'M4 12h16m-7-7 7 7-7 7',
 back:'M20 12H4m7-7-7 7 7 7',
 right:'m9 6 6 6-6 6',
 down:'m6 9 6 6 6-6',
 close:'m6 6 12 12M6 18 18 6',
 play:'M6 4q0-2 2-1l13 8q1.5 1 0 2L8 21q-2 1-2-1Z',
 replay:'M3 10a9 9 0 1 1 2 8M3 4v6h6',
 sound:'M3 9h4l6-5v16l-6-5H3zm13 0q3 3 0 6m3-9q6 6 0 12',
 info:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 11v5m0-9v.6'
};
const ic=(name,n=20)=>'<svg aria-hidden="true" width="'+n+'" height="'+n+'" viewBox="0 0 24 24" fill="'+(name==='play'?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="'+art[name]+'"/></svg>';
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const el=$('#main'), foot=$('#foot'), modal=$('#modal');
const day=86400000;
function monday(now=Date.now()) {
 const t=new Date(now+8*3600000);
 return new Date(+t-(t.getUTCDay()+6)%7*day).toISOString().slice(0,10);
}
function dates(w){
 const a=Date.parse(w+'T00:00:00Z');
 const f=t=>(new Date(t).getUTCMonth()+1)+'月'+new Date(t).getUTCDate()+'日';
 return f(a)+' – '+f(a+6*day);
}
let data, week=monday(), q='', filter='全部', tab='home', chosen=null, round=null, noticeTimer, focusBack, live=false;
const cache={};
let persist=true;
const read=(k,d)=>{try{const v=JSON.parse(localStorage.getItem('yiqi:'+k));if(v!=null)return v;}catch{persist=false;}return cache[k]??d;};
function write(k,v){cache[k]=v;try{localStorage.setItem('yiqi:'+k,JSON.stringify(v));}catch{persist=false;toast('当前浏览器只能临时记录进度');}}
let stars=read('stars',[]);
if(!Array.isArray(stars))stars=[];
function toast(msg){const t=$('#toast');t.textContent=msg;t.classList.add('on');clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>t.classList.remove('on'),2200);}
const link=(c,w)=>'?c='+c.id+(w?'&w='+w:'');
const gamesURL='?view=games';
const views=[['home','班级首页','home','./'],['games','游戏乐园','game',gamesURL],['saved','我的收藏','star','?view=saved']];
const colors=['#fff1cf','#fbe7e2','#ffedcd','#e0f1ff','#fcedda','#e0f2e9','#f8ead5','#e8edfc','#fff0d6','#ffe9d2','#fae5ee','#e8e8fa','#e4f0fd','#ffead6','#f6f1d9','#e1f2ca'];
const avatar=n=>`<span class="animal" aria-hidden="true" style="--tone:${colors[n]};--x:${(n%4)*100/3}%;--y:${Math.floor(n/4)*100/3}%"><i></i></span>`;
const datesFor=c=>Object.keys(data.weeks).filter(w=>w<=week&&data.weeks[w][c.id]).sort().reverse();
function edition(c,requested){
 const all=datesFor(c);
 const w=all.includes(requested)?requested:all[0];
 return {c,w,all,p:sync?.profile(c.id),l:w&&data.weeks[w][c.id]};
}
const keyOf=s=>s.c.id+'-'+s.w+'-'+(s.l.version||1)+(s.p?'-learner-'+s.p.scope:'');
const getDone=s=>read('done-'+keyOf(s),[]);
const result=s=>read('best-'+keyOf(s),null);
const starButton=c=>`<button class="star" data-act="star" data-id="${c.id}" aria-label="收藏 ${c.id}" title="收藏班级" aria-pressed="${stars.includes(c.id)}">${ic('star',21)}</button>`;
function navbar(){
 $('#nav').innerHTML=views.map(([v,label,icon,url])=>`<a href="${url}" data-route ${tab===v?'aria-current="page"':''}>${ic(icon)}${label}</a>`).join('');
 $('#share').innerHTML=ic('qr',21)+'<span>分享</span>';
 foot.innerHTML=`<span>易启阅读 · YIQI READING</span><button data-act="help">${ic('info',16)} 使用说明</button><button data-act="qr">${ic('qr',16)} 学习站二维码</button>`;
}

const lastText=s=>s.w===week?'本周':dates(s.w);
// Read the same public list for every family, without sending the selected class,
// the learner, or any task data. The bundled catalog works even when this fails.
const nameFeed='https://yiqi-submit.scentedpaper128.chatgpt.site/api/classes';
const labelsKey='yiqi:catalog:titles:1';
function safeLabels(raw){
 const out=Object.create(null);
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return out;
 for(const id of Object.keys(raw)){
  const label=raw[id];
  if(/^[A-Z][A-Z0-9]{1,11}$/.test(id)&&typeof label==='string'&&label.trim()&&label.length<=48&&!/[<>\x00-\x1F\x7F]/.test(label))out[id]=label;
 }
 return out;
}
let classLabels=safeLabels(null),readingNames=false;
try{classLabels=safeLabels(JSON.parse(localStorage.getItem(labelsKey)));}catch{}
const courseName=c=>classLabels[c.id]||c.name;
function acceptPublicNames(raw){
 if(!raw?.names||typeof raw.names!=='object'||Array.isArray(raw.names))return;
 const next=safeLabels(raw.names),saved=JSON.stringify(next);
 if(saved===JSON.stringify(classLabels))return;
 classLabels=next;
 try{localStorage.setItem(labelsKey,saved);}catch{}
 if(!data||round)return;
 // Update just the text. Keep a parent's half-filled form and any open card.
 if(chosen){
  const c=chosen.c,name=courseName(c),show=$('.banner .course');
  if(show)show.textContent=c.id+' · '+name;
  document.title=c.id+' '+name+' · 易启阅读';
 }else if($('#cards'))renderCards();
}
async function refreshPublicNames(){
 if(readingNames||document.hidden||round)return;
 readingNames=true;
 let timer;
 try{
  if(window.fetch&&window.AbortController){
   const ctl=new AbortController();
   timer=setTimeout(()=>ctl.abort(),7200);
   const response=await fetch(nameFeed,{method:'GET',cache:'no-store',mode:'cors',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:ctl.signal});
   if(response.ok)acceptPublicNames(await response.json());
  }else{
   const raw=await new Promise((resolve,reject)=>{
    const req=new XMLHttpRequest();
    req.open('GET',nameFeed,true);req.timeout=7200;
    req.onerror=req.ontimeout=req.onabort=reject;
    req.onload=()=>{try{if(req.status!==200)reject();else resolve(JSON.parse(req.responseText));}catch{reject();}};
    req.send();
   });
   acceptPublicNames(raw);
  }
 }catch{}finally{clearTimeout(timer);readingNames=false;}
}

function roomCard(c){
 const s=edition(c);
 const {l,w}=s,done=l?getDone(s).length:0;
 return `<article class="room">
 <a class="entry" data-route href="${link(c)}">
 <div class="row">${avatar(c.avatar)}<div class="descr"><div class="code">${c.id} <span>${esc(courseName(c))}</span></div><div class="topic">${l?esc(l.title):'等待发布'}</div></div></div>
 <div class="summary">${l?`<span>${ic('list',16)} ${w===week?(done?done+'/':'')+l.tasks.length+' 项'+(l.kind==='建议复习'?'复习':'任务'):'往期复习'}</span><span>${ic('game',17)} ${c.phonics?2:1} 个游戏</span>`:'暂无本周任务'}<strong>进入 ${ic('arrow',15)}</strong></div>
 </a>${starButton(c)}</article>`;
}
function gameEntry(s,featured=false,inClass=false){
 const score=featured?null:result(s);
 const hasPostProfile=featured&&sync&&(s?s.p:data.classes.some(c=>c.phonics&&sync.profile(c.id)));
 const cap=featured?(inClass?'听音选字母 · 10 关':hasPostProfile?'听音选字母 · 选班提交':'听音选字母 · 游客不提交'):s.c.id+' · '+(!inClass?(s.p?sync.localLabel(s.p):'游客不提交'):score!==null?'最佳 '+score+'/'+s.l.game.items.length:s.l.game.items.length+' 题');
 const title=featured?'森林拼读邮局':s.l.game.title;
 const startTag=featured?(hasPostProfile?'<a href="../#yiqi" data-sync="post"':'<a href="../"'):`<button data-act="play" data-id="${s.c.id}" data-week="${s.w}"`;
 return `${startTag} class="gamecard ${featured?'featured':''} ${inClass?'inline':''}">
 <span class="gameface">${avatar(featured?0:s.c.avatar)}<span class="gameword"><small>${cap}</small><b>${esc(title)}</b></span></span>
 <span class="gameline">${score!==null&&!inClass?'最佳 '+score+' / '+s.l.game.items.length:featured?ic('sound',15)+' 有声游戏':inClass?(score===null?'答题后看解析':'挑战新成绩'):lastText(s)+'练习'}<strong>${ic('play',13)}${score!==null?'再玩一次':'开始游戏'}</strong></span>
 </${featured?'a':'button'}>`;
}
function renderHome(){
 const game=tab==='games', saved=tab==='saved';
 const heading=game?'游戏乐园':saved?'我的收藏':'每周学习站';
 document.title='易启阅读 · '+heading;
 el.innerHTML=`<section class="hero"><div class="hero-copy">
 <div class="date">${ic('calendar',17)}${dates(week)}</div>
 <h1>${heading}</h1>
 <label class="search">${ic('search',21)}<input id="search" type="search" inputmode="search" enterkeyhint="search" aria-label="搜索班级" placeholder="${game?'搜索游戏名或班级编号':'输入班级编号或课程名称'}" value="${esc(q)}" autocomplete="off"><button type="button" data-act="clear" aria-label="清空搜索" ${q?'':'hidden'}>${ic('close',18)}</button></label>
 </div></section>
 <section class="catalog"><div class="toolbar"><h2>${game?'选择游戏':saved?'已收藏班级':'选择班级'}<small id="count"></small></h2><div class="filters" id="filters"></div></div><div id="cards"></div></section>`;
 renderFilters();
 renderCards();
 $('#search').oninput=e=>{q=e.target.value;$('[data-act=clear]').hidden=!q;renderCards();};
 $('#search').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)e.target.blur();};
}
function renderFilters(){
 $('#filters').innerHTML=['全部',...new Set(data.classes.map(c=>c.group))].map(g=>`<button data-act="filter" data-group="${esc(g)}" aria-pressed="${filter===g}">${esc(g)}</button>`).join('');
}
function renderCards(){
 const mode=tab==='games', saved=tab==='saved';
 const match=t=>t.toLowerCase().replace(/\s/g,'').includes(q.trim().toLowerCase().replace(/\s/g,''));
 const list=data.classes.filter(c=>{
  const {l}=edition(c);
  if((saved&&!stars.includes(c.id))||(filter!=='全部'&&filter!==c.group)||(mode&&!l))return false;
  return match([c.id,courseName(c),c.group,l?.title,l?.game.title,c.id==='ES'?'西语 español 西班牙语':'',c.phonics?'自然拼读 短元音 phonics':l?.review?.soundGroups?'青蛙 自然拼读 ow ea ear phonics 数学 frog life cycle':l?.review?.phonics?'自然拼读 ea phonics':'',c.group==='阅读'?l?.tasks.map(p=>p.join(' ')).join(' '):''].join(' '));
 }).sort((a,b)=>Number(stars.includes(b.id))-Number(stars.includes(a.id)));
 const special=list.filter(c=>c.special);
 const normal=list.filter(c=>!c.special);
 const hasPost=mode&&(filter==='启蒙拼读'||filter==='全部'||list.some(c=>c.phonics))&&(match('森林拼读邮局 短元音 自然拼读 phonics 有声游戏')||list.some(c=>c.phonics));
 $('#count').textContent=mode?list.length+(hasPost?1:0):list.length;
 let html=mode?'<div class="grid games">'+(hasPost?gameEntry(null,true):'')+list.map(c=>gameEntry(edition(c))).join('')+'</div>':
 `<div class="grid">${normal.map(roomCard).join('')}</div>${special.length?`<h3 class="special">专项练习</h3><div class="grid">${special.map(roomCard).join('')}</div>`:''}`;
 if(!list.length&&!hasPost){
  const noFav=saved&&!stars.length;
  html=`<div class="empty">${avatar(1)}<h3>${noFav?'还没有收藏班级':'没有找到匹配的内容'}</h3><p>${noFav?'点亮班级卡片右上角的星星，下次从这里直接进入。':'试试只输入班号中的数字，或切换到全部课程。'}</p>${noFav?'<a data-route class="btn" href="./">去选班级</a>':'<button class="btn" data-act="reset">查看全部</button>'}</div>`;
 }
 $('#cards').innerHTML=html;
}
// Optional review panels for lessons with guided practice. No data is submitted by these cards.
// The pond activity is independent of scored rounds and only uses its own DOM.
function frogSequence(r){
 if(!Array.isArray(r?.life)||r.life.length!==6||r.life.some(row=>!Array.isArray(row)||row.length<3))return '';
 const draw=i=>{
  const pair=svg=>svg+'<g transform="translate(0 64) scale(1 -1)">'+svg+'</g>';
  const eggs=[[31,24],[48,17],[65,24],[42,37],[60,41],[77,34],[25,41]].map(([x,y])=>
   `<g transform="translate(${x} ${y})"><circle r="10" fill="#fbffed" fill-opacity=".82" stroke="#80b4a9" stroke-width="1.4"/><circle r="4.6" fill="#304840"/><circle cx="-1.3" cy="-1.6" r="1.4" fill="#ffffe4"/></g>`).join('');
  const legs=(d,toes,width,color)=>pair(`<g fill="none" stroke-linejoin="round" stroke-linecap="round"><path d="${d}" stroke="#326845" stroke-width="${width+2}"/><path d="${d}" stroke="${color}" stroke-width="${width}"/><path d="${toes}" stroke="#467e43" stroke-width="2.6"/></g>`);
  const tail=i===4?'<path d="M50 26Q62 25 79 32Q67 39 50 38" fill="#bfd56c" stroke="#477c4a" stroke-width="1.7"/>':
   '<path d="M34 22C60 13 66 45 96 23C82 52 59 38 36 42Z" fill="#97bf7a" stroke="#427758" stroke-width="1.7"/><path d="M36 31C60 21 69 47 94 25" stroke="#497750" stroke-width="3" fill="none"/>';
  const hind=i<2?'':i<4?legs('M41 28L50 16L59 22L68 15','M68 15l1-5m-1 5 5-3m-5 3 6 1',5,'#94bd54'):legs('M57 27L42 13L68 12L77 20','M77 20l8-1m-8 1 6-6m-6 6 5 5',9,'#85b940');
  const front=i<3?'':i<4?legs('M30 27L24 14L14 14','M14 14l-5-3m5 3-6 1m6-1-4 5',4.4,'#bcda62'):legs('M34 24L25 8L14 13','M14 13l-4-5m4 5-7-1m7 1-5 4',5.4,'#b4d851');
  const body=i<4?'<path d="M10 32C10 13 34 14 46 26Q51 32 46 38C34 50 10 51 10 32Z" fill="#6a9950" stroke="#335e49" stroke-width="2"/><path d="M29 23q7 1 11 6" fill="none" stroke="#b8d074" stroke-width="3" stroke-linecap="round"/>':
   '<path d="M13 32Q12 17 28 17C43 17 60 13 66 32C60 51 43 47 28 47Q12 47 13 32Z" fill="#a6c93e" stroke="#336d47" stroke-width="2"/><path d="M15 32Q15 24 26 24Q36 24 39 32Q36 40 26 40Q15 40 15 32Z" fill="#bbd75c"/><g fill="#609740"><ellipse cx="46" cy="25" rx="5" ry="3"/><ellipse cx="46" cy="39" rx="5" ry="3"/><circle cx="54" cy="32" r="3.5"/><circle cx="38" cy="32" r="2.5"/></g>';
  const eyes=pair(`<g transform="translate(${i<4?'19 22':'22 20'})"><circle r="${i<4?'4.5':'5.7'}" fill="#fff8c4" stroke="#355d39" stroke-width="1.4"/><circle cx="-1" r="3.1" fill="#173934"/><circle cx="-2" cy="-1.2" r=".95" fill="#fff"/></g>`);
  return `<svg aria-hidden="true" focusable="false" viewBox="0 0 100 64"><ellipse cx="50" cy="35" rx="45" ry="22" fill="#d5f1ea"/><path d="M5 41q4 4 12 3M77 49q10-1 15-6M70 10q7 0 12 3" fill="none" stroke="#87c4b9" stroke-width="2" stroke-linecap="round"/>${i===0?eggs:'<g'+(i===4?' transform="translate(9 6) scale(.81)"':'')+'>'+(i<5?tail:'')+hind+front+body+eyes+'</g>'}</svg>`;
 };
 const order=shuffle([0,1,2,3,4,5]);
 if(order.every((v,i)=>v===i))order.reverse();
 const cards=order.map(i=>`<button type="button" class="pond-tile" data-act="frog-order" data-step="${i}"><i hidden>${i+1}</i>${draw(i)}<b lang="en">${esc(r.life[i][0])}</b><span>${esc(r.life[i][1])}</span></button>`).join('');
 const story=r.life.map((row,i)=>`<li>${draw(i)}<div><b lang="en">${i+1}. ${esc(row[0])}</b><span lang="en">${esc(row[2])}</span></div></li>`).join('');
 return `<section class="pond-sequence" data-count="0">
  <div class="pond-top"><b>按生长顺序点卡片</b><span>自练 · 不计分</span></div>
  <div class="pond-note" role="status" aria-live="polite">先找一找，池塘里的小生命从哪里开始？</div>
  <div class="pond-grid">${cards}</div>
  <ol class="pond-story" hidden>${story}</ol>
  <div class="pond-actions"><button class="pond-speak" data-act="frog-order" type="button" data-mode="speak" hidden>遮住句子</button><button type="button" data-act="frog-order" data-mode="again">重新打乱</button></div>
 </section>`;
}
function frogSequenceClick(button){
 const root=button.closest('.pond-sequence');
 if(!root||button.disabled||!root.isConnected)return;
 const grid=root.querySelector('.pond-grid'),story=root.querySelector('.pond-story'),note=root.querySelector('.pond-note'),speak=root.querySelector('.pond-speak'),top=root.querySelector('.pond-top b');
 const cards=Array.from(grid.querySelectorAll('.pond-tile'));
 const n=Number(root.dataset.count);
 if(button.dataset.mode==='again'){
  const next=shuffle(cards);
  if(next.every((el,i)=>el===cards[i])||next.every((el,i)=>Number(el.dataset.step)===i)){
   const second=next.shift();next.push(second);
   if(next.every((el,i)=>Number(el.dataset.step)===i))next.reverse();
  }
  for(const el of next){
   el.disabled=false;
   el.querySelector('i').hidden=true;
   el.classList.remove('pond-right','pond-try');
   grid.appendChild(el);
  }
  root.dataset.count='0';
  story.hidden=speak.hidden=true;grid.hidden=false;
  story.classList.remove('pond-cover');
  speak.textContent='遮住句子';button.textContent='重新打乱';
  top.textContent='按生长顺序点卡片';
  note.classList.remove('pond-hint');
  note.textContent='卡片已打乱。哪一张是第一步？';
  next[0].focus();
  return;
 }
 if(button.dataset.mode==='speak'){
  if(n!==6)return;
  const hidden=story.classList.toggle('pond-cover');
  speak.textContent=hidden?'显示句子':'遮住句子';
  note.textContent=hidden?'看着六幅图，用英语从头讲一遍。':'先读六句话，再遮住句子试着复述。';
  return;
 }
 if(n>=6||!cards.includes(button))return;
 const i=Number(button.dataset.step);
 for(const el of cards)el.classList.remove('pond-try');
 if(i!==n){
  const hints=['最早是一团小小的卵。','找只有尾巴、还没有长腿的小蝌蚪。','先在靠近尾巴的地方长出一对后腿。','现在找四条腿都长好、尾巴还很长的那张。','找四条腿都长好、只剩短尾巴的小青蛙。','最后，尾巴完全消失了。'];
  note.classList.add('pond-hint');
  note.textContent='再想想。'+hints[n];
  button.classList.add('pond-try');
  return;
 }
 note.classList.remove('pond-hint');
 root.dataset.count=String(n+1);
 button.classList.add('pond-right');button.disabled=true;
 button.querySelector('i').hidden=false;
 if(n<5){
  note.textContent='第 '+(n+1)+' 步对啦！'+button.querySelector('b').textContent+' 之后是哪一张？';
  return;
 }
 grid.hidden=true;story.hidden=speak.hidden=false;
 top.textContent='六步都排对了！';
 note.textContent='先读六句话，再遮住句子试着复述。';
 root.querySelector('[data-mode="again"]').textContent='再玩一次';
 note.setAttribute('tabindex','-1');
 note.focus({preventScroll:true});
 const box=root.closest('#dialog');
 if(box)box.scrollTop=0;
}

const frogCards = [
 ['life','青蛙生长排序','给 6 张图排序，再遮住句子讲一遍','game'],
 ['spelling','听写与词性','10 个词，猜一猜 fly 的两种用法','list'],
 ['soundGroups','OW、EA 和 EAR','先分组，再核对读音','book'],
 ['building','猜前缀，找意思','bi-、tri-、re- 和生活中的词','star'],
 ['math','用英语读算式','7 道板书题和 1 道减法题','check'],
 ['calendar','今天星期几','昨天、今天、明天，换一天试试','calendar'],
 ['retell','故事复述','用四个问题，讲讲绘本里的故事','book'],
 ['family','本节课学习反馈','给家长的家庭复习建议','info']
];
function frogReview(key,r,idx,line,play,reveal,page){
 if(key==='life')return frogSequence(r);
 if(key==='calendar'){
  const weekEN=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
  const currentDate=new Date(Date.now()+8*3600000);
  const today=currentDate.getUTCDay();
  const i=(idx==null||!Number.isInteger(idx)||idx<0||idx>6)?today:idx;
  const names=['昨天','今天','明天'];
  const questions=['What day was it yesterday?','What day is it today?','What day will it be tomorrow?'];
  const frames=['Yesterday was','Today is','Tomorrow will be'];
  const example=['Yesterday I read a book.','Today I’m playing with my friends.','Tomorrow I will go to the park.'];
  const title=i===today?'北京时间 · '+(currentDate.getUTCMonth()+1)+' 月 '+currentDate.getUTCDate()+' 日':'假设今天是星期'+('日一二三四五六'[i]);
  return `<div class="guide-card">选一天当作今天。先说出前一天和后一天，再点开核对。</div>
   <div class="pond-week" aria-label="选择星期">${[1,2,3,4,5,6,0].map(j=>`<button ${page(j,'pond-day')} aria-label="选择星期${'日一二三四五六'[j]}" aria-pressed="${j===i}">${'日一二三四五六'[j]}</button>`).join('')}</div>
   <div class="pond-date">${title}<br><strong lang="en">Today is ${weekEN[i]}.</strong></div>
   ${frames.map((f,j)=>`<div class="pond-prompt"><small>${names[j]}</small>${line(questions[j])}${reveal(f+' …',line(f+' '+weekEN[(i+j+6)%7]+'.'))}</div>`).join('')}
   ${reveal('再说一说自己的安排',`<p>下面是例句。试着换成自己的活动。</p>`+example.map(t=>line(t)).join(''))}
   ${i!==today?`<button ${page(today,'btn soft')}>回到今天</button>`:''}`;
 }
 if(key==='family'){
  return `<div class="family-note"><strong>${esc(r.date)}</strong><h3>${esc(chosen.l.title)}</h3><p>${esc(r.feedback)}</p><h3>从观察到表达</h3><p>小蝌蚪先长出后腿，再长出前腿。幼蛙还留有一小截尾巴。请孩子找一处变化，用英语说给你听。</p><p>把 ow、ea、ear 按读音分类，观察 bi-、tri-、re- 怎样帮助我们猜词义，再用英语读算式、说星期。</p><h3>在家怎么问？</h3><p>${esc(r.parent)}</p>${line('What happens next?')}${line('What day will it be tomorrow?')}<p>先让孩子自己组织语言，必要时只提示一个词。能脱离展板按顺序讲清楚，就是一次很好的练习。</p></div>`;
 }
 if(key==='math'){
  const [expr,ans,readout,tip]=r.math[idx];
  return `<div class="guide-card">${idx===7?'补充练习':'课堂算式'} · 先算一算，再用英语读出完整算式。</div><div class="pond-equation">${esc(expr)} = ?</div>
   ${reveal('核对得数和读法',`<strong class="pond-answer">${esc(expr)} = ${esc(ans)}</strong>${line(readout)}<p>${esc(tip)}</p>`)}
   <div class="pond-bank">${[['+','plus'],['−','minus'],['×','times'],['÷','divided by'],['=','equals']].map(([sign,en])=>`<div><b>${sign}</b> ${line(en)}</div>`).join('')}</div>`;
 }
 if(key==='soundGroups'){
  const [pat,a,first,b,second,label,readout,note]=r.soundGroups[idx];
  const group1=first.split(' '),group2=second.split(' ');
  const word=(t,j)=>{
   const markup=pat==='ea'?esc(t).replace('ea','<span class="ea-mark '+(j?'curved':'straight')+'"><i>e</i><i>a</i></span>'):esc(t).replace(pat,pat==='ow'&&j?'<span class="ea-mark straight"><i>o</i><i>w</i></span>':'<b class="pond-sound">'+pat+'</b>');
   return englishVoice?`<button lang="en" data-act="read" data-text="${esc(t)}" aria-label="听读 ${esc(t)}">${markup}${ic('sound',15)}</button>`:`<span lang="en">${markup}</span>`;
  };
  return `<div class="guide-card">${esc(pat.toUpperCase())} · ${esc(label)}。先读每个词，按 ${esc(a)} 和 ${esc(b)} 里的读音分成两组。</div>
   <div class="pond-mix">${shuffle([...group1,...group2]).map(t=>englishVoice?`<button lang="en" data-act="read" data-text="${esc(t)}">${esc(t)} ${ic('sound',14)}</button>`:`<span lang="en">${esc(t)}</span>`).join('')}</div>
   ${reveal('分好组了，核对一下',[group1,group2].map((group,j)=>`<section class="ea-set ${j?'short':''}"><h3>和 ${esc(group[0])} 一组</h3><div>${group.map(t=>word(t,j)).join('')}</div></section>`).join('')+`<p>${esc(note)}</p>`)}
   <div class="try-en">读一读这句话${line(readout)}</div>`;
 }
 if(key==='building'){
  const [pre,meaning,w1,h1,s1,w2,h2,s2]=r.building[idx];
  const mark=w=>esc(w).replace(new RegExp('(^| )'+pre.slice(0,-1),'g'),'$1<em>'+pre.slice(0,-1)+'</em>');
  return `<div class="guide-card">观察两个例子，猜一猜开头的 ${esc(pre)} 表示什么。</div>
   <div class="pond-prefix"><strong lang="en">${mark(w1)}</strong>${line(s1)}
    <strong lang="en">${mark(w2)}</strong>${line(s2)}</div>
   ${reveal('看构词线索',`<p><b>${esc(pre)} 在这里表示“${esc(meaning)}”。</b></p><p>${esc(w1)} · ${esc(h1)}</p><p>${esc(w2)} · ${esc(h2)}</p>`)}`;
 }
 if(key==='retell'){
  const [phase,question,clue,starter]=r.retell[idx];
  return `<div class="guide-card">讲绘本里的故事，先不看展板。说完这一段再翻到下一张。</div>
   <div class="situation"><b>${esc(phase)}</b>${line(question,'large')}</div>
   ${reveal('给我一点提示',`<p>${esc(clue)}</p>${line(starter)}`)}
   <p>先想一想角色的表情和动作，再用自己的话讲。</p>`;
 }
 return '';
}

function reviewPanel(r){
 if(!r?.life&&(!r?.scenes||!r?.words))return '';
 const toggle=(k,topic,detail,icon)=>`<button data-act="review" data-key="${k}"><span>${ic(icon,19)}</span><span><b>${esc(topic)}</b><small>${esc(detail)}</small></span>${ic('right',17)}</button>`;
 if(r.life)return `<section class="review-menu"><h3>课后复习卡</h3>${frogCards.map(([key,label,sub,icon])=>toggle(key,label,key==='family'?r.date+' · 给家长':sub,icon)).join('')}</section>`;
 return `<section class="review-menu"><h3>课后复习卡</h3>
  ${toggle('words','派对词汇翻卡',r.words.length+' 个新词与例句','book')}
  ${toggle('spelling','听写与词性',r.spelling.length+' 个词，放进句子里读','list')}
  ${toggle('scenes','派对口语卡','5 种派对和一个下雨天','star')}
  ${toggle('negatives','怎么说“不”？','No · not · never','check')}
  ${toggle('phonics','ea 拼读卡','8 个单词，两种读音','book')}
  ${toggle('family','本节课学习反馈',r.date+' · 给家长','info')}</section>`;
}
let englishVoice;
function findLocalEnglish(){
 try{
  const vs=window.speechSynthesis.getVoices().filter(v=>v.localService&&/^en(-|_|$)/i.test(v.lang));
  return vs.find(v=>/^en(-|_)US$/i.test(v.lang))||vs[0];
 }catch{}
}
function playReading(b){
 const voice=findLocalEnglish();
 if(!voice){toast('当前设备未找到英文语音，请参考课堂示范。');return;}
 try{
  const u=new SpeechSynthesisUtterance(b.dataset.text);
  u.lang=voice.lang;u.voice=voice;u.rate=.8;
  u.onerror=e=>{if(!['canceled','interrupted'].includes(e.error))toast('本机暂时无法播放，请参考课堂示范。');};
  speechSynthesis.cancel();speechSynthesis.speak(u);
 }catch{toast('本机暂时无法播放，请参考课堂示范。');}
}
function showReview(key,idx){
 const r=chosen?.l?.review;
 if(!r)return;
 const isFrog=!!r.life,option=isFrog&&frogCards.find(row=>row[0]===key);
 if(isFrog?!option:!['words','spelling','scenes','negatives','phonics','family'].includes(key))return;
 const names={words:'派对词汇翻卡',spelling:'听写与词性',scenes:'派对口语卡',negatives:'怎么说“不”？',phonics:'ea 拼读卡',family:'本节课学习反馈'};
 const entries=r[key],nav=Array.isArray(entries)&&!['phonics','life'].includes(key);
 const play=t=>englishVoice?`<button class="read-word" aria-label="听读 ${esc(t)}" data-act="read" data-text="${esc(t)}">${ic('sound',19)}</button>`:'';
 const line=(t,cl='')=>`<div class="line-en ${cl}"><span lang="en">${esc(t)}</span>${play(t)}</div>`;
 const reveal=(label,content)=>`<details class="flip"><summary>${esc(label)}</summary><div>${content}</div></details>`;
 const page=(i,type)=>`data-act="review" data-key="${key}" data-index="${i}" class="${type}"`;
 if(nav)idx=((idx||0)+entries.length)%entries.length;
 let body='';
 if(isFrog&&key!=='spelling'){body=frogReview(key,r,idx,line,play,reveal,page);}
 else if(key==='family'){
  body=`<div class="family-note"><strong>${esc(r.date)}</strong><h3>${esc(chosen.l.title)}</h3><p>${esc(r.feedback)}</p><p>结合 No、not 和 never，孩子们练习礼貌拒绝、说明当前状态和描述从不做的事。拼读时，以 sea 和 head 为线索比较 ea 的读音。</p><h3>在家怎么问？</h3><p>${esc(r.parent)}</p><h3>复述时可以这样开头</h3>${line('First, I get an invitation.')}<p>接着试用 Next、Then 和 Finally，带着展板讲一遍，再试着离开展板自己讲。</p></div>`;
 }else if(key==='phonics'){
  const mark=(t,i)=>esc(t).replace('ea','<span class="ea-mark '+(i?'curved':'straight')+'"><i>e</i><i>a</i></span>');
  body=`<div class="guide-card">先看单词，把它们读给家长听。再说说哪一组和 sea 同音，哪一组和 head 同音。</div>`+
   entries.map((words,i)=>`<section class="ea-set ${i?'short':''}"><h3>${i?'短音 e':'长音 e'} · ${esc(words[0])}</h3><div>${words.map(t=>englishVoice?`<button lang="en" data-act="read" data-text="${esc(t)}" aria-label="听读 ${esc(t)}">${mark(t,i)}${ic('sound',15)}</button>`:`<span lang="en">${mark(t,i)}</span>`).join('')}</div></section>`).join('')+
    `<div class="try-en">读句子，找出两种读音${line('We eat bread at the beach.')}</div>`+
    reveal('读完再核对','eat 和 beach 的 ea 读长音 e。bread 的 ea 和 head 一样，读短音 e。');
 }else{
  const [word,pos,meaning,example,note]=entries[idx];
  if(key==='scenes'){
   body=`<div class="scene-buttons">${entries.map(([label],i)=>`<button ${page(i,'scene-tab')} aria-pressed="${i===idx}">${esc(label)}</button>`).join('')}</div><div class="guide-card">先猜情境，再说活动和物品。每个问题都可以有不同答案。</div>
    <div class="situation">${line(pos,'large')}</div>
    ${line('What can we do?')}${reveal('说完再看活动示例',line(meaning))}
    ${line('What do we need?')}${reveal('说完再看物品示例',line(example))}`;
  }else if(key==='negatives'){
   body=`<div class="guide-card">听家长提问，试着用 No、not 或 never 来回答。</div>
    <div class="situation">${line(meaning,'large')}</div><strong>${esc(pos)}</strong>
    ${reveal('我说好了，看看示例',line(example)+`<p>这句用 <b>${esc(word)}</b>。</p>`)}`;
  }else{
   body=`<div class="guide-card">先读单词，再猜词义和词性。合上卡片试着自己造句。</div>
    <div class="word-face">${line(word,'large')}</div>
    ${reveal('翻开看词性、词义和例句',`<b class="pos">${esc(pos)}</b><p>${esc(meaning)}</p>${example.split(' / ').map(t=>line(t)).join('')}${note?`<p>${esc(note)}</p>`:''}`)}`;
  }
 }
 const html=`<section class="review-deck"><h2 id="modal-title">${esc(isFrog?option[1]:names[key])}</h2>
 ${body}${nav?`<div class="card-steps"><button ${page(idx-1,'prev-card')}>上一张</button><span>${idx+1} / ${entries.length}</span><button ${page(idx+1,'next-card')}>${idx===entries.length-1?'回第一张':'下一张'}</button></div>`:''}
 ${englishVoice&&!['family','life','retell'].includes(key)?'<small class="audio-note">点喇叭听本机英文示范</small>':''}</section>`;
 if(!modal.hidden&&$('#dialog .review-deck')){
  $('#dialog .review-deck').outerHTML=html;
  $('#dialog').scrollTop=0;
  $('#dialog .dismiss').focus();
 }else openDialog(html);
}
function stageHeader(g,id){
 if(!g.stages||id==null)return '';
 const part=Math.floor(id/(g.items.length/g.stages.length));
 return `<div class="party-step">第 ${part+1} 关 <span>${esc(g.stages[part])}</span></div>`;
}
function stageResults(g,r){
 if(r.retry||!g.stages)return '';
 const n=g.items.length/g.stages.length;
 return `<div class="party-results">${g.stages.map((title,i)=>`<span>${esc(title)} <strong>${r.answers.filter(([j,a])=>Math.floor(j/n)===i&&a===1).length} / ${n}</strong></span>`).join('')}</div>`;
}

function classView(s){
 const {c,l,w,all}=s;
 document.title=c.id+' '+courseName(c)+' · 易启阅读';
 const current=w===week;
 const picker=all.length>1?`<label class="picker">${ic('calendar',16)}<select id="picker" aria-label="切换学习周">${all.map(d=>`<option value="${d}" ${w===d?'selected':''}>${d===week?'本周 · ':d.slice(0,4)+'年 '}${dates(d)}</option>`).join('')}</select>${ic('down',16)}</label>`:w?`<span class="period">${ic('calendar',17)} ${current?'本周 · ':w.slice(0,4)+'年 '}${dates(w)}</span>`:'';
 el.innerHTML=`<section class="inside">
 <div class="tools"><a href="./" data-route class="return">${ic('back',19)} 切换班级</a><div class="right">${starButton(c)}<button data-act="copy" class="shareclass">${ic('copy',16)} 复制班级链接</button></div></div>
 <div class="banner">${avatar(c.avatar)}<div><span class="course">${c.id} · ${esc(courseName(c))}</span><h1>${l?esc(l.title):'暂未发布'}</h1>${picker}</div></div>
 ${sync?sync.panel(s):'<div class="note">在线提交暂不可用，请刷新页面后再试。当前仅支持游客练习。</div>'}
 ${!l?'<div class="note">本班还没有发布学习内容。</div>':`
 ${!current?`<p class="note">${all.includes(week)?'正在查看往期内容。<a href="'+link(c)+'" data-route>回到本周</a>':'本周内容还未发布，可以先复习最近一期。'}</p>`:''}
 <div class="panels"><section class="tasks panel">
 <div class="tasktop"><h2>${ic('list',23)} ${esc(l.kind)}</h2><span id="progress"></span></div>
 <div class="track"><i id="fill"></i></div>
 ${l.kind==='建议复习'?'<p class="optional">以下内容供自主复习，可按需选做。</p>':''}
 <div class="tasklist">${l.tasks.map(([t,d],i)=>`<label class="item"><input type="checkbox" data-task="${i}" ${getDone(s).includes(i)?'checked':''}><span class="tick">${ic('check',18)}</span><span><b>${esc(t)}</b><span class="taskdesc">${esc(d)}</span></span></label>`).join('')}</div>
 <p class="privacy">${ic('info',15)} ${persist?(s.p?'此处显示本机进度。老师能看到已提交的记录。':'未登记的游客练习不向老师提交。'):'当前浏览器只能临时记录进度。'}</p></section>
 <aside class="shelf panel"><h2>${ic('game',24)} 互动游戏</h2>${l.game.stages?`<div class="stage-hint">${l.game.stages.length} 关共 ${l.game.items.length} 题，完成整轮后记分。</div>`:''}${gameEntry(s,false,true)}${c.phonics?gameEntry(null,true,true):''}<a class="more" data-route href="${gamesURL}">去游戏乐园 ${ic('right',16)}</a>${reviewPanel(l.review)}</aside></div>`}
 </section>`;
 if(l)refreshMeter();
 if(l?.review)findLocalEnglish();
 if($('#picker'))$('#picker').onchange=e=>go(link(c,e.target.value));
}
function refreshMeter(){
 const a=getDone(chosen).length,b=chosen.l.tasks.length;
 $('#progress').textContent=(a===b?'全部完成！ ':'已完成 ')+a+' / '+b;
 $('#fill').style.width=(a/b*100)+'%';
}
function route(top=true){
 if(!data)return;
 round=null;chosen=null;
 const p=new URLSearchParams(location.search),c=data.classes.find(x=>x.id===(p.get('c')||'').toUpperCase());
 const dest=views.find(v=>v[0]===p.get('view'))?.[0]||'home';
 if(tab!==dest){q='';filter='全部';}
 tab=dest;navbar();
 if(c){chosen=edition(c,p.get('w'));classView(chosen);}
 else renderHome();
 if(top)window.scrollTo(0,0);
}
function go(url){history.pushState(null,'',url);route();}
window.addEventListener('popstate',()=>{closeDialog();route();});
document.addEventListener('change',e=>{
 if(e.target.matches('[data-task]')&&chosen){
  if(sync&&!sync.askGuest()){e.target.checked=!e.target.checked;return;}
  if(sync&&!sync.matching(chosen)){route(false);toast('孩子已切换，请重新确认。');return;}
  const next=[...document.querySelectorAll('[data-task]:checked')].map(x=>+x.dataset.task);
  write('done-'+keyOf(chosen),next);refreshMeter();
  sync?.record(chosen,'task',[+e.target.dataset.task,Number(e.target.checked)]);
  if(next.length===chosen.l.tasks.length)toast('完成啦！今天也很棒。');
 }
});

function shuffle(arr) {
 const v=arr.slice();
 for(let i=v.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[v[i],v[j]]=[v[j],v[i]];}
 return v;
}
function startRound(s,missed){
 if(!s?.l)return;
 if(sync&&!sync.matching(s)){route(false);toast('孩子已切换，请重新选择。');return;}
 if(!missed){history.pushState({playing:true},'',location.href);}
 const ids=missed||s.l.game.items.map((_,i)=>i);
 round={s,ids,i:0,wrong:[],answers:[],retry:!!missed,locked:false};
 showQuestion();
}
function showQuestion(){
 const r=round,g=r.s.l.game,step=r.i+1;
 if(sync&&!sync.matching(r.s)){route(false);toast('孩子已切换，已退出本轮。');return;}
 const item=g.items[r.ids[r.i]];
 const finish=!item;
 r.locked=false;
 const total=r.ids.length;
 const correct=total-r.wrong.length;

 const message=correct===total?(r.retry?'错题都学会了！':'全部答对啦！'):correct?'继续加油！':'再试一次吧！';
 document.title=g.title+' · 易启阅读';
 el.innerHTML=`<section class="quiz">
 <div class="tools"><button data-act="leave" class="return">${ic('back',18)} ${chosen?'回班级':'回游戏乐园'}</button><span>${r.s.c.id} · ${r.s.p?sync.localLabel(r.s.p):'游客未提交'} · ${r.retry?'错题再练':lastText(r.s)+'练习'}</span></div>
 <div class="quizbox panel">
 <div class="quiztop">${avatar(r.s.c.avatar)}<h1>${esc(g.title)}</h1><span>${Math.min(step,total)} / ${total}</span></div>
 <div class="segments">${r.ids.map((id,i)=>`<i class="${i<r.i?(r.wrong.includes(id)?'wrong':'ok'):i===r.i?'now':''}"></i>`).join('')}</div>
 ${stageHeader(g,r.ids[r.i])}
 ${finish?`<div class="score">${avatar(correct===total?14:15)}<h2>${message}</h2><p>这次答对了 <b>${correct}</b> / ${total} 题</p>${stageResults(g,r)}
 ${r.wrong.length?'<button class="btn" data-act="retry">'+ic('replay',17)+' 再练 '+r.wrong.length+' 道错题</button>':''}
 <button class="btn ${r.wrong.length?'soft':''}" data-act="restart">${ic('replay',17)} 再玩一轮</button>
 <button data-act="leave" class="more">${chosen?'返回学习任务':'返回游戏乐园'}</button></div>`:
 `<h2 id="question" tabindex="-1">${esc(item[0])}</h2>
 <div class="answers">${shuffle([1,2,3]).map((x,i)=>`<button class="choice" data-act="answer" data-x="${x}"><span>${'ABC'[i]}</span>${esc(item[x])}</button>`).join('')}</div>
 <div id="feedback" aria-live="polite"></div>`}
 </div>${finish&&sync?sync.panel(r.s,true):''}</section>`;
 window.scrollTo(0,0);
}
function answer(btn){
 const r=round;
 if(!r||r.locked||r.i>=r.ids.length)return;
 if(sync&&!sync.matching(r.s)){route(false);toast('孩子已切换，已退出本轮。');return;}
 r.locked=true;
 const index=r.ids[r.i],item=r.s.l.game.items[index],correct=btn.dataset.x==='1';
 document.querySelectorAll('.choice').forEach(b=>{
  b.disabled=true;
  if(b.dataset.x==='1')b.classList.add('correct');
  else if(b===btn)b.classList.add('incorrect');
 });
 r.answers.push([index,Number(btn.dataset.x)]);
 if(!correct)r.wrong.push(index);
 if(r.answers.length===r.ids.length){
  if(!r.retry)write('best-'+keyOf(r.s),Math.max(result(r.s)||0,r.ids.length-r.wrong.length));
  sync?.record(r.s,r.retry?'retry':'game',r.answers);
 }
 $('.segments .now').className=correct?'ok':'wrong';
 $('#feedback').innerHTML=`<div class="explain ${correct?'':'learn'}"><strong>${correct?'答对了！':'正确答案是 '+esc(item[1])}</strong><p>${esc(item[4])}</p></div>
 <button data-act="next" class="btn next">${r.i+1===r.ids.length?'看看成绩':'下一题'} ${ic('arrow',18)}</button>`;
 const more=$('.next');
 if(more.getBoundingClientRect().bottom>innerHeight-10)more.scrollIntoView({block:'end',behavior:'smooth'});
}
const mainURL=new URL('./',location.href).href;
function openDialog(content){
 focusBack=document.activeElement;
 $('#dialog').innerHTML='<button class="dismiss" aria-label="关闭" data-act="close">'+ic('close',23)+'</button>'+content;
 modal.hidden=false;document.body.classList.add('popup');
 $('.dismiss').focus();
}
function closeDialog(){
 if(modal.hidden)return;
 modal.hidden=true;document.body.classList.remove('popup');$('#dialog').innerHTML='';focusBack?.focus();
}
function qrDialog(){
 openDialog(`<h2 id="modal-title">易启阅读 · 每周学习站</h2><img class="qr" src="entrance.png" alt="学习站入口二维码"><p>微信扫一扫，或长按识别二维码。<br>每周都用同一个入口。</p><button class="btn" data-act="copyhome">${ic('copy',17)} 复制学习站链接</button>`);
}
function help(){
 openDialog(`<h2 id="modal-title">学习站怎么用？</h2>
 <div class="tips"><b>找到自己的班级</b><p>输入班号，例如 029，点亮卡片上的星星。下次从「我的收藏」进入。</p>
 <b>查看每周任务</b><p>按北京时间周一至周日显示。学习内容由老师发布，往期可在班级页的日期栏切换。视频、学习册请用老师已发的材料。</p>
 <b>完成练习</b><p>学完一项点一下圆圈。小游戏答完可再练错题。有声游戏请打开媒体音量，登记后，完整一轮会自动提交，网络不通时请回班级重试。</p>
 <b>自动提交</b><p>选班后，监护人填写课堂英文名并勾选同意。新增任务勾选和每轮答题会自动交给老师，过去的游客记录不会补传。共用设备请先核对孩子的英文名，换人请点「切换或退出」。同名孩子请分别使用不同昵称。更换设备或清除缓存会产生新的记录。</p>
 <b>网络不通时</b><p>待补交的记录保留在本机。联网重试，或把微信回执单独发给老师。清除浏览器数据可能导致待补交记录丢失。</p></div>`);
}
async function copyLink(url){
 try{
  await navigator.clipboard.writeText(url);
  closeDialog();toast('链接已复制，可以粘贴到微信了');
 }catch{
  openDialog(`<h2 id="modal-title">长按复制链接</h2><textarea aria-label="分享链接" readonly>${esc(url)}</textarea>`);
  $('textarea').focus();$('textarea').select();
 }
}
document.addEventListener('keydown',e=>{
 if(modal.hidden)return;
 if(e.key==='Escape')closeDialog();
 if(e.key==='Tab'){
  const f=Array.from($('#dialog').querySelectorAll('button:not([hidden]):not(:disabled),input:not(:disabled),textarea,a[href]'));
  if((!e.shiftKey&&document.activeElement===f[f.length-1])||(e.shiftKey&&document.activeElement===f[0])){
   e.preventDefault();(e.shiftKey?f[f.length-1]:f[0]).focus();
  }
 }
});
document.addEventListener('click',e=>{
 if(e.target===modal){closeDialog();return;}
 if(e.target.closest('a.featured')&&chosen&&sync&&!sync.askGuest()){e.preventDefault();return;}
 const a=e.target.closest('[data-route]');
 if(a&&data&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey){
  e.preventDefault();
  let url=a.getAttribute('href');
  if(url==='./'&&!chosen){filter='全部';q='';}
  if(round)history.replaceState(null,'',url),route();
  else go(url);
  return;
 }
 const b=e.target.closest('[data-act]');
 if(!b||b.disabled)return;
 const {act,id,group,week:w}=b.dataset;
 switch(act){
  case 'frog-order':frogSequenceClick(b);break;
  case 'review':englishVoice=findLocalEnglish();showReview(b.dataset.key,b.dataset.index===undefined?undefined:Number(b.dataset.index));break;
  case 'read':playReading(b);break;
  case 'filter':
   filter=group;document.querySelectorAll('[data-act=filter]').forEach(f=>f.setAttribute('aria-pressed',f.dataset.group===filter));renderCards();break;
  case 'reset':filter='全部';renderFilters();q='';$('#search').value='';$('[data-act=clear]').hidden=true;renderCards();break;
  case 'clear':e.preventDefault();q='';$('#search').value='';b.hidden=true;renderCards();$('#search').focus();break;
  case 'star':{
   stars=stars.includes(id)?stars.filter(x=>x!==id):[id,...stars];write('stars',stars);
   b.setAttribute('aria-pressed',stars.includes(id));
   if(tab==='saved'&&!chosen)renderCards();
   if(persist)toast(stars.includes(id)?id+' 已加入我的收藏':'已取消收藏 '+id);
   break;
  }
  case 'play':if(sync&&!sync.askGuest())break;startRound(edition(data.classes.find(c=>c.id===id),w));break;
  case 'answer':answer(b);break;
  case 'next':if(round?.locked){round.i++;showQuestion();}break;
  case 'restart':if(round){const s=round.s;round={s,ids:s.l.game.items.map((_,i)=>i),i:0,wrong:[],answers:[],locked:false,retry:false};showQuestion();}break;
  case 'retry':if(round?.wrong.length)startRound(round.s,round.wrong);break;
  case 'leave':if(history.state?.playing)history.back();else route();break;
  case 'qr':qrDialog();break;
  case 'help':help();break;
  case 'copy':copyLink(new URL(link(chosen.c),mainURL).href);break;
  case 'copyhome':copyLink(mainURL);break;
  case 'close':closeDialog();break;
  case 'reload':loadData();break;
 }
});
let loadedAt=0;
const statusBox=$('#network-note');
function showStale(on){
 if(statusBox)statusBox.hidden=!on;
}
function startLessons(value){
 if(!value?.weeks||!Array.isArray(value.classes)||!value.classes.length)throw Error('invalid');
 const before=data,first=!data;
 if(!round&&(first||monday()!==week||JSON.stringify(data)!==JSON.stringify(value))){
  data=value;week=monday();
  const draft=$('#learner-name');
  const saved=draft?{value:draft.value,consent:$('#consent').checked,focused:draft===document.activeElement}:null;
  try{
   route(first);if(first)sync?.resume();
   const input=$('#learner-name');
   if(input&&saved){input.value=saved.value;$('#consent').checked=saved.consent;if(saved.focused)input.focus();}
  }
  catch(e){data=before;if(before)route(false);throw e;}
 }
}
function readLessons(){
 const url='./weekly.json?catalog=20261231c&t='+Math.floor(Date.now()/300000);
 if(window.fetch)return fetch(url,{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('weekly');return r.json();});
 return new Promise((resolve,reject)=>{
  const req=new XMLHttpRequest();req.open('GET',url,true);req.timeout=7000;
  req.onload=()=>{try{if(req.status!==200)throw Error('weekly');resolve(JSON.parse(req.responseText))}catch(e){reject(e)}};
  req.onerror=req.ontimeout=reject;req.send();
 });
}
async function loadData(){
 if(live||round)return;
 live=true;
 let timer;
 try{
  const next=await Promise.race([readLessons(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('timeout')),7500);})]);
  if(!round){startLessons(next);loadedAt=Date.now();showStale(false);}
 }catch{
  showStale(true);
  if(!data)el.innerHTML='<div class="empty"><h2>暂时没能载入班级</h2><p>请检查网络，或用手机浏览器重新打开。</p><button data-act="reload" class="btn">重新加载</button></div>';
 }finally{clearTimeout(timer);live=false;}
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&(Date.now()-loadedAt>300000||week!==monday()))loadData();});
window.addEventListener('pageshow',event=>{if(event.persisted)loadData();});
window.addEventListener('online',()=>loadData());
try{
 const seed=document.getElementById('published-lessons');
 if(seed)startLessons(JSON.parse(seed.textContent));
}catch{}
loadData();

refreshPublicNames();
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshPublicNames();});
window.addEventListener('pageshow',e=>{if(e.persisted)refreshPublicNames();});
window.addEventListener('online',refreshPublicNames);
