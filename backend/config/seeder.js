const { GameCredential } = require('../models/index');

const DEFAULT_GAMES_CONFIG = [
  {
    gameName: 'fire_kirin',
    gameDisplayName: 'Fire Kirin',
    gameId: 'Fire Kirin',
    apiBaseUrl: 'https://firekirin.xyz:8888/',
    category: 'fish'
  },
  {
    gameName: 'orion_stars',
    gameDisplayName: 'Orion Stars',
    gameId: 'Sparrow2026',
    apiBaseUrl: 'https://orionstars.vip:8781',
    category: 'fish'
  },
  {
    gameName: 'panda_masters',
    gameDisplayName: 'Panda Masters',
    gameId: 'Panda Masters',
    apiBaseUrl: 'https://pandamaster.vip/Store.aspx',
    category: 'fish'
  },
  {
    gameName: 'golden_treasure',
    gameDisplayName: 'Golden Treasure',
    gameId: 'Golden Treasure',
    apiBaseUrl: 'https://agent.goldentreasure.mobi',
    category: 'slots'
  },
  {
    gameName: 'vblink',
    gameDisplayName: 'Vblink',
    gameId: 'Vblink',
    apiBaseUrl: 'https://gm.vblink777.club/#/login',
    category: 'table'
  },
  {
    gameName: 'milkyway',
    gameDisplayName: 'Milky Way',
    gameId: 'Milky Way',
    apiBaseUrl: 'https://milkywayapp.xyz:8781',
    category: 'fish'
  },
  {
    gameName: 'ultra_panda',
    gameDisplayName: 'Ultra Panda',
    gameId: 'Ultra Panda',
    apiBaseUrl: 'https://ht.ultrapanda.mobi/#/login',
    category: 'fish'
  },
  {
    gameName: 'egame',
    gameDisplayName: 'Egame',
    gameId: 'Egame',
    apiBaseUrl: 'https://pko.egame99.club/#/login',
    category: 'table'
  },
  {
    gameName: 'cash_machine',
    gameDisplayName: 'Cash Machine',
    gameId: 'Cash Machine',
    apiBaseUrl: 'https://agentserver.cashmachine777.com',
    category: 'slots'
  },
  {
    gameName: 'game_room',
    gameDisplayName: 'Game Room',
    gameId: 'Game Room',
    apiBaseUrl: 'https://agentserver1.gameroom777.com/admin/login',
    category: 'table'
  },
  {
    gameName: 'vegas_sweep',
    gameDisplayName: 'Vegas Sweep',
    gameId: '183111',
    apiBaseUrl: 'https://agent.lasvegassweeps.com/login',
    category: 'slots'
  },
  {
    gameName: 'game_vault',
    gameDisplayName: 'Game Vault',
    gameId: '136368',
    apiBaseUrl: 'https://agent.gamevault999.com',
    category: 'slots'
  },
  {
    gameName: 'juwa_2',
    gameDisplayName: 'Juwa 2.0',
    gameId: '2859',
    apiBaseUrl: 'https://agent.juwa2.com/',
    category: 'slots'
  },
  {
    gameName: 'juwa',
    gameDisplayName: 'Juwa',
    gameId: '88126',
    apiBaseUrl: 'https://ht.juwa777.com',
    category: 'slots'
  }
];

async function seedDefaultGameUrls() {
  console.log('🌱 Starting automatic game URL database seeder...');
  let createdCount = 0;
  let updatedCount = 0;

  try {
    for (const game of DEFAULT_GAMES_CONFIG) {
      // .lean() is required here, not just a perf nicety -- a hydrated
      // Mongoose document applies schema defaults to any missing path, so
      // existing.category would read as 'slots' (the default) even when
      // nothing was ever actually persisted, permanently masking real gaps
      // from the backfill check below.
      const existing = await GameCredential.findOne({ gameName: game.gameName }).lean();

      if (!existing) {
        // If the game doesn't exist, create it with default base URL, category, and placeholder credentials
        await GameCredential.create({
          gameName: game.gameName,
          gameDisplayName: game.gameDisplayName,
          gameId: game.gameId,
          apiBaseUrl: game.apiBaseUrl,
          category: game.category,
          loginUsername: 'placeholder_username',
          loginPassword: 'placeholder_password',
          status: 'inactive'
        });
        createdCount++;
      } else {
        // If the game exists but lacks a base URL or category (pre-dates
        // those fields), safely backfill only what's missing -- never
        // overwrite values an admin may have already customized.
        const fieldsToSet = {};
        if (!existing.apiBaseUrl || existing.apiBaseUrl.trim() === '') {
          fieldsToSet.apiBaseUrl = game.apiBaseUrl;
        }
        if (!existing.category) {
          fieldsToSet.category = game.category;
        }
        if (Object.keys(fieldsToSet).length > 0) {
          await GameCredential.updateOne({ _id: existing._id }, { $set: fieldsToSet });
          updatedCount++;
        }
      }
    }

    if (createdCount > 0 || updatedCount > 0) {
      console.log(`✅ Database auto-seeding completed: Created ${createdCount} new game entries, updated ${updatedCount} existing entries.`);
    } else {
      console.log('✅ Database is already fully seeded and configured.');
    }
  } catch (err) {
    console.error('❌ Error during automatic game URL seeding:', err);
  }
}

module.exports = { seedDefaultGameUrls };
