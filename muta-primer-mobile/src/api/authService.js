import { apiRequest, setActiveUser, getActiveUser } from './client';

export const authService = {
  signup: async ({ name, email, password, confirmPassword, organization = '', role = 'Research Scientist' }) => {
    return apiRequest('/signup', {
      method: 'POST',
      body: {
        name,
        email,
        password,
        confirm_password: confirmPassword,
        organization,
        role,
      },
    });
  },

  login: async (email, password) => {
    const data = await apiRequest('/login', {
      method: 'POST',
      body: { email, password },
    });
    if (data.user) {
      setActiveUser(data.user);
    }
    return data;
  },

  googleLogin: async (credential) => {
    const data = await apiRequest('/auth/google', {
      method: 'POST',
      body: { credential, id_token: credential },
    });
    if (data.user) {
      setActiveUser(data.user);
    }
    return data;
  },

  getCurrentUser: async () => {
    try {
      const user = await apiRequest('/get_current_user');
      setActiveUser(user);
      return user;
    } catch {
      return getActiveUser();
    }
  },

  setActiveUser: (user) => {
    setActiveUser(user);
  },

  logout: async (email) => {
    try {
      const active = getActiveUser();
      const targetEmail = email || active?.email;
      if (targetEmail) {
        await apiRequest('/logout', {
          method: 'POST',
          body: { email: targetEmail },
        });
      }
    } finally {
      setActiveUser(null);
    }
  },

  getProfile: async (userId) => {
    return apiRequest(`/profile/${userId}`);
  },

  updateProfile: async (userId, { name, organization, role }) => {
    return apiRequest(`/profile/${userId}`, {
      method: 'PUT',
      body: { name, organization, role },
    });
  },
};
