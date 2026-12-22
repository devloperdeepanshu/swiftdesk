/** Builds a table-sized combo from the live menu within a per-person budget. */
export function pickCombo(items, { people, budgetPerHead, vegOnly }, random = Math.random) {
  const cheapest = (item) => {
    const variants = item.variants || [];
    if (variants.length === 0) return { item, variantName: '', price: Number(item.price) };
    const v = [...variants].sort((a, b) => a.price - b.price)[0];
    return { item, variantName: v.name, price: Number(v.price) };
  };

  const pool = items
    .filter((i) => !vegOnly || ['veg', 'vegan', 'beverage'].includes(i.foodType))
    .map(cheapest)
    .map((c) => ({ ...c, rank: random() + (c.item.isPopular ? 0.5 : 0) }))
    .sort((a, b) => b.rank - a.rank);

  let left = people * budgetPerHead;
  const picked = [];
  const usedCategories = new Set();
  const take = (c) => {
    if (picked.length >= people * 2 || c.price > left || picked.includes(c)) return;
    picked.push(c);
    usedCategories.add(String(c.item.categoryId));
    left -= c.price;
  };

  // Variety first (one per category), then fill the remaining budget.
  pool.forEach((c) => !usedCategories.has(String(c.item.categoryId)) && take(c));
  pool.forEach(take);
  return picked;
}
