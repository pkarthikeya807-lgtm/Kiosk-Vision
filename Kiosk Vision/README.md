# AURA - Inclusive & Accessible Restaurant Ordering System
**WCAG 2.1 AAA Compliant | Multi-Modal Assistive Web Application**

A modern, full-stack restaurant ordering web kiosk engineered from the ground up for three primary user demographics:
1. **Visually Impaired (Blind)** &mdash; Hands-free Voice-Driven Interaction (Web Speech STT/TTS, ARIA Live Regions, Web Audio Synthesizer Cues).
2. **Hearing Impaired (Deaf)** &mdash; High-Contrast Visual & Tactile Flow (Instant Subtitles & Captions, Visual Flashes, 1-9 Number Hotkeys, Rapid-Tap Grid).
3. **Upper-Limb Amputees (No Arms/Hands)** &mdash; Hands-Free Head-Gesture Control via Camera (MediaPipe Face Mesh in-browser tracking: Yaw/Pitch navigation & 1.5-second Dwell-Click system).

---

## 🌟 System Architecture & Key Features

```
┌──────────────────────────────────────────────────────────────────────────┐
│                         AURA ACCESSIBLE FRONTEND                         │
│   (index.html, styles.css, app.js with WCAG 2.1 AAA compliance)          │
├──────────────────┬───────────────────────┬───────────────────────────────┤
│   BLIND MODE     │       DEAF MODE       │         AMPUTEE MODE          │
│ • Speech STT/TTS │ • High-Contrast Theme │ • MediaPipe Face Mesh Tracker │
│ • Web Audio Cues │ • Closed-Captions Bar │ • Head Yaw / Pitch Navigation │
│ • ARIA Live Pol. │ • 1-9 Number Hotkeys  │ • 1.5s Dwell-Click Engine     │
└─────────┬────────┴───────────┬───────────┴───────────────┬───────────────┘
          │                    │                           │
          ▼                    ▼                           ▼
┌──────────────────────────────────────────────────────────────────────────┐
│                         FASTAPI BACKEND & ORM                            │
│                        (main.py with SQLite)                             │
├──────────────────────────────────────────────────────────────────────────┤
│ • GET /api/menu          • POST /api/cart/calculate                      │
│ • POST /api/orders       • GET /api/orders/{id}                          │
│ • POST /api/sms-hook     • POST /api/speech-to-text-backup               │
└──────────────────────────────────────────────────────────────────────────┘
```

---

## 🚀 Quick Start Guide

### Prerequisites
- Python 3.9+ installed
- Modern browser (Chrome, Edge, Firefox, or Safari) with microphone and webcam permissions enabled for voice and gesture features.

### 1. Installation
Clone or navigate to the project directory and install the required Python dependencies:

```bash
pip install -r requirements.txt
```

### 2. Run the FastAPI Server
Start the backend server:

```bash
python main.py
```
*Or using uvicorn directly:*
```bash
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

### 3. Access the Application
Open your web browser and navigate to:
```
http://localhost:8000
```
- **Interactive UI**: `http://localhost:8000`
- **Interactive API Documentation (Swagger UI)**: `http://localhost:8000/docs`
- **Alternative ReDoc API Docs**: `http://localhost:8000/redoc`

---

## 🕹️ Interaction Modes Deep Dive

### 1. 🎙️ Blind Mode (Voice-Driven Flow)
- **Continuous Voice Recognition**: Uses browser `SpeechRecognition` / `webkitSpeechRecognition` to interpret commands without requiring touch.
- **Natural Text-to-Speech**: Narration via `SpeechSynthesis` reads out menu categories, dish ingredients, dietary tags, prices, cart subtotals, and live order preparation progress.
- **Web Audio Sound Cues**:
  - *Add to cart*: 3-step ascending major chime (523Hz &rarr; 659Hz &rarr; 784Hz).
  - *Remove from cart / Error*: Descending tone or low buzzer.
  - *Order Confirmation*: Full 4-note major fanfare.
- **ARIA Live Regions**: High-priority events are pushed to `aria-live="assertive"` and status updates to `aria-live="polite"`.

#### Voice Command Dictionary:
| Voice Command | Action |
| :--- | :--- |
| `"Add 1"` ... `"Add 9"` | Adds the numbered menu dish directly to your cart |
| `"Add Burger"`, `"Add Truffle Fries"`, etc. | Fuzzy matches dish names and adds to cart |
| `"Read menu"` / `"What is on the menu"` | Speaks out all available dishes and prices |
| `"Show appetizers"`, `"Show mains"`, etc. | Filters menu to that category and announces items |
| `"Open cart"` / `"Read cart"` | Opens cart drawer and narrates subtotal + items |
| `"Close cart"` | Closes cart sidebar |
| `"Checkout"` / `"Pay"` | Launches the accessible checkout screen |
| `"Confirm payment"` / `"Confirm order"` | Submits order to kitchen and activates live status tracker |
| `"Help"` | Speaks available voice shortcuts |
| `"Deaf mode"`, `"Amputee mode"`, `"Standard mode"` | Switches interaction mode on the fly |

---

