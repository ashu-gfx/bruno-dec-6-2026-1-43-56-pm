import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type { GarmentSlot, LookItem } from '../data/lookbook';
import {
  getContactShadowTexture,
  getFabricDetailTextures,
  type FabricWeaveKind,
} from './proceduralTextures';

export interface LoadedHumanModel {
  group: THREE.Group;
  modelRoot: THREE.Group;
  hotspotAnchors: Record<string, THREE.Object3D>;
  interactiveMeshes: THREE.Mesh[];
  materials: THREE.Material[];
  geometries: THREE.BufferGeometry[];
  dispose: () => void;
  updateIdle: (elapsed: number, phase: number) => void;
  replaceWithExternalObject: (obj: THREE.Object3D) => void;
}

const sharedGltfLoader = new GLTFLoader();
sharedGltfLoader.setMeshoptDecoder(MeshoptDecoder);

const _p0 = new THREE.Vector3();
const _p1 = new THREE.Vector3();
const _curDir = new THREE.Vector3();
const _targetDir = new THREE.Vector3();
const _axis = new THREE.Vector3();
const _worldDelta = new THREE.Quaternion();
const _parentWorldQ = new THREE.Quaternion();
const _parentWorldQInv = new THREE.Quaternion();

function aimBoneWorldDirection(
  root: THREE.Object3D,
  bone: THREE.Object3D | undefined,
  childBone: THREE.Object3D | undefined,
  desiredWorldDir: THREE.Vector3
) {
  if (!bone || !childBone || !bone.parent) return;
  root.updateMatrixWorld(true);
  bone.getWorldPosition(_p0);
  childBone.getWorldPosition(_p1);
  _curDir.subVectors(_p1, _p0);
  if (_curDir.lengthSq() < 1e-6) return;
  _curDir.normalize();

  _targetDir.copy(desiredWorldDir).normalize();
  _worldDelta.setFromUnitVectors(_curDir, _targetDir);

  bone.parent.getWorldQuaternion(_parentWorldQ);
  _parentWorldQInv.copy(_parentWorldQ).invert();

  bone.quaternion.premultiply(_parentWorldQ);
  bone.quaternion.premultiply(_worldDelta);
  bone.quaternion.premultiply(_parentWorldQInv);
  bone.updateMatrixWorld(true);
}

function rotateBoneWorldAxis(
  root: THREE.Object3D,
  bone: THREE.Object3D | undefined,
  worldAxis: THREE.Vector3,
  angleRad: number
) {
  if (!bone || !bone.parent || Math.abs(angleRad) < 1e-5) return;
  root.updateMatrixWorld(true);
  _axis.copy(worldAxis).normalize();
  _worldDelta.setFromAxisAngle(_axis, angleRad);

  bone.parent.getWorldQuaternion(_parentWorldQ);
  _parentWorldQInv.copy(_parentWorldQ).invert();

  bone.quaternion.premultiply(_parentWorldQ);
  bone.quaternion.premultiply(_worldDelta);
  bone.quaternion.premultiply(_parentWorldQInv);
  bone.updateMatrixWorld(true);
}

interface EditorialPoseSpec {
  pelvisTiltZ: number;
  pelvisYawY: number;
  spinePitchX: number;
  spineTiltZ: number;
  spineYawY: number;
  headPitchX: number;
  headYawY: number;
  headTiltZ: number;
  lThigh: [number, number, number];
  lCalf: [number, number, number];
  lFoot: [number, number, number];
  rThigh: [number, number, number];
  rCalf: [number, number, number];
  rFoot: [number, number, number];
  lUpper: [number, number, number];
  lFore: [number, number, number];
  lHand: [number, number, number];
  rUpper: [number, number, number];
  rFore: [number, number, number];
  rHand: [number, number, number];
  fingerCurl: number;
}

