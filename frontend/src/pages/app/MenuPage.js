import React, { useCallback, useEffect, useState } from 'react';
import {
  Plus,
  Edit3,
  Trash2,
  Search,
  UtensilsCrossed,
  Upload,
  FolderPlus,
  Flame,
  ToggleLeft,
  ToggleRight,
} from 'lucide-react';
import api, { resolveAssetUrl } from '../../services/api';
import { getCached, setCached, invalidateCache } from '../../utils/pageCache';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import Modal from '../../components/common/Modal';
import EmptyState from '../../components/common/EmptyState';
import { formatMoney } from '../../utils/format';
import { CardsSkeleton } from '../../components/common/Skeletons';
import StationLogo from '../../components/common/StationLogo';

const EMPTY_ITEM = {
  name: '',
  categoryId: '',
  price: '',
  description: '',
  image: '',
  foodType: 'veg',
  isAvailable: true,
  isPopular: false,
  variants: [],
  baseLabel: 'Regular',
  addons: [],
};

function MenuPage() {
  const { restaurant } = useAuth();
  const toast = useToast();
  const sym = restaurant?.currencySymbol || '₹';

  const [categories, setCategories] = useState(() => getCached('menu:all')?.categories || []);
  const [items, setItems] = useState(() => getCached('menu:all')?.items || []);
  const [loading, setLoading] = useState(() => !getCached('menu:all'));
  const [activeCat, setActiveCat] = useState('all');
  const [search, setSearch] = useState('');

  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState(null);
  const [catForm, setCatForm] = useState({ name: '', description: '' });

  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [itemForm, setItemForm] = useState(EMPTY_ITEM);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [cRes, iRes] = await Promise.all([api.get('/categories'), api.get('/menu-items')]);
      const cats = cRes.data.data || [];
      const list = iRes.data.data || [];
      setCategories(cats);
      setItems(list);
      setCached('menu:all', { categories: cats, items: list });
      invalidateCache('pos:bootstrap');
    } catch (err) {
      toast.error('Failed to load menu.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredItems = items.filter((item) => {
    const cMatch = activeCat === 'all' || String(item.categoryId?._id || item.categoryId) === String(activeCat);
    const q = search.trim().toLowerCase();
    const qMatch = !q || item.name.toLowerCase().includes(q) || (item.description || '').toLowerCase().includes(q);
    return cMatch && qMatch;
  });

  async function handleSaveCategory(e) {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingCat) {
        await api.put(`/categories/${editingCat._id}`, catForm);
        toast.success('Category updated.');
      } else {
        await api.post('/categories', catForm);
        toast.success('Category created.');
      }
      setCatModalOpen(false);
      setEditingCat(null);
      setCatForm({ name: '', description: '' });
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not save category.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteCategory(cat) {
    if (!window.confirm(`Delete category "${cat.name}"?`)) return;
    try {
      await api.delete(`/categories/${cat._id}`);
      toast.success('Category deleted.');
      if (activeCat === cat._id) setActiveCat('all');
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Cannot delete category.');
    }
  }

  async function handleImageUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('image', file);
      const res = await api.post('/uploads/image?folder=menu', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setItemForm((prev) => ({ ...prev, image: res.data.data.url }));
      toast.success('Dish photo uploaded.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Image upload failed.');
    } finally {
      setUploading(false);
    }
  }

  function openNewItem() {
    setEditingItem(null);
    setItemForm({
      ...EMPTY_ITEM,
      categoryId: activeCat !== 'all' ? activeCat : categories[0]?._id || '',
    });
    setItemModalOpen(true);
  }

  function openEditItem(item) {
    setEditingItem(item);
    setItemForm({
      name: item.name,
      categoryId: item.categoryId?._id || item.categoryId,
      price: item.price,
      description: item.description || '',
      image: item.image || '',
      foodType: item.foodType || 'veg',
      isAvailable: item.isAvailable,
      isPopular: item.isPopular,
      variants: (item.variants || []).map((v) => ({ name: v.name, price: v.price })),
      baseLabel: item.baseLabel ?? 'Regular',
      addons: (item.addons || []).map((a) => ({ name: a.name, price: a.price })),
    });
    setItemModalOpen(true);
  }

  async function handleSaveItem(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...itemForm, price: Number(itemForm.price) };
      if (editingItem) {
        await api.put(`/menu-items/${editingItem._id}`, payload);
        toast.success('Menu item updated.');
      } else {
        await api.post('/menu-items', payload);
        toast.success('Menu item added.');
      }
      setItemModalOpen(false);
      setEditingItem(null);
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not save menu item.');
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleAvailable(item) {
    try {
      await api.put(`/menu-items/${item._id}`, { isAvailable: !item.isAvailable });
      setItems((prev) => prev.map((i) => (i._id === item._id ? { ...i, isAvailable: !i.isAvailable } : i)));
    } catch (err) {
      toast.error('Failed to update availability.');
    }
  }

  async function handleDeleteItem(item) {
    if (!window.confirm(`Delete "${item.name}" from your menu?`)) return;
    try {
      await api.delete(`/menu-items/${item._id}`);
      toast.success('Menu item deleted.');
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Delete failed.');
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight flex items-center gap-2.5"><StationLogo name="menu" />Menu & Categories</h1>
          <p className="text-sm text-slate-400">Changes reflect immediately in POS and your customer QR menu.</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setEditingCat(null);
              setCatForm({ name: '', description: '' });
              setCatModalOpen(true);
            }}
            className="sd-btn-secondary"
          >
            <FolderPlus className="w-4 h-4" /> Category
          </button>
          <button type="button" onClick={openNewItem} className="sd-btn-primary">
            <Plus className="w-4 h-4" /> Add Menu Item
          </button>
        </div>
      </div>

      {/* Categories Strip */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setActiveCat('all')}
          className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition ${
            activeCat === 'all' ? 'bg-brand-blue border-brand-blue text-white' : 'bg-navy-800 border-subtle text-slate-300'
          }`}
        >
          All Categories ({items.length})
        </button>
        {categories.map((cat) => (
          <div
            key={cat._id}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition ${
              activeCat === cat._id
                ? 'bg-brand-blue/25 border-brand-electric text-white'
                : 'bg-navy-800 border-subtle text-slate-300'
            }`}
          >
            <button type="button" onClick={() => setActiveCat(cat._id)}>
              {cat.name} ({cat.itemCount || 0})
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingCat(cat);
                setCatForm({ name: cat.name, description: cat.description || '' });
                setCatModalOpen(true);
              }}
              className="text-slate-400 hover:text-white ml-1"
              title="Edit category"
            >
              <Edit3 className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => handleDeleteCategory(cat)}
              className="text-slate-400 hover:text-rose-400"
              title="Delete category"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        ))}
      </div>

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          className="sd-input pl-10"
          placeholder="Search menu items..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {loading ? (
        <CardsSkeleton variant="food" count={6} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4" />
      ) : filteredItems.length === 0 ? (
        <EmptyState
          icon={UtensilsCrossed}
          title="No menu items yet"
          description={
            categories.length === 0
              ? 'Start by creating your first category (e.g., Coffee, Burgers, Starters), then add menu items.'
              : 'Click "Add Menu Item" to add dishes to your menu.'
          }
          action={
            categories.length === 0 ? (
              <button type="button" onClick={() => setCatModalOpen(true)} className="sd-btn-primary">
                Create Category
              </button>
            ) : (
              <button type="button" onClick={openNewItem} className="sd-btn-primary">
                Add Menu Item
              </button>
            )
          }
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredItems.map((item) => (
            <div
              key={item._id}
              className={`sd-card sd-lift p-4 flex flex-col justify-between gap-3 ${!item.isAvailable ? 'opacity-65' : ''}`}
            >
              <div className="flex gap-3">
                {item.image ? (
                  <img src={resolveAssetUrl(item.image)} alt={item.name} className="w-20 h-20 rounded-xl object-cover border border-subtle shrink-0" />
                ) : (
                  <div className="w-20 h-20 rounded-xl bg-navy-900 border border-subtle flex items-center justify-center text-slate-600 shrink-0">
                    <UtensilsCrossed className="w-6 h-6" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-bold text-white leading-tight truncate">{item.name}</h3>
                    {item.isPopular && <Flame className="w-4 h-4 text-amber-400 shrink-0" title="Popular item" />}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">{item.categoryId?.name || 'Category'}</p>
                  <p className="text-sm font-semibold text-brand-cyan mt-1">{formatMoney(item.price, sym)}</p>
                  {(item.variants?.length > 0 || item.addons?.length > 0) && (
                    <p className="text-[10px] text-slate-500 mt-1">
                      {item.variants?.length || 0} variants · {item.addons?.length || 0} add-ons
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between pt-2.5 border-t border-subtle">
                <button
                  type="button"
                  onClick={() => handleToggleAvailable(item)}
                  className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                    item.isAvailable ? 'text-emerald-400' : 'text-slate-400'
                  }`}
                >
                  {item.isAvailable ? <ToggleRight className="w-5 h-5" /> : <ToggleLeft className="w-5 h-5" />}
                  {item.isAvailable ? 'Active' : 'Disabled'}
                </button>
                <div className="flex items-center gap-1.5">
                  <button type="button" onClick={() => openEditItem(item)} className="sd-btn-secondary !py-1.5 !px-2.5 !text-xs">
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button type="button" onClick={() => handleDeleteItem(item)} className="sd-btn-danger !py-1.5 !px-2.5 !text-xs">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Category Modal */}
      <Modal
        open={catModalOpen}
        onClose={() => setCatModalOpen(false)}
        title={editingCat ? 'Edit Category' : 'New Category'}
        size="sm"
      >
        <form onSubmit={handleSaveCategory} className="space-y-4">
          <div>
            <label className="sd-label">Category Name *</label>
            <input
              required
              className="sd-input"
              placeholder="e.g., Coffee & Brews"
              value={catForm.name}
              onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
            />
          </div>
          <div>
            <label className="sd-label">Description</label>
            <input
              className="sd-input"
              placeholder="Optional short description"
              value={catForm.description}
              onChange={(e) => setCatForm({ ...catForm, description: e.target.value })}
            />
          </div>
          <button type="submit" disabled={saving} className="sd-btn-primary w-full">
            {saving ? 'Saving...' : 'Save Category'}
          </button>
        </form>
      </Modal>

      {/* Menu Item Modal */}
      <Modal
        open={itemModalOpen}
        onClose={() => setItemModalOpen(false)}
        title={editingItem ? 'Edit Menu Item' : 'Add Menu Item'}
        size="lg"
      >
        <form onSubmit={handleSaveItem} className="space-y-4">
          <div className="flex items-center gap-4">
            {itemForm.image ? (
              <img src={resolveAssetUrl(itemForm.image)} alt="Preview" className="w-16 h-16 rounded-xl object-cover border border-subtle" />
            ) : (
              <div className="w-16 h-16 rounded-xl bg-navy-900 border border-dashed border-navy-600 flex items-center justify-center text-slate-500">
                <UtensilsCrossed className="w-5 h-5" />
              </div>
            )}
            <label className="sd-btn-secondary cursor-pointer !text-xs">
              <Upload className="w-4 h-4" /> {uploading ? 'Uploading...' : 'Upload Photo'}
              <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="sd-label">Item Name *</label>
              <input
                required
                className="sd-input"
                placeholder="e.g., Margherita Pizza"
                value={itemForm.name}
                onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })}
              />
            </div>
            <div>
              <label className="sd-label">Category *</label>
              <select
                required
                className="sd-input"
                value={itemForm.categoryId}
                onChange={(e) => setItemForm({ ...itemForm, categoryId: e.target.value })}
              >
                <option value="">Select Category</option>
                {categories.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="sd-label">Base Price ({sym}) *</label>
              <input
                required
                type="number"
                step="0.01"
                min="0"
                className="sd-input"
                value={itemForm.price}
                onChange={(e) => setItemForm({ ...itemForm, price: e.target.value })}
              />
            </div>
            <div>
              <label className="sd-label">Type</label>
              <select
                className="sd-input"
                value={itemForm.foodType}
                onChange={(e) => setItemForm({ ...itemForm, foodType: e.target.value })}
              >
                <option value="veg">Veg</option>
                <option value="non_veg">Non-Veg</option>
                <option value="vegan">Vegan</option>
                <option value="beverage">Beverage</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="sd-label">Description</label>
              <textarea
                rows={2}
                className="sd-input resize-none"
                placeholder="Short appetizing description..."
                value={itemForm.description}
                onChange={(e) => setItemForm({ ...itemForm, description: e.target.value })}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-5">
            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={itemForm.isAvailable}
                onChange={(e) => setItemForm({ ...itemForm, isAvailable: e.target.checked })}
              />
              Visible & available for ordering
            </label>
            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={itemForm.isPopular}
                onChange={(e) => setItemForm({ ...itemForm, isPopular: e.target.checked })}
              />
              Feature in POS Popular Items
            </label>
          </div>

          {/* Variants */}
          <div className="space-y-2 border-t border-subtle pt-3">
            <div className="flex items-center justify-between">
              <span className="sd-label !mb-0">Variants / Sizes (Optional)</span>
              <button
                type="button"
                onClick={() => setItemForm({ ...itemForm, variants: [...itemForm.variants, { name: '', price: '' }] })}
                className="text-xs text-brand-cyan font-semibold hover:underline"
              >
                + Add Variant
              </button>
            </div>
            <button
              type="button"
              onClick={() =>
                setItemForm({
                  ...itemForm,
                  baseLabel: '',
                  variants: [
                    { name: 'Half Plate', price: itemForm.price },
                    { name: 'Full Plate', price: '' },
                  ],
                })
              }
              className="sd-btn-secondary !py-1.5 !text-xs"
            >
              Use Half / Full Plate
            </button>
            {itemForm.variants.length > 0 && (
              <div>
                <label className="sd-label">Name for the base price (empty = only the sizes below)</label>
                <input className="sd-input !py-2" value={itemForm.baseLabel} onChange={(e) => setItemForm({ ...itemForm, baseLabel: e.target.value })} />
              </div>
            )}
            {itemForm.variants.map((v, idx) => (
              <div key={idx} className="flex gap-2">
                <input
                  className="sd-input !py-2"
                  placeholder="e.g., Large / 12 inch"
                  value={v.name}
                  onChange={(e) => {
                    const next = [...itemForm.variants];
                    next[idx].name = e.target.value;
                    setItemForm({ ...itemForm, variants: next });
                  }}
                />
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  className="sd-input !py-2 w-28"
                  placeholder="Price"
                  value={v.price}
                  onChange={(e) => {
                    const next = [...itemForm.variants];
                    next[idx].price = e.target.value;
                    setItemForm({ ...itemForm, variants: next });
                  }}
                />
                <button
                  type="button"
                  onClick={() =>
                    setItemForm({ ...itemForm, variants: itemForm.variants.filter((_, i) => i !== idx) })
                  }
                  className="sd-btn-danger !px-2.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          {/* Add-ons */}
          <div className="space-y-2 border-t border-subtle pt-3">
            <div className="flex items-center justify-between">
              <span className="sd-label !mb-0">Add-ons / Extra Toppings (Optional)</span>
              <button
                type="button"
                onClick={() => setItemForm({ ...itemForm, addons: [...itemForm.addons, { name: '', price: '' }] })}
                className="text-xs text-brand-cyan font-semibold hover:underline"
              >
                + Add Topping
              </button>
            </div>
            {itemForm.addons.map((a, idx) => (
              <div key={idx} className="flex gap-2">
                <input
                  className="sd-input !py-2"
                  placeholder="e.g., Extra Cheese"
                  value={a.name}
                  onChange={(e) => {
                    const next = [...itemForm.addons];
                    next[idx].name = e.target.value;
                    setItemForm({ ...itemForm, addons: next });
                  }}
                />
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  className="sd-input !py-2 w-28"
                  placeholder="Price"
                  value={a.price}
                  onChange={(e) => {
                    const next = [...itemForm.addons];
                    next[idx].price = e.target.value;
                    setItemForm({ ...itemForm, addons: next });
                  }}
                />
                <button
                  type="button"
                  onClick={() => setItemForm({ ...itemForm, addons: itemForm.addons.filter((_, i) => i !== idx) })}
                  className="sd-btn-danger !px-2.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-subtle">
            <button type="button" onClick={() => setItemModalOpen(false)} className="sd-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="sd-btn-primary">
              {saving ? 'Saving...' : 'Save Menu Item'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default MenuPage;
