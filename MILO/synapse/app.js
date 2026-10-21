import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {STLLoader} from 'three/addons/loaders/STLLoader.js';
import {TransformControls} from 'three/addons/controls/TransformControls.js';
const host=document.getElementById('canvas'), scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(48,1,.01,100000);camera.position.set(5,5,8);
const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.outputColorSpace=THREE.SRGBColorSpace;host.appendChild(renderer.domElement);
const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.dampingFactor=.08;const ambient=new THREE.HemisphereLight(0xf4e8d4,0x302b27,2.25);scene.add(ambient);const sun=new THREE.DirectionalLight(0xffffff,3);sun.position.set(8,15,10);scene.add(sun);const fill=new THREE.DirectionalLight(0xc2a582,1.3);fill.position.set(-8,2,-8);scene.add(fill);
const transform=new TransformControls(camera,renderer.domElement);scene.add(transform.getHelper());transform.getHelper().visible=false;transform.setSize(.85);transform.addEventListener('dragging-changed',e=>{controls.enabled=!e.value;if(e.value){if(selected)history.push({type:'transform',p:selected,before:snapshot(selected)})}else{updateHighlight();renderDetails()}});transform.addEventListener('objectChange',()=>{updateHighlight();renderDetails()});
const stlLoader=new STLLoader();
const loader=new GLTFLoader(),raycaster=new THREE.Raycaster(),mouse=new THREE.Vector2();let parts=[],selected=null,history=[],baseBox=new THREE.Box3(),initialCamera=null,highlight=null;const importedAssets=new Map();let nextCustomId=1;
const $=id=>document.getElementById(id);
const clean=n=>n.replace(/\.glb$/i,'');
function activeParts(){return parts.filter(p=>!p.splitParent)}
function bounds(){const box=new THREE.Box3();let found=false;for(const p of activeParts()){if(p.visible){box.expandByObject(p.root);found=true}}return found?box:null}
function frame(){const box=bounds();if(!box)return;const size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());const radius=Math.max(size.length()*.55,.01);const distance=radius/Math.sin(THREE.MathUtils.degToRad(camera.fov/2))*1.2;controls.target.copy(center);camera.position.copy(center).add(new THREE.Vector3(.9,.65,1).normalize().multiplyScalar(distance));camera.near=Math.max(.001,distance/10000);camera.far=Math.max(100,distance*30);camera.updateProjectionMatrix();controls.update();initialCamera={position:camera.position.clone(),target:center.clone()}}
function resize(){const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()}new ResizeObserver(resize).observe(host);function animate(){requestAnimationFrame(animate);controls.update();if(window.courseState?.initialized)updateCourse();renderer.render(scene,camera)}animate();
function setSelected(p){selected=p;transform.detach();updateHighlight();renderList();renderDetails();$('splitPart').disabled=!p||!p.visible||!!p.splitParent||!!p.isIsland||!!p.custom;$('hideSelected').disabled=!p||!p.visible;$('showSelected').disabled=!p||p.visible;$('duplicate').disabled=!p||!p.visible||!p.custom;$('applyColor').disabled=!p||!p.visible;$('selectedInfo').textContent=p?`${p.name}  ·  ${p.visible?'Visible':'Removed'}`:'No component selected'}
function updateHighlight(){if(highlight){scene.remove(highlight);highlight.geometry.dispose();highlight.material.dispose();highlight=null}if(!selected||!selected.visible||document.body.classList.contains('presentation'))return;const b=new THREE.Box3().setFromObject(selected.root);if(b.isEmpty())return;const s=b.getSize(new THREE.Vector3());if(s.length()<1e-8)return;highlight=new THREE.Box3Helper(b,0x58baff);scene.add(highlight)}
function toggle(p,visible,record=true){if(!p||p.visible===visible)return;if(record)history.push({type:'visibility',p,was:p.visible});p.visible=visible;p.root.visible=visible;setSelected(p);updateCount();renderList()}
function updateCount(){const active=activeParts();$('count').textContent=`${active.filter(p=>p.visible).length} / ${active.length}`;$('meshCount').textContent=`${parts.filter(p=>!p.isIsland).length} GLB FILES · ${parts.filter(p=>p.isIsland).length} ISLANDS`}
function renderList(){const q=$('search').value.toLowerCase();const list=$('list');list.replaceChildren();for(const p of activeParts()){if(!p.name.toLowerCase().includes(q))continue;const b=document.createElement('button');b.className=`component${p.isIsland?' child':''}${p===selected?' active':''}${!p.visible?' removed':''}`;b.innerHTML='<span class="dot"></span><span class="name"></span><span class="toggle"></span>';b.querySelector('.name').textContent=p.name;b.querySelector('.toggle').textContent=p.visible?'REMOVE':'RESTORE';b.onclick=e=>{if(e.target.classList.contains('toggle'))toggle(p,!p.visible);else setSelected(p)};list.appendChild(b)}}
function snapshot(p){return {position:p.root.position.toArray(),rotation:p.root.quaternion.toArray(),scale:p.root.scale.toArray()}}
function applyTransform(p,t){if(!p||!t)return;p.root.position.fromArray(t.position);p.root.quaternion.fromArray(t.rotation);p.root.scale.fromArray(t.scale);p.root.updateMatrixWorld(true);updateHighlight();renderDetails()}
function resetPart(p){if(!p)return;history.push({type:'transform',p,before:snapshot(p)});applyTransform(p,p.original)}
function renderDetails(){const d=$('detailsContent');d.replaceChildren();if(!selected){d.innerHTML='<p class="muted">Select a component to inspect or remove it.</p>';return}const b=new THREE.Box3().setFromObject(selected.root),s=b.getSize(new THREE.Vector3()),c=b.getCenter(new THREE.Vector3());const div=document.createElement('div');div.innerHTML=`<div class="detail-name"></div><div class="metric"><label>FILE</label><div class="file"></div></div><div class="metric"><label>STATUS</label><div class="state"></div></div><div class="metric"><label>SIZE (MODEL UNITS)</label><div>${s.toArray().map(v=>v.toFixed(2)).join(' × ')}</div></div><div class="metric"><label>WORLD CENTER (MODEL UNITS)</label><div>${c.toArray().map(v=>v.toFixed(2)).join(', ')}</div></div><button class="detail-btn" id="detailToggle"></button>`;div.querySelector('.detail-name').textContent=selected.name;div.querySelector('.file').textContent=selected.file;div.querySelector('.state').textContent=selected.visible?'Included':'Removed';const bt=div.querySelector('button');bt.textContent=selected.visible?'Remove component':'Restore component';bt.onclick=()=>toggle(selected,!selected.visible);d.appendChild(div);const edit=document.createElement('div');edit.className='transform-editor';edit.innerHTML='<h3>Component transform</h3><small>Position (model units)</small><div class="axis-row pos"></div><small>Rotation (degrees)</small><div class="axis-row rot"></div><small>Scale</small><div class="axis-row scl"></div>';const p=selected;for(const [key,cls,vals] of [['position','pos',p.root.position.toArray()],['rotation','rot',p.root.rotation.toArray().slice(0,3).map(THREE.MathUtils.radToDeg)],['scale','scl',p.root.scale.toArray()]]){const row=edit.querySelector('.'+cls);const label=document.createElement('label');label.textContent=key==='position'?'XYZ':key==='rotation'?'°':'×';row.appendChild(label);for(let i=0;i<3;i++){const input=document.createElement('input');input.type='number';input.step=key==='rotation'?'1':key==='scale'?'0.01':'0.01';input.value=Number(vals[i].toFixed(4));input.title=['X','Y','Z'][i];input.onchange=()=>{const n=Number(input.value);if(!Number.isFinite(n))return;history.push({type:'transform',p,before:snapshot(p)});if(key==='rotation')p.root.rotation[['x','y','z'][i]]=THREE.MathUtils.degToRad(n);else p.root[key][['x','y','z'][i]]=n;p.root.updateMatrixWorld(true);updateHighlight();renderDetails()};row.appendChild(input)}}d.appendChild(edit)}
let down=null;renderer.domElement.addEventListener('pointerdown',e=>{down={x:e.clientX,y:e.clientY}});renderer.domElement.addEventListener('pointerup',e=>{if(document.body.classList.contains('synapse'))return;if(transform.dragging||!down||Math.hypot(e.clientX-down.x,e.clientY-down.y)>5)return;const rect=renderer.domElement.getBoundingClientRect();mouse.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);raycaster.setFromCamera(mouse,camera);const hits=raycaster.intersectObjects(activeParts().filter(p=>p.visible).map(p=>p.root),true);if(hits.length){let obj=hits[0].object;while(obj&&!obj.userData.part)obj=obj.parent;if(obj)setSelected(obj.userData.part)}});

// Mesh islands are computed using shared vertex positions, not only shared index IDs.
// CAD exports often duplicate vertices at hard edges or material seams.
function connectedIslands(geometry){
 const g=geometry.index?geometry.toNonIndexed():geometry.clone();
 const pos=g.getAttribute('position');if(!pos||pos.count%3)return [];
 const n=pos.count/3;if(n>250000)throw Error('Mesh is too large to separate in the browser');
 const parent=new Int32Array(n);for(let i=0;i<n;i++)parent[i]=i;
 const find=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i]}return i};
 const unite=(a,b)=>{a=find(a);b=find(b);if(a!==b)parent[b]=a};
 const bb=new THREE.Box3().setFromBufferAttribute(pos);const diag=bb.getSize(new THREE.Vector3()).length();
 const inv=1/Math.max(diag*1e-6,1e-9),vertexMap=new Map();
 for(let i=0;i<pos.count;i++){
  const key=`${Math.round(pos.getX(i)*inv)},${Math.round(pos.getY(i)*inv)},${Math.round(pos.getZ(i)*inv)}`;
  const t=(i/3)|0,other=vertexMap.get(key);if(other===undefined)vertexMap.set(key,t);else unite(t,other);
 }
 const groups=new Map();for(let i=0;i<n;i++){const root=find(i);if(!groups.has(root))groups.set(root,[]);groups.get(root).push(i)}
 const attrs=Object.entries(g.attributes);const islands=[];
 for(const tri of groups.values()){
  const out=new THREE.BufferGeometry();for(const [key,attr] of attrs){if(attr.isInterleavedBufferAttribute)continue;const arr=new attr.array.constructor(tri.length*3*attr.itemSize);let j=0;for(const t of tri){for(let v=t*3;v<t*3+3;v++)for(let k=0;k<attr.itemSize;k++)arr[j++]=attr.array[v*attr.itemSize+k]}out.setAttribute(key,new THREE.BufferAttribute(arr,attr.itemSize,attr.normalized))}
  out.computeBoundingBox();islands.push({geometry:out,faces:tri.length,center:out.boundingBox.getCenter(new THREE.Vector3())});
 }
 g.dispose();islands.sort((a,b)=>b.faces-a.faces);return islands;
}
function separatePart(p,{quiet=false}={}){
 if(!p||p.isIsland||p.splitParent||p.custom)return false;
 const meshes=[];p.root.traverse(o=>{if(o.isMesh)meshes.push(o)});
 if(!meshes.length)throw Error('No mesh geometry found');
 const components=[];for(const mesh of meshes){const islands=connectedIslands(mesh.geometry);for(const island of islands)components.push({mesh,...island})}
 if(components.length<2){for(const c of components)c.geometry.dispose();if(!quiet)alert('This part has no disconnected geometry to separate. You may need Shapr3D or Blender to cut it.');return false}
 if(components.length>1200){for(const c of components)c.geometry.dispose();throw Error('Too many islands for interactive separation')}
 if(!quiet&&!confirm(`${p.name} has ${components.length} disconnected geometry islands. Separate them into independently editable objects?\n\nNote: CAD surface exports can create MANY tiny islands. Use the component list to hide unwanted sections.`)){for(const c of components)c.geometry.dispose();return false}
 const root=p.root;root.updateMatrixWorld(true);
 const newParts=[];let idx=0;
 for(const c of components){
  const childRoot=new THREE.Group();childRoot.name=`${p.name} / island ${++idx}`;
  // Geometry is originally local to a mesh. Preserve the mesh's relative transform within the GLB root.
  const m=new THREE.Mesh(c.geometry,Array.isArray(c.mesh.material)?c.mesh.material[0]:c.mesh.material);
  const relative=new THREE.Matrix4().copy(root.matrixWorld).invert().multiply(c.mesh.matrixWorld);
  relative.decompose(m.position,m.quaternion,m.scale);childRoot.add(m);
  childRoot.position.copy(root.position);childRoot.quaternion.copy(root.quaternion);childRoot.scale.copy(root.scale);
  childRoot.userData.sourceFile=p.file;
  scene.add(childRoot);
  const id=`${p.file}::${idx}`;
  const sub={name:`${p.name} · ${idx} (${c.faces} faces)`,file:p.file,root:childRoot,visible:p.visible,index:p.index+idx/10000,original:snapshot({root:childRoot}),isIsland:true,islandId:idx,parentFile:p.file,faces:c.faces};
  childRoot.traverse(o=>o.userData.part=sub);newParts.push(sub);
 }
 p.splitParent=true;p.root.visible=false;p.visible=false;p.islands=newParts;parts.push(...newParts);parts.sort((a,b)=>a.index-b.index);
 if(!quiet){setSelected(newParts[0]);updateCount();renderList();$('status').textContent=`Separated ${p.name} into ${newParts.length} islands`}
 return true;
}
$('splitPart').onclick=()=>{try{separatePart(selected)}catch(err){console.error(err);alert('Separation failed: '+err.message)}};

