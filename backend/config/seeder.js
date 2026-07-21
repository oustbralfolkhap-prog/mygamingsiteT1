const { GameCredential } = require('../models/index');

const DEFAULT_GAMES_CONFIG = [
  {
    gameName: 'fire_kirin',
    gameDisplayName: 'Fire Kirin',
    gameId: 'Fire Kirin',
    apiBaseUrl: 'https://firekirin.xyz:8888/'
  },
  {
    gameName: 'orion_stars',
    gameDisplayName: 'Orion Stars',
    gameId: 'Sparrow2026',
    apiBaseUrl: 'https://orionstars.vip:8781'
  },
  {
    gameName: 'panda_masters',
    gameDisplayName: 'Panda Masters',
    gameId: 'Panda Masters',
    apiBaseUrl: 'https://pandamaster.vip/Store.aspx'
  },
  {
    gameName: 'golden_treasure',
    gameDisplayName: 'Golden Treasure',
    gameId: 'Golden Treasure',
    apiBaseUrl: 'https://agent.goldentreasure.mobi'
  },
  {
    gameName: 'vblink',
    gameDisplayName: 'Vblink',
    gameId: 'Vblink',
    apiBaseUrl: 'https://gm.vblink777.club/#/login'
  },
  {
    gameName: 'milkyway',
    gameDisplayName: 'Milky Way',
    gameId: 'Milky Way',
    apiBaseUrl: 'https://milkywayapp.xyz:8781'
  },
  {
    gameName: 'ultra_panda',
    gameDisplayName: 'Ultra Panda',
    gameId: 'Ultra Panda',
    apiBaseUrl: 'https://ht.ultrapanda.mobi/#/login'
  },
  {
    gameName: 'egame',
    gameDisplayName: 'Egame',
    gameId: 'Egame',
    apiBaseUrl: 'https://pko.egame99.club/#/login'
  },
  {
    gameName: 'cash_machine',
    gameDisplayName: 'Cash Machine',
    gameId: 'Cash Machine',
    apiBaseUrl: 'https://agentserver.cashmachine777.com'
  },
  {
    gameName: 'game_room',
    gameDisplayName: 'Game Room',
    gameId: 'Game Room',
    apiBaseUrl: 'https://agentserver1.gameroom777.com/admin/login'
  },
  {
    gameName: 'vegas_sweep',
    gameDisplayName: 'Vegas Sweep',
    gameId: '183111',
    apiBaseUrl: 'https://agent.lasvegassweeps.com/login'
  },
  {
    gameName: 'game_vault',
    gameDisplayName: 'Game Vault',
    gameId: '136368',
    apiBaseUrl: 'https://agent.gamevault999.com'
  },
  {
    gameName: 'juwa_2',
    gameDisplayName: 'Juwa 2.0',
    gameId: '2859',
    apiBaseUrl: 'https://agent.juwa2.com/'
  },
  {
    gameName: 'juwa',
    gameDisplayName: 'Juwa',
    gameId: '88126',
    apiBaseUrl: 'https://ht.juwa777.com'
  }
];

async function seedDefaultGameUrls() {
  console.log('🌱 Starting automatic game URL database seeder...');
  let createdCount = 0;
  let updatedCount = 0;

  try {
    for (const game of DEFAULT_GAMES_CONFIG) {
      const existing = await GameCredential.findOne({ gameName: game.gameName });

      if (!existing) {
        // If the game doesn't exist, create it with default base URL and placeholder credentials
        await GameCredential.create({
          gameName: game.gameName,
          gameDisplayName: game.gameDisplayName,
          gameId: game.gameId,
          apiBaseUrl: game.apiBaseUrl,
          loginUsername: 'placeholder_username',
          loginPassword: 'placeholder_password',
          status: 'inactive'
        });
        createdCount++;
      } else if (!existing.apiBaseUrl || existing.apiBaseUrl.trim() === '') {
        // If the game exists but lacks a base URL, safely populate only the default base URL
        existing.apiBaseUrl = game.apiBaseUrl;
        await existing.save();
        updatedCount++;
      }
    }

    if (createdCount > 0 || updatedCount > 0) {
      console.log(`✅ Database auto-seeding completed: Created ${createdCount} new game entries, updated ${updatedCount} base URLs.`);
    } else {
      console.log('✅ Database is already fully seeded and configured.');
    }
  } catch (err) {
    console.error('❌ Error during automatic game URL seeding:', err);
  }
}

module.exports = { seedDefaultGameUrls };
