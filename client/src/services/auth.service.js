import axios from 'axios';

const API_URL = '/api/users/';

const register = (username, password, role) => {
  return axios.post(API_URL + 'register', {
    username,
    password,
    role,
  });
};

const login = async (username, password) => {
  const response = await axios.post(API_URL + 'login', {
    username,
    password,
  });
  if (response.data.token) {
    localStorage.setItem('user', JSON.stringify(response.data));
  }
  return response.data;
};

const logout = () => {
  localStorage.removeItem('user');
};

const getCurrentUser = () => {
  return JSON.parse(localStorage.getItem('user'));
};

const authHeader = () => {
  const user = getCurrentUser();

  if (user && user.token) {
    return { 'x-auth-token': user.token };
  } else {
    return {};
  }
};

export {
  register,
  login,
  logout,
  getCurrentUser,
  authHeader,
};
