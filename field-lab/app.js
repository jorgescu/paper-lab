const names=['Propagation','Interface','Cavity','Convergence','Meep · 2D']
const spec=db.schneider.study, cases=spec.model_spec.parameters
let selected, baseline, current, image, frame, timer, redraw, started
function pause(){
  clearInterval(timer);timer=null
  if($('play'))$('play').textContent='Play'
}
function start(i){
  selected=i;pause();current=null;redraw=null
  tabs(names,i,start)
  $('modeLabel').textContent=i===4?'Recorded · Meep 1.25':'Browser · Yee FDTD'
  if(i===4)return square()
  baseline=cases[[2,0,3,3][i]]
  const fields={eps:'Relative ε',mu:'Relative μ',A:'Amplitude · V/m',S:'CFL · v Δt/Δx',
    ...(i<2?{f:'Carrier · MHz',x:'Launch · m'}:{mode:'Mode m'}),
    ...(i<3?{cells:'Cells'}:{})}
  $('view').innerHTML='<div class="layout"><section id="plot" class="panel"></section><form class="panel pad" id="params" novalidate><div class="tag pink">Counterfactual Lab</div><h3>'+(i===1?'Transmitted medium':'Uniform medium')+'</h3><div class="controls">'+Object.entries(fields).map(([k,v])=>
    '<label>'+v+'<input required id="v'+k+'" type="number" step="any" value="'+baseline[k]+'"></label>').join('')+
    '<label>End walls<select id="wall">'+(i<2?'<option>Mur</option>':'')+'<option>PEC</option></select></label></div>'+
    '<button class="primary full">Run experiment →</button><div class="actions"><button type="button" id="reset">Reset</button>'+
    (i===1?'<button type="button" id="coarse">Coarse mesh</button>':'')+'</div><div class="error" role="alert" id="error"></div><p class="small" id="compare" aria-live="polite"></p></form></div>'+
    '<section id="report" class="flow panel pad below"></section>'
  $('reset').onclick=()=>start(i)
  if(i===1)$('coarse').onclick=()=>{$('vcells').value=200;calculate()}
  $('params').onsubmit=e=>{e.preventDefault();calculate()}
  $('params').oninput=()=>{$('error').textContent='Inputs changed. The plot still shows the last run.'}
  function calculate(){
    pause()
    const p={...baseline,boundary:$('wall').value}
    Object.keys(fields).forEach(k=>p[k]=$('v'+k).valueAsNumber)
    try{
      Field.validate(p)
      const timestamp=new Date().toISOString()
      const result=i===3?{...Field.sweep(p,limits),p}:Field.run(p,limits,true)
      started=timestamp;current=result
      $('error').textContent=(result.warnings||[]).join(' ')
      const fixed=db.schneider.observations[[2,0,3,3][i]]
      const v=i===3?[fixed.sweep.rows.at(-1).relative,result.rows.at(-1).relative]:[fixed.checks[0].observed,result.checks[0].observed]
      $('compare').textContent='Against recorded baseline · '+changes(diff(p,baseline))+'. '+['Speed','Re Γ','MHz','Normalized RMS'][i]+' '+v.map(x=>num(x,6)).join(' → ')+'.'
      if(i===3)sweep();else viewport()
      report()
    }catch(e){$('error').textContent=e.message+' Previous result retained.'}
  }
  calculate()
}
function viewport(){
  const {frames,p,data}=current,count=frames.length
  frame=selected===1?Math.round(count*.43):Math.round(count*.24)
  $('plot').innerHTML=`<div class="label bar"><span class="tag">01 / Field profile</span><div class="legend"><span class="swatch pink">Eᵧ</span><span class="swatch dash blue">Z₀ H𝓏</span><span>V/m</span></div></div>
    <canvas id="fields" aria-label="Signed electric and scaled magnetic fields along the line"></canvas>
    <div class="player row"><button id="play">Play</button><button id="step" aria-label="Next sample">+1</button>
      <input type="range" id="time" min="0" max="${count-1}" value="${frame}" aria-label="Time sample"><output id="ts"></output></div>
    <div class="bar band"><span class="tag">02 / Eᵧ in space and time</span><span class="mono small">−${p.A} <span class="ramp"></span> +${p.A}</span></div>
    <canvas id="heat" aria-label="Position in meters across, time increasing down in nanoseconds"></canvas>
    <label class="row" id="probeLabel">Probe x <input id="probe" aria-label="Probe node" type="range" min="0" max="${p.cells}" value="${Math.round(p.cells*(selected===1?.61:.49))}"><output id="xp"></output></label>
    <div class="stats">${stat('Eᵧ · V/m','ep')+stat('H𝓏 · mA/m','hp')+stat('Flux · mW/m²','flux')+stat('Step · '+data.steps+' total','iter')}</div>`
  // Signed amplitude clipped only in the map, at the stated ±A.
  image=document.createElement('canvas')
  image.width=p.cells+1;image.height=count
  const ctx=image.getContext('2d'),bitmap=ctx.createImageData(image.width,count)
  frames.forEach((f,j)=>f.E.forEach((v,k)=>bitmap.data.set([...palette(v/p.A),255],4*(j*image.width+k))))
  ctx.putImageData(bitmap,0,0)
  const advance=()=>{frame=(frame+1)%count;draw();if(frame===count-1)pause()}
  $('play').onclick=()=>{
    if(timer)return pause()
    $('play').textContent='Pause'
    timer=setInterval(advance,matchMedia('(prefers-reduced-motion: reduce)').matches?180:48)
  }
  $('step').onclick=()=>{pause();advance()}
  $('time').oninput=()=>{pause();frame=+$('time').value;draw()}
  $('probe').oninput=draw
  for(const id of ['heat','fields'])$(id).onclick=e=>{
    pause()
    const r=$(id).getBoundingClientRect()
    $('probe').value=Math.round((e.clientX-r.left-49)/(r.width-75)*p.cells)
    if(id==='heat')frame=Math.max(0,Math.min(count-1,Math.round((count-1)*(e.clientY-r.top-13)/(r.height-38))))
    draw()
  }
  redraw=draw;draw()
}
function draw(){
  const {p,data,frames}=current,{E,H,n,t}=frames[frame],idx=+$('probe').value
  const peak=Math.max(p.A,...E.map(Math.abs),...H.map(v=>Math.abs(v*Field.Z)))
  const top=Math.ceil(peak/p.A*4)/4*p.A
  $('time').value=frame
  $('ts').value=num(t,2)+' ns';$('xp').value=num(idx*data.dx,3)+' m'
  $('ep').value=num(E[idx],4);$('hp').value=num(1000*H[idx],4)
  $('iter').value=n;$('flux').value=num(1000*E[idx]*H[idx],4)
  if($('loop')){
    const {left,volts}=virtualLoop(E,idx)
    $('loop').textContent='Cell '+left+' · '+num(1000*volts,6)+' mV'
  }
  if($('pos'))$('pos').textContent=num(Field.centroid(E,data.dx),3)+' m'
  for(const id of ['fields','heat']){
    const {g,w,h,line,label}=chart(id),left=49,right=w-26,bottom=h-25,heat=id==='heat',a=heat?13:35
    const x=i=>left+(right-left)*i/p.cells, y=v=>a+(bottom-a)*(1-v/top)/2
    if(heat){
      g.imageSmoothingEnabled=false;g.drawImage(image,left,a,right-left,bottom-a)
      label('0',left-9,a+5,dim,'right');label('ns',left-9,(a+bottom)/2,dim,'right')
      label(num(frames.at(-1).t,1),left-9,bottom,dim,'right')
      const time=a+(bottom-a)*(frame+.5)/frames.length
      line(left,time,right,time,'#f0ddd7',[5,4])
    }else{
      if(selected===1){
        g.fillStyle='#171619';g.fillRect(x(p.cells/2),0,(right-left)/2,bottom)
        label('I  Vacuum',left+4,21,dim,'left')
        label('II  εᵣ '+p.eps,x(p.cells/2)+8,21,dim,'left')
      }else label(p.boundary+'  /  εᵣ '+p.eps+'   μᵣ '+p.mu,left,21,dim,'left')
      for(const v of [-top,-top/2,0,top/2,top]){
        line(left,y(v),right,y(v),v?'#313134':'#55555a')
        if(Math.abs(v)!==top/2)label(Number(v.toPrecision(3)),left-6,y(v)+5,dim,'right')
      }
      for(let j=0;j<=10;j++)line(x(j*p.cells/10),a,x(j*p.cells/10),bottom,'#303033',[2,4])
      for(const [values,col,factor,dash] of [[E,pink,1,[]],[H,blue,Field.Z,[5,3]]]){
        g.beginPath();g.strokeStyle=col;g.lineWidth=2;g.setLineDash(dash)
        values.forEach((v,i)=>g.lineTo(x(i),y(v*factor)))
        g.stroke();g.setLineDash([])
      }
    }
    if(selected===1)line(x(p.cells/2),a,x(p.cells/2),bottom,'#a49a9a',[5,4])
    line(x(idx),a,x(idx),bottom,'#ddd5c9',[2,3])
    g.fillStyle=ink;g.beginPath();g.arc(x(idx),heat?a+(bottom-a)*(frame+.5)/frames.length:y(E[idx]),4,0,2*Math.PI);g.fill()
    for(let j=0;j<=4;j++)label(j===4?'10 m':String(j*2.5),x(j*p.cells/4),h-6)
  }
}
function sweep(){
  const {rows,passed}=current
  $('plot').innerHTML='<div class="bar label"><span class="tag">Normalized RMS · log scales</span>'+pass(passed)+'</div><canvas class="diag" id="order" aria-label="Grid refinement curve"></canvas>'+
    table(['Cells','Δx · m','Δt · ns','Steps','RMS · V/m','Normalized','Order','ms','Array B'],
      rows.map(r=>[r.cells,num(r.dx),num(r.dt),r.n,num(r.rms,7),num(r.relative,7),num(r.order),num(r.ms,3),r.gridBytes]))
  redraw=()=>{
    const {g,w,h,line,label}=chart('order')
    let last=null
    rows.forEach((r,i)=>{
      const x=72+i*(w-120)/3,y=40-(h-92)*Math.log10(Math.max(r.relative,1e-16)/Math.max(...rows.map(v=>v.relative),1e-16))/Math.max(2,Math.log10(Math.max(...rows.map(v=>v.relative),1e-16)/Math.max(1e-16,Math.min(...rows.map(v=>v.relative)))))
      line(x,25,x,h-30);label(r.cells,x,h-10);label(r.relative.toExponential(1),x,y-12,ink)
      if(last)line(...last,x,y,pink,[],2)
      g.fillStyle=pink;g.beginPath();g.arc(x,y,4,0,7);g.fill();last=[x,y]
    })
  };redraw()
}
const equations=['v = c / √(εᵣ μᵣ)   ·   λ = v / f','Γ = (Z₂ − Z₁) / (Z₁ + Z₂)   ·   τ = 1 + Γ','fₘ = m v / (2 L)   ·   E ∝ sin(m π x/L)','p = log₂(eₙ / e₂ₙ)']
const claims=['A resolved traveling packet moves near the continuum speed.','The first reflection follows the impedance contrast.','A PEC mode oscillates near its continuum frequency.','The smooth cavity field converges at approximately second order.']
function report(){
  const {data:d,p,checks,rows,frames}=current,i=selected,standing=i>=2
  const t=i===3?'Finest pair order in [1.85, 2.15]. Normalization uses the initial RMS. Orders below the 10⁻¹² error floor are undefined. Special phases can cancel the leading error. Timing includes setup and measurement.':i===1?
    'Complex electric amplitudes at the carrier. R = |Γ|², T = |τ|² Z₁/Z₂. A continuum flux residual on a discrete grid is not physical gain. Grid checks require equal μ.':
    i===0?'E² centroid before wall return. Small backward components and pulse dispersion can shift the estimate.':
    'Downward zero crossings at the first antinode. This free oscillation has no continuous drive. Nodes every '+num(10/p.mode)+' m, antinodes halfway between.'
  const details=rows?'Common time '+num(rows[0].t)+' ns. Four independent PEC meshes.':
    'Δx '+num(d.dx)+' m · Δt '+num(d.dt)+' ns · CFL '+p.S+' · '+num(d.ppw,1)+' cells / shortest λ · '+num(current.ms,1)+' ms including samples.<br>'+
    'Medium v '+num(d.materialSpeed)+' m/ns · λ '+num(d.ppw*d.dx)+' m · Z '+num(d.materialImpedance,2)+' Ω. '+(i===1?'Incident v '+Field.c+' m/ns · Z₀ '+num(Field.Z,2)+' Ω. R '+num(d.R)+' · T '+num(d.T)+'. ':'')+
    'E² centroid <span id="pos"></span>.<br>Lines join samples. H and E × H use face and half-step averaging. Map colors clip at ±A. +1 advances one stored sample. Click either plot to probe.'
  $('report').innerHTML='<div class="bar"><h3>Verification</h3><div class="row">'+(rows?'':'<button id="csv">Field CSV</button>')+'<button id="save">Export run ↓</button></div></div><p>'+details+'</p>'+
    (checks?matrix(checks):'')+'<p>'+t+'</p><details open><summary>Epistemic Lens</summary>'+lens([
      claims[i],i===1?refLink(spec.source)+' · mean-node reference for equal μ only':'Original Maxwell control',
      '1D transverse, linear, lossless, nondispersive. '+(p.boundary==='Mur'?'First-order outgoing Mur walls leave residual reflections.':'PEC enforces zero tangential E at both ends.'),
      '<span class="formula">'+equations[i]+'</span>',raw('Active specification',p),
      names[i]+' · '+(standing?'Single sine eigenmode. Carrier and launch position inactive.':'Initial Gaussian carrier. Mode index inactive.'),
      link('field-lab/yee.js','Yee update and diagnostics'),t,
      'Residual outside the listed tolerance, unresolved bandwidth or contamination by wall returns.',
      'No physical measurements. This model omits lateral structure and material loss.'
    ])+'</details>'+raw('Unrounded diagnostics',d||rows)
  if(i===1){
    const area=document.createElement('section')
    area.innerHTML='<button id="spectrum">Run carrier sweep</button><div id="response" class="flow"></div>'
    $('report').querySelector('details').before(area)
    $('spectrum').onclick=()=>spectrum(p)
  }
  if(!rows){
    $('report').insertAdjacentHTML('beforeend','<details><summary>Virtual pickup loop · Faraday law</summary><p>Imagine a stationary rectangular path one grid cell wide and 1 mm high in the xy plane, normal +z. Along that path the line integral is 0.001 m × (Eᵧ,right − Eᵧ,left). This uses no loading, shielding or sensor model. It does not predict a Drum Interlock fault or an actual terminal voltage. At the last node we use the previous cell.</p><output id="loop"></output></details>')
    draw()
    $('csv').onclick=()=>{
      const f=frames[frame]
      save('profile.csv','x_m,t_ns,Ey_V_per_m,Hz_A_per_m,flux_W_per_m2\n'+Array.from(f.E,(e,i)=>[i*d.dx,f.t,e,f.H[i],e*f.H[i]].join(',')).join('\n'))
    }
  }
  $('save').onclick=()=>{
    const {frames,p,...obs}=current
    if(frames){const f=frames[frame];obs.profile={n:f.n,t:f.t,E:Array.from(f.E),H:Array.from(f.H)}}
    evidenceExport('field.json',{experiment:names[i],units:spec.model_spec.units,parameters:p},obs,started,(current.ms??rows.reduce((a,b)=>a+b.ms,0))/1000,diff(p,baseline))
  }
}
function square(){
  const m=db.square
  $('view').innerHTML='<div class="layout"><section class="panel pad flow"><div class="bar"><h2>Square cavity</h2><div class="switch" id="res"></div></div><p>Final E𝓏 · normalized coordinates · arbitrary amplitude</p><canvas id="map" style="height:min(58vw,365px)" aria-label="Meep final field"></canvas><div id="axes" class="row"></div><output id="cell"></output></section><section class="panel pad"><div class="tag pink">Epistemic Lens</div><h3>Mode (1,1)</h3><p>In a lossless unit square with conducting walls, the fundamental has fL/c = √2/2. Separation of variables gives this reference.</p><p>Meep ran a central Gaussian source. Harminv fitted the strongest nearby peak after switch-off. Other modes and experimental losses remain untested.</p>'+link('field-lab/meep_square.py','Exact experiment',m.commit)+'<p>Quantities belong to this 2D run. Browser controls select recorded arrays only.</p><button id="download">Download record</button></section></div>'+
    '<section class="panel pad below">'+table(['Resolution','fL/c','Reference','Relative error','Limit','Check'],m.runs.map(r=>[r.n,num(r.frequency,8),num(r.reference,8),num(r.relative,8),m.tolerance,pass(r.relative<=m.tolerance)]))+raw('Raw Meep output',m)+'</section>'
  $('download').onclick=()=>save('square.json',m)
  function choose(i){
    const {field,n}=m.runs[i],max=Math.max(...field.flat().map(Math.abs))
    $('res').innerHTML=buttons(m.runs.map(r=>r.n+' × '+r.n),i)
    $('axes').innerHTML=['X','Y'].map(k=>'<label class="row">'+k+'<input id="'+k+'" type="range" min="0" max="'+(n-1)+'"></label>').join('')+'<span class="mono small">−'+num(max,2)+' <span class="ramp"></span> +'+num(max,2)+'</span>'
    redraw=()=>{
      const {g,w,h,label}=chart('map'),side=Math.min(w-85,h-40),dx=side/n,x=(w-side)/2,y=12
      field.forEach((row,j)=>row.forEach((v,k)=>{g.fillStyle='rgb('+palette(v/max).join(',')+')';g.fillRect(x+j*dx,y+(n-1-k)*dx,dx+.5,dx+.5)}))
      const a=+$('X').value,b=+$('Y').value
      g.strokeStyle=ink;g.strokeRect(x+a*dx,y+(n-1-b)*dx,dx,dx)
      label('−.5',x,y+side+19);label('x/L',w/2,y+side+19);label('+.5',x+side,y+side+19)
      label('+.5',x-21,y+8);label('−.5',x-21,y+side);label('y/L',x-21,y+side/2)
      $('cell').value='['+a+', '+b+'] · E𝓏 = '+num(field[a][b],7)
      $('map').onclick=e=>{$('X').value=Math.floor((e.offsetX-x)/dx);$('Y').value=n-1-Math.floor((e.offsetY-y)/dx);redraw()}
    }
    $('X').oninput=$('Y').oninput=redraw;redraw()
  }
  bind('res',choose);choose(1)
}
window.addEventListener('resize',()=>redraw?.())
document.addEventListener('visibilitychange',pause)
start(1)
if(location.hash==='#coarse')$('coarse').click()
function spectrum(p){
  const high=Math.min(900,.999*Field.c*1000*p.cells/(40*Math.sqrt(p.eps*p.mu)))
  const low=Math.max(100,high/4)
  if(high<=low){$('response').textContent='Insufficient frequency range. Refine the mesh.';return}
  const start=performance.now(),date=new Date().toISOString()
  const sweep=Array.from({length:9},(_,j)=>Field.run({...p,f:low+(high-low)*j/8},limits))
  const seconds=(performance.now()-start)/1000
  $('response').innerHTML='<p>Real electric reflection · nine independent packets. <span class="pink">Yee</span> · <span class="blue">dashed continuum</span>. Lines interpolate the samples. The carrier range stops above four cells per material wavelength.</p><canvas class="diag" id="responsePlot" aria-label="Carrier frequency response"></canvas>'+
    table(['MHz','Cells / λ₂','Re Γ','Im Γ','Grid error','Continuum'],sweep.map(r=>[num(r.p.f,2),num(r.data.ppw,1),num(r.data.r[0]),num(r.data.r[1]),num(r.checks[3]?.error),pass(r.checks[0].passed)]))+
    '<button id="saveSpectrum">Export sweep</button>'
  function plot(){
    const {w,h,line,label,g}=chart('responsePlot')
    const expected=sweep[0].checks[0].expected,ys=sweep.map(r=>r.data.r[0])
    const min=Math.min(...ys,expected)-.002,max=Math.max(...ys,expected)+.002
    const x=j=>65+j*(w-108)/8,y=a=>h-38-(h-60)*(a-min)/(max-min)
    for(const val of [min,(min+max)/2,max]){label(num(val,3),54,y(val)+4,dim,'right');line(x(0),y(val),x(8),y(val))}
    label(num(low,1),x(0),h-9);label('MHz',x(4),h-9);label(num(high,1),x(8),h-9)
    line(x(0),y(expected),x(8),y(expected),blue,[5,4],2)
    ys.forEach((a,i)=>{
      if(i)line(x(i-1),y(ys[i-1]),x(i),y(a),pink,[],2)
      g.fillStyle=pink;g.beginPath();g.arc(x(i),y(a),3,0,7);g.fill()
    })
  }
  $('saveSpectrum').onclick=()=>evidenceExport('spectrum.json',sweep.map(r=>r.p),sweep,date,seconds,diff(p,baseline))
  redraw=()=>{draw();plot()};plot()
}
