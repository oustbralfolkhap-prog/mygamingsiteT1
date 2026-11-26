const crypto = require('crypto');

// Encrypts customer-sensitive fields at rest (currently: GameAccount.password,
// each player's password for their external game-vendor account) so a raw
// database dump/backup leak doesn't hand over every customer's credentials in
// plaintext. This is reversible encryption, not hashing — the app needs to be
// able to show the real password back to the owning player.
const ALGORITHM = 'aes-256-gcm';
const PREFIX = 'enc:v1:';

function getKey() {
  const keyHex = process.env.GAME_ACCOUNT_ENCRYPTION_KEY;
  if (!keyHex || keyHex.length !== 64) {
    throw new Error('GAME_ACCOUNT_ENCRYPTION_KEY must be set to a 64-character hex string (32 bytes) in the environment.');
  }
  return Buffer.from(keyHex, 'hex');
}

function encrypt(plaintext) {
  if (plaintext === undefined || plaintext === null || plaintext === '') return plaintext;
  if (typeof plaintext === 'string' && plaintext.startsWith(PREFIX)) return plaintext; // already encrypted
  const key = getKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(String(plaintext), 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return PREFIX + Buffer.concat([iv, authTag, encrypted]).toString('base64');
}

// Decrypts a value produced by encrypt(). Values that don't carry our prefix
// are treated as legacy pre-encryption plaintext and returned unchanged, so
// this is safe to call on both old and new records without a hard migration.
// Unwraps repeatedly in case a record was ever accidentally double-encrypted
// (e.g. a stale caller re-saving an already-encrypted value) -- that bug
// shouldn't be able to permanently surface ciphertext to a user again.
function decrypt(value) {
  let result = value;
  while (typeof result === 'string' && result.startsWith(PREFIX)) {
    const key = getKey();
    const raw = Buffer.from(result.slice(PREFIX.length), 'base64');
    const iv = raw.subarray(0, 12);
    const authTag = raw.subarray(12, 28);
    const ciphertext = raw.subarray(28);
    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    result = decrypted.toString('utf8');
  }
  return result;
}

function isEncrypted(value) {
  return typeof value === 'string' && value.startsWith(PREFIX);
}

module.exports = { encrypt, decrypt, isEncrypted };
