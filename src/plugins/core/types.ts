import type {
  ButtonInteraction,
  Client,
  Guild,
  GuildMember,
  Message,
  MessageReaction,
  PartialGuildMember,
  PartialMessageReaction,
  PartialUser,
  User,
  VoiceState,
} from 'discord.js';
import type { GuildModulesConfig } from '../../db/schema.ts';

export type PluginCategory =
  | 'moderation'
  | 'community'
  | 'leveling'
  | 'engagement'
  | 'management'
  | 'social'
  | 'utilities'
  | 'personalization'
  | 'optional';

export interface GuildContextRecord {
  id: number;
  discordGuildId: string;
  name: string;
  prefix: string;
  language: string;
  modLogChannel: string;
  welcomeChannel: string;
  modulesConfig: GuildModulesConfig;
}

export type MeeTwoDiscordEvent =
  | { type: 'messageCreate'; message: Message }
  | { type: 'guildMemberAdd'; member: GuildMember }
  | { type: 'guildMemberRemove'; member: GuildMember | PartialGuildMember }
  | { type: 'guildMemberUpdate'; oldMember: GuildMember | PartialGuildMember; newMember: GuildMember }
  | { type: 'messageReactionAdd'; reaction: MessageReaction | PartialMessageReaction; user: User | PartialUser }
  | { type: 'messageReactionRemove'; reaction: MessageReaction | PartialMessageReaction; user: User | PartialUser }
  | { type: 'voiceStateUpdate'; oldState: VoiceState; newState: VoiceState }
  | { type: 'buttonInteraction'; interaction: ButtonInteraction }
  | { type: 'levelReached'; guild: Guild; member: GuildMember; level: number; xp: number };

export interface PluginGuildContext {
  client: Client;
  guildRecord: GuildContextRecord;
  emitPluginEvent: (event: MeeTwoDiscordEvent) => Promise<void>;
  postModLog: (payload: {
    title: string;
    action: string;
    actor: string;
    target?: string;
    details: string;
    severity: 'info' | 'warning' | 'critical';
  }) => Promise<boolean>;
}

export interface PluginValidationResult<TConfig> {
  ok: boolean;
  data?: TConfig;
  errors?: string[];
}

export interface MeeTwoPlugin<TConfig = unknown> {
  id: string;
  name: string;
  description: string;
  category: PluginCategory;
  icon: string;
  configVersion: number;
  requiredBotPermissions: string[];
  getDefaultConfig(): TConfig;
  validateConfig(raw: unknown): PluginValidationResult<TConfig>;
  isEnabled(modules: GuildModulesConfig): boolean;
  initialize?(): Promise<void>;
  handleDiscordEvent?(event: MeeTwoDiscordEvent, ctx: PluginGuildContext): Promise<boolean | void>;
  shutdown?(): Promise<void>;
}
