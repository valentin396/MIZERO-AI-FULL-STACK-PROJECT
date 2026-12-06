import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import api from '../services/api';
import DashboardSidebar from '../components/DashboardSidebar.jsx';

export default function DashboardLayout() {
  const [notifCount, setNotifCount] = useState(0);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const inMessages = useLocation().pathname.startsWith('/dashboard/messages');

  useEffect(() => {
    api.get('/dashboard').then((res) => setNotifCount(res.data.notification_count)).catch(() => {});
  }, []);

  useEffect(() => {
    const load = () => api.get('/conversations/unread-count')
      .then((res) => setUnreadMessages(res.data.unread || 0)).catch(() => {});
    load();
    const timer = setInterval(load, 8000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="flex">
      {/* On phones the two-pane inbox needs the full width. */}
      <div className={inMessages ? 'hidden md:block' : ''}>
        <DashboardSidebar notificationCount={notifCount} unreadMessages={unreadMessages} />
      </div>
      <div className="flex-1 min-w-0">
        <Outlet />
      </div>
    </div>
  );
}
