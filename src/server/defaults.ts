import type { GuildModulesConfig } from '../db/schema.ts';

export const ALL_PERMISSIONS = [
  { key: 'administrator', label: 'Administrator', group: 'System' },
  { key: 'manage_server', label: 'Server verwalten', group: 'System' },
  { key: 'manage_roles', label: 'Rollen verwalten', group: 'System' },
  { key: 'manage_channels', label: 'Kanäle verwalten', group: 'System' },
  { key: 'view_audit_log', label: 'Audit-Log einsehen', group: 'Moderation' },
  { key: 'kick_members', label: 'Mitglieder kicken', group: 'Moderation' },
  { key: 'ban_members', label: 'Mitglieder bannen', group: 'Moderation' },
  { key: 'moderate_members', label: 'Timeout / Mute', group: 'Moderation' },
  { key: 'manage_messages', label: 'Nachrichten verwalten', group: 'Moderation' },
  { key: 'manage_commands', label: 'Bot-Befehle konfigurieren', group: 'Bot' },
  { key: 'use_generator', label: 'Server-Generator nutzen', group: 'Bot' },
  { key: 'send_messages', label: 'Nachrichten senden', group: 'Basis' },
  { key: 'connect_voice', label: 'Sprachkanäle betreten', group: 'Basis' },
] as const;

export function computeShardId(discordGuildId: string, totalShards = 64): number {
  if (/^\d{17,20}$/.test(discordGuildId)) {
    try {
      return Number((BigInt(discordGuildId) >> 22n) % BigInt(totalShards));
    } catch {
      return 0;
    }
  }
  let hash = 0;
  for (let i = 0; i < discordGuildId.length; i++) {
    hash = (hash * 31 + discordGuildId.charCodeAt(i)) % totalShards;
  }
  return Math.abs(hash);
}

export function createDefaultModulesConfig(): GuildModulesConfig {
  return {
    automod: {
      enabled: true,
      antiSpam: true,
      badWords: true,
      badWordsList: [],
      massMentions: true,
      maxMentions: 5,
      blockInvites: true,
      blockExternalLinks: false,
      antiCaps: true,
      antiEmojiSpam: true,
      antiSpoilerSpam: true,
      punishment: 'warn',
      postToModLog: true,
      automations: [],
    },
    welcome: {
      enabled: true,
      channelName: '#willkommen',
      message: 'Willkommen auf {server}, {user}!',
      sendDm: false,
      dmMessage: '',
      goodbyeEnabled: false,
      goodbyeMessage: '{user} hat den Server verlassen.',
      autoRoleName: 'Mitglied',
      showWelcomeCard: true,
      cardAccentColor: '#5865F2',
    },
    leveling: {
      enabled: true,
      xpRate: 1,
      voiceXpEnabled: true,
      cooldownSeconds: 60,
      announceChannel: '#level-up',
      levelUpMessage: 'Glückwunsch {user}, du hast Level {level} erreicht!',
      noXpChannels: [],
      roleRewards: [],
      rankCardAccent: '#5865F2',
    },
    reactionRoles: {
      enabled: true,
      menus: [],
    },
    socialAlerts: {
      enabled: true,
      feeds: [],
    },
    ticketing: {
      enabled: true,
      categoryName: 'SUPPORT TICKETS',
      supportRoleName: 'Moderator',
      panelTitle: 'Support-Center',
      panelDescription: 'Erstelle ein privates Support-Ticket.',
      saveTranscripts: true,
      openTickets: [],
    },
    economy: {
      enabled: true,
      currencyName: 'Credits',
      currencySymbol: '◈',
      dailyAmount: 250,
      workMin: 80,
      workMax: 220,
      robEnabled: false,
      shopItems: [],
    },
    giveaways: {
      enabled: true,
      activeGiveaways: [],
    },
    music: {
      enabled: true,
      djRoleName: 'DJ',
      twentyFourSeven: false,
      defaultVolume: 75,
      maxQueueLength: 250,
      queue: [],
    },
    web3: {
      enabled: false,
      cryptoTickers: [],
      nftAlerts: [],
      tokenGates: [],
    },
    personalizer: {
      botNickname: 'MeeTwo',
      activityType: 'Watching',
      activityText: '/help',
      accentColor: '#5865F2',
    },
    utilities: {
      starboardEnabled: false,
      starboardChannel: '#starboard',
      starboardThreshold: 4,
      tempVoiceEnabled: false,
      tempVoiceHubChannel: '➕ Kanal erstellen',
      birthdaysEnabled: false,
      birthdaysChannel: '#geburtstage',
      inviteTrackerEnabled: true,
      statCountersEnabled: false,
      pollsEnabled: true,
      searchAnythingEnabled: true,
      timers: [],
      embeds: [],
    },
  };
}

