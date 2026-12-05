export function textFilter(q, fields) {
  if (typeof q !== 'string' || !q.trim()) return {};
  const regex = new RegExp(q.trim().slice(0, 120).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  return { $or: fields.map((field) => ({ [field]: regex })) };
}