const EDITORIAL_POSES: EditorialPoseSpec[] = [
  // Look 01 (leather) — Casual right-hand-in-pocket contrapposto
  {
    pelvisTiltZ: 0.055,
    pelvisYawY: 0.1,
    spinePitchX: -0.02,
    spineTiltZ: -0.045,
    spineYawY: -0.05,
    headPitchX: -0.04,
    headYawY: -0.1,
    headTiltZ: 0.035,
    lThigh: [0.12, -0.97, 0.15],
    lCalf: [0.06, -0.97, -0.12],
    lFoot: [0.14, 0.02, 0.99],
    rThigh: [-0.03, -0.99, -0.02],
    rCalf: [-0.02, -0.99, 0.02],
    rFoot: [-0.08, 0.0, 0.99],
    lUpper: [0.24, -0.96, 0.08],
    lFore: [0.16, -0.94, 0.25],
    lHand: [0.06, -0.95, 0.28],
    rUpper: [-0.28, -0.93, -0.2],
    rFore: [-0.05, -0.84, 0.54],
    rHand: [0.1, -0.92, 0.36],
    fingerCurl: 0.26,
  },
  // Look 02 (track) — Dynamic editorial runway stride
  {
    pelvisTiltZ: -0.03,
    pelvisYawY: -0.14,
    spinePitchX: 0.02,
    spineTiltZ: 0.02,
    spineYawY: 0.1,
    headPitchX: -0.03,
    headYawY: 0.12,
    headTiltZ: -0.02,
    lThigh: [0.07, -0.94, 0.27],
    lCalf: [0.05, -0.98, 0.06],
    lFoot: [0.06, 0.02, 0.99],
    rThigh: [-0.07, -0.94, -0.23],
    rCalf: [-0.04, -0.92, -0.32],
    rFoot: [-0.04, -0.22, 0.97],
    lUpper: [0.22, -0.92, -0.26],
    lFore: [0.16, -0.96, -0.08],
    lHand: [0.08, -0.97, 0.14],
    rUpper: [-0.22, -0.9, 0.34],
    rFore: [-0.04, -0.78, 0.62],
    rHand: [0.04, -0.82, 0.57],
    fingerCurl: 0.24,
  },
  // Look 03 (denim — Centerpiece) — Balanced relaxed studio stance
  {
    pelvisTiltZ: -0.035,
    pelvisYawY: 0.04,
    spinePitchX: -0.01,
    spineTiltZ: 0.03,
    spineYawY: 0.03,
    headPitchX: -0.03,
    headYawY: -0.04,
    headTiltZ: 0.02,
    lThigh: [0.11, -0.99, 0.03],
    lCalf: [0.07, -0.99, 0.02],
    lFoot: [0.12, 0.0, 0.99],
    rThigh: [-0.09, -0.99, -0.02],
    rCalf: [-0.06, -0.99, -0.02],
    rFoot: [-0.1, 0.0, 0.99],
    lUpper: [0.24, -0.96, 0.07],
    lFore: [0.15, -0.94, 0.25],
    lHand: [0.04, -0.96, 0.26],
    rUpper: [-0.27, -0.95, -0.05],
    rFore: [-0.12, -0.89, 0.42],
    rHand: [-0.02, -0.93, 0.36],
    fingerCurl: 0.2,
  },
  // Look 04 (poplin) — Tailored gallery cross-waist pose
  {
    pelvisTiltZ: 0.035,
    pelvisYawY: -0.09,
    spinePitchX: -0.025,
    spineTiltZ: -0.025,
    spineYawY: 0.04,
    headPitchX: -0.02,
    headYawY: 0.1,
    headTiltZ: -0.03,
    lThigh: [0.06, -0.99, 0.04],
    lCalf: [0.04, -0.99, 0.02],
    lFoot: [0.08, 0.0, 0.99],
    rThigh: [-0.07, -0.98, 0.08],
    rCalf: [-0.05, -0.98, -0.06],
    rFoot: [-0.1, 0.0, 0.99],
    lUpper: [0.25, -0.95, -0.12],
    lFore: [0.06, -0.86, 0.48],
    lHand: [-0.04, -0.91, 0.41],
    rUpper: [-0.24, -0.93, 0.16],
    rFore: [0.58, -0.56, 0.59],
    rHand: [0.72, -0.35, 0.59],
    fingerCurl: 0.22,
  },
  // Look 05 (bare) — Editorial relaxed folded arms
  {
    pelvisTiltZ: 0.045,
    pelvisYawY: 0.08,
    spinePitchX: 0.01,
    spineTiltZ: -0.035,
    spineYawY: -0.04,
    headPitchX: -0.02,
    headYawY: -0.07,
    headTiltZ: 0.04,
    lThigh: [0.1, -0.97, 0.12],
    lCalf: [0.06, -0.97, -0.1],
    lFoot: [0.12, 0.0, 0.99],
    rThigh: [-0.05, -0.99, -0.03],
    rCalf: [-0.03, -0.99, 0.02],
    rFoot: [-0.1, 0.0, 0.99],
    lUpper: [0.25, -0.89, 0.33],
    lFore: [-0.78, -0.28, 0.56],
    lHand: [-0.88, -0.12, 0.46],
    rUpper: [-0.26, -0.9, 0.29],
    rFore: [0.76, -0.38, 0.52],
    rHand: [0.88, -0.18, 0.44],
    fingerCurl: 0.25,
  },
  // Look 06 (steel) — Three-quarter over-shoulder profile
  {
    pelvisTiltZ: -0.04,
    pelvisYawY: 0.28,
    spinePitchX: -0.015,
    spineTiltZ: 0.03,
    spineYawY: 0.08,
    headPitchX: -0.02,
    headYawY: -0.32,
    headTiltZ: -0.02,
    lThigh: [0.14, -0.96, 0.16],
    lCalf: [0.08, -0.97, -0.11],
    lFoot: [0.16, 0.0, 0.98],
    rThigh: [-0.06, -0.99, -0.05],
    rCalf: [-0.04, -0.99, 0.04],
    rFoot: [-0.08, 0.0, 0.99],
    lUpper: [0.3, -0.93, -0.15],
    lFore: [0.08, -0.84, 0.52],
    lHand: [-0.1, -0.91, 0.4],
    rUpper: [-0.22, -0.96, -0.05],
    rFore: [-0.16, -0.94, 0.22],
    rHand: [-0.06, -0.96, 0.25],
    fingerCurl: 0.22,
  },
  // Look 07 (espresso) — Streetwear hoodie slouch & kangaroo pocket stance
  {
    pelvisTiltZ: 0.02,
    pelvisYawY: -0.06,
    spinePitchX: 0.055,
    spineTiltZ: -0.02,
    spineYawY: 0.04,
    headPitchX: 0.04,
    headYawY: 0.06,
    headTiltZ: 0.02,
    lThigh: [0.14, -0.98, 0.06],
    lCalf: [0.1, -0.98, -0.03],
    lFoot: [0.16, 0.0, 0.98],
    rThigh: [-0.13, -0.98, -0.04],
    rCalf: [-0.09, -0.98, 0.02],
    rFoot: [-0.14, 0.0, 0.99],
    lUpper: [0.35, -0.91, -0.08],
    lFore: [-0.36, -0.74, 0.56],
    lHand: [-0.46, -0.68, 0.57],
    rUpper: [-0.35, -0.91, -0.08],
    rFore: [0.36, -0.74, 0.56],
    rHand: [0.46, -0.68, 0.57],
    fingerCurl: 0.3,
  },
  // Look 08 (fleece) — Hand-on-hip asymmetric editorial contrapposto
  {
    pelvisTiltZ: -0.06,
    pelvisYawY: -0.1,
    spinePitchX: -0.02,
    spineTiltZ: 0.05,
    spineYawY: 0.06,
    headPitchX: -0.05,
    headYawY: 0.11,
    headTiltZ: -0.035,
    lThigh: [0.14, -0.96, 0.13],
    lCalf: [0.08, -0.97, -0.1],
    lFoot: [0.14, 0.0, 0.99],
    rThigh: [-0.04, -0.99, -0.02],
    rCalf: [-0.02, -0.99, 0.02],
    rFoot: [-0.1, 0.0, 0.99],
    lUpper: [0.48, -0.83, -0.18],
    lFore: [-0.44, -0.72, 0.53],
    lHand: [-0.52, -0.64, 0.56],
    rUpper: [-0.2, -0.97, 0.1],
    rFore: [-0.14, -0.94, 0.26],
    rHand: [-0.06, -0.96, 0.25],
    fingerCurl: 0.24,
  },
  // Look 09 (cobalt) — Asymmetric collar/zip editorial stance
  {
    pelvisTiltZ: 0.03,
    pelvisYawY: 0.12,
    spinePitchX: -0.015,
    spineTiltZ: -0.025,
    spineYawY: -0.06,
    headPitchX: 0.03,
    headYawY: -0.11,
    headTiltZ: 0.025,
    lThigh: [0.11, -0.98, 0.09],
    lCalf: [0.07, -0.98, -0.06],
    lFoot: [0.12, 0.0, 0.99],
    rThigh: [-0.11, -0.98, -0.07],
    rCalf: [-0.07, -0.98, 0.05],
    rFoot: [-0.12, 0.0, 0.99],
    lUpper: [0.24, -0.96, 0.08],
    lFore: [0.15, -0.94, 0.27],
    lHand: [0.05, -0.95, 0.28],
    rUpper: [-0.42, -0.78, 0.46],
    rFore: [0.46, 0.52, 0.72],
    rHand: [0.42, 0.6, 0.68],
    fingerCurl: 0.28,
  },
];

