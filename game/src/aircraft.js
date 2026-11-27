// aircraft.js — the Kestrel, a twin-prop rescue plane built from primitives so
// it reads as a built machine: fuselage, nose, glass canopy, wings with
// navigation lights, tail, spinning props, landing-light cone. No copied art.
import * as THREE from 'three';
import { PALETTE } from './config.js';

export function buildAircraft() {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: PALETTE.planeBody, roughness: 0.5, metalness: 0.25, flatShading: true });
  const wingMat = new THREE.MeshStandardMaterial({ color: PALETTE.planeWing, roughness: 0.6, metalness: 0.15, flatShading: true });
  const glassMat = new THREE.MeshStandardMaterial({ color: PALETTE.planeGlass, roughness: 0.15, metalness: 0.6 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x2a2320, roughness: 0.7 });

  // Fuselage: cylinder along Z, nose cone forward (-Z is forward here).
  const fus = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.1, 9, 10), bodyMat);
  fus.rotation.x = Math.PI / 2;
  g.add(fus);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(1.5, 2.6, 10), bodyMat);
  nose.rotation.x = -Math.PI / 2; nose.position.z = -5.8;
  g.add(nose);
  const tailCone = new THREE.Mesh(new THREE.ConeGeometry(1.1, 2.2, 10), bodyMat);
  tailCone.rotation.x = Math.PI / 2; tailCone.position.z = 5.6;
  g.add(tailCone);

  // Canopy glass.
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(1.25, 12, 8), glassMat);
  canopy.scale.set(1, 0.72, 1.9); canopy.position.set(0, 1.05, -1.6);
  g.add(canopy);

  // Main wing (low wing) + wingtip nav lights.
  const wing = new THREE.Mesh(new THREE.BoxGeometry(17, 0.35, 2.6), wingMat);
  wing.position.set(0, -0.35, -0.4);
  g.add(wing);
  const navL = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6),
    new THREE.MeshStandardMaterial({ color: 0xff2a22, emissive: 0xff2a22, emissiveIntensity: 2.5 }));
  navL.position.set(-8.5, -0.3, -0.4);
  const navR = navL.clone();
  navR.material = new THREE.MeshStandardMaterial({ color: 0x2aff66, emissive: 0x2aff66, emissiveIntensity: 2.5 });
  navR.position.x = 8.5;
  g.add(navL, navR);

  // Tail: horizontal stabiliser + vertical fin with a gold stripe.
  const stab = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.28, 1.8), wingMat);
  stab.position.set(0, 0.35, 5.4);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3.2, 2.4), bodyMat);
  fin.position.set(0, 1.7, 5.6);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.7, 2.0),
    new THREE.MeshStandardMaterial({ color: 0xffc23e, roughness: 0.5 }));
  stripe.position.set(0, 2.5, 5.6);
  g.add(stab, fin, stripe);

  // Twin props on the wings, spinning around Z.
  const props = [];
  for (const side of [-1, 1]) {
    const hub = new THREE.Group();
    const engine = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.7, 2.4, 8), darkMat);
    engine.rotation.x = Math.PI / 2; engine.position.set(side * 4.2, -0.2, -1.2);
    hub.add(engine);
    const blades = new THREE.Group();
    for (let b = 0; b < 3; b++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.4, 0.12), darkMat);
      blade.rotation.z = (b * Math.PI * 2) / 3;
      blades.add(blade);
    }
    blades.position.set(side * 4.2, -0.2, -2.5);
    hub.add(blades);
    props.push(blades);
    g.add(hub);
  }

  // Landing light cone under the nose + tail beacon.
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xfff2b0, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false });
  const beam = new THREE.Mesh(new THREE.ConeGeometry(7, 42, 12, 1, true), beamMat);
  beam.rotation.x = -Math.PI / 2 - 0.12; beam.position.set(0, -1.2, -26);
  g.add(beam);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6),
    new THREE.MeshStandardMaterial({ color: 0xff3020, emissive: 0xff3020, emissiveIntensity: 3 }));
  beacon.position.set(0, 1.6, 5.2);
  g.add(beacon);

  // Rescue cross on the fuselage side.
  const crossMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.6, 0.5), crossMat);
  crossV.position.set(1.52, 0.1, 1.2);
  const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.5, 1.6), crossMat);
  crossH.position.set(1.52, 0.1, 1.2);
  const crossV2 = crossV.clone(); crossV2.position.x = -1.52;
  const crossH2 = crossH.clone(); crossH2.position.x = -1.52;
  g.add(crossV, crossH, crossV2, crossH2);

  g.userData.props = props;
  g.userData.beacon = beacon;
  return g;
}
