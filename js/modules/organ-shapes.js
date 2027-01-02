import * as T from "../vendor/three/build/three.module.min.js";

// Schematic solids in local coordinates. +Y is superior, +Z is anterior.
export function buildOrgan(key) {
  const group = new T.Group();
  const red=0xc84551, blue=0x4575b4, rose=0xe58b88, bone=0xe8d7b7, gold=0xeab754, pale=0xf1b6a5;
  function mesh(geo,color) {
    const m = new T.Mesh(geo,new T.MeshStandardMaterial({color,roughness:.55}));
    group.add(m);
    return m;
  }
  function ball(color,x,y,z,w,h,d,tilt=0) {
    const m=mesh(new T.SphereGeometry(1,40,28),color);
    m.scale.set(w,h,d);
    m.position.set(x,y,z);
    m.rotation.z=tilt;
    return m;
  }
  function tube(color,r,...points) {
    const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    const m=mesh(new T.TubeGeometry(path,Math.max(32,points.length*6),r,16),color);
    for(const p of [points[0],points.at(-1)]) ball(color,...p,r,r,r);
    return m;
  }
  function arch() {
    tube(red,.16,[.1,.1,.25],[.06,.85,.23],[.38,1.13,0],[.61,.84,-.26],[.5,-.55,-.35]);
    for(let i=0;i<3;i++)tube(red,.065,[.16+i*.18,1,0],[i*.32,1.48,-.08]);
  }
  function airway() {
    tube(0xc58e84,.23,[0,1,0],[0,-.55,0]);
    for(let i=0;i<12;i++)ball(pale,0,1-i*.13,.02,.26,.045,.25);
    for(const side of [-1,1])tube(rose,.15,[0,-.46,0],[side*.32,-.75,0],[side*.75,-1,-.1]);
  }
  switch(key) {
    case "heart":
      ball(0xb23e49,.13,-.22,0,.73,1,.62,.45);
      ball(0xd56159,-.26,-.05,.24,.53,.75,.48,.52);
      ball(red,-.43,.4,-.08,.47,.42,.49);
      arch();
      tube(blue,.16,[-.53,-.3,-.2],[-.64,.52,-.2],[-.62,1.2,-.2]);
      tube(blue,.17,[-.24,.12,.48],[.14,.69,.43],[.76,.74,0]);
      tube(gold,.04,[.21,.45,.59],[.07,0,.71],[.25,-.54,.54],[.51,-.94,.25]);
      tube(red,.035,[.07,0,.72],[-.37,-.15,.73],[-.61,-.37,.57]);
      break;
    case "aorta": arch();tube(red,.14,[.5,-.5,-.35],[.45,-1.6,-.35]);for(const s of [-1,1])tube(red,.09,[.45,-1.6,-.35],[.45+s*.44,-2,0]);break;
    case "svc": for(const s of [-1,1])tube(blue,.14,[s*.95,.86,0],[s*.4,.61,.12],[0,.29,0]);tube(blue,.2,[0,.33,0],[.04,-.76,.1]);break;
    case "subclavian": tube(red,.13,[-1,-.35,0],[-.48,.24,-.2],[.23,.31,0],[1,.08,.31]);tube(red,.06,[-.37,.27,-.12],[-.3,.83,-.3]);break;
    case "femoral-artery":tube(red,.11,[.4,1.6,0],[0,.65,.25],[-.2,-.45,.02],[0,-1.6,-.35]);tube(red,.065,[0,.6,.2],[.32,.15,-.2],[.53,-.72,-.3]);break;
    case "lungs":
      for(const s of [-1,1]){
        ball(rose,s*.69,-.13,-.13,.63,1.18,.69,s*.22);
        ball(0xd97479,s*.75,-.64,.02,.68,.65,.73,s*.16);
        ball(0xe99890,s*.62,.27,.17,.5,.79,.48,s*.19);
      }
      airway();break;
    case "trachea":airway();break;
    case "bronchus":
      for(const s of [-1,1]){
        tube(rose,.14,[0,.65,0],[0,.2,0],[s*.68,-.25,0],[s*.94,-.83,-.2]);
        for(let i=0;i<3;i++)tube(pale,.075,[s*(.36+i*.21),-.05-i*.22,0],[s*(.8+i*.2),.36-i*.4,.24]);
      }break;
    case "larynx":airway();ball(0xdeb69c,0,.58,.06,.57,.65,.45);ball(rose,0,1.28,-.16,.3,.51,.12);break;
    case "nasal-cavity":for(const s of [-1,1]){ball(rose,s*.35,0,0,.35,.68,1);for(let i=0;i<3;i++)ball(pale,s*.41,.33-i*.3,.37,.26,.1,.78);}break;
    case "brain":
      for(const s of [-1,1]){
        ball(rose,s*.49,.1,0,.58,.75,1.13);
        for(let i=0;i<10;i++){
          const a=i*.58-2.6;
          tube(pale,.124,...Array.from({length:12},(_,j)=>{
            const b=j*.27;
            return [s*(.49+.5*Math.cos(b)),.1+.71*Math.sin(b)*Math.cos(a+.09*Math.sin(j*2)),1.08*Math.sin(b)*Math.sin(a)];
          }));
        }
        ball(0xbd7169,s*.32,-.52,-.55,.46,.32,.45);
      }
      tube(pale,.17,[0,-.31,-.24],[0,-1,-.46]);break;
    case "brainstem":ball(pale,0,.16,0,.53,.45,.44);tube(rose,.31,[0,.9,0],[0,.06,0],[0,-1,-.23]);break;
    case "spinal-cord":case "median-nerve":case "sciatic-nerve":{
      const cord=key==="spinal-cord";
      tube(gold,cord?.14:.09,[0,1.65,0],[.08,.48,.08],[-.08,-.74,0],[0,-1.38,-.15]);
      if(cord)for(let i=0;i<11;i++)for(const s of [-1,1])tube(pale,.026,[.07*Math.sin(i*.5),1.3-i*.22,0],[s*.42,1.16-i*.22,.1]);
      for(let i=0;i<(key==="median-nerve"?5:2);i++)tube(gold,.047,[0,-1.37,-.15],[(i-(key==="median-nerve"?2:.5))*.3,-2,.12]);break;
    }
    case "stomach":tube(rose,.22,[-.3,1.5,0],[-.29,.57,0],[.1,.34,0]);ball(rose,.35,.01,0,.76,1.02,.59,-.37);tube(rose,.32,[.38,-.57,0],[-.27,-.86,.12],[-.94,-.55,0],[-1.22,-.71,-.28]);break;
    case "liver":ball(0x934038,-.39,0,0,.92,.73,.66,-.15);ball(0xa44941,.4,.12,.03,.91,.45,.49,.23);ball(0x668143,-.26,-.54,.2,.16,.36,.16);break;
    case "mouth":ball(0x812738,0,0,0,1,.47,.45);for(const s of [-1,1])tube(red,.12,[-.95,0,.1],[0,s*.37,.48],[.95,0,.1]);ball(rose,0,-.15,.34,.66,.15,.36);break;
    case "esophagus":tube(rose,.19,[0,1.7,0],[.09,.6,-.17],[-.11,-.9,-.13],[.16,-1.6,.24]);break;
    case "gallbladder":ball(0x77933d,-.1,-.21,0,.46,.77,.44,.31);tube(0x90a84e,.104,[-.27,.25,0],[-.29,.79,.09],[.43,1.14,0]);break;
    case "pancreas":for(let i=0;i<15;i++)ball(gold,-1+i*.15,i*.034+.055*Math.sin(i),.08*Math.cos(i),.29,.43-i*.016,.27-i*.007);break;
    case "small-intestine":tube(0xe69981,.13,...Array.from({length:90},(_,i)=>[.87*Math.sin(i*.242),1-i*.023,.22*Math.cos(i*.34)]));break;
    case "large-intestine":tube(0xcb786c,.21,[-1,-.9,0],[-1,1,0],[0,.79,.23],[1,1,-.12],[.94,-.64,0],[.32,-.95,.27],[0,-1.43,0]);break;
    case "ribcage":
      tube(bone,.1,[0,1.25,-.58],[0,-1.2,-.61]);tube(bone,.09,[0,.93,.67],[0,-.48,.71]);
      for(let i=0;i<12;i++)for(const s of [-1,1]){
        const y=1.2-i*.18,w=.56+.62*Math.sin((i+1)*.21);
        tube(bone,.052,[0,y,-.57],[s*w*.8,y-.1,-.44],[s*w,y-.31,0],[s*w*.72,y-.43,.52],[s*(i<8?.04:.48),y-.3,.69]);
      }break;
    case "skull":ball(bone,0,.27,0,.93,.93,1);ball(bone,0,-.31,.31,.73,.62,.61);for(const s of [-1,1])ball(0x57483e,s*.35,0,.84,.235,.23,.13);ball(0x57483e,0,-.3,.9,.1,.16,.08);tube(bone,.13,[-.67,-.27,.17],[-.46,-.92,.48],[0,-1,.7],[.46,-.92,.48],[.67,-.27,.17]);break;
    case "clavicle":tube(bone,.115,[-1,.12,.3],[-.48,.03,-.18],[.41,0,.19],[1,.14,-.08]);break;
    case "spine":for(let i=0;i<24;i++){const z=.19*Math.sin(i*.38),y=1.84-i*.16;ball(bone,0,y,z,.2+i*.006,.085,.19);tube(bone,.054,[0,y,z],[0,y-.05,z-.35]);}break;
    case "patella":ball(bone,0,.14,0,.79,.8,.45);ball(bone,0,-.24,0,.59,.65,.36);break;
    case "humerus":case "femur":case "tibia":{
      const t=key==="tibia",f=key==="femur";
      tube(bone,.155,[0,1.48,0],[.07,0,.13],[0,-1.51,0]);
      if(f)tube(bone,.19,[0,1.3,0],[.44,1.64,.09]);
      ball(bone,f?.5:.06,1.57,.03,t?.45:.31,t?.19:.32,.32);
      for(const s of [-1,1])ball(bone,s*(t?.09:.19),-1.54,0,.22,f?.28:.2,.3);
      break;
    }
    default:return null;
  }
  const box=new T.Box3().setFromObject(group);
  group.position.sub(box.getCenter(new T.Vector3()));
  const pivot=new T.Group();
  pivot.add(group);
  pivot.scale.setScalar(2.6/Math.max(...box.getSize(new T.Vector3()).toArray()));
  return pivot;
}
