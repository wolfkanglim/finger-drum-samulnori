/////Audio setup (built once)/////
const AudioContextClass = window.AudioContext || window.webkitAudioContext;
const audioCtx = new AudioContextClass();

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const volumeSlider = document.getElementById('volume');
const bassSlider = document.getElementById('bass');
const midSlider = document.getElementById('mid');
const trebSlider = document.getElementById('treb');

//Master chain: source -> bass -> mid -> treb -> gain -> analyser -> speakers
const gainNode = audioCtx.createGain();
gainNode.gain.value = Number(volumeSlider.value);

const bassEQ = audioCtx.createBiquadFilter();
bassEQ.type = 'lowshelf';
bassEQ.frequency.value = 1000;
bassEQ.gain.value = Number(bassSlider.value);

const midEQ = audioCtx.createBiquadFilter();
midEQ.type = 'peaking';
midEQ.Q.value = Math.SQRT1_2;
midEQ.frequency.value = 1500;
midEQ.gain.value = Number(midSlider.value);

const trebEQ = audioCtx.createBiquadFilter();
trebEQ.type = 'highshelf';
trebEQ.frequency.value = 3000;
trebEQ.gain.value = Number(trebSlider.value);

const analyser = audioCtx.createAnalyser();
analyser.fftSize = 256;
const bufferLength = analyser.frequencyBinCount;
const frequencyData = new Uint8Array(bufferLength);

bassEQ.connect(midEQ);
midEQ.connect(trebEQ);
trebEQ.connect(gainNode);
gainNode.connect(analyser);
analyser.connect(audioCtx.destination);

//Sliders (registered once)
function setAudioParam(param, value) {
    param.setTargetAtTime(value, audioCtx.currentTime, 0.01);
}

volumeSlider.addEventListener('input', (e) => {
    setAudioParam(gainNode.gain, Number(e.target.value));
});

bassSlider.addEventListener('input', (e) => {
    setAudioParam(bassEQ.gain, Number(e.target.value));
});

midSlider.addEventListener('input', (e) => {
    setAudioParam(midEQ.gain, Number(e.target.value));
});

trebSlider.addEventListener('input', (e) => {
    setAudioParam(trebEQ.gain, Number(e.target.value));
});

//Browsers start the context suspended until a user gesture
function unlockAudio() {
    if (audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
    }
}

document.body.addEventListener('pointerdown', unlockAudio);
document.body.addEventListener('keydown', unlockAudio);

/////Audio elements and per-element sources/////
const audioElements = new Map();
const mediaSources = new WeakMap();

function getAudioElement(id) {
    let el = audioElements.get(id);
    if (!el) {
        el = document.getElementById(id);
        if (el) {
            audioElements.set(id, el);
        }
    }
    return el;
}

function getMediaSource(el) {
    let source = mediaSources.get(el);
    if (!source) {
        source = audioCtx.createMediaElementSource(el);
        source.connect(bassEQ);
        mediaSources.set(el, source);
    }
    return source;
}

/////Pads/////
let animationId = null;
let silentFrames = 0;

function playSound(pad) {
    const padSound = getAudioElement(pad.dataset.sound);
    if (!padSound) {
        return;
    }

    unlockAudio();
    getMediaSource(padSound);

    padSound.currentTime = 0;
    padSound.volume = 0.8;

    const playPromise = padSound.play();
    if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {});
    }

    pad.classList.add('playing');
    padSound.onended = function () {
        pad.classList.remove('playing');
    };

    startRendering();
}

function triggerPad(event, pad) {
    if (event.button !== undefined && event.button !== 0) {
        return;
    }
    event.preventDefault();
    playSound(pad);
}

document.querySelectorAll('.pad').forEach((pad) => {
    pad.addEventListener('pointerdown', (e) => triggerPad(e, pad));

    //Native button activation from Enter/Space arrives as a click with detail 0
    pad.addEventListener('click', (e) => {
        if (e.detail === 0) {
            playSound(pad);
        }
    });
});

/////Images and Texts/////
const instrumentImg = document.getElementById('img-samulnori');
const taegukImg = document.getElementById('img-3taeguk');

function drawImageCover(img, dx, dy, dWidth, dHeight) {
    const srcWidth = img.naturalWidth;
    const srcHeight = img.naturalHeight;
    const srcAspect = srcWidth / srcHeight;
    const dstAspect = dWidth / dHeight;

    let sx = 0;
    let sy = 0;
    let sw = srcWidth;
    let sh = srcHeight;

    if (srcAspect > dstAspect) {
        sw = srcHeight * dstAspect;
        sx = (srcWidth - sw) / 2;
    } else {
        sh = srcWidth / dstAspect;
        sy = (srcHeight - sh) / 2;
    }

    ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dWidth, dHeight);
}

