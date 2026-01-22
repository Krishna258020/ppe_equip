from fastapi import FastAPI, APIRouter, HTTPException, UploadFile, File
from fastapi.responses import JSONResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict, EmailStr
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
import jwt
import bcrypt
import base64
import random


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT Configuration
SECRET_KEY = "hospital_admin_secret_key_change_in_production"
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24  # 24 hours

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")


# ============ Models ============

class UserRole(BaseModel):
    role: str  # admin, doctor, nurse, patient

class User(BaseModel):
    model_config = ConfigDict(extra="ignore")
    
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    email: EmailStr
    role: str  # admin, doctor, nurse, patient
    password_hash: Optional[str] = None
    face_enrolled: bool = False
    face_images: List[str] = []  # Base64 encoded images
    total_detections: int = 0
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class UserCreate(BaseModel):
    name: str
    email: EmailStr
    password: str
    role: str = "patient"

class UserUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[EmailStr] = None
    role: Optional[str] = None

class LoginRequest(BaseModel):
    email: EmailStr
    password: str

class FaceLoginRequest(BaseModel):
    face_image: str  # Base64 encoded image

class FaceEnrollRequest(BaseModel):
    face_images: List[str]  # Base64 encoded images

class Detection(BaseModel):
    model_config = ConfigDict(extra="ignore")
    
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    user_name: str
    image: str  # Base64 encoded
    detections: List[dict]  # [{class: "mask", confidence: 0.95, bbox: [x,y,w,h]}]
    ppe_completeness: float  # 0.0 to 1.0
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class DetectionCreate(BaseModel):
    image: str  # Base64 encoded
    source: str = "upload"  # upload or camera

class DashboardStats(BaseModel):
    total_users: int
    total_doctors: int
    total_nurses: int
    total_patients: int
    total_face_profiles: int
    total_detections: int
    recent_detections: List[dict]
    ppe_distribution: dict
    detections_timeline: List[dict]


# ============ Helper Functions ============

def create_access_token(data: dict):
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return bcrypt.checkpw(plain_password.encode('utf-8'), hashed_password.encode('utf-8'))

# Mock face recognition (returns random match for demo)
def mock_face_recognition(face_image: str, enrolled_faces: List[str]) -> bool:
    """Mock face recognition - in production, use actual face recognition"""
    return len(enrolled_faces) > 0 and random.random() > 0.3  # 70% success rate

# Mock YOLO detection
def mock_yolo_detection(image: str) -> dict:
    """Mock YOLO detection - in production, call actual YOLO model"""
    ppe_items = ["mask", "face_shield", "gloves", "gown", "goggles"]
    detected_items = random.sample(ppe_items, k=random.randint(2, 4))
    
    detections = []
    for item in detected_items:
        detections.append({
            "class": item,
            "confidence": round(random.uniform(0.75, 0.99), 2),
            "bbox": [random.randint(50, 200), random.randint(50, 200), 
                    random.randint(100, 300), random.randint(100, 300)]
        })
    
    ppe_completeness = len(detected_items) / len(ppe_items)
    
    return {
        "detections": detections,
        "ppe_completeness": round(ppe_completeness, 2),
        "has_mask": "mask" in detected_items,
        "summary": f"Detected {len(detected_items)}/5 PPE items"
    }


# ============ Auth Routes ============

@api_router.post("/auth/register")
async def register(user_data: UserCreate):
    # Check if user exists
    existing = await db.users.find_one({"email": user_data.email}, {"_id": 0})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # Create user
    user = User(
        name=user_data.name,
        email=user_data.email,
        role=user_data.role,
        password_hash=hash_password(user_data.password)
    )
    
    doc = user.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    await db.users.insert_one(doc)
    
    # Create token
    token = create_access_token({"sub": user.email, "role": user.role, "user_id": user.id})
    
    return {
        "token": token,
        "user": {
            "id": user.id,
            "name": user.name,
            "email": user.email,
            "role": user.role,
            "face_enrolled": user.face_enrolled
        }
    }

@api_router.post("/auth/login")
async def login(login_data: LoginRequest):
    user = await db.users.find_one({"email": login_data.email}, {"_id": 0})
    if not user or not verify_password(login_data.password, user.get('password_hash', '')):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    token = create_access_token({"sub": user['email'], "role": user['role'], "user_id": user['id']})
    
    return {
        "token": token,
        "user": {
            "id": user['id'],
            "name": user['name'],
            "email": user['email'],
            "role": user['role'],
            "face_enrolled": user.get('face_enrolled', False)
        }
    }

@api_router.post("/auth/face-login")
async def face_login(face_data: FaceLoginRequest):
    """Face-based authentication"""
    # Find all users with enrolled faces
    users = await db.users.find({"face_enrolled": True}, {"_id": 0}).to_list(1000)
    
    # Mock face recognition - try to match against all enrolled users
    for user in users:
        if mock_face_recognition(face_data.face_image, user.get('face_images', [])):
            token = create_access_token({"sub": user['email'], "role": user['role'], "user_id": user['id']})
            return {
                "token": token,
                "user": {
                    "id": user['id'],
                    "name": user['name'],
                    "email": user['email'],
                    "role": user['role'],
                    "face_enrolled": True
                }
            }
    
    raise HTTPException(status_code=401, detail="Face not recognized")


# ============ User Management Routes ============

@api_router.get("/users")
async def get_users(role: Optional[str] = None):
    query = {"role": role} if role else {}
    users = await db.users.find(query, {"_id": 0, "password_hash": 0}).to_list(1000)
    
    # Convert ISO strings back to datetime
    for user in users:
        if isinstance(user.get('created_at'), str):
            user['created_at'] = datetime.fromisoformat(user['created_at'])
    
    return users