/**
 * Applies a distinct, grounded high-fashion editorial pose to each Biped model.
 */
function poseEditorialStance(root: THREE.Object3D, lookIndex: number) {
  const spec = EDITORIAL_POSES[lookIndex % EDITORIAL_POSES.length];

  const pelvis = root.getObjectByName('Bip01 Pelvis');
  const spine1 = root.getObjectByName('Bip01 Spine1');
  const spine2 = root.getObjectByName('Bip01 Spine2');
  const head = root.getObjectByName('Bip01 Head');

  // Torso & pelvis posture
  rotateBoneWorldAxis(root, pelvis, new THREE.Vector3(0, 0, 1), spec.pelvisTiltZ);
  rotateBoneWorldAxis(root, pelvis, new THREE.Vector3(0, 1, 0), spec.pelvisYawY);

  rotateBoneWorldAxis(root, spine1, new THREE.Vector3(1, 0, 0), spec.spinePitchX * 0.55);
  rotateBoneWorldAxis(root, spine1, new THREE.Vector3(0, 0, 1), spec.spineTiltZ * 0.5);
  rotateBoneWorldAxis(root, spine1, new THREE.Vector3(0, 1, 0), spec.spineYawY * 0.5);

  rotateBoneWorldAxis(root, spine2, new THREE.Vector3(1, 0, 0), spec.spinePitchX * 0.45);
  rotateBoneWorldAxis(root, spine2, new THREE.Vector3(0, 0, 1), spec.spineTiltZ * 0.5);
  rotateBoneWorldAxis(root, spine2, new THREE.Vector3(0, 1, 0), spec.spineYawY * 0.5);

  // Legs & grounded feet
  const lThigh = root.getObjectByName('Bip01 L Thigh');
  const lCalf = root.getObjectByName('Bip01 L Calf');
  const lFoot = root.getObjectByName('Bip01 L Foot');
  const lToe = root.getObjectByName('Bip01 L Toe0');

  const rThigh = root.getObjectByName('Bip01 R Thigh');
  const rCalf = root.getObjectByName('Bip01 R Calf');
  const rFoot = root.getObjectByName('Bip01 R Foot');
  const rToe = root.getObjectByName('Bip01 R Toe0');

  aimBoneWorldDirection(root, lThigh, lCalf, new THREE.Vector3(...spec.lThigh));
  aimBoneWorldDirection(root, lCalf, lFoot, new THREE.Vector3(...spec.lCalf));
  aimBoneWorldDirection(root, lFoot, lToe, new THREE.Vector3(...spec.lFoot));

  aimBoneWorldDirection(root, rThigh, rCalf, new THREE.Vector3(...spec.rThigh));
  aimBoneWorldDirection(root, rCalf, rFoot, new THREE.Vector3(...spec.rCalf));
  aimBoneWorldDirection(root, rFoot, rToe, new THREE.Vector3(...spec.rFoot));

  // Arms & wrists
  const lUpper = root.getObjectByName('Bip01 L UpperArm');
  const lFore = root.getObjectByName('Bip01 L Forearm');
  const lHand = root.getObjectByName('Bip01 L Hand');
  const lMidFinger = root.getObjectByName('Bip01 L Finger2');

  const rUpper = root.getObjectByName('Bip01 R UpperArm');
  const rFore = root.getObjectByName('Bip01 R Forearm');
  const rHand = root.getObjectByName('Bip01 R Hand');
  const rMidFinger = root.getObjectByName('Bip01 R Finger2');

  aimBoneWorldDirection(root, lUpper, lFore, new THREE.Vector3(...spec.lUpper));
  aimBoneWorldDirection(root, lFore, lHand, new THREE.Vector3(...spec.lFore));
  aimBoneWorldDirection(root, lHand, lMidFinger, new THREE.Vector3(...spec.lHand));

  aimBoneWorldDirection(root, rUpper, rFore, new THREE.Vector3(...spec.rUpper));
  aimBoneWorldDirection(root, rFore, rHand, new THREE.Vector3(...spec.rFore));
  aimBoneWorldDirection(root, rHand, rMidFinger, new THREE.Vector3(...spec.rHand));

  // Head angle
  rotateBoneWorldAxis(root, head, new THREE.Vector3(1, 0, 0), spec.headPitchX);
  rotateBoneWorldAxis(root, head, new THREE.Vector3(0, 1, 0), spec.headYawY);
  rotateBoneWorldAxis(root, head, new THREE.Vector3(0, 0, 1), spec.headTiltZ);
}

