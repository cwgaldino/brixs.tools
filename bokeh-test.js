(async()=>{
const host=document.getElementById('plot');if(!window.Bokeh){host.textContent='BokehJS CDN did not load.';return;}
let data;try{data=await readSample();}catch(e){host.textContent=e.message;return;}
try{
const B=Bokeh;const source=new B.ColumnDataSource({data:{x:[4],y:[3]}});
const plot=B.Plotting.figure({title:'Experimental data and draggable Gaussian marker',width:980,height:510,tools:'pan,wheel_zoom,box_zoom,reset,save',active_scroll:'wheel_zoom',x_axis_label:'x',y_axis_label:'Intensity'});
plot.line(data.x,data.y,{line_color:'#343d4a',line_width:1});
const modelSource=new B.ColumnDataSource({data:{x:data.x,y:data.x.map(x=>gaussian(x,3,4,1))}});
plot.line({field:'x'},{field:'y'},{source:modelSource,line_color:'#267db3',line_width:3});
const renderer=plot.scatter({field:'x'},{field:'y'},{source,size:15,fill_color:'#237db2',line_color:'white'});
const tool=new B.PointDrawTool({renderers:[renderer],add:false});plot.add_tools(tool);plot.toolbar.active_tap=tool;
B.Plotting.show(plot,'#plot');
const amp=document.getElementById('amp'),center=document.getElementById('center'),fwhm=document.getElementById('fwhm');
function update(){const a=Number(amp.value),c=Number(center.value),w=Number(fwhm.value);if(!(w>0))return;modelSource.data={x:data.x,y:data.x.map(x=>gaussian(x,a,c,w))};source.data={x:[c],y:[a]};}
function dragged(){const c=source.data.x[0],a=source.data.y[0];if(!Number.isFinite(c)||!Number.isFinite(a))return;center.value=c.toFixed(4);amp.value=Math.max(0,a).toFixed(4);modelSource.data={x:data.x,y:data.x.map(x=>gaussian(x,Number(amp.value),c,Number(fwhm.value)))};document.getElementById('status').textContent='Marker moved';}
source.change.connect(dragged);[amp,center,fwhm].forEach(el=>el.addEventListener('change',update));
}catch(e){host.textContent='BokehJS setup error: '+e.message;console.error(e);}
})();
