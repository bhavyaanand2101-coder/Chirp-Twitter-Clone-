import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Heart,
  Repeat2,
  MessageCircle,
  Bookmark,
  Share,
  Search,
  CheckCircle,
  Plus,
  Send,
  Radio,
  Mic,
  MicOff,
  Hand,
  Shield,
  Trash2,
  Edit3,
  Lock,
  Globe,
  MapPin,
  Calendar,
  Smile,
  Image as ImageIcon
} from 'lucide-react';
import { api, uploadMedia } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useNotification } from '../context/NotificationContext.jsx';
import PostCard from '../components/PostCard.jsx';
import PostComposer from '../components/PostComposer.jsx';

// ==========================================
// 1. HOME PAGE
// ==========================================
export function Home() {
  const { user } = useAuth();
  const { newPostCount, clearNewPosts } = useNotification();
  const [tab, setTab] = useState('for-you'); // 'for-you' | 'following'
  const [posts, setPosts] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadFeed = async (pageNum = 1, append = false) => {
    setLoading(true);
    try {
      const type = tab === 'for-you' ? 'for-you' : 'home';
      const data = await api(`/feed?type=${type}&page=${pageNum}&limit=15`);
      setPosts((prev) => (append ? [...prev, ...data.posts] : data.posts));
      setHasMore(data.hasMore);
      setPage(pageNum);
      setError('');
    } catch (err) {
      setError(err.message || 'Could not load feed');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFeed(1, false);
  }, [tab]);

  const handlePostCreated = (newPost) => {
    setPosts((prev) => [newPost, ...prev]);
  };

  return (
    <>
      <div className="feed-header">
        <div className="feed-header-top">
          <h1>Home</h1>
        </div>
        <div className="feed-tabs">
          <button
            className={`feed-tab ${tab === 'for-you' ? 'active' : ''}`}
            onClick={() => setTab('for-you')}
          >
            For You
          </button>
          <button
            className={`feed-tab ${tab === 'following' ? 'active' : ''}`}
            onClick={() => setTab('following')}
          >
            Following
          </button>
        </div>
      </div>

      <PostComposer onPostCreated={handlePostCreated} />

      {newPostCount > 0 && (
        <button
          className="new-post-badge"
          onClick={() => {
            clearNewPosts();
            loadFeed(1, false);
          }}
        >
          ↑ {newPostCount} new {newPostCount === 1 ? 'chirp' : 'chirps'} available. Click to refresh.
        </button>
      )}

      {error && <div className="error" style={{ margin: '16px' }}>{error}</div>}

      {posts.map((post) => (
        <PostCard
          key={post._id}
          post={post}
          onPostDeleted={(id) => setPosts((prev) => prev.filter((p) => p._id !== id))}
        />
      ))}

      {!loading && posts.length === 0 && !error && (
        <div className="empty">
          <span className="brand-icon">c</span>
          <h3>Welcome to Chirp!</h3>
          <p>Follow a few people or check out Explore to see what is happening around campus.</p>
          <Link to="/explore" className="btn btn-accent">Explore Campus</Link>
        </div>
      )}

      {hasMore && (
        <button className="load-more" onClick={() => loadFeed(page + 1, true)}>
          Load more chirps
        </button>
      )}
    </>
  );
}

