import { createContext, useContext, useEffect, useState } from 'react';
import { api, setAccessToken, getAccessToken } from '../services/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    api('/auth/refresh', { method: 'POST' })
      .then((d) => {
        setAccessToken(d.accessToken);
        setUser(d.user);
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  const login = async (data) => {
    const d = await api('/auth/login', { method: 'POST', body: data });
    setAccessToken(d.accessToken);
    setUser(d.user);
    return d.user;
  };

  const register = async (data) => {
    const d = await api('/auth/register', { method: 'POST', body: data });
    setAccessToken(d.accessToken);
    setUser(d.user);
    return d.user;
  };

  const loginWithGoogle = async () => {
    const { signInWithGoogle } = await import('../firebase.js');
    const fbUser = await signInWithGoogle();
    const d = await api('/auth/firebase-login', {
      method: 'POST',
      body: {
        email: fbUser.email,
        name: fbUser.displayName,
        avatar: fbUser.photoURL,
        firebaseUid: fbUser.uid
      }
    });
    setAccessToken(d.accessToken);
    setUser(d.user);
    return d.user;
  };

  const logout = async () => {
    try {
      await api('/auth/logout', { method: 'POST' });
    } finally {
      setAccessToken(null);
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider value={{ user, ready, login, register, loginWithGoogle, logout, setUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
