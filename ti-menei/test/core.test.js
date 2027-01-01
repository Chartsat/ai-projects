const C = require('../web/core.js'), A = require('assert'); const t = (n, f) => { f(); console.log('ok  ' + n); };
const D = C.mi(2026, 12), J = D + 1;
t('ποσά', () => { for (const [i, o] of [['45,5',4550],['45.50',4550],['1.200',120000],['1.234,56',123456],['1,234.56',123456],['1200',120000],['0,99',99],['1.234.567',123456700],['',null],[',',null],['12,',1200],['€ 30',3000]]) A.strictEqual(C.parse(i), o, i);
  A.equal(C.fmt(123456), '1.234,56\u00a0€'); A.equal(C.fmt(-5000), '−50\u00a0€'); A.equal(C.fmt(5), '0,05\u00a0€');
  for (let c = 0; c < 300000; c += 37) A.equal(C.parse(C.fmt(c)), c), A.equal(C.parse(C.toInput(c)), c); });
t('μήνες', () => { A.equal(C.full(D), 'Δεκέμβριος 2026'); A.equal(C.full(J), 'Ιανουάριος 2027'); A.equal(C.acc(C.mi(2027,5)), 'Μάιο'); A.equal(C.nowIdx(new Date(2026,11,31)), D); });
t('μισθός από μήνα και μετά', () => { const s = C.empty(); A.equal(C.salaryAt(s, D), null); C.setSalary(s, D, 120000); C.setSalary(s, D+3, 130000); A.equal(C.salaryAt(s,D-1), null); A.equal(C.salaryAt(s,D+2),120000); A.equal(C.salaryAt(s,D+9),130000); C.setSalary(s,D,125000); A.equal(C.salaryAt(s,D+2),125000); A.equal(s.salary.length,2); });
t('ισοζύγιο μήνα', () => { const s = C.empty(); C.setSalary(s, D, 120000); C.add(s,D,'super',4550,'',false); C.add(s,D,'net',3000,'',true); C.add(s,D,'_inc',50000,'δώρο',false); C.add(s,D,'_save',20000,'',false); C.add(s,D,'_take',1000,'',false);
  s.inst.push({id:'a',name:'x',total:60000,count:12,first:D-4,closed:null});
  { const q=C.month(s,D); A.deepEqual([q.salary,q.extra,q.exp,q.inst,q.save,q.take,q.left],[120000,50000,7550,5000,20000,1000,138450]); } A.equal(C.month(s,J).left,120000-3000-5000); A.equal(C.saved(s,D),19000); });
t('αλλαγή παγίου', () => { const mk=()=>{const s=C.empty(); C.add(s,D,'net',3000,'',true); return s;}; const at=(s,m)=>C.sum(C.entriesOf(s,m,'net'));
  let s=mk(); C.edit(s,s.entries[0].id,D+2,{amt:3500,note:'',rep:true},false); A.deepEqual([D-1,D,D+1,D+2,D+9].map(m=>at(s,m)),[0,3000,3000,3500,3500]);
  s=mk(); C.edit(s,s.entries[0].id,D+2,{amt:3500,note:'',rep:true},true); A.deepEqual([D+1,D+2,D+3].map(m=>at(s,m)),[3000,3500,3000]);
  s=mk(); C.edit(s,s.entries[0].id,D,{amt:3500,note:'',rep:true},true); A.deepEqual([D,D+1].map(m=>at(s,m)),[3500,3000]);
  s=mk(); C.edit(s,s.entries[0].id,D+1,{amt:3500,note:'',rep:false},false); A.deepEqual([D,D+1,D+2].map(m=>at(s,m)),[3000,3500,0]);
  s=mk(); C.remove(s,s.entries[0].id,D+1,false); A.deepEqual([D,D+1,D+2].map(m=>at(s,m)),[3000,0,0]);
  s=mk(); C.remove(s,s.entries[0].id,D+1,true); A.deepEqual([D,D+1,D+2].map(m=>at(s,m)),[3000,0,3000]);
  s=mk(); C.remove(s,s.entries[0].id,D,false); A.equal(s.entries.length,0); });
t('δόσεις', () => { const i={total:59900,count:12,first:D-4,closed:null}; let tot=0; for(let m=D-10;m<D+20;m++) tot+=C.due(i,m); A.equal(tot,59900); A.equal(C.perOf(i),4992); A.equal(C.part(i,11),4988);
  A.equal(C.paid(i,D),4); A.deepEqual(C.left(i,D),{n:8,amt:59900-4*4992}); A.equal(C.full(C.lastMonth(i)),'Ιούλιος 2027'); A.equal(C.due(i,D+8),0);
  for (let total=1; total<400; total+=7) for (let n=1;n<49;n++){ let s=0; for(let k=0;k<n;k++){const p=C.part({total,count:n},k); A(p>=0); s+=p;} A.equal(s,total);} });