$('search').oninput=renderList;$('hideSelected').onclick=()=>toggle(selected,false);$('showSelected').onclick=()=>toggle(selected,true);$('undo').onclick=()=>{const h=history.pop();if(!h)return;if(h.type==='transform'){applyTransform(h.p,h.before);setSelected(h.p)}else if(h.type==='added'){toggle(h.p,false,false)}else if(h.type==='color'){h.p.root.traverse(o=>{if(o.isMesh)o.material=h.before.clone()});setSelected(h.p)}else toggle(h.p,h.was,false)};
window.addEventListener('keydown',e=>{if(['INPUT','TEXTAREA'].includes(document.activeElement?.tagName))return;if(e.ctrlKey&&e.key.toLowerCase()==='z'){e.preventDefault();$('undo').click();return}if(e.key.toLowerCase()==='g')setMode('translate');if(e.key.toLowerCase()==='r')setMode('rotate');if(e.key.toLowerCase()==='s')setMode('scale');if(e.ctrlKey&&e.key.toLowerCase()==='d'){e.preventDefault();$('duplicate').click()}});
function setMode(mode){transform.setMode(mode);for(const [id,m] of [['modeTranslate','translate'],['modeRotate','rotate'],['modeScale','scale']])$(id).classList.toggle('active',mode===m)}
$('modeTranslate').onclick=()=>setMode('translate');$('modeRotate').onclick=()=>setMode('rotate');$('modeScale').onclick=()=>setMode('scale');$('spaceToggle').onclick=()=>{const space=transform.space==='world'?'local':'world';transform.setSpace(space);$('spaceToggle').textContent=space==='world'?'World':'Local'};$('resetPart').onclick=()=>resetPart(selected);$('resetPositions').onclick=()=>{if(!confirm('Reset all component positions, rotations, and scales?'))return;for(const p of activeParts()){if(JSON.stringify(snapshot(p))!==JSON.stringify(p.original)){history.push({type:'transform',p,before:snapshot(p)});applyTransform(p,p.original)}}setSelected(selected)};$('restoreAll').onclick=()=>{for(const p of activeParts())if(!p.visible)toggle(p,true);setSelected(null)};$('resetCamera').onclick=()=>{if(!initialCamera)return;camera.position.copy(initialCamera.position);controls.target.copy(initialCamera.target);controls.update()};
function makeManifest(){return {format:'milo-model-selection',version:7,createdAt:new Date().toISOString(),source:'PRINTBOT_gltf.zip',coordinateSystem:'Edited GLB root transforms in Three.js model coordinates',remaining:activeParts().filter(p=>p.visible).map(p=>({file:p.file,name:p.name,...(p.isIsland?{islandId:p.islandId,parentFile:p.parentFile}:{}),...(p.custom?{custom:true,customId:p.customId,kind:p.kind,primitive:p.primitive||null,asset:p.asset||null,color:p.color||'#3995f7',...(p.procedural?{procedural:p.procedural}:{})}:{}),...snapshot(p)})),removed:activeParts().filter(p=>!p.visible).map(p=>p.isIsland?{file:p.file,islandId:p.islandId}:p.file),splitFiles:parts.filter(p=>p.splitParent).map(p=>p.file)};}
function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000)}
$('export').onclick=()=>download(new Blob([JSON.stringify(makeManifest(),null,2)],{type:'application/json'}),'Milo_remaining_parts.json');
$('exportBundle').onclick=async()=>{try{if(!window.JSZip)throw Error('ZIP library unavailable; check internet connection');$('status').textContent='Packaging assembly…';const zip=new JSZip(),data=makeManifest();zip.file('Milo_assembly.json',JSON.stringify(data,null,2));
// Include original GLBs needed for the retained parts; split islands are reconstructed from these.
const files=new Set(data.remaining.filter(p=>!p.custom).map(p=>p.file));for(const name of files){const res=await fetch('./models/'+encodeURIComponent(name));if(!res.ok)throw Error('Missing original model '+name);zip.file('models/'+name,await res.arrayBuffer())}
for(const [name,buffer] of importedAssets)zip.file('imports/'+name,buffer);
zip.file('README.txt','Milo Studio v7 assembly package\n\nOpen Milo Model Studio v7, then use Import assembly ZIP.\nThe package contains the manifest and referenced GLB and STL files.\nOriginal source CAD files are not changed.\n');download(await zip.generateAsync({type:'blob',compression:'DEFLATE',compressionOptions:{level:5}}),'Milo_assembly_v7.zip');$('status').textContent='Assembly ZIP exported'}catch(e){console.error(e);alert('Export failed: '+e.message);$('status').textContent='Export failed'}};
function createPrimitive(kind,color='#3995f7'){
const dim=.035;let geo;
switch(kind){case 'sphere':geo=new THREE.SphereGeometry(dim/2,28,18);break;case 'cylinder':geo=new THREE.CylinderGeometry(dim/2,dim/2,dim,32);break;case 'torus':geo=new THREE.TorusGeometry(dim/2,dim/5,14,48);break;default:geo=new THREE.BoxGeometry(dim,dim,dim)}
const group=new THREE.Group();group.add(new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color,metalness:.35,roughness:.45})));return group;
}
function addCustom({name,kind='primitive',primitive='box',asset=null,color='#3995f7',root=null,customId=null,transformData=null,record=true,procedural=null}={}){
if(!root)root=createPrimitive(primitive,color);root.name=name||'New component';if(!transformData){const b=bounds();if(b){root.position.copy(b.getCenter(new THREE.Vector3()));root.position.y+=b.getSize(new THREE.Vector3()).y*.6}}
else applyRootTransform(root,transformData);
const id=customId||`custom-${nextCustomId++}`;if(customId){const n=Number(String(customId).replace('custom-',''));if(Number.isFinite(n))nextCustomId=Math.max(nextCustomId,n+1)}
const p={name:name||`New ${primitive}`,file:asset||`generated:${primitive}`,root,visible:true,index:parts.length+1000+nextCustomId/10000,custom:true,customId:id,kind,primitive,asset,color,procedural,original:null};p.original=snapshot(p);root.traverse(o=>o.userData.part=p);scene.add(root);parts.push(p);if(record)history.push({type:'added',p});setSelected(p);updateCount();renderList();return p;
}
function applyRootTransform(root,t){root.position.fromArray(t.position);root.quaternion.fromArray(t.rotation);root.scale.fromArray(t.scale);root.updateMatrixWorld(true)}
function recolor(p,color){p.color=color;p.root.traverse(o=>{if(o.isMesh){o.material=o.material.clone();if(o.material.color)o.material.color.set(color)}});setSelected(p)}
$('addPrimitive').onclick=()=>{const kind=$('primitive').value;addCustom({name:`${kind[0].toUpperCase()+kind.slice(1)} ${nextCustomId}`,primitive:kind})};
$('duplicate').onclick=()=>{if(!selected||!selected.custom)return;const source=selected;const root=source.root.clone(true);root.traverse(o=>{if(o.isMesh){o.material=o.material.clone()}});const t=snapshot(source);t.position[0]+=.025;addCustom({name:source.name+' copy',kind:source.kind||'duplicate',primitive:source.primitive||null,asset:source.asset||null,color:source.color||'#3995f7',root,transformData:t,procedural:source.procedural?structuredClone(source.procedural):null})};
$('applyColor').onclick=()=>{if(selected)recolor(selected,$('partColor').value)};
async function loadAsset(buffer,name){
 if(name.toLowerCase().endsWith('.stl')){
  const geo=stlLoader.parse(buffer.slice(0));geo.computeBoundingBox();
  // STL dimensions are millimeters; Milo's scene uses meters. Also recenter
  // independently exported parts (the left wheel has a large Z offset).
  const center=geo.boundingBox.getCenter(new THREE.Vector3());geo.translate(-center.x,-center.y,-center.z);
  geo.scale(.001,.001,.001);geo.computeVertexNormals();
  const root=new THREE.Group();root.add(new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:0x323d50,metalness:.35,roughness:.58,side:THREE.DoubleSide})));
  return root;
 }
 const parsed=await loader.parseAsync(buffer.slice(0),'');return parsed.scene;
}
$('addGLB').onchange=async e=>{for(const file of e.target.files){try{
 if(!/\\.(glb|stl)$/i.test(file.name)){alert('Import .glb or .stl files.');continue}
 const bytes=await file.arrayBuffer(),ext=file.name.split('.').pop().toLowerCase();
 const assetName=`asset-${Date.now()}-${Math.random().toString(36).slice(2,8)}.${ext}`;
 importedAssets.set(assetName,bytes);const root=await loadAsset(bytes,assetName);
 addCustom({name:file.name.replace(/\\.(glb|stl)$/i,''),kind:'imported',asset:assetName,root});
 $('status').textContent='Imported '+file.name;
 }catch(err){console.error(err);alert('Import failed: '+file.name+' — '+err.message)}}e.target.value=''};
$('addWheelSet').onclick=async()=>{
 try{
  $('status').textContent='Loading wheel pair…';
  const assets=[];
  for(const file of ['Right_Wheel.stl','Left_wheel.stl']){
   const key='included-'+file;let bytes=importedAssets.get(key);
   if(!bytes){const response=await fetch('./'+file);if(!response.ok)throw Error('Missing '+file);bytes=await response.arrayBuffer();importedAssets.set(key,bytes)}
   assets.push({key,bytes,file});
  }
  // Two sides, two wheels each. Positions are editable starting points.
  const b=bounds(),center=b?b.getCenter(new THREE.Vector3()):new THREE.Vector3();
  const size=b?b.getSize(new THREE.Vector3()):new THREE.Vector3(.22,.08,.24);
  const halfWidth=Math.max(.065,size.x/2+.016),halfLength=Math.max(.065,size.z*.35);
  const wheelRadius=.097/2, groundY=b?b.min.y:0;
  for(const [i,side] of ['Left','Right'].entries()){
   const {key,bytes}=assets[i];
   for(const [j,axle] of ['Front','Rear'].entries()){
    const root=await loadAsset(bytes,key);
    // Original wheel STL has its axle along Z; rotate axle toward chassis X.
    root.rotation.y=Math.PI/2;
    root.scale.setScalar(97/150.229);
    root.position.set(center.x+(i===0?-halfWidth:halfWidth),groundY+wheelRadius,center.z+(j===0?-halfLength:halfLength));
    addCustom({name:`${side} ${axle} wheel`,kind:'imported',asset:key,root,
      transformData:{position:root.position.toArray(),rotation:root.quaternion.toArray(),scale:root.scale.toArray()}});
   }
  }
  $('status').textContent='Four wheels added · adjust positions in inspector';
 }catch(err){console.error(err);alert('Could not add wheel set: '+err.message);$('status').textContent='Wheel import failed'}
};

// Convex hull of sampled projected mesh vertices. This intentionally creates a
// robust *approximation*, not a manufacturing-accurate contour or CAD solid.
function hull2(points){
 const uniq=new Map();for(const p of points){const key=`${Math.round(p[0]*1e5)},${Math.round(p[1]*1e5)}`;uniq.set(key,p)}
 const a=[...uniq.values()].sort((u,v)=>u[0]-v[0]||u[1]-v[1]);if(a.length<3)throw Error('Template has insufficient outline points');
 const cross=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);
 const lo=[],hi=[];for(const p of a){while(lo.length>1&&cross(lo.at(-2),lo.at(-1),p)<=0)lo.pop();lo.push(p)}
 for(let i=a.length-1;i>=0;i--){const p=a[i];while(hi.length>1&&cross(hi.at(-2),hi.at(-1),p)<=0)hi.pop();hi.push(p)}
 lo.pop();hi.pop();return lo.concat(hi);
}
function templateOutline(part){
 part.root.updateMatrixWorld(true);
 const worldBox=new THREE.Box3().setFromObject(part.root),origin=worldBox.getCenter(new THREE.Vector3());
 const points=[],v=new THREE.Vector3();
 part.root.traverse(obj=>{
  if(!obj.isMesh)return;const pos=obj.geometry.getAttribute('position');if(!pos)return;
  const stride=Math.max(1,Math.floor(pos.count/12000));
  for(let i=0;i<pos.count;i+=stride){v.fromBufferAttribute(pos,i).applyMatrix4(obj.matrixWorld);points.push([v.x-origin.x,v.z-origin.z])}
 });
 if(points.length<3)throw Error('Selected template has no usable mesh');
 const hull=hull2(points);
 // Simplify near-collinear outline; bound detail to keep editable geometry compact.
 const reduced=hull.filter((p,i)=>{const prev=hull[(i+hull.length-1)%hull.length],next=hull[(i+1)%hull.length];return Math.abs((p[0]-prev[0])*(next[1]-p[1])-(p[1]-prev[1])*(next[0]-p[0]))>1e-9});
 return {outline:(reduced.length>=3?reduced:hull),box:worldBox,origin};
}
function makeBodyLayer(spec){
 const outline=spec.outline,thick=spec.wall,height=spec.height;
 const cx=outline.reduce((a,p)=>a+p[0],0)/outline.length,cz=outline.reduce((a,p)=>a+p[1],0)/outline.length;
 const shape=new THREE.Shape();
 outline.forEach(([x,z],i)=>i?shape.lineTo(x,-z):shape.moveTo(x,-z));shape.closePath();
 // Inset polygon by scaling about centroid: approximate wall thickness.
 const maxR=Math.max(...outline.map(([x,z])=>Math.hypot(x-cx,z-cz)));
 const f=1-thick/Math.max(maxR,.00001);if(f<=.15)throw Error('Wall thickness is too large for this outline');
 const hole=new THREE.Path();[...outline].reverse().forEach(([x,z],i)=>{const X=cx+(x-cx)*f,Z=cz+(z-cz)*f;i?hole.lineTo(X,-Z):hole.moveTo(X,-Z)});hole.closePath();shape.holes.push(hole);
 const geo=new THREE.ExtrudeGeometry(shape,{depth:height,bevelEnabled:false,curveSegments:1,steps:1});
 // Extrusion is along local Z; rotate into world +Y.
 geo.rotateX(-Math.PI/2);geo.computeVertexNormals();
 const root=new THREE.Group();
 const mat=new THREE.MeshStandardMaterial({color:spec.color,metalness:.2,roughness:.55,side:THREE.DoubleSide});
 root.add(new THREE.Mesh(geo,mat));
 return root;
}

// The generated layers use one consistent footprint. Other parts are
// assembled from geometry in their own local coordinate space, and all
// parameters are serialized with each component.
function mat(hex,emissive=false){return new THREE.MeshStandardMaterial({color:hex,metalness:emissive?0:.2,roughness:emissive?.35:.55,emissive:emissive?hex:0x000000,emissiveIntensity:emissive?.9:0})}
function makeProcedural(spec){
 if(!spec.type)return makeBodyLayer(spec); // backwards compatibility with v6
 const root=new THREE.Group(),add=(geometry,material,pos,rot)=>{const m=new THREE.Mesh(geometry,material);if(pos)m.position.set(...pos);if(rot)m.rotation.set(...rot);root.add(m);return m};
 if(spec.type==='roof'){
  const shape=new THREE.Shape();spec.outline.forEach(([x,z],i)=>i?shape.lineTo(x,-z):shape.moveTo(x,-z));shape.closePath();
  const g=new THREE.ExtrudeGeometry(shape,{depth:spec.thickness,bevelEnabled:false,steps:1});g.rotateX(-Math.PI/2);
  add(g,mat(spec.color));
 }else if(spec.type==='arm'){
  const {side,length,depth}=spec;const direction=side==='Left'?-1:1;
  add(new THREE.SphereGeometry(depth*.55,18,12),mat('#7189a5'),[0,0,0]);
  add(new THREE.BoxGeometry(depth*.88,length*.53,depth*.85),mat(spec.color),[direction*depth*.22,-length*.27,0]);
  add(new THREE.CylinderGeometry(depth*.48,depth*.48,depth*.98,24),mat('#98afc4'),[direction*depth*.3,-length*.54,0],[0,0,Math.PI/2]);
  add(new THREE.BoxGeometry(depth*.72,length*.42,depth*.76),mat(spec.color),[direction*depth*.3,-length*.76,0]);
  add(new THREE.BoxGeometry(depth*.92,depth*.25,depth*.7),mat('#9cb5ca'),[direction*depth*.3,-length*.98,0]);
 }else if(spec.type==='face'){
  const {width,height,depth}=spec;
  add(new THREE.BoxGeometry(width,height,depth),mat('#080f1c'));
  const eye=mat('#49bfff',true),mouth=mat('#2a7ab9',true);
  add(new THREE.BoxGeometry(width*.17,height*.19,depth*.12),eye,[-width*.22,height*.11,-depth*.55]);
  add(new THREE.BoxGeometry(width*.17,height*.19,depth*.12),eye,[width*.22,height*.11,-depth*.55]);
  add(new THREE.BoxGeometry(width*.26,height*.055,depth*.12),mouth,[0,-height*.21,-depth*.55]);
 }else if(spec.type==='lidar'){
  const r=spec.radius;
  add(new THREE.CylinderGeometry(r*.88,r,r*.36,40),mat('#26354b'),[0,r*.18,0]);
  add(new THREE.CylinderGeometry(r*.72,r*.72,r*.48,40),mat('#111b2a'),[0,r*.60,0]);
  add(new THREE.CylinderGeometry(r*.76,r*.76,r*.12,40),mat('#55b8f5',true),[0,r*.86,0]);
 }else throw Error('Unknown generated component '+spec.type);
 return root;
}
function generatedLayers(){const result={};for(const p of activeParts())if(p.visible&&p.custom&&p.procedural&&!p.procedural.type){
 if(p.name==='Electronics enclosure')result.electronics=p;
 if(p.name==='Arm mounting enclosure')result.arms=p;
 if(p.name==='Head enclosure')result.head=p;
 }return result}
