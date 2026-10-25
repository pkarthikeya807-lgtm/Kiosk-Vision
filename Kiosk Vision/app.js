/**
 * AURA - Accessible Restaurant Kiosk Application Engine
 * =========================================================================
 * Full-stack Client Controller providing:
 * 1. Accessibility Mode Controller (Standard, Blind, Deaf, Amputee)
 * 2. Web Audio Synthesizer (Tone cues for screen-free feedback)
 * 3. Web Speech API STT & TTS (Voice commands & screen narration)
 * 4. Deaf Mode Visual Captions & Complete Keyboard Hotkey Grid
 * 5. MediaPipe Face Mesh Head-Gesture Navigation & Dwell-Click Engine
 * 6. Shopping Cart & Live Order Tracking State Synchronization
 * =========================================================================
 */

// ---------------------------------------------------------------------------
// 1. SOUND EFFECTS SYNTHESIZER (Web Audio API)
// ---------------------------------------------------------------------------
class SoundEffectsEngine {
  constructor() {
    this.ctx = null;
    this.soundEnabled = true;
  }

  init() {
    if (!this.ctx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (AudioContext) {
        this.ctx = new AudioContext();
      }
    }
  }

  playTone(freq, type = 'sine', duration = 0.15, gainVal = 0.2) {
    if (!this.soundEnabled) return;
    try {
      this.init();
      if (!this.ctx) return;
      if (this.ctx.state === 'suspended') {
        this.ctx.resume();
      }

      const osc = this.ctx.createOscillator();
      const gainNode = this.ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, this.ctx.currentTime);

      gainNode.gain.setValueAtTime(gainVal, this.ctx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + duration);

      osc.connect(gainNode);
      gainNode.connect(this.ctx.destination);

      osc.start();
      osc.stop(this.ctx.currentTime + duration);
    } catch (e) {
      console.warn("Audio playback error:", e);
    }
  }

  // Audio Cue Presets
  cueAddToCart() {
    // Upward cheerful chime (523Hz -> 659Hz -> 784Hz)
    this.playTone(523.25, 'sine', 0.1, 0.25);
    setTimeout(() => this.playTone(659.25, 'sine', 0.1, 0.25), 100);
    setTimeout(() => this.playTone(783.99, 'triangle', 0.2, 0.25), 200);
  }

  cueRemoveFromCart() {
    // Descending tone (600Hz -> 400Hz)
    this.playTone(600, 'sine', 0.1, 0.2);
    setTimeout(() => this.playTone(400, 'sine', 0.15, 0.2), 100);
  }

  cueFocusChange() {
    // Soft tick
    this.playTone(880, 'sine', 0.04, 0.08);
  }

  cueDwellProgress() {
    // Gentle ascending tick
    this.playTone(1046, 'sine', 0.05, 0.05);
  }

  cueOrderConfirmed() {
    // Major chord fanfare
    const chord = [523.25, 659.25, 783.99, 1046.50];
    chord.forEach((freq, idx) => {
      setTimeout(() => this.playTone(freq, 'triangle', 0.35, 0.3), idx * 120);
    });
  }

  cueError() {
    this.playTone(220, 'sawtooth', 0.25, 0.25);
  }
}

// ---------------------------------------------------------------------------
// 2. VISUAL CAPTION & ANNOUNCER ENGINE (WCAG Live Captions & Screen Readers)
// ---------------------------------------------------------------------------
class CaptionAndAnnouncerEngine {
  constructor() {
    this.captionBar = document.getElementById('visual-caption-bar');
    this.captionText = document.getElementById('caption-text');
    this.soundIndicator = document.getElementById('sound-indicator');
    this.politeAnnouncer = document.getElementById('aria-polite-announcer');
    this.assertiveAnnouncer = document.getElementById('aria-assertive-announcer');
    this.toastContainer = document.getElementById('toast-container');
  }

  announce(text, isHighPriority = false) {
    // 1. Update Screen Reader Live Regions
    if (isHighPriority && this.assertiveAnnouncer) {
      this.assertiveAnnouncer.textContent = text;
    } else if (this.politeAnnouncer) {
      this.politeAnnouncer.textContent = text;
    }

    // 2. Update Visual Caption Subtitles (Deaf Mode Support)
    if (this.captionText) {
      this.captionText.textContent = text;
      if (this.soundIndicator) {
        this.soundIndicator.classList.add('active');
        clearTimeout(this.soundTimer);
        this.soundTimer = setTimeout(() => {
          this.soundIndicator.classList.remove('active');
        }, 2500);
      }
    }
  }

  showToast(message, type = 'info') {
    if (!this.toastContainer) return;
    const toast = document.createElement('div');
    toast.className = `toast-msg toast-${type}`;
    
    let icon = 'ℹ️';
    if (type === 'success') icon = '✅';
    if (type === 'error') icon = '⚠️';

    toast.innerHTML = `<span aria-hidden="true">${icon}</span> <span>${message}</span>`;
    this.toastContainer.appendChild(toast);

    requestAnimationFrame(() => toast.classList.add('show'));

    setTimeout(() => {
      toast.classList.remove('show');
      setTimeout(() => toast.remove(), 300);
    }, 4000);
  }
}

// ---------------------------------------------------------------------------
// 3. SPEECH ENGINE (Web Speech API - SpeechRecognition & SpeechSynthesis)
// ---------------------------------------------------------------------------
class SpeechEngine {
  constructor(appController) {
    this.app = appController;
    this.isListening = false;
    this.recognition = null;
    this.synth = window.speechSynthesis || null;
    this.voiceBtn = document.getElementById('btn-voice-toggle');
    this.initRecognition();
  }

