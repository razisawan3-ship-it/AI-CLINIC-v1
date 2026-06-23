import { BrowserRouter, Routes, Route, useLocation, Navigate } from "react-router-dom";
import { Toaster } from "sonner";
import { AuthProvider, useAuth } from "@/lib/auth";
import ProtectedRoute from "@/components/ProtectedRoute";
import Landing from "@/pages/Landing";
import Login from "@/pages/Login";
import Register from "@/pages/Register";
import AuthCallback from "@/pages/AuthCallback";
import PatientDashboard from "@/pages/PatientDashboard";
import Assessment from "@/pages/Assessment";
import SymptomChecker from "@/pages/SymptomChecker";
import ReportAnalyzer from "@/pages/ReportAnalyzer";
import ImageAnalyzer from "@/pages/ImageAnalyzer";
import VoiceAnalyzer from "@/pages/VoiceAnalyzer";
import HealthRecords from "@/pages/HealthRecords";
import FamilyProfiles from "@/pages/FamilyProfiles";
import DoctorFinder from "@/pages/DoctorFinder";
import Appointments from "@/pages/Appointments";
import EmergencyCenter from "@/pages/EmergencyCenter";
import Notifications from "@/pages/Notifications";
import AdminDashboard from "@/pages/AdminDashboard";
import {
  UserManagement, ClinicManagement, DoctorManagement, Subscriptions, Payments,
  AIUsage, Reports as AdminReports, EmergencyMonitoring, SystemPage,
  AdminNotifications, Content as AdminContent, SupportTickets, AuditLogs,
  SecurityCenter, ApiPage, AdminSettings,
} from "@/pages/admin/AdminSections";
import SharedReports from "@/pages/SharedReports";
import SharedReport from "@/pages/SharedReport";
import Telemedicine from "@/pages/Telemedicine";
import TelemedicineRoom from "@/pages/TelemedicineRoom";
import Prescriptions from "@/pages/Prescriptions";
import { DoctorDashboard, DoctorPatients, DoctorConsultation } from "@/pages/DoctorPortal";
import ClinicDashboard from "@/pages/ClinicDashboard";
import Billing from "@/pages/Billing";
import "@/App.css";

// Smart dashboard router — sends each role to their canonical landing screen.
function RoleHome() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === "doctor") return <Navigate to="/doctor" replace />;
  if (user.role === "clinic") return <Navigate to="/clinic" replace />;
  if (user.role === "super_admin" || user.role === "admin") return <Navigate to="/admin" replace />;
  return <PatientDashboard />;
}