t('πρόωρη εξόφληση', () => { const i={total:60000,count:12,first:D-4,closed:D}; let tot=0; for(let m=D-10;m<D+20;m++) tot+=C.due(i,m); A.equal(tot,60000); A.equal(C.due(i,D),40000); A.equal(C.due(i,J),0); A.equal(C.left(i,J).amt,0); A.equal(C.left(i,D-1).n,9); });
t('αποταμίευση κάθε μήνα', () => { const s=C.empty(); s.start=50000; C.add(s,D,'_save',10000,'',true); A.equal(C.saved(s,D-1),50000); A.equal(C.saved(s,D),60000); A.equal(C.saved(s,D+3),90000); });
t('αντίγραφο', () => { A.equal(C.normalize({}),null); A.equal(C.normalize(null),null); const s=C.empty(); C.add(s,D,'net',3000,'α',true); C.setSalary(s,D,1); A.deepEqual(C.normalize(JSON.parse(JSON.stringify(s))),s); });

const M = (...n) => n.map(x => ({ id: x, name: x.toUpperCase() })), G = (mem, items) => C.normGroup({ id: 'g1', name: 'Νάξος', type: 'trip', members: M(...mem), items, me: mem[0], u: 5 });
const E = (id, amt, by, who, x) => ({ id, k: 'exp', amt, by, who, d: '2026-12-20', u: 1, cat: 'food', ...x });
t('παρέα: ποιος χρωστάει', () => {
  const g = G(['a','b','c'], [E('1', 9000, 'a', ['a','b','c']), E('2', 3000, 'b', ['b','c'])]);
  A.deepEqual([...C.balances(g)], [['a',6000],['b',-1500],['c',-4500]]);
  A.deepEqual(C.settle(g), [{from:'c',to:'a',amt:4500},{from:'b',to:'a',amt:1500}]);
  g.items.push({ id:'3', k:'pay', amt:4500, by:'c', to:'a', d:'2026-12-21', u:2 }); A.deepEqual(C.settle(g), [{from:'b',to:'a',amt:1500}]);
  A.equal(C.totals(g).all, 12000); A.equal(C.totals(g).paid.get('a'), 9000); A.equal(C.totals(g).share.get('c'), 4500); });
t('παρέα: με ποσά και μισό λεπτό', () => {
  const g = G(['a','b'], [{ id:'1', k:'exp', amt:1001, by:'a', parts:[['a',1],['b',1000]], d:'2026-12-20', u:1 }]); A.equal(C.balances(g).get('b'), -1000);
  const s = C.shares(E('q', 1000, 'a', ['a','b','c'])); A.equal([...s.values()].reduce((x,y)=>x+y), 1000); A(Math.max(...s.values()) - Math.min(...s.values()) <= 1); });
t('παρέα: 3000 τυχαίες, όλοι καταλήγουν στο μηδέν', () => {
  const R = n => Math.floor(Math.random()*n);
  for (let k=0;k<3000;k++) { const n=2+R(7), ids='abcdefgh'.slice(0,n).split(''), it=[]; for (let j=0;j<1+R(12);j++) { const who=ids.filter(()=>R(3)); it.push(R(5)?E('x'+j,1+R(50000),ids[R(n)],who.length?who:ids):{id:'x'+j,k:'pay',amt:1+R(9000),by:ids[0],to:ids[1],d:'2026-12-20',u:1}); }
    const g=G(ids,it); A.equal([...C.balances(g).values()].reduce((x,y)=>x+y,0),0); const s=C.settle(g); A(s.length<=n-1); for (const p of s) { A(p.amt>0); g.items.push({id:'p'+Math.random().toString(36).slice(2),k:'pay',amt:p.amt,by:p.from,to:p.to,d:'2026-12-20',u:1}); } A([...C.balances(g).values()].every(v=>v===0)); } });
