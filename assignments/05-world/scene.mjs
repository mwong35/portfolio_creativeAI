import * as THREE from 'three';

const canvasWrap = document.querySelector('#view');
const report = document.querySelector('#status');
const lights = [...document.querySelectorAll('[data-stop]')];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const stations = [
  new THREE.Vector3(-5.45, -1.77, 3.07),
  new THREE.Vector3(.53, -1.02, 2.37),
  new THREE.Vector3(-1.60, 3.85, 1.55),
];
let seed = 12017;
function rand() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}
const noise = () => rand() + rand() + rand() + rand() - 2;
const colorValues = new Map();
const entries = [];

function splat(list, x,y,z, sx,sy, tilt, tone, alpha) {
  if(!colorValues.has(tone)) colorValues.set(tone, new THREE.Color(tone));
  list.push({x,y,z,sx,sy,tilt,color:colorValues.get(tone),alpha});
}

function mesh(list, order, blending=THREE.NormalBlending) {
  list.sort((a,b)=>a.z-b.z);
  const geometry=new THREE.InstancedBufferGeometry();
  geometry.setIndex([0,1,2,0,2,3]);
  geometry.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));
  const attribute=(name,count,values)=>geometry.setAttribute(name,new THREE.InstancedBufferAttribute(Float32Array.from(list.flatMap(values)),count));
  attribute('center',3,s=>[s.x,s.y,s.z]);
  attribute('ellipse',3,s=>[s.sx,s.sy,s.tilt]);
  attribute('pigment',4,s=>[s.color.r,s.color.g,s.color.b,s.alpha]);
  geometry.instanceCount=list.length;
  const material=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,blending,
    vertexShader:`
      attribute vec3 center;
      attribute vec3 ellipse;
      attribute vec4 pigment;
      varying vec2 shape;
      varying vec4 paint;
      void main() {
        shape=position.xy;
        paint=pigment;
        float c=cos(ellipse.z), s=sin(ellipse.z);
        vec2 brush=mat2(c,s,-s,c)*(shape*ellipse.xy);
        vec4 inView=modelViewMatrix*vec4(center,1.);
        inView.xy+=brush;
        gl_Position=projectionMatrix*inView;
      }`,
    fragmentShader:`
      varying vec2 shape;
      varying vec4 paint;
      void main() {
        float r=dot(shape,shape);
        if(r>1.) discard;
        float bell=(exp(-3.5*r)-exp(-3.5))/(1.-exp(-3.5));
        gl_FragColor=vec4(paint.rgb, paint.a*bell);
        #include <colorspace_fragment>
      }`
  });
  const cloud=new THREE.Mesh(geometry,material);
  cloud.frustumCulled=false;
  cloud.renderOrder=order;
  return cloud;
}

function wash(vertices, tones, {density=360, size=.125, opacity=.56, grain=.09}={}) {
  const [origin, ...edge]=vertices.map(point=>new THREE.Vector3(...point));
  for(let i=0;i<edge.length-1;i++){
    const a=edge[i].clone().sub(origin), b=edge[i+1].clone().sub(origin);
    const area=a.clone().cross(b).length()*.5;
    for(let k=0;k<Math.round(area*density);k++){
      const u=Math.sqrt(rand()), v=rand();
      const x=origin.x+u*((1-v)*a.x+v*b.x)+noise()*grain;
      const y=origin.y+u*((1-v)*a.y+v*b.y)+noise()*grain;
      const z=origin.z+u*((1-v)*a.z+v*b.z)+noise()*grain*.38;
      const pigment=tones[Math.floor(rand()*tones.length)];
      const streak=.65+.55*rand();
      splat(entries,x,y,z,size*streak*(.55+rand()),size*streak*(.43+rand()*.47),noise(),pigment,opacity*(.7+rand()*.48));
    }
  }
}

function plane(left,bottom,right,top,z) {
  return [[left,bottom,z],[right,bottom,z],[right,top,z],[left,top,z]];
}

