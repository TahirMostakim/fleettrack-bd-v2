import {useEffect,useRef} from 'react';

/** Decorative only: no React rerenders, pointer tracking storage or network traffic. */
export function AmbientParallax(){
  const layer=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const el=layer.current;
    if(!el)return;
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
    const coarse=window.matchMedia('(pointer: coarse)');
    let x=0,y=0,scroll=0,cx=0,cy=0,frame=0;
    function enabled(){return !reduced.matches&&!coarse.matches&&!document.hidden;}
    function draw(){
      frame=0;
      if(!enabled())return;
      const tx=x*29,ty=y*23+scroll;
      cx+=(tx-cx)*.105;cy+=(ty-cy)*.105;
      el!.style.setProperty('--ft-parallax-x',cx.toFixed(2)+'px');
      el!.style.setProperty('--ft-parallax-y',cy.toFixed(2)+'px');
      if(Math.abs(tx-cx)+Math.abs(ty-cy)>.15)frame=requestAnimationFrame(draw);
    }
    function schedule(){if(enabled()&&!frame)frame=requestAnimationFrame(draw);}
    function move(e:PointerEvent){if(e.pointerType==='touch')return;x=e.clientX/Math.max(innerWidth,1)*2-1;y=e.clientY/Math.max(innerHeight,1)*2-1;schedule();}
    function onScroll(){scroll=Math.min(64,Math.max(0,window.scrollY)*.065);schedule();}
    function leave(){x=0;y=0;schedule();}
    function reset(){if(frame)cancelAnimationFrame(frame);frame=0;x=0;y=0;cx=0;cy=0;scroll=0;el!.style.setProperty('--ft-parallax-x','0px');el!.style.setProperty('--ft-parallax-y','0px');}
    window.addEventListener('pointermove',move,{passive:true});
    window.addEventListener('scroll',onScroll,{passive:true});
    window.addEventListener('blur',leave);
    document.documentElement.addEventListener('pointerleave',leave);
    document.addEventListener('visibilitychange',reset);
    reduced.addEventListener('change',reset);
    coarse.addEventListener('change',reset);
    onScroll();
    return()=>{reset();window.removeEventListener('pointermove',move);window.removeEventListener('scroll',onScroll);window.removeEventListener('blur',leave);document.documentElement.removeEventListener('pointerleave',leave);document.removeEventListener('visibilitychange',reset);reduced.removeEventListener('change',reset);coarse.removeEventListener('change',reset);};
  },[]);
  return <div ref={layer} className="ft-parallax" aria-hidden="true"><div className="ft-parallax-orbs"/><div className="ft-parallax-lines"/></div>;
}
