import { useEffect } from "react";
import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import { AppShell } from "@/components/AppShell";
import { OfflineIndicator } from "@/components/OfflineIndicator";
import { PWAInstallPrompt } from "@/components/PWAInstallPrompt";
import { getSession, type UserRole } from "@/lib/auth";
import { startDbSync } from "@/lib/dbSync";

// Pages
import Landing from "@/pages/Landing";
import AuthCallback from "@/pages/AuthCallback";
import Register from "@/pages/Register";
import EmergencyHelp from "@/pages/EmergencyHelp";
import StudentDashboard from "@/pages/StudentDashboard";
import BookSlot from "@/pages/BookSlot";
import CounselorDirectory from "@/pages/CounselorDirectory";
import Messages from "@/pages/Messages";
import Resources from "@/pages/Resources";
import ResourceDetail from "@/pages/ResourceDetail";
import CounselorDashboard from "@/pages/CounselorDashboard";
import AvailabilityManager from "@/pages/AvailabilityManager";
import SessionRecord from "@/pages/SessionRecord";
import DocumentUpload from "@/pages/DocumentUpload";
import DocumentReview from "@/pages/DocumentReview";
import Admin from "@/pages/Admin";
import Settings from "@/pages/Settings";
import NotAuthorized from "@/pages/NotAuthorized";
import NotFound from "@/pages/NotFound";

function RequireRole({
  roles,
  children,
}: {
  roles: UserRole[];
  children: React.ReactNode;
}) {
  const user = getSession();
  if (!user) {
    return <Navigate to="/" replace />;
  }
  if (!roles.includes(user.role)) {
    return <Navigate to="/not-authorized" replace />;
  }
  return <AppShell>{children}</AppShell>;
}

export function App() {
  useEffect(() => {
    return startDbSync();
  }, []);

  return (
    <Router>
      <Toaster position="top-right" richColors />
      <OfflineIndicator />
      <PWAInstallPrompt />
      <Routes>
        {/* Public Routes */}
        <Route path="/" element={<Landing />} />
        <Route path="/auth/callback" element={<AuthCallback />} />
        <Route path="/register" element={<Register />} />
        <Route path="/emergency" element={<EmergencyHelp />} />
        <Route path="/not-authorized" element={<NotAuthorized />} />

        {/* Student Portal */}
        <Route
          path="/student/dashboard"
          element={
            <RequireRole roles={["student"]}>
              <StudentDashboard />
            </RequireRole>
          }
        />
        <Route
          path="/student/book"
          element={
            <RequireRole roles={["student"]}>
              <BookSlot />
            </RequireRole>
          }
        />
        <Route
          path="/student/counselors"
          element={
            <RequireRole roles={["student"]}>
              <CounselorDirectory />
            </RequireRole>
          }
        />
        <Route
          path="/student/messages"
          element={
            <RequireRole roles={["student"]}>
              <Messages />
            </RequireRole>
          }
        />
        <Route
          path="/student/resources"
          element={
            <RequireRole roles={["student"]}>
              <Resources />
            </RequireRole>
          }
        />
        <Route
          path="/student/resources/:id"
          element={
            <RequireRole roles={["student"]}>
              <ResourceDetail />
            </RequireRole>
          }
        />

        {/* Counselor Portal */}
        <Route
          path="/counselor/dashboard"
          element={
            <RequireRole roles={["counselor"]}>
              <CounselorDashboard />
            </RequireRole>
          }
        />
        <Route
          path="/counselor/availability"
          element={
            <RequireRole roles={["counselor"]}>
              <AvailabilityManager />
            </RequireRole>
          }
        />
        <Route
          path="/counselor/messages"
          element={
            <RequireRole roles={["counselor"]}>
              <Messages />
            </RequireRole>
          }
        />
        <Route
          path="/counselor/session"
          element={
            <RequireRole roles={["counselor"]}>
              <SessionRecord />
            </RequireRole>
          }
        />
        <Route
          path="/counselor/documents/upload"
          element={
            <RequireRole roles={["counselor"]}>
              <DocumentUpload />
            </RequireRole>
          }
        />
        <Route
          path="/counselor/documents/review"
          element={
            <RequireRole roles={["counselor"]}>
              <DocumentReview />
            </RequireRole>
          }
        />

        {/* Admin Portal */}
        <Route
          path="/admin"
          element={
            <RequireRole roles={["admin"]}>
              <Admin />
            </RequireRole>
          }
        />

        {/* Settings */}
        <Route
          path="/settings"
          element={
            <RequireRole roles={["student", "counselor", "admin"]}>
              <Settings />
            </RequireRole>
          }
        />

        {/* Not Found */}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Router>
  );
}

export default App;
