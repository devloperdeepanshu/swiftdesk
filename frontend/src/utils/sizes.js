/** Choosable sizes of a dish; value '' means the plain item price. Mirrors backend/src/utils/sizes.js. */
export function sizeOptions(item) {
  const variants = item.variants || [];
  if (variants.length === 0) return [];
  const options = variants.map((v) => ({ value: v.name, label: v.name, price: Number(v.price) }));
  const label = String(item.baseLabel ?? 'Regular').trim();
  const duplicate = variants.some(
    (v) => Number(v.price) === Number(item.price) || v.name.toLowerCase() === label.toLowerCase()
  );
  if (label && !duplicate) options.unshift({ value: '', label, price: Number(item.price) });
  return options;
}

export function lowestPrice(item) {
  const options = sizeOptions(item);
  return options.length ? Math.min(...options.map((o) => o.price)) : Number(item.price);
}