function addGenerated(name,spec,position){const root=makeProcedural(spec);root.position.copy(position);return addCustom({name,kind:'procedural-'+(spec.type||'body'),color:spec.color,root,transformData:snapshot({root}),procedural:spec})}
function addRoofFor(head){
 const b=new THREE.Box3().setFromObject(head.root),spec={type:'roof',outline:head.procedural.outline.map(x=>[...x]),thickness:.004,color:'#344c6b'};
 const center=b.getCenter(new THREE.Vector3());return addGenerated('Head roof / top',spec,new THREE.Vector3(center.x,b.max.y,center.z));
}
$('addRoof').onclick=()=>{try{const {head}=generatedLayers();if(!head)throw Error('Generate the upper body first.');addRoofFor(head);$('status').textContent='Fitted roof added';}catch(e){alert(e.message)}};
$('finishMilo').onclick=()=>{try{
 const {arms,head}=generatedLayers();if(!arms||!head)throw Error('Generate the arm and head layers first.');
 const ab=new THREE.Box3().setFromObject(arms.root),hb=new THREE.Box3().setFromObject(head.root);
 const ac=ab.getCenter(new THREE.Vector3()),hc=hb.getCenter(new THREE.Vector3());
 const as=ab.getSize(new THREE.Vector3()),hs=hb.getSize(new THREE.Vector3());
 if(!activeParts().some(p=>p.visible&&p.name==='Head roof / top'))addRoofFor(head);
 const depth=Math.min(.026,Math.max(.013,as.x*.12));const length=Math.min(.24,Math.max(.13,as.y*1.65));
 for(const side of ['Left','Right']){
  const dir=side==='Left'?-1:1;
  const spec={type:'arm',side,length,depth,color:'#385d85'};
  addGenerated(`${side} arm`,spec,new THREE.Vector3(ac.x+dir*(as.x/2+depth*.5),ab.max.y-as.y*.14,ac.z));
 }
 const faceWidth=hs.x*.68,faceHeight=Math.min(hs.y*.53,hs.x*.37),faceDepth=.006;
 const face={type:'face',width:faceWidth,height:faceHeight,depth:faceDepth,color:'#080f1c'};
 addGenerated('Milo face display',face,new THREE.Vector3(hc.x,hc.y+hs.y*.05,hb.min.z-.004));
 const radius=Math.max(.013,Math.min(.027,hs.x*.13));
 addGenerated('LiDAR housing',{type:'lidar',radius,color:'#26354b'},new THREE.Vector3(hc.x,hb.max.y+.004,hc.z));
 $('status').textContent='Added roof, left/right arms, face and LiDAR housing';
 }catch(e){console.error(e);alert('Could not finish Milo: '+e.message)}};
function refreshBodyTemplates(){
 const sel=$('bodyTemplate');if(!sel)return;const before=sel.value;sel.replaceChildren();
 for(const p of activeParts().filter(p=>p.visible&&!p.custom)){
  const opt=document.createElement('option');opt.value=String(parts.indexOf(p));opt.textContent=p.name;sel.appendChild(opt)
 }
 const preferred=[...sel.options].find(o=>o.textContent.includes('Body 107 3'));
 if([...sel.options].some(o=>o.value===before))sel.value=before;else if(preferred)sel.value=preferred.value;
}
$('generateBody').onclick=()=>{
 try{
  const p=parts[Number($('bodyTemplate').value)];if(!p||!p.visible)throw Error('Select a visible top plate first');
  const {outline,box}=templateOutline(p),values=['bodyElectronics','bodyArms','bodyHead'].map(id=>Number($(id).value)*.001);
  const wall=Number($('bodyWall').value)*.001;
  if(values.some(h=>!Number.isFinite(h)||h<.02||h>.3)||!Number.isFinite(wall)||wall<.001||wall>.012)throw Error('Invalid dimensions');
  const names=['Electronics enclosure','Arm mounting enclosure','Head enclosure'];
  const colors=['#263d60','#34577b','#1c2b42'];
  let y=box.max.y;
  for(let i=0;i<3;i++){
   const spec={outline:outline.map(p=>[...p]),height:values[i],wall,color:colors[i]};
   const root=makeBodyLayer(spec);
   // local X/Z coordinates are relative to the selected template center.
   const center=box.getCenter(new THREE.Vector3());root.position.set(center.x,y,center.z);
   const t=snapshot({root});
   addCustom({name:names[i],kind:'procedural-body',color:colors[i],root,transformData:t,procedural:spec});
   y+=values[i];
  }
  $('status').textContent='Generated three editable body layers from '+p.name;
 }catch(err){console.error(err);alert('Body generation failed: '+err.message)}
};
const oldRenderList=renderList;
renderList=function(){oldRenderList();refreshBodyTemplates()};
async function restoreManifest(data){
if(data.format!=='milo-model-selection'||!Array.isArray(data.remaining))throw Error('Not a Milo selection manifest');
for(const p of parts.filter(p=>p.isIsland||p.custom)){scene.remove(p.root);if(p.isIsland)p.root.traverse(o=>{if(o.isMesh)o.geometry.dispose()})}
parts=parts.filter(p=>!p.isIsland&&!p.custom);for(const p of parts){p.splitParent=false;p.islands=null;p.visible=true;p.root.visible=true;applyTransform(p,p.original)}
for(const filename of data.splitFiles||[]){const p=parts.find(x=>x.file===filename);if(p)separatePart(p,{quiet:true})}
const key=p=>p.isIsland?`${p.file}::${p.islandId}`:p.file;
const keep=new Map(data.remaining.filter(x=>!x.custom).map(x=>[typeof x==='string'?x:(x.islandId?`${x.file}::${x.islandId}`:x.file),x]));
for(const p of activeParts()){const item=keep.get(key(p));p.visible=!!item;p.root.visible=!!item;if(item&&typeof item==='object'&&Array.isArray(item.position)&&Array.isArray(item.rotation)&&Array.isArray(item.scale))applyTransform(p,item)}
for(const item of data.remaining.filter(x=>x.custom)){
let root;if(item.procedural){root=makeProcedural(item.procedural)}else if(item.asset){const bytes=importedAssets.get(item.asset);if(!bytes)throw Error('Missing imported model '+item.asset+'. Import the assembly ZIP instead of JSON.');root=await loadAsset(bytes,item.asset)}else root=createPrimitive(item.primitive||'box',item.color||'#3995f7');
const p=addCustom({name:item.name,kind:item.kind,primitive:item.primitive,asset:item.asset,color:item.color,root,customId:item.customId,transformData:item,record:false,procedural:item.procedural||null});if(item.color)recolor(p,item.color);
}
history=[];setSelected(null);updateCount();renderList();$('status').textContent=`Imported ${data.remaining.length} retained parts`;
}
$('import').onchange=async e=>{const file=e.target.files[0];if(!file)return;try{await restoreManifest(JSON.parse(await file.text()))}catch(err){console.error(err);alert('Could not import selection: '+err.message)}e.target.value=''};
$('importBundle').onchange=async e=>{const file=e.target.files[0];if(!file)return;try{if(!window.JSZip)throw Error('ZIP library unavailable');const zip=await JSZip.loadAsync(file);const entry=zip.file('Milo_assembly.json');if(!entry)throw Error('Milo_assembly.json missing');const data=JSON.parse(await entry.async('string'));importedAssets.clear();for(const name of Object.keys(zip.files).filter(n=>n.startsWith('imports/')&&!zip.files[n].dir))importedAssets.set(name.slice('imports/'.length),await zip.file(name).async('arraybuffer'));
// Rebuild the full original GLB inventory from the bundled original files when needed.
for(const name of Object.keys(zip.files).filter(n=>n.startsWith('models/')&&!zip.files[n].dir)){
const fileName=name.slice('models/'.length);if(parts.some(p=>p.file===fileName&&!p.isIsland))continue;const bytes=await zip.file(name).async('arraybuffer');const root=await loadAsset(bytes,fileName);scene.add(root);const p={name:clean(fileName),file:fileName,root,visible:true,index:parts.length,original:snapshot({root})};root.traverse(o=>o.userData.part=p);parts.push(p)}
await restoreManifest(data);$('status').textContent='Assembly ZIP loaded';frame();
}catch(err){console.error(err);alert('Could not import ZIP: '+err.message)}e.target.value=''};

const circuitData={
 cortex:{title:'Motor cortex',hardware:'Pi 5 — voluntary motor commands',description:'The primary motor cortex contributes descending commands for voluntary movement. Milo’s Pi 5 issues wheel-motion commands as a functional analogy.',position:[0,.12,0],color:0x52aaff},
 basal:{title:'Basal ganglia',hardware:'Pi 5 — action selection and movement gating',description:'Basal ganglia circuits help select, initiate and scale actions. Dopamine from the substantia nigra pars compacta modulates these circuits.',position:[-.055,.19,0],color:0xc58cff},
 cerebellum:{title:'Cerebellum',hardware:'Pi 5 — SLAM / feedback correction',description:'The cerebellum helps refine timing, coordination and error correction. Milo uses sensor feedback and navigation algorithms to adjust movement.',position:[.055,.15,0],color:0x4ce1bf},
 spinal:{title:'Spinal cord and motor neurons',hardware:'Motor driver and electrical connections',description:'The spinal cord integrates descending signals and local circuits; lower motor neurons activate muscles. Milo’s motor driver and wiring provide a simplified analogy.',position:[0,.045,0],color:0xf3b95c},
 sensory:{title:'Sensory feedback',hardware:'LiDAR, ToF, encoders',description:'Sensory information helps guide and correct movement. The Pi 5 processes LiDAR/SLAM while the Pi 3B+ handles ToF and other I/O.',position:[0,.36,0],color:0x69e8f2},
 expression:{title:'Expression and other I/O',hardware:'Pi 3B+ — face, audio, LEDs, ToF',description:'Milo’s second computer handles facial expression, sound, lighting, ToF sensing and other I/O. These are distinct from the motor circuits being modeled.',position:[0,.29,-.1],color:0xffa96a}
};
const dopamineData={
 nigro:{title:'Nigrostriatal pathway',description:'Dopamine neurons project from the substantia nigra pars compacta to the dorsal striatum. Their degeneration is central to the motor symptoms of Parkinson’s disease.'},
 mesoL:{title:'Mesolimbic pathway',description:'Dopamine projections from the ventral tegmental area to limbic targets are involved in motivation and reward. This is not the primary motor pathway affected in Parkinson’s disease.'},
 mesoC:{title:'Mesocortical pathway',description:'Dopamine projections from the ventral tegmental area to prefrontal cortical regions contribute to cognition and executive function.'}
};
let activeCircuit=null,simMode='healthy',simStart=null,simRunning=false;
const motionParts={wheels:[],arms:[]};let lastMotionTime=0;

