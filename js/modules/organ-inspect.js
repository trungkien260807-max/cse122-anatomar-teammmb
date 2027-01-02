import * as T from "../vendor/three/build/three.module.min.js";
import { buildOrgan } from "./organ-shapes.js";

const dialog = document.createElement("dialog");
dialog.className = "organ-inspect";
dialog.setAttribute("aria-labelledby","inspect-title");
dialog.innerHTML = `
  <header><h2 id="inspect-title"></h2><button aria-label="Đóng" autofocus>×</button></header>
  <div class="inspect-stage"><img hidden draggable="false" alt=""></div>
  <p aria-live="polite"></p>
  <div class="inspect-actions">
    <button data-turn="-1" aria-label="Xoay trái">↶</button>
    <button id="inspect-reset">Đặt lại</button>
    <button data-turn="1" aria-label="Xoay phải">↷</button>
    <button id="inspect-photo">Ảnh 4 góc</button>
  </div>`;
document.body.append(dialog);
const q = selector => dialog.querySelector(selector);
const stage=q(".inspect-stage"), photo=q("img"), note=q("p"), toggle=q("#inspect-photo");
const scene=new T.Scene(), camera=new T.PerspectiveCamera(35,1,.1,60);
camera.position.z=6;
scene.add(new T.HemisphereLight(0xfff6ec,0xc5dafa,1.65));
for(const [x,y,z,power] of [[4,6,5,2.2],[-4,2,-4,2.6]]) {
  const light=new T.DirectionalLight(0xffffff,power);
  light.position.set(x,y,z);
  scene.add(light);
}
let renderer, model, key, yaw, pitch, scale, photos, drag;
function draw() {
  if(!dialog.open) return;
  const angle=((Math.round(yaw)%360)+360)%360;
  if(photos) {
    const i=Math.round(angle/90)%4;
    photo.src="../assets/images/models/"+key+"-"+["front","right","back","left"][i]+".png";
    note.textContent=["Mặt trước","Mặt phải","Mặt sau","Mặt trái"][i]+" · Kéo ngang để đổi ảnh";
    return;
  }
  if(!renderer || !model) return;
  const w=stage.clientWidth, h=stage.clientHeight;
  if(!w || !h) return;
  if(renderer.domElement.clientWidth!==w || renderer.domElement.clientHeight!==h) renderer.setSize(w,h);
  camera.aspect=w/h;
  camera.zoom=scale*Math.min(1,w/h);
  camera.updateProjectionMatrix();
  model.rotation.set(pitch*Math.PI/180,yaw*Math.PI/180,0,"XYZ");
  renderer.render(scene,camera);
  note.textContent=angle+"° · Mô hình giản lược · Kéo để xoay, cuộn để phóng to";
}
function reset() { yaw=pitch=0; scale=1; draw(); }
function mode(usePhotos) {
  photos=usePhotos;
  photo.hidden=!photos;
  if(renderer) renderer.domElement.hidden=photos;
  toggle.textContent=photos?"Xem 3D":"Ảnh 4 góc";
  reset();
}
export function inspectOrgan(organ) {
  if(!organ || dialog.open) return;
  key=organ.id.replace(/^org-/,"");
  const hasPhotos=["heart","brain","ribcage","stomach","lungs"].includes(key);
  q("h2").textContent=organ.name;
  if(!renderer) {
    try {
      renderer=new T.WebGLRenderer({alpha:true,antialias:true});
      renderer.setPixelRatio(Math.min(devicePixelRatio,2));
      stage.append(renderer.domElement);
    } catch { renderer=null; }
  }
  model=renderer && buildOrgan(key);
  if(model) scene.add(model);
  toggle.hidden=!hasPhotos || !model;
  dialog.showModal();
  mode(!model && hasPhotos);
  if(!model && !hasPhotos) note.textContent="Không thể mở mô hình 3D. Hãy kiểm tra WebGL trên trình duyệt.";
}
q("header button").onclick=()=>dialog.close();
dialog.onclose=()=>{
  drag=null;
  if(!model) return;
  scene.remove(model);
  model.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});
  model=null;
};
dialog.onclick=e=>{if(e.target===dialog) dialog.close();};
toggle.onclick=()=>mode(!photos);
q("#inspect-reset").onclick=reset;
function turn(dir) { yaw+=dir*(photos?90:15); draw(); }
dialog.querySelectorAll("[data-turn]").forEach(b=>b.onclick=()=>turn(Number(b.dataset.turn)));
dialog.onkeydown=e=>{
  if(["ArrowLeft","ArrowRight"].includes(e.key)){
    e.preventDefault();turn(e.key==="ArrowLeft"?-1:1);
  }
};
stage.onpointerdown=e=>{
  if(!e.isPrimary) return;
  stage.setPointerCapture(e.pointerId);
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw,pitch};
};
stage.onpointermove=e=>{
  if(drag?.id!==e.pointerId) return;
  yaw=drag.yaw+(e.clientX-drag.x)*360/stage.clientWidth;
  pitch=Math.max(-90,Math.min(90,drag.pitch+(e.clientY-drag.y)*.45));
  draw();
};
stage.onlostpointercapture=()=>{drag=null;};
stage.addEventListener("wheel",e=>{
  if(photos || e.ctrlKey) return;
  e.preventDefault();
  scale=Math.max(.7,Math.min(2.5,scale*(e.deltaY<0?1.1:1/1.1)));
  draw();
},{passive:false});
new ResizeObserver(draw).observe(stage);
