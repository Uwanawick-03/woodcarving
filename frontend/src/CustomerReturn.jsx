import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { jsPDF } from 'jspdf';

let __nextReturnCounter = 7000;

export default function CustomerReturn() {
  const [orders, setOrders] = useState([]);
  const [selectedOrderId, setSelectedOrderId] = useState('');
  const [returnItems, setReturnItems] = useState([]);
  const [returns, setReturns] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [refundMethod, setRefundMethod] = useState('Cash');
  const [reason, setReason] = useState('');

  useEffect(() => {
    try {
      const raw = localStorage.getItem('sales_orders');
      const parsed = raw ? JSON.parse(raw) : [];
      // show completed or invoiced orders
      setOrders(parsed.filter(o => o.status === 'Completed' || o.invoiceId));
    } catch (err) { console.error('Failed to load sales_orders for returns', err); }

    try {
      const r = localStorage.getItem('customer_returns');
      if (r) setReturns(JSON.parse(r));
    } catch (err) { console.error('Failed to load customer_returns', err); }
  }, []);

  useEffect(() => {
    try { localStorage.setItem('customer_returns', JSON.stringify(returns)); } catch (err) { console.error('Failed to persist customer_returns', err); }
  }, [returns]);

  useEffect(() => {
    const handler = (ev) => {
      try {
        const src = ev?.detail ?? JSON.parse(localStorage.getItem('sales_orders') || '[]');
        setOrders((src || []).filter(o => o.status === 'Completed' || o.invoiceId));
      } catch (err) { console.error('Failed handling sales_orders update in CustomerReturn', err); }
    };
    const storageHandler = (ev) => { if (ev.key === 'sales_orders') handler(ev); };
    window.addEventListener('sales_orders_updated', handler);
    window.addEventListener('storage', storageHandler);
    return () => { window.removeEventListener('sales_orders_updated', handler); window.removeEventListener('storage', storageHandler); };
  }, []);

  const selectOrder = (id) => {
    setSelectedOrderId(id);
    const ord = orders.find(o => o.id === id);
    if (ord) {
      setReturnItems((ord.items || []).map(it => ({ ...it, returnQty: 0, reason: '' })));
      setReason('');
      setRefundMethod('Cash');
    } else {
      setReturnItems([]);
    }
  };

  const updateReturnQty = (idx, val) => {
    setReturnItems(prev => prev.map((it, i) => i === idx ? { ...it, returnQty: Number(val) } : it));
  };

  const updateItemReason = (idx, val) => {
    setReturnItems(prev => prev.map((it, i) => i === idx ? { ...it, reason: val } : it));
  };

  const calculateRefund = () => {
    return returnItems.reduce((s, it) => s + ((Number(it.returnQty) || 0) * (it.unitPrice || it.unitCost || 0)), 0);
  };

  const processReturn = () => {
    if (!selectedOrderId) return alert('Select an order to process return');
    if (!returnItems.some(it => Number(it.returnQty) > 0)) return alert('Please enter return quantities');

    const refund = calculateRefund();
    const ret = {
      id: `ret_${__nextReturnCounter++}`,
      orderId: selectedOrderId,
      date: new Date().toISOString().split('T')[0],
      items: returnItems.filter(it => Number(it.returnQty) > 0),
      totalRefund: refund,
      refundMethod,
      reason: reason || 'Customer Return',
    };

    // persist return
    setReturns(prev => {
      const next = [...prev, ret];
      try { localStorage.setItem('customer_returns', JSON.stringify(next)); } catch (err) { console.error(err); }
      return next;
    });

    // update stock if items store exists
    try {
      const rawItems = localStorage.getItem('items');
      if (rawItems) {
        const allItems = JSON.parse(rawItems);
        const updatedItems = allItems.map(ai => {
          const returned = ret.items.find(r => r.itemId === ai.id || r.itemId === ai.itemId || r.itemName === ai.name || r.itemName === ai.itemName);
          if (returned) {
            return { ...ai, stock: (Number(ai.stock) || 0) + Number(returned.returnQty) };
          }
          return ai;
        });
        localStorage.setItem('items', JSON.stringify(updatedItems));
        try { window.dispatchEvent(new CustomEvent('items_updated', { detail: updatedItems })); } catch (err) { console.error(err); }
      }
    } catch (err) { console.error('Failed to update items stock after customer return', err); }

    // mark order as partially/returned (update sales_orders)
    try {
      const raw = localStorage.getItem('sales_orders');
      if (raw) {
        const parsed = JSON.parse(raw);
        const updated = parsed.map(o => o.id === selectedOrderId ? { ...o, returned: true } : o);
        localStorage.setItem('sales_orders', JSON.stringify(updated));
        try { window.dispatchEvent(new CustomEvent('sales_orders_updated', { detail: updated })); } catch (err) { console.error(err); }
      }
    } catch (err) { console.error('Failed to mark sales order returned', err); }

    alert(`Return recorded. Refund: Rs. ${refund}`);
    setSelectedOrderId('');
    setReturnItems([]);
  };

  const exportPDF = (r) => {
    try {
      const doc = new jsPDF({ unit: 'pt', format: 'a4' });
      const margin = 40; let y = 40;
      doc.setFontSize(16); doc.text('CUSTOMER RETURN', margin, y); y += 22;
      doc.setFontSize(11);
      doc.text(`Return ID: ${r.id}`, margin, y); doc.text(`Date: ${r.date}`, margin + 320, y); y += 16;
      doc.text(`Order: ${r.orderId}`, margin, y); y += 16;
      doc.text('Items:', margin, y); y += 12;
      r.items.forEach(it => {
        const line = `${it.itemName} — Qty Returned: ${it.returnQty} • Reason: ${it.reason || ''}`;
        const split = doc.splitTextToSize(line, 520);
        doc.text(split, margin, y); y += split.length * 12 + 6;
        if (y > 750) { doc.addPage(); y = 40; }
      });
      y += 6; doc.text(`Total Refund: Rs. ${r.totalRefund}`, margin, y);
      doc.save(`${r.id}.pdf`);
    } catch (err) { console.error('Failed to export return PDF', err); alert('Failed to generate PDF'); }
  };

  const pendingFiltered = orders.filter(o => (o.soNumber || '').toLowerCase().includes(searchTerm.toLowerCase()) || (o.customerName || '').toLowerCase().includes(searchTerm.toLowerCase()));

  return (
    <div className="p-8">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-800">Customer Returns</h1>
        <p className="text-gray-600">Process items returned by customers and record refunds or exchanges.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-1 bg-white rounded-lg shadow p-6">
          <div className="mb-3 relative">
            <Search className="absolute left-3 top-3 text-gray-400" size={18} />
            <input value={searchTerm} onChange={e => setSearchTerm(e.target.value)} placeholder="Search SO or customer..." className="w-full pl-10 pr-3 py-2 border rounded" />
          </div>
          <div className="space-y-2 max-h-[60vh] overflow-y-auto">
            {pendingFiltered.map(o => (
              <div key={o.id} onClick={() => selectOrder(o.id)} className={`p-3 rounded border cursor-pointer ${selectedOrderId === o.id ? 'bg-blue-50 border-blue-200' : 'bg-white'}`}>
                <div className="font-semibold">{o.soNumber} — {o.customerName}</div>
                <div className="text-xs text-gray-500">Date: {o.orderDate} • Items: {(o.items || []).length} • Total: Rs. {o.totalAmount}</div>
              </div>
            ))}
            {pendingFiltered.length === 0 && (<div className="p-3 text-sm text-gray-500">No eligible orders</div>)}
          </div>
        </div>

        <div className="lg:col-span-2 bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-semibold mb-4">Return Details</h2>
          {selectedOrderId ? (
            <>
              <div className="mb-4">
                <div className="text-sm text-gray-600">Order: <span className="font-semibold">{orders.find(o => o.id === selectedOrderId)?.soNumber}</span></div>
                <div className="text-sm text-gray-600">Customer: <span className="font-semibold">{orders.find(o => o.id === selectedOrderId)?.customerName}</span></div>
              </div>

              <div className="space-y-3 mb-4">
                {returnItems.map((it, idx) => (
                  <div key={idx} className="p-3 border rounded">
                    <div className="font-semibold text-sm">{it.itemName}</div>
                    <div className="grid grid-cols-4 gap-2 text-xs mt-2">
                      <div>Ordered: <span className="font-medium">{it.qty}</span></div>
                      <div>Unit Price: <span className="font-medium">Rs. {it.unitPrice || it.unitCost || 0}</span></div>
                      <div>
                        <label className="block text-xs text-gray-500">Return Qty</label>
                        <input type="number" min="0" max={it.qty} value={it.returnQty} onChange={e => updateReturnQty(idx, e.target.value)} className="w-full px-2 py-1 border rounded text-sm" />
                      </div>
                      <div>
                        <label className="block text-xs text-gray-500">Reason</label>
                        <input value={it.reason} onChange={e => updateItemReason(idx, e.target.value)} placeholder="e.g. damaged" className="w-full px-2 py-1 border rounded text-sm" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mb-4 grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-gray-700 mb-1">Refund Method</label>
                  <select value={refundMethod} onChange={e => setRefundMethod(e.target.value)} className="w-full px-3 py-2 border rounded">
                    <option>Cash</option>
                    <option>Card</option>
                    <option>Store Credit</option>
                    <option>Bank Transfer</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm text-gray-700 mb-1">Reason (overall)</label>
                  <input value={reason} onChange={e => setReason(e.target.value)} placeholder="Brief reason for return" className="w-full px-3 py-2 border rounded" />
                </div>
              </div>

              <div className="mb-4 text-sm">
                <div>Total Refund: Rs. {calculateRefund()}</div>
              </div>

              <div className="flex gap-2">
                <button onClick={processReturn} className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700">Process Return</button>
                <button onClick={() => {
                  const preview = { id: 'PREVIEW', date: new Date().toISOString().split('T')[0], orderId: selectedOrderId, items: returnItems.filter(it => Number(it.returnQty) > 0), totalRefund: calculateRefund(), refundMethod, reason };
                  exportPDF(preview);
                }} className="bg-blue-100 px-4 py-2 rounded">Preview PDF</button>
              </div>

            </>
          ) : (
            <div className="text-sm text-gray-500">Select a completed sales order to process returns.</div>
          )}

          <div className="mt-6">
            <h3 className="text-sm font-semibold mb-2">Past Returns</h3>
            <div className="space-y-2 max-h-40 overflow-y-auto">
              {returns.map(r => (
                <div key={r.id} className="p-3 border rounded flex justify-between items-center">
                  <div>
                    <div className="font-semibold">{r.id}</div>
                    <div className="text-xs text-gray-500">Order: {r.orderId} • Refund: Rs. {r.totalRefund}</div>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => exportPDF(r)} className="px-2 py-1 bg-green-100 rounded">Download</button>
                    <button onClick={() => alert(`Return ${r.id}\nRefund: Rs. ${r.totalRefund}`)} className="px-2 py-1 bg-blue-100 rounded">View</button>
                  </div>
                </div>
              ))}
              {returns.length === 0 && <div className="text-sm text-gray-500">No returns recorded</div>}
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
