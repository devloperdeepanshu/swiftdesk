import React, { useState } from 'react';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';

/** Fast dish entry for first-time setup; full editing lives on the Menu page. */
function QuickMenu({ categories, items, reload }) {
  const toast = useToast();
  const [dish, setDish] = useState({ category: '', name: '', price: '', foodType: 'veg' });
  const [busy, setBusy] = useState(false);

  async function add() {
    const category = dish.category.trim();
    if (!category || !dish.name.trim() || dish.price === '') {
      toast.error('Category, dish name and price are needed.');
      return;
    }
    setBusy(true);
    try {
      let match = categories.find((c) => c.name.toLowerCase() === category.toLowerCase());
      if (!match) match = (await api.post('/categories', { name: category })).data.data;
      await api.post('/menu-items', {
        categoryId: match._id,
        name: dish.name.trim(),
        price: Number(dish.price),
        foodType: dish.foodType,
      });
      setDish({ ...dish, name: '', price: '' });
      await reload();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not add the dish.');
    } finally {
      setBusy(false);
    }
  }

  // Enter adds the dish instead of submitting the whole wizard.
  const onEnter = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      add();
    }
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <input list="sd-cats" className="sd-input col-span-2" placeholder="Category, e.g. Starters" value={dish.category} onChange={(e) => setDish({ ...dish, category: e.target.value })} onKeyDown={onEnter} />
        <datalist id="sd-cats">
          {categories.map((c) => (
            <option key={c._id} value={c.name} />
          ))}
        </datalist>
        <input className="sd-input col-span-2" placeholder="Dish name" value={dish.name} onChange={(e) => setDish({ ...dish, name: e.target.value })} onKeyDown={onEnter} />
        <input type="number" min="0" className="sd-input" placeholder="Price" value={dish.price} onChange={(e) => setDish({ ...dish, price: e.target.value })} onKeyDown={onEnter} />
        <select className="sd-input" value={dish.foodType} onChange={(e) => setDish({ ...dish, foodType: e.target.value })}>
          <option value="veg">Veg</option>
          <option value="non_veg">Non-veg</option>
          <option value="beverage">Beverage</option>
        </select>
      </div>
      <button type="button" disabled={busy} onClick={add} className="sd-btn-primary w-full">
        + Add dish
      </button>
      <ul className="text-sm text-slate-700 max-h-48 overflow-y-auto divide-y divide-slate-100">
        {items.map((i) => (
          <li key={i._id} className="flex justify-between py-1.5">
            <span>{i.name}</span>
            <strong>{i.price}</strong>
          </li>
        ))}
      </ul>
      <p className="text-xs text-slate-500">{items.length} dish(es) added. Photos and Half/Full sizes can be added later on the Menu page.</p>
    </div>
  );
}

export default QuickMenu;
