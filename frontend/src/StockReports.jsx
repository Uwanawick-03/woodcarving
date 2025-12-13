import { useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { jsPDF } from 'jspdf';

export default function StockReports() {
  const [items, setItems] = useState(() => {
    try { const raw = localStorage.getItem('items'); return raw ? JSON.parse(raw) : []; } catch (err) { console.error('Failed to read items init', err); return []; }
  });
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [lowStockThreshold, setLowStockThreshold] = useState(5);
  const [showOnlyLow, setShowOnlyLow] = useState(false);
  const [sortBy, setSortBy] = useState('name');
  const [sortDir, setSortDir] = useState('asc');

  useEffect(() => {
    const handler = (ev) => {
      try { const src = ev?.detail ?? JSON.parse(localStorage.getItem('items') || '[]'); setItems(src || []); } catch (err) { console.error(err); }
    };
    const storageHandler = (ev) => { if (ev.key === 'items') handler(ev); };
    window.addEventListener('items_updated', handler);
    window.addEventListener('storage', storageHandler);
    return () => { window.removeEventListener('items_updated', handler); window.removeEventListener('storage', storageHandler); };
  }, []);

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
      let y = 40; const margin = 40;
      doc.setFontSize(16); doc.text('Stock Report', margin, y); y += 22;
      doc.setFontSize(11); doc.text(`Date: ${new Date().toISOString().split('T')[0]}`, margin, y); y += 18;
      doc.text(`Total Items: ${sorted.length} • Total Units: ${totalUnits} • Total Value: Rs. ${totalValue}`, margin, y); y += 18;

      doc.setFontSize(10);
      sorted.forEach(it => {
        const line = `${it.name || it.itemName || ''} — ${it.type || it.itemType || ''} | Stock: ${it.stock || 0} • Unit: Rs. ${it.unitCost || it.cost || 0} • Value: Rs. ${((Number(it.stock)||0)*(Number(it.unitCost||it.cost||0)))}`;
        const split = doc.splitTextToSize(line, 520);
        doc.text(split, margin, y); y += split.length * 12 + 6;
        if (y > 750) { doc.addPage(); y = 40; }
      });
      doc.save(`stock_report_${new Date().toISOString().slice(0,10)}.pdf`);
    } catch (err) { console.error('Failed to export PDF', err); alert('Export failed'); }
  };

  const printCurrent = () => {
    printReport(sorted, { totalUnits, totalValue });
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
                      <button onClick={() => { try { const doc = new jsPDF({ unit: 'pt' }); doc.text(`Item Report - ${it.name||it.itemName}`, 40, 40); doc.text(`Stock: ${it.stock||0}`, 40, 60); doc.save(`${(it.name||it.itemName).replace(/\s+/g,'_')}.pdf`); } catch (err) { console.error(err); alert('PDF failed'); } }} className="px-2 py-1 bg-green-100 rounded">PDF</button>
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
