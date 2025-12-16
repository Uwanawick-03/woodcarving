import { useEffect, useState } from "react";
import { Search, Edit2, Trash2, Plus, Download, Barcode as BarcodeIcon, ArrowUp, ArrowDown } from "lucide-react";
import { api } from "./services/apiClient";
import { messageBox } from "./MessageBoxProvider";

// Module-level counters to avoid calling impure functions during render
// They persist for the session and avoid Date.now()/Math.random() in component code.
let __nextItemCounter = 1000;
let __nextBarcodeCounter = 10000000;

export default function Item() {
  const [items, setItems] = useState([]);

  const [searchTerm, setSearchTerm] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({
    barcode: '',
    name: '',
    type: '',
    woodType: '',
    finishedType: '',
    carved: false,
    cost: '',
    price: '',
    stock: 0,
    minStock: 1,
    sizeValue: '',
    sizeUnit: '',
    supplier: ''
  });

  // Suggestions for select fields
  const itemTypes = ['Decor','Kitchenware','Tool','Accessory','Furniture'];
  const woodTypes = ['Teak','Mahogany','Rosewood','Cedar','Mango'];
  const finishedTypes = ['Polished','Oiled','Unfinished','Varnished'];

  useEffect(() => {
    loadItems();
  }, []);

  const loadItems = async () => {
    try {
      const data = await api.get("/items");
      setItems(data);
    } catch (err) {
      console.error("Failed to load items", err);
      alert("Unable to load items from server");
    }
  };

  const resetForm = () => {
    setForm({ barcode: '', name: '', type: '', woodType: '', finishedType: '', carved: false, cost: '', price: '', stock: 0, minStock: 1, supplier: '', sizeValue: '', sizeUnit: '' });
    setEditingId(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    // validation
    if (!form.name || !form.type || !form.woodType) return alert('Please provide item name, type and wood type.');

    const payload = {
      ...form,
      barcode: form.barcode || generateBarcode(),
      cost: Number(form.cost) || 0,
      price: Number(form.price) || 0,
      stock: Number(form.stock) || 0,
      minStock: Number(form.minStock) || 0
    };

    try {
      if (editingId) {
        const updated = await api.put(`/items/${editingId}`, payload);
        setItems(prev => prev.map(it => it.id === editingId ? updated : it));
      } else {
        const created = await api.post("/items", payload);
        setItems(prev => [...prev, created]);
      }
      resetForm();
    } catch (err) {
      console.error("Failed to save item", err);
      alert(err.message || "Unable to save item");
    }
  };

  const generateBarcode = () => {
    // Simple unique barcode using a module-level counter (stable during session)
    return 'BC' + String(__nextBarcodeCounter++).slice(-8);
  };

  const handleEdit = (it) => {
    setEditingId(it.id);
    setForm({
      barcode: it.barcode || '',
      name: it.name || '',
      type: it.type || '',
      woodType: it.woodType || '',
      finishedType: it.finishedType || '',
      carved: !!it.carved,
      cost: it.cost ?? '',
      price: it.price ?? '',
      stock: it.stock ?? 0,
      minStock: it.minStock ?? 1,
      supplier: it.supplier || '',
      sizeValue: it.sizeValue ?? '',
      sizeUnit: it.sizeUnit ?? ''
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (id) => {
    const confirmed = await messageBox.confirm({ title: 'Delete Item', message: 'Delete item? This cannot be undone.' });
    if (!confirmed) return;
    try {
      await api.delete(`/items/${id}`);
      setItems(prev => prev.filter(i => i.id !== id));
    } catch (err) {
      console.error("Failed to delete item", err);
      alert("Unable to delete item");
    }
  };

  const filtered = items.filter(i =>
    i.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (i.barcode || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
    (i.type || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  const adjustStock = (id, delta) => {
    const val = prompt('Enter quantity to ' + (delta>0 ? 'increase' : 'decrease') + ':', '1');
    if (val === null) return;
    const n = Number(val);
    if (isNaN(n)) return alert('Invalid number');
    setItems(prev => prev.map(it => it.id === id ? { ...it, stock: Math.max(0, (it.stock || 0) + (delta>0 ? n : -n)) } : it));
  };

  const exportCSV = () => {
    const headers = ['barcode','name','type','woodType','finishedType','sizeValue','sizeUnit','carved','cost','price','stock','minStock','supplier'];
    const rows = items.map(it => headers.map(h => JSON.stringify(it[h] ?? '')).join(','));
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'items_export.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="p-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-800">Item Management</h1>
          <p className="text-gray-600">Register items, manage stock and export inventory.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={exportCSV} className="bg-blue-600 text-white px-4 py-2 rounded-lg flex items-center gap-2 hover:bg-blue-700"><Download size={16}/>Export CSV</button>
          <button onClick={() => { setForm(prev => ({ ...prev, barcode: generateBarcode() })); }} className="bg-gray-100 px-3 py-2 rounded-lg flex items-center gap-2"><BarcodeIcon size={16}/>Gen Barcode</button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-1 bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-semibold mb-4">{editingId ? 'Edit Item' : 'Add Item'}</h2>
          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label className="block text-sm text-gray-700 mb-1">Barcode</label>
              <input value={form.barcode} onChange={e => setForm({ ...form, barcode: e.target.value })} className="w-full px-3 py-2 border rounded" />
            </div>
            <div>
              <label className="block text-sm text-gray-700 mb-1">Name *</label>
              <input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className="w-full px-3 py-2 border rounded" />
            </div>
            <div>
              <label className="block text-sm text-gray-700 mb-1">Item Type *</label>
              <select value={form.type} onChange={e => setForm({ ...form, type: e.target.value })} className="w-full px-3 py-2 border rounded">
                <option value="">Select type</option>
                {itemTypes.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm text-gray-700 mb-1">Wood Type *</label>
              <select value={form.woodType} onChange={e => setForm({ ...form, woodType: e.target.value })} className="w-full px-3 py-2 border rounded">
                <option value="">Select wood</option>
                {woodTypes.map(w => <option key={w} value={w}>{w}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm text-gray-700 mb-1">Finished Type</label>
              <select value={form.finishedType} onChange={e => setForm({ ...form, finishedType: e.target.value })} className="w-full px-3 py-2 border rounded">
                <option value="">Select finish</option>
                {finishedTypes.map(f => <option key={f} value={f}>{f}</option>)}
              </select>
            </div>

            <div>
              <label className="block text-sm text-gray-700 mb-1">Size</label>
              <div className="flex gap-2">
                <input value={form.sizeValue} onChange={e => setForm({ ...form, sizeValue: e.target.value })} placeholder="e.g. 12" className="w-1/2 px-3 py-2 border rounded" />
                <select value={form.sizeUnit} onChange={e => setForm({ ...form, sizeUnit: e.target.value })} className="w-1/2 px-3 py-2 border rounded">
                  <option value="">Select unit/category</option>
                  <option value="inches">inches</option>
                  <option value="centimeters">centimeters</option>
                  <option value="Small">Small</option>
                  <option value="Medium">Medium</option>
                  <option value="Large">Large</option>
                </select>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <input id="carved" type="checkbox" checked={form.carved} onChange={e => setForm({ ...form, carved: e.target.checked })} />
              <label htmlFor="carved" className="text-sm text-gray-700">Carved</label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm text-gray-700 mb-1">Cost (LKR)</label>
                <input value={form.cost} onChange={e => setForm({ ...form, cost: e.target.value })} type="number" className="w-full px-3 py-2 border rounded" />
              </div>
              <div>
                <label className="block text-sm text-gray-700 mb-1">Selling Price (LKR)</label>
                <input value={form.price} onChange={e => setForm({ ...form, price: e.target.value })} type="number" className="w-full px-3 py-2 border rounded" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm text-gray-700 mb-1">Stock</label>
                <input value={form.stock} onChange={e => setForm({ ...form, stock: e.target.value })} type="number" className="w-full px-3 py-2 border rounded" />
              </div>
              <div>
                <label className="block text-sm text-gray-700 mb-1">Min Stock</label>
                <input value={form.minStock} onChange={e => setForm({ ...form, minStock: e.target.value })} type="number" className="w-full px-3 py-2 border rounded" />
              </div>
            </div>

            <div>
              <label className="block text-sm text-gray-700 mb-1">Supplier</label>
              <input value={form.supplier} onChange={e => setForm({ ...form, supplier: e.target.value })} className="w-full px-3 py-2 border rounded" />
            </div>

            <div className="flex gap-2 pt-2">
              <button type="submit" className="flex-1 bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700">{editingId ? 'Update' : 'Add'} Item</button>
              {editingId && <button type="button" onClick={resetForm} className="flex-1 border px-4 py-2 rounded">Cancel</button>}
            </div>
          </form>
        </div>

        <div className="lg:col-span-2">
          <div className="mb-4 flex items-center gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-3 text-gray-400" size={18} />
              <input value={searchTerm} onChange={e => setSearchTerm(e.target.value)} placeholder="Search items by name, barcode or type..." className="w-full pl-10 pr-3 py-2 border rounded" />
            </div>
            <div>
              <button onClick={() => { setForm(prev => ({ ...prev, barcode: generateBarcode() })); window.scrollTo({ top: 0, behavior: 'smooth' }); }} className="px-3 py-2 bg-gray-100 rounded flex items-center gap-2"><Plus size={14}/>New Barcode</button>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-100 text-left">
                  <th className="p-3">Barcode</th>
                  <th className="p-3">Name</th>
                  <th className="p-3">Type</th>
                  <th className="p-3">Wood</th>
                  <th className="p-3">Finished</th>
                      <th className="p-3">Size</th>
                  <th className="p-3">Carved</th>
                  <th className="p-3">Price</th>
                  <th className="p-3">Stock</th>
                  <th className="p-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(it => (
                  <tr key={it.id} className="border-b hover:bg-gray-50">
                    <td className="p-3 align-top">{it.barcode}</td>
                    <td className="p-3 align-top">{it.name}</td>
                    <td className="p-3 align-top">{it.type}</td>
                    <td className="p-3 align-top">{it.woodType}</td>
                        <td className="p-3 align-top">{it.finishedType}</td>
                        <td className="p-3 align-top">{it.sizeUnit ? (['Small','Medium','Large'].includes(it.sizeUnit) ? it.sizeUnit : ((it.sizeValue || '') + ' ' + it.sizeUnit)) : '-'}</td>
                        <td className="p-3 align-top">{it.carved ? 'Yes' : 'No'}</td>
                    <td className="p-3 align-top">Rs. {Number(it.price).toLocaleString()}</td>
                    <td className="p-3 align-top">
                      <div className="flex items-center gap-2">
                        <span className={`${it.stock <= (it.minStock ?? 0) ? 'text-red-600 font-semibold' : ''}`}>{it.stock}</span>
                        <button onClick={() => adjustStock(it.id, 1)} className="text-green-600"><ArrowUp size={14}/></button>
                        <button onClick={() => adjustStock(it.id, -1)} className="text-red-600"><ArrowDown size={14}/></button>
                      </div>
                    </td>
                    <td className="p-3 align-top">
                      <div className="flex gap-2">
                        <button onClick={() => handleEdit(it)} className="px-2 py-1 bg-blue-100 rounded"><Edit2 size={14}/></button>
                        <button onClick={() => handleDelete(it.id)} className="px-2 py-1 bg-red-100 rounded"><Trash2 size={14}/></button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr><td colSpan={10} className="p-6 text-center text-gray-500">No items found</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}