### 2. 👁️ Deaf Mode (Visual & Tactile Flow)
- **Ultra-High Contrast Theme**: High-contrast black background with vivid yellow and cyan borders exceeding WCAG AAA 7:1 contrast ratio.
- **Real-Time Visual Subtitles**: Every speech announcement and sound cue is rendered to the sticky top Closed-Caption Banner with animated audio frequency equalizer bars.
- **Visual Alert Flashes**: Ready-for-pickup notifications animate with pulsating high-visibility yellow banners.
- **Full Keyboard Shortcut Grid**:
  - <kbd>1</kbd> &ndash; <kbd>9</kbd>: Instantly add corresponding food item to cart.
  - <kbd>C</kbd>: Open / Close shopping cart.
  - <kbd>Enter</kbd>: Confirm selection, proceed to checkout, or authorize payment.
  - <kbd>Escape</kbd>: Close any active modal or drawer.
  - <kbd>B</kbd>: Switch to Blind Mode.
  - <kbd>D</kbd>: Switch to Deaf Mode.
  - <kbd>A</kbd>: Switch to Amputee Mode.
  - <kbd>0</kbd>: Switch to Standard Mode.
  - <kbd>V</kbd>: Toggle Voice Recognition Microphone.
  - <kbd>S</kbd>: Toggle Audio Tone Cues.
  - <kbd>H</kbd>: Open Voice & Keyboard Help Guide.

---

### 3. 📷 Amputee Mode (Camera Head-Gesture & Dwell-Click)
- **Direct In-Browser Computer Vision**: Uses `@mediapipe/face_mesh` client-side pipeline without external servers.
- **Head Pose Estimation**:
  - **Turn Head Left / Right (Yaw)**: Cycles interactive focus across menu cards, category tabs, and checkout buttons.
  - **Tilt Head Up / Down (Pitch)**: Smoothly scrolls the menu page up and down.
- **1.5-Second Dwell-Click Engine**:
  - When head navigation focuses an interactive element (`.dwell-target`), an animated circular SVG progress ring smoothly fills around the target over 1.5 seconds.
  - Once filled, an automated click event triggers, accompanied by visual and auditory feedback.
- **Corner HUD Overlay**: Shows camera feed with face mesh landmark dots, head orientation directional arrows, and current dwell target name.

---

## 🍽️ Seeded Menu Items & Shortcuts

| # | Item Name | Category | Price | Dietary / Allergen |
| :-: | :--- | :--- | :-: | :--- |
| **1** | Crispy Truffle Fries | Appetizers | $8.50 | Vegetarian (Dairy) |
| **2** | Artisanal Bruschetta | Appetizers | $9.00 | Vegan (Gluten) |
| **3** | Golden Calamari Rings | Appetizers | $12.00 | Pescatarian (Shellfish, Egg) |
| **4** | Gourmet Prime Angus Burger | Mains | $16.50 | High Protein (Dairy, Gluten, Egg) |
| **5** | Creamy Wild Mushroom Tagliatelle | Mains | $15.00 | Vegetarian (Dairy, Gluten) |
| **6** | Pan-Seared Pacific Salmon | Mains | $21.00 | Gluten-Free, Pescatarian (Fish, Dairy) |
| **7** | Sparkling Mint Hibiscus Cooler | Drinks | $5.50 | Vegan, Non-Alcoholic |
| **8** | Cold Brew Hazelnut Latte | Drinks | $6.00 | Vegan, Dairy-Free (Tree Nuts) |
| **9** | Warm Valrhona Lava Cake | Desserts | $9.50 | Vegetarian (Dairy, Gluten, Egg) |

---

## 🔌 REST API Documentation

### `GET /api/menu`
Returns all available menu items grouped by category with speech descriptions, calories, and shortcut keys.

### `POST /api/cart/calculate`
Validates items, calculates line totals, computes 8.25% sales tax, and generates screen-reader speech descriptions.
```json
{
  "items": [
    { "menu_item_id": 1, "quantity": 2 },
    { "menu_item_id": 4, "quantity": 1 }
  ]
}
```

### `POST /api/orders`
Submits an order with accessibility preferences.
```json
{
  "customer_name": "Valued Guest",
  "table_or_type": "Kiosk Dine-in",
  "items": [{ "menu_item_id": 4, "quantity": 1 }],
  "accessibility_mode": "blind",
  "special_instructions": "Audio notification requested upon completion"
}
```

### `GET /api/orders/{order_id}`
Returns live simulated preparation status: `Order Received` &rarr; `Kitchen Preparing` &rarr; `Plating` &rarr; `Ready for Pickup`.

---

## ♿ WCAG 2.1 AAA Accessibility Checklist
- [x] **Criterion 1.1.1 (Non-text Content)**: All food cards have descriptive `alt` tags and screen-reader `aria-label` metadata.
- [x] **Criterion 1.4.3 & 1.4.6 (Contrast)**: High-contrast themes meet and exceed the 7:1 ratio requirement.
- [x] **Criterion 2.1.1 (Keyboard Navigation)**: 100% of features operable via keyboard without mouse trap.
- [x] **Criterion 2.2.1 (Timing Adjustable)**: Dwell click gives clear visual countdown and can be cancelled by moving focus.
- [x] **Criterion 2.4.1 (Bypass Blocks)**: Skip-to-content links provided.
- [x] **Criterion 2.5.5 (Target Size)**: All interactive buttons and cards maintain a minimum 48px &times; 48px touch target.
- [x] **Criterion 4.1.2 & 4.1.3 (Name, Role, Value & Status Messages)**: Comprehensive ARIA roles, states, and live regions.