  initRecognition() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      console.warn("Web Speech Recognition API is not supported in this browser.");
      return;
    }

    this.recognition = new SpeechRecognition();
    this.recognition.continuous = true;
    this.recognition.interimResults = false;
    this.recognition.lang = 'en-US';

    this.recognition.onstart = () => {
      this.isListening = true;
      if (this.voiceBtn) this.voiceBtn.classList.add('listening');
      this.app.captionEngine.showToast("Voice Listening Active", "info");
    };

    this.recognition.onresult = (event) => {
      const lastIndex = event.results.length - 1;
      const transcript = event.results[lastIndex][0].transcript.trim().toLowerCase();
      console.log("Voice Command Detected:", transcript);
      this.handleVoiceCommand(transcript);
    };

    this.recognition.onerror = (event) => {
      console.warn("Speech recognition error:", event.error);
      if (event.error === 'not-allowed') {
        this.app.captionEngine.showToast("Microphone permission denied", "error");
        this.stopListening();
      }
    };

    this.recognition.onend = () => {
      // Auto-restart if blind mode is active
      if (this.isListening && this.app.currentMode === 'blind') {
        try {
          this.recognition.start();
        } catch (e) {
          console.warn("Speech restart error:", e);
        }
      } else {
        this.isListening = false;
        if (this.voiceBtn) this.voiceBtn.classList.remove('listening');
      }
    };
  }

  startListening() {
    if (!this.recognition) return;
    try {
      this.isListening = true;
      this.recognition.start();
      if (this.voiceBtn) this.voiceBtn.classList.add('listening');
    } catch (e) {
      console.log("Recognition already active");
    }
  }

  stopListening() {
    this.isListening = false;
    if (this.recognition) {
      try {
        this.recognition.stop();
      } catch (e) {}
    }
    if (this.voiceBtn) this.voiceBtn.classList.remove('listening');
  }

  toggleListening() {
    if (this.isListening) {
      this.stopListening();
      this.speak("Microphone muted.");
    } else {
      this.startListening();
      this.speak("Listening for voice commands. Say Add followed by a number or dish name.");
    }
  }

  speak(text, priority = false) {
    // Output captions in tandem
    this.app.captionEngine.announce(text, priority);

    if (!this.synth) return;
    
    // Cancel ongoing speech if priority
    if (priority) {
      this.synth.cancel();
    }

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1.0;
    utterance.pitch = 1.0;
    utterance.lang = 'en-US';

    this.synth.speak(utterance);
  }

  handleVoiceCommand(rawText) {
    const text = rawText.toLowerCase().replace(/[.,\/#!$%\^&\*;:{}=\-_`~()]/g,"");
    this.app.captionEngine.announce(`Voice heard: "${rawText}"`);

    // Mode Switches
    if (text.includes("blind mode") || text.includes("voice mode")) {
      this.app.setMode('blind');
      return;
    }
    if (text.includes("deaf mode") || text.includes("visual mode")) {
      this.app.setMode('deaf');
      return;
    }
    if (text.includes("amputee mode") || text.includes("gesture mode") || text.includes("camera mode")) {
      this.app.setMode('amputee');
      return;
    }
    if (text.includes("standard mode")) {
      this.app.setMode('standard');
      return;
    }

    // Number Selection Voice Commands: "Add 1", "Add number 2", "Select 3"
    const numberWords = { 'one': 1, 'two': 2, 'three': 3, 'four': 4, 'five': 5, 'six': 6, 'seven': 7, 'eight': 8, 'nine': 9 };
    let targetNum = null;

    const matchDigit = text.match(/\b([1-9])\b/);
    if (matchDigit) {
      targetNum = parseInt(matchDigit[1], 10);
    } else {
      for (const [word, num] of Object.entries(numberWords)) {
        if (text.includes(word)) {
          targetNum = num;
          break;
        }
      }
    }

    if (targetNum && (text.includes("add") || text.includes("order") || text.includes("select") || text.includes("choose") || text.includes("item"))) {
      this.app.addItemByShortcut(targetNum);
      return;
    }

    // Food Name Matches
    if (text.includes("fry") || text.includes("fries") || text.includes("truffle")) {
      this.app.addItemByShortcut(1);
      return;
    }
    if (text.includes("bruschetta")) {
      this.app.addItemByShortcut(2);
      return;
    }
    if (text.includes("calamari") || text.includes("squid")) {
      this.app.addItemByShortcut(3);
      return;
    }
    if (text.includes("burger") || text.includes("angus")) {
      this.app.addItemByShortcut(4);
      return;
    }
    if (text.includes("pasta") || text.includes("mushroom") || text.includes("tagliatelle")) {
      this.app.addItemByShortcut(5);
      return;
    }
    if (text.includes("salmon") || text.includes("fish")) {
      this.app.addItemByShortcut(6);
      return;
    }
    if (text.includes("hibiscus") || text.includes("cooler") || text.includes("mint")) {
      this.app.addItemByShortcut(7);
      return;
    }
    if (text.includes("latte") || text.includes("coffee") || text.includes("cold brew")) {
      this.app.addItemByShortcut(8);
      return;
    }
    if (text.includes("cake") || text.includes("lava") || text.includes("dessert") || text.includes("chocolate")) {
      this.app.addItemByShortcut(9);
      return;
    }

    // Cart Commands
    if (text.includes("open cart") || text.includes("view cart") || text.includes("show cart") || text.includes("read cart")) {
      this.app.openCart();
      return;
    }
    if (text.includes("close cart") || text.includes("hide cart")) {
      this.app.closeCart();
      return;
    }
    if (text.includes("clear cart") || text.includes("empty cart")) {
      this.app.clearCart();
      return;
    }

    // Checkout & Payment Commands
    if (text.includes("checkout") || text.includes("pay") || text.includes("proceed to payment")) {
      this.app.openPaymentModal();
      return;
    }
    if (text.includes("confirm payment") || text.includes("confirm order") || text.includes("place order") || text.includes("finish order")) {
      this.app.executePayment();
      return;
    }

    // Category / Menu Inquiry Commands
    if (text.includes("read menu") || text.includes("what is on the menu")) {
      this.app.readFullMenu();
      return;
    }
    if (text.includes("show appetizers") || text.includes("read appetizers")) {
      this.app.filterCategory("Appetizers");
      return;
    }
    if (text.includes("show mains") || text.includes("read mains")) {
      this.app.filterCategory("Mains");
      return;
    }
    if (text.includes("show drinks") || text.includes("read drinks") || text.includes("beverages")) {
      this.app.filterCategory("Drinks");
      return;
    }
    if (text.includes("show desserts") || text.includes("read desserts")) {
      this.app.filterCategory("Desserts");
      return;
    }

    // Help
    if (text.includes("help") || text.includes("what can i say")) {
      this.app.openHelpModal();
      return;
    }

    // Unrecognized fallback
    this.speak(`I heard "${rawText}". Say Add followed by a dish number 1 to 9, or say Open Cart.`);
  }
}

// ---------------------------------------------------------------------------
// 4. KEYBOARD SHORTCUT ENGINE (Deaf Mode & Universal Keyboard Control)
// ---------------------------------------------------------------------------
class KeyboardShortcutEngine {
  constructor(appController) {
    this.app = appController;
    this.initListeners();
  }

  initListeners() {
    window.addEventListener('keydown', (e) => {
      // Ignore shortcut keys if user is typing in a form input/textarea
      if (['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;

      const key = e.key;

      // 1-9 Number Hotkeys: Add food items
      if (key >= '1' && key <= '9') {
        e.preventDefault();
        this.app.addItemByShortcut(parseInt(key, 10));
        return;
      }

      // Mode Switching Keys
      if (key === '0') {
        e.preventDefault();
        this.app.setMode('standard');
        return;
      }
      if (key.toLowerCase() === 'b') {
        e.preventDefault();
        this.app.setMode('blind');
        return;
      }
      if (key.toLowerCase() === 'd') {
        e.preventDefault();
        this.app.setMode('deaf');
        return;
      }
      if (key.toLowerCase() === 'a') {
        e.preventDefault();
        this.app.setMode('amputee');
        return;
      }

      // Cart Toggle [C]
      if (key.toLowerCase() === 'c') {
        e.preventDefault();
        this.app.toggleCart();
        return;
      }

      // Voice Toggle [V]
      if (key.toLowerCase() === 'v') {
        e.preventDefault();
        this.app.speechEngine.toggleListening();
        return;
      }

      // Sound Cues Toggle [S]
      if (key.toLowerCase() === 's') {
        e.preventDefault();
        this.app.toggleSoundCues();
        return;
      }

      // Help Modal [H]
      if (key.toLowerCase() === 'h') {
        e.preventDefault();
        this.app.openHelpModal();
        return;
      }

      // Escape [Esc]: Close all active modals
      if (key === 'Escape') {
        e.preventDefault();
        this.app.closeAllModals();
        return;
      }

      // Enter: Confirm active view / Proceed to Checkout
      if (key === 'Enter') {
        if (this.app.isPaymentModalOpen) {
          e.preventDefault();
          this.app.executePayment();
        } else if (this.app.isCartDrawerOpen) {
          e.preventDefault();
          this.app.openPaymentModal();
        }
      }
    });
  }
}

// ---------------------------------------------------------------------------
// 5. AMPUTEE MODE: HEAD GESTURE & DWELL-CLICK ENGINE (MediaPipe Face Mesh)
// ---------------------------------------------------------------------------
class HeadGestureEngine {
  constructor(appController) {
    this.app = appController;
    this.isActive = false;
    this.videoElement = document.getElementById('webcam-video');
    this.canvasElement = document.getElementById('face-mesh-canvas');
    this.canvasCtx = this.canvasElement ? this.canvasElement.getContext('2d') : null;
    this.cameraHud = document.getElementById('amputee-camera-hud');

    this.arrowUp = document.getElementById('gesture-arrow-up');
    this.arrowDown = document.getElementById('gesture-arrow-down');
    this.arrowLeft = document.getElementById('gesture-arrow-left');
    this.arrowRight = document.getElementById('gesture-arrow-right');
    this.dwellTargetName = document.getElementById('dwell-target-name');

    // Dwell ring elements
    this.dwellRing = document.getElementById('dwell-cursor-ring');
    this.dwellProgressCircle = document.getElementById('dwell-progress-circle');

    // Gesture Calibration and Smoothing State
    this.yawHistory = [];
    this.pitchHistory = [];
    this.lastActionTime = 0;
    this.actionCooldownMs = 600; // Cooldown between gesture steps

    // Dwell-Click State
    this.currentDwellTarget = null;
    this.dwellStartTime = null;
    this.dwellDurationMs = 1500; // 1.5 seconds dwell
    this.dwellAnimationFrame = null;

    // Focus Index for Head Yaw Navigation
    this.allDwellTargets = [];
    this.focusedTargetIndex = 0;

    this.faceMesh = null;
    this.camera = null;
  }

  async init() {
    if (!window.FaceMesh) {
      console.warn("MediaPipe FaceMesh script is loading or unavailable.");
      return;
    }

    try {
      this.faceMesh = new window.FaceMesh({
        locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${file}`
      });

      this.faceMesh.setOptions({
        maxNumFaces: 1,
        refineLandmarks: true,
        minDetectionConfidence: 0.5,
        minTrackingConfidence: 0.5
      });

      this.faceMesh.onResults((results) => this.onLandmarksResult(results));

      if (window.Camera && this.videoElement) {
        this.camera = new window.Camera(this.videoElement, {
          onFrame: async () => {
            if (this.isActive && this.faceMesh) {
              await this.faceMesh.send({ image: this.videoElement });
            }
          },
          width: 320,
          height: 240
        });
      }
    } catch (e) {
      console.error("Error initializing MediaPipe Face Mesh:", e);
    }
  }

  start() {
    this.isActive = true;
    if (this.cameraHud) this.cameraHud.classList.remove('hidden');
    if (this.dwellRing) this.dwellRing.classList.remove('hidden');

    this.updateDwellTargetsList();
    this.bindHoverDwellEvents();

    if (this.camera) {
      this.camera.start().catch((err) => {
        console.warn("Webcam access error:", err);
        this.app.captionEngine.showToast("Webcam access unavailable. Head tracking disabled.", "error");
      });
    } else {
      this.init().then(() => {
        if (this.camera) this.camera.start();
      });
    }
  }

  stop() {
    this.isActive = false;
    if (this.cameraHud) this.cameraHud.classList.add('hidden');
    if (this.dwellRing) this.dwellRing.classList.add('hidden');
    this.cancelDwell();
    if (this.camera) {
      try {
        this.camera.stop();
      } catch (e) {}
    }
  }

  updateDwellTargetsList() {
    this.allDwellTargets = Array.from(document.querySelectorAll('.dwell-target:not(.hidden)'));
  }

  onLandmarksResult(results) {
    if (!this.isActive) return;

    // Draw on visual HUD canvas
    if (this.canvasCtx && this.canvasElement) {
      this.canvasCtx.save();
      this.canvasCtx.clearRect(0, 0, this.canvasElement.width, this.canvasElement.height);
      this.canvasCtx.drawImage(results.image, 0, 0, this.canvasElement.width, this.canvasElement.height);

      if (results.multiFaceLandmarks && results.multiFaceLandmarks.length > 0) {
        const landmarks = results.multiFaceLandmarks[0];
        
        // Draw key landmark dots
        this.canvasCtx.fillStyle = "#38bdf8";
        const keyIndices = [1, 33, 263, 61, 291, 199];
        keyIndices.forEach(idx => {
          const pt = landmarks[idx];
          if (pt) {
            this.canvasCtx.beginPath();
            this.canvasCtx.arc(pt.x * this.canvasElement.width, pt.y * this.canvasElement.height, 3, 0, 2 * Math.PI);
            this.canvasCtx.fill();
          }
        });

        // Compute Head Pose Angles
        this.processHeadPose(landmarks);
      }
      this.canvasCtx.restore();
    }
  }

  processHeadPose(landmarks) {
    const noseTip = landmarks[1];          // Nose tip
    const leftCheek = landmarks[234];      // Left edge of face
    const rightCheek = landmarks[454];     // Right edge of face
    const forehead = landmarks[10];        // Top forehead
    const chin = landmarks[152];           // Bottom chin

    if (!noseTip || !leftCheek || !rightCheek || !forehead || !chin) return;

    // 1. Compute Yaw (Turn Left/Right)
    const distToLeft = Math.abs(noseTip.x - leftCheek.x);
    const distToRight = Math.abs(noseTip.x - rightCheek.x);
    const totalWidth = distToLeft + distToRight;
    const yawRatio = (distToLeft - distToRight) / (totalWidth || 1); // < -0.18 = Right, > 0.18 = Left

    // 2. Compute Pitch (Tilt Up/Down)
    const distToForehead = Math.abs(noseTip.y - forehead.y);
    const distToChin = Math.abs(noseTip.y - chin.y);
    const totalHeight = distToForehead + distToChin;
    const pitchRatio = (distToForehead - distToChin) / (totalHeight || 1);

    const now = Date.now();
    const canAct = (now - this.lastActionTime) > this.actionCooldownMs;

    // Reset visual arrow indicators
    [this.arrowLeft, this.arrowRight, this.arrowUp, this.arrowDown].forEach(el => el && el.classList.remove('active'));

    // Thresholds
    const YAW_THRESHOLD = 0.18;
    const PITCH_THRESHOLD = 0.12;

    // Turn Right: Move Focus Next
    if (yawRatio < -YAW_THRESHOLD) {
      if (this.arrowRight) this.arrowRight.classList.add('active');
      if (canAct) {
        this.navigateFocus(1);
        this.lastActionTime = now;
      }
    } 
    // Turn Left: Move Focus Previous
    else if (yawRatio > YAW_THRESHOLD) {
      if (this.arrowLeft) this.arrowLeft.classList.add('active');
      if (canAct) {
        this.navigateFocus(-1);
        this.lastActionTime = now;
      }
    }

    // Tilt Down: Scroll Page Down
    if (pitchRatio > PITCH_THRESHOLD) {
      if (this.arrowDown) this.arrowDown.classList.add('active');
      if (canAct) {
        window.scrollBy({ top: 220, behavior: 'smooth' });
        this.lastActionTime = now;
      }
    }
    // Tilt Up: Scroll Page Up
    else if (pitchRatio < -PITCH_THRESHOLD) {
      if (this.arrowUp) this.arrowUp.classList.add('active');
      if (canAct) {
        window.scrollBy({ top: -220, behavior: 'smooth' });
        this.lastActionTime = now;
      }
    }
  }

  navigateFocus(direction) {
    this.updateDwellTargetsList();
    if (this.allDwellTargets.length === 0) return;

    this.focusedTargetIndex = (this.focusedTargetIndex + direction + this.allDwellTargets.length) % this.allDwellTargets.length;
    const target = this.allDwellTargets[this.focusedTargetIndex];

    if (target) {
      // Remove prior focus styles
      this.allDwellTargets.forEach(el => el.classList.remove('dwell-active-focus'));
      target.classList.add('dwell-active-focus');
      target.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      this.app.soundEngine.cueFocusChange();
      this.startDwellOnElement(target);
    }
  }

  bindHoverDwellEvents() {
    // Allow mouse hover or head focus to initiate 1.5s dwell-click
    document.addEventListener('mouseover', (e) => {
      if (!this.isActive) return;
      const target = e.target.closest('.dwell-target');
      if (target && target !== this.currentDwellTarget) {
        this.startDwellOnElement(target);
      }
    });

    document.addEventListener('mouseout', (e) => {
      if (!this.isActive) return;
      const target = e.target.closest('.dwell-target');
      if (target && target === this.currentDwellTarget) {
        this.cancelDwell();
      }
    });
  }

  startDwellOnElement(element) {
    this.cancelDwell();
    this.currentDwellTarget = element;
    this.dwellStartTime = Date.now();

    if (this.dwellTargetName) {
      const name = element.getAttribute('aria-label') || element.innerText || 'Element';
      this.dwellTargetName.textContent = `Target: ${name.slice(0, 18)}`;
    }

    // Position Dwell Progress Ring over target
    this.positionDwellRing(element);
    this.runDwellAnimation();
  }

  positionDwellRing(element) {
    if (!this.dwellRing) return;
    const rect = element.getBoundingClientRect();
    this.dwellRing.style.top = `${rect.top + rect.height / 2}px`;
    this.dwellRing.style.left = `${rect.left + rect.width / 2}px`;
    this.dwellRing.classList.remove('hidden');
  }

  runDwellAnimation() {
    if (!this.currentDwellTarget || !this.isActive) return;

    const elapsed = Date.now() - this.dwellStartTime;
    const progress = Math.min(elapsed / this.dwellDurationMs, 1.0);

    // Circumference = 2 * PI * 26 ≈ 163.36
    const circumference = 163.36;
    const offset = circumference - (progress * circumference);
    if (this.dwellProgressCircle) {
      this.dwellProgressCircle.style.strokeDashoffset = offset;
    }

    if (progress >= 1.0) {
      // DWELL CLICK TRIGGERED!
      this.triggerDwellClick(this.currentDwellTarget);
    } else {
      this.dwellAnimationFrame = requestAnimationFrame(() => this.runDwellAnimation());
    }
  }

  triggerDwellClick(element) {
    this.app.soundEngine.cueAddToCart();
    element.click();
    this.app.captionEngine.showToast("Dwell Click Activated!", "success");

    // Flash ring effect
    if (this.dwellProgressCircle) {
      this.dwellProgressCircle.style.stroke = "#34d399";
    }

    this.cancelDwell();
  }

  cancelDwell() {
    if (this.dwellAnimationFrame) {
      cancelAnimationFrame(this.dwellAnimationFrame);
      this.dwellAnimationFrame = null;
    }
    this.currentDwellTarget = null;
    this.dwellStartTime = null;

    if (this.dwellProgressCircle) {
      this.dwellProgressCircle.style.strokeDashoffset = 163.36;
      this.dwellProgressCircle.style.stroke = "var(--accent-primary)";
    }
    if (this.dwellRing) {
      this.dwellRing.classList.add('hidden');
    }
    if (this.dwellTargetName) {
      this.dwellTargetName.textContent = "Target: None";
    }
  }
}

// ---------------------------------------------------------------------------
// 6. MAIN APPLICATION CONTROLLER
// ---------------------------------------------------------------------------
class RestaurantAppController {
  constructor() {
    // Accessibility Mode: 'standard', 'blind', 'deaf', 'amputee'
    this.currentMode = 'standard';
    this.cart = []; // [{ id, name, price, quantity, speech_description, shortcut_num }]
    this.menuCatalog = [];
    this.activeCategory = 'All';

    // State flags
    this.isCartDrawerOpen = false;
    this.isPaymentModalOpen = false;
    this.isTrackerModalOpen = false;
    this.isHelpModalOpen = false;

    // Subsystems
    this.soundEngine = new SoundEffectsEngine();
    this.captionEngine = new CaptionAndAnnouncerEngine();
    this.speechEngine = new SpeechEngine(this);
    this.shortcutEngine = new KeyboardShortcutEngine(this);
    this.gestureEngine = new HeadGestureEngine(this);

    // Initializer
    this.init();
  }

  async init() {
    this.bindDOMEvents();
    await this.fetchMenu();
    this.renderMenu();
    this.updateCartUI();

    // Initial Welcome Message
    this.captionEngine.announce("Welcome to AURA. Press 1 to 9 to order, or select Blind, Deaf, or Amputee mode.");
  }

  // -------------------------------------------------------------------------
  // Menu Fetching & Rendering
  // -------------------------------------------------------------------------
  async fetchMenu() {
    try {
      const response = await fetch('/api/menu');
      if (response.ok) {
        const groupedData = await response.json();
        this.menuCatalog = [];
        for (const cat in groupedData) {
          this.menuCatalog.push(...groupedData[cat]);
        }
      } else {
        throw new Error("Backend offline");
      }
    } catch (e) {
      console.warn("Using offline fallback catalog:", e);
      // Fallback local menu if FastAPI backend is starting up
      this.menuCatalog = [
        { id: 1, category: "Appetizers", name: "Crispy Truffle Fries", price: 8.50, description: "Hand-cut golden potatoes tossed with Italian white truffle oil, grated parmesan cheese, and fresh rosemary sprigs.", speech_description: "Crispy Truffle Fries for 8 dollars and 50 cents.", dietary_tags: "Vegetarian, Gluten-Free Option", allergens: "Dairy", calories: 420, image_url: "https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=600&auto=format&fit=crop&q=80", shortcut_num: 1 },
        { id: 2, category: "Appetizers", name: "Artisanal Bruschetta", price: 9.00, description: "Toasted sourdough slices topped with heirloom cherry tomatoes, fresh sweet basil, garlic, and aged balsamic glaze.", speech_description: "Artisanal Bruschetta for 9 dollars.", dietary_tags: "Vegan", allergens: "Gluten", calories: 280, image_url: "https://images.unsplash.com/photo-1572695157366-5e585ab2b69f?w=600&auto=format&fit=crop&q=80", shortcut_num: 2 },
        { id: 3, category: "Appetizers", name: "Golden Calamari Rings", price: 12.00, description: "Tender wild-caught calamari lightly dusted in sea salt & pepper, served with a zesty garlic citrus aioli and charred lemon.", speech_description: "Golden Calamari Rings for 12 dollars.", dietary_tags: "Pescatarian", allergens: "Shellfish, Egg", calories: 390, image_url: "https://images.unsplash.com/photo-1599488615731-7e5c2823ff28?w=600&auto=format&fit=crop&q=80", shortcut_num: 3 },
        { id: 4, category: "Mains", name: "Gourmet Prime Angus Burger", price: 16.50, description: "100% Grass-fed Angus beef patty, aged smoked cheddar, butterhead lettuce, vine tomato, and signature secret relish on brioche.", speech_description: "Gourmet Prime Angus Burger for 16 dollars and 50 cents.", dietary_tags: "High Protein", allergens: "Dairy, Gluten, Egg", calories: 780, image_url: "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=600&auto=format&fit=crop&q=80", shortcut_num: 4 },
        { id: 5, category: "Mains", name: "Creamy Wild Mushroom Tagliatelle", price: 15.00, description: "Fresh handcrafted ribbon pasta folded in a roasted garlic, chanterelle, and porcini mushroom cream sauce with fresh thyme.", speech_description: "Creamy Wild Mushroom Tagliatelle for 15 dollars.", dietary_tags: "Vegetarian", allergens: "Dairy, Gluten", calories: 620, image_url: "https://images.unsplash.com/photo-1621996346565-e3d5d6281072?w=600&auto=format&fit=crop&q=80", shortcut_num: 5 },
        { id: 6, category: "Mains", name: "Pan-Seared Pacific Salmon", price: 21.00, description: "Sustainably sourced salmon fillet with crispy skin, served on a bed of roasted asparagus, lemon-dill velouté, and crushed baby potatoes.", speech_description: "Pan-Seared Pacific Salmon for 21 dollars.", dietary_tags: "Gluten-Free, Pescatarian", allergens: "Fish, Dairy", calories: 540, image_url: "https://images.unsplash.com/photo-1467003909585-2f8a72700288?w=600&auto=format&fit=crop&q=80", shortcut_num: 6 },
        { id: 7, category: "Drinks", name: "Sparkling Mint Hibiscus Cooler", price: 5.50, description: "Chilled organic hibiscus blossom tea infused with crushed garden mint, freshly squeezed lime juice, and sparkling mineral water.", speech_description: "Sparkling Mint Hibiscus Cooler for 5 dollars and 50 cents.", dietary_tags: "Vegan, Non-Alcoholic", allergens: "None", calories: 65, image_url: "https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?w=600&auto=format&fit=crop&q=80", shortcut_num: 7 },
        { id: 8, category: "Drinks", name: "Cold Brew Hazelnut Latte", price: 6.00, description: "24-hour slow-steeped single-origin cold brew coffee with toasted hazelnut syrup and creamy oat milk over artisanal ice.", speech_description: "Cold Brew Hazelnut Latte for 6 dollars.", dietary_tags: "Vegan, Dairy-Free", allergens: "Tree Nuts", calories: 140, image_url: "https://images.unsplash.com/photo-1517701550927-30cf4ba1dba5?w=600&auto=format&fit=crop&q=80", shortcut_num: 8 },
        { id: 9, category: "Desserts", name: "Warm Valrhona Lava Cake", price: 9.50, description: "Decadent dark chocolate molten fondant with a flowing center, paired with Madagascar bourbon vanilla bean gelato.", speech_description: "Warm Valrhona Lava Cake for 9 dollars and 50 cents.", dietary_tags: "Vegetarian", allergens: "Dairy, Gluten, Egg", calories: 510, image_url: "https://images.unsplash.com/photo-1606313564200-e75d5e30476c?w=600&auto=format&fit=crop&q=80", shortcut_num: 9 }
      ];
    }
  }

  renderMenu() {
    const grid = document.getElementById('menu-grid');
    if (!grid) return;

    const filtered = this.activeCategory === 'All' 
      ? this.menuCatalog 
      : this.menuCatalog.filter(item => item.category === this.activeCategory);

    grid.innerHTML = filtered.map(item => {
      const dietChips = item.dietary_tags 
        ? item.dietary_tags.split(',').map(tag => `<span class="diet-chip">${tag.trim()}</span>`).join('') 
        : '';
      const allergenChip = item.allergens && item.allergens !== 'None' 
        ? `<span class="allergen-chip" title="Allergen info">⚠️ ${item.allergens}</span>` 
        : '';

      return `
        <article class="food-card" aria-label="${item.name}, $${item.price.toFixed(2)}, Hotkey ${item.shortcut_num}">
          <span class="shortcut-badge" aria-hidden="true">${item.shortcut_num}</span>
          <div class="card-media-wrap">
            <img src="${item.image_url}" alt="Photo of ${item.name}" class="food-img" loading="lazy">
          </div>
          <div class="card-body">
            <div class="card-top-info">
              <h3 class="food-title">${item.name}</h3>
              <span class="food-price">$${item.price.toFixed(2)}</span>
            </div>
            <p class="food-description">${item.description}</p>
            <div class="dietary-chips-row">
              ${dietChips}
              ${allergenChip}
            </div>
            <button class="btn-add-food dwell-target" data-id="${item.id}" aria-label="Add ${item.name} to order, key ${item.shortcut_num}">
              <span>+ Add to Order</span>
              <span class="key-tag" aria-hidden="true">[Key ${item.shortcut_num}]</span>
            </button>
          </div>
        </article>
      `;
    }).join('');

    // Re-bind dwell targets
    if (this.currentMode === 'amputee') {
      this.gestureEngine.updateDwellTargetsList();
    }
  }

  filterCategory(category) {
    this.activeCategory = category;
    
    // Update tab styling
    document.querySelectorAll('.category-pill').forEach(pill => {
      const isSelected = pill.dataset.category === category;
      pill.classList.toggle('active', isSelected);
      pill.setAttribute('aria-selected', isSelected ? 'true' : 'false');
    });

    this.renderMenu();
    this.speechEngine.speak(`Showing ${category} category.`);
  }

  readFullMenu() {
    const names = this.menuCatalog.map(i => `Number ${i.shortcut_num}: ${i.name} for ${i.price.toFixed(2)} dollars`).join('. ');
    this.speechEngine.speak(`Here is our complete menu: ${names}. Say Add followed by a number to add any dish.`);
  }

  // -------------------------------------------------------------------------
  // Cart Actions & Synchronization
  // -------------------------------------------------------------------------
  addItemByShortcut(shortcutNum) {
    const item = this.menuCatalog.find(i => i.shortcut_num === shortcutNum);
    if (item) {
      this.addToCart(item);
    } else {
      this.speechEngine.speak(`Item number ${shortcutNum} is not available on the menu.`);
    }
  }

  addToCart(item) {
    const existing = this.cart.find(c => c.id === item.id);
    if (existing) {
      existing.quantity += 1;
    } else {
      this.cart.push({
        id: item.id,
        name: item.name,
        price: item.price,
        quantity: 1,
        speech_description: item.speech_description,
        shortcut_num: item.shortcut_num
      });
    }

    this.soundEngine.cueAddToCart();
    const announcement = `Added ${item.name} to order. Cart now contains ${this.getCartTotalCount()} items.`;
    this.speechEngine.speak(announcement);
    this.captionEngine.showToast(`Added: ${item.name}`, "success");
    this.updateCartUI();
  }

  removeFromCart(itemId) {
    const idx = this.cart.findIndex(c => c.id === itemId);
    if (idx !== -1) {
      const removed = this.cart[idx];
      if (removed.quantity > 1) {
        removed.quantity -= 1;
      } else {
        this.cart.splice(idx, 1);
      }
      this.soundEngine.cueRemoveFromCart();
      this.speechEngine.speak(`Removed 1 ${removed.name} from order.`);
      this.updateCartUI();
    }
  }

  clearCart() {
    this.cart = [];
    this.soundEngine.cueRemoveFromCart();
    this.speechEngine.speak("Cart cleared.");
    this.updateCartUI();
  }

  getCartTotalCount() {
    return this.cart.reduce((sum, item) => sum + item.quantity, 0);
  }

  getCartSubtotal() {
    return this.cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  }

  updateCartUI() {
    const count = this.getCartTotalCount();
    const subtotal = this.getCartSubtotal();
    const tax = subtotal * 0.0825;
    const total = subtotal + tax;

    // Header badge
    const badge = document.getElementById('cart-badge-count');
    if (badge) badge.textContent = count;

    // Price breakdowns
    const subtotalEl = document.getElementById('cart-subtotal-val');
    const taxEl = document.getElementById('cart-tax-val');
    const totalEl = document.getElementById('cart-total-val');
    if (subtotalEl) subtotalEl.textContent = `$${subtotal.toFixed(2)}`;
    if (taxEl) taxEl.textContent = `$${tax.toFixed(2)}`;
    if (totalEl) totalEl.textContent = `$${total.toFixed(2)}`;

    // Payment due amount label
    const dueEl = document.getElementById('payment-due-amount');
    const payBtnLabel = document.getElementById('pay-btn-label');
    if (dueEl) dueEl.textContent = `$${total.toFixed(2)}`;
    if (payBtnLabel) payBtnLabel.textContent = `Authorize & Complete Payment ($${total.toFixed(2)})`;

    // Drawer item rows
    const container = document.getElementById('cart-items-container');
    if (!container) return;

    if (this.cart.length === 0) {
      container.innerHTML = `
        <div class="empty-cart-state">
          <span class="empty-icon" aria-hidden="true">🍲</span>
          <p class="empty-text">Your cart is currently empty.</p>
          <p class="empty-subtext">Add items from the menu using number keys, voice commands, or head dwell clicks.</p>
        </div>
      `;
    } else {
      container.innerHTML = this.cart.map(item => `
        <div class="cart-item-row" aria-label="${item.quantity} ${item.name}, $${(item.price * item.quantity).toFixed(2)}">
          <div class="cart-item-info">
            <h4 class="cart-item-name">${item.name}</h4>
            <span class="cart-item-price">$${(item.price * item.quantity).toFixed(2)} ($${item.price.toFixed(2)} each)</span>
          </div>
          <div class="quantity-controls">
            <button class="qty-btn btn-qty-minus dwell-target" data-id="${item.id}" aria-label="Decrease quantity of ${item.name}">-</button>
            <span class="qty-count">${item.quantity}</span>
            <button class="qty-btn btn-qty-plus dwell-target" data-id="${item.id}" aria-label="Increase quantity of ${item.name}">+</button>
          </div>
        </div>
      `).join('');
    }

    if (this.currentMode === 'amputee') {
      this.gestureEngine.updateDwellTargetsList();
    }
  }

  // -------------------------------------------------------------------------
  // Modal & Drawer Flow Management
  // -------------------------------------------------------------------------
  openCart() {
    this.isCartDrawerOpen = true;
    const drawer = document.getElementById('cart-drawer');
    const backdrop = document.getElementById('cart-modal-backdrop');
    if (drawer) {
      drawer.classList.add('open');
      drawer.setAttribute('aria-hidden', 'false');
    }
    if (backdrop) backdrop.classList.add('active');

    const total = this.getCartSubtotal() * 1.0825;
    const msg = `Shopping cart opened. Total: ${total.toFixed(2)} dollars. Say Proceed to checkout or press Enter.`;
    this.speechEngine.speak(msg);
  }

  closeCart() {
    this.isCartDrawerOpen = false;
    const drawer = document.getElementById('cart-drawer');
    const backdrop = document.getElementById('cart-modal-backdrop');
    if (drawer) {
      drawer.classList.remove('open');
      drawer.setAttribute('aria-hidden', 'true');
    }
    if (backdrop) backdrop.classList.remove('active');
  }

  toggleCart() {
    if (this.isCartDrawerOpen) this.closeCart();
    else this.openCart();
  }

  openPaymentModal() {
    if (this.cart.length === 0) {
      this.speechEngine.speak("Your cart is empty. Add food items before checkout.");
      this.captionEngine.showToast("Cart is empty", "error");
      return;
    }

    this.closeCart();
    this.isPaymentModalOpen = true;
    const modal = document.getElementById('payment-modal');
    const backdrop = document.getElementById('payment-modal-backdrop');
    if (modal) {
      modal.classList.add('open');
      modal.setAttribute('aria-hidden', 'false');
    }
    if (backdrop) backdrop.classList.add('active');

    const total = this.getCartSubtotal() * 1.0825;
    this.speechEngine.speak(`Payment screen opened. Amount due: ${total.toFixed(2)} dollars. Say Confirm order or click Authorize Payment to complete.`);
  }

  closePaymentModal() {
    this.isPaymentModalOpen = false;
    const modal = document.getElementById('payment-modal');
    const backdrop = document.getElementById('payment-modal-backdrop');
    if (modal) {
      modal.classList.remove('open');
      modal.setAttribute('aria-hidden', 'true');
    }
    if (backdrop) backdrop.classList.remove('active');
  }

  async executePayment() {
    if (this.cart.length === 0) return;

    this.captionEngine.showToast("Processing Payment...", "info");
    const subtotal = this.getCartSubtotal();
    const tax = subtotal * 0.0825;
    const total = subtotal + tax;

    // Call FastAPI Order Creation Endpoint
    try {
      const orderPayload = {
        customer_name: "Valued Guest",
        table_or_type: "Kiosk Dine-in",
        items: this.cart.map(i => ({ menu_item_id: i.id, quantity: i.quantity })),
        accessibility_mode: this.currentMode,
        special_instructions: "Accessible pickup guidance requested"
      };

      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(orderPayload)
      });

      let orderResult;
      if (response.ok) {
        orderResult = await response.json();
      } else {
        throw new Error("Fallback local order");
      }

      this.showOrderTracker(orderResult);
    } catch (e) {
      // Local fallback simulation
      const fallbackOrder = {
        order_id: "ORD-" + Math.floor(1000 + Math.random() * 9000),
        status: "Preparing",
        subtotal: subtotal,
        tax: tax,
        total: total,
        accessibility_mode: this.currentMode,
        items: [...this.cart],
        accessibility_guidance: `Order confirmed for ${total.toFixed(2)} dollars.`
      };
      this.showOrderTracker(fallbackOrder);
    }
  }

  showOrderTracker(orderData) {
    this.closePaymentModal();
    this.isTrackerModalOpen = true;

    // Reset Cart
    const orderedItems = [...this.cart];
    this.cart = [];
    this.updateCartUI();

    const trackerModal = document.getElementById('tracker-modal');
    const trackerBackdrop = document.getElementById('tracker-modal-backdrop');
    if (trackerModal) {
      trackerModal.classList.add('open');
      trackerModal.setAttribute('aria-hidden', 'false');
    }
    if (trackerBackdrop) trackerBackdrop.classList.add('active');

    // Populate Tracker Details
    const orderIdEl = document.getElementById('tracker-order-id');
    const itemsListEl = document.getElementById('tracker-items-list');
    if (orderIdEl) orderIdEl.textContent = `#${orderData.order_id}`;

    if (itemsListEl) {
      itemsListEl.innerHTML = orderedItems.map(i => `
        <li>✓ ${i.quantity}x ${i.name} &mdash; $${(i.price * i.quantity).toFixed(2)}</li>
      `).join('');
    }

    this.soundEngine.cueOrderConfirmed();
    this.captionEngine.showToast(`Order #${orderData.order_id} Confirmed!`, "success");

    const guidance = `Order number ${orderData.order_id} has been placed successfully! The kitchen is preparing your dishes. Estimated time 10 to 12 minutes.`;
    this.speechEngine.speak(guidance, true);

    // Simulate Step Progression
    this.simulateTrackerSteps(orderData.order_id);
  }

  simulateTrackerSteps(orderId) {
    const s1 = document.getElementById('step-1');
    const s2 = document.getElementById('step-2');
    const s3 = document.getElementById('step-3');
    const s4 = document.getElementById('step-4');
    const flashBanner = document.getElementById('order-flash-banner');

    // Step 2 Active
    setTimeout(() => {
      if (s2) { s2.className = 'step-item step-completed'; }
      if (s3) { s3.className = 'step-item step-active'; }
      this.captionEngine.announce(`Order #${orderId}: Kitchen is plating dishes.`);
    }, 5000);

    // Step 4 Ready
    setTimeout(() => {
      if (s3) { s3.className = 'step-item step-completed'; }
      if (s4) { s4.className = 'step-item step-completed'; }
      if (flashBanner) flashBanner.classList.remove('hidden');

      this.soundEngine.cueOrderConfirmed();
      const readyMsg = `Order #${orderId} is READY FOR PICKUP at Counter Number 1!`;
      this.speechEngine.speak(readyMsg, true);
      this.captionEngine.showToast(readyMsg, "success");
    }, 10000);
  }

  closeTrackerModal() {
    this.isTrackerModalOpen = false;
    const trackerModal = document.getElementById('tracker-modal');
    const trackerBackdrop = document.getElementById('tracker-modal-backdrop');
    if (trackerModal) {
      trackerModal.classList.remove('open');
      trackerModal.setAttribute('aria-hidden', 'true');
    }
    if (trackerBackdrop) trackerBackdrop.classList.remove('active');
  }

  openHelpModal() {
    this.isHelpModalOpen = true;
    const modal = document.getElementById('help-modal');
    const backdrop = document.getElementById('help-modal-backdrop');
    if (modal) {
      modal.classList.add('open');
      modal.setAttribute('aria-hidden', 'false');
    }
    if (backdrop) backdrop.classList.add('active');

    this.speechEngine.speak("Voice guide: Say Add 1 through 9 to select items. Say Open Cart to inspect items, and say Checkout to pay.");
  }

  closeHelpModal() {
    this.isHelpModalOpen = false;
    const modal = document.getElementById('help-modal');
    const backdrop = document.getElementById('help-modal-backdrop');
    if (modal) {
      modal.classList.remove('open');
      modal.setAttribute('aria-hidden', 'true');
    }
    if (backdrop) backdrop.classList.remove('active');
  }

  closeAllModals() {
    this.closeCart();
    this.closePaymentModal();
    this.closeTrackerModal();
    this.closeHelpModal();
  }

  // -------------------------------------------------------------------------
  // Accessibility Mode Controller
  // -------------------------------------------------------------------------
  setMode(mode) {
    this.currentMode = mode;
    document.body.className = `mode-${mode}`;

    // Update Mode Selector Radios
    document.querySelectorAll('.mode-btn').forEach(btn => {
      const isMatch = btn.dataset.mode === mode;
      btn.classList.toggle('active', isMatch);
      btn.setAttribute('aria-checked', isMatch ? 'true' : 'false');
    });

    const hudIcon = document.getElementById('hud-mode-icon');
    const hudTitle = document.getElementById('hud-mode-title');
    const hudDesc = document.getElementById('hud-mode-desc');

    if (mode === 'blind') {
      if (hudIcon) hudIcon.textContent = '🎙️';
      if (hudTitle) hudTitle.textContent = 'Blind Mode Active (Voice-Driven Navigation)';
      if (hudDesc) hudDesc.textContent = 'Continuous speech recognition and audio narration active. Speak commands or press 1-9.';
      
      this.gestureEngine.stop();
      this.speechEngine.startListening();
      this.speechEngine.speak("Blind Mode activated. Voice recognition is listening. Say Read menu or Add followed by a number.");
    } else if (mode === 'deaf') {
      if (hudIcon) hudIcon.textContent = '👁️';
      if (hudTitle) hudTitle.textContent = 'Deaf Mode Active (Ultra High-Contrast & Keyboard Flow)';
      if (hudDesc) hudDesc.textContent = 'High contrast visual theme active. Use hotkeys 1-9 for quick items, C for cart, Enter to pay.';
      
      this.gestureEngine.stop();
      this.speechEngine.stopListening();
      this.captionEngine.showToast("Deaf Mode Activated: High Contrast & Hotkeys Enabled", "info");
      this.captionEngine.announce("Deaf Mode Activated. All sounds have on-screen visual captions.");
    } else if (mode === 'amputee') {
      if (hudIcon) hudIcon.textContent = '📷';
      if (hudTitle) hudTitle.textContent = 'Amputee Mode Active (Head Gestures & 1.5s Dwell Click)';
      if (hudDesc) hudDesc.textContent = 'Turn head Left/Right to cycle items. Tilt Up/Down to scroll. Hold focus for 1.5s to select.';
      
      this.speechEngine.stopListening();
      this.gestureEngine.start();
      this.captionEngine.showToast("Amputee Mode Activated: Head tracking camera active", "info");
      this.captionEngine.announce("Amputee Mode Activated. Turn head left or right to move focus, dwell 1.5 seconds to click.");
    } else {
      // Standard
      if (hudIcon) hudIcon.textContent = '🔘';
      if (hudTitle) hudTitle.textContent = 'Standard Interaction Mode Active';
      if (hudDesc) hudDesc.textContent = 'Use mouse, touch, or keyboard to navigate. Select a specialized accessibility mode anytime.';
      
      this.gestureEngine.stop();
      this.speechEngine.stopListening();
      this.captionEngine.showToast("Standard Mode Activated", "info");
    }
  }

  toggleSoundCues() {
    this.soundEngine.soundEnabled = !this.soundEngine.soundEnabled;
    const soundIcon = document.getElementById('sound-icon');
    if (soundIcon) {
      soundIcon.textContent = this.soundEngine.soundEnabled ? '🔊' : '🔇';
    }
    this.captionEngine.showToast(`Audio Cues ${this.soundEngine.soundEnabled ? 'Enabled' : 'Muted'}`, "info");
  }

  // -------------------------------------------------------------------------
  // DOM Event Bindings
  // -------------------------------------------------------------------------
  bindDOMEvents() {
    // Mode Buttons
    document.querySelectorAll('.mode-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        this.setMode(btn.dataset.mode);
      });
    });

    // Category Tabs
    document.querySelectorAll('.category-pill').forEach(pill => {
      pill.addEventListener('click', () => {
        this.filterCategory(pill.dataset.category);
      });
    });

    // Delegated Food Grid Clicks
    const grid = document.getElementById('menu-grid');
    if (grid) {
      grid.addEventListener('click', (e) => {
        const addBtn = e.target.closest('.btn-add-food');
        if (addBtn) {
          const itemId = parseInt(addBtn.dataset.id, 10);
          const item = this.menuCatalog.find(i => i.id === itemId);
          if (item) this.addToCart(item);
        }
      });
    }

    // Cart Open / Close Buttons
    const openCartBtn = document.getElementById('btn-open-cart-header');
    if (openCartBtn) openCartBtn.addEventListener('click', () => this.openCart());

    const closeCartBtn = document.getElementById('btn-close-cart');
    if (closeCartBtn) closeCartBtn.addEventListener('click', () => this.closeCart());

    const cartBackdrop = document.getElementById('cart-modal-backdrop');
    if (cartBackdrop) cartBackdrop.addEventListener('click', () => this.closeCart());

    // Cart Quantity +/- Buttons (Delegated)
    const cartContainer = document.getElementById('cart-items-container');
    if (cartContainer) {
      cartContainer.addEventListener('click', (e) => {
        const plusBtn = e.target.closest('.btn-qty-plus');
        const minusBtn = e.target.closest('.btn-qty-minus');
        if (plusBtn) {
          const id = parseInt(plusBtn.dataset.id, 10);
          const item = this.menuCatalog.find(i => i.id === id);
          if (item) this.addToCart(item);
        } else if (minusBtn) {
          const id = parseInt(minusBtn.dataset.id, 10);
          this.removeFromCart(id);
        }
      });
    }

    // Cart Checkout Trigger
    const proceedCheckoutBtn = document.getElementById('btn-proceed-checkout');
    if (proceedCheckoutBtn) proceedCheckoutBtn.addEventListener('click', () => this.openPaymentModal());

    const clearCartBtn = document.getElementById('btn-clear-cart');
    if (clearCartBtn) clearCartBtn.addEventListener('click', () => this.clearCart());

    // Payment Modal Triggers
    const closePayBtn = document.getElementById('btn-close-payment');
    const cancelPayBtn = document.getElementById('btn-cancel-payment');
    if (closePayBtn) closePayBtn.addEventListener('click', () => this.closePaymentModal());
    if (cancelPayBtn) cancelPayBtn.addEventListener('click', () => this.closePaymentModal());

    const confirmPayBtn = document.getElementById('btn-confirm-payment');
    if (confirmPayBtn) confirmPayBtn.addEventListener('click', () => this.executePayment());

    // Payment Method Cards
    document.querySelectorAll('.pay-method-card').forEach(card => {
      card.addEventListener('click', () => {
        document.querySelectorAll('.pay-method-card').forEach(c => {
          c.classList.remove('active');
          c.setAttribute('aria-checked', 'false');
        });
        card.classList.add('active');
        card.setAttribute('aria-checked', 'true');
        this.captionEngine.showToast(`Selected Payment: ${card.querySelector('strong').innerText}`, "info");
      });
    });

    // Voice & Audio Toggle Buttons in Header
    const voiceBtn = document.getElementById('btn-voice-toggle');
    if (voiceBtn) voiceBtn.addEventListener('click', () => this.speechEngine.toggleListening());

    const soundBtn = document.getElementById('btn-sound-cue-toggle');
    if (soundBtn) soundBtn.addEventListener('click', () => this.toggleSoundCues());

    // Tracker Modal Close / New Order
    const closeTrackerBtn = document.getElementById('btn-close-tracker');
    const newOrderBtn = document.getElementById('btn-start-new-order');
    if (closeTrackerBtn) closeTrackerBtn.addEventListener('click', () => this.closeTrackerModal());
    if (newOrderBtn) newOrderBtn.addEventListener('click', () => this.closeTrackerModal());

    // Help Modal Close
    const closeHelpBtn = document.getElementById('btn-close-help');
    const okHelpBtn = document.getElementById('btn-ok-help');
    if (closeHelpBtn) closeHelpBtn.addEventListener('click', () => this.closeHelpModal());
    if (okHelpBtn) okHelpBtn.addEventListener('click', () => this.closeHelpModal());

    // Minimize Camera HUD Button
    const minCamBtn = document.getElementById('btn-minimize-cam');
    if (minCamBtn) {
      minCamBtn.addEventListener('click', () => {
        const hud = document.getElementById('amputee-camera-hud');
        if (hud) hud.classList.toggle('minimized');
      });
    }
  }
}

// ---------------------------------------------------------------------------
// 7. BOOTSTRAP APPLICATION
// ---------------------------------------------------------------------------
window.addEventListener('DOMContentLoaded', () => {
  window.AURA_APP = new RestaurantAppController();
});
