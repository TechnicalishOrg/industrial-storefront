import * as THREE from 'three';
import { MTLLoader } from 'three/addons/loaders/MTLLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import './style.css';

const app = document.querySelector('#app');
app.innerHTML = `
  <main class="experience">
    <header class="masthead">
      <span>OBJECT 01</span>
      <span>BULLDOZED / 50</span>
    </header>

    <section class="stage" aria-label="Interactive 3D object">
      <canvas id="object-canvas"></canvas>
      <div class="shadow"></div>
      <div class="status" id="status">
        <span class="status-dot"></span>
        <span>LOADING OBJECT</span>
      </div>
    </section>

    <footer class="controls">
      <button id="spin" type="button" aria-pressed="true">
        <span class="spin-icon">↻</span>
        <span id="spin-label">AUTO ROTATE</span>
      </button>
      <button id="reset" type="button">
        RESET VIEW
      </button>
    </footer>
  </main>
`;

const canvas = document.querySelector('#object-canvas');
const status = document.querySelector('#status');
const spinButton = document.querySelector('#spin');
const spinLabel = document.querySelector('#spin-label');
const resetButton = document.querySelector('#reset');
let RAPIER = null;
let physicsWorld = null;
let physicsAccumulator = 0;
let canBody = null;
let capBody = null;
const pelletBodies = new Map();
const physicsStep = 1 / 60;
const physicsReady = import('@dimforge/rapier3d-compat').then(async (rapier) => {
  RAPIER = rapier;
  await RAPIER.init();
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  world.timestep = physicsStep;
  return world;
}).catch((error) => {
  console.error('Failed to initialize Rapier physics.', error);
  showError();
  return null;
});

const scene = new THREE.Scene();
scene.background = new THREE.Color('#dfe3dd');

const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
const cameraTarget = new THREE.Vector3(0, 0.2, 0);
let cameraOrbit = 0;
let targetPitch = 0;
let cameraPitch = 0;
const cameraRadius = { value: 11 };
camera.position.set(0, cameraTarget.y, cameraRadius.value);
camera.lookAt(cameraTarget);

function updateCameraOrbit() {
  const horizontalRadius = Math.cos(cameraPitch) * cameraRadius.value;
  camera.position.set(
    Math.sin(cameraOrbit) * horizontalRadius,
    cameraTarget.y + Math.sin(cameraPitch) * cameraRadius.value,
    Math.cos(cameraOrbit) * horizontalRadius,
  );
  camera.lookAt(cameraTarget);
}

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

scene.add(new THREE.HemisphereLight('#f7f4e8', '#a4aca3', 2.2));

const keyLight = new THREE.DirectionalLight('#fff9df', 4.2);
keyLight.position.set(5, 8, 7);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight('#75a9a2', 2);
rimLight.position.set(-6, 2, -4);
scene.add(rimLight);

const turntable = new THREE.Group();
scene.add(turntable);

const product = new THREE.Group();
product.position.y = 0.5;
turntable.add(product);

let autoRotate = true;
let dragging = false;
let pointerStart = 0;
let pointerStartY = 0;
let rotationStart = 0;
let pitchStart = 0;
let targetRotation = 0;
let introTime = 0;
let sequenceElapsed = 0;
let previousFrameTime = performance.now();
let beforeCapSequence = true;
let capGroup = null;
let capLocalCenter = null;
let canMouthEndLocal = null;
let capSize = null;
let modelScale = 1;
let capDetached = false;
let capGroundY = 0;
let capLandingRadius = 0;
const capLandingPosition = new THREE.Vector3();
let bodyLocalCenter = null;
let groundY = 0;
let capColliderRadius = 0;
let pelletGroup = null;
let pelletTemplate = null;
let pelletConfig = null;

function resize() {
  const stage = canvas.parentElement;
  const width = stage.clientWidth;
  const height = stage.clientHeight;
  renderer.setSize(width, height, false);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}

new ResizeObserver(resize).observe(canvas.parentElement);
resize();

