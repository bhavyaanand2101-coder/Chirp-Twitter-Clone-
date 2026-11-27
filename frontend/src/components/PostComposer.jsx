import { useState, useRef } from 'react';
import { Image, BarChart2, Smile, X } from 'lucide-react';
import { api, uploadMedia } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function PostComposer({ onPostCreated, placeholder = "What is happening?!", parentPost = null, community = null }) {
  const { user } = useAuth();
  const [content, setContent] = useState('');
  const [media, setMedia] = useState([]);
  const [showPoll, setShowPoll] = useState(false);
  const [pollOptions, setPollOptions] = useState(['', '']);
  const [pollDuration, setPollDuration] = useState(24);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = useRef(null);

  const handleFileUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setBusy(true);
    setError('');

    try {
      for (const file of files.slice(0, 4 - media.length)) {
        const uploaded = await uploadMedia(file);
        setMedia((prev) => [...prev, { url: uploaded.url, type: uploaded.type, alt: file.name }]);
      }
    } catch (err) {
      setError(err.message || 'Failed to upload media');
    } finally {
      setBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const removeMedia = (index) => {
    setMedia((prev) => prev.filter((_, i) => i !== index));
  };

  const addPollOption = () => {
    if (pollOptions.length < 4) {
      setPollOptions((prev) => [...prev, '']);
    }
  };

  const updatePollOption = (index, value) => {
    setPollOptions((prev) => {
      const copy = [...prev];
      copy[index] = value;
      return copy;
    });
  };

  const removePollOption = (index) => {
    if (pollOptions.length > 2) {
      setPollOptions((prev) => prev.filter((_, i) => i !== index));
    }
  };

  const submitPost = async (e) => {
    e.preventDefault();
    if (!content.trim() && media.length === 0 && !showPoll) return;
    if (busy) return;

    setBusy(true);
    setError('');

    try {
      const payload = {
        content: content.trim(),
        media,
        parentPost,
        community
      };

      if (showPoll) {
        const validOptions = pollOptions.map((o) => o.trim()).filter(Boolean);
        if (validOptions.length < 2) {
          throw new Error('Poll must have at least 2 non-empty options');
        }
        payload.poll = {
          options: validOptions,
          durationHours: pollDuration
        };
      }

      const res = await api('/posts', {
        method: 'POST',
        body: payload
      });

      setContent('');
      setMedia([]);
      setShowPoll(false);
      setPollOptions(['', '']);
      if (onPostCreated) onPostCreated(res.post);
    } catch (err) {
      setError(err.message || 'Could not post chirp');
    } finally {
      setBusy(false);
    }
  };

  const charLeft = 280 - content.length;

  return (
    <form className="composer" onSubmit={submitPost}>
      <div className="avatar">
        {user?.avatar ? <img src={user.avatar} alt={user.name} /> : (user?.name?.[0]?.toUpperCase() || 'C')}
      </div>
      <div className="composer-body">
        <textarea
          id="composer-input"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          maxLength={280}
          placeholder={placeholder}
        />

        {error && <div className="error" style={{ marginBottom: '8px' }}>{error}</div>}

        {/* Media Preview Grid */}
        {media.length > 0 && (
          <div className="media-preview-container">
            {media.map((item, idx) => (
              <div key={idx} className="media-preview-item">
                {item.type === 'video' ? (
                  <video src={item.url} controls />
                ) : (
                  <img src={item.url} alt={item.alt} />
                )}
                <button type="button" className="media-remove-btn" onClick={() => removeMedia(idx)}>
                  <X size={16} />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Poll Builder */}
        {showPoll && (
          <div className="poll-builder">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontWeight: 700, fontSize: '13px' }}>Ask a poll</span>
              <button
                type="button"
                onClick={() => setShowPoll(false)}
                style={{ background: 'none', border: 0, color: 'var(--muted)', cursor: 'pointer' }}
              >
                <X size={16} />
              </button>
            </div>
            {pollOptions.map((opt, i) => (
              <div key={i} className="poll-option-row">
                <input
                  placeholder={`Choice ${i + 1}`}
                  value={opt}
                  maxLength={80}
                  onChange={(e) => updatePollOption(i, e.target.value)}
                />
                {pollOptions.length > 2 && (
                  <button type="button" onClick={() => removePollOption(i)} style={{ border: 0, background: 'none' }}>
                    <X size={14} />
                  </button>
                )}
              </div>
            ))}
            {pollOptions.length < 4 && (
              <button
                type="button"
                className="btn btn-outline"
                style={{ alignSelf: 'flex-start', padding: '4px 10px', fontSize: '12px' }}
                onClick={addPollOption}
              >
                + Add choice
              </button>
            )}
            <div className="poll-footer">
              <span>Poll duration:</span>
              <select
                value={pollDuration}
                onChange={(e) => setPollDuration(Number(e.target.value))}
                style={{ border: '1px solid var(--line-dark)', borderRadius: '6px', padding: '4px 8px' }}
              >
                <option value={1}>1 hour</option>
                <option value={6}>6 hours</option>
                <option value={24}>1 day</option>
                <option value={72}>3 days</option>
                <option value={168}>7 days</option>
              </select>
            </div>
          </div>
        )}

        {/* Toolbar */}
        <div className="composer-toolbar">
          <div className="composer-icons">
            <input
              type="file"
              ref={fileInputRef}
              style={{ display: 'none' }}
              accept="image/*,video/*"
              multiple
              onChange={handleFileUpload}
            />
            <button
              type="button"
              className="composer-icon-btn"
              title="Media"
              disabled={media.length >= 4 || busy}
              onClick={() => fileInputRef.current?.click()}
            >
              <Image size={18} />
            </button>
            <button
              type="button"
              className="composer-icon-btn"
              title="Poll"
              disabled={busy}
              onClick={() => setShowPoll(!showPoll)}
            >
              <BarChart2 size={18} />
            </button>
          </div>

          <div className="composer-meta">
            <span className={`char-count ${charLeft < 20 ? 'warn' : ''}`}>
              {charLeft}
            </span>
            <button
              type="submit"
              className="btn btn-accent"
              disabled={(!content.trim() && media.length === 0 && !showPoll) || busy}
            >
              {busy ? 'Posting…' : 'Post'}
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}
