import { useAuth } from './auth.jsx';
import { useRoute } from './lib/router.js';
import { LoadingCenter } from './components/ui.jsx';
import Layout from './components/Layout.jsx';
import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import People from './pages/People.jsx';
import PersonProfile from './pages/PersonProfile.jsx';
import Categories from './pages/Categories.jsx';
import CalendarPage from './pages/CalendarPage.jsx';
import Notifications from './pages/Notifications.jsx';
import Reports from './pages/Reports.jsx';
import Settings from './pages/Settings.jsx';
import Activity from './pages/Activity.jsx';

export default function App() {
  const { user, loading } = useAuth();
  const { parts } = useRoute();

  if (loading) return <LoadingCenter />;
  if (!user) return <Login />;

  const page = parts[0] || 'dashboard';
  let content;
  switch (page) {
    case 'people': content = parts[1] ? <PersonProfile id={parts[1]} /> : <People />; break;
    case 'categories': content = <Categories />; break;
    case 'calendar': content = <CalendarPage />; break;
    case 'notifications': content = <Notifications />; break;
    case 'reports': content = <Reports />; break;
    case 'settings': content = <Settings />; break;
    case 'activity': content = <Activity />; break;
    default: content = <Dashboard />; break;
  }

  return <Layout active={page}>{content}</Layout>;
}
