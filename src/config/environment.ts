export type DataAdapterKind = 'local' | 'supabase';

export type SupabaseEnvironment = {
  publishableKey: string;
  url: string;
};

export type AppEnvironment = {
  dataAdapter: DataAdapterKind;
  supabase: SupabaseEnvironment | null;
};

// Expo replaces direct `process.env.EXPO_PUBLIC_*` member expressions when it
// bundles a mobile or web build. Reading the whole process.env object through
// a cast is not statically analyzable, so production bundles silently fall
// back to the local adapter even when .env selects Supabase. Keep this small
// runtime source explicit while preserving the injectable source used by
// tests.
const expoEnvironmentSource: EnvironmentSource = {
  EXPO_PUBLIC_DATA_ADAPTER: process.env.EXPO_PUBLIC_DATA_ADAPTER,
  EXPO_PUBLIC_SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL,
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
};

export class EnvironmentConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EnvironmentConfigurationError';
  }
}

export type EnvironmentSource = Readonly<Record<string, string | undefined>>;

function optionalValue(source: EnvironmentSource, key: string): string | undefined {
  const value = source[key]?.trim();

  return value && value.length > 0 ? value : undefined;
}

function validateSupabaseUrl(value: string): string {
  try {
    const url = new URL(value);

    if (url.protocol !== 'https:') {
      throw new EnvironmentConfigurationError('EXPO_PUBLIC_SUPABASE_URL 必须使用 https。');
    }

    return url.toString().replace(/\/$/, '');
  } catch (error) {
    if (error instanceof EnvironmentConfigurationError) {
      throw error;
    }

    throw new EnvironmentConfigurationError('EXPO_PUBLIC_SUPABASE_URL 不是有效 URL。');
  }
}

export function getAppEnvironment(
  source: EnvironmentSource = expoEnvironmentSource,
): AppEnvironment {
  const adapter = optionalValue(source, 'EXPO_PUBLIC_DATA_ADAPTER') ?? 'local';

  if (adapter !== 'local' && adapter !== 'supabase') {
    throw new EnvironmentConfigurationError('EXPO_PUBLIC_DATA_ADAPTER 必须是 local 或 supabase。');
  }

  if (adapter === 'local') {
    return { dataAdapter: 'local', supabase: null };
  }

  const url = optionalValue(source, 'EXPO_PUBLIC_SUPABASE_URL');
  const publishableKey = optionalValue(source, 'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY');

  if (!url || !publishableKey) {
    throw new EnvironmentConfigurationError(
      '使用 supabase adapter 时必须设置 EXPO_PUBLIC_SUPABASE_URL 和 EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY。',
    );
  }

  return {
    dataAdapter: 'supabase',
    supabase: { url: validateSupabaseUrl(url), publishableKey },
  };
}

export function getSupabaseEnvironment(source?: EnvironmentSource): SupabaseEnvironment {
  const environment = getAppEnvironment(source);

  if (!environment.supabase) {
    throw new EnvironmentConfigurationError(
      '当前 data adapter 是 local，Supabase client 尚未启用。',
    );
  }

  return environment.supabase;
}
