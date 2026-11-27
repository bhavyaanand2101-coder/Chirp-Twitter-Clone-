import { createContext, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext.jsx';
import { getAccessToken, api } from '../services/api.js';

const NotificationContext = createContext(null);

export function NotificationProvider({ children }) {
  const { user } = useAuth();
  const [newPostCount, setNewPostCount] = useState(0);
  const [latestPost, setLatestPost] = useState(null);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [socket, setSocket] = useState(null);

  useEffect(() => {
    if (!user) {
      if (socket) socket.disconnect();
      return;
    }

    const rawApiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5500/api/v1';
    const socketUrl = rawApiUrl.replace(/\/api\/v1\/?$/, '');

    const socketInstance = io(socketUrl, {
      withCredentials: true,
      autoConnect: true,
      auth: { token: getAccessToken() },
      transports: ['websocket', 'polling']
    });

    socketInstance.on('connect', () => {
      socketInstance.emit('join:campus');
    });

    socketInstance.on('post:new', (post) => {
      if (String(post.author?._id) === String(user._id)) return;
      setLatestPost(post);
      setNewPostCount((prev) => prev + 1);
    });

    socketInstance.on('notification:new', () => {
      setUnreadNotifications((prev) => prev + 1);
    });

    socketInstance.on('message:new', () => {
      setUnreadMessages((prev) => prev + 1);
    });

    setSocket(socketInstance);

    // Initial unread fetch
    api('/notifications')
      .then((d) => setUnreadNotifications(d.unreadCount || 0))
      .catch(() => {});

    return () => {
      socketInstance.disconnect();
    };
  }, [user]);

  const clearNewPosts = () => {
    setNewPostCount(0);
    setLatestPost(null);
  };

  const clearUnreadNotifications = () => {
    setUnreadNotifications(0);
  };

  const clearUnreadMessages = () => {
    setUnreadMessages(0);
  };

  return (
    <NotificationContext.Provider
      value={{
        newPostCount,
        latestPost,
        clearNewPosts,
        unreadNotifications,
        clearUnreadNotifications,
        unreadMessages,
        clearUnreadMessages,
        socket
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export const useNotification = () => useContext(NotificationContext);
