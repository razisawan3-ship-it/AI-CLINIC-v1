import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { Toaster } from "sonner";
import { AuthProvider } from "@/lib/auth";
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
import SharedReports from "@/pages/SharedReports";
import SharedReport from "@/pages/SharedReport";
import "@/App.css";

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

      <Route path="/dashboard" element={<ProtectedRoute><PatientDashboard /></ProtectedRoute>} />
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
      <Route path="/admin" element={<ProtectedRoute roles={["super_admin", "admin"]}><AdminDashboard /></ProtectedRoute>} />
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
