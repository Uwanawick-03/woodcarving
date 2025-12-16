import { useEffect, useMemo, useState, useCallback } from 'react';
import { Search } from 'lucide-react';
import { jsPDF } from 'jspdf';
import { api } from './services/apiClient';

export default function StockReports() {
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [lowStockThreshold, setLowStockThreshold] = useState(5);
  const [showOnlyLow, setShowOnlyLow] = useState(false);
  const [sortBy, setSortBy] = useState('name');
  const [sortDir, setSortDir] = useState('asc');

  const loadItems = useCallback(async () => {
    try {
      const data = await api.get('/items');
      setItems(data || []);
    } catch (err) {
      console.error('Failed to load items', err);
    }
  }, []);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  const types = useMemo(() => {
    const s = new Set(items.map(i => i.type || i.itemType || 'Unknown')); return ['All', ...Array.from(s)];
  }, [items]);

  const filtered = useMemo(() => {
    return items.filter(i => {
      const name = (i.name || i.itemName || '').toString().toLowerCase();
      const matchesSearch = !search || name.includes(search.toLowerCase());
      const typeVal = i.type || i.itemType || 'Unknown';
      const matchesType = typeFilter === 'All' || typeVal === typeFilter;
      const isLow = (Number(i.stock) || 0) <= Number(lowStockThreshold || 0);
      if (showOnlyLow && !isLow) return false;
      return matchesSearch && matchesType;
    });
  }, [items, search, typeFilter, lowStockThreshold, showOnlyLow]);

  const totalUnits = useMemo(() => filtered.reduce((s, it) => s + (Number(it.stock) || 0), 0), [filtered]);
  const totalValue = useMemo(() => filtered.reduce((s, it) => s + ((Number(it.stock) || 0) * (Number(it.unitCost || it.cost || 0) )), 0), [filtered]);

  const sorted = useMemo(() => {
    const arr = [...filtered];
    arr.sort((a, b) => {
      const getVal = (it) => {
        if (sortBy === 'name') return (it.name || it.itemName || '').toString().toLowerCase();
        if (sortBy === 'stock') return Number(it.stock) || 0;
        if (sortBy === 'value') return (Number(it.stock) || 0) * (Number(it.unitCost || it.cost || 0));
        return (it.name || it.itemName || '').toString().toLowerCase();
      };
      const va = getVal(a); const vb = getVal(b);
      if (typeof va === 'string') {
        return sortDir === 'asc' ? va.localeCompare(vb) : vb.localeCompare(va);
      }
      return sortDir === 'asc' ? va - vb : vb - va;
    });
    return arr;
  }, [filtered, sortBy, sortDir]);

  const exportCSV = () => {
    const headers = ['Item', 'Type', 'Stock', 'Unit Cost', 'Total Value'];
    const rows = sorted.map(it => [ (it.name||it.itemName||''), (it.type||it.itemType||''), String(it.stock||0), String(it.unitCost||it.cost||0), String(((Number(it.stock)||0)*(Number(it.unitCost||it.cost||0)))) ]);
    const csv = [headers, ...rows].map(r => r.map(c => `"${String(c).replace(/"/g,'""')}"`).join(',')).join('\n');
    try {
      const blob = new Blob([csv], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = `stock_report_${new Date().toISOString().slice(0,10)}.csv`; a.click(); URL.revokeObjectURL(url);
    } catch (err) { console.error('Failed to export CSV', err); alert('Export failed'); }
  };

  const exportPDF = () => {
    try {
      const doc = new jsPDF({ unit: 'pt', format: 'a4' });

      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const margin = 40;
      const contentWidth = pageWidth - margin * 2;

      const today = new Date();
      const dateStamp = today.toISOString().slice(0, 10);
      const currency = (n) => `Rs. ${(Number(n) || 0).toFixed(2)}`;

      const rowH = 22;
      const headerH = 26;
      const footerH = 36;
      const headerTop = 34;

      const tableCols = [
        { key: 'item', label: 'Item', w: 210, align: 'left' },
        { key: 'type', label: 'Type', w: 100, align: 'left' },
        { key: 'stock', label: 'Stock', w: 60, align: 'right' },
        { key: 'unit', label: 'Unit Cost (Rs.)', w: 90, align: 'right' },
        { key: 'value', label: 'Value (Rs.)', w: 80, align: 'right' },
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
        doc.text('Stock Report', margin, 46);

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

      const drawSummary = (y) => {
        const summaryLine = `Records: ${sorted.length}    Total Units: ${Number(totalUnits) || 0}    Total Value: ${currency(totalValue)}`;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(55, 65, 81);
        doc.text(summaryLine, margin, y);
        doc.setDrawColor(229, 231, 235);
        doc.line(margin, y + 10, margin + contentWidth, y + 10);
        doc.setTextColor(17, 24, 39);
        return y + 18;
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

        const stock = Number(it?.stock) || 0;
        const unitCost = Number(it?.unitCost ?? it?.cost) || 0;
        const value = stock * unitCost;

        const values = {
          item: (it?.name || it?.itemName || '').toString() || '-',
          type: (it?.type || it?.itemType || 'Unknown').toString(),
          stock: String(stock),
          unit: currency(unitCost),
          value: currency(value),
        };

        doc.setFontSize(9);
        doc.setTextColor(17, 24, 39);

        let x = margin;
        tableCols.forEach((c) => {
          const padL = 8;
          const padR = 8;
          const maxW = c.w - padL - padR;
          const text = values[c.key];

          if (c.key === 'item' || c.key === 'type') {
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

      let pageNum = 1;
      drawHeader(pageNum);
      let y = headerTop + 48;
      y = drawSummary(y);
      y = drawTableHeader(y);

      const startY = y;
      const maxY = pageHeight - margin - footerH;

      sorted.forEach((it, idx) => {
        if (y + rowH > maxY) {
          drawFooter();
          doc.addPage();
          pageNum += 1;
          drawHeader(pageNum);
          y = headerTop + 48;
          y = drawSummary(y);
          y = drawTableHeader(y);
        }
        drawRow(it, y, idx % 2 === 0);
        y += rowH;
      });

      if (y + 34 > maxY) {
        drawFooter();
        doc.addPage();
        pageNum += 1;
        drawHeader(pageNum);
        y = headerTop + 48;
      }

      doc.setDrawColor(229, 231, 235);
      doc.rect(margin, startY - headerH, contentWidth, (y - (startY - headerH)), 'S');

      doc.setFillColor(243, 244, 246);
      doc.rect(margin, y + 8, contentWidth, 26, 'F');
      doc.setDrawColor(229, 231, 235);
      doc.rect(margin, y + 8, contentWidth, 26, 'S');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(17, 24, 39);
      doc.text('Totals', margin + 8, y + 26);

      const stockColRight = margin + tableCols[0].w + tableCols[1].w + tableCols[2].w;
      const valueColRight = margin + tableCols.reduce((s, c) => s + c.w, 0);
      doc.text(String(Number(totalUnits) || 0), stockColRight - 8, y + 26, { align: 'right' });
      doc.text(currency(totalValue), valueColRight - 8, y + 26, { align: 'right' });

      drawFooter();

      doc.save(`stock_report_${dateStamp}.pdf`);
    } catch (err) { console.error('Failed to export PDF', err); alert('Export failed'); }
  };

  const printCurrent = () => {
    printReport(sorted, { totalUnits, totalValue });
  };

  const exportItemPDF = (it) => {
    try {
      const doc = new jsPDF({ unit: 'pt', format: 'a4' });

      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const margin = 40;
      const contentWidth = pageWidth - margin * 2;

      const today = new Date();
      const dateStamp = today.toISOString().slice(0, 10);
      const currency = (n) => `Rs. ${(Number(n) || 0).toFixed(2)}`;

      const stock = Number(it?.stock) || 0;
      const unitCost = Number(it?.unitCost ?? it?.cost) || 0;
      const value = stock * unitCost;

      const headerTop = 34;
      const footerH = 36;

      const drawHeader = () => {
        doc.setFillColor(17, 24, 39);
        doc.rect(0, 0, pageWidth, 64, 'F');

        doc.setTextColor(255, 255, 255);
        doc.setFontSize(16);
        doc.setFont('helvetica', 'bold');
        doc.text('WoodCarving Co.', margin, 28);

        doc.setFontSize(11);
        doc.setFont('helvetica', 'normal');
        doc.text('Item Stock Report', margin, 46);

        doc.setTextColor(229, 231, 235);
        doc.setFontSize(9);
        doc.text(`Generated: ${today.toLocaleString()}`, pageWidth - margin, 28, { align: 'right' });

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
        doc.rect(margin, y, contentWidth, 108, 'F');
        doc.rect(margin, y, contentWidth, 108, 'S');

        doc.setTextColor(17, 24, 39);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.text('Item:', margin + 12, y + 22);
        doc.text('Type:', margin + 12, y + 44);
        doc.text('Item ID:', margin + 12, y + 66);
        doc.text('Stock:', margin + 12, y + 88);

        doc.setFont('helvetica', 'normal');
        doc.text(`${(it?.name || it?.itemName || '-').toString()}`, margin + 90, y + 22);
        doc.text(`${(it?.type || it?.itemType || 'Unknown').toString()}`, margin + 90, y + 44);
        doc.text(`${it?.id ?? it?.itemId ?? '—'}`, margin + 90, y + 66);
        doc.text(`${stock}`, margin + 90, y + 88);

        doc.setFont('helvetica', 'bold');
        doc.text('Unit Cost:', margin + contentWidth / 2 + 10, y + 22);
        doc.text('Total Value:', margin + contentWidth / 2 + 10, y + 44);
        doc.text('Report Date:', margin + contentWidth / 2 + 10, y + 66);

        doc.setFont('helvetica', 'normal');
        doc.text(currency(unitCost), margin + contentWidth / 2 + 110, y + 22);
        doc.text(currency(value), margin + contentWidth / 2 + 110, y + 44);
        doc.text(dateStamp, margin + contentWidth / 2 + 110, y + 66);

        return y + 120;
      };

      const drawTotals = (y) => {
        const maxY = pageHeight - margin - footerH;
        let cursorY = y;

        if (cursorY + 42 > maxY) {
          drawFooter();
          doc.addPage();
          cursorY = headerTop + 48;
          drawHeader();
        }

        doc.setFillColor(243, 244, 246);
        doc.rect(margin, cursorY + 8, contentWidth, 26, 'F');
        doc.setDrawColor(229, 231, 235);
        doc.rect(margin, cursorY + 8, contentWidth, 26, 'S');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(17, 24, 39);
        doc.text('Total Value', margin + 8, cursorY + 26);
        doc.text(currency(value), margin + contentWidth - 8, cursorY + 26, { align: 'right' });

        return cursorY + 44;
      };

      drawHeader();
      let y = headerTop + 48;
      y = drawMeta(y);
      y = drawTotals(y);
      drawFooter();

      const filenameBase = (it?.name || it?.itemName || 'item').toString().trim().replace(/\s+/g, '_');
      doc.save(`stock_item_${filenameBase}_${dateStamp}.pdf`);
    } catch (err) {
      console.error(err);
      alert('PDF failed');
    }
  };

  return (
    <div className="p-8">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-800">Stock Reports</h1>
        <p className="text-gray-600">View current stock, low-stock alerts and export reports.</p>
      </div>

      <div className="bg-white rounded-lg shadow p-6 mb-6">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
          <div className="col-span-1">
            <label className="block text-xs text-gray-600 mb-1 text-transparent">Search</label>
            <div className="flex items-center border rounded px-3 h-10">
              <Search className="text-gray-400" size={18} />
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search items..." className="flex-1 ml-3 h-full bg-transparent outline-none text-sm" />
            </div>
          </div>
          <div>
            <label className="block text-xs text-gray-600 mb-1">Type</label>
            <select value={typeFilter} onChange={e => setTypeFilter(e.target.value)} className="w-full px-3 h-10 border rounded text-sm">
              {types.map(t => (<option key={t} value={t}>{t}</option>))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-gray-600 mb-1">Low stock threshold</label>
            <input type="number" value={lowStockThreshold} onChange={e => setLowStockThreshold(e.target.value)} className="w-full px-3 h-10 border rounded text-sm" />
          </div>
          <div>
            <label className="block text-xs text-gray-600 mb-1 text-transparent">Show</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={showOnlyLow} onChange={e => setShowOnlyLow(e.target.checked)} /> <span className="text-sm">Show only low stock</span></label>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        <div className="bg-white rounded-lg shadow p-4">
          <div className="text-sm text-gray-600">Items Shown</div>
          <div className="text-2xl font-semibold">{filtered.length}</div>
        </div>
        <div className="bg-white rounded-lg shadow p-4">
          <div className="text-sm text-gray-600">Total Units</div>
          <div className="text-2xl font-semibold">{totalUnits}</div>
        </div>
        <div className="bg-white rounded-lg shadow p-4">
          <div className="text-sm text-gray-600">Total Value</div>
          <div className="text-2xl font-semibold">Rs. {totalValue}</div>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center mb-4 gap-3">
          <h2 className="text-lg font-semibold">Stock Items</h2>
          <div className="flex flex-wrap items-center gap-2">
            <label className="text-sm">Sort:</label>
            <select value={sortBy} onChange={e => setSortBy(e.target.value)} className="px-2 py-1 border rounded">
              <option value="name">Name</option>
              <option value="stock">Stock</option>
              <option value="value">Value</option>
            </select>
            <button onClick={() => setSortDir(d => d === 'asc' ? 'desc' : 'asc')} className="px-2 py-1 border rounded">{sortDir === 'asc' ? '↑' : '↓'}</button>
            <button onClick={() => printCurrent()} className="px-3 py-2 bg-white border rounded">Print</button>
            <button onClick={exportCSV} className="px-3 py-2 bg-gray-100 rounded">Export CSV</button>
            <button onClick={exportPDF} className="px-3 py-2 bg-gray-100 rounded">Export PDF</button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left table-auto">
            <thead>
              <tr className="text-sm text-gray-600">
                <th className="px-3 py-2">Item</th>
                <th className="px-3 py-2">Type</th>
                <th className="px-3 py-2">Stock</th>
                <th className="px-3 py-2">Unit Cost</th>
                <th className="px-3 py-2">Value</th>
                <th className="px-3 py-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map(it => (
                <tr key={it.id || it.itemId} className={`border-t ${((Number(it.stock)||0) <= Number(lowStockThreshold||0)) ? 'bg-red-50' : ''}`}>
                  <td className="px-3 py-2 align-top">{it.name || it.itemName}</td>
                  <td className="px-3 py-2 align-top">{it.type || it.itemType || '-'}</td>
                  <td className="px-3 py-2 align-top">{it.stock || 0}</td>
                  <td className="px-3 py-2 align-top">Rs. {it.unitCost || it.cost || 0}</td>
                  <td className="px-3 py-2 align-top">Rs. {((Number(it.stock)||0) * (Number(it.unitCost||it.cost||0)))}</td>
                  <td className="px-3 py-2 align-top">
                    <div className="flex gap-2">
                      <button onClick={() => exportItemPDF(it)} className="px-2 py-1 bg-green-100 rounded">PDF</button>
                    </div>
                  </td>
                </tr>
              ))}
              {sorted.length === 0 && (<tr><td colSpan={6} className="p-4 text-sm text-gray-500">No items to show</td></tr>)}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function printReport(sortedRows, totals) {
  try {
    const w = window.open('', '_blank');
    if (!w) { alert('Unable to open print window'); return; }
    const style = `
      <style>
        body { font-family: Arial, sans-serif; padding: 20px; }
        table { width: 100%; border-collapse: collapse; }
        th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
        th { background: #f3f4f6; }
      </style>
    `;
    const rowsHtml = sortedRows.map(it => `<tr><td>${escapeHtml(it.name||it.itemName||'')}</td><td>${escapeHtml(it.type||it.itemType||'')}</td><td>${it.stock||0}</td><td>Rs. ${it.unitCost||it.cost||0}</td><td>Rs. ${((Number(it.stock)||0)*(Number(it.unitCost||it.cost||0)))}</td></tr>`).join('');
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>Stock Report</title>${style}</head><body><h2>Stock Report</h2><div>Date: ${new Date().toISOString().split('T')[0]}</div><div>Total Items: ${sortedRows.length} • Total Units: ${totals.totalUnits} • Total Value: Rs. ${totals.totalValue}</div><table><thead><tr><th>Item</th><th>Type</th><th>Stock</th><th>Unit Cost</th><th>Value</th></tr></thead><tbody>${rowsHtml}</tbody></table></body></html>`;
    w.document.open(); w.document.write(html); w.document.close();
    w.focus();
    setTimeout(() => { w.print(); }, 300);
  } catch (err) { console.error('Print failed', err); alert('Print failed'); }
}

function escapeHtml(s) { return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