// ==========================================
// 2. EXPLORE PAGE
// ==========================================
export function Explore() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQ = searchParams.get('q') || '';
  const [q, setQ] = useState(initialQ);
  const [category, setCategory] = useState('top');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [trending, setTrending] = useState([]);

  useEffect(() => {
    api('/hashtags/trending')
      .then((d) => setTrending(d.hashtags || []))
      .catch(() => {});
  }, []);

  const performSearch = async (queryStr = q, cat = category) => {
    if (!queryStr.trim()) {
      setResults([]);
      return;
    }
    setLoading(true);
    try {
      const data = await api(`/search?q=${encodeURIComponent(queryStr.trim())}&category=${cat}`);
      setResults(data.results || []);
    } catch {} finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialQ) performSearch(initialQ, category);
  }, [initialQ, category]);

  const onSearchSubmit = (e) => {
    e.preventDefault();
    setSearchParams(q ? { q } : {});
    performSearch(q, category);
  };

  return (
    <>
      <div className="feed-header">
        <div style={{ padding: '12px 16px' }}>
          <form className="search-box" style={{ margin: 0 }} onSubmit={onSearchSubmit}>
            <Search size={18} color="var(--muted)" />
            <input
              placeholder="Search posts, #tags, from:user, min_likes:5..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </form>
        </div>
        {q && (
          <div className="feed-tabs">
            {['top', 'latest', 'people', 'media', 'hashtags', 'communities'].map((cat) => (
              <button
                key={cat}
                className={`feed-tab ${category === cat ? 'active' : ''}`}
                onClick={() => setCategory(cat)}
              >
                {cat.charAt(0).toUpperCase() + cat.slice(1)}
              </button>
            ))}
          </div>
        )}
      </div>

      {q ? (
        <div>
          {category === 'people' ? (
            results.map((u) => (
              <div key={u._id} className="follow-row" style={{ padding: '14px 16px' }}>
                <Link to={`/u/${u.username}`} className="follow-user-meta">
                  <div className="avatar">
                    {u.avatar ? <img src={u.avatar} alt={u.name} /> : u.name[0]}
                  </div>
                  <div>
                    <b>{u.name} {u.isVerified && <CheckCircle size={14} color="var(--primary)" />}</b>
                    <small>@{u.username}</small>
                    <p style={{ margin: '4px 0 0', fontSize: '13px' }}>{u.bio}</p>
                  </div>
                </Link>
                <Link to={`/u/${u.username}`} className="btn btn-outline" style={{ fontSize: '12px' }}>
                  View
                </Link>
              </div>
            ))
          ) : category === 'communities' ? (
            results.map((comm) => (
              <div key={comm._id} className="follow-row" style={{ padding: '14px 16px', alignItems: 'center' }}>
                <div style={{ flex: 1 }}>
                  <b>{comm.name}</b>
                  <small style={{ display: 'block', color: 'var(--muted)' }}>{comm.memberCount || 1} members · {comm.isPrivate ? 'Private' : 'Public'}</small>
                  <p style={{ margin: '4px 0 0', fontSize: '13px' }}>{comm.description}</p>
                </div>
                <Link to="/communities" className="btn btn-outline" style={{ fontSize: '12px' }}>
                  Open
                </Link>
              </div>
            ))
          ) : category === 'hashtags' ? (
            results.map((t) => (
              <Link key={t.tag} to={`/tag/${t.tag}`} className="trend-row" style={{ padding: '12px 16px' }}>
                <div className="trend-tag">#{t.tag}</div>
                <div className="trend-posts">{t.postCount} posts</div>
              </Link>
            ))
          ) : (
            results.map((post) => <PostCard key={post._id} post={post} />)
          )}
          {!loading && results.length === 0 && (
            <div className="empty">
              <h3>No results for "{q}"</h3>
              <p>Try searching for people, topics, or hashtags.</p>
            </div>
          )}
        </div>
      ) : (
        <div style={{ padding: '16px' }}>
          <h2 style={{ font: '800 20px Manrope', margin: '0 0 16px' }}>Trends on Campus</h2>
          {trending.map((t, idx) => (
            <Link key={t.tag} to={`/tag/${t.tag}`} className="trend-row" style={{ padding: '12px 0' }}>
              <div className="trend-cat">{idx + 1} · Trending Topic</div>
              <div className="trend-tag">#{t.tag}</div>
              <div className="trend-posts">{t.postCount} posts in the last 24 hours</div>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}

// ==========================================
// 3. TAG PAGE
// ==========================================
export function TagPage() {
  const { tag } = useParams();
  const [posts, setPosts] = useState([]);

  useEffect(() => {
    api(`/hashtags/${encodeURIComponent(tag)}/posts`)
      .then((d) => setPosts(d.posts || []))
      .catch(() => setPosts([]));
  }, [tag]);

  return (
    <>
      <div className="feed-header">
        <div className="feed-header-top">
          <div>
            <small style={{ color: 'var(--muted)', fontSize: '13px' }}>Hashtag</small>
            <h1>#{tag}</h1>
          </div>
        </div>
      </div>
      {posts.map((p) => <PostCard key={p._id} post={p} />)}
      {!posts.length && (
        <div className="empty">
          <h3>No chirps found</h3>
          <p>Be the first to post with #{tag}!</p>
        </div>
      )}
    </>
  );
}

// ==========================================
// 4. NOTIFICATIONS PAGE
// ==========================================
export function Notifications() {
  const { clearUnreadNotifications } = useNotification();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadNotifications = () => {
    api('/notifications')
      .then((d) => {
        setNotifications(d.notifications || []);
        clearUnreadNotifications();
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  const markAllRead = async () => {
    await api('/notifications/read-all', { method: 'POST' });
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const getActionText = (n) => {
    switch (n.type) {
      case 'like': return 'liked your chirp';
      case 'reply': return 'replied to your chirp';
      case 'repost': return 'reposted your chirp';
      case 'quote': return 'quoted your chirp';
      case 'mention': return 'mentioned you in a chirp';
      case 'follow': return 'followed you';
      default: return 'interacted with your account';
    }
  };

  return (
    <>
      <div className="feed-header">
        <div className="feed-header-top">
          <h1>Notifications</h1>
          <button className="btn btn-outline" style={{ fontSize: '13px' }} onClick={markAllRead}>
            Mark all read
          </button>
        </div>
      </div>
      {notifications.map((n) => (
        <div
          key={n._id}
          style={{
            display: 'flex',
            gap: '12px',
            padding: '16px',
            borderBottom: '1px solid var(--line)',
            background: n.read ? '#fff' : 'var(--bg-subtle)'
          }}
        >
          <Link to={`/u/${n.sender?.username}`} className="avatar small">
            {n.sender?.avatar ? <img src={n.sender.avatar} alt={n.sender.name} /> : n.sender?.name?.[0]}
          </Link>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: '14px' }}>
              <Link to={`/u/${n.sender?.username}`} style={{ fontWeight: 700 }}>{n.sender?.name}</Link>{' '}
              {getActionText(n)}
            </div>
            {n.post && (
              <Link
                to={`/posts/${n.post._id}`}
                style={{
                  display: 'block',
                  color: 'var(--muted)',
                  fontSize: '13px',
                  marginTop: '4px'
                }}
              >
                "{n.post.content?.slice(0, 80)}..."
              </Link>
            )}
            <small style={{ color: 'var(--muted)', fontSize: '12px', marginTop: '4px', display: 'block' }}>
              {new Date(n.createdAt).toLocaleDateString()}
            </small>
          </div>
        </div>
      ))}
      {!loading && notifications.length === 0 && (
        <div className="empty">
          <h3>No notifications yet</h3>
          <p>When someone likes, reposts, or replies to you, you will see it here.</p>
        </div>
      )}
    </>
  );
}

// ==========================================
// 5. DIRECT MESSAGING PAGE
// ==========================================
export function Messages() {
  const { user } = useAuth();
  const { socket, clearUnreadMessages } = useNotification();
  const [conversations, setConversations] = useState([]);
  const [activeConv, setActiveConv] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [showNewMsgModal, setShowNewMsgModal] = useState(false);
  const [searchUser, setSearchUser] = useState('');
  const [userSuggestions, setUserSuggestions] = useState([]);
  const messagesEndRef = useRef(null);

  const loadConversations = async () => {
    try {
      const data = await api('/messages/conversations');
      setConversations(data.conversations || []);
      clearUnreadMessages();
    } catch {}
  };

  useEffect(() => {
    loadConversations();
  }, []);

  const loadMessages = async (convId) => {
    try {
      const data = await api(`/messages/conversations/${convId}`);
      setMessages(data.messages || []);
      if (socket) socket.emit('conversation:join', convId);
    } catch {}
  };

  useEffect(() => {
    if (activeConv) {
      loadMessages(activeConv._id);
    }
  }, [activeConv]);

  useEffect(() => {
    if (!socket) return;
    const handleNewMessage = ({ conversationId, message }) => {
      if (activeConv && String(activeConv._id) === String(conversationId)) {
        setMessages((prev) => [...prev, message]);
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }
      loadConversations();
    };

    socket.on('message:new', handleNewMessage);
    return () => socket.off('message:new', handleNewMessage);
  }, [socket, activeConv]);

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!text.trim() || !activeConv) return;
    try {
      const res = await api(`/messages/conversations/${activeConv._id}`, {
        method: 'POST',
        body: { content: text.trim() }
      });
      setMessages((prev) => [...prev, res.message]);
      setText('');
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      loadConversations();
    } catch {}
  };

  const startConversationWith = async (targetUser) => {
    setShowNewMsgModal(false);
    try {
      const res = await api(`/messages/conversations/direct/${targetUser._id}`);
      setActiveConv(res.conversation);
      loadConversations();
    } catch {}
  };

  const searchUsersForChat = async (q) => {
    setSearchUser(q);
    if (!q) {
      setUserSuggestions([]);
      return;
    }
    const d = await api(`/search?q=${encodeURIComponent(q)}&category=people`);
    setUserSuggestions(d.results || []);
  };

  return (
    <div className="chat-shell">
      {/* Conversations List */}
      <div className="chat-sidebar">
        <div style={{ padding: '14px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--line)' }}>
          <h2 style={{ font: '800 18px Manrope', margin: 0 }}>Messages</h2>
          <button className="btn btn-accent" style={{ padding: '6px 10px', fontSize: '12px' }} onClick={() => setShowNewMsgModal(true)}>
            <Plus size={16} /> New
          </button>
        </div>

        {conversations.map((c) => {
          const other = c.participants?.find((p) => String(p._id) !== String(user?._id));
          return (
            <div
              key={c._id}
              className={`chat-conv-item ${activeConv?._id === c._id ? 'active' : ''}`}
              onClick={() => setActiveConv(c)}
            >
              <div className="avatar small">
                {other?.avatar ? <img src={other.avatar} alt={other.name} /> : other?.name?.[0]}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <b style={{ fontSize: '14px', display: 'block' }}>{c.isGroup ? c.name : other?.name}</b>
                <small style={{ color: 'var(--muted)', fontSize: '13px', display: 'block', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                  {c.lastMessage?.content || 'Started a conversation'}
                </small>
              </div>
            </div>
          );
        })}
      </div>

      {/* Active Conversation Messages */}
      <div className="chat-main">
        {activeConv ? (
          <>
            <div className="chat-header">
              <div className="avatar small">
                {activeConv.participants?.find((p) => String(p._id) !== String(user?._id))?.name?.[0]}
              </div>
              <b>
                {activeConv.isGroup
                  ? activeConv.name
                  : activeConv.participants?.find((p) => String(p._id) !== String(user?._id))?.name}
              </b>
            </div>

            <div className="chat-messages">
              {messages.map((m) => {
                const mine = String(m.sender?._id || m.sender) === String(user?._id);
                return (
                  <div key={m._id} className={`message-bubble ${mine ? 'mine' : 'theirs'}`}>
                    {m.content}
                    {m.reactions?.length > 0 && (
                      <span style={{ position: 'absolute', bottom: '-8px', right: '4px', fontSize: '12px', background: '#fff', borderRadius: '8px', padding: '1px 4px', border: '1px solid var(--line)' }}>
                        {m.reactions[0].emoji}
                      </span>
                    )}
                  </div>
                );
              })}
              <div ref={messagesEndRef} />
            </div>

            <form className="chat-input-bar" onSubmit={handleSendMessage}>
              <input
                placeholder="Start a new message"
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
              <button type="submit" className="btn btn-accent" style={{ padding: '8px 12px' }}>
                <Send size={16} />
              </button>
            </form>
          </>
        ) : (
          <div className="empty" style={{ margin: 'auto' }}>
            <h3>Select a message</h3>
            <p>Choose from your existing conversations, or start a new one.</p>
            <button className="btn btn-accent" onClick={() => setShowNewMsgModal(true)}>New message</button>
          </div>
        )}
      </div>

      {/* New Message User Picker Modal */}
      {showNewMsgModal && (
        <div className="modal-overlay" onClick={() => setShowNewMsgModal(false)}>
          <div className="modal-window" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h2>New message</h2>
              <button className="modal-close" onClick={() => setShowNewMsgModal(false)}>×</button>
            </div>
            <input
              placeholder="Search people..."
              style={{ width: '100%', border: '1px solid var(--line-dark)', borderRadius: '12px', padding: '10px', marginBottom: '14px' }}
              value={searchUser}
              onChange={(e) => searchUsersForChat(e.target.value)}
            />
            {userSuggestions.map((u) => (
              <div
                key={u._id}
                className="follow-row"
                style={{ cursor: 'pointer' }}
                onClick={() => startConversationWith(u)}
              >
                <div className="follow-user-meta">
                  <div className="avatar small">{u.name[0]}</div>
                  <div>
                    <b>{u.name}</b>
                    <small>@{u.username}</small>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ==========================================
// 6. BOOKMARKS PAGE
// ==========================================
export function Bookmarks() {
  const [posts, setPosts] = useState([]);
  const [folders, setFolders] = useState([]);
  const [selectedFolder, setSelectedFolder] = useState(null);
  const [showFolderModal, setShowFolderModal] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [loading, setLoading] = useState(true);

  const loadFolders = () => {
    api('/bookmarks/folders').then((d) => setFolders(d.folders || [])).catch(() => {});
  };

  const loadBookmarks = (folderId = selectedFolder) => {
    setLoading(true);
    const query = folderId ? `?folderId=${folderId}` : '';
    api(`/bookmarks${query}`)
      .then((d) => setPosts(d.posts || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadFolders();
  }, []);

  useEffect(() => {
    loadBookmarks(selectedFolder);
  }, [selectedFolder]);

  const handleCreateFolder = async (e) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    try {
      await api('/bookmarks/folders', { method: 'POST', body: { name: newFolderName.trim() } });
      setNewFolderName('');
      setShowFolderModal(false);
      loadFolders();
    } catch {}
  };

  const handleDeleteFolder = async (folderId) => {
    if (!window.confirm('Delete this folder? Bookmarks inside will remain saved.')) return;
    await api(`/bookmarks/folders/${folderId}`, { method: 'DELETE' });
    if (selectedFolder === folderId) setSelectedFolder(null);
    loadFolders();
  };

  return (
    <>
      <div className="feed-header">
        <div className="feed-header-top">
          <div>
            <h1>Bookmarks</h1>
            <small style={{ color: 'var(--muted)' }}>Private to you</small>
          </div>
          <button
            className="btn btn-outline"
            style={{ fontSize: '13px' }}
            onClick={() => setShowFolderModal(true)}
          >
            + New Folder
          </button>
        </div>
        {folders.length > 0 && (
          <div className="feed-tabs" style={{ overflowX: 'auto' }}>
            <button
              className={`feed-tab ${selectedFolder === null ? 'active' : ''}`}
              onClick={() => setSelectedFolder(null)}
            >
              All Bookmarks
            </button>
            {folders.map((f) => (
              <div key={f._id} style={{ display: 'inline-flex', alignItems: 'center' }}>
                <button
                  className={`feed-tab ${selectedFolder === f._id ? 'active' : ''}`}
                  onClick={() => setSelectedFolder(f._id)}
                >
                  {f.name}
                </button>
                {selectedFolder === f._id && (
                  <button
                    onClick={() => handleDeleteFolder(f._id)}
                    style={{ background: 'none', border: 0, color: 'var(--muted)', cursor: 'pointer', padding: '0 4px' }}
                    title="Delete folder"
                  >
                    ×
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {posts.map((p) => <PostCard key={p._id} post={p} />)}
      {!loading && posts.length === 0 && (
        <div className="empty">
          <h3>Save posts for later</h3>
          <p>Don’t let the good ones fly away! Bookmark chirps to easily find them again in the future.</p>
        </div>
      )}

      {/* New Folder Modal */}
      {showFolderModal && (
        <div className="modal-overlay" onClick={() => setShowFolderModal(false)}>
          <div className="modal-window" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h2>Create Bookmark Folder</h2>
              <button className="modal-close" onClick={() => setShowFolderModal(false)}>×</button>
            </div>
            <form onSubmit={handleCreateFolder} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <input
                required
                maxLength={50}
                placeholder="Folder name (e.g. Research, Tech, Campus)"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                style={{ padding: '10px', borderRadius: '8px', border: '1px solid var(--line-dark)' }}
              />
              <button type="submit" className="btn btn-primary" style={{ alignSelf: 'flex-end' }}>
                Create Folder
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

// ==========================================
// 7. LISTS PAGE
// ==========================================
export function Lists() {
  const [lists, setLists] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isPrivate, setIsPrivate] = useState(false);
  const [selectedList, setSelectedList] = useState(null);
  const [listFeed, setListFeed] = useState([]);

  const loadLists = () => {
    api('/lists/my').then((d) => setLists(d.lists || [])).catch(() => {});
  };

  useEffect(() => {
    loadLists();
  }, []);

  const handleCreateList = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    await api('/lists', {
      method: 'POST',
      body: { name, description, isPrivate }
    });
    setName('');
    setDescription('');
    setIsPrivate(false);
    setShowModal(false);
    loadLists();
  };

  const openList = async (list) => {
    setSelectedList(list);
    const d = await api(`/lists/${list._id}/feed`);
    setListFeed(d.posts || []);
  };

  return (
    <>
      <div className="feed-header">
        <div className="feed-header-top">
          <h1>{selectedList ? selectedList.name : 'Lists'}</h1>
          {!selectedList ? (
            <button className="btn btn-accent" style={{ fontSize: '13px' }} onClick={() => setShowModal(true)}>
              <Plus size={16} /> Create List
            </button>
          ) : (
            <button className="btn btn-outline" style={{ fontSize: '13px' }} onClick={() => setSelectedList(null)}>
              ← Back to lists
            </button>
          )}
        </div>
      </div>

      {selectedList ? (
        <div>
          <div style={{ padding: '16px', borderBottom: '1px solid var(--line)' }}>
            <p style={{ margin: 0, color: 'var(--muted)', fontSize: '14px' }}>{selectedList.description}</p>
            <small style={{ color: 'var(--muted)', marginTop: '6px', display: 'block' }}>
              {selectedList.members?.length || 0} members · {selectedList.isPrivate ? 'Private' : 'Public'}
            </small>
          </div>
          {listFeed.map((p) => <PostCard key={p._id} post={p} />)}
          {!listFeed.length && (
            <div className="empty">
              <h3>List is quiet</h3>
              <p>Add some members to see their posts populate this list.</p>
            </div>
          )}
        </div>
      ) : (
        <div>
          {lists.map((l) => (
            <div
              key={l._id}
              style={{ padding: '16px', borderBottom: '1px solid var(--line)', cursor: 'pointer' }}
              onClick={() => openList(l)}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <b style={{ fontSize: '16px' }}>{l.name}</b>
                {l.isPrivate && <Lock size={14} color="var(--muted)" />}
              </div>
              <p style={{ margin: '4px 0', fontSize: '13px', color: 'var(--muted)' }}>{l.description || 'No description'}</p>
              <small style={{ color: 'var(--muted)', fontSize: '12px' }}>{l.members?.length || 0} members</small>
            </div>
          ))}
          {!lists.length && (
            <div className="empty">
              <h3>Create your first List</h3>
              <p>Lists let you curate groups of accounts for focused feeds.</p>
            </div>
          )}
        </div>
      )}

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal-window" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h2>Create a new List</h2>
              <button className="modal-close" onClick={() => setShowModal(false)}>×</button>
            </div>
            <form onSubmit={handleCreateList} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <input
                required
                placeholder="Name"
                maxLength={50}
                value={name}
                onChange={(e) => setName(e.target.value)}
                style={{ padding: '10px', borderRadius: '8px', border: '1px solid var(--line-dark)' }}
              />
              <textarea
                placeholder="Description"
                maxLength={160}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                style={{ padding: '10px', borderRadius: '8px', border: '1px solid var(--line-dark)', minHeight: '60px' }}
              />
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px' }}>
                <input
                  type="checkbox"
                  checked={isPrivate}
                  onChange={(e) => setIsPrivate(e.target.checked)}
                />
                Make private
              </label>
              <button type="submit" className="btn btn-accent" style={{ alignSelf: 'flex-end', marginTop: '10px' }}>
                Create
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

// ==========================================
// 8. COMMUNITIES PAGE
// ==========================================
export function Communities() {
  const [communities, setCommunities] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [rules, setRules] = useState('');
  const [activeCommunity, setActiveCommunity] = useState(null);
  const [commPosts, setCommPosts] = useState([]);

  const loadCommunities = () => {
    api('/communities').then((d) => setCommunities(d.communities || [])).catch(() => {});
  };

  useEffect(() => {
    loadCommunities();
  }, []);

  const handleCreateCommunity = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    await api('/communities', {
      method: 'POST',
      body: {
        name,
        description,
        rules: rules.split('\n').filter(Boolean)
      }
    });
    setName('');
    setDescription('');
    setRules('');
    setShowModal(false);
    loadCommunities();
  };

  const openCommunity = async (slug) => {
    const d = await api(`/communities/${slug}`);
    setActiveCommunity(d.community);
    const p = await api(`/communities/${slug}/posts`);
    setCommPosts(p.posts || []);
  };

  const toggleJoin = async () => {
    if (!activeCommunity) return;
    try {
      await api(`/communities/${activeCommunity.slug}/join`, { method: 'POST' });
      openCommunity(activeCommunity.slug);
    } catch {}
  };

  return (
    <>
      <div className="feed-header">
        <div className="feed-header-top">
          <h1>{activeCommunity ? activeCommunity.name : 'Communities'}</h1>
          {!activeCommunity ? (
            <button className="btn btn-accent" style={{ fontSize: '13px' }} onClick={() => setShowModal(true)}>
              <Plus size={16} /> New Community
            </button>
          ) : (
            <button className="btn btn-outline" style={{ fontSize: '13px' }} onClick={() => setActiveCommunity(null)}>
              ← Back
            </button>
          )}
        </div>
      </div>

      {activeCommunity ? (
        <div>
          <div style={{ padding: '16px', borderBottom: '1px solid var(--line)', background: 'var(--bg-subtle)' }}>
            <h2 style={{ margin: 0, font: '800 22px Manrope' }}>{activeCommunity.name}</h2>
            <p style={{ margin: '6px 0', fontSize: '14px', color: 'var(--muted)' }}>{activeCommunity.description}</p>
            <div style={{ display: 'flex', gap: '16px', alignItems: 'center', marginTop: '10px' }}>
              <span style={{ fontSize: '13px', fontWeight: 600 }}>{activeCommunity.memberCount} members</span>
              <button className="btn btn-primary" style={{ fontSize: '12px', padding: '6px 14px' }} onClick={toggleJoin}>
                Join Community
              </button>
            </div>
          </div>

          <PostComposer
            placeholder={`Share with ${activeCommunity.name}...`}
            community={activeCommunity._id}
            onPostCreated={(p) => setCommPosts((prev) => [p, ...prev])}
          />

          {commPosts.map((p) => <PostCard key={p._id} post={p} />)}
        </div>
      ) : (
        <div style={{ padding: '16px' }}>
          {communities.map((c) => (
            <div
              key={c._id}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '16px',
                border: '1px solid var(--line)',
                borderRadius: '16px',
                marginBottom: '12px',
                cursor: 'pointer'
              }}
              onClick={() => openCommunity(c.slug)}
            >
              <div>
                <b style={{ fontSize: '16px', display: 'block' }}>{c.name}</b>
                <p style={{ margin: '4px 0', fontSize: '13px', color: 'var(--muted)' }}>{c.description}</p>
                <small style={{ color: 'var(--muted)' }}>{c.memberCount} members</small>
              </div>
              <button className="btn btn-outline" style={{ fontSize: '12px' }}>View</button>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal-window" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h2>Create a Community</h2>
              <button className="modal-close" onClick={() => setShowModal(false)}>×</button>
            </div>
            <form onSubmit={handleCreateCommunity} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <input
                required
                placeholder="Community Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                style={{ padding: '10px', borderRadius: '8px', border: '1px solid var(--line-dark)' }}
              />
              <textarea
                placeholder="Description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                style={{ padding: '10px', borderRadius: '8px', border: '1px solid var(--line-dark)', minHeight: '60px' }}
              />
              <textarea
                placeholder="Rules (one per line)"
                value={rules}
                onChange={(e) => setRules(e.target.value)}
                style={{ padding: '10px', borderRadius: '8px', border: '1px solid var(--line-dark)', minHeight: '60px' }}
              />
              <button type="submit" className="btn btn-accent" style={{ alignSelf: 'flex-end', marginTop: '10px' }}>
                Create Community
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

// ==========================================
// 9. AUDIO SPACES PAGE
// ==========================================
export function Spaces() {
  const { user } = useAuth();
  const { socket } = useNotification();
  const [spaces, setSpaces] = useState([]);
  const [activeSpace, setActiveSpace] = useState(null);
  const [title, setTitle] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [isMicOn, setIsMicOn] = useState(false);

  const loadSpaces = () => {
    api('/spaces').then((d) => setSpaces(d.spaces || [])).catch(() => {});
  };

  useEffect(() => {
    loadSpaces();
  }, []);

  const handleCreateSpace = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    const res = await api('/spaces', {
      method: 'POST',
      body: { title }
    });
    setTitle('');
    setShowModal(false);
    setActiveSpace(res.space);
    if (socket) socket.emit('space:join', res.space._id);
    loadSpaces();
  };

  const joinSpace = async (space) => {
    await api(`/spaces/${space._id}/join`, { method: 'POST' });
    const full = await api(`/spaces/${space._id}`);
    setActiveSpace(full.space);
    if (socket) socket.emit('space:join', space._id);
  };

  const raiseHand = async () => {
    if (!activeSpace) return;
    await api(`/spaces/${activeSpace._id}/hand-raise`, { method: 'POST' });
  };

  const endSpace = async () => {
    if (!activeSpace) return;
    await api(`/spaces/${activeSpace._id}/end`, { method: 'POST' });
    setActiveSpace(null);
    loadSpaces();
  };

  return (
    <>
      <div className="feed-header">
        <div className="feed-header-top">
          <h1>Spaces</h1>
          <button className="btn btn-accent" style={{ fontSize: '13px' }} onClick={() => setShowModal(true)}>
            <Radio size={16} /> Host a Space
          </button>
        </div>
      </div>

      {activeSpace && (
        <div style={{ margin: '16px', padding: '20px', borderRadius: '20px', background: 'linear-gradient(135deg, #1d9bf0, #794bc4)', color: '#fff' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '12px', background: 'rgba(255,255,255,0.2)', padding: '4px 10px', borderRadius: '9999px', fontWeight: 700 }}>
              🔴 LIVE AUDIO
            </span>
            {String(activeSpace.host?._id || activeSpace.host) === String(user?._id) && (
              <button className="btn btn-danger" style={{ fontSize: '12px', padding: '4px 10px' }} onClick={endSpace}>
                End Space
              </button>
            )}
          </div>
          <h2 style={{ font: '800 22px Manrope', margin: '14px 0 8px' }}>{activeSpace.title}</h2>
          <p style={{ margin: 0, opacity: 0.9, fontSize: '14px' }}>Hosted by {activeSpace.host?.name}</p>

          <div style={{ display: 'flex', gap: '16px', margin: '20px 0' }}>
            {activeSpace.speakers?.map((s) => (
              <div key={s._id} style={{ textAlign: 'center' }}>
                <div className="avatar" style={{ border: '2px solid #fff', margin: 'auto' }}>{s.name?.[0]}</div>
                <small style={{ fontSize: '11px', display: 'block', marginTop: '4px' }}>{s.name} (Speaker)</small>
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', gap: '12px', alignItems: 'center', borderTop: '1px solid rgba(255,255,255,0.2)', paddingTop: '14px' }}>
            <button
              className="btn btn-outline"
              style={{ color: '#fff', borderColor: '#fff', fontSize: '13px' }}
              onClick={() => setIsMicOn(!isMicOn)}
            >
              {isMicOn ? <Mic size={16} /> : <MicOff size={16} />} {isMicOn ? 'Mute' : 'Unmute'}
            </button>
            <button
              className="btn btn-outline"
              style={{ color: '#fff', borderColor: '#fff', fontSize: '13px' }}
              onClick={raiseHand}
            >
              <Hand size={16} /> Raise Hand
            </button>
          </div>
        </div>
      )}

      <div className="spaces-grid">
        {spaces.map((s) => (
          <div key={s._id} className="space-card" onClick={() => joinSpace(s)}>
            <h3>{s.title}</h3>
            <div className="space-card-meta">
              Hosted by {s.host?.name} · {s.speakers?.length || 1} speakers
            </div>
          </div>
        ))}
        {!spaces.length && !activeSpace && (
          <div className="empty" style={{ gridColumn: '1 / -1' }}>
            <h3>No live Spaces right now</h3>
            <p>Start your own Audio Space to talk live with your campus community.</p>
          </div>
        )}
      </div>

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal-window" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h2>Start an Audio Space</h2>
              <button className="modal-close" onClick={() => setShowModal(false)}>×</button>
            </div>
            <form onSubmit={handleCreateSpace} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <input
                required
                placeholder="What do you want to talk about?"
                maxLength={100}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                style={{ padding: '12px', borderRadius: '10px', border: '1px solid var(--line-dark)' }}
              />
              <button type="submit" className="btn btn-accent" style={{ alignSelf: 'flex-end', marginTop: '8px' }}>
                Start your Space
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

// ==========================================
// 10. PROFILE PAGE
// ==========================================
export function Profile() {
  const { username } = useParams();
  const { user: authUser, setUser } = useAuth();
  const [profile, setProfile] = useState(null);
  const [tab, setTab] = useState('posts'); // 'posts' | 'replies' | 'media' | 'likes'
  const [posts, setPosts] = useState([]);
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState({});
  const [loading, setLoading] = useState(true);

  const loadProfile = async () => {
    try {
      const p = await api(`/users/${username}`);
      setProfile(p);
      setEditForm(p.user);
      loadTabPosts('posts');
    } catch {} finally {
      setLoading(false);
    }
  };

  const loadTabPosts = async (t) => {
    setTab(t);
    try {
      let endpoint = `/users/${username}/posts`;
      if (t === 'replies') endpoint = `/users/${username}/replies`;
      if (t === 'media') endpoint = `/users/${username}/media`;
      if (t === 'likes') endpoint = `/users/${username}/likes`;
      const data = await api(endpoint);
      setPosts(data.posts || data.replies || []);
    } catch {}
  };

  useEffect(() => {
    loadProfile();
  }, [username]);

  const toggleFollow = async () => {
    if (!profile) return;
    const method = profile.isFollowing ? 'DELETE' : 'POST';
    await api(`/users/${profile.user._id}/follow`, { method });
    loadProfile();
  };

  const toggleBlock = async () => {
    if (!profile) return;
    const method = profile.isBlocked ? 'DELETE' : 'POST';
    await api(`/users/${profile.user._id}/block`, { method });
    loadProfile();
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    const res = await api('/users/me', {
      method: 'PATCH',
      body: editForm
    });
    setUser(res.user);
    setEditing(false);
    loadProfile();
  };

  if (!profile) return <div className="boot"><p>Loading profile…</p></div>;

  const isOwner = authUser && String(authUser._id) === String(profile.user._id);

  return (
    <>
      <div className="feed-header">
        <div className="feed-header-top">
          <div>
            <h1>{profile.user.name}</h1>
            <small style={{ color: 'var(--muted)' }}>{profile.postsCount} Chirps</small>
          </div>
        </div>
      </div>

      {/* Profile Banner */}
      <div style={{ height: '160px', background: profile.user.banner ? `url(${profile.user.banner}) center/cover` : 'linear-gradient(135deg, #1d9bf0, #00ba7c)' }} />

      <div style={{ padding: '0 16px 16px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: '-42px' }}>
          <div className="avatar large" style={{ border: '4px solid #fff' }}>
            {profile.user.avatar ? <img src={profile.user.avatar} alt={profile.user.name} /> : profile.user.name[0]}
          </div>
          {isOwner ? (
            <button className="btn btn-outline" onClick={() => setEditing(true)}>Edit profile</button>
          ) : (
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                className={`btn ${profile.isFollowing ? 'btn-outline' : 'btn-primary'}`}
                onClick={toggleFollow}
              >
                {profile.isFollowing ? 'Following' : 'Follow'}
              </button>
              <button className="btn btn-outline" onClick={toggleBlock}>
                {profile.isBlocked ? 'Unblock' : 'Block'}
              </button>
            </div>
          )}
        </div>

        <div style={{ marginTop: '12px' }}>
          <h2 style={{ margin: 0, font: '800 20px Manrope' }}>
            {profile.user.name} {profile.user.isVerified && <CheckCircle size={16} color="var(--primary)" />}
          </h2>
          <span style={{ color: 'var(--muted)', fontSize: '14px' }}>@{profile.user.username}</span>
          <p style={{ margin: '8px 0', fontSize: '15px' }}>{profile.user.bio || 'Campus member'}</p>

          <div style={{ display: 'flex', gap: '16px', color: 'var(--muted)', fontSize: '14px', flexWrap: 'wrap', margin: '8px 0' }}>
            {profile.user.location && <span><MapPin size={14} /> {profile.user.location}</span>}
            {profile.user.website && <span><Globe size={14} /> <a href={profile.user.website} target="_blank" rel="noreferrer" style={{ color: 'var(--primary)' }}>{profile.user.website}</a></span>}
            <span><Calendar size={14} /> Joined {new Date(profile.user.createdAt).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}</span>
          </div>

          <div className="counts" style={{ marginTop: '10px' }}>
            <b>{profile.user.followingCount} <small>Following</small></b>
            <b>{profile.user.followersCount} <small>Followers</small></b>
            <b>{profile.totalLikesReceived} <small>Likes received</small></b>
          </div>
        </div>
      </div>

      <div className="feed-tabs">
        {['posts', 'replies', 'media', 'likes'].map((t) => (
          <button
            key={t}
            className={`feed-tab ${tab === t ? 'active' : ''}`}
            onClick={() => loadTabPosts(t)}
          >
            {t.charAt(0).toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>

      {tab === 'replies' ? (
        posts.map((r) => (
          <div key={r._id} style={{ padding: '16px', borderBottom: '1px solid var(--line)' }}>
            <div style={{ fontSize: '13px', color: 'var(--muted)', marginBottom: '6px' }}>
              Replying to <Link to={`/posts/${r.post?._id}`} style={{ color: 'var(--primary)', fontWeight: 600 }}>@{r.post?.author?.username || 'user'}</Link>
            </div>
            <div style={{ fontSize: '15px', color: 'var(--ink)' }}>{r.content}</div>
            <small style={{ color: 'var(--muted)', display: 'block', marginTop: '6px' }}>{new Date(r.createdAt).toLocaleDateString()}</small>
          </div>
        ))
      ) : (
        posts.map((p) => <PostCard key={p._id} post={p} />)
      )}

      {/* Edit Profile Modal */}
      {editing && (
        <div className="modal-overlay" onClick={() => setEditing(false)}>
          <div className="modal-window" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h2>Edit profile</h2>
              <button className="modal-close" onClick={() => setEditing(false)}>×</button>
            </div>
            <form onSubmit={handleSaveProfile} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <label>Name<input value={editForm.name || ''} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} style={{ width: '100%', padding: '8px', border: '1px solid var(--line-dark)', borderRadius: '8px' }} /></label>
              <label>Bio<textarea maxLength={160} value={editForm.bio || ''} onChange={(e) => setEditForm({ ...editForm, bio: e.target.value })} style={{ width: '100%', padding: '8px', border: '1px solid var(--line-dark)', borderRadius: '8px' }} /></label>
              <label>Location<input value={editForm.location || ''} onChange={(e) => setEditForm({ ...editForm, location: e.target.value })} style={{ width: '100%', padding: '8px', border: '1px solid var(--line-dark)', borderRadius: '8px' }} /></label>
              <label>Website<input value={editForm.website || ''} onChange={(e) => setEditForm({ ...editForm, website: e.target.value })} style={{ width: '100%', padding: '8px', border: '1px solid var(--line-dark)', borderRadius: '8px' }} /></label>
              <label>Avatar URL<input value={editForm.avatar || ''} onChange={(e) => setEditForm({ ...editForm, avatar: e.target.value })} style={{ width: '100%', padding: '8px', border: '1px solid var(--line-dark)', borderRadius: '8px' }} /></label>
              <label>Banner URL<input value={editForm.banner || ''} onChange={(e) => setEditForm({ ...editForm, banner: e.target.value })} style={{ width: '100%', padding: '8px', border: '1px solid var(--line-dark)', borderRadius: '8px' }} /></label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '6px' }}>
                <input type="checkbox" checked={!!editForm.privateAccount} onChange={(e) => setEditForm({ ...editForm, privateAccount: e.target.checked })} />
                Private Account (Require approval for followers)
              </label>
              <button type="submit" className="btn btn-primary" style={{ alignSelf: 'flex-end', marginTop: '10px' }}>
                Save changes
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

// ==========================================
// 11. SETTINGS & PRIVACY PAGE
// ==========================================
export function SettingsPage() {
  const { user, setUser, logout } = useAuth();
  const [sessions, setSessions] = useState([]);
  const [blockedUsers, setBlockedUsers] = useState([]);
  const [mutedUsers, setMutedUsers] = useState([]);
  const [username, setUsername] = useState(user?.username || '');
  const [email, setEmail] = useState(user?.email || '');
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [deletePassword, setDeletePassword] = useState('');
  const [twoFaSetup, setTwoFaSetup] = useState(null);
  const [twoFaCode, setTwoFaCode] = useState('');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const loadSessions = () => {
    api('/auth/sessions').then((d) => setSessions(d.sessions || [])).catch(() => {});
  };

  const loadBlockedAndMuted = () => {
    api('/users/me/blocks').then((d) => setBlockedUsers(d.blockedUsers || [])).catch(() => {});
    api('/users/me/mutes').then((d) => setMutedUsers(d.mutedUsers || [])).catch(() => {});
  };

  useEffect(() => {
    loadSessions();
    loadBlockedAndMuted();
  }, []);

  const handleUpdateUsername = async (e) => {
    e.preventDefault();
    setMsg(''); setError('');
    try {
      const res = await api('/auth/change-username', { method: 'POST', body: { newUsername: username } });
      setUser(res.user);
      setMsg(res.message);
    } catch (err) { setError(err.message); }
  };

  const handleUpdateEmail = async (e) => {
    e.preventDefault();
    setMsg(''); setError('');
    try {
      const res = await api('/auth/change-email', { method: 'POST', body: { newEmail: email } });
      setUser(res.user);
      setMsg(res.message);
    } catch (err) { setError(err.message); }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setMsg(''); setError('');
    try {
      const res = await api('/auth/change-password', { method: 'POST', body: passwords });
      setMsg(res.message);
      setPasswords({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) { setError(err.message); }
  };

  const revokeSession = async (id) => {
    await api(`/auth/sessions/${id}`, { method: 'DELETE' });
    loadSessions();
  };

  const revokeOtherSessions = async () => {
    await api('/auth/sessions', { method: 'DELETE' });
    loadSessions();
  };

  const handleSetup2FA = async () => {
    setMsg(''); setError('');
    try {
      const res = await api('/auth/2fa/setup', { method: 'POST' });
      setTwoFaSetup(res);
    } catch (err) { setError(err.message); }
  };

  const handleVerify2FA = async (e) => {
    e.preventDefault();
    setMsg(''); setError('');
    try {
      const res = await api('/auth/2fa/verify', { method: 'POST', body: { code: twoFaCode } });
      setMsg(res.message);
      setTwoFaSetup(null);
      setUser((prev) => ({ ...prev, twoFactorEnabled: true }));
    } catch (err) { setError(err.message); }
  };

  const handleDisable2FA = async () => {
    const pw = window.prompt('Enter your current password to disable 2FA:');
    if (!pw) return;
    try {
      const res = await api('/auth/2fa/disable', { method: 'POST', body: { currentPassword: pw } });
      setMsg(res.message);
      setUser((prev) => ({ ...prev, twoFactorEnabled: false }));
    } catch (err) { setError(err.message); }
  };

  const handleExportData = async () => {
    try {
      const data = await api('/auth/export-data');
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `chirp-account-data-${user?.username || 'user'}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) { setError(err.message); }
  };

  const handleUnblock = async (id) => {
    await api(`/users/${id}/block`, { method: 'DELETE' });
    loadBlockedAndMuted();
  };

  const handleUnmute = async (id) => {
    await api(`/users/${id}/mute`, { method: 'DELETE' });
    loadBlockedAndMuted();
  };

  const handleDeactivate = async () => {
    if (!window.confirm('Are you sure you want to deactivate your account? You will be logged out.')) return;
    try {
      await api('/auth/deactivate', { method: 'POST' });
      logout();
    } catch (err) { setError(err.message); }
  };

  const handleDeleteAccount = async (e) => {
    e.preventDefault();
    if (!window.confirm('PERMANENT ACTION: Are you absolutely certain you want to permanently delete your account and all your chirps?')) return;
    try {
      await api('/auth/delete-account', { method: 'DELETE', body: { password: deletePassword } });
      logout();
    } catch (err) { setError(err.message); }
  };

  return (
    <>
      <div className="feed-header">
        <div className="feed-header-top">
          <h1>Settings & Privacy</h1>
        </div>
      </div>

      <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '24px' }}>
        {msg && <div style={{ padding: '10px', background: '#e6f0e8', color: 'var(--green)', borderRadius: '8px' }}>{msg}</div>}
        {error && <div className="error">{error}</div>}

        {/* Change Username */}
        <section style={{ border: '1px solid var(--line)', padding: '16px', borderRadius: '16px' }}>
          <h3 style={{ margin: '0 0 10px', font: '700 16px Manrope' }}>Change Username</h3>
          <form onSubmit={handleUpdateUsername} style={{ display: 'flex', gap: '10px' }}>
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              style={{ flex: 1, padding: '8px 12px', border: '1px solid var(--line-dark)', borderRadius: '8px' }}
            />
            <button type="submit" className="btn btn-primary">Update</button>
          </form>
        </section>

        {/* Change Email */}
        <section style={{ border: '1px solid var(--line)', padding: '16px', borderRadius: '16px' }}>
          <h3 style={{ margin: '0 0 10px', font: '700 16px Manrope' }}>Change Email</h3>
          <form onSubmit={handleUpdateEmail} style={{ display: 'flex', gap: '10px' }}>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              style={{ flex: 1, padding: '8px 12px', border: '1px solid var(--line-dark)', borderRadius: '8px' }}
            />
            <button type="submit" className="btn btn-primary">Update</button>
          </form>
        </section>

        {/* Change Password */}
        <section style={{ border: '1px solid var(--line)', padding: '16px', borderRadius: '16px' }}>
          <h3 style={{ margin: '0 0 10px', font: '700 16px Manrope' }}>Change Password</h3>
          <form onSubmit={handleChangePassword} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <input
              type="password"
              placeholder="Current password"
              value={passwords.currentPassword}
              onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })}
              style={{ padding: '8px 12px', border: '1px solid var(--line-dark)', borderRadius: '8px' }}
            />
            <input
              type="password"
              placeholder="New password (8+ chars, upper, lower, number, symbol)"
              value={passwords.newPassword}
              onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
              style={{ padding: '8px 12px', border: '1px solid var(--line-dark)', borderRadius: '8px' }}
            />
            <input
              type="password"
              placeholder="Confirm new password"
              value={passwords.confirmPassword}
              onChange={(e) => setPasswords({ ...passwords, confirmPassword: e.target.value })}
              style={{ padding: '8px 12px', border: '1px solid var(--line-dark)', borderRadius: '8px' }}
            />
            <button type="submit" className="btn btn-primary" style={{ alignSelf: 'flex-start' }}>Update Password</button>
          </form>
        </section>

        {/* Two-Factor Authentication (2FA) */}
        <section style={{ border: '1px solid var(--line)', padding: '16px', borderRadius: '16px' }}>
          <h3 style={{ margin: '0 0 8px', font: '700 16px Manrope' }}>Two-Factor Authentication (2FA)</h3>
          <p style={{ margin: '0 0 12px', fontSize: '14px', color: 'var(--muted)' }}>
            Add an extra layer of security to your account with TOTP verification.
          </p>
          {user?.twoFactorEnabled ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--green)', fontWeight: 600, fontSize: '14px' }}>✓ 2FA is currently ENABLED</span>
              <button className="btn btn-outline" style={{ fontSize: '12px' }} onClick={handleDisable2FA}>
                Disable 2FA
              </button>
            </div>
          ) : twoFaSetup ? (
            <form onSubmit={handleVerify2FA} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ fontSize: '13px', background: 'var(--bg-subtle)', padding: '10px', borderRadius: '8px' }}>
                <b>Secret:</b> <code>{twoFaSetup.secret}</code><br />
                <small style={{ color: 'var(--muted)' }}>Sample Code: {twoFaSetup.verificationCodeSample}</small>
              </div>
              <input
                required
                placeholder="Enter 6-digit code"
                value={twoFaCode}
                onChange={(e) => setTwoFaCode(e.target.value)}
                style={{ padding: '8px 12px', border: '1px solid var(--line-dark)', borderRadius: '8px', maxWidth: '200px' }}
              />
              <div style={{ display: 'flex', gap: '8px' }}>
                <button type="submit" className="btn btn-accent" style={{ fontSize: '12px' }}>Verify & Enable</button>
                <button type="button" className="btn btn-outline" style={{ fontSize: '12px' }} onClick={() => setTwoFaSetup(null)}>Cancel</button>
              </div>
            </form>
          ) : (
            <button className="btn btn-outline" style={{ fontSize: '13px' }} onClick={handleSetup2FA}>
              Set up 2FA
            </button>
          )}
        </section>

        {/* Download Personal Data */}
        <section style={{ border: '1px solid var(--line)', padding: '16px', borderRadius: '16px' }}>
          <h3 style={{ margin: '0 0 8px', font: '700 16px Manrope' }}>Download Personal Data</h3>
          <p style={{ margin: '0 0 12px', fontSize: '14px', color: 'var(--muted)' }}>
            Export an archive of your profile, chirps, replies, and bookmarks in JSON format.
          </p>
          <button className="btn btn-outline" style={{ fontSize: '13px' }} onClick={handleExportData}>
            Export My Data (.json)
          </button>
        </section>

        {/* Blocked & Muted Accounts */}
        <section style={{ border: '1px solid var(--line)', padding: '16px', borderRadius: '16px' }}>
          <h3 style={{ margin: '0 0 12px', font: '700 16px Manrope' }}>Safety & Muted Accounts</h3>
          <div style={{ marginBottom: '16px' }}>
            <h4 style={{ margin: '0 0 8px', fontSize: '14px' }}>Blocked Users ({blockedUsers.length})</h4>
            {blockedUsers.map((b) => (
              <div key={b._id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 0' }}>
                <span style={{ fontSize: '14px' }}>@{b.username} ({b.name})</span>
                <button className="btn btn-outline" style={{ fontSize: '11px', padding: '4px 8px' }} onClick={() => handleUnblock(b._id)}>Unblock</button>
              </div>
            ))}
            {!blockedUsers.length && <small style={{ color: 'var(--muted)' }}>No blocked users.</small>}
          </div>

          <div>
            <h4 style={{ margin: '0 0 8px', fontSize: '14px' }}>Muted Users ({mutedUsers.length})</h4>
            {mutedUsers.map((m) => (
              <div key={m._id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 0' }}>
                <span style={{ fontSize: '14px' }}>@{m.username} ({m.name})</span>
                <button className="btn btn-outline" style={{ fontSize: '11px', padding: '4px 8px' }} onClick={() => handleUnmute(m._id)}>Unmute</button>
              </div>
            ))}
            {!mutedUsers.length && <small style={{ color: 'var(--muted)' }}>No muted users.</small>}
          </div>
        </section>

        {/* Active Sessions Manager */}
        <section style={{ border: '1px solid var(--line)', padding: '16px', borderRadius: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <h3 style={{ margin: 0, font: '700 16px Manrope' }}>Active Devices & Sessions</h3>
            {sessions.length > 1 && (
              <button className="btn btn-outline" style={{ fontSize: '12px' }} onClick={revokeOtherSessions}>
                Log out other sessions
              </button>
            )}
          </div>
          {sessions.map((s) => (
            <div key={s._id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: '1px solid var(--line)' }}>
              <div>
                <b>{s.deviceInfo || 'Desktop'}</b>
                <small style={{ display: 'block', color: 'var(--muted)' }}>IP: {s.ipAddress} · Last active: {new Date(s.lastActive).toLocaleString()}</small>
              </div>
              <button className="btn btn-outline" style={{ fontSize: '11px', padding: '4px 8px' }} onClick={() => revokeSession(s._id)}>
                Revoke
              </button>
            </div>
          ))}
        </section>

        {/* Deactivate & Delete Account */}
        <section style={{ border: '1px solid #fee2e2', padding: '16px', borderRadius: '16px', background: '#fffaf0' }}>
          <h3 style={{ margin: '0 0 8px', font: '700 16px Manrope', color: '#b91c1c' }}>Danger Zone</h3>
          <p style={{ margin: '0 0 12px', fontSize: '14px', color: 'var(--muted)' }}>
            Temporarily deactivate your account or permanently delete your profile and chirps.
          </p>
          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
            <button className="btn btn-outline" style={{ borderColor: '#b91c1c', color: '#b91c1c' }} onClick={handleDeactivate}>
              Deactivate Account
            </button>
            <form onSubmit={handleDeleteAccount} style={{ display: 'inline-flex', gap: '8px' }}>
              <input
                required
                type="password"
                placeholder="Password to confirm"
                value={deletePassword}
                onChange={(e) => setDeletePassword(e.target.value)}
                style={{ padding: '6px 10px', fontSize: '13px', border: '1px solid var(--line-dark)', borderRadius: '8px' }}
              />
              <button type="submit" className="btn btn-danger" style={{ fontSize: '13px' }}>
                Delete Account
              </button>
            </form>
          </div>
        </section>
      </div>
    </>
  );
}

// ==========================================
// 12. ADMIN CONTROL CENTER
// ==========================================
export function Admin() {
  const [data, setData] = useState(null);
  const [users, setUsers] = useState([]);
  const [posts, setPosts] = useState([]);
  const [reports, setReports] = useState([]);
  const [appeals, setAppeals] = useState([]);
  const [verificationReqs, setVerificationReqs] = useState([]);
  const [logs, setLogs] = useState([]);
  const [error, setError] = useState('');

  const loadAdmin = async () => {
    try {
      const [d, u, p, r, ap, v, l] = await Promise.all([
        api('/admin/dashboard'),
        api('/admin/users'),
        api('/explore?limit=10'),
        api('/admin/reports'),
        api('/admin/appeals'),
        api('/admin/verification-requests'),
        api('/admin/audit-logs?limit=15')
      ]);
      setData(d);
      setUsers(u.users || []);
      setPosts(p.posts || []);
      setReports(r.reports || []);
      setAppeals(ap.appeals || []);
      setVerificationReqs(v.requests || []);
      setLogs(l.logs || []);
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    loadAdmin();
  }, []);

  const setStatus = async (u) => {
    if (!window.confirm(`${u.isActive ? 'Pause' : 'Restore'} @${u.username}?`)) return;
    await api(`/admin/users/${u._id}/status`, { method: 'PATCH', body: { isActive: !u.isActive } });
    loadAdmin();
  };

  const removePost = async (p) => {
    if (!window.confirm('Remove post from campus?')) return;
    await api(`/admin/posts/${p._id}`, { method: 'DELETE' });
    loadAdmin();
  };

  const resolveReport = async (repId, action) => {
    await api(`/admin/reports/${repId}/resolve`, { method: 'POST', body: { action, resolution: action } });
    loadAdmin();
  };

  const reviewAppeal = async (appealId, status) => {
    await api(`/admin/appeals/${appealId}/review`, { method: 'POST', body: { status } });
    loadAdmin();
  };

  const reviewVerification = async (reqId, status) => {
    await api(`/admin/verification-requests/${reqId}/review`, { method: 'POST', body: { status } });
    loadAdmin();
  };

  return (
    <>
      <div className="feed-header">
        <div className="feed-header-top">
          <h1>Admin Control Center</h1>
        </div>
      </div>

      <div style={{ padding: '16px' }}>
        {error && <div className="error">{error}</div>}

        {/* Dashboard Metrics */}
        {data && (
          <div className="stats">
            {Object.entries(data).map(([k, v]) => (
              <div key={k}>
                <small>{k.replace(/([A-Z])/g, ' $1')}</small>
                <b>{v}</b>
              </div>
            ))}
          </div>
        )}

        {/* Moderation Reports Queue */}
        <h3 style={{ font: '800 18px Manrope', marginTop: '24px' }}>Pending Reports ({reports.length})</h3>
        {reports.map((r) => (
          <div key={r._id} style={{ border: '1px solid var(--line)', padding: '12px', borderRadius: '12px', marginBottom: '8px' }}>
            <b>Report on {r.targetType}:</b> <span>{r.reason}</span>
            <p style={{ margin: '4px 0', fontSize: '13px', color: 'var(--muted)' }}>Reported by: @{r.reporter?.username}</p>
            <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
              <button className="btn btn-danger" style={{ fontSize: '11px', padding: '4px 10px' }} onClick={() => resolveReport(r._id, 'remove_content')}>
                Remove Content
              </button>
              <button className="btn btn-outline" style={{ fontSize: '11px', padding: '4px 10px' }} onClick={() => resolveReport(r._id, 'dismiss')}>
                Dismiss
              </button>
            </div>
          </div>
        ))}
        {!reports.length && <p style={{ color: 'var(--muted)', fontSize: '13px' }}>No pending reports.</p>}

        {/* Moderation Appeals Queue */}
        <h3 style={{ font: '800 18px Manrope', marginTop: '24px' }}>Pending Appeals ({appeals.length})</h3>
        {appeals.map((a) => (
          <div key={a._id} style={{ border: '1px solid var(--line)', padding: '12px', borderRadius: '12px', marginBottom: '8px' }}>
            <b>Appeal by @{a.user?.username} ({a.targetType})</b>
            <p style={{ margin: '4px 0', fontSize: '13px' }}>Reason: {a.reason}</p>
            <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
              <button className="btn btn-accent" style={{ fontSize: '11px', padding: '4px 10px' }} onClick={() => reviewAppeal(a._id, 'approved')}>
                Approve (Restore)
              </button>
              <button className="btn btn-outline" style={{ fontSize: '11px', padding: '4px 10px' }} onClick={() => reviewAppeal(a._id, 'rejected')}>
                Reject Appeal
              </button>
            </div>
          </div>
        ))}
        {!appeals.length && <p style={{ color: 'var(--muted)', fontSize: '13px' }}>No pending appeals.</p>}

        {/* Verification Applications */}
        <h3 style={{ font: '800 18px Manrope', marginTop: '24px' }}>Verification Requests ({verificationReqs.length})</h3>
        {verificationReqs.map((v) => (
          <div key={v._id} style={{ border: '1px solid var(--line)', padding: '12px', borderRadius: '12px', marginBottom: '8px' }}>
            <b>@{v.user?.username} ({v.user?.name})</b>
            <p style={{ margin: '4px 0', fontSize: '13px' }}>Category: {v.category} · Evidence: {v.evidence}</p>
            <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
              <button className="btn btn-accent" style={{ fontSize: '11px', padding: '4px 10px' }} onClick={() => reviewVerification(v._id, 'approved')}>
                Approve (Verify)
              </button>
              <button className="btn btn-outline" style={{ fontSize: '11px', padding: '4px 10px' }} onClick={() => reviewVerification(v._id, 'rejected')}>
                Reject
              </button>
            </div>
          </div>
        ))}
        {!verificationReqs.length && <p style={{ color: 'var(--muted)', fontSize: '13px' }}>No verification requests.</p>}

        {/* Members Management */}
        <h3 style={{ font: '800 18px Manrope', marginTop: '24px' }}>Users Management</h3>
        {users.slice(0, 10).map((u) => (
          <div key={u._id} className="admin-row">
            <span className="avatar small">{u.name[0]}</span>
            <b>{u.name}</b>
            <small>@{u.username}</small>
            <button className="btn btn-outline" style={{ marginLeft: 'auto', fontSize: '11px' }} onClick={() => setStatus(u)}>
              {u.isActive ? 'Suspend' : 'Reactivate'}
            </button>
          </div>
        ))}

        {/* Audit Logs */}
        <h3 style={{ font: '800 18px Manrope', marginTop: '24px' }}>Moderation Audit Log</h3>
        {logs.map((l) => (
          <div key={l._id} className="audit-row">
            <b>{l.action}</b>
            <span>{l.targetType} · {String(l.targetId).slice(-6)}</span>
            <small>{l.admin?.username} · {new Date(l.createdAt).toLocaleString()}</small>
          </div>
        ))}
      </div>
    </>
  );
}

// ==========================================
// 13. AUTH PAGE (SIGN IN / REGISTER / FORGOT)
// ==========================================
export function AuthPage({ register = false }) {
  const { login, register: signup, loginWithGoogle } = useAuth();
  const nav = useNavigate();
  const [form, setForm] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [forgotModal, setForgotModal] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotMsg, setForgotMsg] = useState('');

  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (register) {
        await signup(form);
      } else {
        await login(form);
      }
      nav('/');
    } catch (err) {
      setError(err.message || 'Authentication failed');
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleAuth = async () => {
    setError('');
    setBusy(true);
    try {
      await loginWithGoogle();
      nav('/');
    } catch (err) {
      setError(err.message || 'Google sign-in failed');
    } finally {
      setBusy(false);
    }
  };

  const handleForgot = async (e) => {
    e.preventDefault();
    try {
      const res = await api('/auth/forgot-password', { method: 'POST', body: { email: forgotEmail } });
      setForgotMsg(res.message);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-header">
          <Link className="auth-brand" to="/">
            <span className="brand-icon">c</span>
            <span className="auth-brand-text">chirp<span className="brand-dot">.</span></span>
          </Link>
          <h1>{register ? 'Join Chirp today.' : 'Sign in to Chirp'}</h1>
          <p>{register ? 'Campus conversations start here.' : 'Welcome back to your community.'}</p>
        </div>

        {error && <div className="error">{error}</div>}

        <button
          type="button"
          onClick={handleGoogleAuth}
          disabled={busy}
          className="google-btn"
        >
          <svg width="18" height="18" viewBox="0 0 24 24">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
          </svg>
          <span>Continue with Google</span>
        </button>

        <div className="auth-divider">
          <span>or</span>
        </div>

        <form onSubmit={submit} className="auth-form">
          {register && (
            <>
              <label>
                <span>Full Name</span>
                <input required name="name" maxLength={80} placeholder="Avery Student" onChange={update} />
              </label>
              <label>
                <span>Username</span>
                <input required name="username" minLength={3} maxLength={24} pattern="[a-zA-Z0-9_]+" placeholder="avery_student" onChange={update} />
              </label>
              <label>
                <span>Date of Birth</span>
                <input type="date" name="dateOfBirth" onChange={update} />
              </label>
            </>
          )}
          <label>
            <span>Email Address</span>
            <input required type="email" name="email" placeholder="student@campus.edu" onChange={update} />
          </label>
          <label>
            <span>Password</span>
            <input required type="password" minLength={8} name="password" placeholder="••••••••" onChange={update} />
          </label>

          {register && (
            <>
              <label>
                <span>Confirm Password</span>
                <input required type="password" name="confirmPassword" placeholder="••••••••" onChange={update} />
              </label>
              <label className="terms-checkbox">
                <input type="checkbox" required name="termsAccepted" onChange={(e) => setForm({ ...form, termsAccepted: e.target.checked })} />
                <span>I agree to the Terms of Service & Privacy Policy</span>
              </label>
            </>
          )}

          <button disabled={busy} className="auth-submit-btn">
            {busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'}
          </button>
        </form>

        {!register && (
          <div className="auth-forgot-wrap">
            <button
              type="button"
              className="auth-forgot-btn"
              onClick={() => setForgotModal(true)}
            >
              Forgot password?
            </button>
          </div>
        )}

        <div className="auth-switch">
          {register ? 'Already have an account?' : 'Don’t have an account?'}{' '}
          <Link to={register ? '/login' : '/register'}>
            {register ? 'Sign in' : 'Sign up'}
          </Link>
        </div>
      </div>

      {/* Forgot Password Modal */}
      {forgotModal && (
        <div className="modal-overlay" onClick={() => setForgotModal(false)}>
          <div className="modal-window" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h2>Find your Chirp account</h2>
              <button className="modal-close" onClick={() => setForgotModal(false)}>×</button>
            </div>
            {forgotMsg ? (
              <div style={{ color: 'var(--green)', fontSize: '14px', lineHeight: '1.5' }}>{forgotMsg}</div>
            ) : (
              <form onSubmit={handleForgot} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <p style={{ margin: 0, fontSize: '14px', color: 'var(--muted)' }}>
                  Enter your email address and we will generate a secure reset link.
                </p>
                <input
                  required
                  type="email"
                  placeholder="Enter your email"
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  style={{ padding: '10px', borderRadius: '8px', border: '1px solid var(--line-dark)' }}
                />
                <button type="submit" className="btn btn-accent" style={{ alignSelf: 'flex-end' }}>
                  Send reset link
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
