import { useState, useEffect } from "react";
import { Search, Edit2, Trash2, Plus, Download, Eye } from "lucide-react";
import { jsPDF } from 'jspdf';

// module-level counter for Sales Order IDs
let __nextSOCounter = 7000;

export default function SalesOrder() {
  const sampleItems = [
    { id: 'i_1', name: 'Hand-carved Mask', price: 2500 },
    { id: 'i_2', name: 'Wooden Bowl', price: 1500 },
  ];

  const sampleOrders = [
    {
      id: 'so_7000',
      soNumber: 'SO-2025-001',
      customerName: 'Retail Customer A',
      items: [{ itemId: 'i_1', itemName: 'Hand-carved Mask', qty: 2, unitPrice: 3000, total: 6000 }],
      orderDate: '2025-11-20',
      status: 'Draft',
      totalAmount: 6000,
      notes: 'Pickup'
    }
  ];

  const [orders, setOrders] = useState(() => {
    try {
      const raw = localStorage.getItem('sales_orders');
      if (raw) return JSON.parse(raw);
    } catch (err) {
      console.error('Failed to load sales_orders', err);
    }
    return sampleOrders;
  });

  useEffect(() => {
    try {
      localStorage.setItem('sales_orders', JSON.stringify(orders));
      try {
        window.dispatchEvent(new CustomEvent('sales_orders_updated', { detail: orders }));
      } catch (err) {
        console.error('Failed to dispatch sales_orders_updated', err);
      }
    } catch (err) {
      console.error('Failed to persist sales_orders', err);
    }
  }, [orders]);

  const [searchTerm, setSearchTerm] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [customers, setCustomers] = useState([]);
  const [customerQuery, setCustomerQuery] = useState('');
  const [showCustomerList, setShowCustomerList] = useState(false);
  const [form, setForm] = useState({
    customerName: '',
    customerId: '',
    orderDate: new Date().toISOString().split('T')[0],
    status: 'Draft',
    items: [],
    notes: ''
  });

  const [currentItem, setCurrentItem] = useState({ itemId: '', qty: 1, unitPrice: '' });

  const resetForm = () => {
    setForm({ customerName: '', customerId: '', orderDate: new Date().toISOString().split('T')[0], status: 'Draft', items: [], notes: '' });
    setCurrentItem({ itemId: '', qty: 1, unitPrice: '' });
    setEditingId(null);
  };

  const addItem = () => {
    if (!currentItem.itemId || !currentItem.qty) return alert('Select item and quantity');
    const it = sampleItems.find(s => s.id === currentItem.itemId);
    if (!it) return;
    const unitPrice = currentItem.unitPrice ? Number(currentItem.unitPrice) : it.price;
    const newItem = { itemId: it.id, itemName: it.name, qty: Number(currentItem.qty), unitPrice, total: Number(currentItem.qty) * unitPrice };
    setForm(prev => ({ ...prev, items: [...prev.items, newItem] }));
    setCurrentItem({ itemId: '', qty: 1, unitPrice: '' });
  };

  const removeItem = (idx) => setForm(prev => ({ ...prev, items: prev.items.filter((_, i) => i !== idx) }));

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.customerName || form.items.length === 0) return alert('Provide customer and at least one item');
    const totalAmount = form.items.reduce((s, it) => s + it.total, 0);
    if (editingId) {
      setOrders(prev => prev.map(o => o.id === editingId ? { ...o, ...form, totalAmount } : o));
      resetForm();
      return;
    }
    const newSo = {
      id: `so_${__nextSOCounter++}`,
      soNumber: `SO-2025-${String(orders.length + 1).padStart(3, '0')}`,
      customerName: form.customerName,
      items: form.items,
      orderDate: form.orderDate,
      status: form.status,
      totalAmount,
      notes: form.notes
    };
    setOrders(prev => [...prev, newSo]);
    resetForm();
  };

  const handleEdit = (so) => {
    setEditingId(so.id);
    setForm({ customerName: so.customerName, orderDate: so.orderDate, status: so.status, items: so.items, notes: so.notes });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = (id) => {
    if (!confirm('Delete Sales Order?')) return;
    setOrders(prev => prev.filter(o => o.id !== id));
  };

  const filtered = orders.filter(o =>
    o.soNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
    o.customerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (o.status || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  // load customers from localStorage (if Customer management persists them)
  useEffect(() => {
    try {
      const raw = localStorage.getItem('customers');
      if (raw) {
        setCustomers(JSON.parse(raw));
        return;
      }
    } catch (err) {
      console.error('Failed to load customers from localStorage', err);
    }
    // fallback sample customers
    setCustomers([
      { id: 'c_1', name: 'Alice Johnson', email: 'alice@example.com' },
      { id: 'c_2', name: 'Bob Williams', email: 'bob@example.com' },
    ]);
  }, []);

  const filteredCustomers = customers.filter(c =>
    c.name.toLowerCase().includes(customerQuery.toLowerCase()) || (c.email || '').toLowerCase().includes(customerQuery.toLowerCase())
  );

  const formatCurrency = (v) => v ? `Rs. ${Number(v).toLocaleString('en-LK')}` : 'Rs. 0';

  const exportPDF = (so) => {
    try {
      const doc = new jsPDF({ unit: 'pt', format: 'a4' });
      let y = 40; const margin = 40;
      doc.setFontSize(16); doc.text('SALES ORDER', margin, y); y += 22;
      doc.setFontSize(11);
      doc.text(`SO: ${so.soNumber}`, margin, y); doc.text(`Date: ${so.orderDate}`, margin + 320, y); y += 18;
      doc.text(`Customer: ${so.customerName}`, margin, y); y += 16;
      doc.text('Items:', margin, y); y += 12;
      so.items.forEach(it => {
        const line = `${it.itemName} — Qty: ${it.qty} × ${formatCurrency(it.unitPrice)} = ${formatCurrency(it.total)}`;
        const split = doc.splitTextToSize(line, 500);
        doc.text(split, margin, y); y += split.length * 12 + 6;
        if (y > 750) { doc.addPage(); y = 40; }
      });
      y += 6; doc.text(`Total: ${formatCurrency(so.totalAmount)}`, margin, y);
      doc.save(`${so.soNumber}.pdf`);
    } catch (err) {
      console.error('Failed to export SO PDF', err);
      alert('Failed to generate PDF');
    }
  };

  return (
    <div className="p-8">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-800">Sales Orders</h1>
        <p className="text-gray-600">Create and manage sales orders (customer-facing orders).</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-1 bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-semibold mb-4">{editingId ? 'Edit Sales Order' : 'Create Sales Order'}</h2>
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="relative">
              <label className="block text-sm text-gray-700 mb-1">Customer *</label>
              {form.customerId ? (
                <div className="flex items-center gap-2">
                  <div className="px-3 py-2 border rounded bg-gray-50 flex-1">{form.customerName}</div>
                  <button type="button" onClick={() => { setForm({ ...form, customerId: '', customerName: '' }); setCustomerQuery(''); }} className="px-3 py-2 border rounded text-sm">Clear</button>
                </div>
              ) : (
                <>
                  <input
                    value={customerQuery}
                    onChange={e => { setCustomerQuery(e.target.value); setShowCustomerList(true); }}
                    onFocus={() => setShowCustomerList(true)}
                    placeholder="Search customers..."
                    className="w-full px-3 py-2 border rounded"
                  />
                  {showCustomerList && (
                    <div className="absolute left-0 right-0 bg-white border rounded mt-1 max-h-48 overflow-y-auto z-50">
                      {filteredCustomers.length === 0 ? (
                        <div className="p-2 text-sm text-gray-500">No customers</div>
                      ) : (
                        filteredCustomers.map(c => (
                          <div key={c.id} onMouseDown={() => {
                            setForm({ ...form, customerId: c.id, customerName: c.name });
                            setCustomerQuery('');
                            setShowCustomerList(false);
                          }} className="px-3 py-2 hover:bg-gray-100 cursor-pointer text-sm">
                            <div className="font-medium">{c.name}</div>
                            <div className="text-xs text-gray-500">{c.email}</div>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
            <div>
              <label className="block text-sm text-gray-700 mb-1">Order Date</label>
              <input type="date" value={form.orderDate} onChange={e => setForm({ ...form, orderDate: e.target.value })} className="w-full px-3 py-2 border rounded" />
            </div>
            <div>
              <label className="block text-sm text-gray-700 mb-1">Status</label>
              <select value={form.status} onChange={e => setForm({ ...form, status: e.target.value })} className="w-full px-3 py-2 border rounded">
                <option>Draft</option>
                <option>Confirmed</option>
                <option>Completed</option>
                <option>Cancelled</option>
              </select>
            </div>

            <div className="bg-blue-50 p-3 rounded border border-blue-200">
              <h3 className="text-sm font-semibold mb-2">Add Item</h3>
              <div className="space-y-2">
                <div>
                  <label className="block text-xs text-gray-700 mb-1">Item</label>
                  <select value={currentItem.itemId} onChange={e => setCurrentItem({ ...currentItem, itemId: e.target.value })} className="w-full px-3 py-2 border rounded text-sm">
                    <option value="">Select item</option>
                    {sampleItems.map(it => <option key={it.id} value={it.id}>{it.name}</option>)}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs text-gray-700 mb-1">Qty</label>
                    <input type="number" min="1" value={currentItem.qty} onChange={e => setCurrentItem({ ...currentItem, qty: e.target.value })} className="w-full px-3 py-2 border rounded text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-700 mb-1">Unit Price (LKR)</label>
                    <input type="number" min="0" value={currentItem.unitPrice} onChange={e => setCurrentItem({ ...currentItem, unitPrice: e.target.value })} className="w-full px-3 py-2 border rounded text-sm" />
                  </div>
                </div>
                <button type="button" onClick={addItem} className="w-full px-2 py-2 bg-blue-600 text-white rounded text-sm hover:bg-blue-700">+ Add Item</button>
              </div>
            </div>

            {form.items.length > 0 && (
              <div className="bg-gray-50 p-3 rounded border">
                <h3 className="text-sm font-semibold mb-2">Items ({form.items.length})</h3>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {form.items.map((it, idx) => (
                    <div key={idx} className="flex justify-between items-center text-xs bg-white p-2 rounded border">
                      <div>
                        <div className="font-semibold">{it.itemName}</div>
                        <div className="text-gray-600">Qty: {it.qty} × {formatCurrency(it.unitPrice)} = {formatCurrency(it.total)}</div>
                      </div>
                      <button type="button" onClick={() => removeItem(idx)} className="text-red-600 hover:text-red-800 font-bold">✕</button>
                    </div>
                  ))}
                </div>
                <div className="mt-2 pt-2 border-t text-sm font-semibold">Total: {formatCurrency(form.items.reduce((s, it) => s + it.total, 0))}</div>
              </div>
            )}

            <div>
              <label className="block text-sm text-gray-700 mb-1">Notes</label>
              <textarea value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} rows={2} className="w-full px-3 py-2 border rounded" />
            </div>

            <div className="flex gap-2 pt-2">
              <button type="submit" className="flex-1 bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700">{editingId ? 'Update' : 'Create'} SO</button>
              {editingId && <button type="button" onClick={resetForm} className="flex-1 border px-4 py-2 rounded">Cancel</button>}
            </div>
          </form>
        </div>

        <div className="lg:col-span-2">
          <div className="mb-4 relative">
            <Search className="absolute left-3 top-3 text-gray-400" size={18} />
            <input value={searchTerm} onChange={e => setSearchTerm(e.target.value)} placeholder="Search by SO number, customer or status..." className="w-full pl-10 pr-3 py-2 border rounded" />
          </div>

          <div className="bg-white rounded-lg shadow overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-100 text-left">
                  <th className="p-3">SO #</th>
                  <th className="p-3">Customer</th>
                  <th className="p-3">Order Date</th>
                  <th className="p-3">Total</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(so => (
                  <tr key={so.id} className="border-b hover:bg-gray-50">
                    <td className="p-3 font-semibold">{so.soNumber}</td>
                    <td className="p-3">{so.customerName}</td>
                    <td className="p-3">{so.orderDate}</td>
                    <td className="p-3 font-semibold">{formatCurrency(so.totalAmount)}</td>
                    <td className="p-3"><span className="px-2 py-1 rounded text-xs bg-gray-100">{so.status}</span></td>
                    <td className="p-3">
                      <div className="flex gap-2">
                        <button onClick={() => alert(`SO Details:\n${so.soNumber}\n\nItems:\n${so.items.map(it => `${it.itemName} × ${it.qty} = ${formatCurrency(it.total)}`).join('\n')}`)} className="px-2 py-1 bg-blue-100 rounded hover:bg-blue-200" title="View"><Eye size={14} /></button>
                        <button onClick={() => exportPDF(so)} className="px-2 py-1 bg-green-100 rounded hover:bg-green-200" title="Export PDF"><Download size={14} /></button>
                        <button onClick={() => handleEdit(so)} className="px-2 py-1 bg-blue-100 rounded hover:bg-blue-200"><Edit2 size={14} /></button>
                        <button onClick={() => handleDelete(so.id)} className="px-2 py-1 bg-red-100 rounded hover:bg-red-200"><Trash2 size={14} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr><td colSpan={6} className="p-6 text-center text-gray-500">No sales orders found</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
