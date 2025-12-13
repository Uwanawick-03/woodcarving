import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { jsPDF } from 'jspdf';

let __nextAdjustmentCounter = 6000;

export default function StockAdjustment() {
  const [items, setItems] = useState([]);
  const [selectedItemId, setSelectedItemId] = useState('');
  const [adjustQty, setAdjustQty] = useState(0);
  const [adjustType, setAdjustType] = useState('Damage (Discard)');
  const [reason, setReason] = useState('');
  const [adjustments, setAdjustments] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    try {
      const raw = localStorage.getItem('items');
      if (raw) setItems(JSON.parse(raw));
    } catch (err) { console.error('Failed to load items for stock adjustments', err); }

    try {
      const rawAdj = localStorage.getItem('stock_adjustments');
      if (rawAdj) setAdjustments(JSON.parse(rawAdj));
    } catch (err) { console.error('Failed to load stock_adjustments', err); }
  }, []);

  useEffect(() => {
    try { localStorage.setItem('stock_adjustments', JSON.stringify(adjustments)); } catch (err) { console.error('Failed to persist stock_adjustments', err); }
  }, [adjustments]);

  useEffect(() => {
    const handler = (ev) => {
      try {
        const src = ev?.detail ?? JSON.parse(localStorage.getItem('items') || '[]');
        setItems(src || []);
      } catch (err) { console.error('Failed handling items update in StockAdjustment', err); }
    };
    const storageHandler = (ev) => { if (ev.key === 'items') handler(ev); };
    window.addEventListener('items_updated', handler);
    window.addEventListener('storage', storageHandler);
    return () => { window.removeEventListener('items_updated', handler); window.removeEventListener('storage', storageHandler); };
  }, []);

  const selectItem = (id) => {
    setSelectedItemId(id);
    setAdjustQty(0);
    setAdjustType('Damage (Discard)');
    setReason('');
  };

  const calculateNewStock = (it, qty) => {
    const cur = Number(it.stock) || 0;
    if (adjustType === 'Damage (Discard)') return Math.max(0, cur - Math.abs(qty));
    if (adjustType === 'Correction (Add)') return cur + Math.abs(qty);
    if (adjustType === 'Correction (Subtract)') return Math.max(0, cur - Math.abs(qty));
    return cur;
  };

  const applyAdjustment = () => {
    if (!selectedItemId) return alert('Select an item to adjust');
    const qty = Number(adjustQty) || 0;
    if (qty <= 0) return alert('Adjustment quantity must be greater than 0');

    const item = items.find(i => i.id === selectedItemId || i.itemId === selectedItemId);
    if (!item) return alert('Selected item not found');

    // protection: if Damage(Discard) ensure we don't subtract more than available
    if (adjustType === 'Damage (Discard)' && qty > (Number(item.stock) || 0)) {
      return alert('Cannot discard more than available stock');
    }

    const newStock = calculateNewStock(item, qty);

    const adj = {
      id: `adj_${__nextAdjustmentCounter++}`,
      itemId: item.id || item.itemId,
      itemName: item.name || item.itemName,
      date: new Date().toISOString().split('T')[0],
      type: adjustType,
      qty: qty,
      reason: reason || '',
      previousStock: Number(item.stock) || 0,
      newStock,
    };

    // persist adjustment
    setAdjustments(prev => {
      const next = [...prev, adj];
      try { localStorage.setItem('stock_adjustments', JSON.stringify(next)); } catch (err) { console.error(err); }
      return next;
    });

    // update items stock
    try {
      const updated = items.map(it => {
        if ((it.id || it.itemId) === (item.id || item.itemId)) return { ...it, stock: newStock };
        return it;
      });
      setItems(updated);
      try { localStorage.setItem('items', JSON.stringify(updated)); } catch (err) { console.error(err); }
      try { window.dispatchEvent(new CustomEvent('items_updated', { detail: updated })); } catch (err) { console.error(err); }
    } catch (err) { console.error('Failed to update item stock after adjustment', err); }

    alert('Stock adjustment applied');
    setSelectedItemId('');
    setAdjustQty(0);
    setReason('');
  };

  const exportPDF = (a) => {
    try {
      const doc = new jsPDF({ unit: 'pt', format: 'a4' });
      const margin = 40; let y = 40;
      doc.setFontSize(16); doc.text('STOCK ADJUSTMENT', margin, y); y += 22;
      doc.setFontSize(11);
      doc.text(`Adjustment: ${a.id}`, margin, y); doc.text(`Date: ${a.date}`, margin + 320, y); y += 16;
      doc.text(`Item: ${a.itemName}`, margin, y); y += 14;
      doc.text(`Type: ${a.type}`, margin, y); y += 12;
      doc.text(`Qty: ${a.qty}`, margin, y); y += 12;
      if (a.reason) { doc.text(`Reason: ${a.reason}`, margin, y); y += 12; }
      doc.text(`Previous Stock: ${a.previousStock} → New Stock: ${a.newStock}`, margin, y);
      doc.save(`${a.id}.pdf`);
    } catch (err) { console.error('Failed to export adjustment PDF', err); alert('Failed to generate PDF'); }
  };

  const filtered = items.filter(i => (i.name || i.itemName || '').toLowerCase().includes(searchTerm.toLowerCase()));

  return (
    <div className="p-8">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-800">Stock Adjustments</h1>
        <p className="text-gray-600">Record damaged or discarded items and correct stock levels.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-1 bg-white rounded-lg shadow p-6">
          <div className="mb-3 relative">
            <Search className="absolute left-3 top-3 text-gray-400" size={18} />
            <input value={searchTerm} onChange={e => setSearchTerm(e.target.value)} placeholder="Search items..." className="w-full pl-10 pr-3 py-2 border rounded" />
          </div>
          <div className="space-y-2 max-h-[60vh] overflow-y-auto">
            {filtered.map(it => (
              <div key={it.id || it.itemId} onClick={() => selectItem(it.id || it.itemId)} className={`p-3 rounded border cursor-pointer ${selectedItemId === (it.id || it.itemId) ? 'bg-blue-50 border-blue-200' : 'bg-white'}`}>
                <div className="font-semibold">{it.name || it.itemName}</div>
                <div className="text-xs text-gray-500">Stock: {it.stock || 0} • Price: Rs. {it.sellingPrice || it.price || 0}</div>
              </div>
            ))}
            {filtered.length === 0 && (<div className="p-3 text-sm text-gray-500">No items found</div>)}
          </div>
        </div>

        <div className="lg:col-span-2 bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-semibold mb-4">Adjustment</h2>
          {selectedItemId ? (
            <>
              <div className="mb-4">
                <div className="text-sm text-gray-600">Item: <span className="font-semibold">{(items.find(i => (i.id||i.itemId) === selectedItemId)?.name) || (items.find(i => (i.id||i.itemId) === selectedItemId)?.itemName)}</span></div>
                <div className="text-sm text-gray-600">Current Stock: <span className="font-semibold">{items.find(i => (i.id||i.itemId) === selectedItemId)?.stock || 0}</span></div>
              </div>

              <div className="grid grid-cols-3 gap-4 mb-4">
                <div>
                  <label className="block text-sm text-gray-700 mb-1">Type</label>
                  <select value={adjustType} onChange={e => setAdjustType(e.target.value)} className="w-full px-3 py-2 border rounded">
                    <option>Damage (Discard)</option>
                    <option>Correction (Add)</option>
                    <option>Correction (Subtract)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm text-gray-700 mb-1">Quantity</label>
                  <input type="number" min="0" value={adjustQty} onChange={e => setAdjustQty(e.target.value)} className="w-full px-3 py-2 border rounded" />
                </div>
                <div>
                  <label className="block text-sm text-gray-700 mb-1">Reason</label>
                  <input value={reason} onChange={e => setReason(e.target.value)} placeholder="e.g. showroom damage" className="w-full px-3 py-2 border rounded" />
                </div>
              </div>

              <div className="mb-4 text-sm">
                <div>New stock if applied: <span className="font-semibold">{calculateNewStock(items.find(i => (i.id||i.itemId) === selectedItemId) || { stock: 0 }, Number(adjustQty) || 0)}</span></div>
              </div>

              <div className="flex gap-2">
                <button onClick={applyAdjustment} className="bg-red-600 text-white px-4 py-2 rounded hover:bg-red-700">Apply Adjustment</button>
                <button onClick={() => { const preview = { id: 'PREVIEW', date: new Date().toISOString().split('T')[0], itemId: selectedItemId, itemName: items.find(i => (i.id||i.itemId) === selectedItemId)?.name || items.find(i => (i.id||i.itemId) === selectedItemId)?.itemName, type: adjustType, qty: adjustQty, reason }; exportPDF(preview); }} className="bg-blue-100 px-4 py-2 rounded">Preview PDF</button>
              </div>
            </>
          ) : (
            <div className="text-sm text-gray-500">Select an item to make a stock adjustment.</div>
          )}

          <div className="mt-6">
            <h3 className="text-sm font-semibold mb-2">Past Adjustments</h3>
            <div className="space-y-2 max-h-40 overflow-y-auto">
              {adjustments.map(a => (
                <div key={a.id} className="p-3 border rounded flex justify-between items-center">
                  <div>
                    <div className="font-semibold">{a.id} — {a.itemName}</div>
                    <div className="text-xs text-gray-500">{a.date} • {a.type} • Qty: {a.qty}</div>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => exportPDF(a)} className="px-2 py-1 bg-green-100 rounded">Download</button>
                    <button onClick={() => alert(`Adjustment ${a.id}\nItem: ${a.itemName}\nNew stock: ${a.newStock}`)} className="px-2 py-1 bg-blue-100 rounded">View</button>
                  </div>
                </div>
              ))}
              {adjustments.length === 0 && <div className="text-sm text-gray-500">No adjustments recorded</div>}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
