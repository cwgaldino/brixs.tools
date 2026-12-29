'use strict';
const $ = id => document.getElementById(id);
const state = {x:[], y:[], filename:'', components:[], selected:-1, limits:[0,1], plot:null, sources:null, syncing:false};
const fmt = v => Number.isFinite(v) ? Number(v.toPrecision(9)).toString() : (v < 0 ? '-inf' : 'inf');
const clamp = (v,lo,hi) => Math.max(lo,Math.min(hi,v));
function parseXY(text) {
  const rows=[];
  for (const line of text.split(/\r?\n/)) {
    const s=line.trim(); if (!s || /^[#;%]/.test(s)) continue;
    const parts=s.split(/[\s,;]+/).filter(Boolean);
    if (parts.length < 2) continue;
    const x=Number(parts[0]), y=Number(parts[1]);
    if (Number.isFinite(x) && Number.isFinite(y)) rows.push([x,y]);
  }
  if (rows.length < 3) throw Error('Expected at least three valid numeric XY rows.');
  rows.sort((a,b)=>a[0]-b[0]);
  for(let i=1;i<rows.length;i++) if(rows[i][0]===rows[i-1][0]) throw Error('Duplicate x values are not supported.');
  return {x:rows.map(r=>r[0]),y:rows.map(r=>r[1])};
}
function param(value,min=-Infinity,max=Infinity,step=0.1){return {value,min,max,step};}
function makeComponent(kind,x,y){
  const span=state.x.length?state.x.at(-1)-state.x[0]:10;
  const width=Math.max(span/10,1e-6);
  const baseline=state.y.length?Math.min(...state.y):0;
  const height=state.y.length?Math.max(...state.y)-baseline:1;
  const p={};
  if(['gaussian','lorentzian','pseudo_voigt'].includes(kind)){
    p.amp=param(Math.max(0,y-baseline),0,Infinity,height/20||0.1);
    p.center=param(x,-Infinity,Infinity,width/10);
    p.fwhm=param(width,Math.max(width*1e-5,1e-10),Infinity,width/10);
    if(kind==='pseudo_voigt')p.mix=param(0.5,0,1,0.05);
  }else if(kind==='constant') p.value=param(baseline);
  else {p.value=param(baseline);p.slope=param(0);}
  return {kind,p};
}
function profile(c,x){
  const p=c.p, get=k=>p[k].value;
  if(c.kind==='constant')return get('value');
  if(c.kind==='linear')return get('value')+get('slope')*x;
  const u=(x-get('center'))/get('fwhm');
  const gauss=Math.exp(-4*Math.log(2)*u*u),lorentz=1/(1+4*u*u);
  if(c.kind==='gaussian')return get('amp')*gauss;
  if(c.kind==='lorentzian')return get('amp')*lorentz;
  return get('amp')*((1-get('mix'))*gauss+get('mix')*lorentz);
}
function modelAt(x){let s=0;for(const c of state.components)s+=profile(c,x);return s;}
function setStatus(msg){$('status').textContent=msg;}
function updateCode(){
  const lines=['# Load the same XY file into x and y before running this code.','import brixs as br','from brixs.addons.fitting import Model','','s = br.Spectrum(x=x, y=y)','model = Model(s)'];
  for(const c of state.components){
    const args=Object.entries(c.p).map(([k,v])=>{
      const a=[`${k}=${fmt(v.value)}`];if(Number.isFinite(v.min))a.push(`${k}_min=${fmt(v.min)}`);if(Number.isFinite(v.max))a.push(`${k}_max=${fmt(v.max)}`);return a.join(', ');
    }).join(', ');
    lines.push(`model.${c.kind}.add(${args})`);
  }
  lines.push('',`result = model.fit(limits=(${fmt(state.limits[0])}, ${fmt(state.limits[1])}))`);
  $('code').value=lines.join('\n');
}
function renderList(){
  $('components').replaceChildren();
  state.components.forEach((c,i)=>{
    const b=document.createElement('button');b.className='component'+(i===state.selected?' active':'');
    b.textContent=`${i+1}. ${c.kind.replace('_',' ')}`;
    b.addEventListener('click',()=>select(i));$('components').append(b);
  });
}
function select(i){state.selected=i;renderList();renderParameters();refreshPlot();}
function renderParameters(){
  const host=$('parameters');host.replaceChildren();const c=state.components[state.selected];
  if(!c){host.textContent='Select a component.';return;}
  const head=document.createElement('div');head.className='row head';
  for(const s of ['Name','Value','Step','Min','Max']){const el=document.createElement('span');el.textContent=s;head.append(el);}host.append(head);
  for(const [name,p] of Object.entries(c.p)){
    const row=document.createElement('div');row.className='row';const title=document.createElement('span');title.textContent=name;row.append(title);
    for(const key of ['value','step','min','max']){
      const input=document.createElement('input');input.type='text';input.value=fmt(p[key]);input.title=`${name} ${key}`;
        input.addEventListener('change',()=>{
          const raw=input.value.trim();
          const v=/^\+?inf(inity)?$/i.test(raw)?Infinity:/^-inf(inity)?$/i.test(raw)?-Infinity:Number(raw);
          if(!raw || Number.isNaN(v) || (!Number.isFinite(v) && key!=='min' && key!=='max')){
            input.value=fmt(p[key]);setStatus('Invalid parameter value.');return;
          }
          if(key==='value' && name==='fwhm' && (!Number.isFinite(v) || v<=0)){
            input.value=fmt(p.value);setStatus('Error: FWHM must be greater than zero.');return;
          }
          if(key==='step' && (!Number.isFinite(v) || v<=0)){
            input.value=fmt(p.step);setStatus('Step must be greater than zero.');return;
          }
          if(key==='min' || key==='max'){
            p[key]=name==='fwhm' && key==='min' ? Math.max(v,1e-11) : v;
            if(p.min>p.max){if(key==='min')p.max=p.min;else p.min=p.max;}
            if(name==='fwhm'){
              p.min=Math.max(p.min,1e-11);
              p.max=Math.max(p.max,p.min);
            }
            p.value=clamp(p.value,p.min,p.max);
          }else if(v<p.min || v>p.max){
            input.value=fmt(p[key]);setStatus('Value must be within its bounds.');return;
          }else p[key]=v;
          renderParameters();refreshPlot();
        });row.append(input);
    }host.append(row);
  }
}
function markerData(){
  const c=state.components[state.selected];
  if(!c||!c.p.center)return {x:[],y:[]};
  const x=c.p.center.value;return {x:[x],y:[modelAt(x)]};
}
function refreshPlot(){
  if(!state.sources)return;
  const x=state.x, components=state.components;
  state.syncing=true;
  state.sources.total.data={x,y:x.map(modelAt)};
  state.sources.selected.data=components[state.selected]?{x,y:x.map(t=>profile(components[state.selected],t))}:{x:[],y:[]};
  state.sources.marker.data=markerData();
  state.syncing=false;
  state.sources.left.location=state.limits[0];
  state.sources.right.location=state.limits[1];
  updateCode();
}
function updateLimits(lo,hi){
  if(!Number.isFinite(lo)||!Number.isFinite(hi)||lo>=hi){setStatus('Fit min must be smaller than fit max.');return false;}
  state.limits=[lo,hi];$('xmin').value=fmt(lo);$('xmax').value=fmt(hi);refreshPlot();return true;
}
function buildPlot(){
  if(!window.Bokeh){setStatus('BokehJS failed to load. Check your internet connection.');return;}
  const B=Bokeh;
  const plot=B.Plotting.figure({title:'Spectrum and model',width:900,height:490,tools:'pan,wheel_zoom,box_zoom,reset,save',active_scroll:'wheel_zoom',x_axis_label:'x',y_axis_label:'Intensity'});
  const experimental=new B.ColumnDataSource({data:{x:state.x,y:state.y}});
  const total=new B.ColumnDataSource({data:{x:state.x,y:state.x.map(modelAt)}});
  const selected=new B.ColumnDataSource({data:{x:[],y:[]}});
  const marker=new B.ColumnDataSource({data:{x:[],y:[]}});
  plot.line({field:'x'},{field:'y'},{source:experimental,line_color:'#334155',line_width:1,legend_label:'Data'});
  plot.line({field:'x'},{field:'y'},{source:total,line_color:'#dc2626',line_width:2.5,legend_label:'Total model'});
  plot.line({field:'x'},{field:'y'},{source:selected,line_color:'#0a86ba',line_width:2,line_dash:'dashed',legend_label:'Selected component'});
  const peakRenderer=plot.scatter({field:'x'},{field:'y'},{source:marker,size:15,fill_color:'#0a86ba',line_color:'white'});
  const peakTool=new B.PointDrawTool({renderers:[peakRenderer],add:false});
  plot.add_tools(peakTool);plot.toolbar.active_tap=peakTool;
  const left=new B.Span({location:state.limits[0],dimension:'height',line_color:'#c84a39',line_dash:'dashed',line_width:2});
  const right=new B.Span({location:state.limits[1],dimension:'height',line_color:'#c84a39',line_dash:'dashed',line_width:2});
  plot.add_layout(left);plot.add_layout(right);
  state.sources={experimental,total,selected,marker,left,right};state.plot=plot;
  marker.change.connect(()=>{
    if(state.syncing)return;const c=state.components[state.selected];if(!c||!c.p.center||!marker.data.x.length)return;
    const x=Number(marker.data.x[0]),y=Number(marker.data.y[0]);if(!Number.isFinite(x)||!Number.isFinite(y))return;
    c.p.center.value=clamp(x,c.p.center.min,c.p.center.max);
    const other=modelAt(c.p.center.value)-profile(c,c.p.center.value);
    c.p.amp.value=clamp(Math.max(0,y-other),c.p.amp.min,c.p.amp.max);
    renderParameters();refreshPlot();
  });
  $('plot').replaceChildren();B.Plotting.show(plot,'#plot');refreshPlot();
}
function refreshLimits(){if(state.sources){state.sources.left.location=state.limits[0];state.sources.right.location=state.limits[1];}}
function loadData(text,name){
  const parsed=parseXY(text);state.x=parsed.x;state.y=parsed.y;state.filename=name;
  state.components=[];state.selected=-1;state.limits=[state.x[0],state.x.at(-1)];
  $('data-info').textContent=`${name}: ${state.x.length} points, x = ${fmt(state.x[0])} to ${fmt(state.x.at(-1))}`;
  $('xmin').value=fmt(state.limits[0]);$('xmax').value=fmt(state.limits[1]);
  state.sources=null;renderList();renderParameters();buildPlot();updateCode();
  $('results').textContent='Not fitted yet.';setStatus('Data loaded. Add components and adjust their parameters.');
}
function addComponent(x,y){
  if(!state.x.length){setStatus('Load data first.');return;}
  x ??= state.x[Math.floor(state.x.length/2)];
  y ??= state.y[Math.floor(state.y.length/2)];
  state.components.push(makeComponent($('kind').value,x,y));select(state.components.length-1);setStatus('Component added.');
}
function solve(A,b){
  const n=b.length, a=A.map((row,i)=>[...row,b[i]]);
  for(let k=0;k<n;k++){
    let p=k;for(let i=k+1;i<n;i++)if(Math.abs(a[i][k])>Math.abs(a[p][k]))p=i;
    if(Math.abs(a[p][k])<1e-20)return null;
    [a[k],a[p]]=[a[p],a[k]];
    const v=a[k][k];for(let j=k;j<=n;j++)a[k][j]/=v;
    for(let i=0;i<n;i++)if(i!==k){const f=a[i][k];for(let j=k;j<=n;j++)a[i][j]-=f*a[k][j];}
  }return a.map(r=>r[n]);
}
function fitData(){
  if(!state.x.length||!state.components.length){setStatus('Load data and add a component first.');return;}
  const indices=state.x.map((x,i)=>x>=state.limits[0]&&x<=state.limits[1]?i:-1).filter(i=>i>=0);
  // Prevent a fitted peak from becoming narrower than the sampled data can resolve.
  const spacing=state.x.slice(1).map((x,i)=>x-state.x[i]).sort((a,b)=>a-b);
  const widthFloor=Math.max(2*spacing[Math.floor(spacing.length/2)],(state.x.at(-1)-state.x[0])/1000,1e-11);
  for(const c of state.components){
    if(!c.p.fwhm)continue;
    const p=c.p.fwhm;
    p.min=Math.max(p.min,widthFloor);
    p.max=Math.max(p.max,p.min);
    p.value=clamp(p.value,p.min,p.max);
  }
  const pars=state.components.flatMap(c=>Object.values(c.p));
  if(indices.length<=pars.length){setStatus('Not enough data points within the fit limits.');return;}
  const xs=indices.map(i=>state.x[i]),ys=indices.map(i=>state.y[i]);
  const values=()=>pars.map(p=>p.value);
  const assign=v=>v.forEach((a,i)=>pars[i].value=a);
  const prediction=()=>xs.map(modelAt);
  const cost=pred=>pred.reduce((s,v,i)=>s+(ys[i]-v)**2,0);
  let pred=prediction(),sse=cost(pred),lambda=1e-2,accepted=0;
  for(let iter=0;iter<100;iter++){
    const base=values(),m=pars.length,n=xs.length,J=Array.from({length:m},()=>new Float64Array(n));
    for(let j=0;j<m;j++){
      const p=pars[j],h=Math.max(Math.abs(base[j])*1e-5,Math.abs(p.step)*1e-4,1e-7);
      const plus=clamp(base[j]+h,p.min,p.max),minus=clamp(base[j]-h,p.min,p.max);
      if(plus===minus)continue;
      p.value=plus;const yp=prediction();p.value=minus;const ym=prediction();p.value=base[j];
      for(let i=0;i<n;i++)J[j][i]=(yp[i]-ym[i])/(plus-minus);
    }
    const A=Array.from({length:m},()=>Array(m).fill(0)),b=Array(m).fill(0);
    for(let j=0;j<m;j++)for(let i=0;i<n;i++){
      b[j]+=J[j][i]*(ys[i]-pred[i]);
      for(let k=0;k<=j;k++)A[j][k]+=J[j][i]*J[k][i];
    }
    for(let j=0;j<m;j++){for(let k=0;k<j;k++)A[k][j]=A[j][k];A[j][j]+=lambda*(A[j][j]+1e-8);}
    const delta=solve(A,b);if(!delta)break;
    const candidate=base.map((v,j)=>clamp(v+delta[j],pars[j].min,pars[j].max));
    assign(candidate);const trial=prediction(),next=cost(trial);
    if(Number.isFinite(next)&&next<sse){const gain=sse-next;sse=next;pred=trial;accepted++;lambda=Math.max(1e-9,lambda/3);if(gain<1e-12*Math.max(1,sse))break;}
    else{assign(base);lambda=Math.min(1e15,lambda*10);if(lambda>=1e15)break;}
  }
  const mean=ys.reduce((a,b)=>a+b,0)/ys.length;
  const tss=ys.reduce((s,y)=>s+(y-mean)**2,0);
  $('results').textContent=`Points: ${xs.length}\nParameters: ${pars.length}\nAccepted steps: ${accepted}\nSSE: ${fmt(sse)}\nRMSE: ${fmt(Math.sqrt(sse/xs.length))}\nR²: ${tss>0?fmt(1-sse/tss):'n/a'}`;
  renderParameters();refreshPlot();setStatus(accepted?'Fit completed. Inspect the result and parameters.':'Fit did not improve the initial model.');
}
$('file').addEventListener('change',async e=>{const file=e.target.files[0];if(file)try{loadData(await file.text(),file.name);}catch(err){setStatus(err.message);}e.target.value='';});
const drop=$('drop');
for(const target of [drop,document.body]){
  target.addEventListener('dragover',e=>{if(e.dataTransfer?.types.includes('Files')){e.preventDefault();drop.classList.add('over');}});
  target.addEventListener('drop',async e=>{if(!e.dataTransfer?.files.length)return;e.preventDefault();e.stopPropagation();drop.classList.remove('over');const file=e.dataTransfer.files[0];try{loadData(await file.text(),file.name);}catch(err){setStatus(err.message);}});
  target.addEventListener('dragleave',e=>{if(e.target===drop)drop.classList.remove('over');});
}
$('sample').addEventListener('click',()=>{
  const x=Array.from({length:500},(_,i)=>-4+14*i/499);
  const y=x.map((t,i)=>0.12+0.025*t+0.8*Math.exp(-4*Math.log(2)*(t/0.9)**2)+2.9*Math.exp(-4*Math.log(2)*((t-4)/1.2)**2)+0.04*Math.sin(i*7));
  loadData(x.map((t,i)=>`${t} ${y[i]}`).join('\n'),'synthetic sample');
});
$('add').addEventListener('click',()=>addComponent());
$('remove').addEventListener('click',()=>{if(state.selected<0)return;state.components.splice(state.selected,1);state.selected=Math.min(state.selected,state.components.length-1);renderList();renderParameters();refreshPlot();});
for(const id of ['xmin','xmax'])$(id).addEventListener('change',()=>{if(updateLimits(Number($('xmin').value),Number($('xmax').value)))refreshLimits();});
$('fit').addEventListener('click',fitData);
$('reset-view').addEventListener('click',()=>{if(state.x.length)buildPlot();});
$('copy').addEventListener('click',async()=>{try{await navigator.clipboard.writeText($('code').value);setStatus('BRIXS code copied.');}catch{ $('code').select();setStatus('Select and copy the generated code manually.');}});
// Keep the plotting API available for lightweight browser-console tests.
window.BRIXSTool={parseXY,profile,fitData,state,loadData};
updateCode();
