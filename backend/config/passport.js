const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const User = require('../models/User');
const { sendWelcomeEmail } = require('./mail');
const { generateUniqueReferralCode, linkReferral, parseOAuthState } = require('./referral');
const { checkSignupLimit } = require('./deviceLimit');
const { AuditLog } = require('../models/index');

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
      // Not yet verified means this is a player who started an email/password
      // registration but never completed OTP verification -- i.e. they never
      // received the one-time signup spin (see routes/auth.js POST
      // /verify-otp). Google verifying their email here is the equivalent
      // "registration completed" moment for them, so grant it now. Safe to
      // run unconditionally on this branch (no double-grant risk): once
      // googleId is set below, every future Google login for this account
      // matches the `findOne({ googleId })` branch above instead, never
      // this one again. Staff/superadmin accounts pre-created by Staff
      // Management are always created with isEmailVerified: true already
      // (see routes/admin.js), so they never hit this grant.
      if (!user.isEmailVerified) {
        user.spinsAvailable = (user.spinsAvailable || 0) + 1;
      }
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

    // Same device/IP signup cap as routes/auth.js's /register -- see
    // config/deviceLimit.js. deviceId travels through the OAuth `state`
    // param (packed in by routes/auth.js's /google route) since this
    // strategy has no other way to see the original query string; req.ip is
    // the browser's own IP here too, since the callback hit is a redirect
    // the browser itself follows, not a server-to-server call.
    const { ref, deviceId } = parseOAuthState(req.query.state);
    const limitCheck = await checkSignupLimit({ deviceId: deviceId || undefined, ip: req.ip });
    if (limitCheck.blocked) {
      await AuditLog.create({
        action: 'SIGNUP_BLOCKED',
        entityType: 'User',
        ipAddress: req.ip,
        status: 'failure',
        metadata: {
          authProvider: 'google',
          attemptedEmail: email,
          attemptedName: profile.displayName,
          deviceId: deviceId || undefined,
          ip: req.ip,
          reason: limitCheck.byDevice && limitCheck.byIp ? 'both' : (limitCheck.byDevice ? 'device' : 'ip'),
          deviceCount: limitCheck.deviceCount,
          ipCount: limitCheck.ipCount
        }
      });
      return done(null, false, { message: 'signup_limit' });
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
      deviceId: deviceId || undefined,
      signupIp: req.ip,
      // One-time signup bonus -- Google accounts skip OTP entirely, so this
      // is the equivalent "registration completed" moment for them (see
      // routes/auth.js POST /verify-otp for the email/password path).
      spinsAvailable: 1
    });

    // If they arrived via someone else's referral link. Silently ignored if
    // the code doesn't match anyone.
    if (ref) await linkReferral(user._id, ref);

    // Send welcome email asynchronously in background
    sendWelcomeEmail(user.email, user.username);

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
