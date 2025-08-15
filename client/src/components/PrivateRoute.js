import React from 'react';
import { Navigate } from 'react-router-dom';
import { getCurrentUser } from '../services/auth.service';

const PrivateRoute = ({ children }) => {
  const currentUser = getCurrentUser();

  if (!currentUser) {
    // not logged in so redirect to login page with the return url
    return <Navigate to="/login" />;
  }

  // authorized so return component
  return children;
};

export default PrivateRoute;