t('παρέα: ένωση δύο κινητών', () => {
  const a = G(['a','b'], [E('1',1000,'a',['a','b']), E('2',500,'a',['a','b'])]), b = JSON.parse(JSON.stringify(a)); b.me='b';
  a.items.push(E('3',300,'a',['a','b'])); b.items.push(E('4',700,'b',['a','b'])); b.items[0] = { ...b.items[0], amt: 1200, u: 9 }; b.items[1] = { ...b.items[1], del: true, u: 9 };
  const x = C.merge(a,b), y = C.merge(b,a); A.deepEqual([x.added,x.changed],[1,2]); A.equal(x.g.me,'a'); A.equal(y.g.me,'b');
  A.deepEqual([...C.balances(x.g)],[...C.balances(y.g)]); A.equal(C.totals(x.g).all, 2200); A.deepEqual(C.merge(x.g,b).g, x.g); });
t('παρέα: μετράει μόνο το μερίδιό μου στον μήνα', () => { const s=C.empty(); C.setSalary(s,D,100000); s.groups=[G(['a','b','c','d'],[E('1',10000,'a',['a','b','c','d']),E('2',4000,'b',['b','c']),{id:'3',k:'pay',amt:900,by:'b',to:'a',d:'2026-12-22',u:1}])];
  A.equal(C.month(s,D).grp,2500); A.equal(C.month(s,D).left,97500); A.equal(C.month(s,J).grp,0); s.groups[0].count=false; A.equal(C.month(s,D).left,100000); });
t('παρέα: ξένο αρχείο με σκουπίδια', () => { A.equal(C.normGroup({id:'x',members:[],items:[]}),null); A.equal(C.normGroup('x'),null);
  const g=C.normGroup({id:'"><img>',name:'<b>',members:[{id:'a"onclick=1',name:'Α'},{id:'b',name:'Β'},{id:'b',name:'Γ'}],items:[{id:'1',amt:-5,by:'b'},{id:'2',amt:100,by:'zz'},{id:'3',amt:100,by:'b',who:['nope']},{id:'4',amt:100,by:'b',parts:[['b',30]]},{id:'5',k:'pay',amt:5,by:'b',to:'b'},{id:'6',amt:NaN,by:'b'}]});
  A.equal(g.id,'img'); A.deepEqual(g.members.map(m=>m.id),['aonclick1','b']); A.deepEqual(g.items.map(i=>i.id),['3','4']); A.equal([...C.balances(g).values()].reduce((x,y)=>x+y),0); });
t('επενδύσεις', () => { const I=(tx,mark)=>C.normInv({id:'i',name:'BTC',kind:'crypto',tx,mark}), B=(amt,qty,ts,m=null)=>({id:'t'+ts,t:'buy',amt,qty,ts,m}), Z=(amt,qty,ts,x)=>({id:'t'+ts,t:'sell',amt,qty,ts,m:null,...x});
  let q=C.invStats(I([B(50000,null,1)])); A.deepEqual([q.value,q.gain,q.known],[50000,0,false]);
  q=C.invStats(I([B(50000,null,1)],{val:62000,price:null,at:2,d:'2026-12-31'})); A.deepEqual([q.value,q.gain,Math.round(q.pct*1000)],[62000,12000,240]);
  q=C.invStats(I([B(50000,null,1),B(10000,null,3)],{val:62000,price:null,at:2})); A.deepEqual([q.value,q.gain],[72000,12000]);
  q=C.invStats(I([B(50000,0.01,1),B(50000,0.005,3)],{val:60000,price:80000,at:2})); A.deepEqual([q.qty.toFixed(3),q.value,q.gain],['0.015',120000,20000]);
  q=C.invStats(I([B(50000,0.01,1),Z(30000,0.004,3)],{val:60000,price:80000,at:2})); A.deepEqual([q.value,q.gain],[48000,28000]);
  q=C.invStats(I([B(50000,0.01,1),Z(70000,null,3,{all:true})],{val:60000,price:80000,at:2})); A.deepEqual([q.value,q.gain,q.closed],[0,20000,true]);
  const s=C.empty(); C.setSalary(s,D,100000); s.inv=[I([B(20000,null,1,D),B(90000,null,2,null),{...Z(5000,null,3),m:D}])]; A.equal(C.month(s,D).left,85000); A.equal(C.month(s,J).left,100000); });
t('ποσότητες', () => { for (const [i,o] of [['0,015',.015],['0.015',.015],['1.500',1500],['1.5',1.5],['1.234,5',1234.5],['12',12],['0',null],['',null],['0,00002',.00002]]) A.strictEqual(C.parseNum(i),o,i); A.equal(C.fmtNum(.015),'0,015'); A.equal(C.fmtNum(1500),'1.500'); A.equal(C.fmtNum(.1+.2),'0,3'); });
t('παλιά δεδομένα της 1.1 ανοίγουν', () => { const o={v:1,salary:[[D,1]],entries:[],inst:[],cats:[],off:[],on:[],start:5}; const s=C.normalize(o); A.deepEqual(s.groups,[]); A.deepEqual(s.inv,[]); A.equal(s.start,5); });

