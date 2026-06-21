const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const User = require('../models/User');
const { sendWelcomeEmail } = require('./mail');

passport.use(new GoogleStrategy({
  clientID: process.env.GOOGLE_CLIENT_ID,
  clientSecret: process.env.GOOGLE_CLIENT_SECRET,
  callbackURL: process.env.GOOGLE_CALLBACK_URL
}, async (accessToken, refreshToken, profile, done) => {
  try {
    // Check if user already exists by googleId
    let user = await User.findOne({ googleId: profile.id });

    if (user) {
      // Update last login
      user.lastLogin = new Date();
      await user.save();
      return done(null, user);
    }

    // Check if user already exists by email (pre-created by superadmin)
    const email = profile.emails[0].value.toLowerCase();
    user = await User.findOne({ email });

    if (user) {
      // Bind Google account to pre-created user
      user.googleId = profile.id;
      user.authProvider = 'google';
      user.isEmailVerified = true;
      user.lastLogin = new Date();
      if (!user.avatar || user.avatar.startsWith('https://lh3.googleusercontent.com')) {
        user.avatar = profile.photos[0]?.value || '';
      }
      await user.save();
      return done(null, user);
    }

    // Create new customer
    user = await User.create({
      googleId: profile.id,
      name: profile.displayName,
      email: email,
      avatar: profile.photos[0]?.value || '',
      authProvider: 'google',
      isEmailVerified: true, // Google accounts are verified by default
      role: 'user',
      isNewUser: true
    });

    // Send welcome email asynchronously in background
    sendWelcomeEmail(user.email, user.name);

    return done(null, user);
  } catch (error) {
    return done(error, null);
  }
}));

passport.serializeUser((user, done) => {
  done(null, user.id);
});

passport.deserializeUser(async (id, done) => {
  try {
    const user = await User.findById(id);
    done(null, user);
  } catch (error) {
    done(error, null);
  }
});
