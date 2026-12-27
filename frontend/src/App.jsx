import { Routes, Route, useLocation } from 'react-router-dom';
import Nav, { NAV_HEIGHT } from './components/Nav.jsx';
import Footer from './components/Footer.jsx';
import FloatingChat from './components/FloatingChat.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import BackendWakeUp from './components/BackendWakeUp.jsx';

import Home from './pages/Home.jsx';
import Login from './pages/Login.jsx';
import Signup from './pages/Signup.jsx';
import About from './pages/About.jsx';
import HowItWorks from './pages/HowItWorks.jsx';
import Contact from './pages/Contact.jsx';
import Privacy from './pages/Privacy.jsx';
import Terms from './pages/Terms.jsx';
import DeleteAccount from './pages/DeleteAccount.jsx';
import SearchPage from './pages/SearchPage.jsx';
import ItemDetail from './pages/ItemDetail.jsx';
import MatchDetails from './pages/MatchDetails.jsx';
import MapPage from './pages/MapPage.jsx';
import ReportPage from './pages/ReportPage.jsx';
import AdminDashboard from './pages/AdminDashboard.jsx';

import DashboardLayout from './pages/DashboardLayout.jsx';
import DashboardHome from './pages/DashboardHome.jsx';
import MyReports from './pages/MyReports.jsx';
import MatchesList from './pages/MatchesList.jsx';
import Notifications from './pages/Notifications.jsx';
import Profile from './pages/Profile.jsx';
import DashboardChat from './pages/DashboardChat.jsx';
import DashboardSettings from './pages/DashboardSettings.jsx';
import Messages from './pages/Messages.jsx';

export default function App() {
  // The floating AI chat bubble would sit on top of the message composer.
  const inMessages = useLocation().pathname.startsWith('/dashboard/messages');
  return (
    <BackendWakeUp>
      <div className="flex flex-col min-h-screen">
        <Nav />
        {/* Nav is fixed (so it can overlay the homepage hero transparently),
            so every other page needs matching top padding to avoid its
            content starting underneath it. Home cancels this with a
            matching negative margin on its hero section — see
            pages/Home.jsx — and NAV_HEIGHT keeps both in sync. */}
        <main className="flex-1" style={{ paddingTop: NAV_HEIGHT }}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="/about" element={<About />} />
            <Route path="/how-it-works" element={<HowItWorks />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/terms" element={<Terms />} />
            <Route path="/delete-account" element={<DeleteAccount />} />
            <Route path="/search" element={<SearchPage />} />
            <Route path="/items/:id" element={<ItemDetail />} />
            <Route path="/matches/:id" element={<MatchDetails />} />
            <Route path="/map" element={<MapPage />} />
            <Route path="/admin" element={<AdminDashboard />} />

            <Route path="/report" element={<ProtectedRoute><ReportPage /></ProtectedRoute>} />

            <Route path="/dashboard" element={<ProtectedRoute><DashboardLayout /></ProtectedRoute>}>
              <Route index element={<DashboardHome />} />
              <Route path="reports" element={<MyReports />} />
              <Route path="matches" element={<MatchesList />} />
              <Route path="notifications" element={<Notifications />} />
              <Route path="chat" element={<DashboardChat />} />
              <Route path="messages" element={<Messages />} />
              <Route path="messages/:id" element={<Messages />} />
              <Route path="profile" element={<Profile />} />
              <Route path="settings" element={<DashboardSettings />} />
            </Route>
          </Routes>
        </main>
        {!inMessages && <Footer />}
        {!inMessages && <FloatingChat />}
      </div>
    </BackendWakeUp>
  );
}