const markers=new THREE.Group();scene.add(markers);
const anatomy=new THREE.Group();scene.add(anatomy);
const anatomyParts={},anatomyMaterials=[],shellMaterials=new Map();
let neuralTime=0;
function roundedWire(points,color,radius=.0017){
 const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
 const mesh=new THREE.Mesh(new THREE.TubeGeometry(curve,Math.max(18,points.length*12),radius,7,false),
  new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.48,transparent:true,opacity:.86}));
 anatomy.add(mesh);anatomyMaterials.push(mesh.material);return {curve,mesh};
}
const neuralWires=[];
function wire(points,color,radius){
 const w=roundedWire(points,color,radius);neuralWires.push(w);return w;
}
function addNode(key,label,center,dimensions,color){
 const group=new THREE.Group();group.position.copy(center);
 const box=new THREE.Mesh(new THREE.BoxGeometry(...dimensions),new THREE.MeshStandardMaterial({color:0x172f4a,metalness:.35,roughness:.38,transparent:true,opacity:.97}));
 group.add(box);
 const edge=new THREE.LineSegments(new THREE.EdgesGeometry(box.geometry),new THREE.LineBasicMaterial({color}));
 group.add(edge);
 const light=new THREE.Mesh(new THREE.BoxGeometry(dimensions[0]*.65,.002,dimensions[2]*.72),
  new THREE.MeshBasicMaterial({color,transparent:true,opacity:.9}));
 light.position.y=dimensions[1]/2+.001;group.add(light);
 const indicator=new THREE.Mesh(new THREE.SphereGeometry(.003,10,8),new THREE.MeshBasicMaterial({color:0x4dffb1}));
 indicator.position.set(dimensions[0]*.33,dimensions[1]*.55,dimensions[2]*.25);group.add(indicator);
 group.userData.synapseKey=key;group.traverse(o=>o.userData.synapseKey=key);anatomy.add(group);
 anatomyParts[key]={group,box,edge,light,indicator,color,label,position:center.clone()};
 return anatomyParts[key];
}
function findPartBounds(name){
 const part=activeParts().find(p=>p.visible&&p.name.toLowerCase().includes(name.toLowerCase()));
 return part?new THREE.Box3().setFromObject(part.root):null;
}
function initializeAnatomy(){
 anatomy.clear();neuralWires.length=0;Object.keys(anatomyParts).forEach(k=>delete anatomyParts[k]);
 // Locate internals from the actual procedural enclosure bounds, not fixed global coordinates.
 const electronic=findPartBounds('Electronics enclosure'),arm=findPartBounds('Arm mounting enclosure'),head=findPartBounds('Head enclosure');
 const full=new THREE.Box3();for(const part of activeParts().filter(p=>p.visible))full.expandByObject(part.root);
 const b=electronic||full,bc=b.getCenter(new THREE.Vector3()),size=b.getSize(new THREE.Vector3());
 const y0=b.min.y+size.y*.40;
 const width=Math.max(.015,Math.min(.044,size.x*.24)),depth=Math.max(.018,Math.min(.043,size.z*.35));
 const pi5=addNode('pi5','Pi 5 / motor planning',new THREE.Vector3(bc.x-width*.8,y0,bc.z),[width,.011,depth],0x3ebaff);
 const pi3=addNode('pi3','Pi 3B+ / face & I/O',new THREE.Vector3(bc.x+width*.8,y0+.023,bc.z),[width*.9,.011,depth*.85],0xffac64);
 const driver=addNode('driver','Motor driver',new THREE.Vector3(bc.x,b.min.y+size.y*.12,bc.z),[width*1.1,.011,depth*.72],0xffd16c);
 const armCenter=arm?arm.getCenter(new THREE.Vector3()):new THREE.Vector3(bc.x,b.max.y+.05,bc.z);
 const faceCenter=head?head.getCenter(new THREE.Vector3()):new THREE.Vector3(bc.x,armCenter.y+.10,bc.z);
 const motorTargets=motionParts.wheels.filter(w=>w.pivot?.isObject3D).map(w=>new THREE.Box3().setFromObject(w.pivot).getCenter(new THREE.Vector3()));
 const pt=v=>v.toArray();
 const lidarPart=activeParts().find(p=>p.visible&&/lidar|li.?dar/i.test(p.name));
 const lidarBounds=lidarPart?.root?.isObject3D?new THREE.Box3().setFromObject(lidarPart.root):null;
 const lidarTarget=lidarBounds&&!lidarBounds.isEmpty()?lidarBounds.getCenter(new THREE.Vector3()):
   new THREE.Vector3(faceCenter.x,faceCenter.y+.065,faceCenter.z);
 const lidarMarker=new THREE.Mesh(new THREE.TorusGeometry(.017,.0017,8,40),new THREE.MeshBasicMaterial({color:0xd7a45d,transparent:true,opacity:.85}));
 lidarMarker.position.copy(lidarTarget);lidarMarker.rotation.x=Math.PI/2;lidarMarker.userData.synapseKey='lidar';anatomy.add(lidarMarker);
 wire([pt(pi5.position),[bc.x,y0+.016,bc.z-depth*.30],[bc.x,Math.max(armCenter.y,faceCenter.y),bc.z-depth*.30],pt(lidarTarget)],0xc6a069,.002);
 wire([pt(pi5.position),[bc.x,y0+.017,bc.z+depth*.23],pt(pi3.position)],0xa98acb,.002);
 wire([pt(pi5.position),[bc.x,y0-.016,bc.z],pt(driver.position)],0x42c9ff,.0018);
 wire([pt(pi3.position),[bc.x+width*.9,armCenter.y,bc.z],[bc.x+width*.6,faceCenter.y,bc.z]],0xffa66a,.0018);
 for(const target of motorTargets){
  wire([pt(driver.position),[target.x,b.min.y-.018,bc.z],[target.x,target.y,target.z]],0x66d9ff,.0014);
 }
 for(const side of [-1,1]){
  const armPart=motionParts.arms.find(a=>(side===-1?/left/i:/right/i).test(a.name));
  if(armPart){
   const pos=new THREE.Box3().setFromObject(armPart.root).getCenter(new THREE.Vector3());
   wire([pt(pi5.position),[bc.x+side*width,armCenter.y,bc.z],pt(pos)],0x9d92ff,.0015);
  }
 }
 // Animated impulse particles follow each cable.
 for(const w of neuralWires){
  const dot=new THREE.Mesh(new THREE.SphereGeometry(.003,9,7),new THREE.MeshBasicMaterial({color:w.mesh.material.color}));
  anatomy.add(dot);w.dot=dot;
 }
 anatomy.visible=true;
}
function shellFocus(){
 // Store original material assignments and use temporary clones, never alter the CAD originals.
 for(const [mesh,original] of shellMaterials){mesh.material=original}
 shellMaterials.clear();
 for(const p of activeParts().filter(p=>p.visible&&p.custom&&p.procedural&&!p.procedural.type)){
  if(!/enclosure/i.test(p.name))continue;
  p.root.traverse(o=>{if(!o.isMesh)return;const original=o.material;
   shellMaterials.set(o,original);
   const mats=Array.isArray(original)?original:[original];
   const translucent=mats.map(m=>{const copy=m.clone();copy.transparent=true;copy.opacity=.16;copy.depthWrite=false;copy.side=THREE.DoubleSide;return copy});
   o.material=Array.isArray(original)?translucent:translucent[0];
  });
 }
}
function showAnatomy(key){
 activeCircuit=key;
 for(const [k,node] of Object.entries(anatomyParts)){
  const isRelevant=key==='cortex'||key==='basal'||key==='cerebellum'||key==='nigro'?k==='pi5':
    key==='expression'?k==='pi3':key==='spinal'?k==='driver':key==='sensory'?(k==='pi5'||k==='pi3'):true;
  const active=isRelevant;
  node.box.material.emissive.setHex(active?node.color:0x000000);
  node.box.material.emissiveIntensity=active?.55:0;
  node.group.scale.setScalar(active?1.16:1);
 }
 for(const w of neuralWires){
  const relevant=key==='expression'?w.mesh.material.color.getHex()===0xffa66a:
    key==='spinal'||key==='cortex'||key==='basal'||key==='cerebellum'||key==='nigro'?w.mesh.material.color.getHex()!==0xffa66a:true;
  w.mesh.material.opacity=relevant?.95:.16;
  if(w.dot)w.dot.visible=relevant;
 }
}
function markCircuit(key){
 const item=circuitData[key];if(!item)return;
 showAnatomy(key);
 document.querySelectorAll('#neuroSystems button').forEach(b=>b.classList.toggle('active',b.dataset.key===key));
 document.getElementById('neuroInfo').innerHTML=`<h3>${item.title}</h3><small>${item.hardware}</small><p>${item.description}</p>`;
}
function updateAnatomy(time){
 neuralTime=time*.001;
 for(let i=0;i<neuralWires.length;i++){
  const w=neuralWires[i],speed=window.synapseDamage?.size?.14:simMode==='pd'?.12:.30;
  const phase=(neuralTime*speed+i*.173)%1;
  if(w.dot)w.dot.position.copy(w.curve.getPoint(phase));
 }
 const node=anatomyParts.pi5;
 if(node){
  const diseased=simMode==='pd'||!!window.synapseDamage?.has('pi5');
  // Red diagnostic overlay represents impaired dopamine-dependent movement
  // regulation; it does NOT claim Parkinson's physically damages the Pi 5.
  node.indicator.material.color.setHex(diseased?0xff5b69:0x4dffb1);
  node.indicator.visible=!diseased||Math.sin(neuralTime*9)>-.3;
  node.box.material.color.setHex(diseased?0x572638:0x172f4a);
 }
}
function setupNeuro(){document.body.classList.add('presentation');const sys=document.getElementById('neuroSystems');for(const [key,item] of Object.entries(circuitData)){const b=document.createElement('button');b.dataset.key=key;b.textContent=item.title;b.onclick=()=>markCircuit(key);sys.appendChild(b)}
 const d=document.getElementById('dopamineButtons');for(const [key,item] of Object.entries(dopamineData)){const b=document.createElement('button');b.textContent=item.title;b.onclick=()=>{document.querySelectorAll('#dopamineButtons button').forEach(x=>x.classList.remove('active'));b.classList.add('active');document.getElementById('neuroInfo').innerHTML=`<h3>${item.title}</h3><p>${item.description}</p>`;showAnatomy(key==='nigro'?'cortex':'sensory')};d.appendChild(b)}
 document.getElementById('healthyMode').onclick=()=>setSimulationMode('healthy');document.getElementById('pdMode').onclick=()=>setSimulationMode('pd');
 document.getElementById('moveMilo').onclick=runSynapseDemo;document.getElementById('resetMilo').onclick=resetSim;
 document.getElementById('xrayShell').onchange=e=>{if(e.target.checked)shellFocus();else{for(const [mesh,original] of shellMaterials){mesh.material=original}shellMaterials.clear()}};
 markCircuit('cortex');setSimulationMode('healthy');
}
function setSimulationMode(mode){simMode=mode;resetSim();document.getElementById('healthyMode').classList.toggle('active',mode==='healthy');document.getElementById('pdMode').classList.toggle('active',mode==='pd');showAnatomy(activeCircuit||'cortex');document.getElementById('simInfo').textContent=mode==='healthy'?'Healthy: coordinated movement begins promptly and proceeds smoothly.':'Parkinson’s: delayed initiation and slower movement illustrate bradykinesia. This is an educational analogy, not a patient-specific prediction.'}
let moveGroup=new THREE.Group();scene.add(moveGroup);
// Presentation-friendly, self-contained retrieval scene. All distances are scaled
// from the imported robot assembly; no changes are made to its source geometry.
let retrieval=null, retrievalPaused=false, retrievalElapsed=0, retrievalPrevious=0;
const clamp01=x=>Math.max(0,Math.min(1,x));
const smooth=x=>{x=clamp01(x);return x*x*(3-2*x)};
// A* grid navigation: regenerated obstacles and route for every demo run.
function routeAStar(start,end,blocks,n=25){
 const key=(x,z)=>x+','+z,open=[start],cost=new Map([[key(...start),0]]),came=new Map(),closed=new Set();
 const heuristic=p=>Math.abs(p[0]-end[0])+Math.abs(p[1]-end[1]);
 while(open.length){open.sort((a,b)=>(cost.get(key(...a))+heuristic(a))-(cost.get(key(...b))+heuristic(b)));const p=open.shift(),k=key(...p);if(closed.has(k))continue;closed.add(k);
  if(k===key(...end)){const result=[p];let c=k;while(came.has(c)){const prev=came.get(c);result.unshift(prev);c=key(...prev)}return result}
  for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){const q=[p[0]+dx,p[1]+dz],qk=key(...q);if(q[0]<0||q[0]>=n||q[1]<0||q[1]>=n||blocks.has(qk))continue;const v=cost.get(k)+1;if(v<(cost.get(qk)??Infinity)){cost.set(qk,v);came.set(qk,p);open.push(q)}}
 }return null;
}
function prepareRetrieval(){
 if(retrieval)return;
 moveGroup.updateMatrixWorld(true);
 const bb=new THREE.Box3().setFromObject(moveGroup),size=bb.getSize(new THREE.Vector3());
 const unit=Math.max(size.x,size.z,.22),floor=bb.min.y;
 const material=(color,metalness=.15)=>new THREE.MeshStandardMaterial({color,metalness,roughness:.52});
 const dark=material(0x27313e,.35),trim=material(0xd0a15d,.5),glass=new THREE.MeshStandardMaterial({color:0x65a9c8,transparent:true,opacity:.22,side:THREE.DoubleSide});
 function cube(parent,w,h,d,x,y,z,mat){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);parent.add(m);return m}
 const printer=new THREE.Group();scene.add(printer);
 const pw=unit*.95,ph=Math.max(size.y*.95,unit*.8),pd=unit*.75;
 // The printer is at the far end of the room; Milo starts on the opposite side.
 const printerZ=-unit*3.35;
 printer.position.set(0,floor,printerZ);
 cube(printer,pw,.055*unit,pd,0,.025*unit,0,dark);
 for(const x of [-pw*.47,pw*.47])for(const z of [-pd*.46,pd*.46])cube(printer,.035*unit,ph,.035*unit,x,ph/2,z,dark);
 cube(printer,pw,.065*unit,pd,0,ph,0,dark);
 cube(printer,pw*.85,.022*unit,pd*.82,0,ph*.45,0,trim);
 cube(printer,pw*.8,ph*.48,.009*unit,0,ph*.72,-pd*.45,glass);
 const plate=new THREE.Group();scene.add(plate);
 cube(plate,pw*.72,.018*unit,pd*.66,0,0,0,material(0xb8c4d0,.75));
 cube(plate,pw*.20,.085*unit,pd*.20,0,.05*unit,0,material(0xe9a65b));
 const plateStart=new THREE.Vector3(0,floor+ph*.48,printerZ+pd*.06);plate.position.copy(plateStart);
 const floorMat=new THREE.MeshStandardMaterial({color:0x23303b,transparent:true,opacity:.35});
 cube(scene,unit*10,.012*unit,unit*11,0,floor-.035*unit,0,floorMat);
 const obstacles=new THREE.Group();scene.add(obstacles);
 const routeLine=new THREE.Group();scene.add(routeLine);
 retrieval={printer,plate,plateStart,unit,floor,obstacles,routeLine,start:new THREE.Vector3(0,0,unit*3.6),pickup:new THREE.Vector3(0,0,printerZ+unit*1.15),drop:new THREE.Vector3(unit*2.6,0,unit*2.7),armStarts:motionParts.arms.map(a=>a.root.position.clone()),armCarry:null,lastPosition:null,plateAttached:false,alignmentHold:0,actualPose:null};
 // Wide view ensures the full room and planned route are visible.
 const center=new THREE.Vector3(0,floor+unit*.2,0);
 controls.target.copy(center);camera.position.copy(center).add(new THREE.Vector3(1,1.05,1.1).normalize().multiplyScalar(unit*11));controls.update();
}
function generateRetrievalCourse(){
 const r=retrieval,u=r.unit,n=25,step=u*.38,center=12;
 r.obstacles.clear();r.routeLine.clear();
 const cell=p=>[Math.round(p.x/step)+center,Math.round(p.z/step)+center];
 const point=c=>new THREE.Vector3((c[0]-center)*step,0,(c[1]-center)*step);
 const start=cell(r.start),goal=cell(r.pickup),drop=cell(r.drop);
 const reserved=[start,goal,drop];
 // Fixed test environment: identical obstacles and A* routes for every run.
 // Only the simulated damage state changes between healthy and damaged trials.
 const fixedLayout=[
  [5,5,2,2],[9,7,2,1],[14,5,2,2],[18,9,2,2],
  [5,13,2,2],[10,16,2,2],[16,15,2,2],[20,18,2,2],
  [7,20,2,1],[13,21,2,1],[20,4,1,2]
 ];
 const blocks=new Set(),boxes=[];
 for(const [x,z,width,depth] of fixedLayout){
  const occupied=[];
  for(let dx=0;dx<width;dx++)for(let dz=0;dz<depth;dz++)occupied.push([x+dx,z+dz]);
  if(occupied.some(c=>reserved.some(q=>Math.abs(c[0]-q[0])<3&&Math.abs(c[1]-q[1])<3)))continue;
  boxes.push({x,z,width,depth});
  for(const c of occupied)for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)blocks.add((c[0]+dx)+','+(c[1]+dz));
 }
 let first=routeAStar(start,goal,blocks,n),second=routeAStar(goal,drop,blocks,n);
 if(!first||!second)throw new Error('Fixed retrieval course has no valid A* route');
 const obstacleMat=new THREE.MeshStandardMaterial({color:0x657588,roughness:.85});
 for(const b of boxes){const mesh=new THREE.Mesh(new THREE.BoxGeometry(b.width*step*.85,u*(.4+((b.x+b.z)%4)*.12),b.depth*step*.85),obstacleMat);mesh.position.set((b.x+(b.width-1)/2-center)*step,r.floor+mesh.geometry.parameters.height/2,(b.z+(b.depth-1)/2-center)*step);r.obstacles.add(mesh)}
 const simplify=path=>path.filter((p,i)=>i===0||i===path.length-1||!((path[i-1][0]===p[0]&&p[0]===path[i+1][0])||(path[i-1][1]===p[1]&&p[1]===path[i+1][1]))).map(point);
 r.toPickup=softenRoute(simplify(first),step*.42);r.toDrop=softenRoute(simplify(second),step*.42);
 // Draw the route as an amber floor-level line; update on every restart.
 const lineMat=new THREE.LineBasicMaterial({color:0xffc66b,transparent:true,opacity:.9});
 for(const path of [r.toPickup,r.toDrop]){
  const points=path.map(p=>new THREE.Vector3(p.x,r.floor+.015*u,p.z));
  const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),lineMat);r.routeLine.add(line);
 }
 r.pickupTravel=pathLength(r.toPickup);r.deliveryTravel=pathLength(r.toDrop);
}
// Round grid corners without changing A* obstacle clearance. Curves remain
// close to the original collision-checked polyline (max offset ~0.12 cell).
function softenRoute(path, radius){
 if(path.length<3)return path;
 const result=[path[0].clone()];
 for(let i=1;i<path.length-1;i++){
  const prev=path[i-1],corner=path[i],next=path[i+1];
  const incoming=corner.clone().sub(prev),outgoing=next.clone().sub(corner);
  const a=incoming.length(),b=outgoing.length();
  if(a<1e-6||b<1e-6)continue;
  incoming.normalize();outgoing.normalize();
  if(incoming.dot(outgoing)>.995){result.push(corner.clone());continue}
  const cut=Math.min(radius,a*.32,b*.32);
  const before=corner.clone().addScaledVector(incoming,-cut);
  const after=corner.clone().addScaledVector(outgoing,cut);
  result.push(before);
  // Sample a quadratic Bezier; the rendered route and driven route match.
  for(let k=1;k<=8;k++){
   const t=k/8;
   result.push(before.clone().multiplyScalar((1-t)*(1-t))
    .addScaledVector(corner,2*(1-t)*t)
    .addScaledVector(after,t*t));
  }
 }
 result.push(path[path.length-1].clone());
 return result;
}
function pathLength(path){let d=0;for(let i=1;i<path.length;i++)d+=path[i].distanceTo(path[i-1]);return d}
function samplePath(path,fraction){
 const total=pathLength(path),target=total*smooth(fraction);
 const at=distance=>{
  let remaining=Math.max(0,Math.min(total,distance));
  for(let i=1;i<path.length;i++){
   const a=path[i-1],b=path[i],len=a.distanceTo(b);
   if(remaining<=len)return a.clone().lerp(b,len?remaining/len:0);
   remaining-=len;
  }
  return path[path.length-1].clone();
 };
 const pos=at(target);
 // Look ahead and behind on the curved route so heading rotates gradually.
 const delta=Math.min(total*.02,Math.max(total*.002,.025));
 const tangent=at(Math.min(total,target+delta)).sub(at(Math.max(0,target-delta)));
 return {pos,heading:Math.atan2(-tangent.x,-tangent.z)};
}
function resetSim(){
 simRunning=false;simStart=null;lastMotionTime=0;retrievalElapsed=0;retrievalPrevious=0;retrievalPaused=false;
 moveGroup.position.set(0,0,0);moveGroup.rotation.y=0;
 for(const w of motionParts.wheels)w.pivot.rotation.z=w.initial;
 for(const a of motionParts.arms){a.root.quaternion.copy(a.initial);if(retrieval){const i=motionParts.arms.indexOf(a);a.root.position.copy(retrieval.armStarts[i]);}}
 if(retrieval){retrieval.armCarry=null;retrieval.plate.position.copy(retrieval.plateStart);retrieval.plate.rotation.set(0,0,0);retrieval.printer.visible=false;retrieval.plate.visible=false;retrieval.obstacles.visible=false;retrieval.routeLine.visible=false;retrieval.lastPosition=null;retrieval.plateAttached=false;retrieval.alignmentHold=0;retrieval.actualPose=null;}
 document.getElementById('moveMilo').disabled=false;
 const panel=document.getElementById('retrievalPanel');if(panel){panel.hidden=true;panel.querySelector('#retrievalPause').textContent='PAUSE';}
}
function retrievalStage(t){return t<8?'NAVIGATING A* ROUTE':t<10?'ALIGNING LIFT ARMS':t<12?'LIFTING BUILD PLATE':t<15?'BACKING CLEAR OF PRINTER':t<25?'DELIVERING PRINT':'TASK COMPLETE'}
function updateNeuro(){
 requestAnimationFrame(updateNeuro);updateAnatomy(performance.now());
 if(window.courseState?.active||!simRunning||!retrieval)return;
 const now=performance.now(),dt=Math.min(.05,(now-retrievalPrevious)/1000||0);retrievalPrevious=now;
 if(!retrievalPaused)retrievalElapsed+=dt*(simMode==='pd'?.57:1)*(window.synapseDamage.has('pi5')?.55:1);
 let t=retrievalElapsed;const r=retrieval,u=r.unit,faults=window.synapseDamage;
 // Never advance to lifting until the REAL robot reaches the printer.
 // The planned route may already be complete while communications are lagging.
 if(t>=9.65&&!r.plateAttached){
  const actual=r.actualPose||r.start;
  const near=actual.distanceTo(r.pickup)<u*.36;
  if(!near){retrievalElapsed=9.65;t=9.65;}
  else {r.alignmentHold+=dt;if(r.alignmentHold<.45){retrievalElapsed=9.85;t=9.85;}}
 }

 const lift=smooth((t-10)/2),retreat=smooth((t-12)/3);
 const linkFault=faults.has('links');
 let pose;
 if(t<8)pose=samplePath(r.toPickup,t/8);
 else if(t<15){pose={pos:r.pickup.clone(),heading:samplePath(r.toPickup,1).heading};if(t>=12){const forward=new THREE.Vector3(-Math.sin(pose.heading),0,-Math.cos(pose.heading));pose.pos.addScaledVector(forward,-retreat*u*.85)}}
 else pose=samplePath(r.toDrop,(t-15)/10);
 // The model's native front points opposite the original movement test: rotate 180 degrees.
 const correction=Math.PI;
 // Controller's commanded pose and the robot's measured/actual pose are distinct.
 // A damaged communications pathway delays execution; it never scales world coordinates.
 if(!r.actualPose)r.actualPose=r.start.clone();
 const maxTravel=u*(linkFault?.42:4.5)*dt;
 const displacement=pose.pos.clone().sub(r.actualPose);
 if(displacement.length()>maxTravel&&maxTravel>0)displacement.setLength(maxTravel);
 r.actualPose.add(displacement);
 // Broken LiDAR produces sustained spatial mislocalization and actual wandering.
 // The robot leaves the amber A* line, loops, reverses and misses its target.
 if(faults.has('lidar')){
  r.lidarClock=(r.lidarClock||0)+dt;
  const cycle=r.lidarClock%12;
  const angle=r.lidarClock*.75+Math.sin(r.lidarClock*.4)*1.3;
  const speed=u*(cycle<5?1.15:cycle<8?.75:.55);
  const reverse=cycle>=5&&cycle<8?-1:1;
  r.actualPose.x+=Math.cos(angle)*speed*dt*reverse;
  r.actualPose.z+=Math.sin(angle)*speed*dt*reverse;
  if(cycle<5){
   const away=r.actualPose.clone().sub(r.pickup).setY(0);
   if(away.lengthSq()>.001)r.actualPose.addScaledVector(away.normalize(),u*.5*dt);
  }
 }

 moveGroup.position.copy(r.actualPose);
 moveGroup.rotation.y=pose.heading+correction;
 if(faults.has('lidar'))moveGroup.rotation.y+=Math.sin((r.lidarClock||0)*1.4)*.75;
 if(faults.has('pi5'))moveGroup.rotation.y+=Math.sin(t*4)*.055;
 if(linkFault)moveGroup.position.x+=Math.sin(t*9)*u*.012;
 if(r.lastPosition&&!retrievalPaused){const dist=moveGroup.position.distanceTo(r.lastPosition);for(const w of motionParts.wheels){const side=/left/i.test(w.name)?-1:1;w.pivot.rotation.z+=side*dist/(.097/2)}}
 r.lastPosition=moveGroup.position.clone();
 // Pivot each arm about its shoulder hinge instead of translating it upward.
 // The arm geometry hangs down in its rest pose; negative X rotation swings
 // its lower end forward (+Z) into a horizontal build-plate carrying pose.
 const effectiveLift=lift*(faults.has('driver')?.15:1);
 const carryAngle=-Math.PI*.47;
 for(let i=0;i<motionParts.arms.length;i++){
  const arm=motionParts.arms[i];
  arm.root.position.copy(r.armStarts[i]); // fixed shoulder pivot
  const wobble=faults.has('pi3')?Math.sin(t*12+i)*.10:0;
  arm.root.quaternion.copy(arm.initial).multiply(
   new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),carryAngle*effectiveLift+wobble)
  );
 }
 // Determine the support surface from the actual two arms in robot-local space.
 // The plate is in front of the robot (native model front = local +Z after
 // the 180-degree heading correction), rather than embedded at its origin.
 // Track the support position at the forward ends of the rotated arms.
 // This also gives future left/right arm faults a physical effect on the plate.
 moveGroup.updateMatrixWorld(true);
 const armBoxes=motionParts.arms.map(a=>new THREE.Box3().setFromObject(a.root));
 const localArmBoxes=armBoxes.map(b=>{
  const corners=[];for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z])corners.push(moveGroup.worldToLocal(new THREE.Vector3(x,y,z)));
  return new THREE.Box3().setFromPoints(corners);
 });
 const armFront=localArmBoxes.length?Math.max(...localArmBoxes.map(b=>b.max.z)):u*.4;
 const supportHeight=localArmBoxes.length?Math.min(...localArmBoxes.map(b=>b.max.y)):u*.3;
 r.armCarry=new THREE.Vector3(0,supportHeight+u*.025,Math.max(u*.55,armFront-u*.14));
 // Keep the plate stationary on the printer until the arms begin lifting.
 // Then carry it using a fixed robot-local transform, so it rotates and
 // translates with Milo without drifting inside the chassis.
 if(t<10){r.plate.position.copy(r.plateStart)}
 else if(t<12){
  r.plateAttached=true;
  const carryWorld=moveGroup.localToWorld(r.armCarry.clone());
  r.plate.position.copy(r.plateStart).lerp(carryWorld,effectiveLift);
 }else if(r.plateAttached){
  r.plate.position.copy(moveGroup.localToWorld(r.armCarry.clone()));
 }else r.plate.position.copy(r.plateStart);
 r.plate.rotation.y=t>=10?moveGroup.rotation.y:0;
 if(faults.has('links'))r.plate.rotation.z=Math.sin(t*11)*.025;
 const stage=retrievalStage(t),stageEl=document.getElementById('retrievalStage');if(stageEl&&stageEl.textContent!==stage)stageEl.textContent=faults.has('lidar')&&t<10?'LIDAR FAULT — LOST / WANDERING':stage;
 const progress=document.getElementById('retrievalProgress');if(progress)progress.style.width=(clamp01(t/25)*100)+'%';
 if(t>=25){simRunning=false;document.getElementById('moveMilo').disabled=false;document.getElementById('retrievalPause').disabled=true;synapseToast('BUILD PLATE RETRIEVAL COMPLETE')}
}
updateNeuro();
async function autoLoadAssembly(){setLoading(78,'Connecting internal systems…');
 const data=await(await fetch('./assembly.json')).json();
 for(const item of data.remaining.filter(x=>x.custom&&x.asset)){
  if(importedAssets.has(item.asset))continue;
  const r=await fetch('./imports/'+encodeURIComponent(item.asset));if(!r.ok)throw Error('Missing '+item.asset);importedAssets.set(item.asset,await r.arrayBuffer());
 }
 await restoreManifest(data);
 // Put visible assembly roots under one movable group for the movement demonstration.
 for(const p of activeParts()){if(p.visible){scene.remove(p.root);moveGroup.add(p.root)}}
 // Collect only the four named wheels and the two procedural arms.
 motionParts.wheels.length=0;motionParts.arms.length=0;
 for(const part of activeParts().filter(x=>x.visible)){
  if(/^(left|right) (front|rear) wheel$/i.test(part.name)){
   const pivot=part.root.children.find(o=>o.isMesh)||part.root;
   motionParts.wheels.push({name:part.name,pivot,initial:pivot.rotation.z});
  }else if(/^(left|right) arm$/i.test(part.name)){
   motionParts.arms.push({name:part.name,root:part.root,initial:part.root.quaternion.clone()});
  }
 }
 moveGroup.add(anatomy);moveGroup.add(markers);initializeAnatomy();shellFocus();markers.position.set(0,0,0);frame();setSelected(null);setupNeuro();setupSynapse();
 $('status').textContent='Your Milo assembly loaded · '+data.remaining.length+' visible components';setLoading(100,'All systems ready');finishLoading();
}
async function init(){setLoading(5,'Loading Milo geometry…');const filenames=await (await fetch('./manifest.json')).json();let failures=[];await Promise.all(filenames.map(async(file,i)=>{try{const gltf=await loader.loadAsync('./models/'+encodeURIComponent(file));const root=gltf.scene;root.name=clean(file);scene.add(root);const p={name:clean(file),file,root,visible:true,index:i,original:{position:root.position.toArray(),rotation:root.quaternion.toArray(),scale:root.scale.toArray()}};root.traverse(o=>o.userData.part=p);parts.push(p)}catch(err){failures.push(file);console.error('Failed',file,err)}$('status').textContent=`Loaded ${parts.length+failures.length} / ${filenames.length}`}));setLoading(62,'Geometry ready');parts.sort((a,b)=>a.index-b.index);updateCount();renderList();frame();$('status').textContent=failures.length?`${parts.length} loaded · ${failures.length} failed`:`${parts.length} components ready`;if(failures.length)alert('Some GLB files could not load:\n'+failures.join('\n'))}init().then(autoLoadAssembly).catch(err=>{setLoading(100,'Load failed: '+err.message);$('status').textContent='Loading error';console.error(err);alert('Could not load models. Start the local server described in README.txt.\n'+err.message)});


