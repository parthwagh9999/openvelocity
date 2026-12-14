import type { AppPreferences } from './types';

export const DEFAULT_PREFERENCES: AppPreferences = {
  theme: 'dark',
  warmNightIntensity: 25,
  reducedMotion: false,
  searchEngine: 'duckduckgo',
  maxLiveViews: 12,
  defaultHomepage: 'openvelocity://newtab',
  onboardingCompleted: false,
  blockThirdPartyTrackers: true,
  openLinksInNewWindow: true,
  lastActiveWorkspaceId: null,
  lastViewMode: 'canvas',
  cleanExit: true
};
