const getRequiredEnv = (key: string) => {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Missing required env var: ${key}`);
  }
  return value;
};

const parseCsv = (value?: string) =>
  value
    ? value.split(',').map((item) => item.trim()).filter(Boolean)
    : [];

export const logtoConfig = {
  endpoint: getRequiredEnv('LOGTO_ENDPOINT'),
  appId: getRequiredEnv('LOGTO_APP_ID'),
  appSecret: getRequiredEnv('LOGTO_APP_SECRET'),
  baseUrl: getRequiredEnv('LOGTO_BASE_URL'),
  cookieSecret: getRequiredEnv('LOGTO_COOKIE_SECRET'),
  cookieSecure: process.env.NODE_ENV === 'production',
  resources: parseCsv(process.env.LOGTO_RESOURCES),
  scopes: parseCsv(process.env.LOGTO_SCOPES),
};