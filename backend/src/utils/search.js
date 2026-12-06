const VARIANTS = { a: '[aáàäâ]', e: '[eéèëê]', i: '[iíìïî]', o: '[oóòöô]', u: '[uúùüû]', n: '[nñ]' };

export function textFilter(q, fields) {
  if (typeof q !== 'string' || !q.trim()) return {};

  const words = q
    .trim()
    .slice(0, 120)
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  return {
    $and: words.map((word) => {
      const pattern = word
        .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        .replace(/[aeioun]/g, (letter) => VARIANTS[letter]);
      const regex = new RegExp(pattern, 'i');
      return { $or: fields.map((field) => ({ [field]: regex })) };
    }),
  };
}
