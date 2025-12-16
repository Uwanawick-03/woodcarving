import { useState, useEffect } from 'react';
import { Search, Download, Eye } from 'lucide-react';
import { jsPDF } from 'jspdf';
import { api } from './services/apiClient';

export default function Invoice() {
  const [orders, setOrders] = useState([]);
  const [selectedOrderId, setSelectedOrderId] = useState('');
  const [invoiceItems, setInvoiceItems] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [payments, setPayments] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');

  // Load sales orders (pending) and invoices from backend
  const loadData = async () => {
    try {
      const [ordersRes, invoicesRes] = await Promise.all([
        api.get('/sales-orders'),
        api.get('/invoices'),
      ]);
      setOrders((ordersRes || []).filter(o => !o.invoiceId && o.status !== 'Cancelled'));
      setInvoices(invoicesRes || []);
    } catch (err) {
      console.error('Failed to load data for invoices', err);
    }
  };

  useEffect(() => {
    loadData();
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

  const checkout = async () => {
    if (!selectedOrderId) return alert('Select a sales order to invoice');
    if (invoiceItems.length === 0) return alert('No items to invoice');
    if (invoiceItems.some(it => !it.invoiceQty || Number(it.invoiceQty) <= 0)) return alert('All invoice quantities must be > 0');

    const { sub, tax, total } = calculateTotals();
    // require payments to cover the total
    if (payments.length === 0) return alert('Please add at least one payment method/amount');
    const paid = paymentsTotal();
    if (paid !== total) return alert(`Payment total (Rs. ${paid}) must equal invoice total (Rs. ${total})`);

    const invoicePayload = {
      invoiceNumber: `INV-2025-${String(invoices.length + 1).padStart(3, '0')}`,
      orderId: selectedOrderId ? Number(selectedOrderId) : null,
      issuedDate: new Date().toISOString().split('T')[0],
      items: invoiceItems,
      subTotal: sub,
      tax,
      total,
      paymentMethod,
      payments,
    };

    try {
      await api.post('/invoices', invoicePayload);
      // backend updates sales order status and invoiceId; reload data
      await loadData();
      // reset selection
      setSelectedOrderId('');
      setInvoiceItems([]);
      setPayments([]);
      alert('Invoice created');
    } catch (err) {
      console.error('Failed to create invoice', err);
      alert(err.message || 'Failed to create invoice');
    }
  };

  const exportPDF = (inv) => {
    try {
      const doc = new jsPDF({ unit: 'pt', format: 'a4' });

      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const margin = 40;
      const contentWidth = pageWidth - margin * 2;

      const today = new Date();
      const dateStamp = today.toISOString().slice(0, 10);
      const currency = (n) => `Rs. ${(Number(n) || 0).toFixed(2)}`;

      const items = inv?.items || [];

      const rowH = 22;
      const headerH = 26;
      const footerH = 36;
      const headerTop = 34;

      const tableCols = [
        { key: 'item', label: 'Item', w: 250, align: 'left' },
        { key: 'qty', label: 'Qty', w: 60, align: 'right' },
        { key: 'unit', label: 'Unit Price (Rs.)', w: 110, align: 'right' },
        { key: 'total', label: 'Line Total (Rs.)', w: 120, align: 'right' },
      ];

      const totalDefinedWidth = tableCols.reduce((s, c) => s + c.w, 0);
      if (totalDefinedWidth !== contentWidth) {
        const delta = contentWidth - totalDefinedWidth;
        tableCols[0].w = Math.max(180, tableCols[0].w + delta);
      }

      const drawHeader = (pageNum) => {
        doc.setFillColor(17, 24, 39);
        doc.rect(0, 0, pageWidth, 64, 'F');

        doc.setTextColor(255, 255, 255);
        doc.setFontSize(16);
        doc.setFont('helvetica', 'bold');
        doc.text('WoodCarving Co.', margin, 28);

        doc.setFontSize(11);
        doc.setFont('helvetica', 'normal');
        doc.text('Invoice', margin, 46);

        doc.setTextColor(229, 231, 235);
        doc.setFontSize(9);
        doc.text(`Generated: ${today.toLocaleString()}`, pageWidth - margin, 28, { align: 'right' });
        doc.text(`Page ${pageNum}`, pageWidth - margin, 46, { align: 'right' });

        doc.setTextColor(17, 24, 39);
      };

      const drawFooter = () => {
        const y = pageHeight - 24;
        doc.setFontSize(8);
        doc.setTextColor(107, 114, 128);
        doc.text('Generated by WoodCarving Co. System', margin, y);
        doc.text('Confidential', pageWidth - margin, y, { align: 'right' });
        doc.setTextColor(17, 24, 39);
      };

      const drawMeta = (y) => {
        doc.setDrawColor(229, 231, 235);
        doc.setFillColor(248, 250, 252);
        doc.rect(margin, y, contentWidth, 86, 'F');
        doc.rect(margin, y, contentWidth, 86, 'S');

        doc.setTextColor(17, 24, 39);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.text('Invoice No:', margin + 12, y + 22);
        doc.text('Order ID:', margin + 12, y + 44);
        doc.text('Payment Method:', margin + 12, y + 66);

        doc.setFont('helvetica', 'normal');
        doc.text(`${inv?.invoiceNumber || '-'}`, margin + 110, y + 22);
        doc.text(`${inv?.orderId ?? '-'}`, margin + 110, y + 44);
        doc.text(`${inv?.paymentMethod || '-'}`, margin + 110, y + 66);

        doc.setFont('helvetica', 'bold');
        doc.text('Issued Date:', margin + contentWidth / 2 + 10, y + 22);
        doc.text('Report Date:', margin + contentWidth / 2 + 10, y + 44);

        doc.setFont('helvetica', 'normal');
        doc.text(`${inv?.issuedDate || '-'}`, margin + contentWidth / 2 + 95, y + 22);
        doc.text(`${dateStamp}`, margin + contentWidth / 2 + 95, y + 44);

        return y + 98;
      };

      const drawTableHeader = (y) => {
        doc.setFillColor(243, 244, 246);
        doc.rect(margin, y, contentWidth, headerH, 'F');
        doc.setDrawColor(229, 231, 235);
        doc.rect(margin, y, contentWidth, headerH);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9);
        doc.setTextColor(17, 24, 39);

        let x = margin;
        tableCols.forEach((c) => {
          const tx = c.align === 'right' ? x + c.w - 8 : x + 8;
          doc.text(c.label, tx, y + 17, { align: c.align });
          x += c.w;
        });
        doc.setFont('helvetica', 'normal');
        return y + headerH;
      };

      const drawRow = (it, y, shaded) => {
        if (shaded) {
          doc.setFillColor(249, 250, 251);
          doc.rect(margin, y, contentWidth, rowH, 'F');
        }
        doc.setDrawColor(229, 231, 235);
        doc.line(margin, y + rowH, margin + contentWidth, y + rowH);

        const qty = Number(it?.invoiceQty ?? it?.qty) || 0;
        const unit = Number(it?.unitPrice ?? it?.unitCost) || 0;
        const lineTotal = qty * unit;

        const values = {
          item: it?.itemName || '-',
          qty: String(qty),
          unit: currency(unit),
          total: currency(lineTotal),
        };

        doc.setFontSize(9);
        doc.setTextColor(17, 24, 39);

        let x = margin;
        tableCols.forEach((c) => {
          const padL = 8;
          const padR = 8;
          const maxW = c.w - padL - padR;
          const text = values[c.key];

          if (c.key === 'item') {
            const clipped = doc.splitTextToSize(String(text), maxW)[0] || '';
            doc.text(clipped, x + padL, y + 15);
          } else if (c.align === 'right') {
            doc.text(String(text), x + c.w - padR, y + 15, { align: 'right' });
          } else {
            const clipped = doc.splitTextToSize(String(text), maxW)[0] || '';
            doc.text(clipped, x + padL, y + 15);
          }
          x += c.w;
        });
      };

      const drawTotalsAndPayments = (y) => {
        const maxY = pageHeight - margin - footerH;
        let cursorY = y;

        const subTotal = Number(inv?.subTotal) || 0;
        const tax = Number(inv?.tax) || 0;
        const total = Number(inv?.total) || 0;

        if (cursorY + 62 > maxY) {
          drawFooter();
          doc.addPage();
          cursorY = headerTop + 48;
        }

        doc.setDrawColor(229, 231, 235);
        doc.setFillColor(248, 250, 252);
        doc.rect(margin, cursorY, contentWidth, 54, 'F');
        doc.rect(margin, cursorY, contentWidth, 54, 'S');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(17, 24, 39);
        doc.text('Subtotal:', margin + 12, cursorY + 18);
        doc.text('Tax:', margin + 12, cursorY + 34);
        doc.text('Total:', margin + 12, cursorY + 50);

        doc.setFont('helvetica', 'normal');
        doc.text(currency(subTotal), margin + contentWidth - 12, cursorY + 18, { align: 'right' });
        doc.text(currency(tax), margin + contentWidth - 12, cursorY + 34, { align: 'right' });
        doc.setFont('helvetica', 'bold');
        doc.text(currency(total), margin + contentWidth - 12, cursorY + 50, { align: 'right' });
        doc.setFont('helvetica', 'normal');

        cursorY += 66;

        const payments = inv?.payments || [];
        if (payments.length) {
          if (cursorY + 40 > maxY) {
            drawFooter();
            doc.addPage();
            cursorY = headerTop + 48;
          }

          doc.setFont('helvetica', 'bold');
          doc.setFontSize(10);
          doc.setTextColor(17, 24, 39);
          doc.text('Payments', margin, cursorY + 12);

          // Move the cursor below the section heading before listing payment lines
          cursorY += 26;

          doc.setFont('helvetica', 'normal');
          doc.setFontSize(9);
          doc.setTextColor(55, 65, 81);

          const lineH = 14;
          payments.forEach((p) => {
            if (cursorY + lineH > maxY) {
              drawFooter();
              doc.addPage();
              cursorY = headerTop + 48;

              // Repeat section heading on new page for clarity
              doc.setFont('helvetica', 'bold');
              doc.setFontSize(10);
              doc.setTextColor(17, 24, 39);
              doc.text('Payments', margin, cursorY + 12);
              cursorY += 26;
              doc.setFont('helvetica', 'normal');
              doc.setFontSize(9);
              doc.setTextColor(55, 65, 81);
            }
            doc.text(`${p?.method || '-'}: ${currency(p?.amount)}`, margin + 10, cursorY);
            cursorY += lineH;
          });
          doc.setTextColor(17, 24, 39);
          cursorY += 12;
        }

        return cursorY;
      };

      let pageNum = 1;
      drawHeader(pageNum);
      let y = headerTop + 48;
      y = drawMeta(y);

      y = drawTableHeader(y);
      const startY = y;
      const maxY = pageHeight - margin - footerH;

      if (items.length === 0) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(10);
        doc.setTextColor(107, 114, 128);
        doc.text('No items in this invoice.', margin, y + 18);
        y += 30;
        doc.setTextColor(17, 24, 39);
      } else {
        items.forEach((it, idx) => {
          if (y + rowH > maxY) {
            drawFooter();
            doc.addPage();
            pageNum += 1;
            drawHeader(pageNum);
            y = headerTop + 48;
            y = drawMeta(y);
            y = drawTableHeader(y);
          }
          drawRow(it, y, idx % 2 === 0);
          y += rowH;
        });
      }

      doc.setDrawColor(229, 231, 235);
      doc.rect(margin, startY - headerH, contentWidth, (y - (startY - headerH)), 'S');

      y = drawTotalsAndPayments(y);
      drawFooter();

      doc.save(`${inv?.invoiceNumber || 'invoice'}_${dateStamp}.pdf`);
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