function AppInner() {
  const location = useLocation();
  // Process OAuth fragment synchronously before any route matches
  if (location.hash?.includes("session_id=")) return <AuthCallback />;

  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/auth/callback" element={<AuthCallback />} />
      <Route path="/shared/:token" element={<SharedReport />} />

      <Route path="/dashboard" element={<ProtectedRoute><RoleHome /></ProtectedRoute>} />
      <Route path="/assessment" element={<ProtectedRoute><Assessment /></ProtectedRoute>} />
      <Route path="/symptom-checker" element={<ProtectedRoute><SymptomChecker /></ProtectedRoute>} />
      <Route path="/report-analyzer" element={<ProtectedRoute><ReportAnalyzer /></ProtectedRoute>} />
      <Route path="/image-analyzer" element={<ProtectedRoute><ImageAnalyzer /></ProtectedRoute>} />
      <Route path="/voice-analyzer" element={<ProtectedRoute><VoiceAnalyzer /></ProtectedRoute>} />
      <Route path="/records" element={<ProtectedRoute><HealthRecords /></ProtectedRoute>} />
      <Route path="/family" element={<ProtectedRoute><FamilyProfiles /></ProtectedRoute>} />
      <Route path="/doctors" element={<ProtectedRoute><DoctorFinder /></ProtectedRoute>} />
      <Route path="/appointments" element={<ProtectedRoute><Appointments /></ProtectedRoute>} />
      <Route path="/emergency" element={<ProtectedRoute><EmergencyCenter /></ProtectedRoute>} />
      <Route path="/notifications" element={<ProtectedRoute><Notifications /></ProtectedRoute>} />
      <Route path="/shares" element={<ProtectedRoute><SharedReports /></ProtectedRoute>} />

      {/* Phase 2 — Telemedicine */}
      <Route path="/telemedicine" element={<ProtectedRoute><Telemedicine /></ProtectedRoute>} />
      <Route path="/telemedicine/:sid" element={<ProtectedRoute><TelemedicineRoom /></ProtectedRoute>} />

      {/* Phase 2 — Prescriptions */}
      <Route path="/prescriptions" element={<ProtectedRoute><Prescriptions /></ProtectedRoute>} />

      {/* Phase 2 — Doctor portal */}
      <Route path="/doctor" element={<ProtectedRoute roles={["doctor", "admin", "super_admin"]}><DoctorDashboard /></ProtectedRoute>} />
      <Route path="/doctor/patients" element={<ProtectedRoute roles={["doctor", "admin", "super_admin"]}><DoctorPatients /></ProtectedRoute>} />
      <Route path="/doctor/patients/:patientId" element={<ProtectedRoute roles={["doctor", "admin", "super_admin"]}><DoctorConsultation /></ProtectedRoute>} />

      {/* Phase 2 — Clinic portal */}
      <Route path="/clinic" element={<ProtectedRoute roles={["clinic", "admin", "super_admin"]}><ClinicDashboard /></ProtectedRoute>} />

      {/* Phase 2 — Billing */}
      <Route path="/billing" element={<ProtectedRoute><Billing /></ProtectedRoute>} />

      <Route path="/admin" element={<ProtectedRoute roles={["super_admin", "admin"]}><AdminDashboard /></ProtectedRoute>} />
      <Route path="/admin/users" element={<ProtectedRoute roles={["super_admin", "admin"]}><UserManagement /></ProtectedRoute>} />
      <Route path="/admin/clinics" element={<ProtectedRoute roles={["super_admin", "admin"]}><ClinicManagement /></ProtectedRoute>} />
      <Route path="/admin/doctors" element={<ProtectedRoute roles={["super_admin", "admin"]}><DoctorManagement /></ProtectedRoute>} />
      <Route path="/admin/subscriptions" element={<ProtectedRoute roles={["super_admin", "admin"]}><Subscriptions /></ProtectedRoute>} />
      <Route path="/admin/payments" element={<ProtectedRoute roles={["super_admin", "admin"]}><Payments /></ProtectedRoute>} />
      <Route path="/admin/ai-usage" element={<ProtectedRoute roles={["super_admin", "admin"]}><AIUsage /></ProtectedRoute>} />
      <Route path="/admin/reports" element={<ProtectedRoute roles={["super_admin", "admin"]}><AdminReports /></ProtectedRoute>} />
      <Route path="/admin/emergency" element={<ProtectedRoute roles={["super_admin", "admin"]}><EmergencyMonitoring /></ProtectedRoute>} />
      <Route path="/admin/system" element={<ProtectedRoute roles={["super_admin", "admin"]}><SystemPage /></ProtectedRoute>} />
      <Route path="/admin/notifications" element={<ProtectedRoute roles={["super_admin", "admin"]}><AdminNotifications /></ProtectedRoute>} />
      <Route path="/admin/content" element={<ProtectedRoute roles={["super_admin", "admin"]}><AdminContent /></ProtectedRoute>} />
      <Route path="/admin/support" element={<ProtectedRoute roles={["super_admin", "admin", "support_agent"]}><SupportTickets /></ProtectedRoute>} />
      <Route path="/admin/audit" element={<ProtectedRoute roles={["super_admin", "admin"]}><AuditLogs /></ProtectedRoute>} />
      <Route path="/admin/security" element={<ProtectedRoute roles={["super_admin", "admin"]}><SecurityCenter /></ProtectedRoute>} />
      <Route path="/admin/api" element={<ProtectedRoute roles={["super_admin", "admin"]}><ApiPage /></ProtectedRoute>} />
      <Route path="/admin/settings" element={<ProtectedRoute roles={["super_admin", "admin"]}><AdminSettings /></ProtectedRoute>} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Toaster position="top-right" richColors />
        <AppInner />
      </AuthProvider>
    </BrowserRouter>
  );
}
