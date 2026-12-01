import type { GuildModulesConfig } from '../../db/schema.ts';
import { createDefaultModulesConfig } from '../../server/defaults.ts';
import type { MeeTwoPlugin } from '../core/types.ts';

type Web3Config = GuildModulesConfig['web3'];

export const web3Plugin: MeeTwoPlugin<Web3Config> = {
  id: 'web3',
  name: 'Web3, Krypto & NFT',
  description: 'Krypto-Preis-Ticker, NFT-Collection-Alerts & Token-Gated-Rollen (100% kostenlos).',
  category: 'optional',
  icon: 'Globe',
  configVersion: 1,
  requiredBotPermissions: ['ViewChannel', 'SendMessages', 'EmbedLinks', 'ManageRoles'],

  getDefaultConfig() {
    return createDefaultModulesConfig().web3;
  },

  validateConfig(raw) {
    if (!raw || typeof raw !== 'object') {
      return { ok: false, errors: ['Web3-Konfiguration muss ein Objekt sein.'] };
    }
    const base = createDefaultModulesConfig().web3;
    const input = raw as Partial<Web3Config>;
    return {
      ok: true,
      data: {
        enabled: typeof input.enabled === 'boolean' ? input.enabled : base.enabled,
        cryptoTickers: Array.isArray(input.cryptoTickers) ? input.cryptoTickers.slice(0, 25) : base.cryptoTickers,
        nftAlerts: Array.isArray(input.nftAlerts) ? input.nftAlerts.slice(0, 25) : base.nftAlerts,
        tokenGates: Array.isArray(input.tokenGates) ? input.tokenGates.slice(0, 25) : base.tokenGates,
      },
    };
  },

  isEnabled(modules) {
    return Boolean(modules.web3?.enabled);
  },
};