const mtlLoader = new MTLLoader();
mtlLoader.load('/assets/Bulldozed Gum Can - 50 pellets.mtl', (materials) => {
  materials.preload();

  const objLoader = new OBJLoader();
  objLoader.setMaterials(materials);
  objLoader.load('/assets/gum-can.obj', async (model) => {
    const initializedWorld = await physicsReady;
    if (!initializedWorld) return;
    physicsWorld = initializedWorld;

    model.traverse((node) => {
      if (!node.isMesh) return;
      node.castShadow = true;
      node.receiveShadow = true;
      node.geometry.computeVertexNormals();

      const modelMaterials = Array.isArray(node.material) ? node.material : [node.material];
      modelMaterials.forEach((material) => {
        if (material.isMeshStandardMaterial) {
          material.metalness = Math.max(material.metalness, 0.12);
          material.roughness = Math.min(material.roughness, 0.34);
        }
      });
    });

    const capBounds = new THREE.Box3();
    const bodyBounds = new THREE.Box3();
    model.traverse((node) => {
      if (node.isMesh && node.name === 'Cap') capBounds.expandByObject(node);
      if (node.isMesh && node.name === 'Can body') bodyBounds.expandByObject(node);
    });

    const bounds = new THREE.Box3().setFromObject(model);
    const size = bounds.getSize(new THREE.Vector3());
    const bodySize = bodyBounds.getSize(new THREE.Vector3());
    const center = bounds.getCenter(new THREE.Vector3());
    const capCenter = capBounds.getCenter(new THREE.Vector3());
    const bodyCenter = bodyBounds.getCenter(new THREE.Vector3());
    capLocalCenter = capCenter.clone().sub(center);
    canMouthEndLocal = new THREE.Vector3(
      bodyCenter.x - center.x,
      bodyCenter.y - center.y,
      bodyBounds.max.z - center.z,
    );

    model.traverse((node) => {
      if (node.isMesh) node.geometry.translate(-center.x, -center.y, -center.z);
    });

    let pelletTemplateNode = null;
    model.traverse((node) => {
      if (node.isMesh && node.name === 'Gum pellet 13x13x11 (reference)') {
        pelletTemplateNode = node;
      }
    });

    if (pelletTemplateNode) {
      const templateBounds = new THREE.Box3().setFromObject(pelletTemplateNode);
      const templateCenter = templateBounds.getCenter(new THREE.Vector3());
      const templateGeometry = pelletTemplateNode.geometry.clone();
      templateGeometry.translate(-templateCenter.x, -templateCenter.y, -templateCenter.z);
      pelletTemplate = {
        geometry: templateGeometry,
        material: pelletTemplateNode.material,
      };
      pelletTemplateNode.visible = false;
    }

    const capNodes = [];
    model.traverse((node) => {
      if (node.isMesh && node.name.startsWith('Cap')) {
        capNodes.push(node);
      }
    });

    capGroup = new THREE.Group();
    capNodes.forEach((node) => {
      model.remove(node);
      node.position.sub(capLocalCenter);
      capGroup.add(node);
    });
    capGroup.position.copy(capLocalCenter);

    model.position.set(0, 0, 0);
    model.rotation.set(-Math.PI / 2, 0, 0);
    model.add(capGroup);

    const scale = 4.2 / Math.max(size.x, size.y, size.z);
    model.scale.setScalar(scale);
    capSize = capBounds.getSize(new THREE.Vector3());
    modelScale = scale;
    capColliderRadius = Math.max(capSize.x, capSize.y) * scale * 0.5;
    capLandingRadius = capColliderRadius + 1;
    pelletConfig = {
      model,
      mouthLocal: new THREE.Vector3(capCenter.x - center.x, capCenter.y - center.y, capBounds.max.z - center.z),
      interiorCenter: bodyCenter.clone().sub(center),
      canisterBottom: bodyBounds.min.z - center.z,
    };
    product.add(model);
    product.updateMatrixWorld(true);

    bodyLocalCenter = bodyCenter.clone().sub(center);
    const bodyPosition = model.localToWorld(bodyLocalCenter.clone());
    const bodyRotation = product.getWorldQuaternion(new THREE.Quaternion());
    canBody = physicsWorld.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased()
        .setTranslation(bodyPosition.x, bodyPosition.y, bodyPosition.z)
        .setRotation(bodyRotation),
    );
    physicsWorld.createCollider(
      RAPIER.ColliderDesc.cylinder(
        bodySize.z * scale * 0.5,
        Math.max(bodySize.x, bodySize.y) * scale * 0.5,
      ).setFriction(0.8),
      canBody,
    );

    const bodyBottom = model.localToWorld(new THREE.Vector3(
      bodyLocalCenter.x,
      bodyLocalCenter.y,
      bodyBounds.min.z - center.z,
    ));
    groundY = bodyBottom.y;
    capGroundY = groundY + capColliderRadius;
    const groundBody = physicsWorld.createRigidBody(
      RAPIER.RigidBodyDesc.fixed().setTranslation(0, groundY - 0.1, 0),
    );
    physicsWorld.createCollider(RAPIER.ColliderDesc.cuboid(50, 0.1, 50).setFriction(0.85), groundBody);
    createPellets();
    status.classList.add('is-hidden');
  }, undefined, showError);
}, undefined, showError);

