import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AppShell } from "@/components/AppShell";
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
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/emergency" element={<EmergencyHelp />} />
          <Route
            path="/student/*"
            element={
              <AppShell>
                <Routes>
                  <Route path="dashboard" element={<StudentDashboard />} />
                  <Route path="book" element={<BookSlot />} />
                  <Route path="messages" element={<Messages />} />
                  <Route path="resources" element={<Resources />} />
                  <Route path="resources/:id" element={<ResourceDetail />} />
                </Routes>
              </AppShell>
            }
          />
          <Route
            path="/counselor/*"
            element={
              <AppShell>
                <Routes>
                  <Route path="dashboard" element={<CounselorDashboard />} />
                  <Route path="availability" element={<AvailabilityManager />} />
                  <Route path="session/:id" element={<SessionRecord />} />
                  <Route path="documents/upload" element={<DocumentUpload />} />
                  <Route path="documents/review" element={<DocumentReview />} />
                </Routes>
              </AppShell>
            }
          />
          <Route path="/admin" element={<AppShell><Admin /></AppShell>} />
          <Route path="/settings" element={<AppShell><Settings /></AppShell>} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;