function paintVillage(scene) {
  const positions=[], colors=[];
  function face(points,tone,grain=1) {
    const color=new THREE.Color(tone);
    for(let i=1;i<points.length-1;i++){
      for(const vertex of [points[0],points[i],points[i+1]]){
        positions.push(...vertex); colors.push(color.r,color.g,color.b);
      }
    }
    const washTone=color.clone().lerp(new THREE.Color('#eee0bc'),.34);
    wash(points,[washTone.getStyle(),color.clone().multiplyScalar(.72).getStyle()],
      {density:grain*18,size:.17,opacity:.8,grain:.035});
  }
  function block(x,y,z,w,h,d,front,side,roof){
    const a=x+w,b=y+h,c=z-d;
    face(plane(x,y,a,b,z),front);
    face(plane(x,y,a,b,c),side);
    face([[x,y,z],[x,b,z],[x,b,c],[x,y,c]],side);
    face([[a,y,z],[a,b,z],[a,b,c],[a,y,c]],side);
    face([[x,b,z],[a,b,z],[a,b,c],[x,b,c]],roof);
  }
  const floor=-2.62;
  const fields=['#9da78a','#c4ab83','#c79480','#b8a89d','#a8ada0'];
  for(let x=-4;x<=4;x++)for(let z=-4;z<=4;z++){
    const a=x*6,b=z*6;
    face([[a,floor,b],[a+6,floor,b],[a+6,floor,b+6],[a,floor,b+6]],fields[Math.floor(rand()*fields.length)],.12);
  }
  // A ring of folded hills encloses the horizon in every direction.
  for(let i=0;i<48;i++){
    const point=(n,r,h)=>[r*Math.cos(n*Math.PI/24),h,r*Math.sin(n*Math.PI/24)];
    const ridge=n=>1.9+1.1*Math.sin(n*Math.PI/8)+.8*Math.cos(n*Math.PI/3);
    face([point(i,23,floor),point(i+1,23,floor),point(i+1,36,ridge(i+1)),point(i,36,ridge(i))],['#aaa69d','#aeaaa1','#aba79c'][i%3],.12);
  }
  function lane(x,z,w,d){face([[x,floor+.045,z],[x+w,floor+.045,z],[x+w,floor+.045,z+d],[x,floor+.045,z+d]],'#e1caa5',.4);}
  lane(-11,2.05,23,1.55);lane(-3.9,-8,1.4,11);lane(-10,-4.25,20,1.25);
  function house(x,z,w,h,d,tone){
    block(x,floor,z,w,h,d,tone,'#ae897d','#e5c8a7');
    const y=floor+h, ridge=x+w*.51;
    face([[x,y,z],[ridge,y+.48,z],[x+w,y,z]],tone);
    face([[x,y,z-d],[ridge,y+.48,z-d],[x+w,y,z-d]],tone);
    face([[x,y,z],[ridge,y+.48,z],[ridge,y+.48,z-d],[x,y,z-d]],'#ca997e');
    face([[x+w,y,z],[ridge,y+.48,z],[ridge,y+.48,z-d],[x+w,y,z-d]],'#b78173');
    for(const front of [z+.022,z-d-.022])for(let k=0;k<2;k++){
      const left=x+w*(.16+k*.48);
      face(plane(left,y-.85,left+.25,y-.38,front),'#5f6464');
    }
  }
  house(-8,.6,2.4,2.1,2,'#c99982');house(-6.3,-.6,2,2.75,2.15,'#d2a08e');
  house(3,-.4,2.65,3.4,1.9,'#ca9384');house(6.5,.85,2.8,2,2.1,'#dbc2a0');
  house(-8,-5,3,2.6,2.6,'#bb998b');house(-1.8,-4.7,2.5,2.15,2,'#b9ab94');
  house(2.7,-5.25,2.2,2.8,1.8,'#d3aa91');house(6.7,-4.5,2.4,2,2.55,'#ad9b9b');
  block(-2.36,floor,.7,1.35,5.84,1.35,'#8e91aa','#75859b','#c4b8ad');
  block(-2.52,3.22,.85,1.68,.44,1.65,'#71919a','#678390','#c9b8a1');
  for(const z of [.73,-.68])face(plane(-1.85,2,-1.55,2.7,z),'#545968');
  // A barrel vault built from wedge-shaped stones leaves a real passage.
  for(const x of [-.85,1.05])block(x,floor,1.85,.52,1.1,.94,'#c6ac8d','#ad927e','#dbbf9d');
  for(let i=0;i<12;i++){
    const ring=(n,r,z)=>[.36+r*Math.cos(n*Math.PI/12),floor+1.1+r*Math.sin(n*Math.PI/12),z];
    const a=i,b=i+1;
    for(const z of [.91,1.85])face([ring(a,.69,z),ring(b,.69,z),ring(b,1.21,z),ring(a,1.21,z)],i%3?'#d0b49a':'#ddc3a4');
    for(const r of [.69,1.21])face([ring(a,r,.91),ring(b,r,.91),ring(b,r,1.85),ring(a,r,1.85)],'#a88f80');
  }
  for(let i=0;i<28;i++){
    const x=-8.7+(i%7)*.55,z=3.95+Math.floor(i/7)*.65;
    block(x,floor,z,.12,.42,.12,'#917960','#806d5d','#a28d70');
    for(let k=0;k<90;k++)splat(entries,x+.06+noise()*.19,floor+.59+noise()*.21,z+noise()*.18,.16,.12,noise(),'#79896c',.9);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  scene.add(new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1})));
}

