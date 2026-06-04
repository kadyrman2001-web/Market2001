// Game Constants
const MAX_SPEED = 300;
const ACCELERATION = 2.5;
const BRAKING = 5.0;
const DECELERATION = 0.5;
const STEER_SPEED = 0.05;
const TRACK_WIDTH = 25;

// Variables
let speed = 0;
let playerT = 0; // Position on track (0 to 1)
let playerOffset = 0; // position across track width
let steering = 0; // -1 to 1

// Input state
const keys = { gas: false, brake: false, left: false, right: false };

// UI Elements
const speedEl = document.getElementById('speed');
const posEl = document.getElementById('pos');
const wheelEl = document.getElementById('steering-wheel');
const leds = document.querySelectorAll('.led');
const startBtn = document.getElementById('start-btn');
const startScreen = document.getElementById('start-screen');
const pedalGas = document.getElementById('pedal-gas');
const pedalBrake = document.getElementById('pedal-brake');

// Three.js Setup
const container = document.getElementById('game-container');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a0a0a);
scene.fog = new THREE.Fog(0x0a0a0a, 50, 400);

const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 1000);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
container.appendChild(renderer.domElement);

// Lighting
const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
scene.add(ambientLight);
const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
dirLight.position.set(100, 200, 50);
scene.add(dirLight);

// Track generation
const trackPoints = [
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0, -500),
    new THREE.Vector3(200, 0, -800),
    new THREE.Vector3(500, 0, -800),
    new THREE.Vector3(800, 0, -500),
    new THREE.Vector3(800, 0, 0),
    new THREE.Vector3(500, 0, 400),
    new THREE.Vector3(300, 0, 400),
    new THREE.Vector3(100, 0, 200)
];

const curve = new THREE.CatmullRomCurve3(trackPoints, true);
const trackLength = curve.getLength();

// Create Ground
const groundGeo = new THREE.PlaneGeometry(3000, 3000);
const groundMat = new THREE.MeshLambertMaterial({ color: 0x050505 });
const ground = new THREE.Mesh(groundGeo, groundMat);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.5;
scene.add(ground);

// Create Kerbs (Borders)
const kerbGeo = new THREE.BoxGeometry(2, 1, 5);
const matWhite = new THREE.MeshLambertMaterial({ color: 0xffffff });
const matRed = new THREE.MeshLambertMaterial({ color: 0xe50000 });

const kerbs = new THREE.Group();
const numKerbs = 400;
for (let i = 0; i < numKerbs; i++) {
    const t = i / numKerbs;
    const pt = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t);
    
    // Calculate normal (perpendicular to tangent)
    const normal = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
    
    const mat = (i % 4 < 2) ? matWhite : matRed;
    
    // Left kerb
    const leftKerb = new THREE.Mesh(kerbGeo, mat);
    leftKerb.position.copy(pt).addScaledVector(normal, TRACK_WIDTH);
    leftKerb.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,-1), tangent);
    kerbs.add(leftKerb);

    // Right kerb
    const rightKerb = new THREE.Mesh(kerbGeo, mat);
    rightKerb.position.copy(pt).addScaledVector(normal, -TRACK_WIDTH);
    rightKerb.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,-1), tangent);
    kerbs.add(rightKerb);
}
scene.add(kerbs);

// AI Cars
const aiCars = [];
const carGeo = new THREE.BoxGeometry(4, 2, 8); // Simple F1 stand-in
const aiMatRed = new THREE.MeshLambertMaterial({ color: 0xe50000 });
const aiMatWhite = new THREE.MeshLambertMaterial({ color: 0xffffff });
const aiMatDark = new THREE.MeshLambertMaterial({ color: 0x222222 });

for (let i = 0; i < 3; i++) {
    // Create a simple car mesh with wheels
    const carGroup = new THREE.Group();
    const body = new THREE.Mesh(carGeo, i === 0 ? aiMatRed : aiMatWhite);
    body.position.y = 1;
    carGroup.add(body);
    
    // Cockpit
    const cockpit = new THREE.Mesh(new THREE.BoxGeometry(2, 1.5, 3), aiMatDark);
    cockpit.position.set(0, 2, -1);
    carGroup.add(cockpit);

    scene.add(carGroup);
    
    aiCars.push({
        mesh: carGroup,
        t: 0.1 + (i * 0.1), // Initial position
        offset: (i - 1) * 8, // Left/center/right
        speed: 180 + (Math.random() * 40) // Random speed 180-220
    });
}

// Player Car (Hood only visible)
const hoodGroup = new THREE.Group();
const hoodMat = new THREE.MeshLambertMaterial({ color: 0x111111 });
const hood = new THREE.Mesh(new THREE.BoxGeometry(6, 1, 6), hoodMat);
hood.position.set(0, -0.5, -3);
hoodGroup.add(hood);
camera.add(hoodGroup);
scene.add(camera);

