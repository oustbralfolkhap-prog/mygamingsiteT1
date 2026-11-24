// Single source of truth for the platform login-password policy, used by
// registration, password reset, profile password change, and admin-set
// passwords (both player and staff/superadmin) -- previously each route had
// its own ad-hoc "6+ characters" check, inconsistent with the stricter
// policy already enforced on game-vendor account passwords elsewhere.
const MIN_LENGTH = 8;

function validatePassword(password) {
  if (!password || typeof password !== 'string') {
    return 'Password is required.';
  }
  if (password.length < MIN_LENGTH) {
    return `Password must be at least ${MIN_LENGTH} characters long.`;
  }
  if (!/[a-zA-Z]/.test(password)) {
    return 'Password must contain at least one letter.';
  }
  if (!/[0-9]/.test(password)) {
    return 'Password must contain at least one number.';
  }
  if (!/[^A-Za-z0-9]/.test(password)) {
    return 'Password must contain at least one special character.';
  }
  return null;
}

module.exports = { validatePassword, MIN_LENGTH };