// ---- MILO: SYNAPSE | interactive neurological systems laboratory ----
const synapseSystems={
 pi5:{name:'Motor Command Core',hardware:'Raspberry Pi 5',icon:'◈',analogy:'Motor cortex, basal ganglia and cerebellar coordination.',normal:'Plans movement, selects actions and corrects navigation using sensor feedback.',damage:'Commands are delayed and weakened. Milo moves sluggishly and loses coordination.',circuit:'cortex'},
 pi3:{name:'Vital I/O Core',hardware:'Raspberry Pi 3B+',icon:'⌁',analogy:'Brainstem-style supporting functions and sensory / expression pathways.',normal:'Coordinates Milo’s face display, sound, lighting and time-of-flight sensors.',damage:'Face and indicator signals flicker while arm movements become erratic.',circuit:'expression'},
 lidar:{name:'Environmental Vision',hardware:'LiDAR sensor / head housing',icon:'◎',analogy:'Visual and spatial sensory processing.',normal:'Scans surroundings and provides information used for navigation and obstacle awareness.',damage:'Spatial feedback becomes unreliable; Milo hesitates and wanders off heading.',circuit:'sensory'},
 driver:{name:'Motor Output',hardware:'Motor controller + mecanum wheels',icon:'⚙',analogy:'Spinal motor pathways, motor neurons and muscle activation.',normal:'Receives motor commands and drives all four mecanum wheels.',damage:'Movement becomes weak and inconsistent despite intact planning.',circuit:'spinal'},
 links:{name:'Neural Pathways',hardware:'Communication wiring',icon:'⌁',analogy:'Signal pathways connecting the brain, senses and motor system.',normal:'Carries command and sensor information between Milo’s internal modules.',damage:'Signal pulses become irregular and motor output develops intermittent jitter.',circuit:'basal'}
};
window.synapseDamage=new Set();
let synapseSelected=null,synapseReady=false,synapseToastTimer=null;
let atlasVisible=false;
const courseEnabled=new URLSearchParams(location.search).get("game")==="1";
function setLoading(progress,message){
 const bar=document.getElementById('loadingBar'),text=document.getElementById('loadingText');
 if(bar)bar.style.width=Math.max(0,Math.min(100,progress))+'%';
 if(text)text.textContent=message;
}
function finishLoading(){
 document.getElementById('modelLoading')?.classList.add('finished');
 document.getElementById('labStatus').textContent='NEURAL SYSTEMS ONLINE';
}
function synapseToast(message){
 const toast=document.getElementById('toast');toast.textContent=message;toast.classList.add('visible');
 clearTimeout(synapseToastTimer);synapseToastTimer=setTimeout(()=>toast.classList.remove('visible'),2600);
}
function refreshHealth(){
 const count=5-window.synapseDamage.size;
 document.getElementById('healthCount').textContent=count+' / 5 SYSTEMS ONLINE';
 document.getElementById('labStatus').textContent=count===5?'ALL SYSTEMS NOMINAL':count+' SYSTEMS OPERATIONAL';
 document.querySelector('.status-dot').style.background=count===5?'#9fba8e':'#ef8b7d';
 const banner=document.getElementById('damageBanner');
 banner.hidden=count===5;
 if(count<5)banner.textContent=`⚠ ${5-count} NEURAL SYSTEM${5-count===1?'':'S'} DAMAGED · ${[...window.synapseDamage].map(k=>synapseSystems[k]?.name||k).join(' / ')}`;
 updateAtlasStates();
 for(const [key,node] of Object.entries(anatomyParts)){
  const bad=window.synapseDamage.has(key);
  node.indicator.material.color.setHex(bad?0xff534e:0x8fc48a);
  if(bad){node.box.material.color.setHex(0x572629);node.edge.material.color.setHex(0xff695e)}
  else{node.box.material.color.setHex(0x242b2b);node.edge.material.color.setHex(node.color)}
 }
 // damaged cables change to a disrupted red signal and intermittent blinking
 for(const w of neuralWires){
  if(!w.originalColor)w.originalColor=w.mesh.material.color.clone();
  const bad=window.synapseDamage.has('links');
  w.mesh.material.color.copy(bad?new THREE.Color(0xee6859):w.originalColor);
  if(w.dot)w.dot.material.color.copy(w.mesh.material.color);
 }
}
function showDiagnostic(key){
 if(!synapseSystems[key])return;
 synapseSelected=key;
 const sys=synapseSystems[key],damaged=window.synapseDamage.has(key);
 document.getElementById('diagIndex').textContent=String(Object.keys(synapseSystems).indexOf(key)+1).padStart(2,'0');
 document.getElementById('diagIcon').textContent=sys.icon;
 document.getElementById('diagTitle').textContent=sys.name;
 document.getElementById('diagSubtitle').textContent=sys.hardware;
 document.getElementById('diagAnalogy').textContent=sys.analogy;
 document.getElementById('diagNormal').textContent=sys.normal;
 document.getElementById('diagDamage').textContent=sys.damage;
 document.getElementById('diagState').textContent=damaged?'DISRUPTED':'FUNCTIONAL';
 document.querySelector('.diag-state').classList.toggle('damaged',damaged);
 document.getElementById('damageButton').disabled=damaged;
 document.getElementById('repairButton').disabled=!damaged;
 document.getElementById('diagnostic').classList.toggle('is-hidden',atlasVisible);
 document.getElementById('libraryPanel').classList.add('is-hidden');
 if(!atlasVisible)document.querySelectorAll('.synapse-dock button').forEach(b=>b.classList.toggle('active',b.dataset.action==='inspect'));
 markCircuit(sys.circuit);
 // Highlight the selected internal node and the closest physical housing.
 showAnatomy(sys.circuit);
 for(const [k,node] of Object.entries(anatomyParts)){
  const on=(key==='pi5'&&k==='pi5')||(key==='pi3'&&k==='pi3')||(key==='driver'&&k==='driver')||(key==='lidar'&&k==='pi5')||key==='links';
  node.box.material.emissive.setHex(on?0xd7a45d:0x000000);
  node.box.material.emissiveIntensity=on?.75:0;
  node.group.scale.setScalar(on?1.25:1);
 }
 const callout=document.getElementById('callout');
 document.getElementById('calloutText').textContent=sys.name.toUpperCase();
 callout.hidden=atlasVisible;
 refreshHealth();
}
function synapseDamageAction(damage){
 if(!synapseSelected)return;
 if(damage)window.synapseDamage.add(synapseSelected);else window.synapseDamage.delete(synapseSelected);
 refreshHealth();showDiagnostic(synapseSelected);
 synapseToast(damage?'SYSTEM DISRUPTED — '+synapseSystems[synapseSelected].name:'SYSTEM RESTORED');
}
function repairAll(){
 window.synapseDamage.clear();resetSim();refreshHealth();
 if(synapseSelected)showDiagnostic(synapseSelected);
 synapseToast('ALL NEURAL SYSTEMS RESTORED');
}
function runSynapseDemo(){
 if(window.courseState?.active)stopCourse();
 resetSim();prepareRetrieval();generateRetrievalCourse();
 retrieval.printer.visible=true;retrieval.plate.visible=true;retrieval.obstacles.visible=true;retrieval.routeLine.visible=true;
 moveGroup.position.copy(retrieval.start);moveGroup.rotation.y=Math.PI;
 simRunning=true;simStart=performance.now();retrievalPrevious=performance.now();
 const panel=document.getElementById('retrievalPanel');panel.hidden=false;
 document.getElementById('retrievalPause').disabled=false;
 document.getElementById('retrievalStage').textContent='APPROACHING PRINTER';
 document.getElementById('retrievalProgress').style.width='0%';
 document.getElementById('moveMilo').disabled=true;
 synapseToast(window.synapseDamage.size?'RETRIEVAL WITH '+window.synapseDamage.size+' SYSTEM FAULT(S)':'BUILD PLATE RETRIEVAL STARTED');
}
function openSynapseLibrary(mode){
 const panel=document.getElementById('libraryPanel'),content=document.getElementById('libraryContent');
 document.getElementById('diagnostic').classList.add('is-hidden');
 panel.classList.remove('is-hidden');
 document.getElementById('libraryEyebrow').textContent=mode==='about'?'ABOUT THE EXPERIMENT':'SELECT A NEURAL SYSTEM';
 content.replaceChildren();
 if(mode==='about'){
  const p=document.createElement('p');p.style.cssText='color:#c6beb3;font-size:12px;line-height:1.8';
  p.textContent='MILO: Synapse is a creative, interactive nervous-system analogy built around the real Milo robot. Click components to inspect their neurological equivalents, simulate a failure, and run the movement test to observe symptoms. The systems are illustrative, not anatomically or clinically exact.';
  content.append(p);
  const p2=document.createElement('p');p2.style.cssText=p.style.cssText;
  p2.textContent='3D assembly: Milo Studio v7. Wheel models: Kinisi Mecanum Wheels (CC BY-NC 4.0), credited in README.';
  content.append(p2);
 }else{
  for(const [key,sys] of Object.entries(synapseSystems)){
   const b=document.createElement('button');b.className='library-entry';
   const label=document.createElement('span');label.textContent=sys.icon+'  '+sys.name;
   const state=document.createElement('span');state.className=window.synapseDamage.has(key)?'bad':'good';
   state.textContent=window.synapseDamage.has(key)?'FAULT':'ONLINE';
   b.append(label,state);b.onclick=()=>showDiagnostic(key);content.append(b);
  }
 }
}
// Screenshot-friendly system atlas: five independent floating cards and projected leader lines.
const atlasOrder=['lidar','pi5','pi3','links','driver'];
function initializeAtlas(){
 const host=document.getElementById('atlasCards');
 host.replaceChildren();
 for(const [index,key] of atlasOrder.entries()){
  const sys=synapseSystems[key];
  const card=document.createElement('section');
  card.className='atlas-card';card.dataset.key=key;
  card.style.setProperty('--atlas-index',index);
  const title=document.createElement('div');title.className='atlas-card-title';
  const symbol=document.createElement('span');symbol.textContent=sys.icon;
  const name=document.createElement('strong');name.textContent=sys.name;
  const state=document.createElement('span');state.className='atlas-state';state.textContent='ONLINE';
  title.append(symbol,name,state);
  const hardware=document.createElement('small');hardware.textContent=sys.hardware;
  const analogy=document.createElement('p');analogy.textContent=sys.analogy;
  const impact=document.createElement('p');impact.className='atlas-impact';impact.textContent='Damage: '+sys.damage;
  const actions=document.createElement('div');actions.className='atlas-actions';
  const damage=document.createElement('button');damage.textContent='Simulate damage';damage.className='atlas-damage';
  const repair=document.createElement('button');repair.textContent='Repair';repair.className='atlas-repair';
  damage.onclick=()=>{synapseSelected=key;synapseDamageAction(true)};
  repair.onclick=()=>{synapseSelected=key;synapseDamageAction(false)};
  actions.append(damage,repair);
  card.append(title,hardware,analogy,impact,actions);host.append(card);
 }
 updateAtlasStates();
}
function updateAtlasStates(){
 for(const card of document.querySelectorAll('.atlas-card')){
  const damaged=window.synapseDamage.has(card.dataset.key);
  card.classList.toggle('is-damaged',damaged);
  card.querySelector('.atlas-state').textContent=damaged?'DAMAGED':'ONLINE';
  card.querySelector('.atlas-damage').disabled=damaged;
  card.querySelector('.atlas-repair').disabled=!damaged;
 }
}
function setAtlasVisible(visible){
 atlasVisible=visible;
 document.getElementById('systemAtlas').hidden=!visible;
 document.getElementById('diagnostic').classList.add('is-hidden');
 document.getElementById('libraryPanel').classList.add('is-hidden');
 document.getElementById('callout').hidden=true;
 document.getElementById('hint').hidden=visible;
 document.querySelectorAll('.synapse-dock button').forEach(b=>b.classList.toggle('active',b.dataset.action===(visible?'systems':'inspect')));
 if(visible){
  // Show the actual Pi boards and internal connections in the overview.
  const toggle=document.getElementById('xrayShell');
  if(!toggle.checked){toggle.checked=true;toggle.dispatchEvent(new Event('change'))}
  for(const node of Object.values(anatomyParts))node.group.scale.setScalar(1.12);
  for(const wire of neuralWires){wire.mesh.material.opacity=.95;if(wire.dot)wire.dot.visible=true}
  refreshHealth();updateAtlasLines();
 }
}
function atlasTarget(key){
 if(key==='lidar')return anatomy.children.find(o=>o.userData?.synapseKey==='lidar') || activeParts().find(p=>p.visible&&/lidar/i.test(p.name))?.root;
 if(key==='links')return neuralWires[Math.floor(neuralWires.length/2)]?.mesh||anatomyParts.pi5?.group;
 return anatomyParts[key]?.group;
}
function updateAtlasLines(){
 const svg=document.getElementById('atlasLines');
 const stage=document.querySelector('.synapse-stage').getBoundingClientRect();
 svg.setAttribute('viewBox',`0 0 ${stage.width} ${stage.height}`);
 svg.replaceChildren();
 for(const card of document.querySelectorAll('.atlas-card')){
  const target=atlasTarget(card.dataset.key);
  if(!target)continue;
  const world=new THREE.Vector3();target.getWorldPosition(world);world.project(camera);
  if(world.z>1||world.z< -1)continue;
  const tx=(world.x*.5+.5)*stage.width,ty=(-world.y*.5+.5)*stage.height;
  const r=card.getBoundingClientRect(),isLeft=r.left+r.width/2<stage.left+stage.width/2;
  const sx=(isLeft?r.right:r.left)-stage.left,sy=(r.top+r.height*.5)-stage.top;
  const elbow=sx+(isLeft?28:-28);
  const damaged=window.synapseDamage.has(card.dataset.key);
  const color=damaged?'#ff665b':'#c8a16c';
  const line=document.createElementNS('http://www.w3.org/2000/svg','polyline');
  line.setAttribute('points',`${sx},${sy} ${elbow},${sy} ${tx},${ty}`);
  line.setAttribute('fill','none');line.setAttribute('stroke',color);line.setAttribute('stroke-width',damaged?'2.5':'1.4');line.setAttribute('opacity','.88');
  svg.append(line);
  const dot=document.createElementNS('http://www.w3.org/2000/svg','circle');
  dot.setAttribute('cx',tx);dot.setAttribute('cy',ty);dot.setAttribute('r',damaged?'7':'5');
  dot.setAttribute('fill',color);dot.setAttribute('stroke','#151515');dot.setAttribute('stroke-width','2');svg.append(dot);
 }
}
function setupSynapse(){
 if(synapseReady)return;synapseReady=true;
 document.querySelector('[data-action=course]').hidden=!courseEnabled;
 document.querySelector('[data-action=about]').hidden=!courseEnabled;
 document.querySelector('[data-action=xray]').hidden=!courseEnabled;
 initializeAtlas();
 document.getElementById('cameraReset').onclick=()=>{if(window.courseState?.active)stopCourse();frame()};
 document.getElementById('diagClose').onclick=()=>{document.getElementById('diagnostic').classList.add('is-hidden');document.getElementById('callout').hidden=true};
 document.getElementById('libraryClose').onclick=()=>document.getElementById('libraryPanel').classList.add('is-hidden');
 document.getElementById('damageButton').onclick=()=>synapseDamageAction(true);
 document.getElementById('repairButton').onclick=()=>synapseDamageAction(false);
 document.getElementById('testSelected').onclick=runSynapseDemo;
 document.getElementById('retrievalPause').onclick=()=>{retrievalPaused=!retrievalPaused;document.getElementById('retrievalPause').textContent=retrievalPaused?'RESUME':'PAUSE';};
 document.getElementById('retrievalRestart').onclick=runSynapseDemo;
 document.getElementById('retrievalExit').onclick=resetSim;
 document.querySelectorAll('.synapse-dock button').forEach(b=>b.onclick=()=>{
  const action=b.dataset.action;
  if(window.courseState?.active&&action!=='course')stopCourse();
  if(action!=='systems')setAtlasVisible(false);
  if(action==='inspect'){document.getElementById('libraryPanel').classList.add('is-hidden');if(synapseSelected)showDiagnostic(synapseSelected);else synapseToast('CLICK MILO TO INSPECT A SYSTEM')}
  else if(action==='systems')setAtlasVisible(!atlasVisible);
  else if(action==='about')openSynapseLibrary(action);
  else if(action==='course'&&courseEnabled)startCourse();
  else if(action==='test')runSynapseDemo();
  else if(action==='repair')repairAll();
  else if(action==='xray'){
   const toggle=document.getElementById('xrayShell');toggle.checked=!toggle.checked;
   toggle.dispatchEvent(new Event('change'));b.classList.toggle('active',toggle.checked);
   synapseToast(toggle.checked?'X-RAY VIEW ENABLED':'EXTERIOR VIEW ENABLED');
  }
 });
 // Click on actual Pi representations, cables, LiDAR, wheels, and arms.
 let pointerStart=null;
 renderer.domElement.addEventListener('pointerdown',e=>{pointerStart={x:e.clientX,y:e.clientY}});
 renderer.domElement.addEventListener('pointerup',e=>{
  if(window.courseState?.active||!pointerStart||Math.hypot(e.clientX-pointerStart.x,e.clientY-pointerStart.y)>7)return;
  const rect=renderer.domElement.getBoundingClientRect();
  mouse.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);
  raycaster.setFromCamera(mouse,camera);
  const hits=raycaster.intersectObjects([anatomy,...activeParts().filter(p=>p.visible).map(p=>p.root)],true);
  for(const hit of hits){
   let object=hit.object;
   while(object&&!object.userData.synapseKey&&!object.userData.part)object=object.parent;
   if(!object)continue;
   let key=object.userData.synapseKey;
   if(!key){
    const name=(object.userData.part?.name||'').toLowerCase();
    if(name.includes('lidar'))key='lidar';
    else if(name.includes('wheel')||name.includes('motor'))key='driver';
    else if(name.includes('face')||name.includes('head')||name.includes('arm'))key='pi3';
    else if(name.includes('enclosure')||name.includes('body'))continue;
   }
   if(key){showDiagnostic(key);return}
  }
 });
 refreshHealth();
}
function synapseTick(){
 requestAnimationFrame(synapseTick);
 if(!synapseReady)return;
 if(atlasVisible)updateAtlasLines();
 if(!window.courseState?.active){
  const now=performance.now()*.001;
  for(const [key,node] of Object.entries(anatomyParts)){
   const bad=window.synapseDamage.has(key);
   if(!node?.box?.material)continue;
   if(bad){
    node.box.material.color.setHex(0x8a2526);
    node.box.material.emissive.setHex(0xff2b1f);
    node.box.material.emissiveIntensity=.65+.35*Math.sin(now*8);
    node.indicator.material.color.setHex(0xff5547);
    node.indicator.visible=Math.sin(now*13+key.length)>-.3;
    node.group.rotation.z=Math.sin(now*15+key.length)*.025;
   }else{
    node.group.rotation.z=0;
   }
  }
  const lidar=anatomy.children.find(o=>o.userData?.synapseKey==='lidar');
  if(lidar)lidar.visible=!window.synapseDamage.has('lidar')||Math.sin(now*17)>.1;
 }
 const callout=document.getElementById('callout');
 if(!atlasVisible&&!callout.hidden&&synapseSelected){
  let target=null;
  if(anatomyParts[synapseSelected])target=anatomyParts[synapseSelected].group;
  else if(synapseSelected==='lidar')target=activeParts().find(p=>p.visible&&/lidar/i.test(p.name))?.root;
  else if(synapseSelected==='links')target=anatomyParts.pi5?.group;
  if(target){
   const world=new THREE.Vector3();target.getWorldPosition(world);world.project(camera);
   const rect=renderer.domElement.getBoundingClientRect();
   callout.style.left=(rect.left+(world.x*.5+.5)*rect.width)+'px';
   callout.style.top=(rect.top+(-world.y*.5+.5)*rect.height)+'px';
   callout.hidden=world.z>1||world.z< -1;
  }
 }
 if(window.synapseDamage.has('links')){
  for(const [i,w] of neuralWires.entries()){
   w.mesh.material.opacity=Math.sin(performance.now()*.012+i*2)>-.3?.8:.12;
   if(w.dot)w.dot.visible=Math.sin(performance.now()*.015+i*3)>0;
  }
 }
 if(window.synapseDamage.has('pi3')){
  const n=anatomyParts.pi3;
  if(n)n.indicator.visible=Math.sin(performance.now()*.022)>0;
 }
}
synapseTick();


