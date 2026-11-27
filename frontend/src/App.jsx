import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { NotificationProvider } from './context/NotificationContext.jsx';
import { PostProvider } from './context/PostContext.jsx';
import Layout from './components/Layout.jsx';
import {
  Home,
  Explore,
  TagPage,
  Profile,
  AuthPage,
  Notifications,
  Messages,
  Bookmarks,
  Lists,
  Communities,
  Spaces,
  SettingsPage,
  Admin
} from './pages/Pages.jsx';
import PostDetails from './pages/PostDetails.jsx';
import './styles.css';

function Gate({ admin = false }) {
  const { user, ready } = useAuth();
  if (!ready) {
    return (
      <div className="boot">
        <span className="brand-icon">c</span>
        <p>Connecting to Chirp…</p>
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (admin && user.role !== 'admin') return <Navigate to="/" replace />;
  return <Outlet />;
}

function Router() {
  return (
    <Routes>
      <Route element={<Gate />}>
        <Route element={<Layout />}>
          <Route path="/" element={<Home />} />
          <Route path="/explore" element={<Explore />} />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/messages" element={<Messages />} />
          <Route path="/bookmarks" element={<Bookmarks />} />
          <Route path="/lists" element={<Lists />} />
          <Route path="/communities" element={<Communities />} />
          <Route path="/spaces" element={<Spaces />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/posts/:id" element={<PostDetails />} />
          <Route path="/tag/:tag" element={<TagPage />} />
          <Route path="/u/:username" element={<Profile />} />
        </Route>
      </Route>
      <Route element={<Gate admin />}>
        <Route element={<Layout />}>
          <Route path="/admin" element={<Admin />} />
        </Route>
      </Route>
      <Route path="/login" element={<AuthPage />} />
      <Route path="/register" element={<AuthPage register />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <NotificationProvider>
          <PostProvider>
            <Router />
          </PostProvider>
        </NotificationProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
