import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { jsPDF } from 'jspdf';

let __nextSupReturnCounter = 8000;

export default function SupplierReturn() {
  const [pos, setPos] = useState([]);
  const [selectedPoId, setSelectedPoId] = useState('');
  const [returnItems, setReturnItems] = useState([]);
  const [returns, setReturns] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [returnMethod, setReturnMethod] = useState('Return to Supplier');
  const [reason, setReason] = useState('');

  useEffect(() => {
    try {
      const raw = localStorage.getItem('purchase_orders');
      const parsed = raw ? JSON.parse(raw) : [];
      setPos(parsed.filter(p => p.status === 'Received' || p.status === 'Delivered' || p.status === 'Completed' || p.status === 'Received')); // eligible POs
    } catch (err) { console.error('Failed to load purchase_orders for supplier returns', err); }

    try {
      const r = localStorage.getItem('supplier_returns');
      if (r) setReturns(JSON.parse(r));
    } catch (err) { console.error('Failed to load supplier_returns', err); }
  }, []);

  useEffect(() => {
    try { localStorage.setItem('supplier_returns', JSON.stringify(returns)); } catch (err) { console.error('Failed to persist supplier_returns', err); }
  }, [returns]);

  useEffect(() => {
    const handler = (ev) => {
      try {
        const src = ev?.detail ?? JSON.parse(localStorage.getItem('purchase_orders') || '[]');
        setPos((src || []).filter(p => p.status === 'Received' || p.status === 'Delivered' || p.status === 'Completed'));
      } catch (err) { console.error('Failed handling purchase_orders update in SupplierReturn', err); }
    };
    const storageHandler = (ev) => { if (ev.key === 'purchase_orders') handler(ev); };
    window.addEventListener('purchase_orders_updated', handler);
    window.addEventListener('storage', storageHandler);
    return () => { window.removeEventListener('purchase_orders_updated', handler); window.removeEventListener('storage', storageHandler); };
  }, []);

  const selectPO = (id) => {
    setSelectedPoId(id);
    const po = pos.find(p => p.id === id);
    if (po) {
      setReturnItems((po.items || []).map(it => ({ ...it, returnQty: 0, reason: '' })));
      setReason('');
      setReturnMethod('Return to Supplier');
    } else setReturnItems([]);
  };

  const updateReturnQty = (idx, val) => {
    setReturnItems(prev => prev.map((it, i) => i === idx ? { ...it, returnQty: Number(val) } : it));
  };

  const updateItemReason = (idx, val) => {
    setReturnItems(prev => prev.map((it, i) => i === idx ? { ...it, reason: val } : it));
  };

  const calculateReturnAmount = () => {
    return returnItems.reduce((s, it) => s + ((Number(it.returnQty) || 0) * (it.unitCost || it.unitPrice || 0)), 0);
  };

  const processReturn = () => {
    if (!selectedPoId) return alert('Select a purchase order to return items from');
    if (!returnItems.some(it => Number(it.returnQty) > 0)) return alert('Enter return quantities');

    const amount = calculateReturnAmount();
    const ret = {
      id: `sret_${__nextSupReturnCounter++}`,
      poId: selectedPoId,
      date: new Date().toISOString().split('T')[0],
      items: returnItems.filter(it => Number(it.returnQty) > 0),
      totalAmount: amount,
      method: returnMethod,
      reason: reason || 'Supplier return',
    };

    // persist return
    setReturns(prev => {
      const next = [...prev, ret];
      try { localStorage.setItem('supplier_returns', JSON.stringify(next)); } catch (err) { console.error(err); }
      return next;
    });

    // update stock: decrement returned qty from items if present
    try {
      const rawItems = localStorage.getItem('items');
      if (rawItems) {
        const allItems = JSON.parse(rawItems);
        const updatedItems = allItems.map(ai => {
          const returned = ret.items.find(r => r.itemId === ai.id || r.itemId === ai.itemId || r.itemName === ai.name || r.itemName === ai.itemName);
          if (returned) {
            return { ...ai, stock: Math.max(0, (Number(ai.stock) || 0) - Number(returned.returnQty)) };
          }
          return ai;
        });
        localStorage.setItem('items', JSON.stringify(updatedItems));
        try { window.dispatchEvent(new CustomEvent('items_updated', { detail: updatedItems })); } catch (err) { console.error(err); }
      }
    } catch (err) { console.error('Failed to update items stock after supplier return', err); }

    // mark PO returned flag
    try {
      const raw = localStorage.getItem('purchase_orders');
      if (raw) {
        const parsed = JSON.parse(raw);
        const updated = parsed.map(p => p.id === selectedPoId ? { ...p, returned: true } : p);
        localStorage.setItem('purchase_orders', JSON.stringify(updated));
        try { window.dispatchEvent(new CustomEvent('purchase_orders_updated', { detail: updated })); } catch (err) { console.error(err); }
      }
    } catch (err) { console.error('Failed to mark purchase order returned', err); }

    alert(`Supplier return recorded. Amount: Rs. ${amount}`);
    setSelectedPoId('');
    setReturnItems([]);
  };

  const exportPDF = (r) => {
    try {
      const doc = new jsPDF({ unit: 'pt', format: 'a4' });
      const margin = 40; let y = 40;
      doc.setFontSize(16); doc.text('SUPPLIER RETURN', margin, y); y += 22;
      doc.setFontSize(11);
      doc.text(`Return ID: ${r.id}`, margin, y); doc.text(`Date: ${r.date}`, margin + 320, y); y += 16;
      doc.text(`PO: ${r.poId}`, margin, y); y += 16;
      doc.text('Items:', margin, y); y += 12;
      r.items.forEach(it => {
        const price = it.unitCost || it.unitPrice || 0;
        const line = `${it.itemName} — Qty Returned: ${it.returnQty} × ${price} = ${Number(it.returnQty) * price}`;
        const split = doc.splitTextToSize(line, 520);
        doc.text(split, margin, y); y += split.length * 12 + 6;
        if (y > 750) { doc.addPage(); y = 40; }
      });
      y += 6; doc.text(`Total Amount: Rs. ${r.totalAmount}`, margin, y);
      doc.save(`${r.id}.pdf`);
    } catch (err) { console.error('Failed to export supplier return PDF', err); alert('Failed to generate PDF'); }
  };

  const filtered = pos.filter(p => (p.poNumber || '').toLowerCase().includes(searchTerm.toLowerCase()) || (p.supplierName || '').toLowerCase().includes(searchTerm.toLowerCase()));

  return (
    <div className="p-8">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-800">Supplier Returns</h1>
        <p className="text-gray-600">Return items to suppliers and record the transaction.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-1 bg-white rounded-lg shadow p-6">
          <div className="mb-3 relative">
            <Search className="absolute left-3 top-3 text-gray-400" size={18} />
            <input value={searchTerm} onChange={e => setSearchTerm(e.target.value)} placeholder="Search PO or supplier..." className="w-full pl-10 pr-3 py-2 border rounded" />
          </div>
          <div className="space-y-2 max-h-[60vh] overflow-y-auto">
            {filtered.map(p => (
              <div key={p.id} onClick={() => selectPO(p.id)} className={`p-3 rounded border cursor-pointer ${selectedPoId === p.id ? 'bg-blue-50 border-blue-200' : 'bg-white'}`}>
                <div className="font-semibold">{p.poNumber} — {p.supplierName}</div>
                <div className="text-xs text-gray-500">Date: {p.orderDate} • Items: {(p.items || []).length}</div>
              </div>
            ))}
            {filtered.length === 0 && (<div className="p-3 text-sm text-gray-500">No eligible purchase orders</div>)}
          </div>
        </div>

        <div className="lg:col-span-2 bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-semibold mb-4">Return Details</h2>
          {selectedPoId ? (
            <>
              <div className="mb-4">
                <div className="text-sm text-gray-600">PO: <span className="font-semibold">{pos.find(p => p.id === selectedPoId)?.poNumber}</span></div>
                <div className="text-sm text-gray-600">Supplier: <span className="font-semibold">{pos.find(p => p.id === selectedPoId)?.supplierName}</span></div>
              </div>

              <div className="space-y-3 mb-4">
                {returnItems.map((it, idx) => (
                  <div key={idx} className="p-3 border rounded">
                    <div className="font-semibold text-sm">{it.itemName}</div>
                    <div className="grid grid-cols-4 gap-2 text-xs mt-2">
                      <div>Received: <span className="font-medium">{it.qty || it.receivedQty || 0}</span></div>
                      <div>Unit Cost: <span className="font-medium">Rs. {it.unitCost || it.unitPrice || 0}</span></div>
                      <div>
                        <label className="block text-xs text-gray-500">Return Qty</label>
                        <input type="number" min="0" max={it.qty || it.receivedQty || 0} value={it.returnQty} onChange={e => updateReturnQty(idx, e.target.value)} className="w-full px-2 py-1 border rounded text-sm" />
                      </div>
                      <div>
                        <label className="block text-xs text-gray-500">Reason</label>
                        <input value={it.reason} onChange={e => updateItemReason(idx, e.target.value)} placeholder="e.g. defective" className="w-full px-2 py-1 border rounded text-sm" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mb-4 grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-gray-700 mb-1">Return Method</label>
                  <select value={returnMethod} onChange={e => setReturnMethod(e.target.value)} className="w-full px-3 py-2 border rounded">
                    <option>Return to Supplier</option>
                    <option>Replacement</option>
                    <option>Credit Note</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm text-gray-700 mb-1">Reason (overall)</label>
                  <input value={reason} onChange={e => setReason(e.target.value)} placeholder="Brief reason for return" className="w-full px-3 py-2 border rounded" />
                </div>
              </div>

              <div className="mb-4 text-sm">
                <div>Total Amount: Rs. {calculateReturnAmount()}</div>
              </div>

              <div className="flex gap-2">
                <button onClick={processReturn} className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700">Process Supplier Return</button>
                <button onClick={() => { const preview = { id: 'PREVIEW', date: new Date().toISOString().split('T')[0], poId: selectedPoId, items: returnItems.filter(it => Number(it.returnQty) > 0), totalAmount: calculateReturnAmount(), method: returnMethod, reason }; exportPDF(preview); }} className="bg-blue-100 px-4 py-2 rounded">Preview PDF</button>
              </div>

            </>
          ) : (
            <div className="text-sm text-gray-500">Select a purchase order to process supplier returns.</div>
          )}

          <div className="mt-6">
            <h3 className="text-sm font-semibold mb-2">Past Supplier Returns</h3>
            <div className="space-y-2 max-h-40 overflow-y-auto">
              {returns.map(r => (
                <div key={r.id} className="p-3 border rounded flex justify-between items-center">
                  <div>
                    <div className="font-semibold">{r.id}</div>
                    <div className="text-xs text-gray-500">PO: {r.poId} • Amount: Rs. {r.totalAmount}</div>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => exportPDF(r)} className="px-2 py-1 bg-green-100 rounded">Download</button>
                    <button onClick={() => alert(`Return ${r.id}\nAmount: Rs. ${r.totalAmount}`)} className="px-2 py-1 bg-blue-100 rounded">View</button>
                  </div>
                </div>
              ))}
              {returns.length === 0 && <div className="text-sm text-gray-500">No supplier returns recorded</div>}
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
