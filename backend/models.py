"""Pydantic schemas for API I/O. Mongo stores plain dicts using `user_id` as the canonical id."""
from typing import Optional, List, Literal
from pydantic import BaseModel, EmailStr, Field, ConfigDict
from datetime import datetime


Role = Literal["super_admin", "admin", "doctor", "clinic", "patient", "family_member", "support_agent"]
Urgency = Literal["routine", "soon", "urgent", "emergency"]


# ---------- Auth ----------
class RegisterIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)
    name: str = Field(min_length=2, max_length=80)
    role: Role = "patient"


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class UserOut(BaseModel):
    user_id: str
    email: str
    name: str
    role: Role
    picture: Optional[str] = None
    phone: Optional[str] = None
    dob: Optional[str] = None
    gender: Optional[str] = None
    country: Optional[str] = None
    bio: Optional[str] = None
    created_at: Optional[str] = None
    plan: Optional[str] = "free"


class UpdateProfileIn(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None
    dob: Optional[str] = None
    gender: Optional[str] = None
    country: Optional[str] = None
    bio: Optional[str] = None
    picture: Optional[str] = None


# ---------- Health Records ----------
class HealthRecordIn(BaseModel):
    title: str
    category: Literal["lab", "imaging", "consultation", "vitals", "prescription", "vaccination", "other"] = "other"
    summary: Optional[str] = None
    date: Optional[str] = None
    file_id: Optional[str] = None
    tags: List[str] = []


class FamilyMemberIn(BaseModel):
    name: str
    relation: str
    dob: Optional[str] = None
    gender: Optional[str] = None
    blood_group: Optional[str] = None
    allergies: List[str] = []
    conditions: List[str] = []
    notes: Optional[str] = None


# ---------- Assessment & AI ----------
class AssessmentStartIn(BaseModel):
    family_member_id: Optional[str] = None  # if assessing a family member
    age: int
    gender: str
    chief_complaint: str
    allergies: List[str] = []
    medications: List[str] = []
    conditions: List[str] = []


class AssessmentTurnIn(BaseModel):
    assessment_id: str
    user_message: str


class SymptomCheckIn(BaseModel):
    session_id: Optional[str] = None
    message: str


class FollowUpIn(BaseModel):
    assessment_id: str
    answers: dict  # {question_id: answer}


# ---------- Appointments ----------
class AppointmentIn(BaseModel):
    doctor_name: str
    specialty: str
    scheduled_at: str  # ISO
    mode: Literal["in_person", "telemedicine"] = "in_person"
    reason: Optional[str] = None
    location: Optional[str] = None


# ---------- Emergency ----------
class EmergencyCheckIn(BaseModel):
    symptoms: List[str]
    severity: int = Field(ge=1, le=10)
    extra: Optional[str] = None


# ---------- Doctor Finder ----------
class NearbyQueryIn(BaseModel):
    lat: float
    lng: float
    radius_m: int = 5000
    kind: Literal["hospital", "clinic", "doctor", "pharmacy", "any"] = "any"


# ---------- Google OAuth ----------
class GoogleSessionIn(BaseModel):
    session_id: str
