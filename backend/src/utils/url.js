export const httpUrl = {
  validator(value) {
    if (!value) return true;
    try {
      const { protocol } = new URL(value);
      return protocol === 'http:' || protocol === 'https:';
    } catch {
      return false;
    }
  },
  message: 'La URL debe ser válida y empezar con http:// o https://',
};
