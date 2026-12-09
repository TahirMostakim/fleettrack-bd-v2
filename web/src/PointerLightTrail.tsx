import {useEffect,useRef} from 'react';
type Puff={x:number;y:number;vx:number;vy:number;born:number;life:number;radius:number;drift:number};
export function PointerLightTrail(){
 const ref=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{
  const canvas=ref.current,ctx=canvas?.getContext('2d');
  if(!canvas||!ctx)return;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)'),coarse=matchMedia('(pointer: coarse)');
  let w=0,h=0,frame=0,lastFrame=0,lastEmission=0,previous:{x:number;y:number}|null=null;
  const puffs:Puff[]=[];
  const resize=()=>{const dpr=Math.min(devicePixelRatio||1,1.5);w=innerWidth;h=innerHeight;canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);canvas.style.width=w+'px';canvas.style.height=h+'px';ctx.setTransform(dpr,0,0,dpr,0,0)};
  const clear=()=>{cancelAnimationFrame(frame);frame=0;lastFrame=0;previous=null;puffs.length=0;ctx.clearRect(0,0,w,h)};
  const draw=(now:number)=>{
   frame=0;const dt=lastFrame?Math.min((now-lastFrame)/1000,.05):.016;lastFrame=now;
   ctx.clearRect(0,0,w,h);
   const dark=document.documentElement.dataset.theme==='dark';
   for(let i=puffs.length-1;i>=0;i--){
    const p=puffs[i],age=(now-p.born)/p.life;if(age>=1){puffs.splice(i,1);continue;}
    p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=.97;p.vy-=dt*3;
    const radius=p.radius+age*21,opacity=(1-age)**1.6*(dark?.20:.13);
    const x=p.x+Math.sin(age*5+p.drift)*age*7,y=p.y;
    const gradient=ctx.createRadialGradient(x,y,0,x,y,radius);
    const color=dark?'207,217,228':'90,101,113';
    gradient.addColorStop(0,'rgba('+color+','+opacity+')');gradient.addColorStop(.45,'rgba('+color+','+opacity*.65+')');gradient.addColorStop(1,'rgba('+color+',0)');
    ctx.fillStyle=gradient;ctx.beginPath();ctx.arc(x,y,radius,0,Math.PI*2);ctx.fill();
   }
   if(puffs.length)frame=requestAnimationFrame(draw);else lastFrame=0;
  };
  const move=(e:PointerEvent)=>{
   if(e.pointerType==='touch'||reduced.matches||coarse.matches||document.hidden)return;
   const now=performance.now(),dx=previous?e.clientX-previous.x:0,dy=previous?e.clientY-previous.y:0;
   previous={x:e.clientX,y:e.clientY};if(now-lastEmission<26||Math.hypot(dx,dy)<1.8)return;lastEmission=now;
   for(let i=0;i<2;i++)puffs.push({x:e.clientX-dx*.35+(Math.random()-.5)*5,y:e.clientY-dy*.35+6,vx:Math.max(-32,Math.min(32,-dx*2))+(Math.random()-.5)*12,vy:-10-Math.random()*16,born:now,life:650+Math.random()*450,radius:5+Math.random()*5,drift:Math.random()*6.28});
   if(puffs.length>76)puffs.splice(0,puffs.length-76);
   if(!frame)frame=requestAnimationFrame(draw);
  };
  resize();window.addEventListener('resize',resize);window.addEventListener('pointermove',move,{passive:true});window.addEventListener('blur',clear);document.addEventListener('visibilitychange',clear);reduced.addEventListener('change',clear);coarse.addEventListener('change',clear);
  return()=>{clear();window.removeEventListener('resize',resize);window.removeEventListener('pointermove',move);window.removeEventListener('blur',clear);document.removeEventListener('visibilitychange',clear);reduced.removeEventListener('change',clear);coarse.removeEventListener('change',clear)};
 },[]);
 return <canvas ref={ref} className="ft-pointer-trail" aria-hidden="true"/>;
}
