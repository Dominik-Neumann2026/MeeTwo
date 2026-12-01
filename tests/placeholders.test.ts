import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SUPPORTED_PLACEHOLDERS,
  resolvePlaceholders,
  sanitizeHexColor,
  isSafeHttpUrl,
  buildDiscordEmbedFromTemplate,
} from '../src/plugins/core/placeholders.ts';

test('resolvePlaceholders replaces all 10+ standard MeeTwo placeholders', () => {
  const tpl =
    'Hi {user} ({username}) auf {server}! Mitglieder: {membercount}, Level {level}, XP {xp}, Rang #{rank} in {channel} am {date} um {time}.';
  const out = resolvePlaceholders(tpl, {
    user: '<@42>',
    username: 'Dominik',
    server: 'MeeTwo HQ',
    membercount: 1500,
    level: 7,
    xp: 4900,
    rank: 2,
    channel: '#willkommen',
    date: '01.12.2026',
    time: '14:30',
  });

  assert.equal(
    out,
    'Hi <@42> (Dominik) auf MeeTwo HQ! Mitglieder: 1500, Level 7, XP 4.900, Rang #2 in #willkommen am 01.12.2026 um 14:30.'
  );
  assert.equal(SUPPORTED_PLACEHOLDERS.length >= 10, true);
});

test('sanitizeHexColor and isSafeHttpUrl reject invalid values and unsafe protocols', () => {
  assert.equal(sanitizeHexColor('#22C55E'), '#22C55E');
  assert.equal(sanitizeHexColor('javascript:alert(1)', '#5865F2'), '#5865F2');
  assert.equal(isSafeHttpUrl('https://example.com/banner.png'), true);
  assert.equal(isSafeHttpUrl('javascript:alert(1)'), false);
  assert.equal(isSafeHttpUrl('file:///etc/passwd'), false);
});

test('buildDiscordEmbedFromTemplate builds valid Discord Embed JSON with resolved placeholders', () => {
  const embed = buildDiscordEmbedFromTemplate(
    {
      enabled: true,
      title: 'Willkommen auf {server}',
      description: 'Hallo {user}!',
      color: '#5865F2',
      footer: 'Mitglied #{membercount}',
      includeTimestamp: true,
      fields: [{ name: 'Level', value: '{level}', inline: true }],
    },
    { user: '@Alex', server: 'MeeTwo', membercount: 120, level: 4 }
  );

  const json = embed.toJSON();
  assert.equal(json.title, 'Willkommen auf MeeTwo');
  assert.equal(json.description, 'Hallo @Alex!');
  assert.equal(json.footer?.text, 'Mitglied #120');
  assert.equal(json.fields?.[0]?.value, '4');
});
