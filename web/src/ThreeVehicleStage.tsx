import {useEffect, useRef, useState} from 'react';
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {Maximize2, Minus, Plus, RotateCcw, RotateCw} from 'lucide-react';
import type {VehicleCategory} from './VehicleTypePicker';

type StageProps = {category: VehicleCategory; color: string; compact?: boolean};

const ROAD = new THREE.Color('#11131c');
const TIRE = new THREE.MeshStandardMaterial({color:'#11151e',roughness:.9});
const RIM = new THREE.MeshStandardMaterial({color:'#c5d4e2',metalness:.85,roughness:.22});
const GLASS = new THREE.MeshPhysicalMaterial({color:'#0b2337',metalness:.1,roughness:.13,transparent:true,opacity:.82,clearcoat:1});
const DARK = new THREE.MeshStandardMaterial({color:'#1a2736',metalness:.56,roughness:.37});
const LIGHT = new THREE.MeshStandardMaterial({color:'#c5f7ff',emissive:'#7bd8ff',emissiveIntensity:.5});
const REAR = new THREE.MeshStandardMaterial({color:'#e74b59',emissive:'#ae1e36',emissiveIntensity:.4});

function box(parent:THREE.Group,width:number,height:number,depth:number,x:number,y:number,z:number,material:THREE.Material) {
  const part = new THREE.Mesh(new THREE.BoxGeometry(width,height,depth),material);
  part.position.set(x,y,z);
  part.castShadow=true;
  part.receiveShadow=true;
  parent.add(part);
  return part;
}
function cyl(parent:THREE.Group,radius:number,length:number,x:number,y:number,z:number,material:THREE.Material,turn=true) {
  const part=new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,length,24),material);
  if(turn)part.rotation.x=Math.PI/2;
  part.position.set(x,y,z);part.castShadow=true;parent.add(part);return part;
}
function wheel(parent:THREE.Group,x:number,z:number,radius=.39,thickness=.26) {
  const side=Math.sign(z)||1;
  cyl(parent,radius,thickness,x,radius+.11,z,TIRE);
  const hub=cyl(parent,radius*.62,.025,x,radius+.11,z+side*(thickness/2+.017),RIM);
  // Spokes: each wheel face is individually visible when the user orbits the vehicle.
  for(let i=0;i<5;i++){
    const angle=(i*Math.PI*2)/5;
    const spoke=box(parent,.045,radius*.43,.03,x+Math.sin(angle)*radius*.22,radius+.11+Math.cos(angle)*radius*.22,
      z+side*(thickness/2+.05),RIM);
    spoke.rotation.z=-angle;
  }
  hub.castShadow=true;
}
function lamp(parent:THREE.Group,x:number,y:number,z:number,front=true) {
  const part=box(parent,.07,.12,.36,x,y,z,front?LIGHT:REAR);
  part.rotation.y=z>0?-.08:.08;
}
function cylinderBetween(parent:THREE.Group,a:THREE.Vector3,b:THREE.Vector3,radius:number,mat:THREE.Material) {
  const direction=new THREE.Vector3().subVectors(b,a);
  const part=new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,direction.length(),12),mat);
  part.position.copy(a).add(b).multiplyScalar(.5);
  part.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),direction.normalize());
  part.castShadow=true;parent.add(part);
}
function chassis(parent:THREE.Group,length:number,width:number,paint:THREE.Material,axles:number[],wheelRadius=.39) {
  box(parent,length,.34,width,0,.71,0,DARK);
  box(parent,length*.97,.17,width*.92,0,.89,0,paint);
  for(const x of axles){wheel(parent,x,width*.52,wheelRadius);wheel(parent,x,-width*.52,wheelRadius);}
}
function buildCar(paint:THREE.Material) {
  const g=new THREE.Group();const W=1.65;
  chassis(g,4.0,W,paint,[-1.3,1.35],.42);
  box(g,3.95,.51,W,0,1.11,0,paint);
  box(g,2.20,.48,1.47,-.26,1.54,0,GLASS);
  box(g,2.29,.09,1.51,-.26,1.84,0,paint);
  box(g,.12,.53,1.55,-1.4,1.32,0,paint);
  box(g,.08,.50,1.49,.88,1.5,0,paint);
  for(const z of [-.68,.68]){
    box(g,.072,.36,.06,-.26,1.55,z,paint);
    box(g,.37,.08,.13,.7,1.14,z,DARK);
    box(g,.24,.15,.16,.85,1.41,z,paint);
    lamp(g,2.02,1.18,z*.83,true);
    lamp(g,-2.02,1.15,z*.83,false);
  }
  box(g,.15,.19,1.26,2.01,.93,0,DARK);
  box(g,.12,.22,1.28,-2.01,.92,0,DARK);
  return g;
}
function buildTruck(paint:THREE.Material) {
  const g=new THREE.Group();const W=1.78;
  chassis(g,5.6,W,paint,[-2.0,-.85,2.08],.45);
  box(g,3.28,1.38,1.76,-1.12,1.66,0,new THREE.MeshStandardMaterial({color:'#c6d4df',metalness:.32,roughness:.5}));
  for(const z of [-.9,.9])box(g,3.28,.06,.08,-1.12,2.39,z,DARK);
  box(g,1.76,1.35,1.73,1.83,1.67,0,paint);
  box(g,.06,.55,1.56,2.70,1.97,0,GLASS);
  for(const z of [-.87,.87]){
    box(g,.66,.52,.07,1.73,1.94,z,GLASS);
    lamp(g,2.78,1.12,z*.77,true);lamp(g,-2.82,1.08,z*.8,false);
  }
  box(g,.1,.27,1.47,2.78,.88,0,DARK);
  box(g,1.8,.12,1.77,1.80,2.37,0,paint);
  return g;
}
function buildBus(paint:THREE.Material) {
  const g=new THREE.Group();const W=1.86;
  chassis(g,6.05,W,paint,[-2.23,2.28],.47);
  box(g,5.95,1.62,1.89,0,1.76,0,paint);
  box(g,6.05,.16,1.91,0,2.65,0,paint);
  for(const z of [-.955,.955]) {
    for(let i=0;i<6;i++)box(g,.70,.68,.025,-2.30+i*.91,2.08,z,GLASS);
    box(g,.74,1.0,.03,2.20,1.8,z,GLASS);
    lamp(g,3.07,1.06,z*.73,true);
    lamp(g,-3.07,1.06,z*.73,false);
  }
  box(g,.032,1.17,1.70,3.025,2.00,0,GLASS);
  box(g,.18,.25,1.6,3.04,.88,0,DARK);
  box(g,2.25,.12,1.52,0,2.77,0,DARK);
  return g;
}
function buildCng(paint:THREE.Material) {
  const g=new THREE.Group();const W=1.28;
  box(g,2.55,.24,W,-.05,.60,0,DARK);
  wheel(g,-.89,.7,.35,.21);wheel(g,-.89,-.7,.35,.21);
  wheel(g,1.08,0,.34,.23);
  box(g,1.67,.30,1.34,-.47,.91,0,paint);
  box(g,1.74,.10,1.41,-.45,2.04,0,paint);
  for(const z of [-.66,.66]) {
    box(g,.06,1.05,.07,.3,1.53,z,DARK);
    box(g,.06,1.03,.07,-1.24,1.5,z,DARK);
    box(g,.85,.37,.045,-.44,1.75,z,GLASS);
    lamp(g,-1.34,.93,z*.7,false);
  }
  box(g,.07,.65,1.22,1.15,1.37,0,GLASS);
  lamp(g,1.21,.98,0,true);
  box(g,.73,.23,.82,-.76,1.15,0,DARK);
  return g;
}
function buildMotorcycle(paint:THREE.Material) {
  const g=new THREE.Group();
  const front=1.20,rear=-1.16,r=.43;
  wheel(g,front,0,r,.20);wheel(g,rear,0,r,.20);
  const v=(x:number,y:number,z=0)=>new THREE.Vector3(x,y,z);
  const framePoints=[[v(-.75,.65),v(.18,1.07)],[v(.18,1.07),v(.75,.65)],[v(-.75,.65),v(.75,.65)],
    [v(-.7,.67),v(-.33,1.17)],[v(-.33,1.17),v(.18,1.07)]] as [THREE.Vector3,THREE.Vector3][];
  for(const [a,b] of framePoints)cylinderBetween(g,a,b,.056,DARK);
  cylinderBetween(g,v(.75,.7),v(1.14,1.44),.062,RIM);
  cylinderBetween(g,v(.95,1.49,-.39),v(.95,1.49,.39),.07,DARK);
  box(g,.81,.34,.68,-.02,1.22,0,paint);
  box(g,.77,.17,.59,-.69,1.37,0,DARK);
  cyl(g,.22,.26,-.20,.83,0,RIM,false);
  box(g,.40,.23,.32,.75,1.05,0,paint);
  lamp(g,1.13,1.06,0,true);
  lamp(g,-1.15,1.15,0,false);
  box(g,.63,.12,.48,-1.1,1.02,0,paint);
  return g;
}
function vehicle(category:VehicleCategory,color:string) {
  const paint=new THREE.MeshPhysicalMaterial({color,metalness:.36,roughness:.29,clearcoat:.9,clearcoatRoughness:.14});
  const group=category==='Car'?buildCar(paint):category==='Motorcycle'?buildMotorcycle(paint):
    category==='CNG'?buildCng(paint):category==='Truck'?buildTruck(paint):buildBus(paint);
  const length=category==='Bus'?6.0:category==='Truck'?5.6:category==='Car'?4:2.8;
  group.scale.setScalar(length>5? .84:category==='Motorcycle'?1.2:1);
  group.position.y=.04;
  return group;
}
export function ThreeVehicleStage({category,color,compact=false}:StageProps) {
  const mount=useRef<HTMLDivElement>(null);
  const sceneRef=useRef<{scene:THREE.Scene;group:THREE.Group;controls:OrbitControls;camera:THREE.PerspectiveCamera;renderer:THREE.WebGLRenderer}|null>(null);
  const spinRef=useRef(true);
  const [spinning,setSpinning]=useState(true);
  const [unsupported,setUnsupported]=useState(false);

  useEffect(()=>{
    const element=mount.current;
    if(!element)return;
    let renderer:THREE.WebGLRenderer;
    try {
      renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'});
    } catch(err) {
      console.error('FleetTrack 3D viewer unavailable',err);
      setUnsupported(true);
      return;
    }
    setUnsupported(false);
    const mobile=window.innerWidth<700;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,mobile?1.25:1.8));
    renderer.outputColorSpace=THREE.SRGBColorSpace;
    renderer.toneMapping=THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure=1.5;
    renderer.shadowMap.enabled=!mobile;
    renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    renderer.setSize(Math.max(1,element.clientWidth),Math.max(1,element.clientHeight),false);
    element.appendChild(renderer.domElement);

    const scene=new THREE.Scene();
    const camera=new THREE.PerspectiveCamera(34,1,.1,70);
    camera.position.set(5.9,3.6,7.6);
    const controls=new OrbitControls(camera,renderer.domElement);
    controls.enablePan=false;
    controls.minDistance=6.1;controls.maxDistance=17;
    controls.minPolarAngle=.48;controls.maxPolarAngle=1.50;
    controls.target.set(0,1.0,0);
    controls.enableDamping=true;controls.dampingFactor=.065;
    controls.update();controls.saveState();

    scene.add(new THREE.AmbientLight(0xc7d6ff,2.0));
    const primary=new THREE.DirectionalLight(0xffffff,4.8);
    primary.position.set(5,10,7);primary.castShadow=true;primary.shadow.mapSize.set(1024,1024);
    primary.shadow.camera.left=-7;primary.shadow.camera.right=7;primary.shadow.camera.top=7;primary.shadow.camera.bottom=-7;
    scene.add(primary);
    const edge=new THREE.DirectionalLight(0xff5575,3.4);edge.position.set(-5,5,-5);scene.add(edge);
    const cyan=new THREE.PointLight(0x4fcbff,35);cyan.position.set(2,3,-5);scene.add(cyan);

    const platformMat=new THREE.MeshStandardMaterial({color:'#171821',metalness:.63,roughness:.48});
    const platform=new THREE.Mesh(new THREE.CylinderGeometry(3.35,3.45,.16,72),platformMat);
    platform.position.y=-.055;platform.receiveShadow=true;scene.add(platform);
    const floor=new THREE.Mesh(new THREE.PlaneGeometry(200,200),new THREE.ShadowMaterial({opacity:.24}));
    floor.rotation.x=-Math.PI/2;floor.position.y=-.139;floor.receiveShadow=true;scene.add(floor);
    const ring=new THREE.Mesh(new THREE.TorusGeometry(3.3,.012,8,100),
      new THREE.MeshBasicMaterial({color:0x8ad1f8,transparent:true,opacity:.42}));
    ring.rotation.x=Math.PI/2;ring.position.y=.038;scene.add(ring);

    const group=vehicle(category,color);scene.add(group);
    sceneRef.current={scene,group,controls,camera,renderer};
    const resize=()=>{
      if(!element.isConnected)return;
      const w=Math.max(1,element.clientWidth),h=Math.max(1,element.clientHeight);
      camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);
    };
    resize();
    const resizeObserver=new ResizeObserver(resize);resizeObserver.observe(element);
    let visible=true,frame=0;
    const observer=new IntersectionObserver(([entry])=>{visible=entry?.isIntersecting??true;},{threshold:.01});observer.observe(element);
    const reduce=window.matchMedia('(prefers-reduced-motion: reduce)');
    const clock=new THREE.Clock();
    const tick=()=>{
      frame=window.requestAnimationFrame(tick);
      const delta=Math.min(.04,clock.getDelta());
      if(!visible||document.hidden)return;
      const model=sceneRef.current?.group;
      if(model){
        if(spinRef.current&&!reduce.matches)model.rotation.y+=delta*.30;
        if(!reduce.matches)model.position.y=.045+Math.sin(clock.elapsedTime*1.25)*.027;
      }
      controls.update();
      renderer.render(scene,camera);
    };
    tick();
    const onLost=(event:Event)=>{event.preventDefault();setUnsupported(true);};
    renderer.domElement.addEventListener('webglcontextlost',onLost);
    return ()=>{
      window.cancelAnimationFrame(frame);
      observer.disconnect();resizeObserver.disconnect();controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost',onLost);
      scene.traverse(obj=>{if(obj instanceof THREE.Mesh){obj.geometry?.dispose();
        const materials=Array.isArray(obj.material)?obj.material:[obj.material];
        for(const m of materials)if(m!==TIRE&&m!==RIM&&m!==GLASS&&m!==DARK&&m!==LIGHT&&m!==REAR)m.dispose();
      }});
      renderer.dispose();renderer.domElement.remove();sceneRef.current=null;
    };
  // Canvas is intentionally reused as the selected vehicle/color changes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[]);

  useEffect(()=>{
    const state=sceneRef.current;
    if(!state)return;
    state.scene.remove(state.group);
    state.group.traverse(obj=>{if(obj instanceof THREE.Mesh){
      obj.geometry.dispose();
      if(obj.material instanceof THREE.MeshPhysicalMaterial&&obj.material!==GLASS)obj.material.dispose();
    }});
    const next=vehicle(category,color);
    state.scene.add(next);state.group=next;
  },[category,color]);

  function zoom(multiplier:number) {
    const state=sceneRef.current;if(!state)return;
    const direction=state.camera.position.clone().sub(state.controls.target).multiplyScalar(multiplier);
    direction.clampLength(state.controls.minDistance,state.controls.maxDistance);
    state.camera.position.copy(state.controls.target).add(direction);
  }
  const reset=()=>{
    const state=sceneRef.current;if(!state)return;
    state.controls.reset();state.group.rotation.set(0,0,0);
  };
  return <div className={'ft-3d-stage '+(compact?'ft-3d-stage--compact':'')} aria-label={'Interactive 3D conceptual '+category+' model'}>
    <div ref={mount} className="ft-3d-canvas"/>
    {unsupported&&<div className="ft-3d-fallback" role="status"><span>3D model unavailable in this browser.</span>
      <strong>{category}</strong><small>You can still view actual records and use all management features.</small></div>}
    <div className="ft-3d-stage__tip">DRAG TO ROTATE · SCROLL TO ZOOM</div>
    <div className="ft-3d-stage__tools" aria-label="3D view controls">
      <button type="button" aria-label="Zoom in" title="Zoom in" onClick={()=>zoom(.83)}><Plus size={17}/></button>
      <button type="button" aria-label="Zoom out" title="Zoom out" onClick={()=>zoom(1.2)}><Minus size={17}/></button>
      <button type="button" aria-label="Reset view" title="Reset view" onClick={reset}><RotateCcw size={16}/></button>
      <button type="button" aria-label={spinning?'Pause rotation':'Resume rotation'} title="Auto rotate"
        onClick={()=>{spinRef.current=!spinning;setSpinning(!spinning);}}
        aria-pressed={spinning}><RotateCw size={16}/></button>
      <button type="button" aria-label="Fullscreen 3D stage" title="Fullscreen"
        onClick={()=>{const root=mount.current?.parentElement;if(!root)return;
          if(document.fullscreenElement)void document.exitFullscreen();
          else void root.requestFullscreen?.();}}><Maximize2 size={16}/></button>
    </div>
  </div>;
}
