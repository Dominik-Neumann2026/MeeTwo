import test from 'node:test';
import assert from 'node:assert/strict';
import { ensurePluginsRegistered, pluginRegistry } from '../src/plugins/index.ts';
import { evaluateAutoModMessage, clearSpamTracker } from '../src/plugins/moderation/index.ts';
import { matchesAutomationCondition } from '../src/plugins/automation/index.ts';
import { validateExternalFeedUrl } from '../src/plugins/social-notifications/index.ts';
import { checkCommandCooldown } from '../src/plugins/custom-commands/index.ts';
import { createDefaultModulesConfig } from '../src/server/defaults.ts';

ensurePluginsRegistered();

test('PluginRegistry registers all 16 MeeTwo plugins with valid defaults and validators', () => {
  const all = pluginRegistry.getAll();
  assert.equal(all.length, 16);

  for (const plugin of all) {
    assert.ok(plugin.id.length > 0);
    assert.ok(plugin.name.length > 0);
    const def = plugin.getDefaultConfig();
    const res = plugin.validateConfig(def);
    assert.equal(res.ok, true, `Default config for ${plugin.id} should pass validation`);
  }
});

test('Auto-Mod detects Bad Words, Invites, Caps, Mass Mentions, Emoji Spam, Spoiler Spam & Sliding-Window Spam', () => {
  clearSpamTracker();
  const base = createDefaultModulesConfig().automod;
  const cfg = {
    ...base,
    enabled: true,
    antiSpam: true,
    antiSpamMaxMessages: 3,
    antiSpamWindowSeconds: 5,
    badWords: true,
    badWordsList: ['scamlink'],
    blockInvites: true,
    antiCaps: true,
    massMentions: true,
    maxMentions: 3,
    antiEmojiSpam: true,
    maxEmojis: 5,
    antiSpoilerSpam: true,
  };

  assert.equal(
    evaluateAutoModMessage(cfg, { guildKey: 'g1', userId: 'u1', content: 'Click scamlink now', mentionCount: 0 }).violated,
    true
  );
  assert.equal(
    evaluateAutoModMessage(cfg, { guildKey: 'g1', userId: 'u2', content: 'Join discord.gg/abc123', mentionCount: 0 }).violated,
    true
  );
  assert.equal(
    evaluateAutoModMessage(cfg, { guildKey: 'g1', userId: 'u3', content: 'THIS IS ALL UPPERCASE SPAM TEXT', mentionCount: 0 }).violated,
    true
  );
  assert.equal(
    evaluateAutoModMessage(cfg, { guildKey: 'g1', userId: 'u4', content: 'hi', mentionCount: 4 }).violated,
    true
  );
  assert.equal(
    evaluateAutoModMessage(cfg, { guildKey: 'g1', userId: 'u5', content: '😀😀😀😀😀😀', mentionCount: 0 }).violated,
    true
  );
  assert.equal(
    evaluateAutoModMessage(cfg, { guildKey: 'g1', userId: 'u6', content: '||a|| ||b|| ||c|| ||d||', mentionCount: 0 }).violated,
    true
  );

  // Sliding-window spam isolated per server (g1 vs g2)
  const now = 1_700_000_000_000;
  assert.equal(evaluateAutoModMessage(cfg, { guildKey: 'g1', userId: 'spammer', content: '1', mentionCount: 0, nowMs: now }).violated, false);
  assert.equal(evaluateAutoModMessage(cfg, { guildKey: 'g1', userId: 'spammer', content: '2', mentionCount: 0, nowMs: now + 500 }).violated, false);
  assert.equal(evaluateAutoModMessage(cfg, { guildKey: 'g2', userId: 'spammer', content: '1', mentionCount: 0, nowMs: now + 600 }).violated, false);
  assert.equal(evaluateAutoModMessage(cfg, { guildKey: 'g1', userId: 'spammer', content: '3', mentionCount: 0, nowMs: now + 1000 }).violated, true);

  // Disabled automod never triggers
  assert.equal(
    evaluateAutoModMessage({ ...cfg, enabled: false }, { guildKey: 'g1', userId: 'u1', content: 'scamlink', mentionCount: 10 }).violated,
    false
  );
});

test('Automation condition matcher evaluates message, level, reaction & role triggers accurately', () => {
  assert.equal(matchesAutomationCondition('message_contains', 'hilfe', { content: 'Ich brauche Hilfe!' }), true);
  assert.equal(matchesAutomationCondition('message_contains', 'hilfe', { content: 'Alles gut' }), false);
  assert.equal(matchesAutomationCondition('level_reached', '10', { level: 10 }), true);
  assert.equal(matchesAutomationCondition('level_reached', '10', { level: 9 }), false);
  assert.equal(matchesAutomationCondition('role_added', 'VIP', { roleName: 'vip' }), true);
});

test('SSRF feed URL validator blocks localhost, loopback, private IPv4 and non-HTTP schemes', () => {
  assert.ok(validateExternalFeedUrl('https://www.reddit.com/r/discord/new.json'));
  assert.equal(validateExternalFeedUrl('http://127.0.0.1:8500/api/health'), null);
  assert.equal(validateExternalFeedUrl('http://localhost:3000/secret'), null);
  assert.equal(validateExternalFeedUrl('http://169.254.169.254/latest/meta-data/'), null);
  assert.equal(validateExternalFeedUrl('http://10.0.0.1/internal'), null);
  assert.equal(validateExternalFeedUrl('http://192.168.1.1/admin'), null);
  assert.equal(validateExternalFeedUrl('ftp://example.com/feed.xml'), null);
});

test('Custom command cooldown enforces per-guild, per-user isolation', () => {
  assert.equal(checkCommandCooldown(1, 'ping', 'userA', 30).allowed, true);
  assert.equal(checkCommandCooldown(1, 'ping', 'userA', 30).allowed, false);
  assert.equal(checkCommandCooldown(2, 'ping', 'userA', 30).allowed, true);
  assert.equal(checkCommandCooldown(1, 'ping', 'userB', 30).allowed, true);
});
