import axios from 'axios';

const MAIN_API_URL = 'https://api-vuaxoso.vipmarts.com/api';
const LOCAL_API_URL = 'http://localhost:5001/api';

const api = axios.create({
  // baseURL: 'https://api-vuaxoso.vipmarts.com/api',
  baseURL: 'https://api-vuaxoso.vipmarts.com/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('adminToken');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response) {
      if (error.response.status === 401) {
        localStorage.removeItem('adminToken');
        localStorage.removeItem('adminUser');
        window.location.href = '/login';
      } else if (error.response.status === 403 && error.response.data?.requirePasswordChange) {
        window.dispatchEvent(
          new CustomEvent('requirePasswordChange', {
            detail: error.response.data.message || 'Mật khẩu của bạn đã quá hạn. Vui lòng đổi mật khẩu để tiếp tục.',
          })
        );
      }
    }
    return Promise.reject(error);
  }
);

export default api;
