"""
Accessible Restaurant Ordering System - Backend API
===================================================
Built with FastAPI, SQLAlchemy, and SQLite.
Provides endpoints for menu catalog, cart calculation, order management,
order status tracking, and accessibility notification hooks.
"""

from fastapi import FastAPI, HTTPException, Depends, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
import datetime
import os
import uuid
import json

from sqlalchemy import create_engine, Column, Integer, String, Float, Text, Boolean, DateTime
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker, Session

# ---------------------------------------------------------------------------
# Database Configuration & SQLAlchemy Setup
# ---------------------------------------------------------------------------
DATABASE_URL = "sqlite:///./restaurant.db"
engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

# ---------------------------------------------------------------------------
# Database Models
# ---------------------------------------------------------------------------
class MenuItemModel(Base):
    __tablename__ = "menu_items"

    id = Column(Integer, primary_key=True, index=True)
    category = Column(String(50), nullable=False, index=True)  # appetizers, mains, drinks, desserts
    name = Column(String(100), nullable=False)
    price = Column(Float, nullable=False)
    description = Column(Text, nullable=False)
    speech_description = Column(Text, nullable=False)  # Optimized text for Screen Readers / TTS
    dietary_tags = Column(String(100), default="")     # e.g., "Vegan, Gluten-Free"
    allergens = Column(String(100), default="None")
    calories = Column(Integer, default=0)
    image_url = Column(String(255), default="")
    shortcut_num = Column(Integer, nullable=True)      # 1-9 for instant hotkey selection
    is_available = Column(Boolean, default=True)


class OrderModel(Base):
    __tablename__ = "orders"

    id = Column(String(36), primary_key=True, index=True)
    customer_name = Column(String(100), default="Guest")
    table_or_type = Column(String(50), default="Dine-in")
    items_json = Column(Text, nullable=False)          # Serialized JSON list of items
    subtotal = Column(Float, nullable=False)
    tax = Column(Float, nullable=False)
    total = Column(Float, nullable=False)
    status = Column(String(50), default="Received")    # Received -> Preparing -> Ready -> Completed
    accessibility_mode = Column(String(50), default="standard")  # blind, deaf, amputee, standard
    special_instructions = Column(Text, default="")
    created_at = Column(DateTime, default=datetime.datetime.utcnow)


# Create tables
Base.metadata.create_all(bind=engine)