export function normalizeModulesConfig(partial: Partial<GuildModulesConfig> | undefined): GuildModulesConfig {
  const base = createDefaultModulesConfig();
  if (!partial) return base;
  return {
    automod: { ...base.automod, ...(partial.automod || {}) },
    welcome: { ...base.welcome, ...(partial.welcome || {}) },
    leveling: { ...base.leveling, ...(partial.leveling || {}) },
    reactionRoles: { ...base.reactionRoles, ...(partial.reactionRoles || {}) },
    socialAlerts: { ...base.socialAlerts, ...(partial.socialAlerts || {}) },
    ticketing: { ...base.ticketing, ...(partial.ticketing || {}) },
    economy: { ...base.economy, ...(partial.economy || {}) },
    giveaways: { ...base.giveaways, ...(partial.giveaways || {}) },
    music: { ...base.music, ...(partial.music || {}) },
    web3: { ...base.web3, ...(partial.web3 || {}) },
    personalizer: { ...base.personalizer, ...(partial.personalizer || {}) },
    utilities: { ...base.utilities, ...(partial.utilities || {}) },
  };
}

export const DEFAULT_COMMANDS = [
  {
    name: 'ban',
    category: 'moderation',
    description: 'Bannt ein Mitglied dauerhaft vom Server und postet automatisch ein Moderations-Log.',
    responseTemplate: '🔨 {target} wurde von {actor} gebannt. Grund: {reason}',
    requiredRole: 'admin',
    cooldownSeconds: 2,
    enabled: true,
    isCustom: false,
    usageCount: 0,
  },
  {
    name: 'unban',
    category: 'moderation',
    description: 'Hebt den Bann eines Mitglieds wieder auf und protokolliert den Vorgang.',
    responseTemplate: '✅ Bann für {target} wurde von {actor} aufgehoben.',
    requiredRole: 'admin',
    cooldownSeconds: 2,
    enabled: true,
    isCustom: false,
    usageCount: 0,
  },
  {
    name: 'kick',
    category: 'moderation',
    description: 'Entfernt ein Mitglied vom Server und dokumentiert den Vorfall im Mod-Log.',
    responseTemplate: '👢 {target} wurde von {actor} gekickt. Grund: {reason}',
    requiredRole: 'moderator',
    cooldownSeconds: 2,
    enabled: true,
    isCustom: false,
    usageCount: 0,
  },
  {
    name: 'mute',
    category: 'moderation',
    description: 'Versetzt ein Mitglied für eine festgelegte Dauer in den Timeout-Modus.',
    responseTemplate: '🔇 {target} wurde von {actor} stummgeschaltet. Grund: {reason}',
    requiredRole: 'moderator',
    cooldownSeconds: 2,
    enabled: true,
    isCustom: false,
    usageCount: 0,
  },
  {
    name: 'unmute',
    category: 'moderation',
    description: 'Hebt die Stummschaltung eines Mitglieds wieder auf.',
    responseTemplate: '🔊 {target} wurde von {actor} wieder freigeschaltet.',
    requiredRole: 'moderator',
    cooldownSeconds: 2,
    enabled: true,
    isCustom: false,
    usageCount: 0,
  },
  {
    name: 'warn',
    category: 'moderation',
    description: 'Verwarnt ein Mitglied, erhöht den Verwarnungszähler in der Datenbank und loggt im Mod-Kanal.',
    responseTemplate: '⚠️ {target} hat eine Verwarnung von {actor} erhalten. Grund: {reason}',
    requiredRole: 'moderator',
    cooldownSeconds: 2,
    enabled: true,
    isCustom: false,
    usageCount: 0,
  },
  {
    name: 'infractions',
    category: 'moderation',
    description: 'Zeigt alle gespeicherten Verwarnungen und Moderationsvorfälle eines Mitglieds.',
    responseTemplate: '📋 Verwarnungs-Historie für {target} abgerufen.',
    requiredRole: 'moderator',
    cooldownSeconds: 3,
    enabled: true,
    isCustom: false,
    usageCount: 0,
  },
  {
    name: 'clear',
    category: 'moderation',
    description: 'Löscht eine bestimmte Anzahl der letzten Nachrichten im aktuellen Kanal.',
    responseTemplate: '🧹 {actor} hat {args} Nachrichten in {channel} entfernt.',
    requiredRole: 'moderator',
    cooldownSeconds: 5,
    enabled: true,
    isCustom: false,
    usageCount: 0,
  },
  {
    name: 'slowmode',
    category: 'moderation',
    description: 'Aktiviert den Langsammodus im aktuellen Kanal.',
    responseTemplate: '⏱️ Slowmode auf {args} gesetzt von {actor}.',
    requiredRole: 'moderator',
    cooldownSeconds: 5,
    enabled: true,
    isCustom: false,
    usageCount: 0,
  },
  {
    name: 'lock',
    category: 'moderation',
    description: 'Sperrt den aktuellen Kanal sofort gegen neue Nachrichten.',
    responseTemplate: '🔒 Kanal {channel} wurde von {actor} gesperrt.',
    requiredRole: 'moderator',
    cooldownSeconds: 5,
    enabled: true,
    isCustom: false,
    usageCount: 0,
  },
  {
    name: 'unlock',
    category: 'moderation',
    description: 'Hebt die Kanalsperre wieder auf.',
    responseTemplate: '🔓 Kanal {channel} wurde von {actor} entsperrt.',
    requiredRole: 'moderator',
    cooldownSeconds: 5,
    enabled: true,
    isCustom: false,
    usageCount: 0,
  },
  {
    name: 'rank',
    category: 'leveling',
    description: 'Zeigt die aktuelle Level-Rangkarte, XP und Server-Position eines Mitglieds an.',
    responseTemplate: '📊 {user} ist aktuell auf Level {level} mit {xp} XP (Rang #{rank}).',
    requiredRole: 'everyone',
    cooldownSeconds: 10,
    enabled: true,
    isCustom: false,
    usageCount: 0,
  },
  {
    name: 'leaderboard',
    category: 'leveling',
    description: 'Zeigt die Top-Mitglieder des Servers nach XP und Aktivität.',
    responseTemplate: '🏆 Die Top-Rangliste für {server} wurde im Kanal gepostet.',
    requiredRole: 'everyone',
    cooldownSeconds: 15,
    enabled: true,
    isCustom: false,
    usageCount: 0,
  },
  {
    name: 'daily',
    category: 'engagement',
    description: 'Schreibt dem Nutzer die tägliche Server-Währung gut.',
    responseTemplate: '◈ {user} hat tägliche Credits eingesammelt!',
    requiredRole: 'everyone',
    cooldownSeconds: 30,
    enabled: true,
    isCustom: false,
    usageCount: 0,
  },
  {
    name: 'work',
    category: 'engagement',
    description: 'Verdient zufällige Server-Credits durch eine kurze Economy-Aktivität.',
    responseTemplate: '💼 {user} hat gearbeitet und Server-Credits verdient.',
    requiredRole: 'everyone',
    cooldownSeconds: 60,
    enabled: true,
    isCustom: false,
    usageCount: 0,
  },
  {
    name: 'balance',
    category: 'engagement',
    description: 'Zeigt den aktuellen Economy-Kontostand an.',
    responseTemplate: '💰 Kontostand von {user} abgerufen.',
    requiredRole: 'everyone',
    cooldownSeconds: 5,
    enabled: true,
    isCustom: false,
    usageCount: 0,
  },
  {
    name: 'giveaway',
    category: 'engagement',
    description: 'Startet oder lost ein automatisches Community-Gewinnspiel aus.',
    responseTemplate: '🎉 Neues Giveaway gestartet: {args} — Reagiere zum Teilnehmen!',
    requiredRole: 'admin',
    cooldownSeconds: 10,
    enabled: true,
    isCustom: false,
    usageCount: 0,
  },
  {
    name: 'play',
    category: 'engagement',
    description: 'Spielt einen Song ab oder fügt ihn der Voice-Warteschlange hinzu.',
    responseTemplate: '🎵 Song "{args}" zur Warteschlange hinzugefügt.',
    requiredRole: 'everyone',
    cooldownSeconds: 3,
    enabled: true,
    isCustom: false,
    usageCount: 0,
  },
  {
    name: 'skip',
    category: 'engagement',
    description: 'Überspringt den aktuell laufenden Track in der Musik-Queue.',
    responseTemplate: '⏭️ Aktueller Titel wurde von {actor} übersprungen.',
    requiredRole: 'everyone',
    cooldownSeconds: 3,
    enabled: true,
    isCustom: false,
    usageCount: 0,
  },
  {
    name: 'poll',
    category: 'utility',
    description: 'Erstellt eine interaktive Abstimmung mit Reaktionen im aktuellen Kanal.',
    responseTemplate: '🗳️ Abstimmung erstellt von {actor}: {args}',
    requiredRole: 'everyone',
    cooldownSeconds: 10,
    enabled: true,
    isCustom: false,
    usageCount: 0,
  },
  {
    name: 'ticket',
    category: 'utility',
    description: 'Erstellt ein neues privates Support-Ticket für den Benutzer.',
    responseTemplate: '🎫 Support-Ticket für {user} erstellt. Das Team meldet sich gleich.',
    requiredRole: 'everyone',
    cooldownSeconds: 30,
    enabled: true,
    isCustom: false,
    usageCount: 0,
  },
  {
    name: 'search',
    category: 'utility',
    description: 'Search Anything: Web-, Anime-, YouTube- oder Wiki-Suche direkt im Chat.',
    responseTemplate: '🔎 Suchergebnisse für "{args}" abgerufen.',
    requiredRole: 'everyone',
    cooldownSeconds: 5,
    enabled: true,
    isCustom: false,
    usageCount: 0,
  },
  {
    name: 'birthday',
    category: 'utility',
    description: 'Registriert deinen Geburtstag für automatische Glückwünsche & Geburtstagsrolle.',
    responseTemplate: '🎂 Geburtstag ({args}) für {user} gespeichert.',
    requiredRole: 'everyone',
    cooldownSeconds: 10,
    enabled: true,
    isCustom: false,
    usageCount: 0,
  },
  {
    name: 'remind',
    category: 'utility',
    description: 'Plant eine persönliche oder Kanal-Erinnerung.',
    responseTemplate: '⏰ Erinnerung für {user} erstellt: {args}',
    requiredRole: 'everyone',
    cooldownSeconds: 10,
    enabled: true,
    isCustom: false,
    usageCount: 0,
  },
  {
    name: 'crypto',
    category: 'utility',
    description: 'Synchronisiert Krypto-Kurse oder prüft Token-Gating.',
    responseTemplate: '📈 Krypto-Status für {args} aktualisiert.',
    requiredRole: 'everyone',
    cooldownSeconds: 10,
    enabled: true,
    isCustom: false,
    usageCount: 0,
  },
];

