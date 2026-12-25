'use strict';
/** Narrow static grammars. Never evaluate constraint files as Tcl. */
const Constraints = (() => {
  const valid = /^[A-Za-z0-9_./:+-]+(?:\[\d+\][A-Za-z0-9_./:+-]*)*$/;
  const commands = /^(?:set_property|set_io|set_location_assignment|create_clock|set_global_assignment|set_instance_assignment)\s/i;
  function parse(source) {
    const pins = new Map(), nets = new Map(), ignored = [];
    let headerSeen=false;
    source.replace(/^\uFEFF/,'').split(/\r\n?|\n/).forEach((raw,i) => {
      const fail = why => { throw new Error('L'+(i+1)+' · '+why); };
      let line=raw.trim();
      if(!line||line.startsWith('#'))return;
      if(/^signal\s*[,\t]\s*pin$/i.test(line)){
        if(headerSeen||nets.size)fail('表头只能在数据之前出现一次');
        headerSeen=true;
        return;
      }
      // P9#1 and P9#2 must never collapse into a single socket named P9.
      // Only recognized constraint statements support end-of-line comments.
      const command=commands.test(line);
      if(command)line=line.replace(/(?:;\s*|\s+)#.*$/,'').trim().replace(/;$/,'').trim();
      if(line.includes('#')||line.includes(';'))fail('不支持内嵌 # 或多条语句，请检查孔号与注释');
      let net,pin,m;
      if((m=line.match(/^set_property\s+PACKAGE_PIN\s+(\S+)\s+\[get_ports\s+(?:\{([^\s{}]+)\}|([^\s{}]+))\]$/i))){
        pin=m[1];net=m[2]??m[3];
      }else if((m=line.match(/^set_location_assignment\s+PIN_(\S+)\s+-to\s+(?:"([^\s"]+)"|([^\s"]+))$/i))){
        pin=m[1];net=m[2]??m[3];
      }else if((m=line.match(/^set_io\s+(\S+)\s+(\S+)$/))){
        [,net,pin]=m;
      }else if(/^(set_property\s+IOSTANDARD\b|create_clock\b|set_global_assignment\b|set_instance_assignment\b)/i.test(line) &&
               !/PACKAGE_PIN|(?:^|\s)(?:LOCATION|PIN_LOCATION)(?:\s|$)/i.test(line)){
        ignored.push(i+1);
        return;
      }else{
        const cells=line.split(/[,\t]/).map(x=>x.trim());
        if(command||cells.length!==2)fail('格式不支持，请导出为 signal,pin');
        [net,pin]=cells;
      }
      if([net,pin].some(s=>s.length>96||!valid.test(s)))
        fail('只接受简单名称和完整的数字总线下标');
      if(pins.has(pin)) fail('重复孔位 '+pin);
      if(nets.has(net)) fail('重复信号 '+net);
      pins.set(pin,net);nets.set(net,pin);
    });
    if(!nets.size||nets.size>256)throw Error('每张表需要 1–256 个信号');
    return {nets,ignored};
  }
  return {parse};
})();
if(typeof module!=='undefined')module.exports=Constraints;
