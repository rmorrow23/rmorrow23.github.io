import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createVascularNetwork } from './vessels.js';
import { cases } from './cases.js';

const $ = id => document.getElementById(id);
const host = $('viewer');
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, 1, .01, 10000);
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
host.appendChild(renderer.domElement);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; controls.dampingFactor = .06; controls.autoRotate = true; controls.autoRotateSpeed = .6;
scene.add(new THREE.HemisphereLight(0xa5efff, 0x123044, 2.2));
const light = new THREE.DirectionalLight(0x65dfff, 2.5); light.position.set(4, 6, 8); scene.add(light);
const modelRoot = new THREE.Group(); scene.add(modelRoot);
let initialCamera = new THREE.Vector3(0, 0, 5), initialTarget = new THREE.Vector3();
let tissueSwelling = null;
let scanTissue = null;
const brainMaterials = [];
let vascular = null, currentScan = 'none', selectedIndex = -1, caseIndex = -1, activeCase = null, elapsed = 0, health = 100, caseFinished = false, lastFrame = null, gameStarted = false, examReady = false;
const raycaster = new THREE.Raycaster(), pointer = new THREE.Vector2();
const scanDescriptions = { none: 'Choose a brain scan to look for clues.', ct: 'CT looks for bleeding in the brain. Select Scan Information for details.', cta: 'CTA shows blood vessels. Click a vessel that looks unusual.', mri: 'MRI helps show which parts of the brain may be injured.', mra: 'MRA shows blood vessels and possible problems with blood flow.' };
function scanFinding(mode) {
    if (!activeCase) return scanDescriptions[mode];
    const bleed = activeCase.type === 'hemorrhagic';
    return ({ none: scanDescriptions.none, ct: bleed ? 'CT result: signs of bleeding in the brain.' : 'CT result: no bleeding seen. A new blockage might still be present.', cta: bleed ? 'CTA result: a damaged vessel appears to be leaking blood.' : 'CTA result: blood flow appears to stop in an artery.', mri: bleed ? 'MRI result: bleeding and swelling may be harming nearby brain tissue.' : 'MRI result: an area of brain tissue shows signs of not getting enough blood.', mra: bleed ? 'MRA result: a blood vessel has an unusual shape.' : 'MRA result: blood flow appears to stop in one of the vessels.' })[mode];
}


// These vessels are simplified teaching paths, not a precise medical brain map.
const vesselFacts = [
    ['This is the main supply route in our model.', 'It carries blood upward toward the branches that feed the brain.'],
    ['This branch leads toward the left side of the brain.', 'It connects the main supply route to smaller left-side branches.'],
    ['This branch leads toward the right side of the brain.', 'It connects the main supply route to smaller right-side branches.'],
    ['This branch travels toward the left front of the brain.', 'The frontal area helps with planning, movement, and some parts of speech.'],
    ['This branch travels toward the right front of the brain.', 'The frontal area helps with movement, attention, and decision-making.'],
    ['This branch travels toward the left side near the temple.', 'Nearby brain areas help with hearing, memory, and understanding language.'],
    ['This branch travels toward the right side near the temple.', 'Nearby brain areas help with hearing, memory, and recognizing sounds.'],
    ['This branch heads toward the back-left part of the brain.', 'The back of the brain helps process what we see.'],
    ['This branch heads toward the back-right part of the brain.', 'The back of the brain helps process what we see.'],
    ['This small bridge joins branches across the front of our model.', 'Connections between arteries can provide alternate routes for blood flow.'],
    ['This branch curves across the upper-left part of the brain.', 'Nearby regions help combine sensory information and guide movement.'],
    ['This branch curves across the upper-right part of the brain.', 'Nearby regions help combine sensory information and guide movement.']
];
function vesselDescription(index) {
    const [location, connection] = vesselFacts[index] || ['This vessel carries blood through the brain.', 'It links to other branches in the network.'];
    return { location, connection };
}

