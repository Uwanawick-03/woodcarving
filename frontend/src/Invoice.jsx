import { useState, useEffect } from 'react';
import { Search, Download, Eye } from 'lucide-react';
import { jsPDF } from 'jspdf';

let __nextInvoiceCounter = 9000;

export default function Invoice() {
  const [orders, setOrders] = useState([]);
  const [selectedOrderId, setSelectedOrderId] = useState('');
  const [invoiceItems, setInvoiceItems] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [payments, setPayments] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    try {
      const raw = localStorage.getItem('sales_orders');
      const parsed = raw ? JSON.parse(raw) : [];
      // show orders not yet invoiced and not cancelled
      setOrders(parsed.filter(o => !o.invoiceId && o.status !== 'Cancelled'));
    } catch (err) {
      console.error('Failed to load sales_orders for invoices', err);
    }
    try {
      const rawInv = localStorage.getItem('invoices');
      if (rawInv) setInvoices(JSON.parse(rawInv));
    } catch (err) { console.error('Failed to load invoices', err); }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('invoices', JSON.stringify(invoices));
    } catch (err) { console.error('Failed to persist invoices', err); }
  }, [invoices]);

  useEffect(() => {
    // listen for sales_orders updates
    const handler = (ev) => {
      try {
        const ordersSrc = ev?.detail ?? JSON.parse(localStorage.getItem('sales_orders') || '[]');
        setOrders((ordersSrc || []).filter(o => !o.invoiceId && o.status !== 'Cancelled'));
      } catch (err) { console.error('Failed handling sales_orders update in Invoice', err); }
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
      // copy items for invoicing with default confirmed qty = qty
      setInvoiceItems((ord.items || []).map(it => ({ ...it, invoiceQty: it.qty })));
      setPaymentMethod('Cash');
      setPayments([]);
    } else {
      setInvoiceItems([]);
    }
  };

  const updateItemQty = (idx, val) => {
    setInvoiceItems(prev => prev.map((it, i) => i === idx ? { ...it, invoiceQty: Number(val) } : it));
  };

  const calculateTotals = () => {
    const sub = invoiceItems.reduce((s, it) => s + (it.invoiceQty * (it.unitPrice || it.unitCost || 0)), 0);
    const tax = Math.round(sub * 0.0);
    const total = sub + tax;
    return { sub, tax, total };
  };

  const paymentsTotal = () => payments.reduce((s, p) => s + (Number(p.amount) || 0), 0);
  const remainingDue = () => Math.max(0, calculateTotals().total - paymentsTotal());

  const checkout = () => {
    if (!selectedOrderId) return alert('Select a sales order to invoice');
    if (invoiceItems.length === 0) return alert('No items to invoice');
    if (invoiceItems.some(it => !it.invoiceQty || Number(it.invoiceQty) <= 0)) return alert('All invoice quantities must be > 0');

    const { sub, tax, total } = calculateTotals();
    // require payments to cover the total
    if (payments.length === 0) return alert('Please add at least one payment method/amount');
    const paid = paymentsTotal();
    if (paid !== total) return alert(`Payment total (Rs. ${paid}) must equal invoice total (Rs. ${total})`);

    const invoice = {
      id: `inv_${__nextInvoiceCounter++}`,
      invoiceNumber: `INV-2025-${String(invoices.length + 1).padStart(3, '0')}`,
      orderId: selectedOrderId,
      issuedDate: new Date().toISOString().split('T')[0],
      items: invoiceItems,
      subTotal: sub,
      tax,
      total,
      paymentMethod,
      payments,
    };

    // persist invoice
    setInvoices(prev => {
      const next = [...prev, invoice];
      try { localStorage.setItem('invoices', JSON.stringify(next)); } catch (err) { console.error(err); }
      return next;
    });

    // update sales_orders mark invoiceId
    try {
      const raw = localStorage.getItem('sales_orders');
      if (raw) {
        const parsed = JSON.parse(raw);
        const updated = parsed.map(o => o.id === selectedOrderId ? { ...o, invoiceId: invoice.id, status: 'Completed' } : o);
        localStorage.setItem('sales_orders', JSON.stringify(updated));
        // dispatch update
        try { window.dispatchEvent(new CustomEvent('sales_orders_updated', { detail: updated })); } catch (err) { console.error(err); }
        // refresh local orders list
        setOrders(updated.filter(o => !o.invoiceId && o.status !== 'Cancelled'));
      }
    } catch (err) { console.error('Failed to update sales_orders after invoice', err); }

    // reset selection
    setSelectedOrderId('');
    setInvoiceItems([]);
    setPayments([]);
    alert('Invoice created');
  };

  const exportPDF = (inv) => {
    try {
      const doc = new jsPDF({ unit: 'pt', format: 'a4' });
      const margin = 40; let y = 40;
      doc.setFontSize(16); doc.text('INVOICE', margin, y); y += 22;
      doc.setFontSize(11);
      doc.text(`Invoice: ${inv.invoiceNumber}`, margin, y);
      doc.text(`Date: ${inv.issuedDate}`, margin + 300, y); y += 16;
      doc.text(`Order: ${inv.orderId}`, margin, y); y += 16;
      doc.text('Items:', margin, y); y += 12;
      inv.items.forEach(it => {
        const price = it.unitPrice || it.unitCost || 0;
        const line = `${it.itemName} — Qty: ${it.invoiceQty} × ${price} = ${it.invoiceQty * price}`;
        const split = doc.splitTextToSize(line, 500);
        doc.text(split, margin, y); y += split.length * 12 + 6;
        if (y > 750) { doc.addPage(); y = 40; }
      });
      y += 6; doc.text(`Subtotal: Rs. ${inv.subTotal}`, margin, y); y += 14;
      doc.text(`Tax: Rs. ${inv.tax}`, margin, y); y += 14;
      doc.text(`Total: Rs. ${inv.total}`, margin, y); y += 18;
      if (inv.payments && inv.payments.length) {
        doc.text('Payments:', margin, y); y += 12;
        inv.payments.forEach(p => {
          doc.text(`${p.method}: Rs. ${p.amount}`, margin + 10, y); y += 12;
          if (y > 750) { doc.addPage(); y = 40; }
        });
      }
      doc.save(`${inv.invoiceNumber}.pdf`);
    } catch (err) { console.error('Failed to export invoice PDF', err); alert('Failed to generate PDF'); }
  };

  const pendingFiltered = orders.filter(o => o.soNumber.toLowerCase().includes(searchTerm.toLowerCase()) || o.customerName.toLowerCase().includes(searchTerm.toLowerCase()));

  return (
    <div className="p-8">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-800">Invoices</h1>
        <p className="text-gray-600">Convert sales orders into invoices and checkout payments.</p>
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
            {pendingFiltered.length === 0 && (<div className="p-3 text-sm text-gray-500">No pending sales orders</div>)}
          </div>
        </div>

        <div className="lg:col-span-2 bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-semibold mb-4">Checkout</h2>
          {selectedOrderId ? (
            <>
              <div className="mb-4">
                <div className="text-sm text-gray-600">Order: <span className="font-semibold">{orders.find(o => o.id === selectedOrderId)?.soNumber}</span></div>
                <div className="text-sm text-gray-600">Customer: <span className="font-semibold">{orders.find(o => o.id === selectedOrderId)?.customerName}</span></div>
              </div>

              <div className="space-y-3 mb-4">
                {invoiceItems.map((it, idx) => (
                  <div key={idx} className="p-3 border rounded">
                    <div className="font-semibold text-sm">{it.itemName}</div>
                    <div className="grid grid-cols-3 gap-2 text-xs mt-2">
                      <div>Ordered: <span className="font-medium">{it.qty}</span></div>
                      <div>Unit Price: <span className="font-medium">Rs. {it.unitPrice || it.unitCost || 0}</span></div>
                      <div>
                        <label className="block text-xs text-gray-500">Invoice Qty</label>
                        <input type="number" min="1" value={it.invoiceQty} onChange={e => updateItemQty(idx, e.target.value)} className="w-full px-2 py-1 border rounded text-sm" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mb-4">
                <label className="block text-sm text-gray-700 mb-1">Payments</label>
                <div className="space-y-2">
                  {payments.map((p, idx) => (
                    <div key={idx} className="flex gap-2 items-center">
                      <select value={p.method} onChange={e => setPayments(prev => prev.map((pp,i) => i===idx?{...pp,method:e.target.value}:pp))} className="px-2 py-1 border rounded">
                        <option>Cash</option>
                        <option>Card</option>
                        <option>Bank Transfer</option>
                        <option>Credit</option>
                        <option>Cheque</option>
                      </select>
                      <input type="number" min="0" value={p.amount} onChange={e => setPayments(prev => prev.map((pp,i) => i===idx?{...pp,amount: e.target.value}:pp))} className="px-2 py-1 border rounded w-32" />
                      <button onClick={() => setPayments(prev => prev.filter((_,i) => i !== idx))} className="px-2 py-1 bg-red-100 rounded">Remove</button>
                    </div>
                  ))}
                  <div className="flex gap-2 items-center">
                    <button onClick={() => setPayments(prev => [...prev, { method: paymentMethod || 'Cash', amount: remainingDue() }])} className="px-3 py-1 bg-gray-100 rounded">Add Payment</button>
                    <div className="text-sm text-gray-600">Remaining Due: Rs. {remainingDue()}</div>
                  </div>
                </div>
              </div>

              <div className="mb-4 text-sm">
                <div>Subtotal: Rs. {calculateTotals().sub}</div>
                <div>Tax: Rs. {calculateTotals().tax}</div>
                <div className="font-semibold">Total: Rs. {calculateTotals().total}</div>
                <div className="text-sm">Payments Total: Rs. {paymentsTotal()}</div>
                <div className="text-sm text-gray-600">{paymentsTotal() === calculateTotals().total ? <span className="text-green-600">Paid in full</span> : <span className="text-red-600">Remaining: Rs. {calculateTotals().total - paymentsTotal()}</span>}</div>
              </div>

              <div className="flex gap-2">
                <button onClick={checkout} className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700">Checkout & Create Invoice</button>
                <button onClick={() => { const invPreview = { id: 'preview', invoiceNumber: 'PREVIEW', issuedDate: new Date().toISOString().split('T')[0], items: invoiceItems, total: calculateTotals().total }; exportPDF(invPreview); }} className="bg-blue-100 px-4 py-2 rounded">Preview PDF</button>
              </div>
            </>
          ) : (
            <div className="text-sm text-gray-500">Select a sales order to view details and checkout.</div>
          )}

          <div className="mt-6">
            <h3 className="text-sm font-semibold mb-2">Past Invoices</h3>
            <div className="space-y-2 max-h-40 overflow-y-auto">
              {invoices.map(inv => (
                <div key={inv.id} className="p-3 border rounded flex justify-between items-center">
                  <div>
                    <div className="font-semibold">{inv.invoiceNumber}</div>
                    <div className="text-xs text-gray-500">Order: {inv.orderId} • Total: Rs. {inv.total}</div>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => exportPDF(inv)} className="px-2 py-1 bg-green-100 rounded">Download</button>
                    <button onClick={() => alert(`Invoice ${inv.invoiceNumber}\nTotal: Rs. ${inv.total}`)} className="px-2 py-1 bg-blue-100 rounded">View</button>
                  </div>
                </div>
              ))}
              {invoices.length === 0 && <div className="text-sm text-gray-500">No invoices yet</div>}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
