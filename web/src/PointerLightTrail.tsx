import {useEffect, useRef} from 'react';

type TracePoint = {x: number; y: number; time: number};

/**
 * Thin, fading RGB cursor trail rendered in one pointer-events:none canvas.
 * No pointer data is stored or transmitted.
 * Disabled for touch devices and reduced-motion preferences.
 */
export function PointerLightTrail() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
        window.matchMedia('(pointer: coarse)').matches) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const points: TracePoint[] = [];
    let animationId = 0;
    let running = false;
    let width = 0;
    let height = 0;
    let dpr = 1;
    const maxAge = 490;

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = width + 'px';
      canvas.style.height = height + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const draw = (time: number) => {
      ctx.clearRect(0, 0, width, height);
      while (points.length && time - points[0].time > maxAge) points.shift();

      if (points.length >= 2) {
        // Draw individual segments so old parts softly disappear instead of snapping away.
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 1; i < points.length; i++) {
          const a = points[i-1];
          const b = points[i];
          const opacity = Math.min(1, (maxAge - (time - b.time)) / maxAge);
          const hue = (i * 28 + time / 24) % 360;
          const stroke = `hsla(${hue}, 100%, 64%, ${opacity * 0.64})`;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.strokeStyle = stroke;
          ctx.lineWidth = 5.5 * opacity;
          ctx.shadowColor = stroke;
          ctx.shadowBlur = 12;
          ctx.stroke();
          ctx.shadowBlur = 0;
          ctx.strokeStyle = `rgba(238, 251, 255, ${opacity * 0.52})`;
          ctx.lineWidth = Math.max(0.7, 1.35 * opacity);
          ctx.stroke();
        }
        ctx.globalCompositeOperation = 'source-over';
      }
      if (points.length > 0) animationId = window.requestAnimationFrame(draw);
      else running = false;
    };

    const onMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      const time = performance.now();
      const prev = points[points.length-1];
      // Ignore duplicate coordinates; this reduces canvas work.
      if (prev && Math.abs(prev.x-event.clientX)+Math.abs(prev.y-event.clientY) < 2) return;
      points.push({x: event.clientX, y:event.clientY, time});
      if(points.length > 22) points.shift();
      if(!running) {running = true; animationId = window.requestAnimationFrame(draw);}
    };
    const reset = () => {
      points.length = 0;
      ctx.clearRect(0, 0, width, height);
      window.cancelAnimationFrame(animationId);
      running = false;
    };
    resize();
    window.addEventListener('resize', resize, {passive: true});
    window.addEventListener('pointermove', onMove, {passive: true});
    window.addEventListener('blur', reset);
    document.addEventListener('visibilitychange', reset);
    return () => {
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('blur', reset);
      document.removeEventListener('visibilitychange', reset);
      window.cancelAnimationFrame(animationId);
      points.length = 0;
    };
  }, []);

  return <canvas ref={ref} className="ft-pointer-trail" aria-hidden="true"/>;
}
