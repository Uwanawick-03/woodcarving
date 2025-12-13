import { useState, useEffect } from "react";
import { Search, Edit2, Trash2, Plus, Download, Eye, CheckCircle } from "lucide-react";
import { jsPDF } from 'jspdf';

// Module-level counter for PO ID generation
let __nextPOCounter = 5000;

export default function PurchaseOrder() {
  // Sample items from inventory (normally would come from Item management)
  const availableItems = [
    { id: 'i_1', name: 'Hand-carved Mask', price: 2500 },
    { id: 'i_2', name: 'Wooden Bowl', price: 1500 },
  ];

  // Suppliers loaded from Supplier management (localStorage)
  const [availableSuppliers, setAvailableSuppliers] = useState([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem('suppliers');
      if (raw) setAvailableSuppliers(JSON.parse(raw));
    } catch (err) {
      console.error('Failed to load suppliers from localStorage', err);
    }
  }, []);

  useEffect(() => {
    const handler = (ev) => {
      try {
        setAvailableSuppliers(ev?.detail ?? JSON.parse(localStorage.getItem('suppliers') || '[]'));
      } catch (err) {
        console.error('Failed to parse suppliers update', err);
      }
    };
    const storageHandler = (ev) => { if (ev.key === 'suppliers') handler(ev); };
    window.addEventListener('suppliers_updated', handler);
    window.addEventListener('storage', storageHandler);
    return () => { window.removeEventListener('suppliers_updated', handler); window.removeEventListener('storage', storageHandler); };
  }, []);

  const statuses = ['Draft', 'Placed', 'Confirmed', 'Received', 'Cancelled'];

  const sampleOrders = [
    {
      id: 'po_5000',
      poNumber: 'PO-2025-001',
      supplierId: 's_1',
      supplierName: 'Local Supplier',
      items: [{ itemId: 'i_1', itemName: 'Hand-carved Mask', qty: 5, unitCost: 1200, total: 6000 }],
      orderDate: '2025-11-15',
      expectedDeliveryDate: '2025-11-25',
      status: 'Placed',
      totalAmount: 6000,
      notes: 'Rush order',
    },
    {
      id: 'po_5001',
      poNumber: 'PO-2025-002',
      supplierId: 's_2',
      supplierName: 'Woodcrafts',
      items: [{ itemId: 'i_2', itemName: 'Wooden Bowl', qty: 10, unitCost: 800, total: 8000 }],
      orderDate: '2025-11-10',
      expectedDeliveryDate: '2025-11-20',
      status: 'Received',
      totalAmount: 8000,
      notes: '',
    }
  ];

  const [orders, setOrders] = useState(() => {
    try {
      const raw = localStorage.getItem('purchase_orders');
      if (raw) return JSON.parse(raw);
    } catch (err) {
      console.error('Failed to parse purchase_orders from localStorage', err);
    }
    return sampleOrders;
  });

  // persist orders to localStorage so other pages can read them (e.g., GRN)
  useEffect(() => {
    try {
      localStorage.setItem('purchase_orders', JSON.stringify(orders));
      // notify other parts of the app in same window
      try {
        window.dispatchEvent(new CustomEvent('purchase_orders_updated', { detail: orders }));
      } catch (err) {
        console.error('Failed to dispatch purchase_orders_updated', err);
      }
    } catch (err) {
      console.error('Failed to persist purchase_orders to localStorage', err);
    }
  }, [orders]);

  const [searchTerm, setSearchTerm] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({
    supplierId: '',
    orderDate: new Date().toISOString().split('T')[0],
    expectedDeliveryDate: '',
    status: 'Draft',
    items: [],
    notes: '',
  });

  const [currentItemForm, setCurrentItemForm] = useState({
    itemId: '',
    qty: 1,
    unitCost: '',
  });

  const resetForm = () => {
    setForm({
      supplierId: '',
      orderDate: new Date().toISOString().split('T')[0],
      expectedDeliveryDate: '',
      status: 'Draft',
      items: [],
      notes: '',
    });
    setCurrentItemForm({ itemId: '', qty: 1, unitCost: '' });
    setEditingId(null);
  };

  const addItemToForm = () => {
    if (!currentItemForm.itemId || !currentItemForm.qty || !currentItemForm.unitCost) {
      return alert('Please provide item, quantity and unit cost.');
    }
    const item = availableItems.find(i => i.id === currentItemForm.itemId);
    if (!item) return;
    const newItem = {
      itemId: currentItemForm.itemId,
      itemName: item.name,
      qty: Number(currentItemForm.qty),
      unitCost: Number(currentItemForm.unitCost),
      total: Number(currentItemForm.qty) * Number(currentItemForm.unitCost),
    };
    setForm(prev => ({
      ...prev,
      items: [...prev.items, newItem],
    }));
    setCurrentItemForm({ itemId: '', qty: 1, unitCost: '' });
  };

  const removeItemFromForm = (idx) => {
    setForm(prev => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== idx),
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.supplierId || form.items.length === 0) {
      return alert('Please select supplier and add at least one item.');
    }

    const totalAmount = form.items.reduce((s, it) => s + it.total, 0);
    const supplier = availableSuppliers.find(s => s.id === form.supplierId);

    if (editingId) {
      setOrders(prev => prev.map(o => o.id === editingId ? {
        ...o,
        supplierId: form.supplierId,
        supplierName: supplier?.name || '',
        items: form.items,
        orderDate: form.orderDate,
        expectedDeliveryDate: form.expectedDeliveryDate,
        status: form.status,
        totalAmount,
        notes: form.notes,
      } : o));
      resetForm();
      return;
    }

    const newPO = {
      id: `po_${__nextPOCounter++}`,
      poNumber: `PO-2025-${String(orders.length + 1).padStart(3, '0')}`,
      supplierId: form.supplierId,
      supplierName: supplier?.name || '',
      items: form.items,
      orderDate: form.orderDate,
      expectedDeliveryDate: form.expectedDeliveryDate,
      status: form.status,
      totalAmount,
      notes: form.notes,
    };
    setOrders(prev => [...prev, newPO]);
    resetForm();
  };

  const handleEdit = (order) => {
    setEditingId(order.id);
    setForm({
      supplierId: order.supplierId,
      orderDate: order.orderDate,
      expectedDeliveryDate: order.expectedDeliveryDate,
      status: order.status,
      items: order.items,
      notes: order.notes,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = (id) => {
    if (!confirm('Delete PO? This cannot be undone.')) return;
    setOrders(prev => prev.filter(o => o.id !== id));
  };

  const handleStatusChange = (id, newStatus) => {
    if (!id) return;
    console.log(`[PO] Changing PO status: id=${id}, newStatus=${newStatus}`);
    setOrders(prev => {
      const updated = prev.map(o => {
        if (o.id === id) {
          console.log(`[PO] Updated order ${id} from ${o.status} to ${newStatus}`);
          return { ...o, status: newStatus };
        }
        return o;
      });
      return updated;
    });
  };

  const filtered = orders.filter(o =>
    o.poNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
    o.supplierName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    o.status.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const formatCurrency = (val) => {
    if (!val) return 'Rs. 0';
    return `Rs. ${Number(val).toLocaleString('en-LK')}`;
  };

  const getStatusColor = (status) => {
    const colors = {
      'Draft': 'bg-gray-100 text-gray-800',
      'Placed': 'bg-blue-100 text-blue-800',
      'Confirmed': 'bg-yellow-100 text-yellow-800',
      'Received': 'bg-green-100 text-green-800',
      'Cancelled': 'bg-red-100 text-red-800',
    };
    return colors[status] || 'bg-gray-100 text-gray-800';
  };
  const generatePDFContent = (order) => {
    // Build a simple structure to render into the PDF
    const lines = [];
    lines.push('PURCHASE ORDER');
    lines.push('');
    lines.push(`PO Number: ${order.poNumber}`);
    lines.push(`Date: ${new Date().toLocaleDateString('en-LK')}`);
    lines.push('');
    lines.push(`Supplier: ${order.supplierName}`);
    lines.push('');
    lines.push('Order Details:');
    lines.push(`  Order Date: ${order.orderDate}`);
    lines.push(`  Expected Delivery: ${order.expectedDeliveryDate}`);
    lines.push(`  Status: ${order.status}`);
    lines.push('');
    lines.push('Items:');
    order.items.forEach(it => {
      lines.push(`  - ${it.itemName} | Qty: ${it.qty} | Unit: ${formatCurrency(it.unitCost)} | Total: ${formatCurrency(it.total)}`);
    });
    lines.push('');
    lines.push(`Notes: ${order.notes || 'None'}`);
    lines.push('');
    lines.push(`Total Amount: ${formatCurrency(order.totalAmount)}`);
    lines.push('');
    lines.push(`Generated: ${new Date().toLocaleString('en-LK')}`);
    return lines;
  };

  const exportPDF = (order) => {
    try {
      const doc = new jsPDF({ unit: 'pt', format: 'a4' });
      const lines = generatePDFContent(order);
      const margin = 40;
      let cursorY = 40;
      doc.setFontSize(14);
      lines.forEach((ln, idx) => {
        if (idx === 0) {
          doc.setFontSize(16);
          doc.text(ln, margin, cursorY);
          cursorY += 18;
          doc.setFontSize(11);
        } else {
          // wrap long lines if necessary
          const split = doc.splitTextToSize(ln, 520);
          doc.text(split, margin, cursorY);
          cursorY += split.length * 12 + 4;
        }
        if (cursorY > 750) { doc.addPage(); cursorY = 40; }
      });
      doc.save(`${order.poNumber}.pdf`);
    } catch (err) {
      console.error('PDF export failed', err);
      alert('Failed to generate PDF.');
    }
  };

  return (
    <div className="p-8">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-800">Purchase Orders</h1>
        <p className="text-gray-600">Create and manage purchase orders from suppliers (all amounts in LKR)</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Form */}
        <div className="lg:col-span-1 bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-semibold mb-4">{editingId ? 'Edit PO' : 'Create PO'}</h2>
          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label className="block text-sm text-gray-700 mb-1">Supplier *</label>
              <select
                value={form.supplierId}
                onChange={e => setForm({ ...form, supplierId: e.target.value })}
                className="w-full px-3 py-2 border rounded"
              >
                <option value="">Select supplier</option>
                {availableSuppliers.map(s => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm text-gray-700 mb-1">Order Date</label>
              <input
                type="date"
                value={form.orderDate}
                onChange={e => setForm({ ...form, orderDate: e.target.value })}
                className="w-full px-3 py-2 border rounded"
              />
            </div>

            <div>
              <label className="block text-sm text-gray-700 mb-1">Expected Delivery</label>
              <input
                type="date"
                value={form.expectedDeliveryDate}
                onChange={e => setForm({ ...form, expectedDeliveryDate: e.target.value })}
                className="w-full px-3 py-2 border rounded"
              />
            </div>

            <div>
              <label className="block text-sm text-gray-700 mb-1">Status</label>
              <select
                value={form.status}
                onChange={e => setForm({ ...form, status: e.target.value })}
                className="w-full px-3 py-2 border rounded"
              >
                {statuses.map(s => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm text-gray-700 mb-1">Notes</label>
              <textarea
                value={form.notes}
                onChange={e => setForm({ ...form, notes: e.target.value })}
                rows={2}
                className="w-full px-3 py-2 border rounded"
              />
            </div>

            {/* Inline Item Addition */}
            <div className="bg-blue-50 p-3 rounded border border-blue-200">
              <h3 className="text-sm font-semibold mb-2">Add Item to PO</h3>
              <div className="space-y-2">
                <div>
                  <label className="block text-xs text-gray-700 mb-1">Item *</label>
                  <select
                    value={currentItemForm.itemId}
                    onChange={e => setCurrentItemForm({ ...currentItemForm, itemId: e.target.value })}
                    className="w-full px-3 py-2 border rounded text-sm"
                  >
                    <option value="">Select item</option>
                    {availableItems.map(it => (
                      <option key={it.id} value={it.id}>{it.name}</option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs text-gray-700 mb-1">Qty</label>
                    <input
                      type="number"
                      min="1"
                      value={currentItemForm.qty}
                      onChange={e => setCurrentItemForm({ ...currentItemForm, qty: e.target.value })}
                      className="w-full px-3 py-2 border rounded text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-700 mb-1">Unit Cost (LKR)</label>
                    <input
                      type="number"
                      min="0"
                      value={currentItemForm.unitCost}
                      onChange={e => setCurrentItemForm({ ...currentItemForm, unitCost: e.target.value })}
                      className="w-full px-3 py-2 border rounded text-sm"
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={addItemToForm}
                  className="w-full px-2 py-2 bg-blue-600 text-white rounded text-sm hover:bg-blue-700"
                >
                  + Add Item
                </button>
              </div>
            </div>

            {/* Items List */}
            {form.items.length > 0 && (
              <div className="bg-gray-50 p-3 rounded border">
                <h3 className="text-sm font-semibold mb-2">Items in PO ({form.items.length})</h3>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {form.items.map((it, idx) => (
                    <div key={idx} className="flex justify-between items-center text-xs bg-white p-2 rounded border">
                      <div>
                        <div className="font-semibold">{it.itemName}</div>
                        <div className="text-gray-600">Qty: {it.qty} × {formatCurrency(it.unitCost)} = {formatCurrency(it.total)}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeItemFromForm(idx)}
                        className="text-red-600 hover:text-red-800 font-bold"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
                <div className="mt-2 pt-2 border-t text-sm font-semibold">
                  Total: {formatCurrency(form.items.reduce((s, it) => s + it.total, 0))}
                </div>
              </div>
            )}

            <div className="flex gap-2 pt-2">
              <button
                type="submit"
                className="flex-1 bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700"
              >
                {editingId ? 'Update' : 'Create'} PO
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="flex-1 border px-4 py-2 rounded"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </div>

        {/* List */}
        <div className="lg:col-span-2">
          <div className="mb-4 relative">
            <Search className="absolute left-3 top-3 text-gray-400" size={18} />
            <input
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder="Search by PO number, supplier or status..."
              className="w-full pl-10 pr-3 py-2 border rounded"
            />
          </div>

          <div className="bg-white rounded-lg shadow overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-100 text-left">
                  <th className="p-3">PO Number</th>
                  <th className="p-3">Supplier</th>
                  <th className="p-3">Order Date</th>
                  <th className="p-3">Expected Delivery</th>
                  <th className="p-3">Total Amount</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(order => (
                  <tr key={order.id} className="border-b hover:bg-gray-50">
                    <td className="p-3 font-semibold">{order.poNumber}</td>
                    <td className="p-3">{order.supplierName}</td>
                    <td className="p-3">{order.orderDate}</td>
                    <td className="p-3">{order.expectedDeliveryDate}</td>
                    <td className="p-3 font-semibold">{formatCurrency(order.totalAmount)}</td>
                    <td className="p-3">
                      <select
                        value={order.status}
                        onChange={e => handleStatusChange(order.id, e.target.value)}
                        className={`px-2 py-1 rounded text-xs font-semibold border-0 cursor-pointer ${getStatusColor(order.status)}`}
                      >
                        {statuses.map(s => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </td>
                    <td className="p-3">
                      <div className="flex gap-2 flex-wrap">
                        <button
                          onClick={() => alert(`PO Details:\n${order.poNumber}\n\nItems:\n${order.items.map(it => `${it.itemName} × ${it.qty} = ${formatCurrency(it.total)}`).join('\n')}\n\nTotal: ${formatCurrency(order.totalAmount)}`)}
                          title="View Details"
                          className="px-2 py-1 bg-blue-100 rounded hover:bg-blue-200"
                        >
                          <Eye size={14} />
                        </button>
                        <button
                          onClick={() => exportPDF(order)}
                          title="Export as PDF"
                          className="px-2 py-1 bg-green-100 rounded hover:bg-green-200"
                        >
                          <Download size={14} />
                        </button>
                        {order.status !== 'Received' && order.status !== 'Cancelled' && (
                          <button
                            onClick={() => handleStatusChange(order.id, 'Received')}
                            title="Mark as Received"
                            className="px-2 py-1 bg-green-100 rounded hover:bg-green-200"
                          >
                            <CheckCircle size={14} />
                          </button>
                        )}
                        <button
                          onClick={() => handleEdit(order)}
                          className="px-2 py-1 bg-blue-100 rounded hover:bg-blue-200"
                        >
                          <Edit2 size={14} />
                        </button>
                        <button
                          onClick={() => handleDelete(order.id)}
                          className="px-2 py-1 bg-red-100 rounded hover:bg-red-200"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={7} className="p-6 text-center text-gray-500">
                      No purchase orders found
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="mt-4 text-sm text-gray-600">
            Showing <span className="font-semibold">{filtered.length}</span> of <span className="font-semibold">{orders.length}</span> POs
          </div>
        </div>
      </div>
    </div>
  );
}
