import * as THREE from 'three';

// Stylized teaching geometry, not a reconstruction of patient vasculature.
export function createVascularNetwork(size) {
  const group = new THREE.Group();
  const vessels = [];
  const cyan = new THREE.MeshBasicMaterial({ color: 0x30eaff, transparent: true, opacity: .95, depthTest: false, depthWrite: false });
  const blue = new THREE.MeshBasicMaterial({ color: 0x4b9eff, transparent: true, opacity: .9, depthTest: false, depthWrite: false });
  const glow = new THREE.MeshBasicMaterial({ color: 0x49eaff, transparent: true, opacity: .15, depthTest: false, depthWrite: false });
  const dotMat = new THREE.MeshBasicMaterial({ color: 0xe1ffff, transparent: true, opacity: 1, depthTest: false, depthWrite: false });
  const S = (p) => new THREE.Vector3(p[0] * size.x, p[1] * size.y, p[2] * size.z);
  const definitions = [
    ['Central trunk', [[0, -.39, .03], [0, -.28, .05], [0, -.16, .08], [0, -.04, .09]]],
    ['Left main artery', [[0, -.04, .09], [-.10, .01, .12], [-.22, .05, .15], [-.33, .10, .12]]],
    ['Right main artery', [[0, -.04, .09], [.10, .01, .12], [.22, .05, .15], [.33, .10, .12]]],
    ['Left frontal branch', [[-.22, .05, .15], [-.27, .18, .18], [-.23, .31, .12], [-.13, .40, .03]]],
    ['Right frontal branch', [[.22, .05, .15], [.27, .18, .18], [.23, .31, .12], [.13, .40, .03]]],
    ['Left temporal branch', [[-.22, .05, .15], [-.37, -.03, .11], [-.43, -.13, .02], [-.40, -.23, -.06]]],
    ['Right temporal branch', [[.22, .05, .15], [.37, -.03, .11], [.43, -.13, .02], [.40, -.23, -.06]]],
    ['Left posterior branch', [[-.33, .10, .12], [-.39, .20, .03], [-.33, .30, -.14], [-.22, .34, -.23]]],
    ['Right posterior branch', [[.33, .10, .12], [.39, .20, .03], [.33, .30, -.14], [.22, .34, -.23]]],
    ['Anterior communicating branch', [[-.13, .40, .03], [0, .43, .05], [.13, .40, .03]]],
    ['Left superior branch', [[-.27, .18, .18], [-.18, .25, .27], [-.06, .29, .32]]],
    ['Right superior branch', [[.27, .18, .18], [.18, .25, .27], [.06, .29, .32]]]
  ];
  definitions.forEach(([name, points], index) => {
    const curve = new THREE.CatmullRomCurve3(points.map(S));
    const radius = Math.max(0.75, Math.min(size.x, size.y, size.z) * (index < 3 ? .008 : .005));
    const core = new THREE.Mesh(new THREE.TubeGeometry(curve, 44, radius, 7, false), index % 2 ? blue : cyan);
    core.renderOrder = 12;
    core.userData.vesselIndex = index;
    group.add(core);
    const halo = new THREE.Mesh(new THREE.TubeGeometry(curve, 44, radius * 2.8, 7, false), glow);
    halo.renderOrder = 11; group.add(halo);
    const particles = [];
    for (let j = 0; j < 5; j++) {
      const dot = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.25, 7, 6), dotMat);
      dot.renderOrder = 13; group.add(dot);
      particles.push({ mesh: dot, offset: j / 5 });
    }
    vessels.push({ name, index, curve, core, halo, particles });
  });
  // Fine tissue-feeding branches: stylized capillary routes extending inward
  // from the major arteries. Flow inherits the parent vessel's blockage state.
  const capillaries = [];
  const fineMat = new THREE.MeshBasicMaterial({ color: 0x57d9ff, transparent: true, opacity: .38, depthTest: false, depthWrite: false });
  const fineDot = new THREE.MeshBasicMaterial({ color: 0xb9ffff, transparent: true, opacity: .9, depthTest: false, depthWrite: false });
  const smallRadius = Math.max(.08, Math.min(size.x, size.y, size.z) * .00115);
  vessels.forEach((parent, index) => {
    for (let branch = 0; branch < 3; branch++) {
      const from = .20 + branch * .28;
      const origin = parent.curve.getPointAt(from);
      const tangent = parent.curve.getTangentAt(from).normalize();
      const inward = origin.clone().multiplyScalar(-.16);
      const sideways = new THREE.Vector3().crossVectors(tangent, new THREE.Vector3(0, 0, 1)).normalize();
      const sign = branch % 2 ? 1 : -1;
      const end = origin.clone().add(inward).addScaledVector(sideways, sign * Math.min(size.x, size.y) * .045);
      const mid = origin.clone().lerp(end, .53).addScaledVector(tangent, Math.min(size.x, size.y) * .025);
      const path = new THREE.QuadraticBezierCurve3(origin, mid, end);
      const tube = new THREE.Mesh(new THREE.TubeGeometry(path, 16, smallRadius, 5, false), fineMat);
      tube.renderOrder = 15; group.add(tube);
      const dots = [];
      for (let j = 0; j < 3; j++) {
        const mesh = new THREE.Mesh(new THREE.SphereGeometry(smallRadius * 1.8, 5, 4), fineDot);
        mesh.renderOrder = 16; group.add(mesh); dots.push({ mesh, offset: j / 3 });
      }
      capillaries.push({ parent: index, from, path, dots });
    }
  });
  group.visible = false;
  let blockedIndex = -1;
  let strokeType = 'ischemic';
  const blockageMarker = new THREE.Mesh(new THREE.SphereGeometry(Math.max(.9, Math.min(size.x, size.y, size.z) * .016), 12, 10), new THREE.MeshBasicMaterial({ color: 0xff674c, transparent: true, opacity: 1, depthTest: false, depthWrite: false }));
  // Transparent pass ensures the marker is drawn AFTER translucent brain tissue.
  blockageMarker.renderOrder = 1000;
  group.add(blockageMarker);
  blockageMarker.visible = false;
  function setBlockage(index, type = 'ischemic') {
    strokeType = type;
    blockedIndex = index;
    blockageMarker.visible = false;
    if (index >= 0 && vessels[index]) blockageMarker.position.copy(vessels[index].curve.getPointAt(.52));
    blockageMarker.material.color.setHex(type === 'hemorrhagic' ? 0xff365d : 0xffa34c);
    ruptureGroup.visible = false;
    if (index >= 0 && vessels[index]) {
      const curve = vessels[index].curve;
      const origin = curve.getPointAt(.52);
      ruptureGroup.position.copy(origin);
      const tangent = curve.getTangentAt(.52).normalize();
      const normal = new THREE.Vector3(0, 0, 1);
      if (Math.abs(tangent.dot(normal)) > .9) normal.set(0, 1, 0);
      const radial = new THREE.Vector3().crossVectors(tangent, normal).normalize();
      ruptureGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), radial);
      ruptureGroup.userData.radial = radial;
    }
  }
  // The rupture is a stylized educational visualization, not anatomical imaging.
  // A jagged breach, a localized extravascular pool, and moving blood droplets
  // make hemorrhage distinguishable from an arterial occlusion.
  const ruptureGroup = new THREE.Group();
  group.add(ruptureGroup);
  ruptureGroup.renderOrder = 17;
  const bloodMaterial = new THREE.MeshBasicMaterial({ color: 0xff3153, transparent: true, opacity: .62, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
  const pool = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), bloodMaterial.clone());
  pool.material.opacity = .22; pool.renderOrder = 995; ruptureGroup.add(pool);
  const breach = new THREE.Mesh(new THREE.TorusGeometry(1, .25, 6, 11), new THREE.MeshBasicMaterial({ color: 0xff2045, transparent: true, opacity: .94, depthTest: false, depthWrite: false, side: THREE.DoubleSide }));
  breach.renderOrder = 1003; ruptureGroup.add(breach);
  const dropletGeometry = new THREE.SphereGeometry(1, 6, 5);
  const droplets = [];
  for (let i = 0; i < 34; i++) {
    const material = new THREE.MeshBasicMaterial({ color: i % 4 === 0 ? 0xff8092 : 0xff3153, transparent: true, opacity: .85, depthTest: false, depthWrite: false });
    const mesh = new THREE.Mesh(dropletGeometry, material); mesh.renderOrder = 1002; ruptureGroup.add(mesh);
    const angle = i * 2.399963229728653;
    const elevation = ((i * 13) % 19) / 19 * 1.3 - .5;
    const direction = new THREE.Vector3(Math.cos(angle), Math.sin(angle) * .6 + elevation, Math.sin(angle));
    direction.normalize();
    droplets.push({ mesh, direction, phase: (i * .61803398875) % 1, speed: .65 + (i % 7) * .08 });
  }
  const ruptureSize = Math.max(.9, Math.min(size.x, size.y, size.z) * .016);
  ruptureGroup.scale.setScalar(ruptureSize);
  ruptureGroup.visible = false;
  function getBlockage() { return blockedIndex; }

  // Occlusion: particles never reappear downstream; upstream particles stop at the clot.
  // Hemorrhage: particles still travel upstream, with a pulsing rupture indicator.
  function update(time, health = 100) {
    if (!group.visible) return;
    vessels.forEach(v => v.particles.forEach(p => {
      const affected = v.index === blockedIndex;
      const isClot = affected && strokeType === 'ischemic';
      // Use a separate upstream-only animation track for a blocked vessel.
      // Modulo 1 on the original full-vessel track made particles disappear
      // past the clot and then visibly restart at the vessel's beginning.
      // This track stays entirely on the upstream side of the obstruction.
      const phase = (time * .00011 + p.offset + v.index * .07) % 1;
      const t = isClot ? phase * .50 : phase;
      p.mesh.visible = true;
      p.mesh.position.copy(v.curve.getPointAt(t));
    }));
    capillaries.forEach(c => {
      // For a complete clot, downstream tissue branches no longer receive flow.
      const noFlow = c.parent === blockedIndex && strokeType === 'ischemic' && c.from >= .52;
      c.dots.forEach(d => {
        d.mesh.visible = !noFlow;
        if (!noFlow) d.mesh.position.copy(c.path.getPointAt((time * .00018 + d.offset + c.parent * .07) % 1));
      });
    });
    if (ruptureGroup.visible) {
      const severity = THREE.MathUtils.clamp((100 - health) / 100, 0, 1);
      // Pool grows slowly as the fictional case progresses, capped for readability.
      const poolRadius = 1.25 + severity * 2.4;
      pool.scale.set(poolRadius * 1.15, poolRadius * .85, poolRadius * .68);
      pool.position.copy(ruptureGroup.userData.radial || new THREE.Vector3(0, 0, 1)).multiplyScalar((.65 + severity * .5) / ruptureSize);
      pool.material.opacity = .14 + severity * .18;
      breach.scale.setScalar(.6 + .08 * Math.sin(time * .009));
      breach.position.set(0, 0, .25);
      droplets.forEach(d => {
        const t = (time * .00026 * d.speed + d.phase) % 1;
        const distance = .45 + t * (1.65 + severity * 1.7);
        d.mesh.position.copy(d.direction).multiplyScalar(distance);
        d.mesh.position.z += .4;
        const fade = Math.sin(Math.PI * t);
        d.mesh.material.opacity = Math.max(0, fade) * .85;
        d.mesh.scale.setScalar(.07 + (1 - t) * .11);
      });
    }
    if (blockageMarker.visible) {
      const scale = strokeType === 'hemorrhagic' ? 1.25 + .24 * Math.sin(time * .008) : 1;
      blockageMarker.scale.setScalar(scale);
    }
  }
  function setMode(mode) {
    group.visible = mode === 'cta' || mode === 'mra';
    const isMra = mode === 'mra';
    blockageMarker.visible = group.visible && blockedIndex >= 0 && strokeType === 'ischemic';
    ruptureGroup.visible = group.visible && blockedIndex >= 0 && strokeType === 'hemorrhagic';
    cyan.color.setHex(isMra ? 0xa88aff : 0x30eaff);
    blue.color.setHex(isMra ? 0x7777ff : 0x4b9eff);
  }
  return { group, vessels, update, setMode, setBlockage, getBlockage };
}
