import { ChannelType, EmbedBuilder, type Client, type TextChannel } from 'discord.js';
import {
  closePollRecord,
  completeScheduledTask,
  createAuditLogEntry,
  drawGiveawayWinners,
  hasPostedNotification,
  listAllActiveGuilds,
  listDueGiveaways,
  listDuePolls,
  listDueScheduledTasks,
  listTodayBirthdays,
  markBirthdayCelebrated,
  recordPostedNotification,
} from '../../db/repository.ts';
import { checkSocialFeedItem } from '../social-notifications/index.ts';

let schedulerHandle: ReturnType<typeof setInterval> | null = null;
let runningTick = false;
const lastTimerRunMap = new Map<string, number>();
let lastSocialCheckMs = 0;

function findTextChannelByNameOrId(
  client: Client,
  discordGuildId: string,
  channelRef: string
): TextChannel | undefined {
  const guild = client.guilds.cache.get(discordGuildId);
  if (!guild) return undefined;
  const clean = channelRef.replace(/^#/, '').toLowerCase();
  return guild.channels.cache.find(
    (ch) =>
      ch.type === ChannelType.GuildText &&
      (ch.id === channelRef || ch.name.toLowerCase() === clean)
  ) as TextChannel | undefined;
}

async function processDueGiveaways(client: Client) {
  const due = await listDueGiveaways();
  for (const gw of due) {
    const result = await drawGiveawayWinners(gw.id);
    if (!result) continue;

    const ch = client.channels.cache.get(gw.channelId) as TextChannel | undefined;
    const winnersMention =
      result.winners.length > 0
        ? result.winners.map((uid) => `<@${uid}>`).join(', ')
        : 'Keine gültigen Teilnehmer';

    if (ch && ch.type === ChannelType.GuildText) {
      const embed = new EmbedBuilder()
        .setTitle(`🎉 Giveaway beendet: ${gw.prize}`)
        .setDescription(`**Gewinner:** ${winnersMention}\n**Teilnehmer:** ${result.entriesCount}`)
        .setColor(0x10b981)
        .setTimestamp();
      await ch.send({ content: result.winners.length > 0 ? `Herzlichen Glückwunsch ${winnersMention}!` : undefined, embeds: [embed] }).catch(() => {});
    }

    await createAuditLogEntry({
      guildId: gw.guildId,
      logType: 'giveaway',
      severity: 'info',
      action: 'GIVEAWAY_DRAWN',
      actorName: 'MeeTwo Scheduler',
      targetName: gw.prize,
      details: `Gewinnspiel beendet · ${result.entriesCount} Teilnehmer · Gewinner: ${winnersMention}`,
      postedToDiscord: Boolean(ch),
    });
  }
}

async function processDuePolls(client: Client) {
  const due = await listDuePolls();
  for (const p of due) {
    const closed = await closePollRecord(p.id);
    if (!closed) continue;
    const ch = client.channels.cache.get(p.channelId) as TextChannel | undefined;
    if (ch && ch.type === ChannelType.GuildText) {
      const lines = closed.poll.options
        .map((opt, idx) => {
          const count = closed.counts[idx] ?? 0;
          const pct = closed.totalVotes > 0 ? Math.round((count / closed.totalVotes) * 100) : 0;
          return `**${idx + 1}. ${opt}** — ${count} Stimmen (${pct}%)`;
        })
        .join('\n');
      const embed = new EmbedBuilder()
        .setTitle(`📊 Umfrage beendet: ${closed.poll.question}`)
        .setDescription(lines)
        .setColor(0x5865f2)
        .setFooter({ text: `Gesamtstimmen: ${closed.totalVotes} · MeeTwo` })
        .setTimestamp();
      await ch.send({ embeds: [embed] }).catch(() => {});
    }
  }
}

async function processScheduledTasks(client: Client) {
  const tasks = await listDueScheduledTasks();
  for (const task of tasks) {
    try {
      if (task.taskType === 'reminder') {
        const channelId = String(task.payload.channelId || '');
        const userId = String(task.payload.userId || '');
        const text = String(task.payload.text || '');
        const ch = client.channels.cache.get(channelId) as TextChannel | undefined;
        if (ch && ch.type === ChannelType.GuildText) {
          await ch.send(`⏰ Erinnerung für <@${userId}>: ${text}`).catch(() => {});
        }
      }
      await completeScheduledTask(task.id, 'done');
    } catch (err) {
      await completeScheduledTask(task.id, 'failed', err instanceof Error ? err.message : 'Task failed');
    }
  }
}

async function processBirthdaysAndTimers(client: Client) {
  const now = new Date();
  const activeGuilds = await listAllActiveGuilds();
  const guildMap = new Map(activeGuilds.map((g) => [g.id, g]));

  // 1. Birthdays
  const dueBirthdays = await listTodayBirthdays(now.getDate(), now.getMonth() + 1, now.getFullYear());
  for (const b of dueBirthdays) {
    const guildRecord = guildMap.get(b.guildId);
    if (!guildRecord?.modulesConfig.utilities.birthdaysEnabled) continue;
    const ch = findTextChannelByNameOrId(
      client,
      guildRecord.discordGuildId,
      guildRecord.modulesConfig.utilities.birthdaysChannel
    );
    if (ch) {
      await ch
        .send(`🎂 Alles Gute zum Geburtstag, <@${b.discordUserId}> (**${b.username}**)! 🎉`)
        .catch(() => {});
    }
    await markBirthdayCelebrated(b.id, now.getFullYear());
  }

  // 2. Recurring Guild Timers
  for (const g of activeGuilds) {
    for (const timer of g.modulesConfig.utilities.timers) {
      if (!timer.active || timer.intervalMinutes < 1 || !timer.message.trim()) continue;
      const key = `${g.id}:${timer.id}`;
      const last = lastTimerRunMap.get(key) ?? 0;
      if (Date.now() - last >= timer.intervalMinutes * 60_000) {
        const ch = findTextChannelByNameOrId(client, g.discordGuildId, timer.channelName);
        if (ch) {
          await ch.send(timer.message).catch(() => {});
        }
        lastTimerRunMap.set(key, Date.now());
      }
    }
  }

  // 3. Social Feeds (poll every 5 minutes)
  if (Date.now() - lastSocialCheckMs >= 5 * 60_000) {
    lastSocialCheckMs = Date.now();
    for (const g of activeGuilds) {
      if (!g.modulesConfig.socialAlerts.enabled) continue;
      for (const feed of g.modulesConfig.socialAlerts.feeds) {
        if (!feed.active || !feed.handle.trim()) continue;
        try {
          const item = await checkSocialFeedItem(feed.platform, feed.handle);
          if (!item) continue;
          const already = await hasPostedNotification(g.id, feed.platform, feed.handle, item.id);
          if (already) continue;

          const ch = findTextChannelByNameOrId(client, g.discordGuildId, feed.channelName);
          if (ch) {
            const text = (feed.message || 'Neuer Beitrag von {handle}: {title}')
              .replaceAll('{handle}', feed.handle)
              .replaceAll('{title}', item.title)
              .replaceAll('{url}', item.url);
            const embed = new EmbedBuilder()
              .setTitle(item.title.slice(0, 256))
              .setURL(item.url)
              .setDescription(text.slice(0, 2000))
              .setColor(0x5865f2)
              .setFooter({ text: `MeeTwo Social Alert · ${feed.platform.toUpperCase()}` })
              .setTimestamp();
            await ch.send({ embeds: [embed] }).catch(() => {});
            await recordPostedNotification(g.id, feed.platform, feed.handle, item.id);
          }
        } catch (err) {
          console.warn(`[Scheduler] Social feed error (${feed.platform}/${feed.handle}):`, err);
        }
      }
    }
  }
}

export function startBackgroundScheduler(getClient: () => Client | null): void {
  if (schedulerHandle) return;
  schedulerHandle = setInterval(async () => {
    const client = getClient();
    if (!client || !client.isReady() || runningTick) return;
    runningTick = true;
    try {
      await processDueGiveaways(client);
      await processDuePolls(client);
      await processScheduledTasks(client);
      await processBirthdaysAndTimers(client);
    } catch (error) {
      console.error('[Scheduler] Background tick error:', error);
    } finally {
      runningTick = false;
    }
  }, 30_000);
}

export function stopBackgroundScheduler(): void {
  if (schedulerHandle) {
    clearInterval(schedulerHandle);
    schedulerHandle = null;
  }
}
