import { useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { jsPDF } from 'jspdf';

export default function SalesReports() {
  const [sales, setSales] = useState(() => {
    try { const raw = localStorage.getItem('sales_orders') || localStorage.getItem('sales'); return raw ? JSON.parse(raw) : sampleSales(); } catch (err) { console.error('read sales', err); return sampleSales(); }
  });

  const [search, setSearch] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortBy, setSortBy] = useState('date');
  const [sortDir, setSortDir] = useState('desc');

  useEffect(() => {
    const handler = (ev) => { try { const src = ev?.detail ?? JSON.parse(localStorage.getItem('sales_orders') || localStorage.getItem('sales') || '[]'); setSales(src || []); } catch (err) { console.error(err); } };
    const storageHandler = (ev) => { if (ev.key === 'sales_orders' || ev.key === 'sales') handler(ev); };
    window.addEventListener('sales_updated', handler);
    window.addEventListener('storage', storageHandler);
    return () => { window.removeEventListener('sales_updated', handler); window.removeEventListener('storage', storageHandler); };
  }, []);

  const filtered = useMemo(() => {
    return (sales || []).filter(s => {
      const q = search.trim().toLowerCase();
      if (q) {
        const inCustomer = (s.customer || '').toLowerCase().includes(q);
        const inInvoice = (s.invoice || '').toLowerCase().includes(q);
        if (!inCustomer && !inInvoice) return false;
      }
      if (dateFrom) {
        const d = new Date(s.date);
        if (d < new Date(dateFrom)) return false;
      }
      if (dateTo) {
        const d = new Date(s.date);
        const to = new Date(dateTo); to.setHours(23,59,59,999);
        if (d > to) return false;
      }
      return true;
    });
  }, [sales, search, dateFrom, dateTo]);

  const totals = useMemo(() => {
    const totalAmount = filtered.reduce((s, o) => s + (Number(o.totalAmount) || sumOrder(o)), 0);
    const totalInvoices = filtered.length;
    const totalUnits = filtered.reduce((s, o) => s + (o.items ? o.items.reduce((a,b) => a + (Number(b.qty)||0),0) : 0), 0);
    return { totalAmount, totalInvoices, totalUnits };
  }, [filtered]);

  const sorted = useMemo(() => {
    const arr = [...filtered];
    arr.sort((a,b) => {
      const getVal = (it) => {
        if (sortBy === 'date') return new Date(it.date).getTime() || 0;
        if (sortBy === 'amount') return Number(it.totalAmount) || sumOrder(it);
        if (sortBy === 'customer') return (it.customer || '').toLowerCase();
        return new Date(it.date).getTime() || 0;
      };
      const va = getVal(a), vb = getVal(b);
      if (typeof va === 'string') return sortDir === 'asc' ? va.localeCompare(vb) : vb.localeCompare(va);
      return sortDir === 'asc' ? va - vb : vb - va;
    });
    return arr;
  }, [filtered, sortBy, sortDir]);

  // use module-level `sumOrder` helper

  function exportCSV() {
    const headers = ['Invoice','Date','Customer','ItemsCount','TotalAmount'];
    const rows = sorted.map(s => [s.invoice||'', s.date||'', s.customer||'', String((s.items||[]).length), String(Number(s.totalAmount) || sumOrder(s))]);
    const csv = [headers.join(','), ...rows.map(r => r.map(c => `"${String(c).replace(/"/g,'""')}"`).join(',')).join('\n')].join('\n');
    try { const blob = new Blob([csv], { type: 'text/csv' }); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = `sales_report_${new Date().toISOString().slice(0,10)}.csv`; a.click(); URL.revokeObjectURL(url); } catch (err) { console.error(err); alert('Export failed'); }
  }

  function exportPDF() {
    try {
      const doc = new jsPDF({ unit: 'pt', format: 'a4' });
      let y = 40; const margin = 40; doc.setFontSize(16); doc.text('Sales Report', margin, y); y+=22; doc.setFontSize(11); doc.text(`Date: ${new Date().toISOString().split('T')[0]}`, margin, y); y+=18; doc.text(`Invoices: ${sorted.length} • Units: ${totals.totalUnits} • Total: Rs. ${totals.totalAmount}`, margin, y); y+=18; doc.setFontSize(10);
      sorted.forEach(s => {
        const line = `${s.invoice||''} • ${s.date||''} • ${s.customer||''} • Items:${(s.items||[]).length} • Rs. ${Number(s.totalAmount)||sumOrder(s)}`;
        const split = doc.splitTextToSize(line, 520); doc.text(split, margin, y); y += split.length*12 + 6; if (y>750) { doc.addPage(); y=40; }
      });
      doc.save(`sales_report_${new Date().toISOString().slice(0,10)}.pdf`);
    } catch (err) { console.error(err); alert('Export failed'); }
  }

  function printReport(rows) {
    try {
      const w = window.open('', '_blank'); if (!w) { alert('Unable to open print window'); return; }
      const style = `<style>body{font-family:Arial,sans-serif;padding:20px}table{width:100%;border-collapse:collapse}th,td{border:1px solid #ddd;padding:8px;text-align:left}th{background:#f3f4f6}</style>`;
      const rowsHtml = rows.map(r => `<tr><td>${escapeHtml(r.invoice||'')}</td><td>${escapeHtml(r.date||'')}</td><td>${escapeHtml(r.customer||'')}</td><td>${(r.items||[]).length}</td><td>Rs. ${Number(r.totalAmount)||sumOrder(r)}</td></tr>`).join('');
      const html = `<!doctype html><html><head><meta charset="utf-8"><title>Sales Report</title>${style}</head><body><h2>Sales Report</h2><div>Date: ${new Date().toISOString().split('T')[0]}</div><div>Invoices: ${rows.length} • Total: Rs. ${totals.totalAmount}</div><table><thead><tr><th>Invoice</th><th>Date</th><th>Customer</th><th>Items</th><th>Total</th></tr></thead><tbody>${rowsHtml}</tbody></table></body></html>`;
      w.document.open(); w.document.write(html); w.document.close(); w.focus(); setTimeout(()=>w.print(), 300);
    } catch (err) { console.error('print', err); alert('Print failed'); }
  }

  return (
    <div className="p-8">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-800">Sales Reports</h1>
        <p className="text-gray-600">Review sales by date, customer or invoice and export summaries.</p>
      </div>

      <div className="bg-white rounded-lg shadow p-6 mb-6">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs text-gray-600 mb-1">Search</label>
            <div className="flex items-center border rounded px-3 h-10">
              <Search className="text-gray-400" size={18} />
              <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search invoice or customer..." className="flex-1 ml-3 h-full bg-transparent outline-none text-sm" />
            </div>
          </div>
          <div>
            <label className="block text-xs text-gray-600 mb-1">From</label>
            <input type="date" value={dateFrom} onChange={e=>setDateFrom(e.target.value)} className="w-full px-3 py-2 border rounded h-10 text-sm" />
          </div>
          <div>
            <label className="block text-xs text-gray-600 mb-1">To</label>
            <input type="date" value={dateTo} onChange={e=>setDateTo(e.target.value)} className="w-full px-3 py-2 border rounded h-10 text-sm" />
          </div>
          <div className="flex items-end gap-2">
            <label className="text-sm">Sort:</label>
            <select value={sortBy} onChange={e=>setSortBy(e.target.value)} className="px-2 py-1 border rounded text-sm">
              <option value="date">Date</option>
              <option value="amount">Amount</option>
              <option value="customer">Customer</option>
            </select>
            <button onClick={()=>setSortDir(d=>d==='asc'?'desc':'asc')} className="px-2 py-1 border rounded text-sm">{sortDir==='asc'?'↑':'↓'}</button>
            <button onClick={()=>printReport(sorted)} className="px-3 py-2 bg-white border rounded text-sm">Print</button>
            <button onClick={exportCSV} className="px-3 py-2 bg-gray-100 rounded text-sm">Export CSV</button>
            <button onClick={exportPDF} className="px-3 py-2 bg-gray-100 rounded text-sm">Export PDF</button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        <div className="bg-white rounded-lg shadow p-4">
          <div className="text-sm text-gray-600">Invoices</div>
          <div className="text-2xl font-semibold">{totals.totalInvoices}</div>
        </div>
        <div className="bg-white rounded-lg shadow p-4">
          <div className="text-sm text-gray-600">Units Sold</div>
          <div className="text-2xl font-semibold">{totals.totalUnits}</div>
        </div>
        <div className="bg-white rounded-lg shadow p-4">
          <div className="text-sm text-gray-600">Total Sales</div>
          <div className="text-2xl font-semibold">Rs. {totals.totalAmount}</div>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">Sales</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left table-auto">
            <thead>
              <tr className="text-sm text-gray-600">
                <th className="px-3 py-2">Invoice</th>
                <th className="px-3 py-2">Date</th>
                <th className="px-3 py-2">Customer</th>
                <th className="px-3 py-2">Items</th>
                <th className="px-3 py-2">Total</th>
                <th className="px-3 py-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map(s => (
                <tr key={s.id || s.invoice} className="border-t">
                  <td className="px-3 py-2 align-top">{s.invoice || '-'}</td>
                  <td className="px-3 py-2 align-top">{s.date ? new Date(s.date).toLocaleDateString() : '-'}</td>
                  <td className="px-3 py-2 align-top">{s.customer || '-'}</td>
                  <td className="px-3 py-2 align-top">{(s.items || []).reduce((a,b)=>a+(Number(b.qty)||0),0)}</td>
                  <td className="px-3 py-2 align-top">Rs. {Number(s.totalAmount) || sumOrder(s)}</td>
                  <td className="px-3 py-2 align-top">
                    <div className="flex gap-2">
                      <button onClick={() => viewSale(s)} className="px-2 py-1 bg-gray-100 rounded text-sm">View</button>
                    </div>
                  </td>
                </tr>
              ))}
              {sorted.length === 0 && (<tr><td colSpan={6} className="p-4 text-sm text-gray-500">No sales to show</td></tr>)}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function sampleSales() {
  return [
    { id: 's_1', invoice: 'INV1001', date: new Date().toISOString().slice(0,10), customer: 'A. Silva', items: [{ name: 'Hand-carved Mask', qty: 2, price: 2500 }], totalAmount: 5000 },
    { id: 's_2', invoice: 'INV1002', date: new Date(Date.now()-86400000).toISOString().slice(0,10), customer: 'B. Perera', items: [{ name: 'Wooden Bowl', qty: 3, price: 1500 }], totalAmount: 4500 }
  ];
}

function escapeHtml(s) { return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }

function sumOrder(o) { return (o.items || []).reduce((s,it) => s + ((Number(it.qty)||0) * (Number(it.price)||0)), 0); }

function viewSale(s) {
  try {
    const w = window.open();
    if (!w) return alert('popup blocked');
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>Sale ${escapeHtml(s.invoice||'')}</title></head><body><pre>${escapeHtml(JSON.stringify(s, null, 2))}</pre></body></html>`;
    w.document.open(); w.document.write(html); w.document.close();
  } catch (e) { console.error(e); alert('Unable to open sale view'); }
}