function init() {
  const renderer = new THREE.WebGLRenderer({antialias:false,alpha:false,powerPreference:'high-performance'});
  renderer.setClearColor('#eadfcc',1);
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
  renderer.domElement.tabIndex=0;
  renderer.domElement.setAttribute('aria-label','Orbit the painted village. Use the arrow keys or drag.');
  canvasWrap.prepend(renderer.domElement);
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(43,16/9,.09,110);
  paintVillage(scene);scene.add(mesh(entries,0));
  const markers=[], moth=[];
  for(const [x,y,z] of stations) for(let i=0;i<24;i++) splat(markers,x+noise()*.085,y-.31+noise()*.055,z,.10,.07,.1,'#b6513f',.29);
  scene.add(mesh(markers,1));
  for(let i=0;i<230;i++){
    const angle=rand()*Math.PI*2,r=Math.sqrt(rand()), sign=i<115?-1:1;
    splat(moth,sign*(.14+Math.cos(angle)*r*.16),Math.sin(angle)*r*.27,.09*noise(),.085,.055,sign*.78,i%7?'#884c43':'#e8bd76',.32);
  }
  for(let i=0;i<28;i++) splat(moth,noise()*.04,noise()*.12,.14,.048,.096,0,'#463e4b',.58);
  const creature=mesh(moth,2);
  creature.position.copy(stations[0]);
  scene.add(creature);
  const from=new THREE.Vector3(), target=stations[0].clone();
  let azimuth=0,elevation=.22, flight=0, pointer=null, changed=true, lastPaint=-Infinity;
  function resize() {
    const width=canvasWrap.clientWidth;
    renderer.setSize(width, Math.round(width*9/16), false);
    changed=true;
  }
  new ResizeObserver(resize).observe(canvasWrap);
  resize();
  function choose(next) {
    from.copy(creature.position);
    target.copy(stations[next]);
    flight=performance.now();
    changed=true;
    lights.forEach((button,i)=>button.setAttribute('aria-pressed',i===next));
    report.textContent=[
      'The moth settles above the garden.',
      'The moth crosses the wall to the archway.',
      'The moth reaches the blue tower.',
    ][next];
  }
  lights.forEach((button,i)=>button.onclick=()=>choose(i));
  document.querySelector('#reset').onclick=()=>{
    azimuth=0;elevation=.22;setFly(false);choose(0);
    creature.position.copy(stations[0]);from.copy(stations[0]);flight=0;
    report.textContent='The moth is waiting above the garden.';
  };
  function orbit(dx,dy) {
    if(flying){ yaw-=dx; pitch=THREE.MathUtils.clamp(pitch+dy,-1.35,1.35);changed=true;return; }
    azimuth+=dx;
    elevation=THREE.MathUtils.clamp(elevation+dy,.04,1.35);
    changed=true;
  }
  const canvas=renderer.domElement;
  canvas.onpointerdown=event=>{
    if(pointer)return;
    pointer={id:event.pointerId,x:event.clientX,y:event.clientY};
    canvas.setPointerCapture(event.pointerId);
  };
  canvas.onpointermove=event=>{
    if(pointer?.id!==event.pointerId)return;
    orbit((pointer.x-event.clientX)*.004,(event.clientY-pointer.y)*.004);
    pointer.x=event.clientX;pointer.y=event.clientY;
  };
  canvas.onlostpointercapture=()=>{pointer=null;};
  let flying=false,yaw=0,pitch=0,previous=0;
  const held=new Set();
  const fly=document.querySelector('#fly'), pad=document.querySelector('#pad');
  function setFly(on){
    held.clear(); flying=on; changed=true;
    fly.setAttribute('aria-pressed',String(on));pad.hidden=!on;
    const angles=new THREE.Euler().setFromQuaternion(camera.quaternion,'YXZ');
    yaw=angles.y; pitch=angles.x;
  }
  fly.onclick=()=>{setFly(!flying);canvas.focus();};
  function move(key,d){
    const pos=camera.position;
    if(key==='w'||key==='s'){
      const sign=key==='w'?1:-1;
      pos.x-=sign*d*Math.sin(yaw)*Math.cos(pitch);pos.z-=sign*d*Math.cos(yaw)*Math.cos(pitch);pos.y+=sign*d*Math.sin(pitch);
    }else if(key==='a'||key==='d'){
      const sign=key==='d'?1:-1;
      pos.x+=sign*d*Math.cos(yaw);pos.z-=sign*d*Math.sin(yaw);
    }else pos.y+=key==='e'?d:-d;
    pos.clamp(new THREE.Vector3(-19,-2.24,-19),new THREE.Vector3(19,16,20));
    changed=true;
  }
  pad.querySelectorAll('button').forEach(b=>b.onclick=()=>move(b.dataset.move,1.15));
  canvas.onkeydown=event=>{
    const vectors={ArrowLeft:[-.09,0],ArrowRight:[.09,0],ArrowUp:[0,.06],ArrowDown:[0,-.06]};
    if(vectors[event.key]){event.preventDefault();orbit(...vectors[event.key]);}
    const key=event.key.toLowerCase();
    if(flying && ['w','a','s','d','q','e'].includes(key)){event.preventDefault();held.add(key);changed=true;}
  };
  canvas.onkeyup=event=>held.delete(event.key.toLowerCase());
  canvas.onblur=()=>held.clear();
  reducedMotion.addEventListener('change',()=>{changed=true;});
  renderer.setAnimationLoop(time=>{
    const dt=Math.min(.08,(time-previous)/1000);previous=time;
    for(const key of held)move(key,dt*4.5);
    if(!changed && (reducedMotion.matches || time-lastPaint<1000/30))return;
    changed=false;
    lastPaint=time;
    const p=reducedMotion.matches || !flight?1:Math.min(1,(time-flight)/1750);
    creature.position.lerpVectors(from,target,Math.max(0,p*p*(3-2*p)));
    if(p<1) creature.position.y+=1.6*Math.sin(Math.PI*p);
    if(!reducedMotion.matches) creature.scale.x=.76+.24*Math.sin(time*.017);
    if(flying)camera.rotation.set(pitch,yaw,0,'YXZ');
    else {
      camera.position.set(Math.sin(azimuth)*Math.cos(elevation)*17,Math.sin(elevation)*17,Math.cos(azimuth)*Math.cos(elevation)*17);
      camera.lookAt(0,-.25,-1.4);
    }
    renderer.render(scene,camera);
  });
}

try { init(); }
catch(error) {
  const notice=document.querySelector('#notice');
  notice.textContent='WebGL 2 is unavailable. This is a still from the scene.';
  notice.hidden=false;
  canvasWrap.style.aspectRatio='16 / 9';
  document.querySelectorAll('button').forEach(button=>{button.disabled=true;});
  document.querySelector('#reset').disabled=true;
  report.textContent='Interactive controls require WebGL 2.';
  console.warn(error.message);
}