function showError() {
  status.querySelector('span:last-child').textContent = 'OBJECT UNAVAILABLE';
  status.classList.add('is-error');
}

function easeInOut(value) {
  const clamped = THREE.MathUtils.clamp(value, 0, 1);
  return clamped * clamped * (3 - 2 * clamped);
}

function segmentProgress(time, start, end) {
  return easeInOut((time - start) / (end - start));
}

function createPellets() {
  if (!pelletTemplate) return;

  pelletGroup = new THREE.Group();
  turntable.add(pelletGroup);

  for (let index = 0; index < 18; index += 1) {
    const pellet = new THREE.Mesh(pelletTemplate.geometry, pelletTemplate.material);
    pellet.scale.setScalar(0.38);
    const layer = Math.floor(index / 6);
    const positionInLayer = index % 6;
    const angle = positionInLayer * Math.PI / 3 + (layer % 2) * Math.PI / 6;
    const radius = layer === 1 ? 0.35 : 0.72;
    const startLocal = new THREE.Vector3(
      pelletConfig.interiorCenter.x + Math.cos(angle) * radius,
      pelletConfig.interiorCenter.y + Math.sin(angle) * radius,
      pelletConfig.canisterBottom + 1.4 + layer * 1.6,
    );
    pellet.visible = true;
    pellet.userData = {
      active: false,
      delay: index * 0.07,
      startLocal,
    };
    pellet.castShadow = true;
    pelletGroup.add(pellet);
    positionPelletInCanister(pellet, startLocal);
  }
}

function positionPelletInCanister(pellet, localPosition) {
  const worldPosition = pelletConfig.model.localToWorld(localPosition.clone());
  pellet.position.copy(turntable.worldToLocal(worldPosition));
}

function resetPellets() {
  pelletBodies.forEach((body) => physicsWorld.removeRigidBody(body));
  pelletBodies.clear();
  pelletGroup?.children.forEach((pellet) => {
    pellet.visible = true;
    pellet.userData.active = false;
    positionPelletInCanister(pellet, pellet.userData.startLocal);
  });
}