@api_router.get("/users/{user_id}")
async def get_user(user_id: str):
    user = await db.users.find_one({"id": user_id}, {"_id": 0, "password_hash": 0})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    if isinstance(user.get('created_at'), str):
        user['created_at'] = datetime.fromisoformat(user['created_at'])
    
    return user

@api_router.put("/users/{user_id}")
async def update_user(user_id: str, user_data: UserUpdate):
    update_data = {k: v for k, v in user_data.model_dump().items() if v is not None}
    if not update_data:
        raise HTTPException(status_code=400, detail="No fields to update")
    
    result = await db.users.update_one({"id": user_id}, {"$set": update_data})
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
    
    return {"message": "User updated successfully"}

@api_router.delete("/users/{user_id}")
async def delete_user(user_id: str):
    result = await db.users.delete_one({"id": user_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
    
    return {"message": "User deleted successfully"}

@api_router.post("/users/{user_id}/enroll-face")
async def enroll_face(user_id: str, face_data: FaceEnrollRequest):
    """Enroll face images for a user"""
    result = await db.users.update_one(
        {"id": user_id},
        {
            "$set": {
                "face_enrolled": True,
                "face_images": face_data.face_images
            }
        }
    )
    
    if result.modified_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
    
    return {"message": "Face enrolled successfully", "face_enrolled": True}


# ============ Detection Routes ============

@api_router.post("/detections")
async def create_detection(detection_data: DetectionCreate, user_id: str = "demo-user"):
    """Run YOLO detection on image"""
    # Get user info
    user = await db.users.find_one({"id": user_id}, {"_id": 0})
    if not user:
        # Create a demo user if not found
        user = {"id": user_id, "name": "Demo User"}
    
    # Run mock detection
    detection_result = mock_yolo_detection(detection_data.image)
    
    # Create detection record
    detection = Detection(
        user_id=user_id,
        user_name=user.get('name', 'Unknown'),
        image=detection_data.image,
        detections=detection_result['detections'],
        ppe_completeness=detection_result['ppe_completeness']
    )
    
    doc = detection.model_dump()
    doc['timestamp'] = doc['timestamp'].isoformat()
    await db.detections.insert_one(doc)
    
    # Update user's detection count
    await db.users.update_one(
        {"id": user_id},
        {"$inc": {"total_detections": 1}}
    )
    
    return {
        "id": detection.id,
        "detections": detection_result['detections'],
        "ppe_completeness": detection_result['ppe_completeness'],
        "has_mask": detection_result['has_mask'],
        "summary": detection_result['summary']
    }

@api_router.get("/detections")
async def get_detections(user_id: Optional[str] = None, limit: int = 100):
    query = {"user_id": user_id} if user_id else {}
    detections = await db.detections.find(query, {"_id": 0}).sort("timestamp", -1).to_list(limit)
    
    for det in detections:
        if isinstance(det.get('timestamp'), str):
            det['timestamp'] = datetime.fromisoformat(det['timestamp'])
    
    return detections

@api_router.get("/detections/{detection_id}")
async def get_detection(detection_id: str):
    detection = await db.detections.find_one({"id": detection_id}, {"_id": 0})
    if not detection:
        raise HTTPException(status_code=404, detail="Detection not found")
    
    if isinstance(detection.get('timestamp'), str):
        detection['timestamp'] = datetime.fromisoformat(detection['timestamp'])
    
    return detection


# ============ Dashboard Stats Route ============

@api_router.get("/dashboard/stats")
async def get_dashboard_stats():
    """Get dashboard statistics"""
    # Count users by role
    all_users = await db.users.find({}, {"_id": 0}).to_list(1000)
    total_users = len(all_users)
    total_doctors = sum(1 for u in all_users if u.get('role') == 'doctor')
    total_nurses = sum(1 for u in all_users if u.get('role') == 'nurse')
    total_patients = sum(1 for u in all_users if u.get('role') == 'patient')
    total_face_profiles = sum(1 for u in all_users if u.get('face_enrolled'))
    
    # Count detections
    total_detections = await db.detections.count_documents({})
    
    # Get recent detections
    recent_detections = await db.detections.find({}, {"_id": 0, "image": 0}).sort("timestamp", -1).to_list(10)
    for det in recent_detections:
        if isinstance(det.get('timestamp'), str):
            det['timestamp'] = datetime.fromisoformat(det['timestamp'])
    
    # PPE distribution
    all_detections = await db.detections.find({}, {"_id": 0}).to_list(1000)
    ppe_counts = {"mask": 0, "face_shield": 0, "gloves": 0, "gown": 0, "goggles": 0}
    for det in all_detections:
        for detection in det.get('detections', []):
            ppe_class = detection.get('class')
            if ppe_class in ppe_counts:
                ppe_counts[ppe_class] += 1
    
    # Timeline (last 7 days)
    timeline = []
    for i in range(6, -1, -1):
        date = datetime.now(timezone.utc) - timedelta(days=i)
        date_str = date.strftime('%Y-%m-%d')
        count = sum(1 for d in all_detections 
                   if isinstance(d.get('timestamp'), str) and d['timestamp'].startswith(date_str))
        timeline.append({"date": date_str, "count": count})
    
    return {
        "total_users": total_users,
        "total_doctors": total_doctors,
        "total_nurses": total_nurses,
        "total_patients": total_patients,
        "total_face_profiles": total_face_profiles,
        "total_detections": total_detections,
        "recent_detections": recent_detections,
        "ppe_distribution": ppe_counts,
        "detections_timeline": timeline
    }


# ============ Root Route ============

@api_router.get("/")
async def root():
    return {"message": "Hospital Admin Dashboard API", "version": "1.0.0"}

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()