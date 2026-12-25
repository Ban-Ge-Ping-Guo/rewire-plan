'use strict';
const $ = id => document.getElementById(id);
function download(name, data, type='text/plain;charset=utf-8') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], {type}));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 15000);
}
function esc(s) {
  return String(s).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

let report, pos=0;
function invalidate(message='接线已更改，请重新生成工单。'){
  report=null;
  for(const id of ['pins','steps','hand','skips','count','info'])$(id).textContent='';
  $('action').textContent='待检查';
  $('error').textContent=message;
  for(const id of ['prev','next','export','print','step'])$(id).disabled=true;
}
function build(){
  try {
    const a=Constraints.parse($('a').value), b=Constraints.parse($('b').value);
    const locked=$('lock').value.split(/[\s,，]+/).filter(Boolean);
    const steps=Rewire.plan(a.nets,b.nets,locked);
    report={version:1,locked,from:Object.fromEntries(a.nets),to:Object.fromEntries(b.nets),steps,skippedLines:[a.ignored,b.ignored]};
    $('skips').textContent=report.skippedLines.map((xs,i)=>xs.length?['旧表','新表'][i]+'略过非管脚行 '+xs.join(', '):'').filter(Boolean).join(' · ');
    $('error').textContent='';
    $('info').textContent=steps.length+' 步 · '+steps.filter(x=>x.to===null).length+' 次临时取下';
    $('step').max=steps.length;
    for(const id of ['export','print','step'])$(id).disabled=false;
    draw(0);
  }catch(e){invalidate(e.message)}
}
function describe({net,from,to}){
  if(from===null)return '将 '+net+' 接回 '+to;
  if(to===null)return '临时取下 '+net+' · 来自 '+from;
  return net+'　从 '+from+' 移到 '+to;
}
function draw(i){
  if(!report)return;
  const {from,to,steps}=report;
  pos=Math.max(0,Math.min(i,steps.length));
  const state=Rewire.state(new Map(Object.entries(from)),steps,pos);
  const flip=m=>new Map([...m].map(([s,p])=>[p,s]));
  const now=flip(state), target=flip(Object.entries(to)), step=steps[pos];
  const pins=[...new Set([...Object.values(from),...Object.values(to)])].sort((a,b)=>a.localeCompare(b,'en',{numeric:true}));
  $('pins').innerHTML=pins.map(p=>'<div class="pin '+(step&&(p===step.from||p===step.to)?'focus ':'')+(now.has(p)?'':'empty')+'">'+esc(p)+'<i></i><strong>'+esc(now.get(p)||'空')+'</strong><small>→ '+esc(target.get(p)||'空')+'</small></div>').join('');
  $('hand').textContent='暂存 · '+(now.get(null)||'无');
  $('step').value=pos;$('count').textContent=pos+' / '+steps.length;
  $('action').textContent=step?describe(step):steps.length?'已到达目标布局':'两个版本完全一致';
  $('prev').disabled=!pos;$('next').disabled=!step;
  $('steps').innerHTML=steps.map((s,j)=>'<button data-pos="'+j+'" class="'+(j===pos?'current':j<pos?'done':'')+'">'+(j<pos?'✓ ':'')+(j+1)+'　'+esc(describe(s))+'</button>').join('');
}
function reset(){
  $('a').value='signal,pin\nD0,1\nD1,2\nD2,3\nCLK,4\nREADY,5\nGND,6';
  $('b').value='signal,pin\nD0,2\nD1,3\nD2,1\nCLK,4\nREADY,7\nGND,6';
  // GND is already protected. Do not carry a demo-only socket into imported maps.
  $('lock').value='';build();
}
for(const id of ['a','b','lock'])$(id).oninput=()=>invalidate();
for(const [id,out] of [['f1','a'],['f2','b']]) $(id).onchange=async()=>{
  const file=$(id).files[0];if(!file)return;
  if(file.size>1048576)return invalidate('文件超过 1 MiB');
  $(out).value=await file.text();$(id).value='';invalidate();
};
$('step').oninput=e=>draw(+e.target.value);
$('steps').onclick=e=>{if(e.target.dataset.pos!==undefined)draw(+e.target.dataset.pos)};
$('prev').onclick=()=>draw(pos-1);$('next').onclick=()=>draw(pos+1);
$('undo').onclick=()=>{[$('a').value,$('b').value]=[$('b').value,$('a').value];build()};
$('reset').onclick=reset;$('build').onclick=build;
$('print').onclick=()=>window.print();
$('export').onclick=()=>download('rewire.json',JSON.stringify(report,null,2),'application/json');
reset();
