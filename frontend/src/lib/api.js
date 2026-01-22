import axios from 'axios';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API_BASE = `${BACKEND_URL}/api`;

// Create axios instance
const api = axios.create({
  baseURL: API_BASE,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add auth token to requests
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Handle auth errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// Auth API
export const authAPI = {
  login: (email, password) => api.post('/auth/login', { email, password }),
  faceLogin: (faceImage) => api.post('/auth/face-login', { face_image: faceImage }),
  register: (name, email, password, role = 'patient') => 
    api.post('/auth/register', { name, email, password, role }),
};

// Users API
export const usersAPI = {
  getAll: (role = null) => api.get('/users', { params: role ? { role } : {} }),
  getById: (id) => api.get(`/users/${id}`),
  create: (data) => api.post('/users', data),
  update: (id, data) => api.put(`/users/${id}`, data),
  delete: (id) => api.delete(`/users/${id}`),
  enrollFace: (id, faceImages) => api.post(`/users/${id}/enroll-face`, { face_images: faceImages }),
};

// Detections API
export const detectionsAPI = {
  getAll: (userId = null) => api.get('/detections', { params: userId ? { user_id: userId } : {} }),
  getById: (id) => api.get(`/detections/${id}`),
  create: (image, userId = 'demo-user') => api.post(`/detections?user_id=${userId}`, { image, source: 'upload' }),
};

// Dashboard API
export const dashboardAPI = {
  getStats: () => api.get('/dashboard/stats'),
};

export default api;
