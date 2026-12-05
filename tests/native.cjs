const test=require('node:test'),assert=require('node:assert/strict')
const F=require('../field-lab/yee.js'),l=require('../studies/criteria.json')
const params=p=>({...F.base,...p})
const run=p=>F.run(params(p),l)
test('invalid meshes, CFL, NaN, units, wrong walls and resource guards',()=>{
  for(const p of [{S:1.01},{cells:1202},{cells:299},{f:NaN},{eps:0},{A:'1V'},{S:0},{mode:100},{kind:'cavity'},{cells:60}])
    assert.throws(()=>run(p))
})
test('matched impedance and identical medium',()=>{
  const r=run({eps:1})
  assert.equal(r.data.R,0)
  assert.ok(r.checks.every(c=>c.passed))
})
test('fine grid obeys both references and lossless power target',()=>{
  assert.ok(run({}).checks.every(c=>c.passed))
})
test('coarse mesh follows discrete theory but misses continuum',()=>{
  assert.deepEqual(run({cells:200}).checks.map(c=>c.passed),[false,false,false,true,true])
})
test('vacuum, slower dielectric and magnetic media',()=>{
  for(const eps of [1,2,4])assert.ok(run({kind:'wave',eps,mu:2,f:250}).checks[0].passed)
})
test('free mode, conducting walls and field reconstruction',()=>{
  const p=params({kind:'cavity',boundary:'PEC',cells:240})
  assert.ok(run(p).checks[0].passed)
  const g=F.grid(p)
  assert.ok(Math.max(...g.snapshot(0).H.map(Math.abs))<1e-12)
  for(let i=0;i<100;i++)g.step()
  assert.equal(g.E[0],0);assert.equal(g.E[240],0)
})
test('outgoing boundary reduces late electric norm',()=>{
  const energy=boundary=>{
    const g=F.grid(params({kind:'wave',eps:1,boundary}))
    for(let k=0;k<1500;k++)g.step()
    return g.E.reduce((a,b)=>a+b*b,0)
  }
  assert.ok(energy('Mur')<.01*energy('PEC'))
})
test('second-order regime and vanishing-error floor',()=>{
  assert.ok(F.sweep(F.base,l).passed)
  assert.equal(F.sweep(params({S:1}),l).passed,null)
})
test('Meep artifact matches source, shape, reference and fixed target',()=>{
  const r=require('../evidence/square.json')
  const hash=require('node:crypto').createHash('sha256').update(require('node:fs').readFileSync('field-lab/meep_square.py')).digest('hex')
  assert.equal(hash,r.source_sha256)
  assert.equal(l.squareRelative,r.tolerance)
  for(const v of r.runs){
    assert.equal(v.field.length,v.n)
    assert.ok(v.field.every(row=>row.length===v.n&&row.every(Number.isFinite)))
    assert.ok(Math.abs(v.frequency/Math.SQRT1_2-1)<l.squareRelative)
  }
})
test('virtual rectangular loop satisfies discrete Faraday law',()=>{
  const loop=require('../field-lab/loop.js')
  const g=F.grid(F.base),i=190,old=g.h[i],e=loop(g.E,i)
  g.step()
  const minusFluxRate=-(g.h[i]-old)/F.c*g.dx*.001/g.dt
  assert.ok(Math.abs(e.volts-minusFluxRate)<1e-14)
})
