// Konfiguration af sundhedsintegrationer. Ærlig status – intet simuleres.
// Client ID/secret sættes som Supabase secrets, fx WITHINGS_CLIENT_ID / WITHINGS_CLIENT_SECRET.

export type ProviderId = 'apple_health' | 'apple_watch' | 'omron' | 'withings' | 'garmin' | 'hume' | 'whoop' | 'oura';

export type Availability =
  | 'oauth'            // understøttet via OAuth2 – virker når client credentials er sat
  | 'native_required'  // kræver native iOS-app (HealthKit)
  | 'partner_required' // kræver godkendt partneraftale hos producenten
  | 'unavailable';     // ingen offentlig API

export interface ProviderConfig {
  id: ProviderId;
  availability: Availability;
  dataTypes: string[];
  authorizeUrl?: string;
  tokenUrl?: string;
  scope?: string;
  envPrefix?: string;
  note?: string;
}

export const PROVIDERS: ProviderConfig[] = [
  { id: 'apple_health', availability: 'native_required', dataTypes: ['bp', 'pulse', 'resting_hr', 'hrv', 'sleep', 'steps', 'exercise', 'weight', 'activity'],
    note: 'HealthKit er kun tilgængelig i native iOS-apps. Se docs/NATIVE_IOS.md.' },
  { id: 'apple_watch', availability: 'native_required', dataTypes: ['pulse', 'resting_hr', 'hrv', 'sleep', 'steps', 'exercise', 'activity'],
    note: 'Apple Watch-data synkroniseres via Apple Health (HealthKit).' },
  { id: 'withings', availability: 'oauth', dataTypes: ['bp', 'pulse', 'weight', 'steps', 'sleep'],
    authorizeUrl: 'https://account.withings.com/oauth2_user/authorize2', tokenUrl: 'https://wbsapi.withings.net/v2/oauth2',
    scope: 'user.metrics,user.activity', envPrefix: 'WITHINGS' },
  { id: 'oura', availability: 'oauth', dataTypes: ['resting_hr', 'hrv', 'sleep', 'steps', 'exercise', 'activity'],
    authorizeUrl: 'https://cloud.ouraring.com/oauth/authorize', tokenUrl: 'https://api.ouraring.com/oauth/token',
    scope: 'daily heartrate workout personal', envPrefix: 'OURA' },
  { id: 'whoop', availability: 'oauth', dataTypes: ['resting_hr', 'hrv', 'sleep', 'exercise', 'weight'],
    authorizeUrl: 'https://api.prod.whoop.com/oauth/oauth2/auth', tokenUrl: 'https://api.prod.whoop.com/oauth/oauth2/token',
    scope: 'offline read:recovery read:sleep read:workout read:body_measurement', envPrefix: 'WHOOP' },
  { id: 'garmin', availability: 'partner_required', dataTypes: ['pulse', 'resting_hr', 'hrv', 'sleep', 'steps', 'exercise', 'weight', 'bp'],
    note: 'Garmin Health API kræver godkendelse i Garmin Connect Developer Program.' },
  { id: 'omron', availability: 'partner_required', dataTypes: ['bp', 'pulse', 'weight'],
    note: 'OMRON connect API kræver partneraftale. OMRON-målinger kan i mellemtiden hentes via Apple Health (iOS-app) eller fotoaflæsning.' },
  { id: 'hume', availability: 'unavailable', dataTypes: ['weight'],
    note: 'Hume Health har ingen offentlig API. Data kan på sigt hentes via Apple Health.' },
];

export function credentials(p: ProviderConfig) {
  if (!p.envPrefix) return null;
  const id = Deno.env.get(`${p.envPrefix}_CLIENT_ID`), secret = Deno.env.get(`${p.envPrefix}_CLIENT_SECRET`);
  return id && secret ? { id, secret } : null;
}

export function callbackUrl() {
  return `${Deno.env.get('SUPABASE_URL')}/functions/v1/integrations-oauth`;
}
