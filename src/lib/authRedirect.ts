const SSGPT_APP_URL = 'https://ssgpt.lovable.app';

export const getAuthRedirectUrl = (path: string = '/') => {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return new URL(normalizedPath, SSGPT_APP_URL).toString();
};