export const DEFAULT_ROLES = [
  {
    name: 'Server Owner',
    color: '#F43F5E',
    position: 100,
    permissions: ALL_PERMISSIONS.map((p) => p.key),
    dashboardAccess: 'owner',
    memberCount: 1,
  },
  {
    name: 'Administrator',
    color: '#5865F2',
    position: 80,
    permissions: [
      'manage_server',
      'manage_roles',
      'manage_channels',
      'view_audit_log',
      'kick_members',
      'ban_members',
      'moderate_members',
      'manage_messages',
      'manage_commands',
      'use_generator',
      'send_messages',
      'connect_voice',
    ],
    dashboardAccess: 'admin',
    memberCount: 0,
  },
  {
    name: 'Moderator',
    color: '#10B981',
    position: 60,
    permissions: [
      'view_audit_log',
      'kick_members',
      'moderate_members',
      'manage_messages',
      'send_messages',
      'connect_voice',
    ],
    dashboardAccess: 'moderator',
    memberCount: 0,
  },
  {
    name: 'Mitglied',
    color: '#64748B',
    position: 10,
    permissions: ['send_messages', 'connect_voice'],
    dashboardAccess: 'none',
    memberCount: 0,
  },
];

export const DEFAULT_CHANNELS = [
  { categoryName: 'INFORMATION', name: 'willkommen', type: 'announcement', topic: 'Willkommenskanal', isPrivate: false, allowedRoles: ['Mitglied'], position: 1 },
  { categoryName: 'COMMUNITY', name: 'allgemein', type: 'text', topic: 'Hauptchat', isPrivate: false, allowedRoles: ['Mitglied'], position: 2 },
  { categoryName: 'MODERATION', name: 'mod-logs', type: 'text', topic: 'Automatische MeeTwo Moderations- & Audit-Logs', isPrivate: true, allowedRoles: ['Server Owner', 'Administrator', 'Moderator'], position: 3 },
];

