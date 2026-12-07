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

//Parallel tap for recording so the recorder captures what you hear
const recordingDestination = audioCtx.createMediaStreamDestination();
analyser.connect(recordingDestination);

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
    ctx.fillText('사물놀이                                                                 SAMULNORI', 8, Math.min(height - 6, height * 0.72));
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

/////Square pad fallback (browsers without container query units)/////
// Safari < 16 has no cqw/cqh units, so size the grid from its wrapper
// to keep the 4x4 pad grid square in both portrait and landscape.
function installSquarePadFallback() {
    if (window.CSS && CSS.supports('width', '1cqw')) {
        return; // native CSS keeps the grid square
    }

    const padsWrap = document.querySelector('.pads');
    const padsGrid = document.querySelector('.pads-grid');
    if (!padsWrap || !padsGrid) {
        return;
    }

    function fitPadsGrid() {
        const rect = padsWrap.getBoundingClientRect();
        const size = Math.max(0, Math.min(rect.width, rect.height));
        padsGrid.style.width = size + 'px';
        padsGrid.style.height = size + 'px';
    }

    if ('ResizeObserver' in window) {
        new ResizeObserver(fitPadsGrid).observe(padsWrap);
    } else {
        window.addEventListener('resize', fitPadsGrid);
        window.addEventListener('orientationchange', fitPadsGrid);
    }

    fitPadsGrid();
}

installSquarePadFallback();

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

/////Recorder/////
const recorder = document.getElementById('recorder');
const recordBtn = document.getElementById('record-btn');
const playBtn = document.getElementById('play-btn');
const downloadBtn = document.getElementById('download-btn');
const shareBtn = document.getElementById('share-btn');
const linkBtn = document.getElementById('link-btn');
const clearBtn = document.getElementById('clear-btn');
const recordTime = document.getElementById('record-time');
const recordStatus = document.getElementById('record-status');
const recordingPlayback = document.getElementById('recording-playback');

const MAX_RECORD_MS = 5 * 60 * 1000;
const recorderSupported =
    typeof MediaRecorder !== 'undefined' &&
    typeof audioCtx.createMediaStreamDestination === 'function';

let mediaRecorder = null;
let recordingBlob = null;
let recordingUrl = null;
let recordedDurationMs = 0;
let recordStartTime = 0;
let recordTimerId = null;
let isRecording = false;
let isStartingRecording = false;
let recordingSession = 0;
let playbackSource = null;
let statusToken = 0;

function setStatus(message, persistent) {
    recordStatus.textContent = message || '';
    const token = ++statusToken;
    if (message && !persistent) {
        window.setTimeout(() => {
            if (token === statusToken) {
                recordStatus.textContent = '';
            }
        }, 3200);
    }
}

function formatTime(ms) {
    const totalSeconds = Math.max(0, Math.floor(ms / 1000));
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return minutes + ':' + String(seconds).padStart(2, '0');
}

function pickMimeType() {
    if (
        typeof MediaRecorder === 'undefined' ||
        typeof MediaRecorder.isTypeSupported !== 'function'
    ) {
        return '';
    }
    const candidates = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/ogg;codecs=opus',
        'audio/ogg',
        'audio/mp4',
    ];
    return candidates.find((type) => MediaRecorder.isTypeSupported(type)) || '';
}

function extensionForMime(type) {
    if (!type) {
        return 'webm';
    }
    if (type.indexOf('mp4') !== -1) {
        return 'm4a';
    }
    if (type.indexOf('ogg') !== -1) {
        return 'ogg';
    }
    return 'webm';
}

function recordingFileName() {
    const now = new Date();
    const pad = (value) => String(value).padStart(2, '0');
    return (
        'samulnori-' +
        now.getFullYear() +
        pad(now.getMonth() + 1) +
        pad(now.getDate()) +
        '-' +
        pad(now.getHours()) +
        pad(now.getMinutes()) +
        pad(now.getSeconds())
    );
}

