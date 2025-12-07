// Animated neon background
const bgCanvas = document.getElementById('bgCanvas');
const bgCtx = bgCanvas.getContext('2d');

let bgAnimTime = 0;

function resizeBgCanvas() {
  bgCanvas.width = window.innerWidth;
  bgCanvas.height = window.innerHeight;
}

function drawAnimatedBg() {
  const W = bgCanvas.width;
  const H = bgCanvas.height;
  const time = bgAnimTime * 0.5;
  
  // Create multiple large radial gradients that fill the entire canvas
  // Gradient 1: Cyan/Blue moving from top-left
  const g1 = bgCtx.createRadialGradient(
    W * 0.2 + Math.sin(time * 0.8) * 200,
    H * 0.15 + Math.cos(time * 0.6) * 150,
    100,
    W * 0.2 + Math.sin(time * 0.8) * 200,
    H * 0.15 + Math.cos(time * 0.6) * 150,
    800
  );
  g1.addColorStop(0, '#00ffff');
  g1.addColorStop(0.3, '#0099ff');
  g1.addColorStop(1, 'rgba(0,100,200,0)');
  
  // Gradient 2: Magenta/Purple moving from bottom-right
  const g2 = bgCtx.createRadialGradient(
    W * 0.8 + Math.sin(time * 0.7) * 200,
    H * 0.85 + Math.cos(time * 0.5) * 150,
    100,
    W * 0.8 + Math.sin(time * 0.7) * 200,
    H * 0.85 + Math.cos(time * 0.5) * 150,
    800
  );
  g2.addColorStop(0, '#ff00ff');
  g2.addColorStop(0.3, '#ff0099');
  g2.addColorStop(1, 'rgba(200,0,100,0)');
  
  // Gradient 3: Purple/Pink moving from center-left
  const g3 = bgCtx.createRadialGradient(
    W * 0.15 + Math.sin(time * 0.6) * 180,
    H * 0.5 + Math.cos(time * 0.7) * 150,
    100,
    W * 0.15 + Math.sin(time * 0.6) * 180,
    H * 0.5 + Math.cos(time * 0.7) * 150,
    750
  );
  g3.addColorStop(0, '#9900ff');
  g3.addColorStop(0.3, '#ff0066');
  g3.addColorStop(1, 'rgba(100,0,150,0)');
  
  // Gradient 4: Blue moving from bottom-left
  const g4 = bgCtx.createRadialGradient(
    W * 0.1 + Math.sin(time * 0.5) * 200,
    H * 0.9 + Math.cos(time * 0.8) * 150,
    100,
    W * 0.1 + Math.sin(time * 0.5) * 200,
    H * 0.9 + Math.cos(time * 0.8) * 150,
    700
  );
  g4.addColorStop(0, '#0066ff');
  g4.addColorStop(0.3, '#00ffff');
  g4.addColorStop(1, 'rgba(0,100,200,0)');
  
  // Draw dark base layer
  bgCtx.fillStyle = '#0a0520';
  bgCtx.fillRect(0, 0, W, H);
  
  // Blend large gradients on top with higher opacity for more vibrant effect
  bgCtx.globalAlpha = 0.9;
  bgCtx.fillStyle = g1;
  bgCtx.fillRect(0, 0, W, H);
  bgCtx.globalAlpha = 0.85;
  bgCtx.fillStyle = g2;
  bgCtx.fillRect(0, 0, W, H);
  bgCtx.globalAlpha = 0.8;
  bgCtx.fillStyle = g3;
  bgCtx.fillRect(0, 0, W, H);
  bgCtx.globalAlpha = 0.75;
  bgCtx.fillStyle = g4;
  bgCtx.fillRect(0, 0, W, H);
  bgCtx.globalAlpha = 1;
}

function bgLoop(now) {
  bgAnimTime += 0.016; // ~60fps
  drawAnimatedBg();
  requestAnimationFrame(bgLoop);
}

// Initialize
resizeBgCanvas();
window.addEventListener('resize', resizeBgCanvas);
requestAnimationFrame(bgLoop);