export const DEFAULT_MEMBERS: Array<{
  discordUserId: string;
  username: string;
  xp: number;
  level: number;
  messagesCount: number;
  coins: number;
  warnings: number;
  invites: number;
  roleName: string;
}> = [];

export interface ServerBlueprintTemplate {
  id: string;
  name: string;
  subtitle: string;
  description: string;
  roles: Array<{
    name: string;
    color: string;
    position: number;
    permissions: string[];
    dashboardAccess: string;
  }>;
  channels: Array<{
    categoryName: string;
    name: string;
    type: 'text' | 'voice' | 'announcement' | 'forum' | 'stage';
    topic: string;
    isPrivate: boolean;
    allowedRoles: string[];
  }>;
}

export const SERVER_GENERATOR_TEMPLATES: ServerBlueprintTemplate[] = [
  {
    id: 'gaming-pro',
    name: 'Gaming & Community Pro',
    subtitle: '6 Rollen · 14 Kanäle · Auto-Mod & Temp-Voice',
    description: 'Vollständiges Setup für Gaming-Communities mit LFG-Kanälen, Voice-Hub, Giveaways und geschütztem Mod-Bereich.',
    roles: [
      { name: 'Server Owner', color: '#F43F5E', position: 100, permissions: ALL_PERMISSIONS.map((p) => p.key), dashboardAccess: 'owner' },
      { name: 'Admin', color: '#5865F2', position: 85, permissions: ['manage_server', 'manage_roles', 'manage_channels', 'view_audit_log', 'kick_members', 'ban_members', 'moderate_members', 'manage_messages', 'manage_commands', 'use_generator', 'send_messages', 'connect_voice'], dashboardAccess: 'admin' },
      { name: 'Moderator', color: '#10B981', position: 65, permissions: ['view_audit_log', 'kick_members', 'moderate_members', 'manage_messages', 'send_messages', 'connect_voice'], dashboardAccess: 'moderator' },
      { name: 'Event Manager', color: '#A855F7', position: 50, permissions: ['manage_messages', 'send_messages', 'connect_voice'], dashboardAccess: 'viewer' },
      { name: 'VIP Gamer', color: '#F59E0B', position: 30, permissions: ['send_messages', 'connect_voice'], dashboardAccess: 'none' },
      { name: 'Spieler', color: '#64748B', position: 10, permissions: ['send_messages', 'connect_voice'], dashboardAccess: 'none' },
    ],
    channels: [
      { categoryName: 'STARTBEREICH', name: 'willkommen', type: 'announcement', topic: 'Begrüßung & Willkommenskarten', isPrivate: false, allowedRoles: ['Spieler'] },
      { categoryName: 'STARTBEREICH', name: 'regeln', type: 'text', topic: 'Fairplay & Serverregeln', isPrivate: false, allowedRoles: ['Spieler'] },
      { categoryName: 'STARTBEREICH', name: 'rollen-auswahl', type: 'text', topic: 'Reaction Roles für Spiele & Pings', isPrivate: false, allowedRoles: ['Spieler'] },
      { categoryName: 'COMMUNITY', name: 'allgemein', type: 'text', topic: 'Hauptchat der Community', isPrivate: false, allowedRoles: ['Spieler'] },
      { categoryName: 'COMMUNITY', name: 'mitspieler-suche', type: 'forum', topic: 'Finde Squads und Duo-Partner', isPrivate: false, allowedRoles: ['Spieler'] },
      { categoryName: 'COMMUNITY', name: 'clips-highlights', type: 'text', topic: 'Teile deine besten Gaming-Momente', isPrivate: false, allowedRoles: ['Spieler'] },
      { categoryName: 'COMMUNITY', name: 'giveaways', type: 'text', topic: 'Automatische MeeTwo Gewinnspiele', isPrivate: false, allowedRoles: ['Spieler'] },
      { categoryName: 'COMMUNITY', name: 'level-up', type: 'text', topic: 'Rangaufstiege & XP-Belohnungen', isPrivate: false, allowedRoles: ['Spieler'] },
      { categoryName: 'VOICE LOUNGES', name: 'Lobby #1', type: 'voice', topic: 'Allgemeine Gaming-Lobby', isPrivate: false, allowedRoles: ['Spieler'] },
      { categoryName: 'VOICE LOUNGES', name: 'Squad Duo/Trio', type: 'voice', topic: 'Kompetitive Runden', isPrivate: false, allowedRoles: ['Spieler'] },
      { categoryName: 'VOICE LOUNGES', name: '➕ Eigenen Voice erstellen', type: 'voice', topic: 'Temporäre Sprachkanäle', isPrivate: false, allowedRoles: ['Spieler'] },
      { categoryName: 'TEAM & LOGS', name: 'mod-logs', type: 'text', topic: 'Automatische Moderations- & Auto-Mod Logs', isPrivate: true, allowedRoles: ['Server Owner', 'Admin', 'Moderator'] },
      { categoryName: 'TEAM & LOGS', name: 'ticket-archiv', type: 'text', topic: 'Gespeicherte Support-Transkripte', isPrivate: true, allowedRoles: ['Server Owner', 'Admin', 'Moderator'] },
      { categoryName: 'TEAM & LOGS', name: 'team-besprechung', type: 'voice', topic: 'Interner Team-Voice', isPrivate: true, allowedRoles: ['Server Owner', 'Admin', 'Moderator'] },
    ],
  },
  {
    id: 'tech-dev-hub',
    name: 'Tech, Coding & SaaS Hub',
    subtitle: '5 Rollen · 12 Kanäle · Support-Foren & Tickets',
    description: 'Strukturierter Entwickler- und Produkt-Server mit Hilfeforen, Release-Ankündigungen, Bug-Reports und GitHub-Alerts.',
    roles: [
      { name: 'Founder', color: '#F43F5E', position: 100, permissions: ALL_PERMISSIONS.map((p) => p.key), dashboardAccess: 'owner' },
      { name: 'Core Maintainer', color: '#5865F2', position: 80, permissions: ['manage_server', 'manage_roles', 'manage_channels', 'view_audit_log', 'kick_members', 'ban_members', 'moderate_members', 'manage_messages', 'manage_commands', 'use_generator', 'send_messages', 'connect_voice'], dashboardAccess: 'admin' },
      { name: 'Support Lead', color: '#10B981', position: 60, permissions: ['view_audit_log', 'moderate_members', 'manage_messages', 'send_messages', 'connect_voice'], dashboardAccess: 'moderator' },
      { name: 'Contributor', color: '#38BDF8', position: 35, permissions: ['send_messages', 'connect_voice'], dashboardAccess: 'viewer' },
      { name: 'Developer', color: '#64748B', position: 10, permissions: ['send_messages', 'connect_voice'], dashboardAccess: 'none' },
    ],
    channels: [
      { categoryName: 'DOKUMENTATION', name: 'willkommen', type: 'announcement', topic: 'Startpunkt & Projektlinks', isPrivate: false, allowedRoles: ['Developer'] },
      { categoryName: 'DOKUMENTATION', name: 'changelog', type: 'announcement', topic: 'Neue Releases und Patchnotes', isPrivate: false, allowedRoles: ['Developer'] },
      { categoryName: 'DOKUMENTATION', name: 'rollen', type: 'text', topic: 'Tech-Stack & Notification Roles', isPrivate: false, allowedRoles: ['Developer'] },
      { categoryName: 'ENTWICKLUNG', name: 'general-dev', type: 'text', topic: 'Architektur & Austausch', isPrivate: false, allowedRoles: ['Developer'] },
      { categoryName: 'ENTWICKLUNG', name: 'hilfe-forum', type: 'forum', topic: 'Technische Fragen mit Tags', isPrivate: false, allowedRoles: ['Developer'] },
      { categoryName: 'ENTWICKLUNG', name: 'bug-reports', type: 'forum', topic: 'Fehlerberichte & Reproduktion', isPrivate: false, allowedRoles: ['Developer'] },
      { categoryName: 'ENTWICKLUNG', name: 'showcase', type: 'text', topic: 'Zeige deine Projekte', isPrivate: false, allowedRoles: ['Developer'] },
      { categoryName: 'LIVE SESSIONS', name: 'Office Hours', type: 'stage', topic: 'Wöchentliche Q&A Stage', isPrivate: false, allowedRoles: ['Developer'] },
      { categoryName: 'LIVE SESSIONS', name: 'Pair Programming', type: 'voice', topic: 'Gemeinsames Coden', isPrivate: false, allowedRoles: ['Developer'] },
      { categoryName: 'ADMINISTRATION', name: 'mod-logs', type: 'text', topic: 'MeeTwo Moderations- & Audit-Protokoll', isPrivate: true, allowedRoles: ['Founder', 'Core Maintainer', 'Support Lead'] },
      { categoryName: 'ADMINISTRATION', name: 'support-tickets', type: 'text', topic: 'Aktive Support-Anfragen', isPrivate: true, allowedRoles: ['Founder', 'Core Maintainer', 'Support Lead'] },
      { categoryName: 'ADMINISTRATION', name: 'ops-intern', type: 'text', topic: 'Interne Koordination', isPrivate: true, allowedRoles: ['Founder', 'Core Maintainer'] },
    ],
  },
  {
    id: 'creator-stream',
    name: 'Creator & Streaming Studio',
    subtitle: '5 Rollen · 11 Kanäle · Twitch/YouTube Alerts',
    description: 'Ideal für Streamer, YouTuber und Podcasts mit Social-Alert-Feeds, Subscriber-Lounge, Stage-Events und Moderation.',
    roles: [
      { name: 'Creator', color: '#EC4899', position: 100, permissions: ALL_PERMISSIONS.map((p) => p.key), dashboardAccess: 'owner' },
      { name: 'Channel Manager', color: '#5865F2', position: 80, permissions: ['manage_server', 'manage_roles', 'manage_channels', 'view_audit_log', 'kick_members', 'ban_members', 'moderate_members', 'manage_messages', 'manage_commands', 'use_generator', 'send_messages', 'connect_voice'], dashboardAccess: 'admin' },
      { name: 'Stream Mod', color: '#10B981', position: 60, permissions: ['view_audit_log', 'kick_members', 'moderate_members', 'manage_messages', 'send_messages', 'connect_voice'], dashboardAccess: 'moderator' },
      { name: 'Subscriber', color: '#F59E0B', position: 35, permissions: ['send_messages', 'connect_voice'], dashboardAccess: 'none' },
      { name: 'Viewer', color: '#64748B', position: 10, permissions: ['send_messages', 'connect_voice'], dashboardAccess: 'none' },
    ],
    channels: [
      { categoryName: 'LIVE & FEEDS', name: 'willkommen', type: 'announcement', topic: 'Willkommen in der Community', isPrivate: false, allowedRoles: ['Viewer'] },
      { categoryName: 'LIVE & FEEDS', name: 'stream-alerts', type: 'announcement', topic: 'Automatische Twitch & Kick Live-Meldungen', isPrivate: false, allowedRoles: ['Viewer'] },
      { categoryName: 'LIVE & FEEDS', name: 'uploads', type: 'announcement', topic: 'Neue YouTube & TikTok Uploads', isPrivate: false, allowedRoles: ['Viewer'] },
      { categoryName: 'COMMUNITY', name: 'chat', type: 'text', topic: 'Offener Community-Chat', isPrivate: false, allowedRoles: ['Viewer'] },
      { categoryName: 'COMMUNITY', name: 'fanart-memes', type: 'text', topic: 'Kreative Beiträge der Community', isPrivate: false, allowedRoles: ['Viewer'] },
      { categoryName: 'COMMUNITY', name: 'starboard', type: 'text', topic: 'Die besten Zitate & Highlights', isPrivate: false, allowedRoles: ['Viewer'] },
      { categoryName: 'SUBSCRIBER VIP', name: 'sub-lounge', type: 'text', topic: 'Exklusiver Chat für Supporter', isPrivate: true, allowedRoles: ['Creator', 'Channel Manager', 'Stream Mod', 'Subscriber'] },
      { categoryName: 'SUBSCRIBER VIP', name: 'Community Talk', type: 'stage', topic: 'Live Talkrunden im Stream', isPrivate: false, allowedRoles: ['Viewer'] },
      { categoryName: 'MODERATION', name: 'mod-logs', type: 'text', topic: 'Automatische MeeTwo Moderations-Logs', isPrivate: true, allowedRoles: ['Creator', 'Channel Manager', 'Stream Mod'] },
      { categoryName: 'MODERATION', name: 'mod-chat', type: 'text', topic: 'Abstimmung während Livestreams', isPrivate: true, allowedRoles: ['Creator', 'Channel Manager', 'Stream Mod'] },
      { categoryName: 'MODERATION', name: 'backstage', type: 'voice', topic: 'Sprachkanal für Gäste & Mods', isPrivate: true, allowedRoles: ['Creator', 'Channel Manager', 'Stream Mod'] },
    ],
  },
];
