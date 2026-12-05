const names=['Schneider','Liu & Layland','Evaluation','Research gaps','Import']
let redraw,rec,em,caseId,node
function select(i){
  tabs(names,i,select);redraw=null
  $('modeLabel').textContent=i<=2?'Recorded · evidence':'Local · review'
  if(i===2)return evaluation()
  if(i===3)return gaps()
  if(i===4)return review()
  em=i===0;rec=em?db.schneider:db.liu;caseId=1
  const s=rec.study
  $('view').innerHTML=`<div class="papers"><aside class="side"><div class="tag">Epistemic Lens</div>
    <label class="row compact">Epistemic Lens <select id="lens"></select></label><div id="chain" class="chain" role="group" aria-label="Evidence dependencies"></div>
    <div class="cite small">${refLink(s.source)}<br>${link('studies/'+s.id+'/model_spec.yaml','Study specification')}</div></aside>
    <article class="flow dossier"><div class="bar"><span class="tag pink">${s.claim.id} / ${s.claim.type}</span>
    <span class="status ${em?'warn':'good'}">${rec.verification.status}</span></div><h2>${s.title}</h2>
    <p class="claim">${s.claim.statement}</p>
    <div id="content" class="flow"></div>
    <div class="bar cite"><span class="small">${refLink(s.source)}</span><button id="save">Export evidence ↓</button></div>
    </article></div>`
  $('save').onclick=()=>save(s.id+'.json',rec)
  show(3)
}
function show(k){
  const {study:s,execution:e,verification:v,formula,observations:obs}=rec
  const c=s.claim,m=s.model_spec
  const code=em?'field-lab/yee.js':'vendor/chronos/packages/scheduler-core/src/simulate.ts'
  const nodes=[
    ['Claim & source',s.source],['Assumptions',m.assumptions],['Equation',formula],
    ['Evidence',obs],['Execution',e.trace.events],['Discrepancies',v.discrepancies],['Counterfactual',m.parameters]]
  $('chain').innerHTML=buttons(nodes.map(([name,data],i)=>'<span>0'+(i+1)+'</span>'+name+(i===5?' · '+data.length:'')),k)
  $('lens').innerHTML=nodes.map(([name],i)=>'<option value="'+i+'">'+name+'</option>').join('')
  $('lens').value=k;$('lens').onchange=()=>show(+$('lens').value)
  bind('chain',show);node=k;redraw=null
  $('modeLabel').textContent=k===6?'Browser · new run':'Recorded · evidence'
  const content=$('content')
  const record=obs[caseId]
  if(k===0)content.innerHTML='<section class="panel pad"><h3>Epistemic Lens</h3>'+lens([
    c.statement+' · '+c.review,refLink(s.source)+'<br>'+s.source.title+' · '+s.source.identifier,
    m.assumptions.join('. ')+'.','<span class="formula">'+c.equation+'</span>',c.parameterOrigin+raw('Parameters & units',m),
    record.id+' · '+v.scope,link(code,m.solver),c.requires+' '+link('study.py','Comparison code'),
    c.falsifier,s.limitations.join(' ')])+'</section>'
  if(k===0){
    const graph=document.createElement('section')
    graph.className='panel pad'
    graph.innerHTML='<div class="tag pink">'+c.id+' · dependencies</div>'+
      '<div class="dependencies"><button data-id="1">'+m.assumptions.length+' assumptions</button><button data-id="2">'+formula.length+' formula checks</button><button data-id="4">'+m.solver+' · '+e.trace.events.length+' events</button></div>'+
      '<p>↓ Observations produced by this execution</p><div class="dependencies">'+obs.map((o,i)=>
        '<button data-id="'+(10+i)+'">'+o.id+'<br><small>'+(em?o.p.kind+' · '+o.p.cells+' cells':o.workload.policy+' · C₂ '+o.workload.tasks[1].C)+'</small></button>').join('')+
      '</div><p>↓ Verification under the stated assumptions</p><button data-id="5">'+v.discrepancies.length+' discrepancies · '+s.limitations.length+' limitations</button>'
    graph.onclick=event=>{
      const b=event.target.closest('button')
      if(!b)return
      const i=+b.dataset.id
      if(i<10)show(i)
      else if(em&&i>=12){
        const control=obs[i-10]
        content.innerHTML='<h3>'+control.id+' · original '+control.p.kind+' control</h3>'+matrix(control.checks)+raw('Control evidence',control)+'<button id="back">Back to claim</button>'
        $('back').onclick=()=>show(0)
      }else{caseId=i-10;show(3)}
    }
    content.prepend(graph)
  }
  if(k===1)content.innerHTML='<div class="panel pad"><h3>Domain of the claim</h3>'+dl(m.assumptions.map((a,j)=>['0'+(j+1),a]))+
    '<h3>Parameter origin</h3><p>'+c.parameterOrigin+'</p><p>'+s.limitations.join(' ')+'</p>'+raw('Full specification',m)+'</div>'
  if(k===2)content.innerHTML='<section class="panel pad"><div class="formula">'+c.equation+'</div><p>'+
    (em?'κᵢ is half the numerical phase advance per cell. The symbolic checks below address the continuum limit.':'The sum is over higher priorities. Response-time analysis is a separate check, only for supported fixed-priority cases.')+
    '</p>'+link('formulas.py','SymPy checks')+' · '+link(code,'Numerical implementation')+
    formula.map(x=>'<details><summary>'+x.name+' · '+pass(x.passed)+'</summary>'+dl([['Method',x.method],['Domain',x.domain],['Observed / expected',x.result+' / '+x.expected],['Limit',x.limit]])+'</details>').join('')+
    '<p>These establish specific identities and example outcomes within the stated domains.</p></section>'
  if(k===3)evidence()
  if(k===4)content.innerHTML='<section class="panel pad"><h3>Execution journal</h3><p>Agent Trace SQLite ledger · deterministic local actions · no model or remote tool. The run reads a reviewed local spec. Manual source retrieval precedes this trace.</p>'+
    dl([['UTC',e.started],['Wall time',num(e.seconds,4)+' s'],['Code',link(code,revision.slice(0,12))+' · '+link('journal.py','Ledger adapter')],['Input SHA-256','<code>'+rec.hashes.input+'</code>']])+
    table(['Seq','Operation','Event','State','Chain'],e.trace.events.map(x=>[x.seq,x.operation,x.code,x.state,x.hash.slice(0,10)]))+
    raw('Full evidence & hashes',rec)+'</section>'
  if(k===5)content.innerHTML='<section class="panel pad"><h3>Discrepancy explorer</h3><p>'+v.scope+'</p>'+
    (v.discrepancies.map(d=>'<details open><summary>'+d.id+' / '+d.metric+'</summary>'+
      dl([['Measured |Δ|',num(d.error)],['Demonstrated',d.demonstrated],['Plausible',d.plausible],['Unknown',d.unknown]])+'</details>').join('')||
      '<p>No disagreements with the declared miss pattern or tick oracle. A deadline miss can be the expected result.</p>')+
    '<p>'+s.limitations.join(' ')+'</p>'+raw('Predeclared criteria',v.targets)+'</section>'
  if(k===6)counter()
}
function evidence(){
  const obs=rec.observations.slice(0,em?2:7),r=obs[caseId]
  const choices=obs.map(x=>em?(x.p.cells/20)+' cells / λ₀':x.workload.policy+' · '+x.workload.tasks[1].C)
  $('content').innerHTML=`<div class="switch" id="cases">${buttons(choices,caseId)}</div>
    <section class="panel"><div class="label bar"><span class="tag">${em?'Electric reflection · Re Γ':'Dispatch trace · C₂ in ticks'}</span>
    <span class="small mono">${em?r.p.cells+' cells':r.result.misses+' missed'}</span></div>
    <canvas class="plot" id="outcome" aria-label="Recorded outcome comparison"></canvas>
    <div class="pad" id="conclusion"></div></section><details><summary>Comparison matrix</summary><div id="matrix"></div></details>
    ${raw('Raw observation · '+r.id,r)}${raw('All cases & controls',rec.observations)}`
  bind('cases',i=>{caseId=i;evidence()})
  if(em){
    const g=r.checks[3],c=r.checks[0]
    redraw=()=>reflection(c,g)
    $('conclusion').innerHTML='<div class="bar"><span>Grid theory &nbsp; '+pass(g.passed)+'</span><span>Continuum &nbsp; '+pass(c.passed)+'</span></div>'+
      '<p>Complex error against the continuum is '+num(c.error,6)+' (limit '+c.tolerance+'). '+(c.passed?'Refinement brings both comparisons within tolerance.':'The solver follows the grid even where the continuum target fails.')+'</p>'+
      link('field-lab/yee.js#L92','Spectral comparison')+' · <a href="../field-lab/index.html'+(caseId?'#coarse':'')+'">Inspect fields ↗</a>'
    $('matrix').innerHTML=matrix(r.checks)
  }else{
    redraw=()=>gantt(r.result)
    const a=r.result.analysis
    $('conclusion').innerHTML='<div class="bar"><span>Utilization '+num(a.utilization*100,1)+'%</span><span class="good">Tick oracle · matched</span></div>'+
      '<p>RM sufficient bound '+num(a.rmBound)+' · '+a.rmTest+'. FP puts B first. EDF cases extend the published example. RTA '+(a.rta.map(r=>r.id+' ['+r.steps.join(' → ')+'] '+r.status).join(' · ')||'inapplicable')+'.</p>'+
      link('vendor/chronos/tests/oracle.py#L117','Tick verifier')+' · '+link('vendor/chronos/packages/scheduler-core/src/analysis.ts','Analysis')
    $('matrix').innerHTML=table(['Rule','C₂','Expected miss?','Misses','Oracle jobs'],obs.map(x=>[x.workload.policy,x.workload.tasks[1].C,x.expectedMiss,x.result.misses,x.oracle[0]]))
  }
  redraw()
}
function reflection(c,d){
  const {g,w,h,label,line}=chart('outcome')
  const x=v=>94+(v+.36)/.14*(w-190)
  for(const v of [-.36,-.29,-.22]){
    label(v,x(v),h-9);line(x(v),12,x(v),h-32,'#383838',[3,4])
  }
  const rows=[['Continuum',c.expected,ink],['Grid',d.expected,blue],['Yee',c.observed,pink]]
  let last
  rows.forEach(([n,v,col],i)=>{
    const y=34+47*i
    line(94,y,w-96,y)
    if(last)line(...last,x(v),y,'#906d7d',[4,3])
    label(n,13,y+4,col,'left');label(num(v,6),w-12,y+4,col,'right')
    g.fillStyle=col;g.beginPath();g.arc(x(v),y,5,0,7);g.fill()
    last=[x(v),y]
  })
}
function gantt(r){
  const {g,w,h,label,line}=chart('outcome')
  const n=Math.max(r.end,10),x=k=>40+k*(w-62)/n
  for(let i=0;i<=n;i++){
    line(x(i),22,x(i),135);label(i,x(i),158)
  }
  for(const [id,col,y] of [['A',pink,34],['B',blue,86]]){
    label(id,19,y+22,col)
    for(const b of r.segments.filter(s=>s.id===id)){
      g.fillStyle=col;g.fillRect(x(b.start),y,x(b.end)-x(b.start)-1,36)
      label(b.seq,(x(b.end)+x(b.start))/2,y+22,'#141414')
    }
    for(const j of r.jobs.filter(j=>j.id===id&&j.finish>j.deadline))
      line(x(j.deadline),y-6,x(j.deadline),y+38,'#ffc19d',[],3)
  }
  label('Job number · amber = missed deadline',w/2,h-5)
}
function counter(){
  const c=$('content')
  const original=rec.study.model_spec.parameters[caseId]
  c.innerHTML='<form id="variant" class="panel pad"><h3>Counterfactual Lab</h3><div class="controls">'+
    (em?'<label>Relative ε<input type="number" step="any" id="eps" value="4"></label><label>Cells<input type="number" id="grid" value="'+(original.cells===200?1000:200)+'"></label>':
    '<label>Priority<select id="pol"><option>FP</option><option>RM</option><option>EDF</option></select></label><label>C₂ · ticks<input type="number" id="cost" value="2"></label><label>Resource<select id="lock"><option>Independent</option><option>Shared lock</option></select></label>')+
    '</div><button class="primary">Run variant</button><div role="alert" class="error" id="err"></div></form><div id="new" class="flow"></div>'
  function go(){
    const start=performance.now(),date=new Date().toISOString()
    let p,delta,result,html
    const base=rec.observations[caseId]
    try{
      if(em){
        p={...original,cells:$('grid').valueAsNumber,eps:$('eps').valueAsNumber}
        result=Field.run(p,limits);delta=diff(p,original)
        html='<p>Re Γ '+num(base.data.r[0])+' → '+num(result.data.r[0])+'. The continuum reference uses the new impedance.</p>'+matrix(result.checks)
      }else{
        const cost=$('cost').valueAsNumber,policy=$('pol').value,lock=$('lock').selectedIndex
        if(!Number.isInteger(cost)||cost<1||cost>5)throw Error('C₂ must be 1–5 integer ticks.')
        p=structuredClone(base.workload);p.tasks[1].C=cost;p.policy=policy
        if(lock)p.tasks.forEach(t=>t.lock={at:0,length:t.C})
        result={...Chronos.simulate(p),analysis:Chronos.analyze(p)}
        delta=diff({cost,policy,lock},{...original,lock:0})
        html='<p>Misses '+base.result.misses+' → '+result.misses+'. RM test '+result.analysis.rmTest+'. EDF utilization test '+result.analysis.edfTest+'. '+
          (lock?'Both jobs lock for their whole execution. Independence fails.':'Independent tasks.')+' Python oracle not run in browser.</p><canvas id="outcome" class="plot" aria-label="New schedule"></canvas>'
      }
      const seconds=(performance.now()-start)/1000
      $('err').textContent=''
      $('new').innerHTML='<p class="blue">Computed against '+base.id+' · '+changes(delta)+'</p>'+html+
        '<p>This new run does not change the evidence for the published claim.</p>'+raw('Variant and result',{p,result})+'<button id="exp">Export variant ↓</button>'
      $('exp').onclick=()=>evidenceExport('variant.json',{origin:base.id,parameters:p},result,date,seconds,delta)
      if(!em){redraw=()=>gantt(result);redraw()}
    }catch(e){$('err').textContent=e.message;$('new').textContent='';redraw=null}
  }
  $('variant').onsubmit=e=>{e.preventDefault();go()}
  $('variant').oninput=()=>{$('new').textContent='Run to apply changes.';redraw=null}
  go()
}
function evaluation(){
  const v=db.evaluation
  $('view').innerHTML='<article class="panel pad"><div class="tag pink">Evaluation Lab / synthetic evidence</div><h2>Hold the future fixed</h2>'+
    '<p class="claim">Does calibration improve probability estimates across every split? On the same 720 future observations, recalibration lowers Brier error for the temporal model and raises it for the device holdout.</p>'+
    '<div class="switch" id="confidence"></div><div id="compare"></div>'+
    '<p>Internal test rows differ by protocol. Only the forward columns use identical rows. Lower Brier is better. The group split holds out devices. Interval overlap does not test a paired difference.</p>'+
    dl([['Method',v.manifest.design.interval+' · '+v.manifest.config.bootstrap+' draws. Seed '+v.manifest.config.seed+'.'],['Verification',pass(v.passed)+' · twelve README values within 0.00005. '+v.verification.metrics+' metrics recomputed from generated rows.'],
    ['Source','<a href="https://github.com/jorgescu/evaluation-lab/tree/'+v.reference+'">Evaluation Lab ↗</a> · '+link('paper-lab/eval_audit.py','Recorder')],
    ['Limit','No population inference or causal attribution to leakage. Fictional device telemetry only.']])+
    raw('Manifest, checks and estimates',v)+'<button id="export">Download record</button></article>'
  function draw(i){
    $('confidence').innerHTML=buttons(['Point estimates','95% intervals'],i)
    $('compare').innerHTML=table(['Protocol','Test AUC','Forward AUC','Forward Brier','Recalibrated Brier'],Object.entries(v.metrics).map(([k,metrics])=>[k,...metrics.map(q=>i?q.ci?.map(v=>num(v,4)).join(' – ')||'Unavailable':num(q.value,4))]))
  }
  bind('confidence',draw);draw(0)
  $('export').onclick=()=>save('evaluation.json',v)
}
function gaps(){
  $('view').innerHTML='<section class="panel pad"><h2>Where do the models stop?</h2><p>Both studies compare an ideal model with a finite computation. Their applicability conditions differ. These are research hypotheses.</p>'+
    [db.schneider,db.liu].map(({study:s,verification:v})=>'<details open><summary>'+s.title+'</summary>'+
      dl([['Assumptions',s.model_spec.assumptions.join(' · ')],['Coverage',v.scope],['Gap',s.limitations.join(' ')],['Hypothesis',s.hypothesis]])+'</details>').join('')+'</section>'
  const r=db.locality
  $('view').insertAdjacentHTML('beforeend','<section class="panel pad below"><div class="tag blue">Machine Room · recorded control</div><h3>What stays fixed?</h3><p>Larger blocks help the adjacent read pattern, but that comparison increases capacity. Hold capacity at four bytes and alternate addresses 0 and 5. The one-line cache thrashes. These are exact cold-start traces of the Reed-8 direct-mapped cache model.</p>'+
    table(['Address trace','Lines','Block · B','Capacity · B','Expected hits','Observed hits'],r.rows.map(x=>[x.addresses.join(' '),x.lines,x.block,x.lines*x.block,x.expected,x.hits]))+
    '<a href="https://github.com/jorgescu/machine-room/blob/'+r.commit+'/packages/machine-core/cache.ts">Cache model ↗</a>'+raw('Trace and hashes',r)+'</section>')
}
window.addEventListener('resize',()=>redraw?.())
select(0)
