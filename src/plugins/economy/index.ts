import type { Guild, GuildMember } from 'discord.js';
import type { GuildModulesConfig } from '../../db/schema.ts';
import {
  addMemberInventoryItem,
  adjustMemberMetrics,
  getMemberByDiscordOrName,
  listMemberInventory,
  recordEconomyTransaction,
} from '../../db/repository.ts';
import { createDefaultModulesConfig } from '../../server/defaults.ts';
import { checkBotCanManageRole } from '../core/permissions.ts';
import type { MeeTwoPlugin } from '../core/types.ts';

type EconomyConfig = GuildModulesConfig['economy'];

const DAILY_COOLDOWN_MS = 24 * 60 * 60 * 1000;
const WORK_COOLDOWN_MS = 60 * 60 * 1000;

export async function claimDailyReward(
  guildDbId: number,
  discordUserId: string,
  username: string,
  cfg: EconomyConfig
): Promise<{ ok: boolean; message: string; newBalance?: number }> {
  if (!cfg.enabled) {
    return { ok: false, message: 'Das Economy-Plugin ist auf diesem Server deaktiviert.' };
  }

  const existing = await getMemberByDiscordOrName(guildDbId, username, discordUserId);
  if (existing?.lastDailyAt) {
    const elapsed = Date.now() - new Date(existing.lastDailyAt).getTime();
    if (elapsed < DAILY_COOLDOWN_MS) {
      const remainingHrs = Math.ceil((DAILY_COOLDOWN_MS - elapsed) / (60 * 60 * 1000));
      return {
        ok: false,
        message: `Du hast deinen Daily-Bonus bereits abgeholt. Nächster Bonus in ca. **${remainingHrs} Std.**`,
      };
    }
  }

  const updated = await adjustMemberMetrics(guildDbId, username, {
    discordUserId,
    coins: cfg.dailyAmount,
    lastDailyAt: new Date(),
  });

  await recordEconomyTransaction({
    guildId: guildDbId,
    discordUserId,
    type: 'daily',
    amount: cfg.dailyAmount,
    balanceAfter: updated.coins,
    description: 'Täglicher Bonus abgeholt',
  });

  return {
    ok: true,
    newBalance: updated.coins,
    message: `${cfg.currencySymbol} **+${cfg.dailyAmount} ${cfg.currencyName}** erhalten! Neuer Kontostand: **${updated.coins} ${cfg.currencyName}**.`,
  };
}

export async function executeWorkReward(
  guildDbId: number,
  discordUserId: string,
  username: string,
  cfg: EconomyConfig
): Promise<{ ok: boolean; message: string; newBalance?: number }> {
  if (!cfg.enabled) {
    return { ok: false, message: 'Das Economy-Plugin ist auf diesem Server deaktiviert.' };
  }

  const existing = await getMemberByDiscordOrName(guildDbId, username, discordUserId);
  if (existing?.lastWorkAt) {
    const elapsed = Date.now() - new Date(existing.lastWorkAt).getTime();
    if (elapsed < WORK_COOLDOWN_MS) {
      const remainingMin = Math.ceil((WORK_COOLDOWN_MS - elapsed) / 60_000);
      return {
        ok: false,
        message: `Du ruhst dich noch aus. Du kannst in **${remainingMin} Min.** wieder arbeiten.`,
      };
    }
  }

  const min = Math.min(cfg.workMin, cfg.workMax);
  const max = Math.max(cfg.workMin, cfg.workMax);
  const earned = Math.floor(Math.random() * (max - min + 1)) + min;

  const updated = await adjustMemberMetrics(guildDbId, username, {
    discordUserId,
    coins: earned,
    lastWorkAt: new Date(),
  });

  await recordEconomyTransaction({
    guildId: guildDbId,
    discordUserId,
    type: 'work',
    amount: earned,
    balanceAfter: updated.coins,
    description: 'Arbeitsbelohnung erhalten',
  });

  return {
    ok: true,
    newBalance: updated.coins,
    message: `💼 Du hast **${earned} ${cfg.currencyName}** verdient! Kontostand: **${updated.coins} ${cfg.currencyName}**.`,
  };
}

export async function transferCurrency(
  guildDbId: number,
  sender: { id: string; username: string },
  recipient: { id: string; username: string },
  amount: number,
  cfg: EconomyConfig
): Promise<{ ok: boolean; message: string }> {
  if (!cfg.enabled) {
    return { ok: false, message: 'Das Economy-Plugin ist deaktiviert.' };
  }
  if (sender.id === recipient.id) {
    return { ok: false, message: 'Du kannst kein Geld an dich selbst überweisen.' };
  }
  const cleanAmount = Math.floor(amount);
  if (!Number.isFinite(cleanAmount) || cleanAmount <= 0) {
    return { ok: false, message: 'Bitte gib einen positiven Betrag an.' };
  }

  const senderRecord = await getMemberByDiscordOrName(guildDbId, sender.username, sender.id);
  const currentBalance = senderRecord?.coins ?? 0;
  if (currentBalance < cleanAmount) {
    return {
      ok: false,
      message: `Nicht genügend Guthaben. Du besitzt aktuell **${currentBalance} ${cfg.currencyName}**.`,
    };
  }

  const updatedSender = await adjustMemberMetrics(guildDbId, sender.username, {
    discordUserId: sender.id,
    coins: -cleanAmount,
  });
  const updatedRecipient = await adjustMemberMetrics(guildDbId, recipient.username, {
    discordUserId: recipient.id,
    coins: cleanAmount,
  });

  await recordEconomyTransaction({
    guildId: guildDbId,
    discordUserId: sender.id,
    type: 'transfer_out',
    amount: -cleanAmount,
    balanceAfter: updatedSender.coins,
    description: `Überweisung an ${recipient.username}`,
  });
  await recordEconomyTransaction({
    guildId: guildDbId,
    discordUserId: recipient.id,
    type: 'transfer_in',
    amount: cleanAmount,
    balanceAfter: updatedRecipient.coins,
    description: `Überweisung von ${sender.username}`,
  });

  return {
    ok: true,
    message: `${cfg.currencySymbol} **${cleanAmount} ${cfg.currencyName}** an **${recipient.username}** überwiesen. Dein neuer Kontostand: **${updatedSender.coins}**.`,
  };
}

