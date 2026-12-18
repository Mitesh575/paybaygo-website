/* A miniature night city built from instanced architecture, lit roads and an
   extruded PayBayGo emblem. Everything is local, including the geometry. */
(() => {
  'use strict';
  const T = window.PBG3D;
  const art = document.getElementById('district');
  const canvas = document.getElementById('city');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  if (!art || !T) return;

  function makeCity() {
    const context = canvas.getContext('webgl2', {
      alpha:false, premultipliedAlpha:false, antialias:true, powerPreference:'low-power'
    });
    if(!context) return;
    const renderer = new T.WebGLRenderer({canvas, context, antialias:true, alpha:false});
    const city = new T.Scene();
    city.background = new T.Color(0x03060c);
    city.fog = new T.FogExp2(0x020713,.027);
    const camera = new T.PerspectiveCamera(39,1,.2,110);
    const V = (x,y,z) => new T.Vector3(x,y,z);
    const tau = Math.PI*2;
    let seed = 98421;
    function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
    const add=(mesh,parent=city)=>{parent.add(mesh);return mesh};
    const base=(color,options={})=>new T.MeshBasicMaterial({color,...options});
    const steel=(color,roughness=.45,metalness=.2)=>new T.MeshStandardMaterial({color,roughness,metalness});
    add(new T.HemisphereLight(0x87afff,0x09276a,1.15));
    const key=add(new T.DirectionalLight(0xc9ebff,2.35));
    key.position.set(7,19,10);
    const rim=add(new T.DirectionalLight(0x497dff,2.25));
    rim.position.set(-8,4,-10);
    const ground=add(new T.Mesh(new T.PlaneGeometry(125,125),steel(0x0a1938,.36,.35)));
    ground.rotation.x=-Math.PI/2;
    const light=add(new T.PointLight(0x286aff,145,10,2));light.position.set(0,2.8,0);

    const lots=[], outlines=[], windows=[], roads=[], accents=[];
    const block=(x,y,z,w,h,d,c)=>lots.push([x,y,z,w,h,d,c]);
    const segment=(list,x,y,z,u,v,w)=>list.push(x,y,z,u,v,w);
    const pitch=3.6, range=8;
    for(let i=-range;i<=range;i++) {
      const line=(i+.5)*pitch;
      for(const offset of [-.26,.26]){
        segment(roads,-31,.015,line+offset,31,.015,line+offset);
        segment(roads,line+offset,.015,-31,line+offset,.015,31);
      }
      for(let j=-range;j<=range;j++){
        const bx=i*pitch, bz=j*pitch, dist=Math.hypot(i,j);
        if(!dist)continue;
        block(bx,.04,bz,3.01,.08,3.01,0x263f64);
        const cols=random()>.45?2:1, rows=cols===1||random()>.5?2:1;
        for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
          const w=2.74/cols*(.7+.25*random()), d=2.75/rows*(.7+.26*random());
          const x=bx+((c+.5)/cols-.5)*2.82, z=bz+((r+.5)/rows-.5)*2.82;
          const h=.22+(dist<2.1 ? random()*.85 : .3+random()**3*4.9)*(j>0?.56:1);
          const shade=[0x122441,0x162c4b,0x183658,0x0c1c39,0x10213d][Math.floor(random()*5)];
          block(x,h/2+.08,z,w,h,d,shade);
          const top=h+.08, left=x-w/2, right=x+w/2, front=z+d/2, back=z-d/2;
          const lines=h>3.7&&random()>.6?accents:outlines;
          segment(lines,left,top,back,right,top,back);
          segment(lines,right,top,back,right,top,front);
          segment(lines,right,top,front,left,top,front);
          segment(lines,left,top,front,left,top,back);
          if(h>1.5){
            segment(outlines,left,.1,front,left,top,front);
            segment(outlines,right,.1,front,right,top,front);
            if(random()>.5)block(x,top+.075,z,w*.48,.15,d*.52,0x1c385b);
          }
          if(dist>6.2)continue;
          for(let y=.21;y<top-.09;y+=.18){
            if(random()<.37)continue;
            for(let wx=left+.08;wx<right-.09;wx+=.19){
              if(random()<.32)segment(windows,wx,y,front+.008,wx+.085,y,front+.008);
            }
            const side=(i>0?left-.008:right+.008);
            for(let wz=back+.085;wz<front-.09;wz+=.19){
              if(random()<.28)segment(windows,side,y,wz,side,y,wz+.085);
            }
          }
        }
      }
    }
    const buildings=add(new T.InstancedMesh(new T.BoxGeometry(1,1,1),steel(0xffffff,.59,.25),lots.length));
    const transform=new T.Object3D();
    lots.forEach(([x,y,z,w,h,d,color],i)=>{
      transform.position.set(x,y,z);transform.scale.set(w,h,d);transform.updateMatrix();
      buildings.setMatrixAt(i,transform.matrix);buildings.setColorAt(i,new T.Color(color));
    });
    function strokes(coords,color,opacity){
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(coords,3));
      add(new T.LineSegments(geo,new T.LineBasicMaterial({color,opacity,transparent:true,depthWrite:false,blending:T.AdditiveBlending})));
    }
    strokes(roads,0x2f71fa,.53);
    strokes(outlines,0x5689df,.37);
    strokes(windows,0x96cbff,.77);
    strokes(accents,0x387afa,.96);

    // Round the corners of a path on the street centre lines.
    const route=new T.CurvePath();
    const stops=[[-28,9],[-5.4,9],[-5.4,1.8],[0,1.8],[0,0],[1.8,0],[1.8,-5.4],[25,-5.4]].map(([x,z])=>V(x,.115,z));
    let start=stops[0];
    for(let i=1;i<stops.length-1;i++){
      const at=stops[i];
      const from=at.clone().add(stops[i-1].clone().sub(at).normalize().multiplyScalar(.34));
      const to=at.clone().add(stops[i+1].clone().sub(at).normalize().multiplyScalar(.34));
      route.add(new T.LineCurve3(start,from));
      route.add(new T.QuadraticBezierCurve3(from,at,to));start=to;
    }
    route.add(new T.LineCurve3(start,stops[stops.length-1]));
    const tube=(r,color,opacity)=>{
      const opts={transparent:true,opacity,blending:T.AdditiveBlending,depthWrite:false};
      return add(new T.Mesh(new T.TubeGeometry(route,360,r,6,false),base(color,opts)));
    };
    tube(.235,0x0c45ff,.12);tube(.133,0x105aff,.29);tube(.07,0x377eff,.99);tube(.026,0xc5f8ff,1);
    function haloTexture(){
      const c=document.createElement('canvas');c.width=c.height=128;
      const ctx=c.getContext('2d');
      const g=ctx.createRadialGradient(64,64,0,64,64,64);
      g.addColorStop(0,'#fff');g.addColorStop(.12,'#ffffffb8');
      g.addColorStop(.34,'#ffffff45');g.addColorStop(1,'#ffffff00');
      ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
      return new T.CanvasTexture(c);
    }
    const glow=haloTexture();
    function sprite(color,size,opacity){
      const m=add(new T.Sprite(new T.SpriteMaterial({map:glow,color,transparent:true,opacity,blending:T.AdditiveBlending,depthWrite:false})));
      m.scale.set(size,size,1);return m;
    }
    const aura=sprite(0x124bff,7,.7);
    const moving=sprite(0x61d2ff,1.22,1);
    const dot=add(new T.Mesh(new T.CircleGeometry(.105,32),base(0xffffff,{side:T.DoubleSide})));
    dot.rotation.x=-Math.PI/2;
    const pin=add(new T.Group());
    const silver=steel(0xbcd9ff,.23,.48);
    silver.emissive=new T.Color(0x5779d6);
    const edge=steel(0x3468ff,.19,.39);
    edge.emissive=new T.Color(0x0c30b8);
    const deep=steel(0x184fee,.28,.37);
    deep.emissive=new T.Color(0x0d41d6);
    // Coordinates follow the original PayBayGo mark on a 44-unit square.
    function emblem(points,material){
      const shape=new T.Shape();
      points.forEach(([x,y],i)=>shape[i?'lineTo':'moveTo']((x-22)/13.2,(22-y)/13.2));
      shape.closePath();
      const geo=new T.ExtrudeGeometry(shape,{depth:.28,bevelEnabled:true,bevelThickness:.035,bevelSize:.028,bevelSegments:3});
      add(new T.Mesh(geo,[material,edge]),pin);
    }
    emblem([[0,0],[44,0],[30.5,28.8],[15.7,28.8],[0,44],[0,33.2],[12.9,20],[25,20],[30.2,8.8],[8.8,8.8],[8.8,19.5],[0,27.9]],silver);
    emblem([[44,8.3],[44,44],[5,44],[17.1,32.3],[32.7,32.3]],deep);
    const rings=[.62,1.06,1.6].map((r,i)=>{
      const ring=add(new T.Mesh(new T.RingGeometry(r-.03,r,120),base(0x619bff,{side:T.DoubleSide,transparent:true,opacity:1-i*.23,blending:T.AdditiveBlending})));
      ring.rotation.x=-Math.PI/2;ring.position.y=.15+i*.01;return ring;
    });
    const baseLight=sprite(0x2465ff,4.2,.93);
    baseLight.position.set(0,.25,0);

    // Use one draw call for traffic and never continuously render off-screen.
    const lights=[];
    for(let i=0;i<180;i++){
      lights.push({lane:(Math.floor(random()*12)-5.5)*pitch,offset:random()*40,speed:(.35+random())*(i%2?1:-1)});
    }
    const positions=new T.Float32BufferAttribute(new Float32Array(lights.length*3),3);
    const traffic=new T.BufferGeometry();traffic.setAttribute('position',positions);
    const lamps=add(new T.Points(traffic,new T.PointsMaterial({color:0x8ecfff,map:glow,size:.21,blending:T.AdditiveBlending,transparent:true,depthWrite:false})));
    lamps.frustumCulled=false;
    let target=0,current=0,visible=false,frame=0,prev=0,clock=0,compact=false,dirty=true;
    function size(){
      const w=art.clientWidth,h=art.clientHeight;
      if(!w||!h)return;
      compact=getComputedStyle(art).position==='relative';
      // Bound the fill rate for mobile graphics while keeping the original route.
      const budget=compact?800000:2250000;
      renderer.setPixelRatio(Math.min(devicePixelRatio||1,compact?1.38:1.55,Math.sqrt(budget/(w*h))));
      renderer.setSize(w,h,false);
      camera.aspect=w/h;
      camera.fov=compact?Math.min(55,39/Math.min(1,w/h)):39;
      camera.setViewOffset(w,h,compact?0:-w*.155,0,w,h);
      camera.updateProjectionMatrix();
      dirty=true;wake();
    }
    function render(ms){
      frame=0;
      if(!visible||document.hidden||context.isContextLost())return;
      const still=reduced.matches;
      const dt=Math.max(.001,Math.min(.05,(ms-prev)/1000));
      if(!still && dt<(compact || !dirty && Math.abs(target-current)<.001 ? .029 : .016)){wake();return}
      prev=ms;
      if(!still)clock+=dt;
      current=still?target:current+(target-current)*(1-Math.exp(-7*dt));
      const p=current,t=clock;
      const angle=-.68+p*1.64+.033*Math.sin(t*.3);
      const distance=18.9-Math.sin(p*Math.PI)*4+p*.38;
      const pitch=.46+.47*Math.sin(p*Math.PI);
      camera.position.set(Math.sin(angle)*distance*Math.cos(pitch),2+Math.sin(pitch)*distance,Math.cos(angle)*distance*Math.cos(pitch));
      camera.lookAt(0,1.56,0);
      pin.rotation.order='YXZ';
      pin.rotation.y=angle-.28+.35*Math.sin(p*Math.PI)+.12*Math.sin(t*.58);
      pin.rotation.x=-pitch*.7;
      pin.position.y=3.05+.13*Math.sin(t*1.45);
      aura.position.set(-Math.sin(angle)*1.1,pin.position.y,-Math.cos(angle)*1.1);
      rings.forEach((ring,i)=>{ring.scale.setScalar(.98+.09*Math.sin(t*2.1-i*1.3))});
      const pos=route.getPoint(.327+p*.368+.014*Math.sin(t*.76));
      moving.position.copy(pos);moving.position.y=.19;
      dot.position.copy(pos);dot.position.y=.211;
      lights.forEach(({lane,offset,speed},i)=>{
        const a=(offset+t*speed%40+40)%40-20;
        positions.setXYZ(i,i%3?a:lane,.12,i%3?lane:a);
      });
      positions.needsUpdate=true;
      renderer.render(city,camera);dirty=false;
      if(!art.classList.contains('ready'))art.classList.add('ready');
      if(!still)wake();
    }
    function wake(){if(!frame&&visible&&!document.hidden)frame=requestAnimationFrame(render)}
    window.cityView=(p,step,show)=>{
      if(target!==p)dirty=true;
      target=p;visible=show;
      if(show&&(!reduced.matches||dirty))wake();
    };
    canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();visible=false;art.classList.remove('ready')});
    canvas.addEventListener('webglcontextrestored',()=>{size();window.dispatchEvent(new Event('districtready'))});
    document.addEventListener('visibilitychange',wake);
    reduced.addEventListener('change',()=>{dirty=true;wake()});
    new ResizeObserver(size).observe(art);
    size();window.dispatchEvent(new Event('districtready'));
  }
  // Let the hero paint first. Static photography remains on non-WebGL devices.
  const boot=()=>{try{makeCity()}catch{art.classList.remove('ready')}};
  if('requestIdleCallback' in window)requestIdleCallback(boot,{timeout:1250});
  else requestAnimationFrame(boot);
})();
