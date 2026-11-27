const API = import.meta.env.VITE_API_URL || 'http://localhost:5500/api/v1';
let accessToken = null;

export const setAccessToken = (t) => {
  accessToken = t;
};

export const getAccessToken = () => accessToken;

export async function api(path, options = {}) {
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;

  const getHeaders = () => {
    const headers = { ...options.headers };
    if (!isFormData && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }
    if (accessToken) {
      headers['Authorization'] = `Bearer ${accessToken}`;
    }
    return headers;
  };

  const getBody = () => {
    if (!options.body) return undefined;
    if (isFormData || typeof options.body === 'string') return options.body;
    return JSON.stringify(options.body);
  };

  const send = () =>
    fetch(`${API}${path}`, {
      ...options,
      credentials: 'include',
      headers: getHeaders(),
      body: getBody()
    });

  let response = await send();

  if (response.status === 401 && path !== '/auth/refresh' && path !== '/auth/login') {
    const refreshed = await fetch(`${API}/auth/refresh`, {
      method: 'POST',
      credentials: 'include'
    });
    if (refreshed.ok) {
      const payload = await refreshed.json();
      setAccessToken(payload.data.accessToken);
      response = await send();
    }
  }

  if (response.status === 204) return null;

  const payload = await response.json().catch(() => ({ message: 'Unexpected server response' }));
  if (!response.ok) {
    throw new Error(payload.message || 'Request failed');
  }

  return payload.data;
}

export async function uploadMedia(file) {
  try {
    const { uploadToFirebaseStorage } = await import('../firebase.js');
    const downloadUrl = await uploadToFirebaseStorage(file, 'posts');
    const isVideo = file.type?.startsWith('video/') || /\.(mp4|webm|mov)$/i.test(file.name);
    return {
      url: downloadUrl,
      type: isVideo ? 'video' : 'image'
    };
  } catch (e) {
    // Graceful fallback to backend media storage if Firebase storage rules or connection fails
    const formData = new FormData();
    formData.append('file', file);
    const data = await api('/media/upload', {
      method: 'POST',
      body: formData
    });
    return data;
  }
}
