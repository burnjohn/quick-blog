import axios from 'axios'
import { API_ENDPOINTS } from '../constants/apiEndpoints'

const axiosInstance = axios.create({
  baseURL: import.meta.env.VITE_BASE_URL,
  withCredentials: true
})

// Request interceptor to add auth token and set Content-Type
axiosInstance.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token')
    if (token) {
      config.headers.Authorization = `${token}`
    }
    
    // Only set Content-Type to application/json if not FormData
    // FormData needs the browser to set multipart/form-data with boundary
    if (!(config.data instanceof FormData)) {
      config.headers['Content-Type'] = 'application/json'
    }
    
    return config
  },
  (error) => {
    return Promise.reject(error)
  }
)

// Response interceptor for handling errors
axiosInstance.interceptors.response.use(
  (response) => response,
  (error) => {
    // A 401 from login means wrong credentials, not a lost session: Login shows the error
    if (error.response?.status === 401 && error.config?.url !== API_ENDPOINTS.ADMIN_LOGIN) {
      localStorage.removeItem('token')
      window.location.href = '/admin'
    }
    return Promise.reject(error)
  }
)

export default axiosInstance

