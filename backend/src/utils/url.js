const LOCAL_ASSET_RE = /^\/assets\/[a-zA-Z0-9/_-]+\.(?:png|jpe?g|webp|svg|avif)$/;

export const httpUrl = {
  validator(value) {
    if (!value) return true;
    if (LOCAL_ASSET_RE.test(value) && !value.includes('..')) return true;
    try {
      const { protocol } = new URL(value);
      return protocol === 'http:' || protocol === 'https:';
    } catch {
      return false;
    }
  },
  message: 'La URL debe ser válida y empezar con http:// o https://',
};
