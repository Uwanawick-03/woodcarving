import { useState, useEffect } from 'react';
import { Search, Edit2, Trash2, Download, Plus, Eye } from 'lucide-react';
import { jsPDF } from 'jspdf';

// Module counter for GRN id
let __nextGRNCounter = 3000;

export default function Grn() {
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
        console.error('Failed to parse suppliers update for GRN', err);
      }
    };
    const storageHandler = (ev) => { if (ev.key === 'suppliers') handler(ev); };
    window.addEventListener('suppliers_updated', handler);
    window.addEventListener('storage', storageHandler);
    return () => { window.removeEventListener('suppliers_updated', handler); window.removeEventListener('storage', storageHandler); };
  }, []);

  const [grns, setGrns] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [editingId, setEditingId] = useState(null);

  const [form, setForm] = useState({
    supplierId: '',
    receivedDate: new Date().toISOString().split('T')[0],
    poId: '',
    poNumber: '',
    items: [],
    notes: '',
  });

  const [availablePOs, setAvailablePOs] = useState([]);

  // load POs from localStorage (written by PurchaseOrder.jsx)
  useEffect(() => {
    try {
      const raw = localStorage.getItem('purchase_orders');
      if (raw) {
        const parsed = JSON.parse(raw);
        // show only POs that are marked Received (available to create GRN from)
        setAvailablePOs(parsed.filter(p => p.status === 'Received'));
      }
    } catch (err) {
      console.error('Failed to load purchase_orders for GRN', err);
    }
  }, []);

  // Listen for updates to purchase_orders (same-window custom event) or storage events (cross-window)
  useEffect(() => {
    const handler = (ev) => {
      try {
        const orders = ev?.detail ?? JSON.parse(localStorage.getItem('purchase_orders') || '[]');
        setAvailablePOs((orders || []).filter(p => p.status === 'Received'));
      } catch (err) {
        console.error('Failed to handle purchase_orders_updated for GRN', err);
      }
    };
    const storageHandler = (ev) => {
      if (ev.key === 'purchase_orders') handler(ev);
    };
    window.addEventListener('purchase_orders_updated', handler);
    window.addEventListener('storage', storageHandler);
    return () => {
      window.removeEventListener('purchase_orders_updated', handler);
      window.removeEventListener('storage', storageHandler);
    };
  }, []);

  const resetForm = () => {
    setForm({ supplierId: '', receivedDate: new Date().toISOString().split('T')[0], poId: '', poNumber: '', items: [], notes: '' });
    setEditingId(null);
  };

  const updateItemField = (idx, field, value) => {
    setForm(prev => ({
      ...prev,
      items: prev.items.map((it, i) => i === idx ? { ...it, [field]: value } : it),
    }));
  };

  const removeItem = (idx) => {
    setForm(prev => ({ ...prev, items: prev.items.filter((_, i) => i !== idx) }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.poId) return alert('Please select a Purchase Order');
    if (form.items.length === 0) return alert('Add at least one received item');
    if (form.items.some(it => it.receivedQty === 0 || it.confirmedQty === 0)) {
      return alert('All items must have received qty and confirmed qty greater than 0');
    }

    const totalAmount = form.items.reduce((s, it) => s + (it.confirmedQty * it.unitCost), 0);

    if (editingId) {
      setGrns(prev => prev.map(g => g.id === editingId ? { ...g, ...form, totalAmount } : g));
      resetForm();
      return;
    }

    const newGrn = {
      id: `grn_${__nextGRNCounter++}`,
      grnNumber: `GRN-2025-${String(grns.length + 1).padStart(3, '0')}`,
      supplierId: form.supplierId,
      supplierName: availableSuppliers.find(s => s.id === form.supplierId)?.name || '',
      poId: form.poId,
      poNumber: form.poNumber,
      receivedDate: form.receivedDate,
      items: form.items,
      totalAmount,
      notes: form.notes,
    };
    setGrns(prev => [...prev, newGrn]);

    // If the GRN was created against a PO, mark that PO as Received in localStorage
    if (form.poId) {
      try {
        const raw = localStorage.getItem('purchase_orders');
        if (raw) {
          const parsed = JSON.parse(raw);
          console.log(`[GRN] Before update: ${parsed.length} POs. Marking PO id=${form.poId} as Received.`);
          const updated = parsed.map(po => {
            if (po.id === form.poId) {
              console.log(`[GRN] Updated PO ${po.id} status from ${po.status} to Received`);
              return { ...po, status: 'Received' };
            }
            return po;
          });
          console.log(`[GRN] After update: ${updated.length} POs. Received count: ${updated.filter(p => p.status === 'Received').length}`);
          localStorage.setItem('purchase_orders', JSON.stringify(updated));
          setAvailablePOs(updated);
        }
      } catch (err) {
        console.error('Failed to update purchase_orders after creating GRN', err);
      }
    }

    resetForm();
  };

  const handleEdit = (g) => {
    setEditingId(g.id);
    setForm({ supplierId: g.supplierId, receivedDate: g.receivedDate, poNumber: g.poNumber || '', items: g.items, notes: g.notes || '' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = (id) => {
    if (!confirm('Delete GRN?')) return;
    setGrns(prev => prev.filter(g => g.id !== id));
  };

  const filtered = grns.filter(g =>
    g.grnNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
    g.supplierName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (g.poNumber || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  const formatCurrency = (val) => val ? `Rs. ${Number(val).toLocaleString('en-LK')}` : 'Rs. 0';

  const generatePDF = (g) => {
    try {
      const doc = new jsPDF({ unit: 'pt', format: 'a4' });
      const margin = 40;
      let y = 40;
      doc.setFontSize(16);
      doc.text('GOODS RECEIVED NOTE (GRN)', margin, y);
      y += 22;
      doc.setFontSize(11);
      doc.text(`GRN: ${g.grnNumber}`, margin, y);
      doc.text(`Date: ${g.receivedDate}`, margin + 300, y);
      y += 16;
      doc.text(`Supplier: ${g.supplierName}`, margin, y);
      doc.text(`PO: ${g.poNumber || '—'}`, margin + 300, y);
      y += 18;
      doc.text('Items:', margin, y);
      y += 14;
      g.items.forEach(it => {
        const line = `${it.itemName} | Ordered: ${it.orderedQty} | Received: ${it.receivedQty} | Confirmed: ${it.confirmedQty} × ${formatCurrency(it.unitCost)} = ${formatCurrency(it.confirmedQty * it.unitCost)}`;
        const split = doc.splitTextToSize(line, 500);
        doc.text(split, margin, y);
        y += split.length * 12 + 6;
        if (y > 750) { doc.addPage(); y = 40; }
      });
      y += 6;
      doc.text(`Total: ${formatCurrency(g.totalAmount)}`, margin, y);
      y += 18;
      doc.text(`Notes: ${g.notes || 'None'}`, margin, y);
      doc.save(`${g.grnNumber}.pdf`);
    } catch (err) {
      console.error(err);
      alert('Failed to generate PDF');
    }
  };

  return (
    <div className="p-8">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-800">Goods Received Notes (GRN)</h1>
        <p className="text-gray-600">Record received goods against purchase orders or ad-hoc receipts.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-1 bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-semibold mb-4">{editingId ? 'Edit GRN' : 'New GRN'}</h2>
          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label className="block text-sm text-gray-700 mb-1">Supplier</label>
              <input readOnly value={availablePOs.find(p => p.id === form.poId)?.supplierName || ''} className="w-full px-3 py-2 border rounded bg-gray-50" />
            </div>

            <div>
              <label className="block text-sm text-gray-700 mb-1">Received Date</label>
              <input type="date" value={form.receivedDate} onChange={e => setForm({ ...form, receivedDate: e.target.value })} className="w-full px-3 py-2 border rounded" />
            </div>

            <div>
              <label className="block text-sm text-gray-700 mb-1">Purchase Order *</label>
              <select value={form.poId} onChange={e => {
                const val = e.target.value;
                if (!val) {
                  // clear selection
                  setForm(prev => ({ ...prev, poId: '', poNumber: '', supplierId: '', items: [] }));
                  return;
                }
                // find PO by id
                const po = availablePOs.find(p => p.id === val);
                if (po) {
                  // populate supplier and items from PO with ordered qty, received qty (default 0), and confirmed qty (default 0)
                  setForm(prev => ({
                    ...prev,
                    poId: po.id,
                    poNumber: po.poNumber,
                    supplierId: po.supplierId || prev.supplierId,
                    items: (po.items || []).map(it => ({
                      itemId: it.itemId,
                      itemName: it.itemName,
                      orderedQty: it.qty,
                      receivedQty: 0,
                      confirmedQty: 0,
                      unitCost: it.unitCost,
                    }))
                  }));
                }
              }} className="w-full px-3 py-2 border rounded">
                <option value="">-- Select PO --</option>
                {availablePOs.map(po => <option key={po.id} value={po.id}>{po.poNumber} — {po.supplierName}</option>)}
              </select>
            </div>

            {form.items.length > 0 && (
              <div className="bg-gray-50 p-3 rounded border">
                <h3 className="text-sm font-semibold mb-2">PO Items ({form.items.length})</h3>
                <div className="space-y-3 max-h-64 overflow-y-auto">
                  {form.items.map((it, idx) => (
                    <div key={idx} className="bg-white p-3 rounded border border-gray-200">
                      <div className="font-semibold text-sm mb-2">{it.itemName}</div>
                      <div className="grid grid-cols-3 gap-2 mb-2 text-xs">
                        <div>
                          <label className="text-gray-600 block mb-1">Ordered Qty</label>
                          <input type="number" readOnly value={it.orderedQty} className="w-full px-2 py-1 border rounded bg-gray-100 font-semibold" />
                        </div>
                        <div>
                          <label className="text-gray-600 block mb-1">Received Qty *</label>
                          <input
                            type="number"
                            min="0"
                            value={it.receivedQty}
                            onChange={e => updateItemField(idx, 'receivedQty', Number(e.target.value))}
                            className="w-full px-2 py-1 border rounded text-sm"
                            placeholder="0"
                          />
                        </div>
                        <div>
                          <label className="text-gray-600 block mb-1">Confirmed Qty *</label>
                          <input
                            type="number"
                            min="0"
                            max={it.receivedQty}
                            value={it.confirmedQty}
                            onChange={e => updateItemField(idx, 'confirmedQty', Number(e.target.value))}
                            className="w-full px-2 py-1 border rounded text-sm"
                            placeholder="0"
                          />
                        </div>
                      </div>
                      <div className="text-xs text-gray-600 mb-2">
                        Unit Cost: {formatCurrency(it.unitCost)} | Confirmed Total: {formatCurrency(it.confirmedQty * it.unitCost)}
                      </div>
                      {it.receivedQty !== it.orderedQty && (
                        <div className="text-xs text-orange-600 mb-2">
                          ⚠ Variance: Ordered {it.orderedQty} but received {it.receivedQty}
                        </div>
                      )}
                      <button type="button" onClick={() => removeItem(idx)} className="text-xs text-red-600 hover:text-red-800 font-bold">Remove</button>
                    </div>
                  ))}
                </div>
                <div className="mt-2 pt-2 border-t text-sm font-semibold">
                  Ordered Total: {formatCurrency(form.items.reduce((s, it) => s + (it.orderedQty * it.unitCost), 0))} | Confirmed Total: {formatCurrency(form.items.reduce((s, it) => s + (it.confirmedQty * it.unitCost), 0))}
                </div>
              </div>
            )}

            <div>
              <label className="block text-sm text-gray-700 mb-1">Notes</label>
              <textarea value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} rows={2} className="w-full px-3 py-2 border rounded" />
            </div>

            <div className="flex gap-2 pt-2">
              <button type="submit" className="flex-1 bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700">{editingId ? 'Update' : 'Create'} GRN</button>
              {editingId && (<button type="button" onClick={resetForm} className="flex-1 border px-4 py-2 rounded">Cancel</button>)}
            </div>
          </form>
        </div>

        <div className="lg:col-span-2">
          <div className="mb-4 relative">
            <Search className="absolute left-3 top-3 text-gray-400" size={18} />
            <input value={searchTerm} onChange={e => setSearchTerm(e.target.value)} placeholder="Search by GRN, supplier or PO..." className="w-full pl-10 pr-3 py-2 border rounded" />
          </div>

          <div className="bg-white rounded-lg shadow overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-100 text-left">
                  <th className="p-3">GRN #</th>
                  <th className="p-3">Supplier</th>
                  <th className="p-3">PO #</th>
                  <th className="p-3">Received</th>
                  <th className="p-3">Total</th>
                  <th className="p-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(g => (
                  <tr key={g.id} className="border-b hover:bg-gray-50">
                    <td className="p-3 font-semibold">{g.grnNumber}</td>
                    <td className="p-3">{g.supplierName}</td>
                    <td className="p-3">{g.poNumber || '—'}</td>
                    <td className="p-3">{g.receivedDate}</td>
                    <td className="p-3 font-semibold">{formatCurrency(g.totalAmount)}</td>
                    <td className="p-3">
                      <div className="flex gap-2">
                        <button
                          onClick={() => {
                            const itemsDetail = g.items.map(it => `${it.itemName}\n  Ordered: ${it.orderedQty} | Received: ${it.receivedQty} | Confirmed: ${it.confirmedQty}`).join('\n\n');
                            alert(`GRN Details:\n${g.grnNumber}\n\nItems:\n${itemsDetail}\n\nConfirmed Total: ${formatCurrency(g.totalAmount)}`);
                          }}
                          className="px-2 py-1 bg-blue-100 rounded hover:bg-blue-200"
                          title="View"
                        >
                          <Eye size={14} />
                        </button>
                        <button onClick={() => generatePDF(g)} className="px-2 py-1 bg-green-100 rounded hover:bg-green-200" title="Export PDF"><Download size={14} /></button>
                        <button onClick={() => handleEdit(g)} className="px-2 py-1 bg-blue-100 rounded hover:bg-blue-200"><Edit2 size={14} /></button>
                        <button onClick={() => handleDelete(g.id)} className="px-2 py-1 bg-red-100 rounded hover:bg-red-200"><Trash2 size={14} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr><td colSpan={6} className="p-6 text-center text-gray-500">No GRNs found</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
