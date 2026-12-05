// Line integral counterclockwise in the xy plane. No connected electrical circuit.
function virtualLoop(E,node){
  const i=Math.min(E.length-2,node)
  return {left:i,volts:0.001*(E[i+1]-E[i])}
}
if(typeof module!=='undefined')module.exports=virtualLoop
