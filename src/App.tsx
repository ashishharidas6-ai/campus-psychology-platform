import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import { AppShell } from "@/components/AppShell";

// Pages
import Landing from "@/pages/Landing";
import EmergencyHelp from "@/pages/EmergencyHelp";
import StudentDashboard from "@/pages/StudentDashboard";
import BookSlot from "@/pages/BookSlot";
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
import NotFound from "@/pages/NotFound";

export function App() {
  return (
    <Router>
      <Toaster position="top-right" richColors />
      <Routes>
        {/* Public Routes */}
        <Route path="/" element={<Landing />} />
        <Route path="/emergency" element={<EmergencyHelp />} />

        {/* Student Portal */}
        <Route
          path="/student/dashboard"
          element={
            <AppShell>
              <StudentDashboard />
            </AppShell>
          }
        />
        <Route
          path="/student/book"
          element={
            <AppShell>
              <BookSlot />
            </AppShell>
          }
        />
        <Route
          path="/student/messages"
          element={
            <AppShell>
              <Messages />
            </AppShell>
          }
        />
        <Route
          path="/student/resources"
          element={
            <AppShell>
              <Resources />
            </AppShell>
          }
        />
        <Route
          path="/student/resources/:id"
          element={
            <AppShell>
              <ResourceDetail />
            </AppShell>
          }
        />

        {/* Counselor Portal */}
        <Route
          path="/counselor/dashboard"
          element={
            <AppShell>
              <CounselorDashboard />
            </AppShell>
          }
        />
        <Route
          path="/counselor/availability"
          element={
            <AppShell>
              <AvailabilityManager />
            </AppShell>
          }
        />
        <Route
          path="/counselor/session"
          element={
            <AppShell>
              <SessionRecord />
            </AppShell>
          }
        />
        <Route
          path="/counselor/documents/upload"
          element={
            <AppShell>
              <DocumentUpload />
            </AppShell>
          }
        />
        <Route
          path="/counselor/documents/review"
          element={
            <AppShell>
              <DocumentReview />
            </AppShell>
          }
        />

        {/* Admin Portal */}
        <Route
          path="/admin"
          element={
            <AppShell>
              <Admin />
            </AppShell>
          }
        />

        {/* Settings */}
        <Route
          path="/settings"
          element={
            <AppShell>
              <Settings />
            </AppShell>
          }
        />

        {/* Not Found */}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Router>
  );
}

export default App;
