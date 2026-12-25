const test=require('node:test'), assert=require('node:assert/strict');
const {plan,state}=require('../src/plan'), {parse}=require('../src/constraints');
function* permute(a){
 if(!a.length)yield [];
 for(const x of a)for(const r of permute(a.filter(y=>y!==x)))yield [x,...r];
}
test('all 720 permutations, reverse and every intermediate state',()=>{
 const p=['1','2','3','4','5','6'], map=a=>new Map(a.map((s,i)=>['data['+i+']',s]));
 for(const order of permute(p)){
   const a=map(p),b=map(order);
   const steps=plan(a,b);
   for(let i=0;i<=steps.length;i++)assert.equal(new Set(state(a,steps,i).values()).size,6);
   assert.deepEqual(state(a,steps,steps.length),b);
   assert.deepEqual(state(b,plan(b,a),99),a);
   assert.ok(steps.every(s=>a.get(s.net)!==b.get(s.net)));
 }
});
test('free-ended chain needs no parking',()=>{
 const a=parse('A,1\nB,2').nets,b=parse('A,2\nB,3').nets;
 assert.deepEqual(plan(a,b).map(s=>s.net),['B','A']);
 assert.throws(()=>plan(a,b,['3']));
 assert.throws(()=>plan(a,b,['4']));
});
test('static constraints, buses and non-pin lines',()=>{
 const x=parse('set_property PACKAGE_PIN P9 [get_ports {d[0]}]\nset_property IOSTANDARD LVCMOS33 [get_ports clk]');
 assert.equal(x.nets.get('d[0]'),'P9');assert.deepEqual(x.ignored,[2]);
 assert.equal(parse('set_location_assignment PIN_AA12 -to LED').nets.get('LED'),'AA12');
 assert.equal(parse('set_property PACKAGE_PIN W5 [get_ports clk] ;# clock').nets.get('clk'),'W5');
 assert.equal(parse('set_io LED P7').nets.get('LED'),'P7');
});
test('unsafe or ambiguous edits fail closed',()=>{
 for(const s of ['A,2\nA,1','A,2\nB,2','source more.tcl','A,2,3',''])assert.throws(()=>parse(s));
 for(const n of ['GND','VCC','3V3','VDD_2','+3V3','+3.3V','-5V','VCCA','VDDA','PGND']) assert.throws(()=>plan(parse(n+',1').nets,parse(n+',2').nets));
 assert.throws(()=>plan(parse('A,1').nets,parse('B,2').nets));
});
test('never silently trim a hash from a pin or turn a row into a comment',()=>{
  for(const x of ['LED,A#1','LED,A#2','LED,A;B','LED,A # label','set_io LED A#1',
      'set_property PACKAGE_PIN A#2 [get_ports LED]','LED,A\nsignal,pin','signal,pin\nsignal,pin\nLED,A'])
    assert.throws(()=>parse(x),undefined,x);
  assert.equal(parse('# sheet\r# second\rsignal,pin\rLED,A1\r').nets.get('LED'),'A1');
  assert.equal(parse('set_io led A9 # status').nets.get('led'),'A9');
  assert.equal(parse('set_property PACKAGE_PIN B8 [get_ports LED];# note').nets.get('LED'),'B8');
});
test('braces, quotes and numeric bus indexes must be complete',()=>{
  for(const x of [
    'set_property PACKAGE_PIN P9 [get_ports {a]',
    'set_property PACKAGE_PIN P9 [get_ports a}]',
    'set_property PACKAGE_PIN P9 [get_ports {data[0}]',
    'set_property PACKAGE_PIN P9 [get_ports [list]]',
    'set_location_assignment PIN_A1 -to "foo',
    'set_location_assignment PIN_A1 -to foo"',
    'set_io DATA[0 P9','data[+1],2','x,P1]','A[foo],2'
  ])assert.throws(()=>parse(x),undefined,x);
  assert.equal(parse('set_location_assignment PIN_A1 -to "bus[2]"').nets.get('bus[2]'),'A1');
  assert.equal(parse('set_property PACKAGE_PIN P8 [get_ports {rom[1][2]}]').nets.get('rom[1][2]'),'P8');
});
test('additional common supply rails and indexed ground labels stay fixed',()=>{
  for(const net of ['AVDD','DVDD','AVSS','DVSS','VCCINT','VCCAUX','GND[1]'])
    assert.throws(()=>plan(parse(net+',P1').nets,parse(net+',P2').nets),/固定/);
  assert.equal(plan(parse('AVDD,P1').nets,parse('AVDD,P1').nets).length,0);
});
test('a 256-lead rotation needs a single parked lead; larger maps are refused',()=>{
  const csv=(n,offset)=>Array.from({length:n},(_,i)=>'D'+i+',P'+((i+offset)%n)).join('\n');
  const before=parse(csv(256,0)).nets,after=parse(csv(256,1)).nets;
  const actions=plan(before,after);
  assert.equal(actions.length,257);
  assert.equal(actions.filter(s=>s.to===null).length,1);
  assert.deepEqual(state(before,actions,257),after);
  assert.throws(()=>parse(csv(257,0)));
});