t('ημερομηνίες πληρωμής', () => { const s=C.empty(); C.add(s,D,'power',8450,'',false,C.toDue('2027-01-05',D)); C.add(s,D,'water',0,'',false,C.toDue('2026-12-20',D)); C.add(s,D,'rent',38000,'',true,C.toDue('2026-12-31',D)); C.add(s,D,'super',100,'',false);
  A.deepEqual(C.dues(s,D).map(x=>[x.e.cat,x.d]),[['water','2026-12-20'],['rent','2026-12-31']]); A.deepEqual(C.dues(s,J).map(x=>[x.e.cat,x.d,x.m]),[['power','2027-01-05',J],['rent','2027-01-31',J]]);
  A.equal(C.dues(s,D+2)[0].d,'2027-02-28'); A.equal(C.dues(s,D+3)[0].d,'2027-03-31');
  A.equal(C.nextDue(s,D).e.cat,'water'); C.setPaid(s.entries[1],D,true); A.equal(C.nextDue(s,D).e.cat,'rent'); C.setPaid(s.entries[2],D,true); A.equal(C.nextDue(s,D).e.cat,'power'); A.equal(C.dues(s,J)[1].paid,false); C.setPaid(s.entries[2],D,false); A.equal(C.dues(s,D)[1].paid,false);
  s.inst.push({id:'a',name:'x',total:60000,count:12,first:D,closed:null}); s.card={day:15,paid:[D]}; A.deepEqual(C.dues(s,D).filter(x=>x.card).map(x=>[x.d,x.amt,x.paid]),[['2026-12-15',5000,true]]);
  A.deepEqual(C.normalize(JSON.parse(JSON.stringify(s))),s); });
t('αλλαγή ημερομηνίας σε πάγιο', () => { const s=C.empty(); C.add(s,D,'rent',38000,'',true,C.toDue('2026-12-05',D)); C.edit(s,s.entries[0].id,J,{amt:38000,note:'',rep:true,due:C.toDue('2027-01-10',J)},true); A.deepEqual([D,J,J+1].map(m=>C.dues(s,m)[0].d),['2026-12-05','2027-01-10','2027-02-05']);
  C.edit(s,C.entriesOf(s,J,'rent')[0].id,J,{amt:1,note:'',rep:false,due:null},false); A.equal(C.dues(s,J).length,0); });
t('ιστορικό: πότε προστέθηκε μια παλιά κίνηση', () => { const when=Date.UTC(2026,11,12,10), k=when.toString(36)+'0abc', s=C.normalize({v:1,salary:[],inst:[],entries:[{id:k,cat:'super',note:'',amt:5,from:D,to:D},{id:'a',cat:'super',note:'',amt:5,from:D-3,to:D-3}]}); A.equal(s.entries[0].at,when); A.equal(s.entries[1].at,undefined); A.equal(C.firstMonth(s),D-3); });

t('ανά τρίμηνο και ανά χρόνο', () => { const at=(s,c,m)=>C.sum(C.entriesOf(s,m,c)); let s=C.empty();
  const e=C.add(s,J,'water',3000,'',3,C.toDue('2027-02-20',J)); A.equal(e.from,J+1); A.deepEqual(e.due,{day:20,off:0}); A.deepEqual([J,J+1,J+2,J+3,J+4,J+7].map(m=>at(s,'water',m)),[0,3000,0,0,3000,3000]);
  A.deepEqual(C.dues(s,J+4).map(x=>x.d),['2027-05-20']); A.equal(C.dues(s,J+5).length,0);
  C.add(s,J,'subs',9900,'Cloud',12,C.toDue('2027-09-15',J)); A.deepEqual(C.upcoming(s,J).map(x=>x.d),['2027-02-20','2027-05-20','2027-08-20','2027-09-15','2027-11-20','2028-02-20']);
  C.edit(s,e.id,J+4,{amt:3500,note:'',rep:3,due:C.toDue('2027-05-25',J+4)},true); A.deepEqual([J+1,J+4,J+7,J+10].map(m=>at(s,'water',m)),[3000,3500,3000,3000]); A.deepEqual(C.dues(s,J+4).map(x=>x.d),['2027-05-25']);
  const l=C.entriesOf(s,J+7,'water')[0]; C.edit(s,l.id,J+7,{amt:4000,note:'',rep:6,due:C.toDue('2027-08-20',J+7)},false); A.deepEqual([J+4,J+7,J+10,J+13].map(m=>at(s,'water',m)),[3500,4000,0,4000]);
  C.remove(s,C.entriesOf(s,J+7,'water')[0].id,J+7,true); A.deepEqual([J+7,J+13].map(m=>at(s,'water',m)),[0,4000]); C.remove(s,C.entriesOf(s,J+13,'water')[0].id,J+13,false); A.deepEqual([J+4,J+13,J+19].map(m=>at(s,'water',m)),[3500,0,0]);
  A.deepEqual(C.normalize(JSON.parse(JSON.stringify(s))),s); });
