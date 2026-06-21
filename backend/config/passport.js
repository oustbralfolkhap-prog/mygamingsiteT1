const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const User = require('../models/User');
const { sendWelcomeEmail } = require('./mail');

async function generateUniqueUsername(displayName, email) {
  let base = '';
  if (displayName) {
    base = displayName.toLowerCase().replace(/[^a-z0-9]/g, '');
  } else if (email) {
    base = email.split('@')[0].toLowerCase().replace(/[^a-z0-9]/g, '');
  }
  
  if (!base || base.length < 3) {
    base = 'player';
  }

  base = base.slice(0, 15);

  let username = base;
  let exists = true;
  let counter = 0;

  while (exists) {
    if (counter > 0) {
      username = `${base}${Math.floor(1000 + Math.random() * 9000)}`;
    }
    const user = await User.findOne({ username });
    if (!user) {
      exists = false;
    }
    counter++;
    if (counter > 20) {
      username = `player_${Date.now().toString().slice(-6)}`;
      break;
    }
  }

  return username;
}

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
      if (!user.username) {
        user.username = await generateUniqueUsername(profile.displayName, email);
      }
      await user.save();
      return done(null, user);
    }

    // Create new customer
    const generatedUsername = await generateUniqueUsername(profile.displayName, email);
    user = await User.create({
      googleId: profile.id,
      name: profile.displayName,
      username: generatedUsername,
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
