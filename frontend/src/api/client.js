import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE || 'http://localhost:4300/api',
  timeout: 15000, // tránh treo vô hạn khi backend không phản hồi
});

// Gắn token vào mọi request nếu có
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Token hết hạn / không hợp lệ: dọn token và đưa về trang đăng nhập.
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('token');
      if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/dang-nhap')) {
        window.location.assign('/dang-nhap');
      }
    }
    return Promise.reject(err);
  }
);

export default api;