function normalizeToStudioFloor(obj: THREE.Object3D, targetHeight = 1.78) {
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  if (size.y > 0.001) {
    const scale = targetHeight / size.y;
    obj.scale.multiplyScalar(scale);
    obj.updateMatrixWorld(true);
  }

  const scaledBox = new THREE.Box3().setFromObject(obj);
  const scaledCenter = new THREE.Vector3();
  scaledBox.getCenter(scaledCenter);

  // Pivot bottom-center at (0, 0, 0)
  obj.position.x -= scaledCenter.x;
  obj.position.z -= scaledCenter.z;
  obj.position.y -= scaledBox.min.y;
  obj.updateMatrixWorld(true);
}

interface FabricProfile {
  weave: FabricWeaveKind;
  roughness: number;
  normalScale: number;
  sheen: number;
  sheenRoughness: number;
  sheenTint: string;
  clearcoat: number;
  clearcoatRoughness: number;
  specularIntensity: number;
}

function getFabricProfileForLook(look: LookItem): FabricProfile {
  switch (look.id) {
    case 'look-slate': // Leather jacket & olive twill
      return {
        weave: 'leather',
        roughness: 0.48,
        normalScale: 0.44,
        sheen: 0.1,
        sheenRoughness: 0.72,
        sheenTint: '#7a808c',
        clearcoat: 0.14,
        clearcoatRoughness: 0.46,
        specularIntensity: 0.72,
      };
    case 'look-track': // Crimson technical tricot
    case 'look-cobalt': // Cobalt technical shell
      return {
        weave: 'technical',
        roughness: 0.56,
        normalScale: 0.36,
        sheen: 0.18,
        sheenRoughness: 0.68,
        sheenTint: '#b8c3d6',
        clearcoat: 0.03,
        clearcoatRoughness: 0.6,
        specularIntensity: 0.54,
      };
    case 'look-bare': // Oatmeal merino knit
    case 'look-moss': // Heavyweight espresso fleece
    case 'look-fleece': // Sand brushed fleece
      return {
        weave: 'knit',
        roughness: 0.88,
        normalScale: 0.48,
        sheen: 0.26,
        sheenRoughness: 0.86,
        sheenTint: '#c8bfb2',
        clearcoat: 0,
        clearcoatRoughness: 1,
        specularIntensity: 0.28,
      };
    default: // Twill / Selvedge denim / Oxford poplin (denim, poplin, steel)
      return {
        weave: 'twill',
        roughness: 0.8,
        normalScale: 0.42,
        sheen: 0.22,
        sheenRoughness: 0.82,
        sheenTint: '#b9c4d6',
        clearcoat: 0,
        clearcoatRoughness: 1,
        specularIntensity: 0.36,
      };
  }
}