# ---------------------------------------------------------------------------
# Database Seeder
# ---------------------------------------------------------------------------
INITIAL_MENU_ITEMS = [
    # --- APPETIZERS ---
    {
        "category": "Appetizers",
        "name": "Crispy Truffle Fries",
        "price": 8.50,
        "description": "Hand-cut golden potatoes tossed with Italian white truffle oil, grated parmesan cheese, and fresh rosemary sprigs.",
        "speech_description": "Crispy Truffle Fries for 8 dollars and 50 cents. Hand-cut golden potatoes with white truffle oil and parmesan.",
        "dietary_tags": "Vegetarian, Gluten-Free Option",
        "allergens": "Dairy",
        "calories": 420,
        "image_url": "https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=600&auto=format&fit=crop&q=80",
        "shortcut_num": 1,
        "is_available": True
    },
    {
        "category": "Appetizers",
        "name": "Artisanal Bruschetta",
        "price": 9.00,
        "description": "Toasted sourdough slices topped with heirloom cherry tomatoes, fresh sweet basil, garlic, and aged balsamic glaze.",
        "speech_description": "Artisanal Bruschetta for 9 dollars. Toasted sourdough with heirloom tomatoes, sweet basil, and balsamic glaze.",
        "dietary_tags": "Vegan",
        "allergens": "Gluten",
        "calories": 280,
        "image_url": "https://images.unsplash.com/photo-1572695157366-5e585ab2b69f?w=600&auto=format&fit=crop&q=80",
        "shortcut_num": 2,
        "is_available": True
    },
    {
        "category": "Appetizers",
        "name": "Golden Calamari Rings",
        "price": 12.00,
        "description": "Tender wild-caught calamari lightly dusted in sea salt & pepper, served with a zesty garlic citrus aioli and charred lemon.",
        "speech_description": "Golden Calamari Rings for 12 dollars. Lightly dusted crispy squid with garlic citrus aioli and lemon.",
        "dietary_tags": "Pescatarian",
        "allergens": "Shellfish, Egg",
        "calories": 390,
        "image_url": "https://images.unsplash.com/photo-1599488615731-7e5c2823ff28?w=600&auto=format&fit=crop&q=80",
        "shortcut_num": 3,
        "is_available": True
    },

    # --- MAINS ---
    {
        "category": "Mains",
        "name": "Gourmet Prime Angus Burger",
        "price": 16.50,
        "description": "100% Grass-fed Angus beef patty, aged smoked cheddar, butterhead lettuce, vine tomato, and signature secret relish on brioche.",
        "speech_description": "Gourmet Prime Angus Burger for 16 dollars and 50 cents. Grass-fed beef patty with smoked cheddar, crisp lettuce, tomato, and brioche bun.",
        "dietary_tags": "High Protein",
        "allergens": "Dairy, Gluten, Egg",
        "calories": 780,
        "image_url": "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=600&auto=format&fit=crop&q=80",
        "shortcut_num": 4,
        "is_available": True
    },
    {
        "category": "Mains",
        "name": "Creamy Wild Mushroom Tagliatelle",
        "price": 15.00,
        "description": "Fresh handcrafted ribbon pasta folded in a roasted garlic, chanterelle, and porcini mushroom cream sauce with fresh thyme.",
        "speech_description": "Creamy Wild Mushroom Tagliatelle for 15 dollars. Handcrafted ribbon pasta with roasted chanterelle and porcini mushroom cream sauce.",
        "dietary_tags": "Vegetarian",
        "allergens": "Dairy, Gluten",
        "calories": 620,
        "image_url": "https://images.unsplash.com/photo-1621996346565-e3d5d6281072?w=600&auto=format&fit=crop&q=80",
        "shortcut_num": 5,
        "is_available": True
    },
    {
        "category": "Mains",
        "name": "Pan-Seared Pacific Salmon",
        "price": 21.00,
        "description": "Sustainably sourced salmon fillet with crispy skin, served on a bed of roasted asparagus, lemon-dill velouté, and crushed baby potatoes.",
        "speech_description": "Pan-Seared Pacific Salmon for 21 dollars. Crispy skin salmon with roasted asparagus, lemon-dill sauce, and crushed baby potatoes.",
        "dietary_tags": "Gluten-Free, Pescatarian",
        "allergens": "Fish, Dairy",
        "calories": 540,
        "image_url": "https://images.unsplash.com/photo-1467003909585-2f8a72700288?w=600&auto=format&fit=crop&q=80",
        "shortcut_num": 6,
        "is_available": True
    },

    # --- DRINKS ---
    {
        "category": "Drinks",
        "name": "Sparkling Mint Hibiscus Cooler",
        "price": 5.50,
        "description": "Chilled organic hibiscus blossom tea infused with crushed garden mint, freshly squeezed lime juice, and sparkling mineral water.",
        "speech_description": "Sparkling Mint Hibiscus Cooler for 5 dollars and 50 cents. Refreshing organic hibiscus tea with crushed mint and sparkling water.",
        "dietary_tags": "Vegan, Non-Alcoholic",
        "allergens": "None",
        "calories": 65,
        "image_url": "https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?w=600&auto=format&fit=crop&q=80",
        "shortcut_num": 7,
        "is_available": True
    },
    {
        "category": "Drinks",
        "name": "Cold Brew Hazelnut Latte",
        "price": 6.00,
        "description": "24-hour slow-steeped single-origin cold brew coffee with toasted hazelnut syrup and creamy oat milk over artisanal ice.",
        "speech_description": "Cold Brew Hazelnut Latte for 6 dollars. Slow-steeped cold brew coffee with toasted hazelnut and oat milk.",
        "dietary_tags": "Vegan, Dairy-Free",
        "allergens": "Tree Nuts",
        "calories": 140,
        "image_url": "https://images.unsplash.com/photo-1517701550927-30cf4ba1dba5?w=600&auto=format&fit=crop&q=80",
        "shortcut_num": 8,
        "is_available": True
    },

    # --- DESSERTS ---
    {
        "category": "Desserts",
        "name": "Warm Valrhona Lava Cake",
        "price": 9.50,
        "description": "Decadent dark chocolate molten fondant with a flowing center, paired with Madagascar bourbon vanilla bean gelato.",
        "speech_description": "Warm Valrhona Lava Cake for 9 dollars and 50 cents. Molten dark chocolate center served with bourbon vanilla gelato.",
        "dietary_tags": "Vegetarian",
        "allergens": "Dairy, Gluten, Egg",
        "calories": 510,
        "image_url": "https://images.unsplash.com/photo-1606313564200-e75d5e30476c?w=600&auto=format&fit=crop&q=80",
        "shortcut_num": 9,
        "is_available": True
    }
]

