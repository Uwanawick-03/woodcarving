import { useEffect, useState, useCallback } from 'react';
import { Search } from 'lucide-react';
import { jsPDF } from 'jspdf';
import { api } from './services/apiClient';

export default function SupplierReturn() {
  const [grns, setGrns] = useState([]);
  const [selectedGrnId, setSelectedGrnId] = useState('');
  const [returnItems, setReturnItems] = useState([]);
  const [returns, setReturns] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [returnMethod, setReturnMethod] = useState('Return to Supplier');
  const [reason, setReason] = useState('');

  const loadReturns = useCallback(async () => {
    try {
      const data = await api.get('/supplier-returns');
      setReturns(data || []);
    } catch (err) {
      console.error('Failed to load supplier returns', err);
    }
  }, []);

  const searchGrns = useCallback(async (query) => {
    try {
      const data = await api.get(`/grns?search=${encodeURIComponent(query)}`);
      setGrns(data || []);
    } catch (err) {
      console.error('Failed to search GRNs', err);
      setGrns([]);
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
        searchGrns(searchTerm.trim());
      } else {
        setGrns([]);
      }
    }, 300);

    return () => clearTimeout(timeoutId);
  }, [searchTerm, searchGrns]);

  const selectGRN = (id) => {
    setSelectedGrnId(id);
    const grn = grns.find(g => g.id === id);
    if (grn) {
      // Map GRN items to return items format
      setReturnItems((grn.items || []).map(it => ({
        itemId: it.itemId,
        itemName: it.itemName,
        qty: it.receivedQty || it.confirmedQty || 0,
        unitCost: it.unitCost || 0,
        returnQty: 0,
        reason: ''
      })));
      setReason('');
      setReturnMethod('Return to Supplier');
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

  const calculateReturnAmount = () => {
    return returnItems.reduce((s, it) => s + ((Number(it.returnQty) || 0) * (it.unitCost || 0)), 0);
  };

  const processReturn = async () => {
    if (!selectedGrnId) return alert('Select a GRN to return items from');
    if (!returnItems.some(it => Number(it.returnQty) > 0)) return alert('Enter return quantities');

    const amount = calculateReturnAmount();
    const itemsToReturn = returnItems.filter(it => Number(it.returnQty) > 0).map(it => ({
      itemId: it.itemId,
      itemName: it.itemName,
      returnQty: Number(it.returnQty),
      unitCost: it.unitCost || 0,
      reason: it.reason || ''
    }));

    const payload = {
      grnId: Number(selectedGrnId),
      date: new Date().toISOString().split('T')[0],
      items: itemsToReturn,
      totalAmount: amount,
      method: returnMethod,
      reason: reason || 'Supplier return'
    };

    try {
      await api.post('/supplier-returns', payload);
      alert(`Supplier return recorded. Amount: Rs. ${amount}`);
      setSelectedGrnId('');
      setReturnItems([]);
      loadReturns();
      // Refresh search if there's a search term
      if (searchTerm.trim().length > 0) {
        searchGrns(searchTerm.trim());
      }
    } catch (err) {
      console.error('Failed to process supplier return', err);
      alert(err.message || 'Unable to process supplier return');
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
      const totalAmount = Number(r?.totalAmount) || items.reduce((s, it) => s + ((Number(it?.returnQty) || 0) * (Number(it?.unitCost) || 0)), 0);

      const rowH = 22;
      const headerH = 26;
      const footerH = 36;
      const headerTop = 34;

      const tableCols = [
        { key: 'item', label: 'Item', w: 220, align: 'left' },
        { key: 'qty', label: 'Qty', w: 50, align: 'right' },
        { key: 'unit', label: 'Unit Cost (Rs.)', w: 110, align: 'right' },
        { key: 'total', label: 'Amount (Rs.)', w: 110, align: 'right' },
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
        doc.text('Supplier Return Report', margin, 46);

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
        doc.text('GRN ID:', margin + 12, y + 44);
        doc.text('Method:', margin + 12, y + 66);

        doc.setFont('helvetica', 'normal');
        doc.text(`${r?.returnNumber || r?.id || '-'}`, margin + 110, y + 22);
        doc.text(`${r?.grnId ?? '-'}`, margin + 110, y + 44);
        doc.text(`${r?.method || '-'}`, margin + 110, y + 66);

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
        const unit = Number(it?.unitCost) || 0;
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
        doc.text('Total Amount', margin + 8, cursorY + 26);
        doc.text(currency(totalAmount), margin + contentWidth - 8, cursorY + 26, { align: 'right' });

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

      doc.save(`supplier_return_${r?.returnNumber || r?.id || dateStamp}.pdf`);
    } catch (err) { 
      console.error('Failed to export supplier return PDF', err); 
      alert('Failed to generate PDF'); 
    }
  };

  const selectedGrn = grns.find(g => g.id === selectedGrnId);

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
            <input 
              value={searchTerm} 
              onChange={e => setSearchTerm(e.target.value)} 
              placeholder="Search GRN or supplier..." 
              className="w-full pl-10 pr-3 py-2 border rounded" 
            />
          </div>
          <div className="space-y-2 max-h-[60vh] overflow-y-auto">
            {grns.map(grn => (
              <div 
                key={grn.id} 
                onClick={() => selectGRN(grn.id)} 
                className={`p-3 rounded border cursor-pointer ${selectedGrnId === grn.id ? 'bg-blue-50 border-blue-200' : 'bg-white'}`}
              >
                <div className="font-semibold">{grn.grnNumber} — {grn.supplierName}</div>
                <div className="text-xs text-gray-500">
                  Date: {grn.receivedDate} • PO: {grn.poNumber} • Items: {(grn.items || []).length}
                </div>
              </div>
            ))}
            {grns.length === 0 && searchTerm.trim().length > 0 && (
              <div className="p-3 text-sm text-gray-500">No GRNs found</div>
            )}
            {grns.length === 0 && searchTerm.trim().length === 0 && (
              <div className="p-3 text-sm text-gray-500">Search for a GRN to process returns</div>
            )}
          </div>
        </div>

        <div className="lg:col-span-2 bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-semibold mb-4">Return Details</h2>
          {selectedGrnId ? (
            <>
              <div className="mb-4">
                <div className="text-sm text-gray-600">GRN: <span className="font-semibold">{selectedGrn?.grnNumber}</span></div>
                <div className="text-sm text-gray-600">Supplier: <span className="font-semibold">{selectedGrn?.supplierName}</span></div>
                <div className="text-sm text-gray-600">PO: <span className="font-semibold">{selectedGrn?.poNumber}</span></div>
              </div>

              <div className="space-y-3 mb-4">
                {returnItems.map((it, idx) => (
                  <div key={idx} className="p-3 border rounded">
                    <div className="font-semibold text-sm">{it.itemName}</div>
                    <div className="grid grid-cols-4 gap-2 text-xs mt-2">
                      <div>Received: <span className="font-medium">{it.qty}</span></div>
                      <div>Unit Cost: <span className="font-medium">Rs. {it.unitCost || 0}</span></div>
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
                          placeholder="e.g. defective" 
                          className="w-full px-2 py-1 border rounded text-sm" 
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mb-4 grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-gray-700 mb-1">Return Method</label>
                  <select 
                    value={returnMethod} 
                    onChange={e => setReturnMethod(e.target.value)} 
                    className="w-full px-3 py-2 border rounded"
                  >
                    <option>Return to Supplier</option>
                    <option>Replacement</option>
                    <option>Credit Note</option>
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
                <div>Total Amount: Rs. {calculateReturnAmount()}</div>
              </div>

              <div className="flex gap-2">
                <button 
                  onClick={processReturn} 
                  className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700"
                >
                  Process Supplier Return
                </button>
                <button 
                  onClick={() => {
                    const preview = { 
                      id: 'PREVIEW',
                      returnNumber: 'PREVIEW',
                      date: new Date().toISOString().split('T')[0], 
                      grnId: selectedGrnId, 
                      items: returnItems.filter(it => Number(it.returnQty) > 0), 
                      totalAmount: calculateReturnAmount(), 
                      method: returnMethod, 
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
            <div className="text-sm text-gray-500">Select a GRN to process supplier returns.</div>
          )}

          <div className="mt-6">
            <h3 className="text-sm font-semibold mb-2">Past Supplier Returns</h3>
            <div className="space-y-2 max-h-40 overflow-y-auto">
              {returns.map(r => (
                <div key={r.id} className="p-3 border rounded flex justify-between items-center">
                  <div>
                    <div className="font-semibold">{r.returnNumber || r.id}</div>
                    <div className="text-xs text-gray-500">GRN: {r.grnId} • Amount: Rs. {r.totalAmount}</div>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => exportPDF(r)} className="px-2 py-1 bg-green-100 rounded">Download</button>
                    <button onClick={() => alert(`Return ${r.returnNumber || r.id}\nAmount: Rs. ${r.totalAmount}`)} className="px-2 py-1 bg-blue-100 rounded">View</button>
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
