import { createContext, useContext, useState, useCallback } from 'react';
import { api } from '../services/api.js';

const PostContext = createContext(null);

export function PostProvider({ children }) {
  const [activePosts, setActivePosts] = useState([]);

  const togglePostLike = useCallback(async (postId, isLiked) => {
    const method = isLiked ? 'DELETE' : 'POST';
    const data = await api(`/posts/${postId}/like`, { method });
    return data;
  }, []);

  const createNewPost = useCallback(async (content) => {
    const data = await api('/posts', {
      method: 'POST',
      body: { content }
    });
    return data.post;
  }, []);

  const deleteExistingPost = useCallback(async (postId) => {
    await api(`/posts/${postId}`, { method: 'DELETE' });
    setActivePosts((prev) => prev.filter((p) => p._id !== postId));
  }, []);

  return (
    <PostContext.Provider
      value={{
        activePosts,
        setActivePosts,
        togglePostLike,
        createNewPost,
        deleteExistingPost
      }}
    >
      {children}
    </PostContext.Provider>
  );
}

export const usePosts = () => useContext(PostContext);