function animate(time) {
  const seconds = time * 0.001;
  introTime = Math.min(introTime + 0.018, 1);
  const frameDelta = Math.max(0, time - previousFrameTime);
  previousFrameTime = time;
  if (!dragging) sequenceElapsed += frameDelta;
  const sequenceTime = (sequenceElapsed % 14000) / 1000;

  let tilt = 0;
  let capLift = 0;

  if (sequenceTime >= 0.6 && sequenceTime < 1.3) {
    capLift = segmentProgress(sequenceTime, 0.6, 1.3);
  } else if (sequenceTime >= 1.3) {
    capLift = 1;
  }

  if (sequenceTime >= 4.2 && sequenceTime < 5.2) {
    const progress = segmentProgress(sequenceTime, 4.2, 5.2);
    tilt = Math.PI * 0.5 * progress;
  } else if (sequenceTime >= 5.2 && sequenceTime < 9.2) {
    tilt = Math.PI * 0.5;
  } else if (sequenceTime >= 9.2 && sequenceTime < 10.7) {
    tilt = Math.PI * 0.5 * (1 - segmentProgress(sequenceTime, 9.2, 10.7));
  }

  product.rotation.z = THREE.MathUtils.lerp(product.rotation.z, tilt, 0.09);
  if (capGroup && pelletConfig) {
    const capReleaseTime = 1.5;
    if (capDetached && sequenceTime < capReleaseTime) {
      if (capBody) {
        physicsWorld.removeRigidBody(capBody);
        capBody = null;
      }
      pelletConfig.model.attach(capGroup);
      capGroup.position.copy(capLocalCenter);
      capGroup.quaternion.identity();
      capGroup.scale.setScalar(1);
      capDetached = false;
    }

    if (!capDetached) {
      capGroup.position.set(
        capLocalCenter.x + capLift * 0.22,
        capLocalCenter.y,
        capLocalCenter.z + capLift * 0.8,
      );
      if (sequenceTime >= capReleaseTime) {
        pelletConfig.model.updateWorldMatrix(true, true);
        turntable.attach(capGroup);
        turntable.updateMatrixWorld(true);
        const capPosition = capGroup.getWorldPosition(new THREE.Vector3());
        const capRotation = capGroup.getWorldQuaternion(new THREE.Quaternion());
        const canMouthPosition = pelletConfig.model.localToWorld(canMouthEndLocal.clone());
        capLandingPosition.set(
          Math.max(canMouthPosition.x + capLandingRadius, capLandingRadius) + 1.5,
          capGroundY,
          canMouthPosition.z,
        );
        const upwardVelocity = Math.sqrt(2 * 9.81 * 1.25);
        const fallDistance = Math.max(0, capPosition.y - capLandingPosition.y);
        const flightTime = (upwardVelocity + Math.sqrt(upwardVelocity ** 2 + 2 * 9.81 * fallDistance)) / 9.81;
        const capColliderRotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0));
        capBody = physicsWorld.createRigidBody(
          RAPIER.RigidBodyDesc.dynamic()
            .setTranslation(capPosition.x, capPosition.y, capPosition.z)
            .setRotation(capRotation)
            .setLinvel(
              (capLandingPosition.x - capPosition.x) / flightTime,
              upwardVelocity,
              (capLandingPosition.z - capPosition.z) / flightTime,
            )
            .setAngvel({ x: 0.8, y: 0, z: 1.2 })
            .setLinearDamping(0.08)
            .setAngularDamping(0.9)
            .setCcdEnabled(true),
        );
        physicsWorld.createCollider(
          RAPIER.ColliderDesc.cylinder(capSize.z * modelScale * 0.5, capColliderRadius)
            .setRotation({
              x: capColliderRotation.x,
              y: capColliderRotation.y,
              z: capColliderRotation.z,
              w: capColliderRotation.w,
            })
            .setFriction(0.75)
            .setRestitution(0.08),
          capBody,
        );
        capDetached = true;
      }
    }
  }

  if (sequenceTime < 0.6) {
    beforeCapSequence = true;
    if (autoRotate && !dragging) targetRotation += 0.0045;
  } else if (beforeCapSequence) {
    targetRotation = cameraOrbit;
    beforeCapSequence = false;
  }
  cameraOrbit = THREE.MathUtils.lerp(cameraOrbit, targetRotation, 0.08);
  cameraPitch = THREE.MathUtils.lerp(cameraPitch, targetPitch, 0.08);
  updateCameraOrbit();

  if (pelletGroup && pelletConfig) {
    if (sequenceTime > 8.8) {
      resetPellets();
    } else {
      pelletConfig.model.updateWorldMatrix(true, true);
      pelletGroup.children.forEach((pellet) => {
        if (pellet.userData.active) return;

        const pourTime = sequenceTime - 5.4 - pellet.userData.delay;
        const releaseProgress = THREE.MathUtils.clamp(pourTime / 0.65, 0, 1);
        const localPosition = pellet.userData.startLocal.clone().lerp(pelletConfig.mouthLocal, releaseProgress);
        positionPelletInCanister(pellet, localPosition);

        if (releaseProgress < 1) return;

        const pelletPosition = turntable.localToWorld(pellet.position.clone());
        pelletPosition.x += (Math.random() - 0.5) * 0.18;
        pelletPosition.z += (Math.random() - 0.5) * 0.12;
        const body = physicsWorld.createRigidBody(
          RAPIER.RigidBodyDesc.dynamic()
            .setTranslation(pelletPosition.x, pelletPosition.y, pelletPosition.z)
            .setLinvel((Math.random() - 0.5) * 0.5, -0.6 - Math.random() * 0.4, (Math.random() - 0.5) * 0.5)
            .setLinearDamping(0.12)
            .setAngularDamping(1.2)
            .setCcdEnabled(true),
        );
        physicsWorld.createCollider(
          RAPIER.ColliderDesc.ball(0.18).setFriction(0.7).setRestitution(0.04),
          body,
        );
        pelletBodies.set(pellet, body);
        pellet.userData.active = true;
      });
    }
  }

  if (physicsWorld && canBody && pelletConfig) {
    pelletConfig.model.updateWorldMatrix(true, true);
    const bodyPosition = pelletConfig.model.localToWorld(bodyLocalCenter.clone());
    const bodyRotation = product.getWorldQuaternion(new THREE.Quaternion());
    canBody.setNextKinematicTranslation({ x: bodyPosition.x, y: bodyPosition.y, z: bodyPosition.z });
    canBody.setNextKinematicRotation({
      x: bodyRotation.x,
      y: bodyRotation.y,
      z: bodyRotation.z,
      w: bodyRotation.w,
    });

    if (!dragging) physicsAccumulator += Math.min(frameDelta / 1000, 0.1);
    while (physicsAccumulator >= physicsStep) {
      physicsWorld.step();
      physicsAccumulator -= physicsStep;
    }

    if (capBody && capGroup) {
      const position = capBody.translation();
      const rotation = capBody.rotation();
      turntable.updateMatrixWorld(true);
      capGroup.position.copy(turntable.worldToLocal(new THREE.Vector3(position.x, position.y, position.z)));
      const turntableRotation = turntable.getWorldQuaternion(new THREE.Quaternion()).invert();
      capGroup.quaternion.copy(turntableRotation.multiply(new THREE.Quaternion(rotation.x, rotation.y, rotation.z, rotation.w)));
    }

    pelletBodies.forEach((body, pellet) => {
      const position = body.translation();
      const rotation = body.rotation();
      pellet.position.copy(turntable.worldToLocal(new THREE.Vector3(position.x, position.y, position.z)));
      const turntableRotation = turntable.getWorldQuaternion(new THREE.Quaternion()).invert();
      pellet.quaternion.copy(turntableRotation.multiply(new THREE.Quaternion(rotation.x, rotation.y, rotation.z, rotation.w)));
    });
  }

  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);