function setScan(mode) {
    if (!gameStarted || !examReady) return;
    currentScan = mode;
    document.querySelectorAll('[data-scan]').forEach(b => b.classList.toggle('active', b.dataset.scan === mode));
    vascular?.setMode(mode);
    applyScanAppearance(mode);
    $('scanStatus').textContent = mode === 'none' ? 'Not active' : mode.toUpperCase();
    $('scanDescription').textContent = scanFinding(mode);
    selectedIndex = -1; $('selectionCard').hidden = true;
    if (mode !== 'none' && activeCase && !caseFinished) { elapsed += mode === 'mri' ? 25 : mode === 'mra' ? 20 : mode === 'cta' ? 12 : 8; updateVitals(); }
}
function updateVitals() {
    // An intentionally accelerated teaching mechanic, not a clinical time-to-infarction model.
    health = Math.max(0, 100 - elapsed * .38);
    // Swelling is deliberately accelerated so players can watch it change
    // between scans. The health score remains a separate game mechanic.
    tissueSwelling?.setSeverity(Math.min(1, (100 - health) / 32));
    $('healthText').textContent = Math.round(health) + '%';
    $('healthBar').style.width = health + '%';
    $('healthBar').style.background = health < 35 ? '#ff655c' : health < 65 ? '#ffb55c' : '#50ddc7';
    const m = Math.floor(elapsed / 60), s = Math.floor(elapsed % 60);
    $('timer').textContent = String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
    if (health <= 0 && !caseFinished) finish(false, 'Time expired. Simulated tissue health reached zero.');
}
function startCase() {
    if (!vascular) return;
    examReady = false;
    caseIndex = (caseIndex + 1) % cases.length;
    activeCase = cases[caseIndex];
    vascular.setBlockage(activeCase.vessel, activeCase.type);
    tissueSwelling?.setCase(vascular.vessels[activeCase.vessel].curve.getPointAt(.52), activeCase.type);
    scanTissue?.setCase(vascular.vessels[activeCase.vessel].curve.getPointAt(.52), activeCase.type);
    elapsed = 0; health = 100; caseFinished = false; lastFrame = null;
    $('caseId').textContent = activeCase.id;
    $('casePatient').textContent = `${activeCase.age}-year-old ${activeCase.sex.toLowerCase()} · onset ${activeCase.onset}`;
    $('symptoms').replaceChildren(...activeCase.symptoms.map(s => { const li = document.createElement('li'); li.textContent = s; return li; }));
    $('caseStatus').textContent = 'Awaiting examination';
    if ($('infoDialog').open) $('infoDialog').close();
    $('instructions').textContent = 'Assess symptoms, order imaging, then identify the vessel and stroke type.';
    currentScan = 'none'; vascular.setMode('none'); applyScanAppearance('none'); document.querySelectorAll('[data-scan]').forEach(b => b.classList.toggle('active', b.dataset.scan === 'none')); $('scanStatus').textContent = 'Not active'; $('scanDescription').textContent = scanDescriptions.none; selectedIndex = -1; $('selectionCard').hidden = true; updateVitals(); openPatientIntake();
}
function showDialog({ eyebrow, title, lead, details }) {
    const dialog = $('infoDialog');
    $('dialogEyebrow').textContent = eyebrow;
    $('dialogTitle').textContent = title;
    $('dialogLead').textContent = lead;
    $('dialogDetails').replaceChildren(...details.map(([label, value]) => {
        const row = document.createElement('div'); row.className = 'dialog-item';
        const heading = document.createElement('strong'); heading.textContent = label;
        const content = document.createElement('p'); content.textContent = value;
        row.append(heading, content); return row;
    }));
    $('resultNewCase').hidden = !caseFinished;
    $('dialogContinue').textContent = caseFinished ? 'REVIEW BRAIN MODEL' : 'RETURN TO SIMULATION';
    if (!dialog.open) dialog.showModal();
}
$('dialogClose').addEventListener('click', () => $('infoDialog').close());
$('dialogContinue').addEventListener('click', () => $('infoDialog').close());
$('resultNewCase').addEventListener('click', () => { if (!caseFinished) return; $('infoDialog').close(); startCase(); });
$('scanInfo').addEventListener('click', () => showDialog({
    eyebrow: 'IMAGING REFERENCE', title: currentScan === 'none' ? 'Choose a diagnostic scan' : currentScan.toUpperCase() + ' — Scan information',
    lead: scanFinding(currentScan),
    details: [['What this means', ({ none: 'Select an imaging method to reveal additional clues.', ct: 'A CT is often the first scan used to check for bleeding. A normal CT does not always rule out a new blockage.', cta: 'CTA uses a special dye to make arteries easier to see. It can show a blockage or a damaged vessel.', mri: 'MRI can show early damage to brain tissue, including areas that are not getting enough oxygen.', mra: 'MRA uses MRI technology to show blood vessels and changes in blood flow.' })[currentScan]], ['Simulation note', 'These are made-up scan results for learning, not real medical images.']]
}));
function finish(success, message, chosenType = null) {
    caseFinished = true; $('caseStatus').textContent = success ? 'Identified' : 'Case ended';
    $('selectionCard').hidden = true;
    const ischemic = activeCase.type === 'ischemic';
    const biology = ischemic
        ? 'A blocked artery stops enough oxygen from reaching nearby brain cells. Without oxygen, the cells struggle to make energy and send messages.'
        : 'A blood vessel bursts and leaks blood. The blood can press on nearby brain cells and make it harder for them to work.';
    const secondary = 'Brain cells and support cells normally work together to control blood flow. Support cells called astrocytes help with this. The blood-brain barrier acts like a protective filter, but injury can make it leak. Swelling and the body’s inflammation response may cause more damage. Myelin is the protective coating on nerve fibers; damage to it can slow brain signals.';
    const mismatch = chosenType && chosenType !== activeCase.type;
    const diagnosisExplanation = mismatch ? (ischemic
        ? 'You chose a burst vessel, but this artery was blocked. The CT did not show bleeding, and the vessel scan showed blood flow stopping.'
        : 'You chose a blockage, but this vessel had burst. The CT showed bleeding, and the vessel scan showed blood leaking out.') : 'Your choice matches what the scans show.';
    const affected = vesselDescription(activeCase.vessel);
    showDialog({
        eyebrow: success ? 'CASE COMPLETED • SUCCESS' : 'CASE COMPLETED • REVIEW',
        title: success ? 'You found the stroke!' : 'Let’s review this case', lead: message,
        details: [['Affected vessel', vascular.vessels[activeCase.vessel].name],
        ['What this vessel does', affected.location + ' ' + affected.connection],
        ['Correct stroke type', ischemic ? 'Blocked vessel (ischemic stroke)' : 'Burst vessel (hemorrhagic stroke)'],
        ['Why your choice was right or wrong', diagnosisExplanation],
        ['What happened in the brain', biology],
        ['Why brain tissue can get worse', secondary],
        ['Tissue health at the end', Math.round(health) + '% — an imaginary score used only for this game.'],
        ['Remember', 'This is a learning game, not a real medical test. If someone might be having a stroke, call emergency services immediately.']]
    });
}
new GLTFLoader().load('./assets/models/brain.glb', gltf => {
    const model = gltf.scene; modelRoot.add(model);
    model.traverse(object => {
        if (!object.isMesh) return;
        // Always draw brain tissue before the interactive vessel markers.
        // Vessel materials disable depth testing so markers remain visible through tissue.
        object.renderOrder = -10;
        // This GLB uses the same material on several parts. Clone it per mesh
        // so we can give the inner tissue a distinct shade and opacity.
        const innerTissue = object.geometry?.attributes?.position?.count === 10101;
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        const adjusted = materials.map(source => {
            const mat = source.clone();
            if (!mat.transparent) return mat;
            mat.depthWrite = false;
            mat.side = THREE.DoubleSide;
            if (innerTissue) {
                mat.color.set('#517bba'); // blue-violet inner tissue vs cyan outer brain
                mat.opacity = .79;
                mat.depthWrite = false;
            } else if (mat.name === 'MistyRo') {
                mat.opacity = .18; // keep outer shell translucent
            } else if (mat.name === 'Sketchy') mat.opacity = .20;
            mat.needsUpdate = true;
            return mat;
        });
        object.material = Array.isArray(object.material) ? adjusted : adjusted[0];
        adjusted.forEach(mat => brainMaterials.push({ mat, color: mat.color.clone(), opacity: mat.opacity, inner: innerTissue }));
    });
    const bounds = new THREE.Box3().setFromObject(model), center = bounds.getCenter(new THREE.Vector3()), size = bounds.getSize(new THREE.Vector3());
    model.position.sub(center);
    vascular = createVascularNetwork(size); modelRoot.add(vascular.group);
    tissueSwelling = createTissueSwelling(model, size);
    scanTissue = createScanTissue(size);
    modelRoot.add(scanTissue.group);
    applyScanAppearance(currentScan);
    const radius = Math.max(size.length() * .5, .01), distance = radius / Math.sin(THREE.MathUtils.degToRad(camera.fov * .5)) * 1.2;
    camera.position.set(distance * .3, distance * .15, distance); camera.near = Math.max(radius / 1000, .001); camera.far = distance * 20; camera.updateProjectionMatrix();
    controls.target.set(0, 0, 0); controls.minDistance = radius * .6; controls.maxDistance = distance * 4; controls.update();
    initialCamera.copy(camera.position); initialTarget.copy(controls.target);
    $('loading').hidden = true; $('modelStatus').textContent = 'Loaded'; if (gameStarted) startCase();
}, undefined, error => { console.error(error); $('loading').textContent = 'MODEL FAILED TO LOAD — CHECK CONSOLE'; $('modelStatus').textContent = 'Error'; });
function resize() { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setSize(w, h); }
new ResizeObserver(resize).observe(host); resize();
$('resetView').addEventListener('click', () => { camera.position.copy(initialCamera); controls.target.copy(initialTarget); controls.update(); });
$('autoRotate').addEventListener('change', e => controls.autoRotate = e.target.checked);
document.querySelectorAll('[data-scan]').forEach(b => b.addEventListener('click', () => setScan(b.dataset.scan)));
$('submitDiagnosis').addEventListener('click', () => {
    if (caseFinished || selectedIndex < 0 || !activeCase) return;
    const chosen = document.querySelector('input[name="strokeType"]:checked').value;
    const vesselCorrect = selectedIndex === activeCase.vessel;
    const typeCorrect = chosen === activeCase.type;
    const msg = vesselCorrect && typeCorrect ? 'Correct vessel and stroke classification!' :
        vesselCorrect ? 'Correct vessel, but the stroke type was incorrect.' :
            typeCorrect ? 'Correct stroke type, but the selected vessel was not the affected branch.' :
                'Neither the selected vessel nor the stroke classification matched this case.';
    finish(vesselCorrect && typeCorrect, msg, chosen);
});
$('cancelSelection').addEventListener('click', () => { selectedIndex = -1; $('selectionCard').hidden = true; });
// Pre-game reference guide: pause the accelerated simulation while studying.
const guide = $('guideDialog');
function guideTab(tab) {
    const scans = tab === 'scans';
    $('guideScans').hidden = !scans; $('guideSymptoms').hidden = scans;
    $('tabScans').classList.toggle('active', scans); $('tabSymptoms').classList.toggle('active', !scans);
    $('tabScans').setAttribute('aria-selected', String(scans)); $('tabSymptoms').setAttribute('aria-selected', String(!scans));
}
function openGuide() { guideTab('scans'); $('guideBegin').textContent = gameStarted ? 'RETURN TO INVESTIGATION' : 'BEGIN PATIENT ASSESSMENT'; if (!guide.open) guide.showModal(); }
function closeGuide() { if (!gameStarted) return; guide.close(); lastFrame = null; }
$('tabScans').addEventListener('click', () => guideTab('scans'));
$('tabSymptoms').addEventListener('click', () => guideTab('symptoms'));
$('openGuide').addEventListener('click', openGuide);
$('guideBegin').addEventListener('click', () => { guide.close(); if (!gameStarted) { gameStarted = true; if (vascular) startCase(); } lastFrame = null; });
$('guideClose').addEventListener('click', closeGuide);
guide.addEventListener('cancel', event => { if (!gameStarted) event.preventDefault(); });