// Controls
function setupControls() {
    window.addEventListener('keydown', (e) => {
        if (e.code === 'ArrowUp' || e.code === 'KeyW') keys.gas = true;
        if (e.code === 'ArrowDown' || e.code === 'KeyS') keys.brake = true;
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = true;
        if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = true;
    });

    window.addEventListener('keyup', (e) => {
        if (e.code === 'ArrowUp' || e.code === 'KeyW') keys.gas = false;
        if (e.code === 'ArrowDown' || e.code === 'KeyS') keys.brake = false;
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = false;
        if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = false;
    });

    // Touch/UI Pedals
    const addHoldEvent = (el, key) => {
        el.addEventListener('mousedown', () => keys[key] = true);
        el.addEventListener('mouseup', () => keys[key] = false);
        el.addEventListener('mouseleave', () => keys[key] = false);
        el.addEventListener('touchstart', (e) => { e.preventDefault(); keys[key] = true; });
        el.addEventListener('touchend', (e) => { e.preventDefault(); keys[key] = false; });
    };

    addHoldEvent(pedalGas, 'gas');
    addHoldEvent(pedalBrake, 'brake');

    // Steering wheel drag logic
    let isDragging = false;
    let startX = 0;
    let startSteer = 0;
    
    wheelEl.addEventListener('mousedown', (e) => {
        isDragging = true;
        startX = e.clientX;
        startSteer = steering;
    });
    window.addEventListener('mousemove', (e) => {
        if (!isDragging) return;
        const delta = (e.clientX - startX) / (window.innerWidth * 0.2);
        steering = Math.max(-1, Math.min(1, startSteer + delta));
    });
    window.addEventListener('mouseup', () => {
        isDragging = false;
    });

    // Touch wheel
    wheelEl.addEventListener('touchstart', (e) => {
        isDragging = true;
        startX = e.touches[0].clientX;
        startSteer = steering;
    });
    window.addEventListener('touchmove', (e) => {
        if (!isDragging) return;
        const delta = (e.touches[0].clientX - startX) / (window.innerWidth * 0.2);
        steering = Math.max(-1, Math.min(1, startSteer + delta));
    });
    window.addEventListener('touchend', () => {
        isDragging = false;
    });

    startBtn.addEventListener('click', () => {
        startScreen.classList.remove('active');
        speed = 50; // little boost
    });
}

// Game Loop
const clock = new THREE.Clock();
let isGameOver = false;

function animate() {
    requestAnimationFrame(animate);
    
    const delta = clock.getDelta();
    if (startScreen.classList.contains('active')) return;

    // --- Player Physics ---
    if (keys.gas) {
        speed += ACCELERATION;
    } else if (keys.brake) {
        speed -= BRAKING;
    } else {
        speed -= DECELERATION;
    }
    
    speed = Math.max(0, Math.min(speed, MAX_SPEED));

    // Keyboard steering override if dragging isn't active
    if (keys.left) steering -= STEER_SPEED;
    else if (keys.right) steering += STEER_SPEED;
    else if (!keys.left && !keys.right && speed > 0 && Math.abs(steering) > 0) {
        // Auto return to center gradually if no input
        if (!isGameOver) { // Only auto-center if dragging logic isn't overriding, simplified here
             steering *= 0.9;
        }
    }
    
    steering = Math.max(-1, Math.min(1, steering));

    // Update Player Position on Track
    const speedRatio = speed / 100000; // Translate km/h to t-value increment
    playerT += speedRatio;
    if (playerT >= 1) playerT -= 1;

    // Update offset (steering)
    // Make it easier: speed also defines how fast you steer sideways
    playerOffset -= steering * speed * 0.003; 
    
    // Constrain to track bounds
    if (playerOffset > TRACK_WIDTH - 2) playerOffset = TRACK_WIDTH - 2;
    if (playerOffset < -TRACK_WIDTH + 2) playerOffset = -TRACK_WIDTH + 2;

    // Position Camera (First Person)
    const currentPt = curve.getPointAt(playerT);
    const currentTangent = curve.getTangentAt(playerT);
    const normal = new THREE.Vector3(-currentTangent.z, 0, currentTangent.x).normalize();
    
    const camPos = new THREE.Vector3().copy(currentPt).addScaledVector(normal, playerOffset);
    camPos.y = 3; // Camera height (driver eye level)
    
    camera.position.copy(camPos);
    
    // Look slightly ahead
    let lookAheadT = playerT + 0.02;
    if (lookAheadT >= 1) lookAheadT -= 1;
    const lookPt = curve.getPointAt(lookAheadT);
    camera.lookAt(new THREE.Vector3(lookPt.x, 3, lookPt.z));

    // --- Update UI ---
    speedEl.innerText = Math.floor(speed);
    wheelEl.style.transform = `rotate(${steering * 90}deg)`;
    
    // Rev LEDs
    const revs = speed / MAX_SPEED;
    leds.forEach((led, idx) => {
        if (revs > idx / 6) led.classList.add('active');
        else led.classList.remove('active');
    });

    // --- AI Updates & Race Position ---
    let playerRank = 1;
    
    aiCars.forEach(ai => {
        // Move AI
        const aiSpeedRatio = (ai.speed * 0.95) / 100000;
        ai.t += aiSpeedRatio;
        if (ai.t >= 1) ai.t -= 1;
        
        // Simple overtake AI logic: slightly avoid player if near
        const tDiff = Math.abs(ai.t - playerT);
        if (tDiff < 0.02 || tDiff > 0.98) {
            // Close Z proximity
            if (Math.abs(ai.offset - playerOffset) < 5) {
                // Collision! Slow down player slightly to make it feel like a bump, or just nudge
                speed *= 0.95;
            }
        }

        // Rank logic
        if (ai.t > playerT && (ai.t - playerT) < 0.5) playerRank++;
        else if (playerT > ai.t && (playerT - ai.t) > 0.5) playerRank++; // wrap around

        const aiPt = curve.getPointAt(ai.t);
        const aiTangent = curve.getTangentAt(ai.t);
        const aiNorm = new THREE.Vector3(-aiTangent.z, 0, aiTangent.x).normalize();
        
        ai.mesh.position.copy(aiPt).addScaledVector(aiNorm, ai.offset);
        ai.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,-1), aiTangent);
    });

    posEl.innerText = playerRank;

    renderer.render(scene, camera);
}

// Window resize
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

// Init
setupControls();
animate();