function updateRecorderUI() {
    const hasRecording = Boolean(recordingBlob);
    const isPlaying = hasRecording && !recordingPlayback.paused && !recordingPlayback.ended;

    recordBtn.disabled = !recorderSupported;
    playBtn.disabled = !hasRecording || isRecording;
    downloadBtn.disabled = !hasRecording || isRecording;
    shareBtn.disabled = !hasRecording || isRecording;
    clearBtn.disabled = !hasRecording || isRecording;
    linkBtn.disabled = false;

    recordBtn.setAttribute('aria-pressed', String(isRecording));
    recordBtn.setAttribute('aria-label', isRecording ? 'Stop recording' : 'Start recording');
    recordBtn.querySelector('.rec-glyph').textContent = isRecording ? '■' : '●';
    recordBtn.querySelector('.rec-label').textContent = isRecording ? 'Stop' : 'Record';

    playBtn.setAttribute('aria-pressed', String(isPlaying));
    playBtn.setAttribute('aria-label', isPlaying ? 'Pause recording' : 'Play recording');
    playBtn.querySelector('.rec-glyph').textContent = isPlaying ? '❚❚' : '▶';
    playBtn.querySelector('.rec-label').textContent = isPlaying ? 'Pause' : 'Play';

    recorder.classList.toggle('recording', isRecording);
}

function clearExistingRecording() {
    if (recordingUrl) {
        URL.revokeObjectURL(recordingUrl);
        recordingUrl = null;
    }
    recordingBlob = null;
    recordedDurationMs = 0;
    if (recordingPlayback.getAttribute('src')) {
        recordingPlayback.pause();
        recordingPlayback.removeAttribute('src');
        recordingPlayback.load();
    }
    recordTime.textContent = '0:00';
}

function stopRecording() {
    if (!isRecording) {
        return;
    }
    isRecording = false;
    recordedDurationMs = performance.now() - recordStartTime;
    recordTime.textContent = formatTime(recordedDurationMs);
    if (recordTimerId !== null) {
        clearInterval(recordTimerId);
        recordTimerId = null;
    }
    updateRecorderUI();
    setStatus('Processing…', true);

    const activeRecorder = mediaRecorder;
    if (activeRecorder && activeRecorder.state !== 'inactive') {
        try {
            activeRecorder.stop();
        } catch (error) {
            mediaRecorder = null;
            setStatus('Recording failed');
            updateRecorderUI();
        }
    } else {
        updateRecorderUI();
    }
}

async function startRecording() {
    if (!recorderSupported || isRecording || isStartingRecording) {
        return;
    }
    isStartingRecording = true;

    unlockAudio();
    try {
        if (audioCtx.state !== 'running') {
            await audioCtx.resume();
        }
    } catch (error) {
        //Keep going; the recorder may still work.
    }

    if (!recordingPlayback.paused) {
        recordingPlayback.pause();
    }
    clearExistingRecording();

    const mimeType = pickMimeType();
    let newRecorder;
    try {
        newRecorder = new MediaRecorder(
            recordingDestination.stream,
            mimeType ? { mimeType: mimeType } : undefined
        );
    } catch (error) {
        try {
            newRecorder = new MediaRecorder(recordingDestination.stream);
        } catch (fallbackError) {
            isStartingRecording = false;
            setStatus('Recording is not available');
            return;
        }
    }

    mediaRecorder = newRecorder;
    const chunks = [];
    const session = ++recordingSession;

    newRecorder.addEventListener('dataavailable', (event) => {
        if (event.data && event.data.size > 0) {
            chunks.push(event.data);
        }
    });

    newRecorder.addEventListener('error', () => {
        if (session !== recordingSession) {
            return;
        }
        isRecording = false;
        if (recordTimerId !== null) {
            clearInterval(recordTimerId);
            recordTimerId = null;
        }
        if (mediaRecorder === newRecorder) {
            mediaRecorder = null;
        }
        updateRecorderUI();
        setStatus('Recording failed');
    });

    newRecorder.addEventListener('stop', () => {
        if (session !== recordingSession) {
            return;
        }
        const blob = new Blob(chunks, {
            type: newRecorder.mimeType || mimeType || 'audio/webm',
        });
        if (mediaRecorder === newRecorder) {
            mediaRecorder = null;
        }

        if (blob.size === 0) {
            updateRecorderUI();
            setStatus('Nothing was recorded');
            return;
        }

        if (recordingUrl) {
            URL.revokeObjectURL(recordingUrl);
        }
        recordingBlob = blob;
        recordingUrl = URL.createObjectURL(blob);
        recordingPlayback.src = recordingUrl;
        recordingPlayback.load();

        recordTime.textContent = formatTime(recordedDurationMs);
        updateRecorderUI();
        setStatus('Recording ready');
    });

    try {
        newRecorder.start();
    } catch (error) {
        mediaRecorder = null;
        isStartingRecording = false;
        setStatus('Recording is not available');
        return;
    }

    isRecording = true;
    isStartingRecording = false;
    recordStartTime = performance.now();
    recordedDurationMs = 0;
    recordTime.textContent = '0:00';
    recordTimerId = window.setInterval(() => {
        if (!isRecording) {
            return;
        }
        const elapsed = performance.now() - recordStartTime;
        recordedDurationMs = elapsed;
        recordTime.textContent = formatTime(elapsed);
        if (elapsed >= MAX_RECORD_MS) {
            stopRecording();
            setStatus('Reached the 5 minute limit');
        }
    }, 200);

    updateRecorderUI();
    setStatus('Recording…', true);
}

