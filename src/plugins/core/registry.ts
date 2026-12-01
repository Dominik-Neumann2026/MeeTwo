import type { MeeTwoDiscordEvent, MeeTwoPlugin, PluginGuildContext } from './types.ts';

export class PluginRegistry {
  private readonly plugins = new Map<string, MeeTwoPlugin>();
  private initialized = false;

  register(plugin: MeeTwoPlugin): void {
    if (this.plugins.has(plugin.id)) {
      throw new Error(`Plugin "${plugin.id}" is already registered.`);
    }
    this.plugins.set(plugin.id, plugin);
  }

  getById(pluginId: string): MeeTwoPlugin | undefined {
    return this.plugins.get(pluginId);
  }

  getAll(): MeeTwoPlugin[] {
    return Array.from(this.plugins.values());
  }

  getDescriptors() {
    return this.getAll().map((p) => ({
      id: p.id,
      name: p.name,
      description: p.description,
      category: p.category,
      icon: p.icon,
      configVersion: p.configVersion,
      requiredBotPermissions: p.requiredBotPermissions,
    }));
  }

  async initializeAll(): Promise<void> {
    if (this.initialized) return;
    for (const plugin of this.plugins.values()) {
      if (plugin.initialize) {
        await plugin.initialize();
      }
    }
    this.initialized = true;
  }

  /**
   * Dispatches a Discord event to all enabled plugins for the guild.
   * If a plugin (e.g. Auto-Mod) returns `true`, further message processing stops cleanly.
   */
  async dispatchEvent(event: MeeTwoDiscordEvent, ctx: PluginGuildContext): Promise<boolean> {
    for (const plugin of this.plugins.values()) {
      if (!plugin.handleDiscordEvent) continue;
      if (!plugin.isEnabled(ctx.guildRecord.modulesConfig)) continue;
      try {
        const stopPropagation = await plugin.handleDiscordEvent(event, ctx);
        if (stopPropagation === true) {
          return true;
        }
      } catch (error) {
        console.error(`[Plugin:${plugin.id}] Error handling ${event.type}:`, error);
      }
    }
    return false;
  }

  async shutdownAll(): Promise<void> {
    for (const plugin of this.plugins.values()) {
      if (plugin.shutdown) {
        try {
          await plugin.shutdown();
        } catch (error) {
          console.error(`[Plugin:${plugin.id}] Shutdown warning:`, error);
        }
      }
    }
    this.initialized = false;
  }
}

export const pluginRegistry = new PluginRegistry();
