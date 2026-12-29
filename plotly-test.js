(async()=>{
const div=document.getElementById('plot'), ids=['amp','center','fwhm'];let data;
try{data=await readSample();}catch(e){div.textContent=e.message;return;}
const get=id=>Number(document.getElementById(id).value);
let selected=true,drag=false;
const marker=()=>({x:[get('center')],y:[get('amp')],mode:'markers',type:'scatter',name:'Drag me',marker:{size:15,color:'#237db2'},hoverinfo:'x+y'});
const curves=()=>[
{x:data.x,y:data.y,mode:'lines',name:'Experimental',line:{color:'#343d4a',width:1}},
{x:data.x,y:data.x.map(x=>gaussian(x,get('amp'),get('center'),get('fwhm'))),mode:'lines',name:'Gaussian',line:{color:'#267db3',width:selected?3:2}},
marker()];
const layout={margin:{t:25,l:60,r:25,b:55},height:530,dragmode:'zoom',uirevision:'keep-view',xaxis:{title:'x'},yaxis:{title:'Intensity'},showlegend:true};
await Plotly.newPlot(div,curves(),layout,{responsive:true,scrollZoom:true,displayModeBar:true,displaylogo:false});
const status=document.getElementById('status');
async function update(){await Plotly.react(div,curves(),layout,{responsive:true,scrollZoom:true,displayModeBar:true,displaylogo:false});}
ids.forEach(id=>document.getElementById(id).addEventListener('input',update));
div.on('plotly_click',event=>{if(event.points.some(p=>p.curveNumber===1||p.curveNumber===2)){selected=true;status.textContent='Selected: Gaussian';update();}});
// Dragging a marker is deliberately limited to the marker trace, so pan/zoom remain Plotly-native.
div.addEventListener('pointerdown',e=>{if(!e.target.closest('.scatterlayer .trace:nth-child(3)'))return;drag=true;});
window.addEventListener('pointerup',()=>drag=false);
window.addEventListener('pointermove',e=>{if(!drag)return;const full=div._fullLayout;if(!full?.xaxis||!full?.yaxis)return;const rect=div.getBoundingClientRect(),px=e.clientX-rect.left-full._size.l,py=e.clientY-rect.top-full._size.t;const x=full.xaxis.p2l(px),y=full.yaxis.p2l(py);if(!Number.isFinite(x)||!Number.isFinite(y))return;document.getElementById('center').value=x.toFixed(4);document.getElementById('amp').value=Math.max(0,y).toFixed(4);update();});
})();