function ensurePlaybackSource() {
    if (!playbackSource) {
        playbackSource = audioCtx.createMediaElementSource(recordingPlayback);
        playbackSource.connect(bassEQ);
    }
    return playbackSource;
}

async function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
        try {
            await navigator.clipboard.writeText(text);
            return true;
        } catch (error) {
            //Fall through to the legacy path.
        }
    }
    try {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.top = '-1000px';
        document.body.appendChild(textarea);
        textarea.select();
        const copied = document.execCommand('copy');
        textarea.remove();
        return copied;
    } catch (error) {
        return false;
    }
}

async function copyAppLink() {
    const copied = await copyText(window.location.href);
    setStatus(copied ? 'Link copied' : 'Could not copy link');
}

async function shareRecording() {
    if (!recordingBlob) {
        return;
    }

    const extension = extensionForMime(recordingBlob.type);
    const fileName = recordingFileName() + '.' + extension;
    const file =
        typeof File === 'function'
            ? new File([recordingBlob], fileName, {
                  type: recordingBlob.type || 'audio/webm',
              })
            : null;

    if (file && navigator.canShare && navigator.share) {
        let canShareFile = false;
        try {
            canShareFile = navigator.canShare({ files: [file] });
        } catch (error) {
            canShareFile = false;
        }

        if (canShareFile) {
            try {
                await navigator.share({
                    files: [file],
                    title: 'Samulnori Drum Pad',
                    text: 'A beat I made with the Samulnori drum pad',
                });
                setStatus('Shared');
                return;
            } catch (error) {
                if (error && error.name === 'AbortError') {
                    return;
                }
            }
        }
    }

    //File sharing is not available: keep the audio local and share the page.
    const copied = await copyText(window.location.href);
    setStatus(
        copied ? 'Audio is local — app link copied' : 'Download the audio to share it'
    );
}

recordBtn.addEventListener('click', () => {
    if (isRecording) {
        stopRecording();
    } else {
        startRecording();
    }
});

playBtn.addEventListener('click', () => {
    if (!recordingUrl) {
        return;
    }
    unlockAudio();
    ensurePlaybackSource();

    if (!recordingPlayback.paused) {
        recordingPlayback.pause();
        return;
    }

    if (
        recordingPlayback.ended ||
        (Number.isFinite(recordingPlayback.duration) &&
            recordingPlayback.currentTime >= recordingPlayback.duration)
    ) {
        recordingPlayback.currentTime = 0;
    }

    const playPromise = recordingPlayback.play();
    if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => setStatus('Playback was blocked'));
    }
    startRendering();
});

downloadBtn.addEventListener('click', () => {
    if (!recordingBlob) {
        return;
    }
    const extension = extensionForMime(recordingBlob.type);
    const link = document.createElement('a');
    link.href = recordingUrl;
    link.download = recordingFileName() + '.' + extension;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setStatus('Downloaded');
});

shareBtn.addEventListener('click', shareRecording);
linkBtn.addEventListener('click', copyAppLink);

clearBtn.addEventListener('click', () => {
    clearExistingRecording();
    updateRecorderUI();
    setStatus('Recording discarded');
});

recordingPlayback.addEventListener('play', () => {
    updateRecorderUI();
    startRendering();
});
recordingPlayback.addEventListener('pause', updateRecorderUI);
recordingPlayback.addEventListener('ended', updateRecorderUI);

if (!recorderSupported) {
    recordBtn.disabled = true;
    setStatus('Recording is not supported here', true);
}

updateRecorderUI();

/////init/////
resizeCanvas();
