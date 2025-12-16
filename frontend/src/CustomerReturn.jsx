import { useEffect, useState, useCallback } from 'react';
import { Search } from 'lucide-react';
import { jsPDF } from 'jspdf';
import { api } from './services/apiClient';

export default function CustomerReturn() {
  const [invoices, setInvoices] = useState([]);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState('');
  const [returnItems, setReturnItems] = useState([]);
  const [returns, setReturns] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [refundMethod, setRefundMethod] = useState('Cash');
  const [reason, setReason] = useState('');

  const loadReturns = useCallback(async () => {
    try {
      const data = await api.get('/customer-returns');
      setReturns(data || []);
    } catch (err) {
      console.error('Failed to load customer returns', err);
    }
  }, []);


  const searchInvoices = useCallback(async (query) => {
    try {
      const data = await api.get(`/invoices?search=${encodeURIComponent(query)}`);
      setInvoices(data || []);
    } catch (err) {
      console.error('Failed to search invoices', err);
      setInvoices([]);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      loadReturns();
    }, 0);
    return () => clearTimeout(t);
  }, [loadReturns]);

  useEffect(() => {
    // Debounce search - only search after user stops typing for 300ms
    const timeoutId = setTimeout(() => {
      if (searchTerm.trim().length > 0) {
        searchInvoices(searchTerm.trim());
      } else {
        setInvoices([]);
      }
    }, 300);

    return () => clearTimeout(timeoutId);
  }, [searchTerm, searchInvoices]);

  const selectInvoice = (id) => {
    setSelectedInvoiceId(id);
    const inv = invoices.find(i => i.id === id);
    if (inv) {
      // Map invoice items to return items format
      setReturnItems((inv.items || []).map(it => ({
        itemId: it.itemId,
        itemName: it.itemName,
        qty: it.qty || 0,
        unitPrice: it.unitPrice || 0,
        returnQty: 0,
        reason: ''
      })));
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
    return returnItems.reduce((s, it) => s + ((Number(it.returnQty) || 0) * (it.unitPrice || 0)), 0);
  };

  const processReturn = async () => {
    if (!selectedInvoiceId) return alert('Select an invoice to process return');
    if (!returnItems.some(it => Number(it.returnQty) > 0)) return alert('Please enter return quantities');

    const refund = calculateRefund();
    const itemsToReturn = returnItems.filter(it => Number(it.returnQty) > 0).map(it => ({
      itemId: it.itemId,
      itemName: it.itemName,
      returnQty: Number(it.returnQty),
      unitPrice: it.unitPrice || 0,
      reason: it.reason || ''
    }));

    const payload = {
      invoiceId: Number(selectedInvoiceId),
      date: new Date().toISOString().split('T')[0],
      items: itemsToReturn,
      totalRefund: refund,
      refundMethod,
      reason: reason || 'Customer Return'
    };

    try {
      await api.post('/customer-returns', payload);
      alert(`Return recorded. Refund: Rs. ${refund}`);
      setSelectedInvoiceId('');
      setReturnItems([]);
      loadReturns();
      // Refresh search if there's a search term
      if (searchTerm.trim().length > 0) {
        searchInvoices(searchTerm.trim());
      }
    } catch (err) {
      console.error('Failed to process return', err);
      alert(err.message || 'Unable to process return');
    }
  };

  const exportPDF = (r) => {
    try {
      const doc = new jsPDF({ unit: 'pt', format: 'a4' });

      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const margin = 40;
      const contentWidth = pageWidth - margin * 2;

      const today = new Date();
      const dateStamp = today.toISOString().slice(0, 10);
      const currency = (n) => `Rs. ${(Number(n) || 0).toFixed(2)}`;

      const items = r?.items || [];
      const totalRefund = Number(r?.totalRefund) || items.reduce((s, it) => s + ((Number(it?.returnQty) || 0) * (Number(it?.unitPrice) || 0)), 0);

      const rowH = 22;
      const headerH = 26;
      const footerH = 36;
      const headerTop = 34;

      const tableCols = [
        { key: 'item', label: 'Item', w: 220, align: 'left' },
        { key: 'qty', label: 'Qty', w: 50, align: 'right' },
        { key: 'unit', label: 'Unit Price (Rs.)', w: 110, align: 'right' },
        { key: 'total', label: 'Refund (Rs.)', w: 110, align: 'right' },
      ];

      const totalDefinedWidth = tableCols.reduce((s, c) => s + c.w, 0);
      if (totalDefinedWidth !== contentWidth) {
        const delta = contentWidth - totalDefinedWidth;
        tableCols[0].w = Math.max(160, tableCols[0].w + delta);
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
        doc.text('Customer Return Report', margin, 46);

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
        doc.text('Return ID:', margin + 12, y + 22);
        doc.text('Invoice ID:', margin + 12, y + 44);
        doc.text('Refund Method:', margin + 12, y + 66);

        doc.setFont('helvetica', 'normal');
        doc.text(`${r?.returnNumber || r?.id || '-'}`, margin + 110, y + 22);
        doc.text(`${r?.invoiceId ?? '-'}`, margin + 110, y + 44);
        doc.text(`${r?.refundMethod || '-'}`, margin + 110, y + 66);

        doc.setFont('helvetica', 'bold');
        doc.text('Date:', margin + contentWidth / 2 + 10, y + 22);
        doc.text('Report Date:', margin + contentWidth / 2 + 10, y + 44);

        doc.setFont('helvetica', 'normal');
        doc.text(`${r?.date || '-'}`, margin + contentWidth / 2 + 95, y + 22);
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

        const qty = Number(it?.returnQty) || 0;
        const unit = Number(it?.unitPrice) || 0;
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

      const drawReasonAndTotal = (y) => {
        const maxY = pageHeight - margin - footerH;
        let cursorY = y;

        const reasonText = String(r?.reason || '').trim();
        if (reasonText) {
          if (cursorY + 48 > maxY) {
            drawFooter();
            doc.addPage();
            cursorY = headerTop + 48;
          }
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(10);
          doc.setTextColor(17, 24, 39);
          doc.text('Reason', margin, cursorY + 12);
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(9);
          doc.setTextColor(55, 65, 81);
          const split = doc.splitTextToSize(reasonText, contentWidth);
          doc.text(split, margin, cursorY + 28);
          cursorY += 28 + split.length * 12;
          doc.setTextColor(17, 24, 39);
        }

        if (cursorY + 42 > maxY) {
          drawFooter();
          doc.addPage();
          cursorY = headerTop + 48;
        }

        doc.setFillColor(243, 244, 246);
        doc.rect(margin, cursorY + 8, contentWidth, 26, 'F');
        doc.setDrawColor(229, 231, 235);
        doc.rect(margin, cursorY + 8, contentWidth, 26, 'S');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(17, 24, 39);
        doc.text('Total Refund', margin + 8, cursorY + 26);
        doc.text(currency(totalRefund), margin + contentWidth - 8, cursorY + 26, { align: 'right' });

        return cursorY + 44;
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
        doc.text('No return items found.', margin, y + 18);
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

      y = drawReasonAndTotal(y);
      drawFooter();

      doc.save(`customer_return_${r?.returnNumber || r?.id || dateStamp}.pdf`);
    } catch (err) { 
      console.error('Failed to export return PDF', err); 
      alert('Failed to generate PDF'); 
    }
  };

  const pendingFiltered = invoices.filter(inv => 
    (inv.invoiceNumber || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
    (inv.orderId || '').toString().includes(searchTerm)
  );

  const selectedInvoice = invoices.find(i => i.id === selectedInvoiceId);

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
            <input 
              value={searchTerm} 
              onChange={e => setSearchTerm(e.target.value)} 
              placeholder="Search invoice..." 
              className="w-full pl-10 pr-3 py-2 border rounded" 
            />
          </div>
          <div className="space-y-2 max-h-[60vh] overflow-y-auto">
            {pendingFiltered.map(inv => (
              <div 
                key={inv.id} 
                onClick={() => selectInvoice(inv.id)} 
                className={`p-3 rounded border cursor-pointer ${selectedInvoiceId === inv.id ? 'bg-blue-50 border-blue-200' : 'bg-white'}`}
              >
                <div className="font-semibold">{inv.invoiceNumber}</div>
                <div className="text-xs text-gray-500">
                  Date: {inv.issuedDate} • Items: {(inv.items || []).length} • Total: Rs. {inv.total}
                </div>
              </div>
            ))}
            {pendingFiltered.length === 0 && (<div className="p-3 text-sm text-gray-500">No invoices found</div>)}
          </div>
        </div>

        <div className="lg:col-span-2 bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-semibold mb-4">Return Details</h2>
          {selectedInvoiceId ? (
            <>
              <div className="mb-4">
                <div className="text-sm text-gray-600">Invoice: <span className="font-semibold">{selectedInvoice?.invoiceNumber}</span></div>
                <div className="text-sm text-gray-600">Order ID: <span className="font-semibold">{selectedInvoice?.orderId}</span></div>
              </div>

              <div className="space-y-3 mb-4">
                {returnItems.map((it, idx) => (
                  <div key={idx} className="p-3 border rounded">
                    <div className="font-semibold text-sm">{it.itemName}</div>
                    <div className="grid grid-cols-4 gap-2 text-xs mt-2">
                      <div>Ordered: <span className="font-medium">{it.qty}</span></div>
                      <div>Unit Price: <span className="font-medium">Rs. {it.unitPrice || 0}</span></div>
                      <div>
                        <label className="block text-xs text-gray-500">Return Qty</label>
                        <input 
                          type="number" 
                          min="0" 
                          max={it.qty} 
                          value={it.returnQty} 
                          onChange={e => updateReturnQty(idx, e.target.value)} 
                          className="w-full px-2 py-1 border rounded text-sm" 
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-gray-500">Reason</label>
                        <input 
                          value={it.reason} 
                          onChange={e => updateItemReason(idx, e.target.value)} 
                          placeholder="e.g. damaged" 
                          className="w-full px-2 py-1 border rounded text-sm" 
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mb-4 grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-gray-700 mb-1">Refund Method</label>
                  <select 
                    value={refundMethod} 
                    onChange={e => setRefundMethod(e.target.value)} 
                    className="w-full px-3 py-2 border rounded"
                  >
                    <option>Cash</option>
                    <option>Card</option>
                    <option>Store Credit</option>
                    <option>Bank Transfer</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm text-gray-700 mb-1">Reason (overall)</label>
                  <input 
                    value={reason} 
                    onChange={e => setReason(e.target.value)} 
                    placeholder="Brief reason for return" 
                    className="w-full px-3 py-2 border rounded" 
                  />
                </div>
              </div>

              <div className="mb-4 text-sm">
                <div>Total Refund: Rs. {calculateRefund()}</div>
              </div>

              <div className="flex gap-2">
                <button 
                  onClick={processReturn} 
                  className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700"
                >
                  Process Return
                </button>
                <button 
                  onClick={() => {
                    const preview = { 
                      id: 'PREVIEW', 
                      returnNumber: 'PREVIEW',
                      date: new Date().toISOString().split('T')[0], 
                      invoiceId: selectedInvoiceId, 
                      items: returnItems.filter(it => Number(it.returnQty) > 0), 
                      totalRefund: calculateRefund(), 
                      refundMethod, 
                      reason 
                    };
                    exportPDF(preview);
                  }} 
                  className="bg-blue-100 px-4 py-2 rounded"
                >
                  Preview PDF
                </button>
              </div>

            </>
          ) : (
            <div className="text-sm text-gray-500">Select an invoice to process returns.</div>
          )}

          <div className="mt-6">
            <h3 className="text-sm font-semibold mb-2">Past Returns</h3>
            <div className="space-y-2 max-h-40 overflow-y-auto">
              {returns.map(r => (
                <div key={r.id} className="p-3 border rounded flex justify-between items-center">
                  <div>
                    <div className="font-semibold">{r.returnNumber || r.id}</div>
                    <div className="text-xs text-gray-500">Invoice: {r.invoiceId} • Refund: Rs. {r.totalRefund}</div>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => exportPDF(r)} className="px-2 py-1 bg-green-100 rounded">Download</button>
                    <button onClick={() => alert(`Return ${r.returnNumber || r.id}\nRefund: Rs. ${r.totalRefund}`)} className="px-2 py-1 bg-blue-100 rounded">View</button>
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
