'use strict';
async function readSample(){const response=await fetch('sample_xy.txt');if(!response.ok)throw Error('Cannot load sample_xy.txt');const x=[],y=[];for(const line of (await response.text()).split(/\r?\n/)){const s=line.trim();if(!s||s.startsWith('#'))continue;const parts=s.split(/[\s,;]+/);if(parts.length<2)continue;const a=Number(parts[0]),b=Number(parts[1]);if(Number.isFinite(a)&&Number.isFinite(b)){x.push(a);y.push(b);}}if(x.length<2)throw Error('No XY data');return {x,y};}
function gaussian(x,amp,center,fwhm){return amp*Math.exp(-4*Math.LN2*(x-center)**2/fwhm**2);}
