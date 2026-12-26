const example=()=>({
 before:new Map(['D0','D1','D2','CLK','READY','GND'].map((a,i)=>[a,String(i+1)])),
 after:new Map([['D0','2'],['D1','3'],['D2','1'],['CLK','4'],['READY','7'],['GND','6']]),
 locks:[],log:[],ignored:[[],[]]})
let s=example(),state,goals,pins,wires,sequence,taken,show=true,editing=false,timer,focus=null
const palette=['#fa7844','#69c2ff','#ffbb4b','#c1cadd','#ffe985','#8eafc4','#f35d4a','#f9f4d3','#c0e6ff','#d89962','#eff7ff','#a9ad68']
let W=1320,span=1260
const label=p=>p===null?'暂存':p, name=n=>n.length>11?n.slice(0,9)+'…':n
const xPos=(i,n)=>(i+.5)*(span/n)+30,xPlug=p=>xPos(pins.indexOf(p),pins.length)
const title=x=>'<title>'+esc(x)+'</title>'
const fmt=m=>Array.from(m).map(row=>row.join(',')).join('\n')
const entry=({net,from,to})=>esc(net)+'　'+esc(label(from))+' → '+esc(label(to))
function fixed(n){
 if(s.locks.includes(s.before.get(n)))return true
 try{Rewire.plan(new Map([[n,s.before.get(n)]]),new Map([[n,'temporaryPin0']]))}catch{return true}
 return false
}
function route(){
 const locked=s.locks.filter(p=>[...state.values(),...s.after.values()].includes(p))
 if(!taken.has(null))return Rewire.plan(state,s.after,locked)
 const a=taken.get(null),todo=Array.from(state).find(([n])=>!taken.has(s.after.get(n)))
 if(todo){
   const q=new Map(state),start=[]
   while([...q.values()].includes(null)){
    const next=Array.from(q).find(([n])=>![...q.values()].includes(s.after.get(n)))
    if(!next)break
    const [net,from]=next,to=s.after.get(net);start.push({net,from,to});q.set(net,to)
   }
   if(![...q.values()].includes(null))return start.concat(Rewire.plan(q,s.after,locked))
 }
 const to=pins.find(p=>p!==null&&!taken.has(p)&&!s.locks.includes(p)),q=new Map(state);q.set(a,to)
 return [{net:a,from:null,to},...Rewire.plan(q,s.after,locked)]
}
function derive(){
 state=Rewire.state(s.before,s.log,s.log.length)
 wires=Array.from(s.before.keys())
 goals=new Map(Array.from(s.after).map(([n,p])=>[p,n]))
 pins=[...new Set([...s.before.values(),...s.after.values()])].sort((a,b)=>a.localeCompare(b,'en',{numeric:true}));pins.push(null)
 span=Math.max(1260,pins.length*112);W=span+60
 $('#art').setAttribute('viewBox',`0 0 ${W} 480`);$('#art').style.minWidth=Math.max(795,span*.76)+'px'
 taken=new Map(Array.from(state).map(([n,p])=>[p,n]))
 sequence=route()
}
const hue=n=>palette[wires.indexOf(n)%palette.length]
function board(){
 let m=defs+`<defs><pattern id="graph" width="22" height="22" patternUnits="userSpaceOnUse"><path d="M0 0H22V22" stroke="#85a0bd" opacity=".28" stroke-width=".7" fill="none"/></pattern></defs>`+rect(0,0,W,480,'#152c46')+rect(0,0,W,480,'url(#graph)')
 const next=show&&!editing&&sequence[0],sw=span/pins.length,held=drag?.net
 const socket=(x,y,color)=>pt(x,y,28,'#091829','stroke="#7e99b4" stroke-width="1.2"')+pt(x,y,24,'#394b61','stroke="#15263c" stroke-width="2"')+pt(x,y,17,'url(#steel)')+pt(x,y,14,color||'#091827','stroke="#08192c" stroke-width="3"')
 m+=rect(0,14,W,87,'#a4c3de')+rect(0,101,W,6,'#7792aa')+rect(0,108,W,7,'#0d2136')+rect(0,367,W,99,'#a4c3de')+rect(0,466,W,5,'#7792aa')
 for(const x of [17,W-17])for(const y of [55,415])m+=pt(x,y,8,'url(#steel)','stroke="#435466"')+line(`M${x-3} ${y+3}l6 -6`,'#3c4c60',1.8)
 wires.forEach((n,i)=>{
  const x=xPos(i,wires.length),w=span/wires.length,active=focus===n||next?.net===n,locked=fixed(n)
  m+=`<g data-wire="${i}">`+title(n)+rect(x-w*.47,22,w*.94,68,active?'#e2edf6':'#b6cfe5',4,'stroke="#5c7891"')+text(x,49,esc(name(n)),'#142e49',Math.min(24,w*1.36/n.length),'middle','font-weight="700"')+text(x,75,(locked?'固定 ':'目标 ')+esc(name(s.after.get(n))),'#274663',Math.min(16,w*1.25/(s.after.get(n).length+4)))+socket(x,103,hue(n))+'</g>'
 })
 const hover=drag?near(drag.x,drag.y):-1
 for(const [i,p] of pins.entries()){
  const x=xPlug(p),n=taken.get(p),goal=goals.get(p),active=hover===i,ok=goal===n&&n!=null
  const c=active?(!editing&&taken.has(p)?'#ff9871':'#fff4ac'):next&&next.to===p?'#ffed7a':'#d3e9f6'
  m+=`<g data-slot="${i}">`+title(label(p)+(n?' · '+n:''))+rect(x-sw*.48,375,sw*.96,84,p===null?'#f4d49b':active?'#f6e7cc':'#b6cfe5',5,'stroke="#728ca4"')+
   text(x,413,esc(name(label(p))),'#12304e',Math.min(23,sw*1.35/label(p).length),'middle','font-weight="700"')+
   text(x,440,(ok?'✓ ':'')+esc(n?name(n):'空位'),'#15314c',Math.min(17,sw*1.14/(n?.length||1)))+socket(x,366)
  if(active||next&&next.to===p||held&&(!n||editing)&&p!==state.get(held))m+=pt(x,366,34,'none',`stroke="${c}" stroke-width="3" stroke-dasharray="5 5"`)
  m+='</g>'
 }
 if(next&&!drag){
  const a=xPlug(next.from),b=xPlug(next.to),dir=Math.sign(b-a)
  m+=line(`M${a} 329Q${(a+b)/2} 218 ${b} 325`,'#ffed89',3.5,'class="pulse" stroke-dasharray="8 8"')+curve([[b-15*dir,319],[b,325],[b-3*dir,309]],'#ffed89',3)
 }
 const ordered=[...wires].sort((a,b)=>+(a===held)-+(b===held))
 for(const n of ordered){
  const i=wires.indexOf(n),x=xPos(i,wires.length),color=hue(n),move=held===n
  let end=editing?s.after.get(n):state.get(n),b=move?drag.x:xPlug(end),y=move?drag.y:366
  const dx=Math.min(67,Math.max(20,sw*.29))*((i%2)?-1:1),p=`M${x} 103 C${x} 170 ${x+dx} 163 ${x+dx} 224 S${b} ${y-72} ${b} ${y}`
  const offset=move?15:0
  m+=`<g data-plug="${i}" ${move?'pointer-events="none"':''}>`+title(n+' → '+s.after.get(n))+line(p,'#02112086',20,'transform="translate(6 8)"')+line(p,'#0e2035',16)+line(p,color,12)+line(p,'#ffffff88',2.5,'transform="translate(-2 0)"')+line(p,'transparent',28)
  m+=groupAt(`translate(${b} ${y})`,(move?rect(-5,0,10,21,'url(#brass)',2):'')+rect(-12,-30,24,37,color,4,'stroke="#142537" stroke-width="2"')+rect(-10,-28,5,29,'#ffffff62',2)+rep(3,j=>line(`M-9 ${j*5-27}h18`,'#1f242e6a',1.8))+pt(0,0,9,color,'stroke="#263545" stroke-width="1.8"'))
  if(focus===n||move)m+=pt(b,y,32,'none','stroke="#fff" stroke-width="3"')
  m+='</g>'
 }
 if(editing)m+=rect(0,395,W,65,'#afcbe4')+pins.map(p=>text(xPlug(p),415,esc(name(label(p))),'#142e49',17)+text(xPlug(p),443,esc(name(goals.get(p)||'空位')),'#142e49',16,'middle','font-weight="bold"')).join('')
 $('#art').innerHTML=m
}
function render(){
 derive();board()
 const done=wires.filter(n=>state.get(n)===s.after.get(n)).length,next=sequence[0],complete=!sequence.length
 $('#bar').innerHTML=`<div class="row"><div class="group">${button('动手换线','practice',!editing)+button('拖改目标','target',editing)}</div><b>${editing?'互换目标孔位':`已接对 ${done} / ${wires.length}`}</b></div><span>${editing?'拖动下面的插头到另一个孔，可交换目标。修改后从旧表重新练习。':focus?esc(focus)+'　目标 '+esc(s.after.get(focus))+'，点空孔接入。':'拖下端插头到空位，或先选线再点空孔。'}</span><div class="row">${button(show?'隐藏提示':'显示提示','hint')+button('↶ 撤销','undo')+button('重做','redo')}</div>`
 $('#strip').innerHTML=`<div><div class="mono">已操作 ${s.log.length} 步　/　暂存 ${esc(taken.get(null)||'空')}　/　建议余下 ${sequence.length} 步</div><h2>${editing?'调整上排信号的目标位置':complete?'全部接线已通过核对':show?'下一步　'+entry(next):'根据顶部目标号，完成插线'}</h2></div><div class="row">${button('重新练习','restart')+(editing?button('开始换线','practice','main'):button(timer?'暂停回放':'自动回放','play','',complete?'disabled':'')+button('执行建议 →','advance','main',complete?'disabled':''))}</div>`
 $('#list').innerHTML=(show&&!editing?'<strong>余下工单</strong>'+sequence.map((m,i)=>button((i+1)+'　'+entry(m),'jump:'+i,!i?'first':'')).join(''):'')||''
}
function stop(){clearInterval(timer);timer=null}
function connect(net,p){
 const from=state.get(net)
 if(!net||fixed(net))return note('固定信号不能移动。')
 if(editing){
  if(p===null)return note('暂存位不能作为最终目标。')
  let after=new Map(s.after),old=goals.get(p)
  if(old)after.set(old,s.after.get(net))
  after.set(net,p)
  try{Rewire.plan(s.before,after,s.locks)}catch(err){return note(err.message)}
  remember();s.after=after;s.log=[]
 }else{
  if(from===p)return
  if(taken.has(p))return note('这里已有 '+taken.get(p)+'，请先移到空孔或暂存位。')
  if(s.locks.includes(p))return note('这是保留孔。')
  // A non-temporary destination must obey protected pin names.
  if(p!==null){
   try{Rewire.plan(new Map([[net,s.before.get(net)]]),new Map([[net,p]]))}catch(e){return note(e.message)}
  }
  remember();s.log.push({net,from,to:p})
 }
 focus=null
}
function near(x,y){let best=Infinity,at=-1;pins.forEach((p,i)=>{const d=Math.abs(x-xPlug(p));if(d<best){best=d;at=i}});return y>305&&y<465&&best<span*.5/pins.length?at:-1}
function down(e){
 stop()
 const a=e.target.closest('[data-plug],[data-wire],[data-slot]');if(!a){render();return}
 const {plug,wire,slot}=a.dataset
 if(slot!=null&&focus){connect(focus,pins[slot]);render();return}
 const n=slot!=null?(editing?goals:taken).get(pins[slot]):wires[plug??wire]
 if(!n){render();note('先抓住一根线的插头。');return}
 if(fixed(n)){render();note(n+' 为固定连接。');return}
 focus=n;const [x,y]=pos(e);drag={net:n,x,y,start:[x,y],moved:false}
}
function move(e){const [x,y]=pos(e);drag.x=x;drag.y=y;if(Math.hypot(x-drag.start[0],y-drag.start[1])>5)drag.moved=true;board()}
function up(e){if(e.type==='pointercancel'){focus=null;return}let i=near(drag.x,drag.y);if(drag.moved&&i>=0)connect(drag.net,pins[i]);else if(drag.moved)note('请放到下排的孔位上。')}
function advance(count=1){
 remember();s.log.push(...sequence.slice(0,count));focus=null;derive();if(!sequence.length)stop();render()
}
function action(k,n){
 const was=timer;stop();focus=null
 if(k==='edit'){
  dial(`<h2>编辑接线版本</h2><p>每行填入 信号名,孔号，也可粘贴简单 XDC、QSF、PCF 约束。</p><div class="pair">${[s.before,s.after].map((t,i)=>`<label>${i?'新表 · 目标':'旧表 · 当前'}<textarea rows="10" id="map${i}">${esc(fmt(t))}</textarea><input style="width:100%" type="file" aria-label="选取表格 ${i+1}"></label>`).join('')}</div><label>保留孔　<input id="locks" value="${esc(s.locks.join(' '))}"></label><p id="fail"></p>${button('核查并生成工单','apply','main')}`)
  document.querySelectorAll('dialog input[type=file]').forEach(el=>el.onchange=async()=>{let f=el.files[0];if(f&&f.size<=1048576)el.previousElementSibling.value=await f.text();else $('#fail').textContent='文件不得超过 1 MiB。'})
 }
 if(k==='apply'){
  try{
    const a=Constraints.parse($('#map0').value),b=Constraints.parse($('#map1').value),locks=$('#locks').value.split(/[\s,，]+/).filter(Boolean)
    Rewire.plan(a.nets,b.nets,locks)
    remember();s={before:a.nets,after:b.nets,locks,log:[],ignored:[a.ignored,b.ignored]}
    $('dialog').close();editing=false
    if(a.ignored.length+b.ignored.length)note('已略过非管脚行，导出 JSON 含对应行号。')
  }catch(e){$('#fail').textContent=e.message;return}
 }
 if(k==='hint')show=!show
 if(k==='restart'){remember();s.log=[];editing=false}
 if(k==='practice'||k==='target')editing=k==='target'
 if(k==='reset'){remember();s=example();editing=false;show=true}
 if(k==='swap'){remember();[s.before,s.after]=[s.after,s.before];s.ignored.reverse();s.log=[]}
 if(k==='random'){
  const nets=wires.filter(n=>!fixed(n))
  if(nets.length<2)return note('至少需要两根可移动的线。')
  remember();const places=nets.map(n=>s.after.get(n))
  for(let i=nets.length-1;i>0;i--){const j=Math.floor(Math.random()*i);[places[i],places[j]]=[places[j],places[i]]}
  nets.forEach((n,i)=>s.after.set(n,places[i]));s.log=[]
 }
 if(k==='advance'||k==='jump')return advance(k==='jump'?+n+1:1)
 if(k==='play'&&!was)timer=setInterval(()=>advance(),1100)
 if(k==='export')save('rewire-plan.json',{version:1,from:Object.fromEntries(s.before),to:Object.fromEntries(s.after),locked:s.locks,steps:s.log.concat(sequence),completed:s.log.length,skippedLines:s.ignored})
 render()
}
document.addEventListener('click',e=>{if(['undo','redo'].includes(e.target.dataset.do)){stop();focus=null}},true)
document.addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey){stop();focus=null}},true)
hook()

