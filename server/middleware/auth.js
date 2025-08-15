const jwt = require('jsonwebtoken');
require('dotenv').config();

function auth(req, res, next) {
  // Get token from header
  const token = req.header('x-auth-token');

  // Check if not token
  if (!token) {
    return res.status(401).json({ msg: 'No token, authorization denied' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded.user;
    next();
  } catch (err) {
    res.status(401).json({ msg: 'Token is not valid' });
  }
}

function authorize(roles = []) {
  // roles param can be a single role string (e.g., 'Admin')
  // or an array of roles (e.g., ['Admin', 'Production Staff'])
  if (typeof roles === 'string') {
    roles = [roles];
  }

  return [
    // authenticate user
    auth,
    // authorize based on user role
    (req, res, next) => {
      if (roles.length && !roles.includes(req.user.role)) {
        // user's role is not authorized
        return res.status(403).json({ msg: 'Forbidden' });
      }
      next();
    }
  ];
}

module.exports = {
  auth,
  authorize,
};
