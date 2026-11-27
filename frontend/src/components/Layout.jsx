import { useState, useEffect } from 'react';
import { NavLink, Link, Outlet, useNavigate } from 'react-router-dom';
import {
  Home,
  Search,
  Bell,
  Mail,
  Bookmark,
  List,
  Users,
  Radio,
  User,
  Settings,
  ShieldAlert,
  LogOut,
  Sparkles
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useNotification } from '../context/NotificationContext.jsx';
import { api } from '../services/api.js';
import PostComposer from './PostComposer.jsx';

export default function Layout() {
  const { user, logout } = useAuth();
  const { unreadNotifications, unreadMessages } = useNotification();
  const navigate = useNavigate();

  const [trends, setTrends] = useState([]);
  const [suggestions, setSuggestions] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [showPostModal, setShowPostModal] = useState(false);

  useEffect(() => {
    api('/hashtags/trending')
      .then((d) => setTrends(d.hashtags || []))
      .catch(() => {});

    if (user) {
      api('/users/suggestions')
        .then((d) => setSuggestions(d.suggestions || []))
        .catch(() => {});
    }
  }, [user]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/explore?q=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  const handleFollowSuggestion = async (suggestedUser) => {
    try {
      await api(`/users/${suggestedUser._id}/follow`, { method: 'POST' });
      setSuggestions((prev) => prev.filter((u) => u._id !== suggestedUser._id));
    } catch {}
  };

  return (
    <div className="shell">
      {/* Left Navigation */}
      <aside className="left">
        <Link to="/" className="brand">
          <span className="brand-icon">c</span>
          <span>chirp<span className="brand-dot">.</span></span>
        </Link>

        <nav>
          <NavLink to="/" end>
            <Home size={22} />
            <span>Home</span>
          </NavLink>
          <NavLink to="/explore">
            <Search size={22} />
            <span>Explore</span>
          </NavLink>
          <NavLink to="/notifications">
            <Bell size={22} />
            <span>Notifications</span>
            {unreadNotifications > 0 && <span className="badge-counter">{unreadNotifications}</span>}
          </NavLink>
          <NavLink to="/messages">
            <Mail size={22} />
            <span>Messages</span>
            {unreadMessages > 0 && <span className="badge-counter">{unreadMessages}</span>}
          </NavLink>
          <NavLink to="/bookmarks">
            <Bookmark size={22} />
            <span>Bookmarks</span>
          </NavLink>
          <NavLink to="/lists">
            <List size={22} />
            <span>Lists</span>
          </NavLink>
          <NavLink to="/communities">
            <Users size={22} />
            <span>Communities</span>
          </NavLink>
          <NavLink to="/spaces">
            <Radio size={22} />
            <span>Spaces</span>
          </NavLink>
          {user && (
            <NavLink to={`/u/${user.username}`}>
              <User size={22} />
              <span>Profile</span>
            </NavLink>
          )}
          <NavLink to="/settings">
            <Settings size={22} />
            <span>Settings</span>
          </NavLink>
          {user?.role === 'admin' && (
            <NavLink to="/admin">
              <ShieldAlert size={22} />
              <span>Admin</span>
            </NavLink>
          )}
        </nav>

        {user && (
          <button className="compose-cta" onClick={() => setShowPostModal(true)}>
            <span>Post</span>
          </button>
        )}

        {user && (
          <div className="user-mini">
            <div className="avatar small">
              {user.avatar ? <img src={user.avatar} alt={user.name} /> : user.name?.[0]?.toUpperCase()}
            </div>
            <div>
              <b>{user.name}</b>
              <small>@{user.username}</small>
            </div>
            <button title="Log out" onClick={logout}>
              <LogOut size={18} />
            </button>
          </div>
        )}
      </aside>

      {/* Main Center Outlet */}
      <main className="center">
        <Outlet />
      </main>

      {/* Right Column */}
      <aside className="right">
        <form className="search-box" onSubmit={handleSearchSubmit}>
          <Search size={18} color="var(--muted)" />
          <input
            placeholder="Search Chirp"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </form>

        {/* Trending Box */}
        <div className="widget-card">
          <h3 className="widget-title">What’s happening</h3>
          {trends.length > 0 ? (
            trends.map((t, idx) => (
              <Link key={t.tag} to={`/tag/${t.tag}`} className="trend-row">
                <div className="trend-cat">{idx + 1} · Trending in Campus</div>
                <div className="trend-tag">#{t.tag}</div>
                <div className="trend-posts">{t.postCount} {t.postCount === 1 ? 'Chirp' : 'Chirps'}</div>
              </Link>
            ))
          ) : (
            <p style={{ fontSize: '13px', color: 'var(--muted)' }}>No trending tags yet.</p>
          )}
        </div>

        {/* Who to Follow */}
        {suggestions.length > 0 && (
          <div className="widget-card">
            <h3 className="widget-title">Who to follow</h3>
            {suggestions.map((u) => (
              <div key={u._id} className="follow-row">
                <Link to={`/u/${u.username}`} className="follow-user-meta">
                  <div className="avatar small">
                    {u.avatar ? <img src={u.avatar} alt={u.name} /> : u.name?.[0]?.toUpperCase()}
                  </div>
                  <div>
                    <b>{u.name}</b>
                    <small>@{u.username}</small>
                  </div>
                </Link>
                <button
                  className="btn btn-primary"
                  style={{ fontSize: '12px', padding: '6px 12px' }}
                  onClick={() => handleFollowSuggestion(u)}
                >
                  Follow
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Footer */}
        <div style={{ padding: '0 8px', fontSize: '12px', color: 'var(--muted)', lineHeight: '1.6' }}>
          Terms of Service · Privacy Policy · Cookie Policy · Accessibility · © 2026 Chirp, Inc.
        </div>
      </aside>

      {/* Floating Post Modal */}
      {showPostModal && (
        <div className="modal-overlay" onClick={() => setShowPostModal(false)}>
          <div className="modal-window" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h2>New Chirp</h2>
              <button className="modal-close" onClick={() => setShowPostModal(false)}>×</button>
            </div>
            <PostComposer
              onPostCreated={() => {
                setShowPostModal(false);
                window.location.reload();
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
