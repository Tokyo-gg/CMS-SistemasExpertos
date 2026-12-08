const LOCAL_ASSET_RE = /^\/assets\/[a-zA-Z0-9/_-]+\.(?:png|jpe?g|webp|svg|avif)$/;
const DATA_IMAGE_RE = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+=*)$/;

export const MAX_AVATAR_DATA_LENGTH = 70000;
export const MAX_COVER_DATA_LENGTH = 260000;

function hasValidImageSignature(mime, base64Body) {
  const head = Buffer.from(base64Body.slice(0, 24), 'base64');
  if (mime === 'jpeg') {
    return head.length >= 3 && head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
  }
  if (mime === 'png') {
    return (
      head.length >= 8 &&
      head[0] === 0x89 &&
      head[1] === 0x50 &&
      head[2] === 0x4e &&
      head[3] === 0x47 &&
      head[4] === 0x0d &&
      head[5] === 0x0a &&
      head[6] === 0x1a &&
      head[7] === 0x0a
    );
  }
  if (mime === 'webp') {
    return (
      head.length >= 12 &&
      head.subarray(0, 4).toString('ascii') === 'RIFF' &&
      head.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

export function imageUrl(maxDataLength = MAX_AVATAR_DATA_LENGTH) {
  return {
    validator(value) {
      if (!value) return true;
      if (LOCAL_ASSET_RE.test(value) && !value.includes('..')) return true;
      if (value.startsWith('data:')) {
        if (value.length > maxDataLength) return false;
        const match = DATA_IMAGE_RE.exec(value);
        if (!match) return false;
        return hasValidImageSignature(match[1], match[2]);
      }
      if (value.length > 2048) return false;
      try {
        const { protocol } = new URL(value);
        return protocol === 'http:' || protocol === 'https:';
      } catch {
        return false;
      }
    },
    message: 'La imagen debe ser una URL válida (http/https) o una imagen JPG, PNG o WebP dentro del tamaño permitido',
  };
}

export const httpUrl = imageUrl(MAX_AVATAR_DATA_LENGTH);