// ================================================================
// SYNAPSE / NAVIGATION TRIAL — interactive obstacle-course mini-game
// ================================================================
window.courseState={active:false,initialized:false};
const courseState=window.courseState;
const courseGroup=new THREE.Group();scene.add(courseGroup);
const gameKeys=new Set(),gameObstacles=[],gameCheckpoints=[];
let gameLast=performance.now(),gameJoystick={x:0,y:0},gameTouchId=null;
let gameScale=.10,gameRadius=.035,gameBounds=1,gameCameraOffset=new THREE.Vector3();
const gameRayColor={normal:'#d5ab69',fault:'#e8665d'};
const lidarCtx=document.getElementById('lidarCanvas').getContext('2d');
const gameFogColor=0x121a16;
let courseFog=null,gameOrbitYaw=0,gameOrbitPitch=.32,gameCameraDistance=7;
let conveyorGrid=null;
let gameDrag=null;
renderer.domElement.addEventListener('pointerdown',e=>{
 if(!window.courseState?.active||e.button!==0)return;
 gameDrag={id:e.pointerId,x:e.clientX,y:e.clientY};
 renderer.domElement.setPointerCapture(e.pointerId);
});
renderer.domElement.addEventListener('pointermove',e=>{
 if(!courseState.active||!gameDrag||gameDrag.id!==e.pointerId)return;
 const dx=e.clientX-gameDrag.x,dy=e.clientY-gameDrag.y;
 if(Math.abs(dx)+Math.abs(dy)>0){
  gameOrbitYaw-=dx*.006;gameOrbitPitch=THREE.MathUtils.clamp(gameOrbitPitch+dy*.004,.12,.85);
 }
 gameDrag.x=e.clientX;gameDrag.y=e.clientY;
});
renderer.domElement.addEventListener('pointerup',e=>{if(gameDrag?.id===e.pointerId)gameDrag=null});
renderer.domElement.addEventListener('pointercancel',()=>gameDrag=null);
renderer.domElement.addEventListener('wheel',e=>{
 if(!courseState.active)return;
 e.preventDefault();gameCameraDistance=THREE.MathUtils.clamp(gameCameraDistance+Math.sign(e.deltaY)*.5,3.5,13);
},{passive:false});