export async function purchaseShopItem(params: {
  guild: Guild;
  guildDbId: number;
  member: GuildMember;
  itemQuery: string;
  cfg: EconomyConfig;
}): Promise<{ ok: boolean; message: string }> {
  if (!params.cfg.enabled) {
    return { ok: false, message: 'Der Shop ist deaktiviert.' };
  }
  const q = params.itemQuery.trim().toLowerCase();
  const item = params.cfg.shopItems.find(
    (s) => s.id.toLowerCase() === q || s.name.toLowerCase() === q || s.name.toLowerCase().includes(q)
  );
  if (!item) {
    return { ok: false, message: `Shop-Artikel „${params.itemQuery}“ wurde nicht gefunden.` };
  }

  const memberRow = await getMemberByDiscordOrName(params.guildDbId, params.member.user.username, params.member.id);
  const balance = memberRow?.coins ?? 0;
  if (balance < item.price) {
    return {
      ok: false,
      message: `Für **${item.name}** benötigst du **${item.price} ${params.cfg.currencyName}** (aktuell: ${balance}).`,
    };
  }

  const updated = await adjustMemberMetrics(params.guildDbId, params.member.user.username, {
    discordUserId: params.member.id,
    coins: -item.price,
  });

  await addMemberInventoryItem({
    guildId: params.guildDbId,
    discordUserId: params.member.id,
    itemId: item.id,
    itemName: item.name,
  });

  await recordEconomyTransaction({
    guildId: params.guildDbId,
    discordUserId: params.member.id,
    type: 'shop_buy',
    amount: -item.price,
    balanceAfter: updated.coins,
    description: `Shop-Kauf: ${item.name}`,
  });

  let roleInfo = '';
  if (item.roleGrant) {
    const role = params.guild.roles.cache.find((r) => r.name.toLowerCase() === item.roleGrant.toLowerCase());
    if (role) {
      const check = checkBotCanManageRole(params.guild.members.me, role.position);
      if (check.allowed) {
        await params.member.roles.add(role).catch(() => null);
        roleInfo = ` Rolle **@${role.name}** wurde zugewiesen!`;
      }
    }
  }

  return {
    ok: true,
    message: `🛍️ **${item.name}** für **${item.price} ${params.cfg.currencyName}** gekauft!${roleInfo} Restguthaben: **${updated.coins}**.`,
  };
}

export async function getMemberInventorySummary(guildDbId: number, discordUserId: string) {
  return listMemberInventory(guildDbId, discordUserId);
}

export const economyPlugin: MeeTwoPlugin<EconomyConfig> = {
  id: 'economy',
  name: 'Economy & Shop',
  description: 'Virtuelle Server-Währung, Daily-Bonus, Work, Überweisungen, Shop-Items, Inventar & Rollenbelohnungen.',
  category: 'engagement',
  icon: 'Coins',
  configVersion: 1,
  requiredBotPermissions: ['ViewChannel', 'SendMessages', 'EmbedLinks', 'ManageRoles'],

  getDefaultConfig() {
    return createDefaultModulesConfig().economy;
  },

  validateConfig(raw) {
    if (!raw || typeof raw !== 'object') {
      return { ok: false, errors: ['Economy-Konfiguration muss ein Objekt sein.'] };
    }
    const base = createDefaultModulesConfig().economy;
    const input = raw as Partial<EconomyConfig>;
    const workMin = Math.max(1, Math.min(100000, Number(input.workMin ?? base.workMin)));
    const workMax = Math.max(workMin, Math.min(100000, Number(input.workMax ?? base.workMax)));
    return {
      ok: true,
      data: {
        enabled: typeof input.enabled === 'boolean' ? input.enabled : base.enabled,
        currencyName:
          typeof input.currencyName === 'string' && input.currencyName.trim()
            ? input.currencyName.trim().slice(0, 32)
            : base.currencyName,
        currencySymbol:
          typeof input.currencySymbol === 'string' && input.currencySymbol.trim()
            ? input.currencySymbol.trim().slice(0, 8)
            : base.currencySymbol,
        dailyAmount: Math.max(1, Math.min(100000, Number(input.dailyAmount ?? base.dailyAmount))),
        workMin,
        workMax,
        robEnabled: typeof input.robEnabled === 'boolean' ? input.robEnabled : base.robEnabled,
        shopItems: Array.isArray(input.shopItems) ? input.shopItems.slice(0, 50) : base.shopItems,
      },
    };
  },

  isEnabled(modules) {
    return Boolean(modules.economy?.enabled);
  },
};
