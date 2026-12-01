import test from 'node:test';
import assert from 'node:assert/strict';
import { PermissionsBitField } from 'discord.js';
import {
  MINIMAL_BOT_PERMISSIONS,
  getMinimalBotInviteUrl,
  getMinimalBotPermissionsBigInt,
  getMinimalBotPermissionsString,
  checkBotCanManageRole,
} from '../src/plugins/core/permissions.ts';

test('Minimal bot permission bitfield strictly excludes Administrator (bit 8)', () => {
  const bitfield = getMinimalBotPermissionsBigInt();
  assert.equal((bitfield & PermissionsBitField.Flags.Administrator) === 0n, true);
  assert.notEqual(getMinimalBotPermissionsString(), '8');
  assert.ok(MINIMAL_BOT_PERMISSIONS.length >= 15);
});

test('Minimal bot invite URL embeds explicit non-admin permissions and scopes', () => {
  const url = getMinimalBotInviteUrl('123456789012345678');
  assert.ok(url);
  const parsed = new URL(url);
  assert.equal(parsed.searchParams.get('client_id'), '123456789012345678');
  assert.equal(parsed.searchParams.get('permissions'), getMinimalBotPermissionsString());
  assert.equal(parsed.searchParams.get('scope'), 'bot applications.commands');
  assert.notEqual(parsed.searchParams.get('permissions'), '8');
});

test('Role hierarchy guard blocks managing roles equal or above bot highest role', () => {
  const mockBot = {
    permissions: new PermissionsBitField([PermissionsBitField.Flags.ManageRoles]),
    roles: { highest: { position: 10 } },
  } as unknown as Parameters<typeof checkBotCanManageRole>[0];

  assert.equal(checkBotCanManageRole(mockBot, 5).allowed, true);
  assert.equal(checkBotCanManageRole(mockBot, 10).allowed, false);
  assert.equal(checkBotCanManageRole(mockBot, 15).allowed, false);
  assert.equal(checkBotCanManageRole(null, 2).allowed, false);
});
