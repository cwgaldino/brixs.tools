'use strict';
// Pure numerical and file functions are also exercised by tests.js in Node.
const TYPES = {
  gaussian: {names:['amp','center','fwhm'], bounds:{amp:[0,Infinity],fwhm:[Number.EPSILON,Infinity]}},
  lorentzian: {names:['amp','center','fwhm'], bounds:{amp:[0,Infinity],fwhm:[Number.EPSILON,Infinity]}},
  pseudo_voigt: {names:['amp','center','fwhm','eta'], bounds:{amp:[0,Infinity],fwhm:[Number.EPSILON,Infinity],eta:[0,1]}},
  linear: {names:['value'],bounds:{}}, constant: {names:['value'],bounds:{}}
};
function parseXY(text) {
  const rows=[];
  for (const [i,line] of text.split(/\r?\n/).entries()) {
    const clean=line.trim();
    if (!clean || clean.startsWith('#') || clean.startsWith('//')) continue;
    const cells=clean.split(/[\s,;]+/).filter(Boolean);
    if (cells.length<2) throw Error(`Line ${i+1}: expected two columns.`);
    const a=Number(cells[0]), b=Number(cells[1]);
    if (!Number.isFinite(a)||!Number.isFinite(b)) throw Error(`Line ${i+1}: invalid numeric data.`);
    rows.push([a,b]);
  }
  if (rows.length<2) throw Error('At least two XY data rows are required.');
  rows.sort((a,b)=>a[0]-b[0]);
  if (rows[0][0]===rows.at(-1)[0]) throw Error('The x range must be nonzero.');
  return {x:rows.map(r=>r[0]),y:rows.map(r=>r[1])};
}
function evaluate(e,x) {
  const p=e.p, d=x-(p.center||0), w=p.fwhm;
  switch(e.kind) {
    case 'gaussian': return p.amp*Math.exp(-4*Math.LN2*d*d/(w*w));
    case 'lorentzian': return p.amp*w*w/(w*w+4*d*d);
    case 'pseudo_voigt': return p.amp*(p.eta*w*w/(w*w+4*d*d)+(1-p.eta)*Math.exp(-4*Math.LN2*d*d/(w*w)));
    case 'linear': return p.value*x;
    case 'constant': return p.value;
  }
  return 0;
}
function fmt(n) {return String(Number(Number(n).toPrecision(8)));}
function pythonCode(entries, limits) {
  const lines=['model = Model()', ''];
  for(const e of entries){
    const args=[];
    for(const name of TYPES[e.kind].names){
      args.push(`${name}=${fmt(e.p[name])}`);
      for(const [side,k] of [['min',0],['max',1]]) if(Number.isFinite(e.bounds[name][k])) args.push(`${name}_${side}=${fmt(e.bounds[name][k])}`);
    }
    lines.push(`model.${e.kind}.add(${args.join(', ')})`);
  }
  lines.push('',`result = model.fit(x=s.x, y=s.y, limits=(${fmt(limits[0])}, ${fmt(limits[1])}))`);
  return lines.join('\n');
}
if (typeof module!=='undefined' && module.exports) module.exports={parseXY,evaluate,pythonCode,TYPES};
if (typeof document!=='undefined') {
  const $=id=>document.getElementById(id), svg=$('plot');
  const S={x:[],y:[],entries:[],selected:-1,limits:[0,1],view:[0,1],drag:null};
  const box={l:60,r:875,t:25,b:468};
  const NS='http://www.w3.org/2000/svg';
  const node=(tag,attrs={},parent=svg)=>{const n=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);parent.append(n);return n;};
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const xpos=x=>box.l+(x-S.view[0])/(S.view[1]-S.view[0])*(box.r-box.l);
  const xval=px=>S.view[0]+(px-box.l)/(box.r-box.l)*(S.view[1]-S.view[0]);
  let yr=[-1,1];
  const ypos=y=>box.b-(y-yr[0])/(yr[1]-yr[0])*(box.b-box.t);
  const yval=py=>yr[0]+(box.b-py)/(box.b-box.t)*(yr[1]-yr[0]);
  function svgpoint(event){const p=svg.createSVGPoint();p.x=event.clientX;p.y=event.clientY;return p.matrixTransform(svg.getScreenCTM().inverse());}
  function message(text){$('message').textContent=text;}
  function load(text,name){
    const d=parseXY(text); S.x=d.x;S.y=d.y;S.entries=[];S.selected=-1;
    S.limits=[d.x[0],d.x.at(-1)];S.view=[...S.limits];
    $('data-status').textContent=`${name}: ${d.x.length} points, x = ${fmt(d.x[0])} to ${fmt(d.x.at(-1))}`;
    render();message('Data loaded. Choose a component and click the plot.');
  }
  function defaultEntry(kind,x,y){
    const width=(S.x.at(-1)-S.x[0])*0.1;
    const bg=S.entries.reduce((s,e)=>s+(e.background?evaluate(e,x):0),0);
    const p=kind==='linear'?{value:Math.abs(x)>1e-12?y/x:0}:kind==='constant'?{value:y}:
      {amp:Math.max(0,y-bg),center:x,fwhm:width,...(kind==='pseudo_voigt'?{eta:0.5}:{})};
    const bounds={};for(const name of TYPES[kind].names)bounds[name]=[...(TYPES[kind].bounds[name]||[-Infinity,Infinity])];
    return {kind,p,bounds,steps:{},background:['constant','linear'].includes(kind)};
  }
  function addAt(x,y){if(!S.x.length){message('Load XY data first.');return;}
    const kind=$('kind').value;S.entries.push(defaultEntry(kind,x,y));S.selected=S.entries.length-1;render();}
  function total(x){return S.entries.reduce((v,e)=>v+evaluate(e,x),0);}
  function background(x){return S.entries.reduce((v,e)=>v+(e.background?evaluate(e,x):0),0);}
  function path(xs,fn){let d='';for(let i=0;i<xs.length;i++){const x=xpos(xs[i]),y=ypos(fn(xs[i],i));if(!Number.isFinite(x)||!Number.isFinite(y))continue;d+=(d?'L':'M')+x.toFixed(2)+' '+y.toFixed(2); }return d;}
  function line(x1,y1,x2,y2,stroke='#ccd6e0',extra={}){node('line',{x1,y1,x2,y2,stroke,...extra});}
  function renderPlot(){
    svg.replaceChildren();if(!S.x.length){node('text',{x:80,y:80,fill:'#68788a'}).textContent='Upload test.txt or your own XY data.';return;}
    const shown=S.x.map((x,i)=>[x,S.y[i]]).filter(p=>p[0]>=S.view[0]&&p[0]<=S.view[1]);
    const ys=shown.map(p=>p[1]);for(const e of S.entries)for(const x of S.x.filter(v=>v>=S.view[0]&&v<=S.view[1]))ys.push(evaluate(e,x)+(!e.background?background(x):0));
    for(const x of S.x.filter(v=>v>=S.view[0]&&v<=S.view[1]))ys.push(total(x));
    let low=Math.min(...ys),high=Math.max(...ys);if(!Number.isFinite(low)||!Number.isFinite(high)){low=-1;high=1;}
    const pad=Math.max((high-low)*.1,1e-5);yr=[low-pad,high+pad];
    const defs=node('defs');const clip=node('clipPath',{id:'plot-clip'},defs);node('rect',{x:box.l,y:box.t,width:box.r-box.l,height:box.b-box.t},clip);
    node('rect',{x:box.l,y:box.t,width:box.r-box.l,height:box.b-box.t,fill:'#fff',stroke:'#d5dfe9'});
    for(let i=0;i<=5;i++){
      const x=box.l+(box.r-box.l)*i/5, y=box.t+(box.b-box.t)*i/5;
      line(x,box.t,x,box.b,'#e9eef4');line(box.l,y,box.r,y,'#e9eef4');
      node('text',{x,y:box.b+20,'text-anchor':'middle',fill:'#596b80','font-size':12}).textContent=fmt(xval(x));
      node('text',{x:box.l-8,y:y+4,'text-anchor':'end',fill:'#596b80','font-size':12}).textContent=fmt(yval(y));
    }
    node('text',{x:(box.l+box.r)/2,y:510,'text-anchor':'middle',fill:'#40536b'}).textContent='x';
    node('path',{d:path(S.x,(_,i)=>S.y[i]),fill:'none',stroke:'#313b4a','stroke-width':1.2,'clip-path':'url(#plot-clip)'});
    const colors=['#257cba','#9a6ac6','#25a27a','#b57c26','#c05d6d'];
    S.entries.forEach((e,i)=>{
      node('path',{d:path(S.x,x=>evaluate(e,x)+(e.background?0:background(x))),fill:'none',stroke:colors[i%colors.length],opacity:i===S.selected?1:.48,'stroke-width':i===S.selected?2.8:1.6,'pointer-events':'none','clip-path':'url(#plot-clip)'});
    });
    if(S.entries.length)node('path',{d:path(S.x,x=>total(x)),fill:'none',stroke:'#d63e43','stroke-width':2.5,'pointer-events':'none','clip-path':'url(#plot-clip)'});
    for(const [i,x] of S.limits.entries()){
      const a=i===0?box.l:xpos(x), b=i===0?xpos(x):box.r;
      node('rect',{x:Math.min(a,b),y:box.t,width:Math.abs(b-a),height:box.b-box.t,fill:'#15283a','fill-opacity':.12,'pointer-events':'none','clip-path':'url(#plot-clip)'});
      line(xpos(x),box.t,xpos(x),box.b,'#d02d35',{'stroke-dasharray':'7 5','stroke-width':2});
      node('rect',{x:xpos(x)-8,y:box.t,width:16,height:box.b-box.t,fill:'transparent','data-drag':`limit${i}`,style:'cursor:ew-resize'});
    }
    if(S.selected>=0){const e=S.entries[S.selected],p=e.p;
      const handles=[];
      if('center' in p){handles.push(['center',p.center,p.amp+(e.background?0:background(p.center))]);
        for(const sign of [-1,1]){const x=p.center+sign*p.fwhm/2;handles.push(['width',x,p.amp/2+(e.background?0:background(x))]);}}
      else if(e.kind==='constant')handles.push(['constant',(S.view[0]+S.view[1])/2,p.value]);
      else{const x=S.view[1]-(S.view[1]-S.view[0])*.1;handles.push(['linear',x,p.value*x]);}
      for(const [name,x,y] of handles)node('circle',{cx:xpos(x),cy:ypos(y),r:7,fill:name==='width'?'#f1a335':'#267ed2',stroke:'white','stroke-width':2,'data-drag':name,style:'cursor:move'});
    }
    node('text',{x:box.r,y:18,'text-anchor':'end',fill:'#52687e','font-size':12}).textContent='Red: model and fitting limits';
  }
  function renderEntries(){const div=$('entries');div.replaceChildren();S.entries.forEach((e,i)=>{
    const row=document.createElement('div');row.className='entry'+(i===S.selected?' active':'');row.textContent=`${i+1}. ${e.kind}`;row.onclick=()=>{S.selected=i;render();};
    const label=document.createElement('label');const cb=document.createElement('input');cb.type='checkbox';cb.checked=e.background;cb.onchange=event=>{event.stopPropagation();e.background=cb.checked;render();};
    label.append(cb,document.createTextNode(' Background'));row.append(label);div.append(row);
  });}
  function renderParams(){const el=$('params');el.replaceChildren();if(S.selected<0){el.textContent='Select or add a component.';return;}
    const e=S.entries[S.selected];const header=document.createElement('div');header.className='param-row param-head';
    for(const t of ['Parameter','Value','Step','Min','Max']){const span=document.createElement('span');span.textContent=t;header.append(span);}el.append(header);
    for(const name of TYPES[e.kind].names){const row=document.createElement('div');row.className='param-row';const label=document.createElement('span');label.textContent=name;row.append(label);
      const [min,max]=e.bounds[name];const values=[e.p[name],e.steps[name]||(name==='eta'?.05:Math.max((S.x.at(-1)-S.x[0])*.01,.001)),min,max];
      values.forEach((v,j)=>{const input=document.createElement('input');input.type=j>=2?'text':'number';input.step='any';input.value=Number.isFinite(v)?String(v):v<0?'-inf':'inf';input.title=['Value','Step','Minimum','Maximum'][j];if(j===0)input.step=String(values[1]);
        input.onchange=()=>{try{const val=input.value.trim().toLowerCase()==='inf'?Infinity:input.value.trim().toLowerCase()==='-inf'?-Infinity:Number(input.value);
          if(Number.isNaN(val)||(j<2&&!Number.isFinite(val))||(j===1&&val<=0))throw Error('Invalid number or step.');
          if(j===0)e.p[name]=clamp(val,...e.bounds[name]);
          else if(j===1){e.steps[name]=val;row.children[1].step=String(val);return;}
          else {e.bounds[name][j-2]=val;if(e.bounds[name][0]>e.bounds[name][1])throw Error('Min cannot exceed max.');e.p[name]=clamp(e.p[name],...e.bounds[name]);}
          render();}catch(err){message(err.message);renderParams();}};row.append(input);});el.append(row);
    }
  }
  function render(){renderEntries();renderParams();renderPlot();$('fit-min').value=String(S.limits[0]);$('fit-max').value=String(S.limits[1]);$('code').value=pythonCode(S.entries,S.limits);}
  function setLimit(i,v){const gap=(S.x.at(-1)-S.x[0])*1e-6;S.limits[i]=i===0?clamp(v,S.x[0],S.limits[1]-gap):clamp(v,S.limits[0]+gap,S.x.at(-1));render();}
  $('upload').onchange=async e=>{const file=e.target.files[0];if(!file)return;try{load(await file.text(),file.name);}catch(err){message(err.message);}};
  $('sample').onclick=async()=>{try{const res=await fetch('test.txt');if(!res.ok)throw Error('Cannot load sample.');load(await res.text(),'test.txt');}catch(err){message(`${err.message} Use a local web server or upload test.txt manually.`);}};
  $('add').onclick=()=>addAt(S.x.length?(S.x[0]+S.x.at(-1))/2:0,S.y.length?Math.max(...S.y)*.6:1);
  $('remove').onclick=()=>{if(S.selected<0)return;S.entries.splice(S.selected,1);S.selected=Math.min(S.selected,S.entries.length-1);render();};
  $('reset-view').onclick=()=>{if(S.x.length){S.view=[S.x[0],S.x.at(-1)];renderPlot();}};
  $('fit-min').onchange=e=>{if(S.x.length&&Number.isFinite(Number(e.target.value)))setLimit(0,Number(e.target.value));};
  $('fit-max').onchange=e=>{if(S.x.length&&Number.isFinite(Number(e.target.value)))setLimit(1,Number(e.target.value));};
  $('copy').onclick=async()=>{try{await navigator.clipboard.writeText($('code').value);message('Python code copied.');}catch{ $('code').select();document.execCommand('copy');message('Select and copy the generated code.');}};
  svg.addEventListener('pointerdown',e=>{if(!S.x.length)return;const pt=svgpoint(e),target=e.target.closest('[data-drag]');
    if(target){S.drag={kind:target.dataset.drag};svg.setPointerCapture(e.pointerId);return;}
    if(pt.x<box.l||pt.x>box.r||pt.y<box.t||pt.y>box.b)return;
    if(e.shiftKey){S.drag={kind:'pan',start:pt.x,view:[...S.view]};svg.setPointerCapture(e.pointerId);return;}
    if($('click-add').checked)addAt(xval(pt.x),yval(pt.y));
  });
  svg.addEventListener('pointermove',e=>{if(!S.drag)return;const pt=svgpoint(e),x=xval(pt.x),y=yval(pt.y),kind=S.drag.kind;
    if(kind.startsWith('limit')){setLimit(Number(kind.at(-1)),x);return;}
    if(kind==='pan'){const span=S.drag.view[1]-S.drag.view[0],dx=(pt.x-S.drag.start)/(box.r-box.l)*span;const lo=S.x[0],hi=S.x.at(-1);let a=S.drag.view[0]-dx;a=clamp(a,lo,hi-span);S.view=[a,a+span];renderPlot();return;}
    if(S.selected<0)return;const entry=S.entries[S.selected],p=entry.p;
    if(kind==='center'){p.center=clamp(x,...entry.bounds.center);p.amp=clamp(y-(entry.background?0:background(p.center)),...entry.bounds.amp);}
    else if(kind==='width')p.fwhm=clamp(Math.max(2*Math.abs(x-p.center),Number.EPSILON),...entry.bounds.fwhm);
    else if(kind==='constant')p.value=clamp(y,...entry.bounds.value);
    else if(kind==='linear'){const hx=S.view[1]-(S.view[1]-S.view[0])*.1;if(Math.abs(hx)>1e-12)p.value=clamp(y/hx,...entry.bounds.value);}
    render();
  });
  svg.addEventListener('pointerup',()=>S.drag=null);svg.addEventListener('pointercancel',()=>S.drag=null);
  svg.addEventListener('wheel',e=>{if(!S.x.length)return;e.preventDefault();const p=svgpoint(e),factor=e.deltaY>0?1.18:1/1.18,lo=S.x[0],hi=S.x.at(-1),full=hi-lo;
    const span=clamp((S.view[1]-S.view[0])*factor,full/1000,full),focus=clamp((p.x-box.l)/(box.r-box.l),0,1);
    let a=xval(p.x)-focus*span;a=clamp(a,lo,hi-span);S.view=[a,a+span];renderPlot();
  },{passive:false});
  render();
}
