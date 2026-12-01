import 'dotenv/config';
import path from 'node:path';
import { ShardingManager } from 'discord.js';

/**
 * Production ShardingManager entrypoint for large deployments (> 2,000 Discord servers).
 * Launch via: `npx tsx src/server/shardManager.ts`
 * Each shard spawns a worker process running the MeeTwo Discord client.
 */
async function main() {
  const token = process.env.DISCORD_BOT_TOKEN;
  if (!token) {
    console.error('[MeeTwo Shards] DISCORD_BOT_TOKEN fehlt. ShardingManager wird nicht gestartet.');
    process.exit(1);
  }

  const workerEntry = path.resolve(process.cwd(), 'server.ts');
  const totalShards =
    process.env.SHARD_COUNT && process.env.SHARD_COUNT !== 'auto'
      ? Number.parseInt(process.env.SHARD_COUNT, 10)
      : 'auto';

  const manager = new ShardingManager(workerEntry, {
    token,
    totalShards,
    execArgv: ['--import', 'tsx'],
    respawn: true,
  });

  manager.on('shardCreate', (shard) => {
    console.log(`[MeeTwo Shards] Shard #${shard.id} gestartet`);
    shard.on('disconnect', () => console.warn(`[MeeTwo Shards] Shard #${shard.id} getrennt`));
    shard.on('reconnecting', () => console.log(`[MeeTwo Shards] Shard #${shard.id} verbindet neu...`));
    shard.on('death', () => console.error(`[MeeTwo Shards] Shard #${shard.id} beendet (Respawn aktiv)`));
  });

  const handleShutdown = () => {
    console.log('[MeeTwo Shards] Graceful shutdown gestartet...');
    for (const shard of manager.shards.values()) {
      shard.kill();
    }
    process.exit(0);
  };

  process.on('SIGINT', handleShutdown);
  process.on('SIGTERM', handleShutdown);

  await manager.spawn();
  console.log(`[MeeTwo Shards] Alle Shards erfolgreich aktiv (${manager.shards.size}).`);
}

main().catch((err) => {
  console.error('[MeeTwo Shards] Kritischer Startfehler:', err);
  process.exit(1);
});
