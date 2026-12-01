import React from 'react';
import type { DiscordLiveResources } from '../../types/meetwo';

interface ChannelSelectProps {
  label: string;
  value: string;
  onChange: (next: string) => void;
  resources: DiscordLiveResources | null;
  channelType?: 'text' | 'voice' | 'category' | 'all';
  allowEmpty?: boolean;
  emptyLabel?: string;
}

export const DiscordChannelSelect: React.FC<ChannelSelectProps> = ({
  label,
  value,
  onChange,
  resources,
  channelType = 'text',
  allowEmpty = false,
  emptyLabel = '— Aktueller Kanal —',
}) => {
  const allChannels = resources?.channels ?? [];
  const filtered =
    channelType === 'all'
      ? allChannels
      : channelType === 'text'
      ? allChannels.filter((c) => c.type === 'text' || c.type === 'announcement')
      : allChannels.filter((c) => c.type === channelType);

  const normalizedValue = value.startsWith('#') || channelType !== 'text' ? value : value ? `#${value}` : '';
  const options = filtered.map((c) => ({
    key: c.id,
    val: channelType === 'text' ? `#${c.name.replace(/^#/, '')}` : c.name,
    label:
      channelType === 'text'
        ? `#${c.name.replace(/^#/, '')}${c.categoryName ? ` (${c.categoryName})` : ''}`
        : `${c.name}${c.categoryName ? ` (${c.categoryName})` : ''}`,
  }));

  const hasCurrent = options.some((o) => o.val.toLowerCase() === normalizedValue.toLowerCase());

  return (
    <div>
      <label className="block text-xs font-medium t-muted mb-1">{label}</label>
      <select
        value={normalizedValue}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-3 py-2 text-xs t-input"
      >
        {allowEmpty && <option value="">{emptyLabel}</option>}
        {!hasCurrent && normalizedValue && <option value={normalizedValue}>{normalizedValue}</option>}
        {options.map((opt) => (
          <option key={opt.key} value={opt.val}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
};

interface RoleSelectProps {
  label: string;
  value: string;
  onChange: (next: string) => void;
  resources: DiscordLiveResources | null;
  allowEmpty?: boolean;
  emptyLabel?: string;
}

export const DiscordRoleSelect: React.FC<RoleSelectProps> = ({
  label,
  value,
  onChange,
  resources,
  allowEmpty = true,
  emptyLabel = '— Keine Rolle —',
}) => {
  const roles = (resources?.roles ?? []).filter((r) => !r.managed);
  const hasCurrent = roles.some((r) => r.name.toLowerCase() === value.toLowerCase());

  return (
    <div>
      <label className="block text-xs font-medium t-muted mb-1">{label}</label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-3 py-2 text-xs t-input"
      >
        {allowEmpty && <option value="">{emptyLabel}</option>}
        {!hasCurrent && value && <option value={value}>@{value}</option>}
        {roles.map((r) => (
          <option key={r.id} value={r.name}>
            @{r.name}
          </option>
        ))}
      </select>
    </div>
  );
};
