'use strict';
const Rewire = (() => {
  // A destination becomes available immediately after its previous lead moves.
  // If all destinations are occupied, the remaining graph consists of cycles.
  const fixed=/^[+\-]?(?:VCC[ADIO]*|VCCINT|VCCAUX|[AD]?VDD[ADIO]*|[AD]?VSSA?|GND|AGND|DGND|PGND|VBUS|VREF|VIN|VSS|VDDIO|NC|RESERVED|[0-9]+(?:\.[0-9]+)?V[0-9]*)(?:$|[0-9_+\-\[].*)/i;
  function plan(before,after,locked=[]) {
    const locks = new Set(locked);
    const current=new Map(before), used=new Set(before.values());
    const allPins=new Set([...used,...after.values()]);
    for(const p of locks)if(!allPins.has(p))throw Error('保留脚未出现在任何表中 · '+p);
    if(before.size!==after.size || used.size!==before.size || new Set(after.values()).size!==after.size)
      throw Error('两表必须一一对应，无重复孔位');
    const todo=new Set();
    for(const [net,p] of before){
      if(!after.has(net)) throw Error('目标缺少信号 · '+net);
      const q=after.get(net);
      if(p===q)continue;
      if(locks.has(p)||locks.has(q)||[net,p,q].some(x=>fixed.test(x)))throw Error('固定连接冲突 · '+net+'  '+p+' → '+q);
      todo.add(net);
    }
    const actions=[];
    let held=null;
    while(todo.size){
      let net=[...todo].find(n=>!used.has(after.get(n)));
      if(net===undefined){
        if(held!==null) throw Error('无可用临时位');
        net=todo.values().next().value;
        held=net;
        actions.push({net,from:current.get(net),to:null});
        used.delete(current.get(net));
        current.set(net,null);
      }else{
        const from=current.get(net), to=after.get(net);
        actions.push({net,from,to});
        if(from===null)held=null;
        used.delete(from); used.add(to); current.set(net,to);todo.delete(net);
      }
    }
    return actions;
  }
  function state(before,actions,count) {
    const r=new Map(before);
    for(const {net,from,to} of actions.slice(0,count)){
      if(r.get(net)!==from||[...r.values()].includes(to)) throw Error('回放冲突');
      r.set(net,to);
    }
    return r;
  }
  return {plan,state};
})();
if(typeof module!=='undefined')module.exports=Rewire;