t('μηνιαίο που γίνεται ετήσιο, αποταμίευση ανά τρίμηνο', () => { const s=C.empty(); C.add(s,D,'subs',999,'',true); C.edit(s,s.entries[0].id,J,{amt:9900,note:'',rep:12,due:null},false); A.deepEqual([D,J,J+1,J+12].map(m=>C.sum(C.entriesOf(s,m,'subs'))),[999,9900,0,9900]); A.equal(C.nextHit(C.entriesOf(s,J,'subs')[0],J+3),J+12);
  const z=C.empty(); C.add(z,D,'_save',10000,'',3); A.deepEqual([D-1,D,D+2,D+3,D+7].map(m=>C.saved(z,m)),[0,10000,10000,20000,30000]); });
t('απολογισμός χρόνου', () => { const s=C.empty(), a=C.mi(2026,1); C.setSalary(s,a+2,100000); C.setSalary(s,a+6,120000); C.add(s,a+2,'rent',40000,'',true); C.add(s,a+3,'water',3000,'',3); C.add(s,D,'_inc',80000,'Δώρο Χριστουγέννων',false); C.add(s,a+4,'_save',10000,'',false); C.add(s,a+5,'_take',4000,'',false);
  s.inst.push({id:'i',name:'x',total:120000,count:12,first:a,closed:null}); const r=C.yearSum(s,2026,J); A.equal(r.months.length,10); A.equal(r.salary,4*100000+6*120000); A.equal(r.salaryN,10); A.equal(r.inc,r.salary+80000); A.deepEqual(r.cats,[['rent',400000],['inst',100000],['water',9000]]); A.equal(r.out,509000); A.equal(r.save,6000); A.deepEqual(r.extras,[['Δώρο Χριστουγέννων',80000]]);
  A.equal(r.cats.reduce((t,c)=>t+c[1],0),r.out); A.equal(r.months.reduce((t,m)=>t+m.inc,0),r.inc); A.deepEqual(C.years(s,J),[2026,2027]); A.equal(C.yearSum(s,2027,J).months.length,1); A.deepEqual(C.years(C.empty(),J),[]); });

t('λογαριασμός που λήγει άλλο μήνα φαίνεται εκεί που λήγει', () => { const s=C.empty(); C.setSalary(s,D,85000); C.add(s,D,'water',7000,'',false,C.toDue('2027-01-08',D)); C.add(s,J,'net',2196,'',true,C.toDue('2027-01-22',J));
  A.equal(C.month(s,J).left,85000-7000-2196); A.equal(C.month(s,D).left,85000); A.equal(C.sum(C.entriesOf(s,J,'water')),7000); A.deepEqual(C.dues(s,J).map(x=>x.d),['2027-01-08','2027-01-22']);
  C.edit(s,C.entriesOf(s,J,'net')[0].id,J+1,{amt:2500,note:'',rep:1,due:C.toDue('2027-03-02',J+1)},true); A.deepEqual([J,J+1,J+2].map(m=>C.sum(C.entriesOf(s,m,'net'))),[2196,0,2500+2196]); });
t('ό,τι γράφτηκε στην 1.3 μεταφέρεται μόνο του, μία φορά', () => { const old={v:1,salary:[[D,85000]],inst:[],entries:[{id:'w',cat:'water',note:'',amt:7000,from:D,to:D,due:{day:8,off:1}},{id:'r',cat:'rent',note:'',amt:38000,from:D-2,to:null,due:{day:3,off:1},paid:[D-2,D-1]}]}; const a=C.normalize(old), b=C.normalize(JSON.parse(JSON.stringify(a)));
  A.deepEqual(a,b); A.equal(C.sum(C.entriesOf(a,J,'water')),7000); A.equal(C.sum(C.entriesOf(a,D,'water')),0); A.deepEqual(a.entries[1].paid,[D-1,D]); A.deepEqual(C.dues(a,D).map(x=>[x.d,x.paid]),[['2026-12-03',true]]); A.equal(C.dues(a,J).length,2); });
