import { Platform } from 'react-native';

// API client for Muta-Primer backend
// Defaults to the local Flask backend (http://127.0.0.1:5000) for local web development
const getDefaultBaseUrl = () => {
  if (process.env.EXPO_PUBLIC_API_URL) {
    return process.env.EXPO_PUBLIC_API_URL.replace(/\/+$/, '');
  }
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
      return 'http://127.0.0.1:5000';
    }
  }
  return 'http://127.0.0.1:5000';
};

let currentBaseUrl = getDefaultBaseUrl();
let activeUser = null;

export const setBaseUrl = (url) => {
  currentBaseUrl = url.replace(/\/+$/, '');
};

export const getBaseUrl = () => currentBaseUrl;


export const setActiveUser = (user) => {
  activeUser = user;
};

export const getActiveUser = () => activeUser;

export const apiRequest = async (endpoint, options = {}) => {
  const url = `${currentBaseUrl}${endpoint}`;
  const config = {
    method: options.method || 'GET',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(options.headers || {}),
    },
    ...(options.body ? { body: JSON.stringify(options.body) } : {}),
  };

  try {
    const response = await fetch(url, config);
    const contentType = response.headers.get('content-type');
    let data = null;

    if (contentType && contentType.includes('application/json')) {
      data = await response.json();
    } else {
      const text = await response.text();
      try {
        data = JSON.parse(text);
      } catch {
        data = { message: text };
      }
    }

    if (!response.ok) {
      const errorMsg = data?.error || data?.message || `HTTP error ${response.status}`;
      const err = new Error(errorMsg);
      err.status = response.status;
      err.data = data;
      throw err;
    }

    return data;
  } catch (error) {
    if (error.name === 'TypeError' && error.message.includes('fetch')) {
      throw new Error(`Unable to connect to backend at ${currentBaseUrl}. Please check network connection.`);
    }
    throw error;
  }
};
