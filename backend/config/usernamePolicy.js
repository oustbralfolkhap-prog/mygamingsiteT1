// Single source of truth for username format, used by both registration and
// the profile page's one-time username set (see routes/auth.js, routes/users.js).
const MIN_LENGTH = 3;
const MAX_LENGTH = 20;

function validateUsername(username) {
  if (!username || !username.trim()) {
    return 'Username is required.';
  }
  const trimmed = username.trim();
  if (trimmed.length < MIN_LENGTH) {
    return `Username must be at least ${MIN_LENGTH} characters long.`;
  }
  if (trimmed.length > MAX_LENGTH) {
    return `Username must be at most ${MAX_LENGTH} characters long.`;
  }
  if (!/^[a-zA-Z0-9]+$/.test(trimmed)) {
    return 'Username can only contain letters and numbers.';
  }
  return null;
}

module.exports = { validateUsername, MIN_LENGTH, MAX_LENGTH };
