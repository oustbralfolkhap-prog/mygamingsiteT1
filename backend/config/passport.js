const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const User = require('../models/User');
const { sendWelcomeEmail } = require('./mail');
const { generateUniqueReferralCode, linkReferral, parseOAuthState } = require('./referral');
const { isSignupBlockedForIp } = require('./ipSignupGuard');
const { resolveClientIp } = require('./resolveClientIp');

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
  callbackURL: process.env.GOOGLE_CALLBACK_URL,
  passReqToCallback: true
}, async (req, accessToken, refreshToken, profile, done) => {
  try {
    const clientIp = resolveClientIp(req);

    // Check if user already exists by googleId
    let user = await User.findOne({ googleId: profile.id });

    if (user) {
      // Update last login
      user.lastLogin = new Date();
      user.lastIp = clientIp;
      user.lastSeenAt = new Date();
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
      user.lastIp = clientIp;
      user.lastSeenAt = new Date();
      if (!user.avatar || user.avatar.startsWith('https://lh3.googleusercontent.com')) {
        user.avatar = profile.photos[0]?.value || '';
      }
      if (!user.username) {
        user.username = await generateUniqueUsername(profile.displayName, email);
      }
      await user.save();
      return done(null, user);
    }

    // Admin-configurable cap on how many accounts may be registered from the
    // same IP (see config/ipSignupGuard.js) -- Google signups skip OTP and
    // get their signup spin immediately on creation below, making this the
    // MORE exploitable of the two signup paths, not less; must be enforced
    // here too or the email/password path's equivalent check is trivially
    // bypassed by just using Google instead. Surfaces as the same generic
    // "auth_failed" redirect passport already uses for any other rejected
    // login/signup on this route.
    if (await isSignupBlockedForIp(clientIp)) {
      return done(null, false);
    }

    // Create new customer
    const generatedUsername = await generateUniqueUsername(profile.displayName, email);
    const ownReferralCode = await generateUniqueReferralCode();
    user = await User.create({
      googleId: profile.id,
      name: profile.displayName,
      username: generatedUsername,
      email: email,
      avatar: profile.photos[0]?.value || '',
      authProvider: 'google',
      isEmailVerified: true, // Google accounts are verified by default
      role: 'user',
      isNewUser: true,
      referralCode: ownReferralCode,
      // One-time signup bonus -- Google accounts skip OTP entirely, so this
      // is the equivalent "registration completed" moment for them (see
      // routes/auth.js POST /verify-otp for the email/password path).
      spinsAvailable: 1,
      signupIp: clientIp,
      lastIp: clientIp,
      lastSeenAt: new Date()
    });

    // If they arrived via someone else's referral link -- see routes/auth.js's
    // /google route, which packs it into the OAuth `state` param since this
    // strategy has no other way to see the original query string. Silently
    // ignored if the code doesn't match anyone.
    const { ref } = parseOAuthState(req.query.state);
    if (ref) await linkReferral(user._id, ref);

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