/**
 * Upgrades GLB materials to physically-based MeshPhysicalMaterial with
 * seamless micro-weave normals, micro-roughness, fabric grazing sheen,
 * and natural human skin & hair response.
 */
function configureModelMaterials(
  obj: THREE.Object3D,
  look: LookItem,
  castShadows: boolean,
  maxAnisotropy: number
) {
  const profile = getFabricProfileForLook(look);
  const clothDetail = getFabricDetailTextures(profile.weave, maxAnisotropy);
  const skinDetail = getFabricDetailTextures('skin', maxAnisotropy);

  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = castShadows;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;

    const srcMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const upgraded = srcMats.map((rawMat) => {
      if (!rawMat) return rawMat;
      const src = rawMat as THREE.MeshStandardMaterial;
      const matName = (src.name || '').toLowerCase();

      if (src.map) {
        src.map.colorSpace = THREE.SRGBColorSpace;
        src.map.anisotropy = maxAnisotropy;
        src.map.needsUpdate = true;
      }

      const isHead = matName.includes('head');
      const isOpacity = matName.includes('opacity');

      if (isOpacity) {
        const hairMat = new THREE.MeshPhysicalMaterial({
          name: src.name,
          map: src.map,
          color: src.color ? src.color.clone() : new THREE.Color('#ffffff'),
          alphaTest: 0.42,
          transparent: false,
          opacity: 1,
          depthWrite: true,
          depthTest: true,
          side: THREE.DoubleSide,
          roughness: 0.66,
          metalness: 0,
          sheen: 0.14,
          sheenRoughness: 0.68,
          sheenColor: new THREE.Color('#cfc6be'),
          envMapIntensity: 0.38,
        });
        src.dispose();
        return hairMat;
      }

      if (isHead) {
        const headMat = new THREE.MeshPhysicalMaterial({
          name: src.name,
          map: src.map,
          color: src.color ? src.color.clone() : new THREE.Color('#ffffff'),
          normalMap: src.normalMap || skinDetail.normalMap,
          normalScale: new THREE.Vector2(0.11, 0.11),
          roughnessMap: src.roughnessMap || skinDetail.roughnessMap,
          transparent: false,
          opacity: 1,
          depthWrite: true,
          depthTest: true,
          roughness: 0.56,
          metalness: 0,
          sheen: 0.08,
          sheenRoughness: 0.74,
          sheenColor: new THREE.Color('#dba088'),
          specularIntensity: 0.4,
          envMapIntensity: 0.38,
        });
        src.dispose();
        return headMat;
      }

      // Garment + footwear body material (strictly opaque)
      const clothMat = new THREE.MeshPhysicalMaterial({
        name: src.name,
        map: src.map,
        color: src.color ? src.color.clone() : new THREE.Color('#ffffff'),
        normalMap: src.normalMap || clothDetail.normalMap,
        normalScale: new THREE.Vector2(profile.normalScale, profile.normalScale),
        roughnessMap: src.roughnessMap || clothDetail.roughnessMap,
        transparent: false,
        opacity: 1,
        depthWrite: true,
        depthTest: true,
        roughness: profile.roughness,
        metalness: 0,
        sheen: profile.sheen,
        sheenRoughness: profile.sheenRoughness,
        sheenColor: new THREE.Color(profile.sheenTint),
        clearcoat: profile.clearcoat,
        clearcoatRoughness: profile.clearcoatRoughness,
        specularIntensity: profile.specularIntensity,
        envMapIntensity: 0.42,
      });

      // Subtle luminance-driven cloth fold AO & shoe/leather specular separation
      clothMat.customProgramCacheKey = () => `bruno-cloth-${profile.weave}`;
      clothMat.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <roughnessmap_fragment>',
          `
          #include <roughnessmap_fragment>
          // Give darker leather trims/shoes slightly crisper specular while keeping bright cottons velvety
          float lum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
          roughnessFactor = clamp(roughnessFactor * mix(0.84, 1.06, lum), 0.34, 0.98);
          `
        );
      };

      src.dispose();
      return clothMat;
    });

    mesh.material = Array.isArray(mesh.material) ? upgraded : upgraded[0];
  });
}

