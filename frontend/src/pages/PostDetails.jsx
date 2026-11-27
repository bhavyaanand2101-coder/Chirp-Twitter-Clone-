import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { api } from '../services/api.js';
import PostCard from '../components/PostCard.jsx';
import PostComposer from '../components/PostComposer.jsx';

export default function PostDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [post, setPost] = useState(null);
  const [ancestors, setAncestors] = useState([]);
  const [replies, setReplies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadThread = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api(`/posts/${id}/thread`);
      setAncestors(data.ancestors || []);
      setPost(data.current);
      setReplies(data.replies || []);
    } catch (err) {
      setError(err.message || 'Post could not be found');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadThread();
  }, [id]);

  if (loading) {
    return (
      <div className="boot">
        <span className="brand-icon">c</span>
        <p>Loading chirp conversation…</p>
      </div>
    );
  }

  if (error || !post) {
    return (
      <div className="empty">
        <h3>Chirp unavailable</h3>
        <p>{error || 'This conversation may have been deleted or is inaccessible.'}</p>
        <button className="btn btn-outline" onClick={() => navigate(-1)}>
          ← Go back
        </button>
      </div>
    );
  }

  return (
    <div className="post-detail-page">
      <div className="feed-header">
        <div className="feed-header-top" style={{ gap: '16px', justifyContent: 'flex-start' }}>
          <button
            className="btn btn-outline"
            style={{ padding: '6px', borderRadius: '9999px', border: 0 }}
            onClick={() => navigate(-1)}
          >
            <ArrowLeft size={20} />
          </button>
          <h1>Chirp</h1>
        </div>
      </div>

      {/* Ancestor Thread Chain */}
      {ancestors.map((ancestor) => (
        <PostCard key={ancestor._id} post={ancestor} />
      ))}

      {/* Main Focus Post */}
      <div style={{ background: '#fff' }}>
        <PostCard post={post} />
      </div>

      {/* Reply Composer */}
      <PostComposer
        placeholder="Post your reply"
        parentPost={post._id}
        onPostCreated={(replyPost) => setReplies((prev) => [...prev, replyPost])}
      />

      {/* Child Replies */}
      {replies.map((reply) => (
        <PostCard key={reply._id} post={reply} />
      ))}
    </div>
  );
}
