import { useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { jsPDF } from 'jspdf';

export default function GuideCommissionReports() {
  const [sales, setSales] = useState(() => {
    try { const raw = localStorage.getItem('sales_orders') || localStorage.getItem('sales'); return raw ? JSON.parse(raw) : sampleData(); } catch (e) { console.error('read sales', e); return sampleData(); }
  });

  const [search, setSearch] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [guideFilter, setGuideFilter] = useState('All');
  const [sortBy, setSortBy] = useState('commission');
  const [sortDir, setSortDir] = useState('desc');

  useEffect(() => {
    const handler = (ev) => { try { const src = ev?.detail ?? JSON.parse(localStorage.getItem('sales_orders') || localStorage.getItem('sales') || '[]'); setSales(src || []); } catch (err) { console.error(err); } };
    const storageHandler = (ev) => { if (ev.key === 'sales_orders' || ev.key === 'sales') handler(ev); };
    window.addEventListener('sales_updated', handler);
    window.addEventListener('storage', storageHandler);
    return () => { window.removeEventListener('sales_updated', handler); window.removeEventListener('storage', storageHandler); };
  }, []);

  const guides = useMemo(() => {
    const s = new Set((sales || []).map(s => s.guideName || s.guide || 'Unassigned'));
    return ['All', ...Array.from(s)];
  }, [sales]);

  const filtered = useMemo(() => {
    return (sales || []).filter(s => {
      const q = search.trim().toLowerCase();
      if (q) {
        const inCustomer = (s.customer || '').toLowerCase().includes(q);
        const inInvoice = (s.invoice || '').toLowerCase().includes(q);
        if (!inCustomer && !inInvoice) return false;
      }
      if (guideFilter !== 'All') {
        const g = s.guideName || s.guide || 'Unassigned';
        if (g !== guideFilter) return false;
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
  }, [sales, search, dateFrom, dateTo, guideFilter]);

  const totals = useMemo(() => {
    const totalSales = filtered.reduce((s, o) => s + (Number(o.totalAmount) || sumSale(o)), 0);
    const totalCommission = filtered.reduce((s, o) => s + commissionForSale(o), 0);
    const invoices = filtered.length;
    return { totalSales, totalCommission, invoices };
  }, [filtered]);

  const sorted = useMemo(() => {
    const arr = [...filtered];
    arr.sort((a,b) => {
      const getVal = it => {
        if (sortBy === 'commission') return commissionForSale(it);
        if (sortBy === 'amount') return Number(it.totalAmount) || sumSale(it);
        if (sortBy === 'date') return new Date(it.date).getTime() || 0;
        return commissionForSale(it);
      };
      const va = getVal(a), vb = getVal(b);
      return sortDir === 'asc' ? (va > vb ? 1 : va < vb ? -1 : 0) : (vb > va ? 1 : vb < va ? -1 : 0);
    });
    return arr;
  }, [filtered, sortBy, sortDir]);

  

  function exportCSV() {
    const headers = ['Invoice','Date','Customer','Guide','SaleAmount','Commission'];
    const rows = sorted.map(s => [s.invoice||'', s.date||'', s.customer||'', s.guideName||s.guide||'Unassigned', String(Number(s.totalAmount) || sumSale(s)), String(commissionForSale(s))]);
    const csv = [headers.join(','), ...rows.map(r => r.map(c => `"${String(c).replace(/"/g,'""')}"`).join(',')).join('\n')].join('\n');
    try { const blob = new Blob([csv], { type: 'text/csv' }); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = `guide_commission_${new Date().toISOString().slice(0,10)}.csv`; a.click(); URL.revokeObjectURL(url); } catch (err) { console.error(err); alert('Export failed'); }
  }

  function exportPDF() {
    try {
      const doc = new jsPDF({ unit: 'pt', format: 'a4' });
      let y = 40; const margin = 40; doc.setFontSize(16); doc.text('Guide Commission Report', margin, y); y+=22; doc.setFontSize(11); doc.text(`Date: ${new Date().toISOString().split('T')[0]}`, margin, y); y+=18; doc.text(`Invoices: ${sorted.length} • Total Commission: Rs. ${totals.totalCommission.toFixed(2)}`, margin, y); y+=18; doc.setFontSize(10);
      sorted.forEach(s => {
        const line = `${s.invoice||''} • ${s.date||''} • ${s.guideName||s.guide||'Unassigned'} • Rs. ${Number(s.totalAmount)||sumSale(s)} • Comm: Rs. ${commissionForSale(s).toFixed(2)}`;
        const split = doc.splitTextToSize(line, 520); doc.text(split, margin, y); y += split.length*12 + 6; if (y>750) { doc.addPage(); y = 40; }
      });
      doc.save(`guide_commission_${new Date().toISOString().slice(0,10)}.pdf`);
    } catch (err) { console.error(err); alert('Export failed'); }
  }

  function printReport(rows) {
    try {
      const w = window.open('', '_blank'); if (!w) { alert('Unable to open print window'); return; }
      const style = `
        <style>
          @media print { .noprint { display: none } }
          body{font-family:Segoe UI, Roboto, Arial, sans-serif;color:#111;margin:0;padding:24px}
          .report{max-width:900px;margin:0 auto}
          .header{display:flex;justify-content:space-between;align-items:center;margin-bottom:18px}
          .brand{font-weight:700;font-size:20px}
          .meta{font-size:12px;color:#444}
          table{width:100%;border-collapse:collapse;margin-top:12px}
          th,td{border:1px solid #e5e7eb;padding:10px;text-align:left;font-size:13px}
          th{background:#f8fafc;color:#111}
          tfoot td{font-weight:600}
          .totals{margin-top:16px;display:flex;justify-content:flex-end;gap:24px}
          .signature{margin-top:40px;display:flex;justify-content:space-between}
          .sig-box{width:200px;border-top:1px solid #ccc;padding-top:8px;text-align:center;color:#666}
        </style>
      `;

      const rowsHtml = rows.map(r => `
        <tr>
          <td>${escapeHtml(r.invoice||'')}</td>
          <td>${escapeHtml(r.date||'')}</td>
          <td>${escapeHtml(r.guideName||r.guide||'Unassigned')}</td>
          <td>Rs. ${(Number(r.totalAmount) || sumSale(r)).toFixed(2)}</td>
          <td>Rs. ${commissionForSale(r).toFixed(2)}</td>
        </tr>
      `).join('');

      const html = `<!doctype html><html><head><meta charset="utf-8"><title>Guide Commission Report</title>${style}</head><body>
        <div class="report">
          <div class="header">
            <div>
              <div class="brand">WoodCarving Co.</div>
              <div class="meta">Official Guide Commission Report</div>
            </div>
            <div style="text-align:right">
              <div class="meta">Date: ${new Date().toLocaleDateString()}</div>
              <div class="meta">Invoices: ${rows.length}</div>
            </div>
          </div>
          <div class="content">
            <table>
              <thead><tr><th>Invoice</th><th>Date</th><th>Guide</th><th>Sale (Rs.)</th><th>Commission (Rs.)</th></tr></thead>
              <tbody>${rowsHtml}</tbody>
              <tfoot><tr><td colspan="3">Totals</td><td>Rs. ${totals.totalSales.toFixed(2)}</td><td>Rs. ${totals.totalCommission.toFixed(2)}</td></tr></tfoot>
            </table>
            <div class="signature">
              <div class="sig-box">Prepared By</div>
              <div class="sig-box">Approved By</div>
            </div>
          </div>
          <div style="margin-top:18px" class="noprint">
            <button onclick="window.print()" style="padding:8px 12px;border-radius:6px;border:1px solid #ddd;background:#fff">Print</button>
          </div>
        </div>
      </body></html>`;

      w.document.open(); w.document.write(html); w.document.close(); w.focus();
      // give the window a moment to render resources before invoking print
      setTimeout(() => { try { w.print(); } catch { void 0; } }, 400);
    } catch (err) { console.error('print', err); alert('Print failed'); }
  }

  return (
    <div className="p-8">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-800">Guide Commission Reports</h1>
        <p className="text-gray-600">View commissions paid to guides, filter by date and guide, and export reports.</p>
      </div>

      <div className="bg-white rounded-lg shadow p-6 mb-6">
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
          <div>
            <label className="block text-xs text-gray-600 mb-1">Search</label>
            <div className="flex items-center border rounded px-3 h-10">
              <Search className="text-gray-400" size={18} />
              <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search invoice or customer..." className="flex-1 ml-3 h-full bg-transparent outline-none text-sm" />
            </div>
          </div>
          <div>
            <label className="block text-xs text-gray-600 mb-1">Guide</label>
            <select value={guideFilter} onChange={e=>setGuideFilter(e.target.value)} className="w-full px-3 py-2 border rounded h-10 text-sm">
              {guides.map(g => <option key={g} value={g}>{g}</option>)}
            </select>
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
            <label className="text-sm">Sort</label>
            <select value={sortBy} onChange={e=>setSortBy(e.target.value)} className="px-2 py-1 border rounded text-sm">
              <option value="commission">Commission</option>
              <option value="amount">Sale Amount</option>
              <option value="date">Date</option>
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
          <div className="text-2xl font-semibold">{totals.invoices}</div>
        </div>
        <div className="bg-white rounded-lg shadow p-4">
          <div className="text-sm text-gray-600">Total Sales</div>
          <div className="text-2xl font-semibold">Rs. {totals.totalSales.toFixed(2)}</div>
        </div>
        <div className="bg-white rounded-lg shadow p-4">
          <div className="text-sm text-gray-600">Total Commission</div>
          <div className="text-2xl font-semibold">Rs. {totals.totalCommission.toFixed(2)}</div>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-lg font-semibold mb-4">Commission Details</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left table-auto">
            <thead>
              <tr className="text-sm text-gray-600">
                <th className="px-3 py-2">Invoice</th>
                <th className="px-3 py-2">Date</th>
                <th className="px-3 py-2">Guide</th>
                <th className="px-3 py-2">Sale Amount</th>
                <th className="px-3 py-2">Commission</th>
                <th className="px-3 py-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map(s => (
                <tr key={s.id || s.invoice} className="border-t">
                  <td className="px-3 py-2 align-top">{s.invoice || '-'}</td>
                  <td className="px-3 py-2 align-top">{s.date ? new Date(s.date).toLocaleDateString() : '-'}</td>
                  <td className="px-3 py-2 align-top">{s.guideName || s.guide || 'Unassigned'}</td>
                  <td className="px-3 py-2 align-top">Rs. {Number(s.totalAmount || sumSale(s)).toFixed(2)}</td>
                  <td className="px-3 py-2 align-top">Rs. {commissionForSale(s).toFixed(2)}</td>
                  <td className="px-3 py-2 align-top">
                    <div className="flex gap-2">
                      <button onClick={()=>viewSale(s)} className="px-2 py-1 bg-gray-100 rounded text-sm">View</button>
                    </div>
                  </td>
                </tr>
              ))}
              {sorted.length === 0 && (<tr><td colSpan={6} className="p-4 text-sm text-gray-500">No records</td></tr>)}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function sampleData() {
  return [
    { id: 's1', invoice: 'INV2001', date: new Date().toISOString().slice(0,10), customer: 'A Silva', guideName: 'G. Perera', items: [{name:'Mask', qty:2, price:2500, commissionPercent:5}], totalAmount:5000 },
    { id: 's2', invoice: 'INV2002', date: new Date(Date.now()-86400000).toISOString().slice(0,10), customer: 'B Perera', guideName: 'K. Fernando', items: [{name:'Bowl', qty:3, price:1500, commissionPercent:4}], totalAmount:4500 }
  ];
}

function escapeHtml(s) { return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }

function sumSale(o) { return (o.items || []).reduce((s,it) => s + ((Number(it.qty)||0) * (Number(it.price)||0)), 0); }

function commissionForSale(o) {
  if (o.commissionTotal != null) return Number(o.commissionTotal) || 0;
  return (o.items || []).reduce((s,it) => s + (Number(it.commissionAmount) || ((Number(it.qty)||0) * (Number(it.price)||0) * (Number(it.commissionPercent)||0) / 100)), 0);
}

function viewSale(s) {
  try {
    const w = window.open('', '_blank'); if (!w) return alert('popup blocked');
    const style = `
      <style>
        @media print { .noprint { display: none } }
        body{font-family:Segoe UI, Roboto, Arial, sans-serif;color:#111;margin:0;padding:24px}
        .inv{max-width:820px;margin:0 auto}
        .inv-header{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:18px}
        .brand{font-size:20px;font-weight:700}
        .meta{font-size:13px;color:#444}
        table{width:100%;border-collapse:collapse;margin-top:12px}
        th,td{border:1px solid #e5e7eb;padding:10px;text-align:left;font-size:13px}
        th{background:#f8fafc}
        tfoot td{font-weight:600}
        .right{text-align:right}
        .notes{margin-top:12px;font-size:13px;color:#555}
      </style>
    `;

    const items = (s.items || []).map(it => {
      const lineTotal = (Number(it.qty)||0) * (Number(it.price)||0);
      const comm = Number(it.commissionAmount) || (lineTotal * (Number(it.commissionPercent)||0) / 100) || 0;
      return `<tr><td>${escapeHtml(it.name||'')}</td><td class="right">${Number(it.qty)||0}</td><td class="right">Rs. ${(Number(it.price)||0).toFixed(2)}</td><td class="right">Rs. ${lineTotal.toFixed(2)}</td><td class="right">Rs. ${comm.toFixed(2)}</td></tr>`;
    }).join('');

    const html = `<!doctype html><html><head><meta charset="utf-8"><title>Invoice ${escapeHtml(s.invoice||'')}</title>${style}</head><body>
      <div class="inv">
        <div class="inv-header">
          <div>
            <div class="brand">WoodCarving Co.</div>
            <div class="meta">Handcrafted goods • Official Invoice</div>
          </div>
          <div style="text-align:right">
            <div class="meta">Invoice: <strong>${escapeHtml(s.invoice||'-')}</strong></div>
            <div class="meta">Date: <strong>${escapeHtml(s.date||'')}</strong></div>
            <div class="meta">Customer: <strong>${escapeHtml(s.customer||'-')}</strong></div>
            <div class="meta">Guide: <strong>${escapeHtml(s.guideName||s.guide||'Unassigned')}</strong></div>
          </div>
        </div>

        <table>
          <thead><tr><th>Item</th><th class="right">Qty</th><th class="right">Price</th><th class="right">Line Total</th><th class="right">Commission</th></tr></thead>
          <tbody>${items}</tbody>
          <tfoot>
            <tr><td colspan="3">Subtotal</td><td class="right">Rs. ${(Number(s.totalAmount) || sumSale(s)).toFixed(2)}</td><td class="right">Rs. ${commissionForSale(s).toFixed(2)}</td></tr>
          </tfoot>
        </table>

        <div class="notes">Notes: ${escapeHtml(s.notes || '')}</div>

        <div style="margin-top:20px" class="noprint">
          <button onclick="window.print()" style="padding:8px 12px;border-radius:6px;border:1px solid #ddd;background:#fff">Print</button>
        </div>
      </div>
    </body></html>`;

    w.document.open(); w.document.write(html); w.document.close(); w.focus();
    setTimeout(()=>{ try { w.print(); } catch { void 0; } }, 300);
  } catch (e) { console.error(e); alert('Unable to open sale view'); }
}