const gameKeysHandled=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space']);
document.addEventListener('keydown',e=>{
 if(!courseState.active||e.target.matches('input,textarea,select'))return;
 if(gameKeysHandled.has(e.code)){e.preventDefault();gameKeys.add(e.code)}
 if(e.code==='Escape')stopCourse();
});
document.addEventListener('keyup',e=>gameKeys.delete(e.code));
window.addEventListener('blur',()=>{gameKeys.clear();gameJoystick.x=0;gameJoystick.y=0;resetStick()});
function resetStick(){const knob=document.getElementById('stickKnob');if(knob)knob.style.transform='translate(-50%,-50%)'}
const stick=document.getElementById('stickBase');
stick.addEventListener('pointerdown',e=>{if(!courseState.active)return;gameTouchId=e.pointerId;stick.setPointerCapture(e.pointerId);steerStick(e)});
stick.addEventListener('pointermove',e=>{if(e.pointerId===gameTouchId)steerStick(e)});
function steerStick(e){
 const r=stick.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;
 const dx=e.clientX-cx,dy=e.clientY-cy,limit=r.width*.34;
 gameJoystick.x=THREE.MathUtils.clamp(dx/limit,-1,1);gameJoystick.y=THREE.MathUtils.clamp(-dy/limit,-1,1);
 document.getElementById('stickKnob').style.transform=`translate(calc(-50% + ${gameJoystick.x*limit}px),calc(-50% + ${-gameJoystick.y*limit}px))`;
}
function releaseStick(e){if(e.pointerId!==gameTouchId)return;gameTouchId=null;gameJoystick.x=gameJoystick.y=0;resetStick()}
stick.addEventListener('pointerup',releaseStick);stick.addEventListener('pointercancel',releaseStick);
document.getElementById('exitGame').onclick=stopCourse;
document.getElementById('finishExit').onclick=stopCourse;
document.getElementById('restartGame').onclick=startCourse;
function gameMaterial(color,opacity=.95){return new THREE.MeshStandardMaterial({color,roughness:.75,metalness:.13,transparent:opacity<1,opacity})}
function courseBox(x,z,w,d,h,color){
 const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),gameMaterial(color,.84));
 mesh.position.set(x,courseState.ground+h/2,z);courseGroup.add(mesh);
 const edge=new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry),new THREE.LineBasicMaterial({color:0xe0ac69,transparent:true,opacity:.8}));
 mesh.add(edge);gameObstacles.push({x,z,r:Math.max(w,d)*.55,mesh});
}
function courseBeacon(x,z,index){
 const g=new THREE.Group(),base=new THREE.Mesh(new THREE.CylinderGeometry(gameScale*.21,gameScale*.21,.003,24),gameMaterial(0x678b6e,.45));
 base.position.y=.002;g.add(base);
 const ring=new THREE.Mesh(new THREE.TorusGeometry(gameScale*.24,.002,8,40),new THREE.MeshBasicMaterial({color:0x96db8b}));
 ring.rotation.x=-Math.PI/2;ring.position.y=.005;g.add(ring);
 const pole=new THREE.Mesh(new THREE.CylinderGeometry(.0012,.0012,gameScale*.36,8),new THREE.MeshBasicMaterial({color:0x9bdf8c,transparent:true,opacity:.65}));
 pole.position.y=gameScale*.18;g.add(pole);
 g.position.set(x,courseState.ground,z);courseGroup.add(g);
 gameCheckpoints.push({x,z,g,index,done:false});
}
function buildCourse(){
 courseGroup.clear();gameObstacles.length=0;gameCheckpoints.length=0;
 const b=bounds(),size=b.getSize(new THREE.Vector3());
 gameScale=Math.max(.04,Math.max(size.x,size.z)*1.5);
 gameRadius=gameScale*.34;
 courseState.ground=b.min.y-.005;
 gameBounds=gameScale*7;
 const floor=new THREE.Mesh(new THREE.PlaneGeometry(gameBounds*2,gameBounds*2),gameMaterial(0x262722,.97));
 floor.rotation.x=-Math.PI/2;floor.position.y=courseState.ground-.009;courseGroup.add(floor);
 const grid=new THREE.GridHelper(gameBounds*2,20,0x575144,0x3e3c36);grid.position.y=courseState.ground-.007;courseGroup.add(grid);
 conveyorGrid=grid;
 // Moving illuminated belt slats provide a clear visual indicator of conveyor motion.
 const slatMat=new THREE.MeshBasicMaterial({color:0x94764e,transparent:true,opacity:.27});
 courseState.beltSlats=[];
 for(let i=0;i<28;i++){
  const slat=new THREE.Mesh(new THREE.BoxGeometry(gameBounds*1.93,.001,gameScale*.035),slatMat);
  slat.position.set(0,courseState.ground-.003,(-gameBounds+gameScale*.5)+i*gameScale*.5);
  courseGroup.add(slat);courseState.beltSlats.push(slat);
 }

 const B=gameScale;
 // Endless runner: hazards are generated during gameplay, not prearranged.
 courseState.spawnClock=0;courseState.spawnCount=0;courseState.survivalSeconds=0;
 courseState.passed=0;courseState.difficulty=1;
 // No invisible walls: the platform edge is a genuine fail condition.
 const edgeGeo=new THREE.EdgesGeometry(new THREE.BoxGeometry(gameBounds*2,.008,gameBounds*2));
 const edge=new THREE.LineSegments(edgeGeo,new THREE.LineBasicMaterial({color:0xe29a61,transparent:true,opacity:.8}));
 edge.position.y=courseState.ground-.008;courseGroup.add(edge);
}
function startCourse(){
 if(!synapseReady){synapseToast('MODEL IS STILL LOADING');return}
 resetSim();gameKeys.clear();gameJoystick.x=gameJoystick.y=0;resetStick();
 courseState.active=true;courseState.energy=100;courseState.hull=100;courseState.checkpoint=0;
 courseState.lastHit=-100;courseState.impacts=0;courseState.passed=0;courseState.survivalSeconds=0;courseState.spawnClock=0;courseState.spawnCount=0;courseState.impactFlashUntil=0;courseState.failureReason='';courseState.start=performance.now();courseState.lastFrame=performance.now();
 courseState.scanFrame=0;courseState.heading=0;courseState.stall=0;
 courseState.filteredForward=0;courseState.filteredTurn=0;courseState.lastStutter=0;
 gameOrbitYaw=0;gameOrbitPitch=.36;gameCameraDistance=6.8;
 courseState.previousFog=scene.fog;
 courseFog=new THREE.FogExp2(gameFogColor,.018/gameScale);
 scene.fog=courseFog;
 buildCourse();
 moveGroup.position.set(0,0,-gameScale*4.9);moveGroup.rotation.y=0;
 // Milo's face is oriented toward +Z in this assembly; W must drive toward his face.
 // Start facing the first checkpoint and position the chase camera behind him.
 gameCameraOffset.set(0,gameScale*2.4,-gameScale*6.8);
 controls.enabled=false;
 
 camera.position.copy(moveGroup.position).add(gameCameraOffset);
 controls.target.copy(moveGroup.position);camera.near=.001;camera.far=Math.max(100,gameBounds*50);camera.updateProjectionMatrix();
 for(const id of ['gameHud','sensorPanel','touchController'])document.getElementById(id).hidden=false;
 document.getElementById('gameFinish').hidden=true;
 document.getElementById('diagnostic').classList.add('is-hidden');
 document.getElementById('libraryPanel').classList.add('is-hidden');
 document.getElementById('callout').hidden=true;
 document.getElementById('hint').hidden=true;
 document.querySelectorAll('.synapse-dock button').forEach(b=>b.classList.toggle('active',b.dataset.action==='course'));
 document.getElementById('labStatus').textContent='NAVIGATION TRIAL ACTIVE';
 document.getElementById('gameMessage').textContent='ENDLESS RUN: dodge the obstacles coming toward you!';
 updateGameHUD();synapseToast('NAVIGATION TRIAL STARTED');
}
function stopCourse(){
 if(!courseState.active&&document.getElementById('gameFinish').hidden)return;
 courseState.active=false;scene.fog=courseState.previousFog||null;courseGroup.clear();gameKeys.clear();gameJoystick.x=gameJoystick.y=0;resetStick();
 for(const id of ['gameHud','sensorPanel','touchController'])document.getElementById(id).hidden=true;
 document.getElementById('gameFinish').hidden=true;
 document.getElementById('hint').hidden=false;
 resetSim();controls.enabled=true;frame();refreshHealth();
 document.querySelectorAll('.synapse-dock button').forEach(b=>b.classList.toggle('active',b.dataset.action==='inspect'));
}
function gameDone(win){
 courseState.active=false;scene.fog=courseState.previousFog||null;gameKeys.clear();gameJoystick.x=gameJoystick.y=0;resetStick();
 document.getElementById('gameFinish').hidden=false;
 document.getElementById('finishTitle').textContent=courseState.failureReason==='edge'?'FELL OFF THE PLATFORM':'RUN ENDED';
 document.getElementById('finishText').textContent=win?
  `You survived ${Math.floor(courseState.survivalSeconds)} seconds and dodged ${courseState.passed} obstacles.`:
  courseState.failureReason==='edge'?`Milo fell off the edge after ${Math.floor(courseState.survivalSeconds)} seconds. ${courseState.passed} obstacles dodged.`:`Survived ${Math.floor(courseState.survivalSeconds)} seconds, dodged ${courseState.passed} obstacles. Repair and try again!`;
 controls.enabled=true;
}
function updateGameHUD(){
 document.getElementById('energyValue').textContent=Math.round(courseState.energy)+'%';
 document.getElementById('neuralHealth').textContent=(5-window.synapseDamage.size)+' / 5';
 document.getElementById('hullValue').textContent=Math.round(courseState.hull)+'%';
 document.getElementById('checkpointValue').textContent=String(courseState.passed);
 document.getElementById('energyBar').style.width=courseState.energy+'%';
 document.getElementById('energyBar').style.background=courseState.energy<25?'#ef786c':'#d7a45d';
 document.getElementById('sensorStatus').textContent=window.synapseDamage.has('lidar')?'SIGNAL DEGRADED':window.synapseDamage.has('links')?'PACKET LOSS':'ONLINE';
 document.getElementById('sensorStatus').style.color=window.synapseDamage.has('lidar')?'#f08075':'#b7cba5';
}
function gameCollision(x,z){
 // Edge crossings are not collisions: they trigger immediate game over.
 for(const o of gameObstacles){
  if(Math.hypot(x-o.x,z-o.z)<o.r+gameRadius*.6)return true;
 }
 return false;
}
function drawLidar(time){
 const ctx=lidarCtx,W=320,H=320;
 ctx.fillStyle='#0e1713';ctx.fillRect(0,0,W,H);
 const faults=window.synapseDamage,broken=faults.has('lidar'),links= faults.has('links');
 const range=gameScale*8,scale=142/range;
 ctx.save();ctx.translate(160,160);
 ctx.strokeStyle='#294c3a';ctx.lineWidth=1;
 for(let r=35;r<=140;r+=35){ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.stroke()}
 for(let a=0;a<8;a++){const t=a*Math.PI/4;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(Math.cos(t)*145,Math.sin(t)*145);ctx.stroke()}
 // Map world-space points into robot-relative scan coordinates.
 function relative(x,z){
  const dx=x-moveGroup.position.x,dz=z-moveGroup.position.z,theta=moveGroup.rotation.y;
  return {x:(dx*Math.cos(theta)+dz*Math.sin(theta))*scale,
    y:(-dx*Math.sin(theta)+dz*Math.cos(theta))*scale};
 }
 // Beam failures cause deterministic scan-sector dropouts, noisy returns and reduced range.
 const visibility=broken?range*.34:range;
 const sector=time*.001*.7;
 for(let i=0;i<gameObstacles.length;i++){
  const o=gameObstacles[i],p=relative(o.x,o.z);
  if(Math.hypot(p.x,p.y)>visibility*scale)continue;
  const angle=Math.atan2(p.y,p.x);
  if(broken&&(Math.sin(angle*4+sector*2)>-.45||Math.sin(time*.006+i*11)>.25))continue;
  if(links&&Math.sin(time*.004+i*4)>.5)continue;
  const jitter=broken?Math.sin(time*.026+i*19)*18:0;
  ctx.fillStyle='#e0a769';ctx.beginPath();ctx.arc(p.x+jitter,p.y-jitter,Math.max(3,o.r*scale*.6),0,Math.PI*2);ctx.fill();
 }
 for(const c of gameCheckpoints.filter(c=>!c.done)){
  const p=relative(c.x,c.z);
  if(Math.hypot(p.x,p.y)>visibility*scale)continue;
  if(broken&&Math.sin(time*.003+c.index*8)>.1)continue;
  ctx.strokeStyle='#8cdd94';ctx.lineWidth=2;ctx.beginPath();ctx.arc(p.x,p.y,5,0,Math.PI*2);ctx.stroke();
 }
 const sweep=time*.001*1.8;
 ctx.strokeStyle=broken?'#9b4e40':'#66b88c';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(Math.cos(sweep)*140,Math.sin(sweep)*140);ctx.stroke();
 ctx.fillStyle='#c9e3cb';ctx.beginPath();ctx.moveTo(0,-9);ctx.lineTo(-6,8);ctx.lineTo(6,8);ctx.closePath();ctx.fill();
 ctx.restore();
 if(broken){ctx.fillStyle='#e7a399';ctx.font='11px monospace';ctx.fillText('WARNING: SENSOR OCCLUSION / DROPOUT',12,305)}
 else{ctx.fillStyle='#86b69b';ctx.font='10px monospace';ctx.fillText('LOCAL LIDAR FEED • '+Math.round(range*100)+'cm',12,305)}
}
function spawnIncomingObstacle(){
 const B=gameScale;
 const elapsed=courseState.survivalSeconds;
 // Increasing frequency, but leave room to dodge. One obstacle per wave.
 const lanes=[-4.5,-3,-1.5,0,1.5,3,4.5];
 const lane=lanes[Math.floor(Math.random()*lanes.length)];
 const w=(.65+Math.random()*.65)*B;
 const d=(.55+Math.random()*.55)*B;
 const z=gameBounds-B*.9;
 const x=lane*B;
 courseBox(x,z,w,d,B*(.7+Math.random()*.7),Math.random()>.5?0x55443a:0x514a40);
 const obstacle=gameObstacles[gameObstacles.length-1];
 obstacle.incoming=true;
 obstacle.spawnedAt=elapsed;
 obstacle.passed=false;
 courseState.spawnCount++;
}
function updateCourse(){
 if(!courseState.active)return;
 const now=performance.now(),dt=Math.min(.05,Math.max(0,(now-courseState.lastFrame)/1000));courseState.lastFrame=now;
 const faults=window.synapseDamage;
 const pressed=(...keys)=>keys.some(k=>gameKeys.has(k))?1:0;
 let forward=pressed('KeyW','ArrowUp')-pressed('KeyS','ArrowDown')+gameJoystick.y;
 let turn=pressed('KeyA','ArrowLeft')-pressed('KeyD','ArrowRight')-gameJoystick.x;
 // Standard gamepad left stick is supported when a controller is connected.
 if(navigator.getGamepads){
  const gp=Array.from(navigator.getGamepads()).find(g=>g&&g.connected);
  if(gp){if(Math.abs(gp.axes[1])>.15)forward=-gp.axes[1];if(Math.abs(gp.axes[0])>.15)turn=-gp.axes[0]}
 }
 forward=THREE.MathUtils.clamp(forward,-1,1);turn=THREE.MathUtils.clamp(turn,-1,1);
 const baseSpeed=gameScale*1.95,slow=faults.has('pi5')?.43:1,motor=faults.has('driver')?.48:1;
 // Simulated command latency, motor stalls and noisy pathway control.
 const response=faults.has('pi5')?.7:6.5;
 courseState.filteredForward=THREE.MathUtils.lerp(courseState.filteredForward,forward,Math.min(1,dt*response));
 courseState.filteredTurn=THREE.MathUtils.lerp(courseState.filteredTurn,turn,Math.min(1,dt*response));
 const motorStall=faults.has('driver')&&Math.sin(now*.012)> .58;
 const speed=baseSpeed*slow*motor*(motorStall?.07:1);
 const jitter=faults.has('links')?Math.sin(now*.013)*.5:0;
 moveGroup.rotation.y+=(courseState.filteredTurn*2.15+jitter)*dt;
 // Motor cortex impairment: slow, jerky initiation rather than instant full power.
 const driveInput=courseState.filteredForward;
 if(faults.has('lidar')&&Math.abs(forward)>.1)moveGroup.rotation.y+=Math.sin(now*.005)*dt*.12;
 const displacement=driveInput*speed*dt;
 // The actual model's face is at +Z, so forward must be +Z, not -Z.
 const dx=Math.sin(moveGroup.rotation.y)*displacement,dz=Math.cos(moveGroup.rotation.y)*displacement;
 // Constant conveyor force drags Milo backward, even with no input.
 // You can overcome it by driving forward, but parking is never safe.
 courseState.survivalSeconds+=dt;
 const beltSpeed=gameScale*(.5+Math.min(.9,courseState.survivalSeconds*.008));
 courseState.spawnClock+=dt;
 const interval=Math.max(.62,2.0-courseState.survivalSeconds*.012);
 if(courseState.spawnClock>=interval){
  courseState.spawnClock=0;
  spawnIncomingObstacle();
 }
 // The moving belt carries obstacles toward Milo at a gradually increasing speed.
 const obstacleSpeed=gameScale*(1.6+Math.min(3.2,courseState.survivalSeconds*.035));
 for(let i=gameObstacles.length-1;i>=0;i--){
  const o=gameObstacles[i];
  o.z-=obstacleSpeed*dt;
  o.mesh.position.z=o.z;
  if(!o.passed&&o.z<moveGroup.position.z-gameRadius*1.5){
   o.passed=true;courseState.passed++;
  }
  if(o.z < -gameBounds-gameScale){
   courseGroup.remove(o.mesh);
   o.mesh.geometry.dispose();
   gameObstacles.splice(i,1);
  }
 }

 const nx=moveGroup.position.x+dx;
 const nz=moveGroup.position.z+dz-beltSpeed*dt;
 // Scroll the conveyor texture strips, wrapping them at the platform edges.
 for(const slat of courseState.beltSlats){
  slat.position.z-=beltSpeed*dt;
  if(slat.position.z < -gameBounds)slat.position.z+=gameScale*.5*courseState.beltSlats.length;
 }
 // Falling off any side of the unguarded platform ends the game.
 if(Math.abs(nx)+gameRadius*.3>=gameBounds||Math.abs(nz)+gameRadius*.3>=gameBounds){
  moveGroup.position.x=nx;moveGroup.position.z=nz;
  courseState.failureReason='edge';moveGroup.position.y-=gameScale*.35;
  synapseToast('EDGE DETECTED — MILO FELL OFF!');
  gameDone(false);return;
 }

 if(gameCollision(nx,nz)){
  if(now-courseState.lastHit>800){
   courseState.hull=Math.max(0,courseState.hull-12);
   courseState.energy=Math.max(0,courseState.energy-5);
   courseState.lastHit=now;courseState.impacts++;
   // Every collision risks real neurological system damage, not just hull loss.
   // Deterministic rotation ensures different parts are affected across impacts.
   const sequence=['links','lidar','driver','pi3','pi5'];
   const affected=sequence[(courseState.impacts-1)%sequence.length];
   if(!faults.has(affected)){
    faults.add(affected);
    refreshHealth();
   }
   courseState.impactFlashUntil=now+350;
   const flash=document.getElementById('impactFlash');
   flash.classList.remove('flashing');void flash.offsetWidth;flash.classList.add('flashing');
   document.getElementById('gameMessage').textContent='IMPACT! '+synapseSystems[affected].name+' disrupted.';
   synapseToast('COLLISION — '+synapseSystems[affected].name.toUpperCase()+' DAMAGED');
  }
 }else{
  moveGroup.position.x=nx;moveGroup.position.z=nz;
 }
 courseState.energy=Math.max(0,courseState.energy-dt*(.18+Math.abs(forward)*.55+Math.abs(turn)*.15));
 const spin=displacement/(Math.max(.005,gameScale*.24));
 // Visible damaged-hardware animation: shaky Pi5, Pi3, driver and LiDAR.
 for(const [key,node] of Object.entries(anatomyParts)){
  const bad=faults.has(key),t=now*.001;
  if(node.indicator)node.indicator.visible=!bad||Math.sin(t*17+key.length)>-.25;
  if(node.box?.material?.emissive){
   node.box.material.emissive.setHex(bad?0xef473a:0x000000);
   node.box.material.emissiveIntensity=bad?.4+.35*(1+Math.sin(t*14))/2:0;
  }
  if(node.group)node.group.rotation.z=bad?Math.sin(t*20)*.045:0;
 }
 if(faults.has('lidar')){
  const lid=anatomy.children.find(o=>o.userData?.synapseKey==='lidar');
  if(lid)lid.visible=Math.sin(now*.02)>.05;
 }
 for(const w of motionParts.wheels)w.pivot.rotation.z+=(w.name.toLowerCase().includes('left')?-1:1)*spin;
 for(const a of motionParts.arms){
  const side=a.name.toLowerCase().includes('left')?1:-1;
  a.root.quaternion.copy(a.initial);
  const motion=Math.sin(now*(faults.has('pi3')?.018:.005))*(faults.has('pi3')?.48:.12)*Math.abs(driveInput);
  a.root.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),side*motion));
 }
 if(courseState.energy<=0||courseState.hull<=0){courseState.failureReason='systems';updateGameHUD();gameDone(false);return}
 // Camera tracks the robot while retaining a stable chase orientation.
 // Chase camera: orbit behind Milo's *current* heading, not a fixed world offset.
 // Drag on the scene to look around; mouse wheel changes chase distance.
 const angle=moveGroup.rotation.y+gameOrbitYaw;
 const distance=gameScale*gameCameraDistance;
 const desiredOffset=new THREE.Vector3(
  -Math.sin(angle)*Math.cos(gameOrbitPitch)*distance,
  Math.sin(gameOrbitPitch)*distance+gameScale*.5,
  -Math.cos(angle)*Math.cos(gameOrbitPitch)*distance
 );
 const wanted=moveGroup.position.clone().add(desiredOffset);
 camera.position.lerp(wanted,Math.min(1,dt*7));
 controls.target.lerp(moveGroup.position.clone().add(new THREE.Vector3(0,gameScale*.55,0)),Math.min(1,dt*9));
 camera.lookAt(controls.target);
 // Actual scene visibility follows LiDAR damage: short-range blindness and scan flicker.
 const badLidar=faults.has('lidar'),badLinks=faults.has('links');
 const visionRange=gameScale*(badLidar?1.75:badLinks?4.7:12);
 if(courseFog)courseFog.density=THREE.MathUtils.lerp(courseFog.density,(badLidar?.85:badLinks?.26:.065)/gameScale,Math.min(1,dt*3));
 for(const obstacle of gameObstacles){
  const d=Math.hypot(obstacle.x-moveGroup.position.x,obstacle.z-moveGroup.position.z);
  const dropout=badLidar&&(Math.sin(now*.013+obstacle.x*71)>.0||Math.sin(now*.029+obstacle.z*23)>.65);
  obstacle.mesh.visible=d<visionRange&&!dropout;
  obstacle.mesh.position.x=obstacle.x+(badLidar?Math.sin(now*.022+obstacle.x*17)*gameScale*.15:0);
  obstacle.mesh.position.z=obstacle.z+(badLidar?Math.sin(now*.018+obstacle.z*13)*gameScale*.11:0);
  obstacle.mesh.scale.setScalar(badLidar?(.82+Math.max(0,Math.sin(now*.03+obstacle.x*9))*.25):1);
  obstacle.mesh.material.opacity=badLidar?.4+Math.max(0,Math.sin(now*.024+obstacle.z*8))*.5:.84;
 }
 for(const cp of gameCheckpoints){
  const d=Math.hypot(cp.x-moveGroup.position.x,cp.z-moveGroup.position.z);
  cp.g.visible=!cp.done&&d<visionRange&&(!badLidar||Math.sin(now*.006+cp.index*3)>.2);
 }
 const hud=document.getElementById('gameMessage');
 if(!badLidar&&courseState.spawnCount>0&&Math.floor(now/1000)%5===0)
  hud.textContent=`SURVIVED ${Math.floor(courseState.survivalSeconds)}s · DODGED ${courseState.passed} · SPEED x${(1+Math.min(2,courseState.survivalSeconds*.025)).toFixed(1)}`;
 if(badLidar&&Math.sin(now*.004)>.8)hud.textContent='LIDAR FAILURE: SHORT-RANGE VISION ONLY';
 if(Math.floor(now/90)!==courseState.scanFrame){courseState.scanFrame=Math.floor(now/90);drawLidar(now)}
 updateGameHUD();
}

courseState.initialized=true;
