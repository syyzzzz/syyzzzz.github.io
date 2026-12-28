const c=document.getElementById('portrait'),ctx=c.getContext('2d'),btn=document.getElementById('motion');
c.width=c.height=1350;ctx.scale(2.25,2.25);
const tau=Math.PI*2;
let playing=innerWidth>780&&!matchMedia('(prefers-reduced-motion: reduce)').matches,t=1,hover=null;
function stroke(points,w=1,color='#142015'){
 ctx.beginPath();ctx.lineWidth=w;ctx.strokeStyle=color;
 points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke()
}
const seq=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n));
function draw(){
 ctx.clearRect(0,0,600,600);
 const mouth=hover??(.52+.29*Math.sin(3*t)+.18*Math.sin(6.2*t)),yaw=.36+.17*Math.sin(t*.72);
 const rows=[[0,227,227,0],[5,184,276,39],[20,146,312,75],[45,114,342,108],[80,88,365,130],[120,74,374,145],[155,69,376,150],[180,70,383,151],[195,71,371,150],[220,74,385,145],[240,81,411,141],[248,85,411,137],[257,90,381,135],[273,98,383,131],[281,105,393,129],[288,111,377,127],[294,116,361-20*mouth,125],[302+22*mouth,123,364-15*mouth,121],[309+22*mouth,133,388-9*mouth,119],[323+22*mouth,144,376-9*mouth,114],[350+21*mouth,169,381-13*mouth,102],[365+21*mouth,195,360-15*mouth,79],[373+21*mouth,248,334-15*mouth,45],[376+21*mouth,286,286,0]];
 function pt(u,a){
 const f=u*(rows.length-1),k=Math.min(rows.length-2,Math.floor(f)),[y,b,x,r]=rows[k].map((v,i)=>v+(rows[k+1][i]-v)*(f-k));
 const s=Math.sin(a),z=r*s,co=Math.cos(a),front=Math.max(0,co);
 const ridge=(x-372)*Math.exp(-s*s*20)*front;
 const X=(x+b)/2+(x-b)/2*co-(y>155&&y<350?(x-372)*front-ridge:0)-230;
 return [239+X*Math.cos(yaw)-z*Math.sin(yaw)+(y-185)*.105,70+y-X*.095-z*.09]
 }
 for(let i=0;i<92;i++)stroke(seq(95,u=>pt(u,i*tau/92)),i%4?.62:1.2,i<46?'#152119aa':'#14201535');
 for(let i=0;i<95;i++)stroke(seq(132,v=>pt(i/95,v*tau)),i%4?.64:1.1,'#172714af');
 for(let i=0;i<19;i++)stroke(seq(80,v=>[235+Math.cos(v*tau)*86*(1-i*.047)+17*Math.sin(3*v*tau+t*.4),205+Math.sin(v*tau)*71*(1-i*.046)+8*Math.sin(6*v*tau)]),1,'#121909');
 for(let i=0;i<16;i++)stroke(seq(70,v=>[213+i*3+133*v**3,526-176*v-8*Math.sin(v*6+i*.1)]),1.15);
 for(let i=0;i<11;i++)stroke(seq(100,v=>[394+210*v,350+mouth*13+(i-5)*(2+v*12)+Math.sin(13*v-4*t+i*.33)*v*mouth*42]),1.5,'#e73919');
}
function tick(){if(!playing)return;t+=.017;draw();requestAnimationFrame(tick)}
function label(){btn.textContent=playing?'Ⅱ Pause':'▷ Play'}
btn.onclick=()=>{playing=!playing;label();if(playing)tick()};
c.onpointermove=e=>{hover=e.offsetX/c.clientWidth;draw()};c.onpointerleave=()=>{hover=null;draw()};label();draw();tick()