canvas.addEventListener('pointerdown', (event) => {
  dragging = true;
  pointerStart = event.clientX;
  pointerStartY = event.clientY;
  rotationStart = targetRotation;
  pitchStart = targetPitch;
  canvas.setPointerCapture(event.pointerId);
  canvas.classList.add('is-dragging');
});

canvas.addEventListener('pointermove', (event) => {
  if (!dragging) return;
  targetRotation = rotationStart + (event.clientX - pointerStart) * 0.012;
  targetPitch = THREE.MathUtils.clamp(pitchStart - (event.clientY - pointerStartY) * 0.006, -0.35, 0.75);
});

canvas.addEventListener('pointerup', (event) => {
  dragging = false;
  if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
  canvas.classList.remove('is-dragging');
});

canvas.addEventListener('wheel', (event) => {
  event.preventDefault();
  cameraRadius.value = THREE.MathUtils.clamp(cameraRadius.value + event.deltaY * 0.008, 10, 15);
  updateCameraOrbit();
}, { passive: false });

spinButton.addEventListener('click', () => {
  autoRotate = !autoRotate;
  spinButton.setAttribute('aria-pressed', String(autoRotate));
  spinLabel.textContent = autoRotate ? 'AUTO ROTATE' : 'ROTATION PAUSED';
});

resetButton.addEventListener('click', () => {
  targetRotation = 0;
  cameraOrbit = 0;
  targetPitch = 0;
  cameraPitch = 0;
  cameraRadius.value = 11;
  sequenceElapsed = 0;
  previousFrameTime = performance.now();
  beforeCapSequence = true;
  product.rotation.set(0, 0, 0);
  if (capBody) {
    physicsWorld.removeRigidBody(capBody);
    capBody = null;
  }
  resetPellets();
  if (capDetached && pelletConfig) {
    pelletConfig.model.attach(capGroup);
    capGroup.position.copy(capLocalCenter);
    capGroup.quaternion.identity();
    capGroup.scale.setScalar(1);
    capDetached = false;
  }
  physicsAccumulator = 0;
  updateCameraOrbit();
});
