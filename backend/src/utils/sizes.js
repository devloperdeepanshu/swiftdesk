/** Whether the plain item price is itself a choosable size next to the variants. Mirrored in frontend/src/utils/sizes.js. */
function offersBaseSize(item) {
  const variants = item.variants || [];
  if (variants.length === 0) return true;
  const label = String(item.baseLabel ?? 'Regular').trim().toLowerCase();
  if (!label) return false;
  return !variants.some((v) => Number(v.price) === Number(item.price) || v.name.toLowerCase() === label);
}

module.exports = { offersBaseSize };
