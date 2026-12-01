import { pluginRegistry } from './core/registry.ts';
import { moderationPlugin } from './moderation/index.ts';
import { automationPlugin } from './automation/index.ts';
import { welcomePlugin } from './welcome/index.ts';
import { levelingPlugin } from './leveling/index.ts';
import { reactionRolesPlugin } from './reaction-roles/index.ts';
import { customCommandsPlugin } from './custom-commands/index.ts';
import { giveawaysPlugin } from './giveaways/index.ts';
import { pollsPlugin } from './polls/index.ts';
import { economyPlugin } from './economy/index.ts';
import { ticketsPlugin } from './tickets/index.ts';
import { socialNotificationsPlugin } from './social-notifications/index.ts';
import { utilitiesPlugin } from './utilities/index.ts';
import { personalizationPlugin } from './personalization/index.ts';
import { musicPlugin } from './music/index.ts';
import { web3Plugin } from './web3/index.ts';
import { aiPlugin } from './ai/index.ts';

let registered = false;

/**
 * Registers all 16 MeeTwo plugins in deterministic execution order.
 * Auto-Moderation runs first on `messageCreate` so blocked messages do not grant XP.
 */
export function ensurePluginsRegistered(): void {
  if (registered) return;

  const allPlugins = [
    moderationPlugin,
    automationPlugin,
    welcomePlugin,
    levelingPlugin,
    reactionRolesPlugin,
    customCommandsPlugin,
    giveawaysPlugin,
    pollsPlugin,
    economyPlugin,
    ticketsPlugin,
    socialNotificationsPlugin,
    utilitiesPlugin,
    personalizationPlugin,
    musicPlugin,
    web3Plugin,
    aiPlugin,
  ];

  for (const plugin of allPlugins) {
    if (!pluginRegistry.getById(plugin.id)) {
      pluginRegistry.register(plugin);
    }
  }

  registered = true;
}

export { pluginRegistry };