// Intake appears for every new case; the game clock remains paused until Begin Examination.
function openPatientIntake() {
    if (!activeCase) return;
    examReady = false;
    $('intakeCase').textContent = activeCase.id;
    $('intakePatient').textContent = `${activeCase.age}-year-old ${activeCase.sex.toLowerCase()}`;
    $('intakeOnset').textContent = activeCase.onset;
    $('intakeSymptoms').replaceChildren(...activeCase.symptoms.map(symptom => { const li = document.createElement('li'); li.textContent = symptom; return li; }));
    const dialog = $('patientDialog'); if (!dialog.open) dialog.showModal();
}
$('beginExam').addEventListener('click', () => {
    $('patientDialog').close(); examReady = true; lastFrame = null;
    $('caseStatus').textContent = 'Investigating';
});
$('patientDialog').addEventListener('cancel', event => event.preventDefault());
const credits = $('creditsDialog');
$('aboutCredits').addEventListener('click', () => { if (!credits.open) credits.showModal(); });
$('creditsClose').addEventListener('click', () => credits.close());
$('creditsDone').addEventListener('click', () => credits.close());
credits.addEventListener('close', () => lastFrame = null);

openGuide();
let down = null;
renderer.domElement.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY }; });
renderer.domElement.addEventListener('pointerup', e => {
    if (!down) return;
    const wasClick = Math.hypot(e.clientX - down.x, e.clientY - down.y) < 5; down = null;
    if (!wasClick || !examReady || !vascular?.group.visible || caseFinished) return;
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.set((e.clientX - rect.left) / rect.width * 2 - 1, -(e.clientY - rect.top) / rect.height * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(vascular.vessels.map(v => v.core), false);
    if (!hits.length) return;
    selectedIndex = hits[0].object.userData.vesselIndex;
    $('vesselStatus').textContent = vascular.vessels[selectedIndex].name;
    const vesselInfo = vesselDescription(selectedIndex);
    $('vesselExplainer').replaceChildren(...[vesselInfo.location, vesselInfo.connection].map(text => { const p = document.createElement('p'); p.textContent = text; return p; }));
    document.querySelector('input[name="strokeType"][value="ischemic"]').checked = true;
    $('selectionCard').hidden = false;
});
renderer.setAnimationLoop(time => {
    if (lastFrame !== null && activeCase && examReady && !caseFinished && !$('guideDialog').open && !$('infoDialog').open && !$('patientDialog').open && !$('creditsDialog').open) { elapsed += Math.min((time - lastFrame) / 1000, .1) * 1.3; updateVitals(); }
    lastFrame = time;
    // Keep the 3D tissue synced with elapsed time, not just scan-button events.
    tissueSwelling?.update(time); scanTissue?.update(time, health); vascular?.update(time, health); controls.update(); renderer.render(scene, camera);
});


// Localized tissue edema: deform the actual GLB brain mesh rather than scaling the whole brain.
// A deliberately exaggerated teaching effect; this is not patient-specific anatomy.
function createTissueSwelling(model, brainSize) {
    model.updateMatrixWorld(true);
    const entries = [];
    const temp = new THREE.Vector3();
    const rootInverse = new THREE.Matrix4().copy(modelRoot.matrixWorld).invert();
    model.traverse(mesh => {
        if (!mesh.isMesh || !mesh.geometry?.attributes?.position) return;
        // Preserve the original geometry so starting a new patient can restore it.
        mesh.geometry = mesh.geometry.clone();
        const attribute = mesh.geometry.attributes.position;
        const original = new Float32Array(attribute.array);
        const points = new Float32Array(original.length);
        const transform = new THREE.Matrix4().multiplyMatrices(rootInverse, mesh.matrixWorld);
        for (let i = 0; i < original.length; i += 3) {
            temp.set(original[i], original[i + 1], original[i + 2]).applyMatrix4(transform);
            points.set([temp.x, temp.y, temp.z], i);
        }
        const inverseRotation = new THREE.Matrix3().setFromMatrix4(transform).invert();
        entries.push({ mesh, attribute, original, points, weights: new Float32Array(original.length / 3), inverseRotation, offset: new THREE.Vector3() });
    });
    const minDim = Math.max(.01, Math.min(brainSize.x, brainSize.y, brainSize.z));
    const spread = Math.max(minDim * .34, .01);
    const maxBulge = minDim * .15;
    let severity = 0, applied = -1, active = false;
    function setCase(anchor, type) {
        // Find the closest visible brain surface point to the damaged vessel.
        let best = Infinity, closest = new THREE.Vector3();
        for (const e of entries) {
            const pts = e.points;
            for (let i = 0; i < pts.length; i += 3) {
                const dx = pts[i] - anchor.x, dy = pts[i + 1] - anchor.y, dz = pts[i + 2] - anchor.z;
                const d = dx * dx + dy * dy + dz * dz;
                if (d < best) { best = d; closest.set(pts[i], pts[i + 1], pts[i + 2]); }
            }
        }
        // A single displacement direction in model space means duplicate vertices at
        // identical positions move identically, even across UV/material seams.
        // Individual triangle normals must never determine their own displacement.
        const direction = closest.clone().sub(new THREE.Vector3(0, 0, 0));
        if (direction.lengthSq() < 1e-8) direction.set(0, 1, 0);
        direction.normalize();
        for (const e of entries) {
            e.offset.copy(direction).applyMatrix3(e.inverseRotation).normalize();
        }
        // A wider Gaussian makes the actual brain surface visibly swell without a hard seam.
        for (const e of entries) {
            const pts = e.points;
            for (let i = 0, j = 0; i < pts.length; i += 3, j++) {
                const dx = pts[i] - closest.x, dy = pts[i + 1] - closest.y, dz = pts[i + 2] - closest.z;
                e.weights[j] = Math.exp(-(dx * dx + dy * dy + dz * dz) / (2 * spread * spread));
            }
        }
        active = true; severity = 0; applied = -1;
        update(0, true);
    }
    function setSeverity(value) { severity = THREE.MathUtils.clamp(value, 0, 1); }
    function update(time, force = false) {
        if (!active) return;
        // The animation loop refreshes the tissue every frame, even if no scan is used.
        // Swelling becomes visible early, but is strongest as tissue health falls.
        const amount = Math.pow(severity, .48);
        if (!force && Math.abs(amount - applied) < .00001) return;
        applied = amount;
        for (const e of entries) {
            const a = e.attribute, orig = e.original, weights = e.weights;
            const offset = e.offset;
            for (let j = 0, i = 0; j < weights.length; j++, i += 3) {
                const bulge = maxBulge * amount * weights[j];
                a.array[i] = orig[i] + offset.x * bulge;
                a.array[i + 1] = orig[i + 1] + offset.y * bulge;
                a.array[i + 2] = orig[i + 2] + offset.z * bulge;
            }
            a.needsUpdate = true;
            // Preserve imported smoothed normals: recomputing normals per triangle
            // creates visible lighting seams on non-indexed GLB geometry.
            e.mesh.geometry.computeBoundingSphere();
        }
    }
    return { setCase, setSeverity, update };
}

// Different scans reveal different clues in the same fictional case.
// These are stylized 3D overlays, not medical CT/MRI image reconstructions.
function applyScanAppearance(mode) {
    for (const item of brainMaterials) {
        const { mat, color, opacity, inner } = item;
        if (mode === 'ct') {
            mat.color.set(inner ? 0x9ba7b4 : 0xb7c0c9);
            mat.opacity = inner ? .78 : .32;
        } else if (mode === 'mri') {
            mat.color.set(inner ? 0x5c7494 : 0x819cb7);
            mat.opacity = inner ? .72 : .20;
        } else {
            mat.color.copy(color);
            mat.opacity = opacity;
        }
    }
    scanTissue?.setMode(mode);
}
function createScanTissue(size) {
    const group = new THREE.Group();
    const scale = Math.max(.1, Math.min(size.x, size.y, size.z));
    const bleedMaterial = new THREE.MeshBasicMaterial({ color: 0xf3f6ff, transparent: true, opacity: .80, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
    const injuryMaterial = new THREE.MeshBasicMaterial({ color: 0xffd35c, transparent: true, opacity: .62, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
    const haloMaterial = new THREE.MeshBasicMaterial({ color: 0xff873f, transparent: true, opacity: .16, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
    const geometry = new THREE.IcosahedronGeometry(1, 3);
    const core = new THREE.Mesh(geometry, bleedMaterial);
    const halo = new THREE.Mesh(geometry, haloMaterial);
    core.renderOrder = 1500; halo.renderOrder = 1499;
    group.add(halo, core);
    let type = 'ischemic', mode = 'none';
    function setCase(point, stroke) { group.position.copy(point); type = stroke; update(0, 100); setMode(mode); }
    function setMode(value) {
        mode = value; group.visible = mode === 'ct' || mode === 'mri';
        if (mode === 'ct') {
            // A noncontrast CT highlights blood, not every early blockage.
            core.visible = type === 'hemorrhagic'; halo.visible = type === 'hemorrhagic';
            core.material.color.setHex(0xf8f9fc); core.material.opacity = .87;
        } else if (mode === 'mri') {
            core.visible = true; halo.visible = true;
            core.material.color.setHex(type === 'hemorrhagic' ? 0xff6d75 : 0xffd35c);
            core.material.opacity = .78;
        }
    }
    function update(time, health) {
        const severity = THREE.MathUtils.clamp((100 - health) / 100, 0, 1);
        const r = scale * (.045 + severity * .09);
        core.scale.set(r * 1.3, r * .85, r * 1.05);
        halo.scale.setScalar(r * 2.25);
        halo.material.opacity = .09 + severity * .14;
    }
    return { group, setCase, setMode, update };
}
