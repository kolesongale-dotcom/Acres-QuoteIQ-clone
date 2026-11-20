import { Navigate, Route, Routes } from "react-router-dom";
import { Shell } from "./components/Shell";
import { CalendarPage } from "./pages/Calendar";
import { ContactDetail, Contacts } from "./pages/Contacts";
import { Dashboard, SetupGuide } from "./pages/Dashboard";
import { DocEditor } from "./pages/DocEditor";
import { Estimates } from "./pages/Estimates";
import { Expenses } from "./pages/Expenses";
import { Invoices } from "./pages/Invoices";
import { JobEditor, Jobs } from "./pages/Jobs";
import {
  ActivityLog,
  AIAutopilot,
  AIEstimates,
  Atlas,
  Automations,
  Blasts,
  Cam,
  ChemicalTracking,
  ClientHub,
  ClientPortal,
  ContactRequests,
  EmployeesList,
  EmployeesOverview,
  FileManager,
  GetMoreCustomers,
  InstaQuote,
  Inventory,
  LiveTracker,
  Logout,
  MapMeasure,
  MapPage,
  Messages,
  Pipelines,
  QuickBooksSync,
  QuickPay,
  RemindersTasks,
  ResourcesPage,
  ReviewMultiplier,
  SalesTracker,
  ScheduleRequests,
  SignPage,
  SupportForm,
  TimeTracker,
  VirtualCallTeam,
  VoiceCalls,
  WebsiteBuilder,
} from "./pages/Misc";
import { PriceBook } from "./pages/PriceBook";
import { Notifications, Settings, Subscription } from "./pages/Settings";

export default function App() {
  return (
    <Routes>
      {/* full-screen editors (no sidebar / top bar), like QuoteIQ */}
      <Route path="/crm/contacts/new" element={<ContactDetail />} />
      <Route path="/crm/contacts/:id" element={<ContactDetail />} />
      <Route path="/crm/jobs/new" element={<JobEditor />} />
      <Route path="/crm/jobs/:id/edit" element={<JobEditor />} />
      <Route path="/crm/estimates/new" element={<DocEditor kind="estimate" />} />
      <Route path="/crm/estimates/:id/edit" element={<DocEditor kind="estimate" />} />
      <Route path="/crm/estimates/:id/services" element={<DocEditor kind="estimate" />} />
      <Route path="/crm/estimates/:id/preview" element={<DocEditor kind="estimate" />} />
      <Route path="/crm/invoices/new" element={<DocEditor kind="invoice" />} />
      <Route path="/crm/invoices/:id/edit" element={<DocEditor kind="invoice" />} />
      <Route path="/crm/invoices/:id/services" element={<DocEditor kind="invoice" />} />
      <Route path="/crm/invoices/:id/preview" element={<DocEditor kind="invoice" />} />

      <Route element={<Shell />}>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/app-setup" element={<SetupGuide />} />
        <Route path="/ai-autopilot" element={<AIAutopilot />} />
        <Route path="/quickpay" element={<QuickPay />} />
        <Route path="/calendar" element={<CalendarPage />} />
        <Route path="/map" element={<MapPage />} />
        <Route path="/cam" element={<Cam />} />
        <Route path="/notifications" element={<Notifications />} />

        <Route path="/crm/contacts" element={<Contacts />} />
        <Route path="/crm/jobs" element={<Jobs />} />
        <Route path="/crm/estimates" element={<Estimates />} />
        <Route path="/crm/invoices" element={<Invoices />} />
        <Route path="/crm/expenses" element={<Expenses />} />
        <Route path="/crm/price-book" element={<PriceBook />} />
        <Route path="/crm/client-portal" element={<ClientPortal />} />

        <Route path="/tools/instaquote" element={<InstaQuote />} />
        <Route path="/tools/ai-estimates" element={<AIEstimates />} />
        <Route path="/tools/mapmeasure" element={<MapMeasure />} />
        <Route path="/tools/pipelines" element={<Pipelines />} />
        <Route path="/tools/inventory" element={<Inventory />} />
        <Route path="/tools/chemical-tracking" element={<ChemicalTracking />} />
        <Route path="/tools/reminders-and-tasks" element={<RemindersTasks />} />
        <Route path="/tools/file-manager" element={<FileManager />} />
        <Route path="/tools/sign" element={<SignPage />} />

        <Route path="/atlas/*" element={<Atlas />} />

        <Route path="/inbox/schedule-requests" element={<ScheduleRequests />} />
        <Route path="/inbox/contact-requests" element={<ContactRequests />} />
        <Route path="/inbox/employee-messages" element={<Messages />} />

        <Route path="/phone/virtual-call-team" element={<VirtualCallTeam />} />
        <Route path="/phone/client-hub" element={<ClientHub />} />
        <Route path="/phone/voice-calls" element={<VoiceCalls />} />

        <Route path="/employees/overview" element={<EmployeesOverview />} />
        <Route path="/employees/messages" element={<Messages />} />
        <Route path="/employees/employees" element={<EmployeesList />} />
        <Route path="/employees/live-tracker" element={<LiveTracker />} />
        <Route path="/employees/time-tracker" element={<TimeTracker />} />
        <Route path="/employees/sales-tracker" element={<SalesTracker />} />
        <Route path="/employees/activity-log" element={<ActivityLog />} />

        <Route path="/marketing/website-builder" element={<WebsiteBuilder />} />
        <Route path="/marketing/automation-campaigns" element={<Automations />} />
        <Route path="/marketing/text-and-email-blasts" element={<Blasts />} />
        <Route path="/marketing/review-multiplier" element={<ReviewMultiplier />} />
        <Route path="/marketing/lead-generator" element={<Navigate to="/atlas/lead-generator" replace />} />
        <Route path="/marketing/get-more-customers" element={<GetMoreCustomers />} />

        <Route path="/resources/resources" element={<ResourcesPage />} />
        <Route path="/resources/subscription" element={<Subscription />} />
        <Route path="/resources/quickbooks-sync" element={<QuickBooksSync />} />
        <Route path="/resources/suggest-a-feature" element={<SupportForm kind="feature" />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/settings/:key" element={<Settings />} />
        <Route path="/support/report-a-bug" element={<SupportForm kind="bug" />} />
        <Route path="/support/contact-support" element={<SupportForm kind="support" />} />
        <Route path="/logout" element={<Logout />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Route>
    </Routes>
  );
}