function createHitProxy(
  name: string,
  w: number,
  h: number,
  d: number,
  yCenter: number,
  lookIndex: number,
  pieceId: string | undefined,
  slot: GarmentSlot,
  interactiveMeshes: THREE.Mesh[],
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[]
) {
  if (!pieceId) return;
  const geo = new THREE.BoxGeometry(w, h, d);
  const mat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = name;
  mesh.position.set(0, yCenter, 0);
  mesh.userData = { lookIndex, pieceId, slot };
  mesh.layers.set(1);
  interactiveMeshes.push(mesh);
  geometries.push(geo);
  materials.push(mat);
  return mesh;
}

/**
 * Creates a Look container that loads the realistic .glb human model asynchronously,
 * applies unique Biped editorial poses, physically-based cloth textures/sheen, contact shadow,
 * hotspot anchors, and garment hit proxies.
 */
export function createRealisticHumanLook(
  look: LookItem,
  maxAnisotropy: number,
  castShadows: boolean,
  onLoaded?: () => void
): LoadedHumanModel {
  const group = new THREE.Group();
  const modelRoot = new THREE.Group();
  modelRoot.rotation.y = look.model.poseYaw;
  group.add(modelRoot);

  const interactiveMeshes: THREE.Mesh[] = [];
  const materials: THREE.Material[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const hotspotAnchors: Record<string, THREE.Object3D> = {};

  // Grounding contact shadow disc
  const shadowGeo = new THREE.PlaneGeometry(0.98, 0.98);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: getContactShadowTexture(),
    transparent: true,
    depthWrite: false,
    opacity: 0.76,
  });
  const shadowDisc = new THREE.Mesh(shadowGeo, shadowMat);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.003;
  group.add(shadowDisc);
  geometries.push(shadowGeo);
  materials.push(shadowMat);

  // Garment hit-proxy boxes on raycast layer 1
  const topPiece = look.pieces.find((p) => p.slot === 'top');
  const bottomPiece = look.pieces.find((p) => p.slot === 'bottom');
  const shoePiece = look.pieces.find((p) => p.slot === 'footwear');
  const accPiece = look.pieces.find((p) => p.slot === 'accessory');

  const topProxy = createHitProxy(
    'proxy-top',
    0.58,
    0.58,
    0.34,
    1.22,
    look.index,
    topPiece?.id,
    'top',
    interactiveMeshes,
    geometries,
    materials
  );
  if (topProxy) modelRoot.add(topProxy);

  const bottomProxy = createHitProxy(
    'proxy-bottom',
    0.46,
    0.72,
    0.32,
    0.56,
    look.index,
    bottomPiece?.id,
    'bottom',
    interactiveMeshes,
    geometries,
    materials
  );
  if (bottomProxy) modelRoot.add(bottomProxy);

  const shoeProxy = createHitProxy(
    'proxy-footwear',
    0.44,
    0.2,
    0.38,
    0.1,
    look.index,
    shoePiece?.id,
    'footwear',
    interactiveMeshes,
    geometries,
    materials
  );
  if (shoeProxy) modelRoot.add(shoeProxy);

  if (accPiece) {
    const accProxy = createHitProxy(
      'proxy-acc',
      0.28,
      0.28,
      0.28,
      1.66,
      look.index,
      accPiece.id,
      'accessory',
      interactiveMeshes,
      geometries,
      materials
    );
    if (accProxy) modelRoot.add(accProxy);
  }

  // Hotspot 3D anchors
  for (const piece of look.pieces) {
    const anchor = new THREE.Object3D();
    anchor.position.set(piece.hotspotLocal[0], piece.hotspotLocal[1], piece.hotspotLocal[2]);
    modelRoot.add(anchor);
    hotspotAnchors[piece.id] = anchor;
  }

  let activeHumanObj: THREE.Object3D | null = null;
  let spineBone: THREE.Object3D | undefined;
  let headBone: THREE.Object3D | undefined;
  const spineRestQuat = new THREE.Quaternion();
  const headRestQuat = new THREE.Quaternion();
  const tempEuler = new THREE.Euler();
  const tempQuat = new THREE.Quaternion();
  let disposed = false;

  const attachHumanObject = (humanScene: THREE.Object3D, shouldPoseBiped: boolean) => {
    if (disposed) return;

    if (activeHumanObj) {
      modelRoot.remove(activeHumanObj);
    }

    if (shouldPoseBiped) {
      poseEditorialStance(humanScene, look.index);
    }
    configureModelMaterials(humanScene, look, castShadows, maxAnisotropy);
    normalizeToStudioFloor(humanScene, 1.78);

    modelRoot.add(humanScene);
    activeHumanObj = humanScene;

    spineBone = humanScene.getObjectByName('Bip01 Spine1');
    headBone = humanScene.getObjectByName('Bip01 Head');
    if (spineBone) spineRestQuat.copy(spineBone.quaternion);
    if (headBone) headRestQuat.copy(headBone.quaternion);

    onLoaded?.();
  };

  sharedGltfLoader.load(
    look.glbUrl,
    (gltf) => {
      attachHumanObject(gltf.scene, true);
    },
    undefined,
    (err) => {
      console.error(`Failed loading human model ${look.glbUrl}:`, err);
    }
  );

  const replaceWithExternalObject = (obj: THREE.Object3D) => {
    const hasBip = Boolean(obj.getObjectByName('Bip01 L UpperArm'));
    attachHumanObject(obj, hasBip);
  };

  const updateIdle = (elapsed: number, phase: number) => {
    if (!activeHumanObj) return;
    if (spineBone) {
      tempEuler.set(0, 0, Math.sin(elapsed * 1.15 + phase) * 0.008);
      tempQuat.setFromEuler(tempEuler);
      spineBone.quaternion.copy(spineRestQuat).multiply(tempQuat);
    }
    if (headBone) {
      tempEuler.set(
        Math.sin(elapsed * 0.65 + phase) * 0.014,
        0,
        Math.cos(elapsed * 0.48 + phase) * 0.009
      );
      tempQuat.setFromEuler(tempEuler);
      headBone.quaternion.copy(headRestQuat).multiply(tempQuat);
    }
  };

  const dispose = () => {
    disposed = true;
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    if (activeHumanObj) {
      activeHumanObj.traverse((child) => {
        const mesh = child as THREE.Mesh;
        if (mesh.isMesh) {
          mesh.geometry?.dispose();
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          mats.forEach((m) => m?.dispose());
        }
      });
    }
  };

  return {
    group,
    modelRoot,
    hotspotAnchors,
    interactiveMeshes,
    materials,
    geometries,
    dispose,
    updateIdle,
    replaceWithExternalObject,
  };
}

/**
 * Parses a user-uploaded Renderpeople / 3D human file (.glb, .gltf, .fbx, or .obj)
 * directly in the browser without external network calls.
 */
export async function parseExternalHumanFile(file: File): Promise<THREE.Object3D> {
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  const buffer = await file.arrayBuffer();

  if (ext === 'glb' || ext === 'gltf') {
    return new Promise((resolve, reject) => {
      sharedGltfLoader.parse(
        buffer,
        '',
        (gltf) => resolve(gltf.scene),
        (err) => reject(err)
      );
    });
  }

  if (ext === 'fbx') {
    const fbxLoader = new FBXLoader();
    return fbxLoader.parse(buffer, '');
  }

  if (ext === 'obj') {
    const objLoader = new OBJLoader();
    const text = new TextDecoder().decode(buffer);
    return objLoader.parse(text);
  }

  throw new Error(`Unsupported 3D format ".${ext}". Use .glb, .gltf, .fbx, or .obj.`);
}
