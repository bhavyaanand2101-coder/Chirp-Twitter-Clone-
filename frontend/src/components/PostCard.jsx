import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  MessageCircle,
  Repeat2,
  Heart,
  Bookmark,
  Share,
  BarChart2,
  MoreHorizontal,
  CheckCircle,
  Pin,
  Trash2,
  Flag
} from 'lucide-react';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function PostCard({ post, onPostDeleted }) {
  const { user } = useAuth();
  const [liked, setLiked] = useState(post.likes?.some((id) => String(id) === String(user?._id)) || false);
  const [likeCount, setLikeCount] = useState(post.likes?.length || 0);
  const [reposted, setReposted] = useState(false);
  const [repostCount, setRepostCount] = useState(post.repostCount || 0);
  const [bookmarked, setBookmarked] = useState(false);
  const [poll, setPoll] = useState(post.poll);
  const [userVote, setUserVote] = useState(null);
  const [showMenu, setShowMenu] = useState(false);
  const [showAnalytics, setShowAnalytics] = useState(false);
  const [analyticsData, setAnalyticsData] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const isOwner = user && String(post.author?._id) === String(user._id);

  const toggleLike = async () => {
    if (busy || !user) return;
    setBusy(true);
    try {
      const res = await api(`/posts/${post._id}/like`, { method: liked ? 'DELETE' : 'POST' });
      setLiked(res.liked);
      setLikeCount(res.likeCount);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const toggleRepost = async () => {
    if (busy || !user) return;
    setBusy(true);
    try {
      const res = await api(`/posts/${post._id}/repost`, { method: reposted ? 'DELETE' : 'POST' });
      setReposted(res.reposted);
      setRepostCount(res.repostCount);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const toggleBookmark = async () => {
    if (busy || !user) return;
    setBusy(true);
    try {
      const res = await api(`/posts/${post._id}/bookmark`, { method: bookmarked ? 'DELETE' : 'POST' });
      setBookmarked(res.bookmarked);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const castVote = async (optionIndex) => {
    if (busy || !user || !poll || userVote !== null) return;
    setBusy(true);
    try {
      const res = await api(`/polls/${poll._id}/vote`, {
        method: 'POST',
        body: { optionIndex }
      });
      setPoll(res.poll);
      setUserVote(res.userVote);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const openAnalytics = async () => {
    setShowAnalytics(true);
    if (!analyticsData) {
      try {
        const res = await api(`/posts/${post._id}/analytics`);
        setAnalyticsData(res);
      } catch (err) {
        setError(err.message);
      }
    }
  };

  const copyPostLink = () => {
    const url = `${window.location.origin}/posts/${post._id}`;
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const togglePin = async () => {
    setShowMenu(false);
    try {
      if (post.pinned) {
        await api(`/posts/${post._id}/pin`, { method: 'DELETE' });
      } else {
        await api(`/posts/${post._id}/pin`, { method: 'POST' });
      }
      post.pinned = !post.pinned;
    } catch (err) {
      setError(err.message);
    }
  };

  const deletePost = async () => {
    setShowMenu(false);
    if (!window.confirm('Delete this chirp? This cannot be undone.')) return;
    try {
      await api(`/posts/${post._id}`, { method: 'DELETE' });
      if (onPostDeleted) onPostDeleted(post._id);
    } catch (err) {
      setError(err.message);
    }
  };

  const reportPost = async () => {
    setShowMenu(false);
    const reason = window.prompt('Please provide the reason for reporting this post:');
    if (!reason?.trim()) return;
    try {
      await api('/reports', {
        method: 'POST',
        body: { targetType: 'post', targetId: post._id, reason }
      });
      alert('Thank you. This post has been submitted for moderation review.');
    } catch (err) {
      setError(err.message);
    }
  };

  // Render text with clickable #hashtags and @mentions
  const renderFormattedText = (text = '') => {
    const tokens = text.split(/(#[a-zA-Z0-9_]+|@[a-zA-Z0-9_]+)/g);
    return tokens.map((token, i) => {
      if (token.startsWith('#')) {
        return (
          <Link key={i} className="hashtag" to={`/tag/${token.slice(1)}`}>
            {token}
          </Link>
        );
      }
      if (token.startsWith('@')) {
        return (
          <Link key={i} className="mention" to={`/u/${token.slice(1)}`}>
            {token}
          </Link>
        );
      }
      return token;
    });
  };

  return (
    <article className="post">
      <Link to={`/u/${post.author?.username}`} className="avatar">
        {post.author?.avatar ? (
          <img src={post.author.avatar} alt={post.author.name} />
        ) : (
          post.author?.name?.[0]?.toUpperCase() || 'C'
        )}
      </Link>

      <div className="post-main">
        {post.pinned && (
          <div className="post-banner-tag">
            <Pin size={12} /> Pinned Chirp
          </div>
        )}

        <header className="post-header">
          <Link className="author-name" to={`/u/${post.author?.username}`}>
            {post.author?.name || 'Chirp Member'}
          </Link>
          {post.author?.isVerified && (
            <span className="verified-badge" title="Verified Account">
              <CheckCircle size={14} fill="currentColor" color="#fff" />
            </span>
          )}
          <Link className="handle" to={`/u/${post.author?.username}`}>
            @{post.author?.username}
          </Link>
          <span style={{ color: 'var(--muted)', fontSize: '13px' }}>·</span>
          <Link to={`/posts/${post._id}`} className="post-timestamp">
            {new Date(post.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
          </Link>

          <div style={{ marginLeft: 'auto', position: 'relative' }}>
            <button
              onClick={() => setShowMenu(!showMenu)}
              style={{ background: 'none', border: 0, color: 'var(--muted)', padding: '4px' }}
            >
              <MoreHorizontal size={16} />
            </button>
            {showMenu && (
              <div
                style={{
                  position: 'absolute',
                  right: 0,
                  top: '24px',
                  background: '#fff',
                  border: '1px solid var(--line-dark)',
                  borderRadius: '12px',
                  boxShadow: '0 8px 24px rgba(0,0,0,0.12)',
                  zIndex: 20,
                  minWidth: '160px',
                  padding: '6px'
                }}
              >
                {isOwner && (
                  <>
                    <button
                      className="btn"
                      style={{ width: '100%', justifyContent: 'flex-start', padding: '8px 12px', fontSize: '13px' }}
                      onClick={togglePin}
                    >
                      <Pin size={14} /> {post.pinned ? 'Unpin' : 'Pin to profile'}
                    </button>
                    <button
                      className="btn"
                      style={{ width: '100%', justifyContent: 'flex-start', padding: '8px 12px', fontSize: '13px', color: 'var(--red)' }}
                      onClick={deletePost}
                    >
                      <Trash2 size={14} /> Delete
                    </button>
                  </>
                )}
                <button
                  className="btn"
                  style={{ width: '100%', justifyContent: 'flex-start', padding: '8px 12px', fontSize: '13px' }}
                  onClick={copyPostLink}
                >
                  <Share size={14} /> {copied ? 'Copied!' : 'Copy link'}
                </button>
                <button
                  className="btn"
                  style={{ width: '100%', justifyContent: 'flex-start', padding: '8px 12px', fontSize: '13px', color: 'var(--red)' }}
                  onClick={reportPost}
                >
                  <Flag size={14} /> Report
                </button>
              </div>
            )}
          </div>
        </header>

        {/* Post Text */}
        {post.content && <p className="post-copy">{renderFormattedText(post.content)}</p>}

        {/* Media Gallery */}
        {post.media?.length > 0 && (
          <div className="post-media-grid">
            {post.media.map((item, i) => (
              item.type === 'video' ? (
                <video key={i} src={item.url} controls />
              ) : (
                <img key={i} src={item.url} alt={item.alt || 'Post media'} />
              )
            ))}
          </div>
        )}

        {/* Interactive Poll */}
        {poll && (
          <div className="poll-view">
            {poll.options.map((opt, idx) => {
              const total = poll.totalVotes || 0;
              const pct = total > 0 ? Math.round((opt.votesCount / total) * 100) : 0;
              return (
                <div key={idx} className="poll-option-vote" onClick={() => castVote(idx)}>
                  <div className="poll-progress-bar" style={{ width: `${pct}%` }} />
                  <div className="poll-option-content">
                    <span>{opt.text} {userVote === idx && '✓'}</span>
                    <span>{pct}%</span>
                  </div>
                </div>
              );
            })}
            <div className="poll-meta">
              {poll.totalVotes || 0} votes · {new Date() > new Date(poll.expiresAt) ? 'Final results' : 'Active poll'}
            </div>
          </div>
        )}

        {/* Quote Post Embed */}
        {post.quotePost && (
          <Link to={`/posts/${post.quotePost._id}`} className="quote-embed">
            <div className="quote-header">
              <span className="avatar small">
                {post.quotePost.author?.name?.[0]?.toUpperCase() || 'C'}
              </span>
              <b>{post.quotePost.author?.name}</b>
              <small>@{post.quotePost.author?.username}</small>
            </div>
            <p style={{ margin: '4px 0', fontSize: '14px' }}>{post.quotePost.content}</p>
          </Link>
        )}

        {/* Post Action Buttons */}
        <footer className="post-actions">
          <Link to={`/posts/${post._id}`} className="action-btn" title="Reply">
            <MessageCircle size={17} />
            <span>{post.replies?.length || 0}</span>
          </Link>

          <button
            className={`action-btn ${reposted ? 'reposted' : ''}`}
            onClick={toggleRepost}
            title={reposted ? 'Undo Repost' : 'Repost'}
          >
            <Repeat2 size={17} />
            <span>{repostCount}</span>
          </button>

          <button
            className={`action-btn ${liked ? 'liked' : ''}`}
            onClick={toggleLike}
            title={liked ? 'Unlike' : 'Like'}
          >
            <Heart size={17} fill={liked ? 'currentColor' : 'none'} />
            <span>{likeCount}</span>
          </button>

          <button className="action-btn" onClick={openAnalytics} title="Analytics">
            <BarChart2 size={17} />
            <span>{post.viewsCount || 0}</span>
          </button>

          <button
            className={`action-btn ${bookmarked ? 'bookmarked' : ''}`}
            onClick={toggleBookmark}
            title={bookmarked ? 'Remove Bookmark' : 'Bookmark'}
          >
            <Bookmark size={17} fill={bookmarked ? 'currentColor' : 'none'} />
          </button>

          <button className="action-btn" onClick={copyPostLink} title="Share">
            <Share size={17} />
          </button>
        </footer>

        {copied && <small style={{ color: 'var(--primary)', display: 'block', marginTop: '4px' }}>Link copied to clipboard!</small>}
        {error && <small style={{ color: 'var(--red)', display: 'block', marginTop: '4px' }}>{error}</small>}
      </div>

      {/* Analytics Modal */}
      {showAnalytics && (
        <div className="modal-overlay" onClick={() => setShowAnalytics(false)}>
          <div className="modal-window" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h2>Post Analytics</h2>
              <button className="modal-close" onClick={() => setShowAnalytics(false)}>×</button>
            </div>
            {analyticsData ? (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '16px' }}>
                <div style={{ padding: '16px', background: 'var(--bg-subtle)', borderRadius: '12px' }}>
                  <small style={{ color: 'var(--muted)', fontSize: '13px' }}>Impressions</small>
                  <b style={{ fontSize: '24px', display: 'block', marginTop: '4px' }}>{analyticsData.impressions}</b>
                </div>
                <div style={{ padding: '16px', background: 'var(--bg-subtle)', borderRadius: '12px' }}>
                  <small style={{ color: 'var(--muted)', fontSize: '13px' }}>Total Engagements</small>
                  <b style={{ fontSize: '24px', display: 'block', marginTop: '4px' }}>{analyticsData.totalEngagements}</b>
                </div>
                <div style={{ padding: '16px', background: 'var(--bg-subtle)', borderRadius: '12px' }}>
                  <small style={{ color: 'var(--muted)', fontSize: '13px' }}>Likes</small>
                  <b style={{ fontSize: '24px', display: 'block', marginTop: '4px' }}>{analyticsData.likes}</b>
                </div>
                <div style={{ padding: '16px', background: 'var(--bg-subtle)', borderRadius: '12px' }}>
                  <small style={{ color: 'var(--muted)', fontSize: '13px' }}>Reposts & Quotes</small>
                  <b style={{ fontSize: '24px', display: 'block', marginTop: '4px' }}>{analyticsData.reposts + analyticsData.quotes}</b>
                </div>
              </div>
            ) : (
              <p>Loading analytics…</p>
            )}
          </div>
        </div>
      )}
    </article>
  );
}