function drawImages() {
    const width = viewWidth;
    const height = viewHeight;

    if (instrumentImg.complete && instrumentImg.naturalWidth > 0) {
        const photoHeight = Math.max(1, height - 8);
        const photoWidth = Math.min(width * 0.2, 84);
        drawImageCover(
            instrumentImg,
            width - photoWidth - 4,
            (height - photoHeight) / 2,
            photoWidth,
            photoHeight
        );
    }

    if (taegukImg.complete && taegukImg.naturalWidth > 0) {
        const symbolHeight = Math.min(height * 0.5, 30);
        const symbolWidth = symbolHeight * (taegukImg.naturalWidth / taegukImg.naturalHeight);
        ctx.drawImage(
            taegukImg,
            width / 2 - symbolWidth / 2,
            height / 2 - symbolHeight / 2,
            symbolWidth,
            symbolHeight
        );
    }

    const titleSize = Math.max(15, Math.min(26, height * 0.22));
    const subtitleSize = Math.max(8, Math.min(13, height * 0.1));
    const footerSize = Math.max(7, Math.min(10, height * 0.075));

    ctx.fillStyle = '#fff';
    ctx.textBaseline = 'alphabetic';
    ctx.font = 'bold ' + titleSize + 'px Arial, sans-serif';
    ctx.fillText('사물놀이', 8, Math.min(height - 6, height * 0.72));
    ctx.font = subtitleSize + 'px Arial, sans-serif';
    ctx.fillText('Korean Traditional Percussion Instruments', 8, subtitleSize + 2);
    ctx.font = footerSize + 'px Arial, sans-serif';
    ctx.fillText('WONDROUS EAST  2022  WolfkangLim', 8, height - 3);
}

/////Responsive canvas/////
let viewWidth = 0;
let viewHeight = 0;
let barWidth = 1;

function resizeCanvas() {
    const dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 2));
    viewWidth = Math.max(1, canvas.clientWidth);
    viewHeight = Math.max(1, canvas.clientHeight);

    canvas.width = Math.round(viewWidth * dpr);
    canvas.height = Math.round(viewHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    barWidth = viewWidth / bufferLength;
    drawFrame();
}

window.addEventListener('resize', resizeCanvas);
window.addEventListener('orientationchange', resizeCanvas);

if ('ResizeObserver' in window) {
    new ResizeObserver(resizeCanvas).observe(canvas);
}

instrumentImg.addEventListener('load', () => {
    if (viewWidth && viewHeight) {
        drawFrame();
    }
});

taegukImg.addEventListener('load', () => {
    if (viewWidth && viewHeight) {
        drawFrame();
    }
});

/////Circular visualizer (single loop)/////
function drawFrame() {
    ctx.clearRect(0, 0, viewWidth, viewHeight);
    drawImages();

    analyser.getByteFrequencyData(frequencyData);

    const cx = viewWidth / 2;
    const cy = viewHeight / 2;
    const maxBarHeight = (viewHeight / 2) * 0.9;

    ctx.save();
    ctx.translate(cx, cy);
    for (let i = 0; i < bufferLength; i++) {
        const barHeight = (frequencyData[i] / 255) * maxBarHeight;
        const hue = (i * barHeight) / 5;

        ctx.save();
        ctx.rotate((i * Math.PI * 4) / bufferLength);
        ctx.fillStyle = 'hsl(' + hue + ', 90%, 50%)';
        ctx.fillRect(0, 0, barWidth, barHeight);
        ctx.restore();
    }
    ctx.restore();
}

function renderLoop() {
    drawFrame();

    const anyPlaying = Array.from(audioElements.values()).some(
        (el) => !el.paused && !el.ended
    );

    if (anyPlaying) {
        silentFrames = 0;
    } else {
        silentFrames += 1;
    }

    //Stop drawing after ~1.5s of silence to save battery
    if (silentFrames > 90) {
        animationId = null;
        return;
    }

    animationId = requestAnimationFrame(renderLoop);
}

function startRendering() {
    if (animationId === null) {
        silentFrames = 0;
        animationId = requestAnimationFrame(renderLoop);
    }
}

/////init/////
resizeCanvas();
