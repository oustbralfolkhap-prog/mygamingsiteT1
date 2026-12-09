const mongoose = require('mongoose');
const { encrypt } = require('./../config/encryption');

const gameAccountSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  gameName: {
    type: String,
    required: true,
    enum: ['fire_kirin', 'orion_stars', 'juwa', 'juwa_2', 'game_vault',
           'vegas_sweep', 'panda_masters', 'golden_treasure', 'vblink',
           'milkyway', 'ultra_panda', 'egame', 'cash_machine', 'game_room',
           'dragon_fury', 'ultra_thunder', 'royal_treasure',
           'noble_777', 'mr_all_in_one', 'mafia_panda', 'lucky_stars', 'yolo_777', 'blue_dragon']
  },
  gameDisplayName: { type: String, required: true },
  username: { type: String, required: true },
  nickname: { type: String },
  // Encrypted at rest via this setter on every assignment (create, reset,
  // admin edit) — decrypt() must be called explicitly wherever this needs to
  // be shown back to the owning player; see routes/games.js and routes/admin.js.
  password: { type: String, required: true, set: encrypt },
  balance: { type: Number, default: 0 },
  externalId: { type: String },
  orionInternalId: { type: String },
  // 'freeplay' kept as a tolerated legacy value (never written going forward,
  // only 'bonus' is) so an existing doc the rename migration somehow missed
  // doesn't fail validation on its next save -- same pattern as SpinReward's
  // retained 'no_prize' legacy value.
  activeWalletSource: { type: String, enum: ['deposit', 'freeplay', 'bonus', null], default: null },
  lastChargedAmount: { type: Number, default: 0 },
  status: { type: String, enum: ['active', 'suspended', 'closed'], default: 'active' },
  totalWins: { type: Number, default: 0 },
  totalPlayTime: { type: Number, default: 0 }, // minutes
  notes: { type: String }
}, { timestamps: true });

// ─── Indexes ──────────────────────────────────────────────────────────────────
gameAccountSchema.index({ userId: 1, gameName: 1 }, { unique: true });
gameAccountSchema.index({ gameName: 1, username: 1 });

module.exports = mongoose.model('GameAccount', gameAccountSchema);