def seed_database():
    db = SessionLocal()
    try:
        count = db.query(MenuItemModel).count()
        if count == 0:
            for item_data in INITIAL_MENU_ITEMS:
                item = MenuItemModel(**item_data)
                db.add(item)
            db.commit()
            print("Successfully seeded initial accessible menu items.")
    finally:
        db.close()

seed_database()

# ---------------------------------------------------------------------------
# FastAPI Initialization & CORS
# ---------------------------------------------------------------------------
app = FastAPI(
    title="Inclusive Kiosk - Accessible Restaurant Ordering API",
    description="High-accessibility REST backend supporting Blind (Voice), Deaf (Visual/Tactile), and Amputee (Head-Gesture) interaction modes.",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Dependency for DB session
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

# ---------------------------------------------------------------------------
# Pydantic Schemas
# ---------------------------------------------------------------------------
class CartItemInput(BaseModel):
    menu_item_id: int
    quantity: int = Field(gt=0, description="Quantity must be greater than 0")

class CartCalculationRequest(BaseModel):
    items: List[CartItemInput]

class CartItemDetail(BaseModel):
    id: int
    name: str
    price: float
    quantity: int
    subtotal: float
    speech_description: str

class CartCalculationResponse(BaseModel):
    items: List[CartItemDetail]
    subtotal: float
    tax: float
    total: float
    item_count: int

class OrderCreateRequest(BaseModel):
    customer_name: Optional[str] = "Guest"
    table_or_type: Optional[str] = "Dine-in (Kiosk 1)"
    items: List[CartItemInput]
    accessibility_mode: Optional[str] = "standard"  # blind, deaf, amputee, standard
    special_instructions: Optional[str] = ""

class OrderResponse(BaseModel):
    order_id: str
    status: str
    subtotal: float
    tax: float
    total: float
    accessibility_mode: str
    estimated_minutes: int
    created_at: str
    items: List[Dict[str, Any]]
    accessibility_guidance: str

class STTBackupRequest(BaseModel):
    audio_base64: Optional[str] = None
    transcript_text: Optional[str] = None

class NotificationRequest(BaseModel):
    order_id: str
    notification_type: str  # sms, visual_flash, audio_chime
    recipient_contact: Optional[str] = "Accessible Kiosk Display"

# ---------------------------------------------------------------------------
# API Endpoints
# ---------------------------------------------------------------------------

@app.get("/api/menu", response_model=Dict[str, List[Dict[str, Any]]])
def get_menu_catalog(db: Session = Depends(get_db)):
    """
    Returns full menu grouped by category with accessibility descriptions and hotkeys.
    """
    items = db.query(MenuItemModel).filter(MenuItemModel.is_available == True).all()
    grouped: Dict[str, List[Dict[str, Any]]] = {}
    for item in items:
        cat = item.category
        if cat not in grouped:
            grouped[cat] = []
        grouped[cat].append({
            "id": item.id,
            "category": item.category,
            "name": item.name,
            "price": item.price,
            "description": item.description,
            "speech_description": item.speech_description,
            "dietary_tags": item.dietary_tags,
            "allergens": item.allergens,
            "calories": item.calories,
            "image_url": item.image_url,
            "shortcut_num": item.shortcut_num
        })
    return grouped


@app.get("/api/menu/{item_id}")
def get_menu_item(item_id: int, db: Session = Depends(get_db)):
    """Fetch single menu item details."""
    item = db.query(MenuItemModel).filter(MenuItemModel.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    return {
        "id": item.id,
        "name": item.name,
        "price": item.price,
        "description": item.description,
        "speech_description": item.speech_description,
        "dietary_tags": item.dietary_tags,
        "allergens": item.allergens,
        "calories": item.calories,
        "image_url": item.image_url,
        "shortcut_num": item.shortcut_num
    }


@app.post("/api/cart/calculate", response_model=CartCalculationResponse)
def calculate_cart(request: CartCalculationRequest, db: Session = Depends(get_db)):
    """
    Computes verified subtotals, 8.25% sales tax, and itemized descriptions for voice/screen readers.
    """
    if not request.items:
        return CartCalculationResponse(
            items=[],
            subtotal=0.0,
            tax=0.0,
            total=0.0,
            item_count=0
        )

    detailed_items = []
    subtotal = 0.0
    total_count = 0

    for ci in request.items:
        item = db.query(MenuItemModel).filter(MenuItemModel.id == ci.menu_item_id).first()
        if not item:
            continue
        line_total = round(item.price * ci.quantity, 2)
        subtotal += line_total
        total_count += ci.quantity
        detailed_items.append(CartItemDetail(
            id=item.id,
            name=item.name,
            price=item.price,
            quantity=ci.quantity,
            subtotal=line_total,
            speech_description=f"{ci.quantity} {item.name}, total {line_total:.2f} dollars"
        ))

    subtotal = round(subtotal, 2)
    tax = round(subtotal * 0.0825, 2)
    total = round(subtotal + tax, 2)

    return CartCalculationResponse(
        items=detailed_items,
        subtotal=subtotal,
        tax=tax,
        total=total,
        item_count=total_count
    )


@app.post("/api/orders", response_model=OrderResponse, status_code=status.HTTP_201_CREATED)
def place_order(order_req: OrderCreateRequest, db: Session = Depends(get_db)):
    """
    Creates new order and formats custom accessibility confirmation payload.
    """
    if not order_req.items:
        raise HTTPException(status_code=400, detail="Cannot place an empty order")

    # Calculate order totals from DB items
    detailed_items = []
    subtotal = 0.0
    for ci in order_req.items:
        item = db.query(MenuItemModel).filter(MenuItemModel.id == ci.menu_item_id).first()
        if item:
            line_total = round(item.price * ci.quantity, 2)
            subtotal += line_total
            detailed_items.append({
                "id": item.id,
                "name": item.name,
                "price": item.price,
                "quantity": ci.quantity,
                "subtotal": line_total
            })

    subtotal = round(subtotal, 2)
    tax = round(subtotal * 0.0825, 2)
    total = round(subtotal + tax, 2)
    order_id = str(uuid.uuid4())[:8].upper()

    order = OrderModel(
        id=order_id,
        customer_name=order_req.customer_name or "Valued Guest",
        table_or_type=order_req.table_or_type or "Dine-in",
        items_json=json.dumps(detailed_items),
        subtotal=subtotal,
        tax=tax,
        total=total,
        status="Preparing",
        accessibility_mode=order_req.accessibility_mode or "standard",
        special_instructions=order_req.special_instructions or "",
        created_at=datetime.datetime.utcnow()
    )
    db.add(order)
    db.commit()

    # Accessibility-specific guidance
    mode = order_req.accessibility_mode
    if mode == "blind":
        guidance = f"Order #{order_id} confirmed. Your total is {total:.2f} dollars. The kitchen is preparing your {len(detailed_items)} dishes. We will provide audio alerts when ready."
    elif mode == "deaf":
        guidance = f"ORDER #{order_id} CONFIRMED! Total: ${total:.2f}. Visual flashing order notification will appear on-screen when your order is ready for pickup."
    elif mode == "amputee":
        guidance = f"Order #{order_id} recorded via head-gesture control. Total: ${total:.2f}. Live head-tracking order tracker is now active on your display."
    else:
        guidance = f"Order #{order_id} received. Total: ${total:.2f}. Thank you for ordering!"

    return OrderResponse(
        order_id=order_id,
        status="Preparing",
        subtotal=subtotal,
        tax=tax,
        total=total,
        accessibility_mode=order.accessibility_mode,
        estimated_minutes=12,
        created_at=order.created_at.strftime("%I:%M %p"),
        items=detailed_items,
        accessibility_guidance=guidance
    )


@app.get("/api/orders/{order_id}")
def get_order_status(order_id: str, db: Session = Depends(get_db)):
    """
    Live order tracking endpoint for polling or step visualizer.
    Simulates status progression based on elapsed time.
    """
    order = db.query(OrderModel).filter(OrderModel.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    # Time elapsed simulation for demo step progress
    elapsed_seconds = (datetime.datetime.utcnow() - order.created_at).total_seconds()
    if elapsed_seconds < 15:
        current_status = "Order Received & Queued"
        step = 1
    elif elapsed_seconds < 45:
        current_status = "Kitchen Actively Preparing"
        step = 2
    elif elapsed_seconds < 75:
        current_status = "Quality Check & Plating"
        step = 3
    else:
        current_status = "Ready for Pickup at Counter"
        step = 4

    return {
        "order_id": order.id,
        "status": current_status,
        "step": step,
        "total_steps": 4,
        "total": order.total,
        "accessibility_mode": order.accessibility_mode,
        "created_at": order.created_at.strftime("%I:%M %p"),
        "items": json.loads(order.items_json),
        "is_ready": step == 4
    }


@app.post("/api/speech-to-text-backup")
def speech_to_text_backup(payload: STTBackupRequest):
    """
    Backup voice transcription processing endpoint for devices where Web Speech API is offline or constrained.
    """
    transcript = payload.transcript_text or "No speech recorded"
    return {
        "status": "success",
        "processed_command": transcript.lower().strip(),
        "parsed_intent": "menu_browse" if "menu" in transcript.lower() else "cart_action",
        "message": f"Processed backup transcript: '{transcript}'"
    }


@app.post("/api/sms-notification")
def send_accessible_sms_notification(req: NotificationRequest):
    """
    Accessible notification dispatcher hook (e.g. SMS / Visual Vibration Alert).
    """
    return {
        "status": "dispatched",
        "order_id": req.order_id,
        "channel": req.notification_type,
        "timestamp": datetime.datetime.utcnow().isoformat(),
        "message": f"Accessibility notification [{req.notification_type}] sent for Order #{req.order_id}"
    }


# ---------------------------------------------------------------------------
# Static Files & Frontend Serving
# ---------------------------------------------------------------------------
# Check if root directory contains static frontend files
current_dir = os.path.dirname(os.path.abspath(__file__))

@app.get("/")
def serve_index():
    index_file = os.path.join(current_dir, "index.html")
    if os.path.exists(index_file):
        return FileResponse(index_file)
    return {"message": "Accessible Restaurant Kiosk API is running. Add index.html to serve UI."}

# Mount current directory static files for CSS/JS
app.mount("/static", StaticFiles(directory=current_dir), name="static")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main.py:app", host="0.0.0.0", port=8000, reload=True)
