import { useState, useEffect } from 'react';
import { Search, Edit2, Trash2, Download, Plus, Eye } from 'lucide-react';
import { jsPDF } from 'jspdf';
import { api } from './services/apiClient';
import { messageBox } from './MessageBoxProvider';

export default function Grn() {
  const [availableSuppliers, setAvailableSuppliers] = useState([]);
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

  // Load suppliers, POs and existing GRNs from backend
  useEffect(() => {
    const loadAll = async () => {
      try {
        const [suppliers, pos, existingGrns] = await Promise.all([
          api.get('/suppliers'),
          api.get('/purchase-orders'),
          api.get('/grns'),
        ]);
        setAvailableSuppliers(suppliers || []);
        // POs eligible for GRN: anything not Cancelled
        setAvailablePOs((pos || []).filter(p => p.status !== 'Cancelled'));
        setGrns(existingGrns || []);
      } catch (err) {
        console.error('Failed to load GRN lookups', err);
      }
    };
    loadAll();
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.poId) return alert('Please select a Purchase Order');
    if (form.items.length === 0) return alert('Add at least one received item');
    if (form.items.some(it => it.receivedQty === 0 || it.confirmedQty === 0)) {
      return alert('All items must have received qty and confirmed qty greater than 0');
    }

    const totalAmount = form.items.reduce((s, it) => s + (it.confirmedQty * it.unitCost), 0);

    const supplierName = availableSuppliers.find(s => String(s.id) === String(form.supplierId))?.name || '';

    const payload = {
      grnNumber: editingId ? grns.find(g => g.id === editingId)?.grnNumber : null,
      supplierId: form.supplierId ? Number(form.supplierId) : null,
      supplierName,
      poId: form.poId ? Number(form.poId) : null,
      poNumber: form.poNumber,
      receivedDate: form.receivedDate,
      items: form.items,
      totalAmount,
      notes: form.notes,
    };

    try {
      if (editingId) {
        const updated = await api.put(`/grns/${editingId}`, { ...payload, id: editingId });
        setGrns(prev => prev.map(g => g.id === editingId ? updated : g));
      } else {
        payload.grnNumber = `GRN-2025-${String(grns.length + 1).padStart(3, '0')}`;
        const created = await api.post('/grns', payload);
        setGrns(prev => [...prev, created]);

        // refresh purchase orders so status changes are reflected
        const pos = await api.get('/purchase-orders');
        setAvailablePOs((pos || []).filter(p => p.status !== 'Cancelled'));
      }
      resetForm();
    } catch (err) {
      console.error('Failed to save GRN', err);
      alert(err.message || 'Unable to save GRN');
    }
  };

  const handleEdit = (g) => {
    setEditingId(g.id);
    setForm({ supplierId: g.supplierId, receivedDate: g.receivedDate, poNumber: g.poNumber || '', items: g.items, notes: g.notes || '' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (id) => {
    const confirmed = await messageBox.confirm({ title: 'Delete GRN', message: 'Delete this GRN?' });
    if (!confirmed) return;
    try {
      await api.delete(`/grns/${id}`);
      setGrns(prev => prev.filter(g => g.id !== id));
    } catch (err) {
      console.error('Failed to delete GRN', err);
      alert(err.message || 'Unable to delete GRN');
    }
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

      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const margin = 40;
      const contentWidth = pageWidth - margin * 2;

      const today = new Date();
      const dateStamp = today.toISOString().slice(0, 10);
      const currency = (n) => `Rs. ${(Number(n) || 0).toFixed(2)}`;

      const items = g?.items || [];
      const totalAmount = Number(g?.totalAmount) || items.reduce((s, it) => s + ((Number(it?.confirmedQty) || 0) * (Number(it?.unitCost) || 0)), 0);

      const rowH = 22;
      const headerH = 26;
      const footerH = 36;
      const headerTop = 34;

      const tableCols = [
        // Keep total width within A4 content width (page width - margins)
        { key: 'item', label: 'Item', w: 170, align: 'left' },
        { key: 'ordered', label: 'Ordered', w: 55, align: 'right' },
        { key: 'received', label: 'Received', w: 55, align: 'right' },
        { key: 'confirmed', label: 'Confirmed', w: 60, align: 'right' },
        { key: 'unit', label: 'Unit Cost (Rs.)', w: 85, align: 'right' },
        { key: 'line', label: 'Line Total (Rs.)', w: 90, align: 'right' },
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
        doc.text('Goods Received Note (GRN)', margin, 46);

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
        doc.text('GRN Number:', margin + 12, y + 22);
        doc.text('Supplier:', margin + 12, y + 44);
        doc.text('PO Number:', margin + 12, y + 66);

        doc.setFont('helvetica', 'normal');
        doc.text(`${g?.grnNumber || '-'}`, margin + 110, y + 22);
        doc.text(`${g?.supplierName || '-'}`, margin + 110, y + 44);
        doc.text(`${g?.poNumber || '—'}`, margin + 110, y + 66);

        doc.setFont('helvetica', 'bold');
        doc.text('Received Date:', margin + contentWidth / 2 + 10, y + 22);
        doc.text('Report Date:', margin + contentWidth / 2 + 10, y + 44);

        doc.setFont('helvetica', 'normal');
        doc.text(`${g?.receivedDate || '-'}`, margin + contentWidth / 2 + 110, y + 22);
        doc.text(`${dateStamp}`, margin + contentWidth / 2 + 110, y + 44);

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

        const ordered = Number(it?.orderedQty) || 0;
        const received = Number(it?.receivedQty) || 0;
        const confirmed = Number(it?.confirmedQty) || 0;
        const unit = Number(it?.unitCost) || 0;
        const lineTotal = confirmed * unit;

        const values = {
          item: it?.itemName || '-',
          ordered: String(ordered),
          received: String(received),
          confirmed: String(confirmed),
          unit: currency(unit),
          line: currency(lineTotal),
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

      const drawNotesAndTotal = (y) => {
        const maxY = pageHeight - margin - footerH;
        let cursorY = y;

        const notesText = String(g?.notes || '').trim();
        if (notesText) {
          const needed = 48;
          if (cursorY + needed > maxY) {
            drawFooter();
            doc.addPage();
            cursorY = headerTop + 48;
          }
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(10);
          doc.setTextColor(17, 24, 39);
          doc.text('Notes', margin, cursorY + 12);
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(9);
          doc.setTextColor(55, 65, 81);
          const split = doc.splitTextToSize(notesText, contentWidth);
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
        doc.text('No items in this GRN.', margin, y + 18);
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

      y = drawNotesAndTotal(y);
      drawFooter();

      doc.save(`${g?.grnNumber || 'grn'}_${dateStamp}.pdf`);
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
              <input readOnly value={availablePOs.find(p => String(p.id) === String(form.poId))?.supplierName || ''} className="w-full px-3 py-2 border rounded bg-gray-50" />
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
                const po = availablePOs.find(p => String(p.id) === String(val));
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
