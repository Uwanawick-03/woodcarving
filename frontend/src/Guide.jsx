import { useState } from "react";
import { Edit2, Trash2, Search, X, Star, DollarSign } from "lucide-react";

export default function Guide() {
  const [guides, setGuides] = useState([
    {
      id: "g_1",
      name: "Nimal Perera",
      email: "nimal@example.lk",
      phone: "+94 77 123 4567",
      commissionRate: 5,
      languages: ["Sinhala", "English"],
      assignedTours: 18,
      status: "Active",
    },
    {
      id: "g_2",
      name: "Kumari Silva",
      email: "kumari@example.lk",
      phone: "+94 77 987 6543",
      commissionRate: 6,
      languages: ["Tamil", "English"],
      assignedTours: 24,
      status: "Active",
    }
  ]);

  // Ledger: per-order commission entries
  const [ledger, setLedger] = useState([
    // sample existing commissions (generated from past sales)
    { id: 'cl_1', guideId: 'g_1', orderId: 'SO1001', date: '2025-10-01', saleAmount: 1500000, commissionAmount: 75000, rateUsed: 5, paid: false },
    { id: 'cl_2', guideId: 'g_2', orderId: 'SO1002', date: '2025-10-10', saleAmount: 2200000, commissionAmount: 132000, rateUsed: 6, paid: false }
  ]);

  const [payouts, setPayouts] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    commissionRate: 5,
    languages: "",
    bankName: "",
    bankAccountNumber: "",
    status: "Active",
  });

  const [ledgerModalGuideId, setLedgerModalGuideId] = useState(null);
  const [selectedLedgerIds, setSelectedLedgerIds] = useState(new Set());

  const statuses = ["Active", "Inactive", "On Leave"];

  // Helpers for currency display (LKR)
  const formatLKR = (value) => {
    if (value === undefined || value === null) return "Rs. 0";
    return `Rs. ${Number(value).toLocaleString('en-LK')}`;
  };

  // Add or update guide
  const handleSubmit = (e) => {
    e.preventDefault();

    if (!formData.name || !formData.email || !formData.phone) {
      alert("Please fill name, email and phone");
      return;
    }

    const languagesArr = formData.languages
      .split(",")
      .map(s => s.trim())
      .filter(Boolean);

    if (editingId) {
      setGuides(guides.map(g =>
        g.id === editingId ? { ...g, ...formData, languages: languagesArr, commissionRate: parseFloat(formData.commissionRate) } : g
      ));
    } else {
      setGuides([...guides, {
        ...formData,
        id: `g_${guides.length + 1}`,
        languages: languagesArr,
        commissionRate: parseFloat(formData.commissionRate),
        rating: 0,
        assignedTours: 0,
      }]);
    }

    resetForm();
  };

  // Edit guide
  const handleEdit = (guide) => {
    setEditingId(guide.id);
    setFormData({
      name: guide.name,
      email: guide.email,
      phone: guide.phone,
      commissionRate: guide.commissionRate,
      languages: guide.languages.join(", "),
      bankName: guide.bankName || "",
      bankAccountNumber: guide.bankAccountNumber || "",
      status: guide.status || "Active",
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Delete guide (and related ledger entries)
  const handleDelete = (id) => {
    if (window.confirm("Are you sure you want to delete this guide? This will also remove related commission entries.")) {
      setGuides(guides.filter(g => g.id !== id));
      setLedger(ledger.filter(l => l.guideId !== id));
    }
  };

  const resetForm = () => {
    setFormData({
      name: "",
      email: "",
      phone: "",
      commissionRate: 5,
      languages: "",
      bankName: "",
      bankAccountNumber: "",
      status: "Active",
    });
    setEditingId(null);
  };

  // Filtered list
  const filtered = guides.filter(g =>
    g.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    g.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
    g.languages.join(", ").toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Stats derived from ledger
  const totalGuides = guides.length;
  const activeGuides = guides.filter(g => g.status === 'Active').length;
  const totalCommissionFromLedger = ledger.reduce((s, l) => s + (l.commissionAmount || 0), 0);
  const unpaidCommissionTotal = ledger.filter(l => !l.paid).reduce((s, l) => s + (l.commissionAmount || 0), 0);

  // Ledger helpers
  const getLedgerForGuide = (guideId) => ledger.filter(l => l.guideId === guideId);
  const getUnpaidForGuide = (guideId) => getLedgerForGuide(guideId).filter(l => !l.paid).reduce((s, l) => s + (l.commissionAmount || 0), 0);
  const getPaidForGuide = (guideId) => getLedgerForGuide(guideId).filter(l => l.paid).reduce((s, l) => s + (l.commissionAmount || 0), 0);

  // Open ledger modal for a guide
  const openLedgerModal = (guideId) => {
    setSelectedLedgerIds(new Set());
    setLedgerModalGuideId(guideId);
  };

  // Toggle select ledger entry
  const toggleSelectLedger = (id) => {
    setSelectedLedgerIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  // Mark selected ledger entries as paid and create a payout record
  const paySelected = () => {
    if (selectedLedgerIds.size === 0) return alert('Select at least one ledger entry to pay.');
    const ids = Array.from(selectedLedgerIds);
    const amount = ids.reduce((s, id) => s + (ledger.find(l => l.id === id)?.commissionAmount || 0), 0);
    const guideId = ledger.find(l => l.id === ids[0])?.guideId;
    if (!guideId) return;

    // mark ledger entries paid
    setLedger(prev => prev.map(l => ids.includes(l.id) ? { ...l, paid: true } : l));

    // add payout
    const payout = { id: `po_${Date.now()}`, guideId, date: new Date().toISOString(), amount, entries: ids };
    setPayouts(prev => [...prev, payout]);

    setSelectedLedgerIds(new Set());
    alert(`Paid ${formatLKR(amount)} to guide.`);
  };

  // Simulate adding a commission from a sales order (for testing)
  const simulateAddCommission = (guideId) => {
    const saleAmount = parseFloat(prompt('Sale amount (LKR)', '100000')) || 0;
    const guide = guides.find(g => g.id === guideId);
    if (!guide) return;
    const rate = guide.commissionRate || 0;
    const commissionAmount = Math.round((saleAmount * rate) / 100);
    const entry = { id: `cl_${Date.now()}`, guideId, orderId: `SO_${Math.floor(Math.random()*9000)+1000}`, date: new Date().toISOString().split('T')[0], saleAmount, commissionAmount, rateUsed: rate, paid: false };
    setLedger(prev => [...prev, entry]);
  };

  return (
    <div className="p-8">
      <div className="mb-6">
        <h1 className="text-4xl font-bold text-gray-800 mb-2">Guide Management</h1>
        <p className="text-gray-600">Manage guides, commission ledger, and payouts (all amounts in LKR)</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
        <div className="bg-white rounded-lg shadow p-4 border-l-4 border-blue-600">
          <p className="text-sm text-gray-600">Total Guides</p>
          <p className="text-2xl font-bold text-gray-800">{totalGuides}</p>
        </div>
        <div className="bg-white rounded-lg shadow p-4 border-l-4 border-green-600">
          <p className="text-sm text-gray-600">Active</p>
          <p className="text-2xl font-bold text-gray-800">{activeGuides}</p>
        </div>
        <div className="bg-white rounded-lg shadow p-4 border-l-4 border-purple-600">
          <p className="text-sm text-gray-600">Total Commission (All time)</p>
          <p className="text-2xl font-bold text-gray-800">{formatLKR(totalCommissionFromLedger)}</p>
        </div>
        <div className="bg-white rounded-lg shadow p-4 border-l-4 border-orange-600">
          <p className="text-sm text-gray-600">Unpaid Commission</p>
          <p className="text-2xl font-bold text-gray-800">{formatLKR(unpaidCommissionTotal)}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Form */}
        <div className="lg:col-span-1">
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-semibold text-gray-800">{editingId ? 'Edit Guide' : 'Add New Guide'}</h2>
              {editingId && (
                <button onClick={resetForm} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
              )}
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Full Name *</label>
                <input value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })} className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500" />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Email *</label>
                <input value={formData.email} onChange={e => setFormData({ ...formData, email: e.target.value })} type="email" className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500" />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Phone *</label>
                <input value={formData.phone} onChange={e => setFormData({ ...formData, phone: e.target.value })} className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500" />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Commission Rate (%) *</label>
                <div className="relative">
                  <input type="number" min="0" max="100" step="0.1" value={formData.commissionRate} onChange={e => setFormData({ ...formData, commissionRate: e.target.value })} className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500" />
                  <span className="absolute right-3 top-2 text-gray-500">%</span>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Languages (comma separated)</label>
                <input value={formData.languages} onChange={e => setFormData({ ...formData, languages: e.target.value })} placeholder="e.g. Sinhala, English" className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500" />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Bank Name</label>
                <input value={formData.bankName} onChange={e => setFormData({ ...formData, bankName: e.target.value })} className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500" />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Bank Account Number</label>
                <input value={formData.bankAccountNumber} onChange={e => setFormData({ ...formData, bankAccountNumber: e.target.value })} className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500" />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
                <select value={formData.status} onChange={e => setFormData({ ...formData, status: e.target.value })} className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500">
                  {statuses.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>

              <div className="flex gap-2 pt-2">
                <button type="submit" className="flex-1 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700">{editingId ? 'Update' : 'Add'} Guide</button>
                {editingId && <button type="button" onClick={resetForm} className="flex-1 border px-4 py-2 rounded-lg">Cancel</button>}
              </div>
            </form>
          </div>
        </div>

        {/* List */}
        <div className="lg:col-span-2">
          <div className="mb-4 relative flex items-center gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-3 text-gray-400" size={18} />
              <input value={searchTerm} onChange={e => setSearchTerm(e.target.value)} placeholder="Search guides by name, email or language..." className="w-full pl-10 pr-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500" />
            </div>
            <div className="flex gap-2">
              <button onClick={() => { if (guides[0]) simulateAddCommission(guides[0].id); }} className="px-3 py-2 bg-gray-100 rounded-lg">Simulate Commission (first guide)</button>
              <button onClick={() => setLedgerModalGuideId('ALL')} className="px-3 py-2 bg-blue-600 text-white rounded-lg">View Ledger</button>
            </div>
          </div>

          <div className="space-y-4">
            {filtered.map(g => (
              <div key={g.id} className="bg-white rounded-lg shadow p-6 hover:shadow-lg transition-shadow">
                <div className="flex justify-between items-start mb-3">
                  <div>
                    <h3 className="text-xl font-semibold text-gray-800">{g.name}</h3>
                    <p className="text-sm text-gray-600">{g.email}</p>
                    <p className="text-sm text-gray-600">Languages: {g.languages.join(", ")}</p>
                  </div>
                  <div className="text-right">
                    <span className={`px-3 py-1 rounded-full text-sm font-semibold ${g.status === 'Active' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>{g.status}</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4 pb-4 border-b border-gray-200">
                  <div>
                    <p className="text-xs text-gray-500 uppercase">Phone</p>
                    <p className="font-medium text-gray-800">{g.phone}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 uppercase">Commission Rate</p>
                    <p className="font-medium text-blue-600">{g.commissionRate}%</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4 pb-4 border-b border-gray-200">
                  <div className="bg-blue-50 p-3 rounded-lg text-center">
                    <p className="text-xs text-gray-600">Assigned Tours</p>
                    <p className="text-2xl font-bold text-blue-600">{g.assignedTours}</p>
                  </div>
                  <div className="bg-white p-3 rounded-lg text-center">
                    <p className="text-xs text-gray-600">Unpaid Commission</p>
                    <p className="text-2xl font-bold text-gray-800">{formatLKR(getUnpaidForGuide(g.id))}</p>
                  </div>
                  <div className="bg-white p-3 rounded-lg text-center">
                    <p className="text-xs text-gray-600">Paid Commission</p>
                    <p className="text-2xl font-bold text-gray-800">{formatLKR(getPaidForGuide(g.id))}</p>
                  </div>
                </div>

                <div className="flex gap-2">
                  <button onClick={() => handleEdit(g)} className="flex-1 bg-blue-100 text-blue-700 px-4 py-2 rounded-lg flex items-center justify-center gap-2 hover:bg-blue-200"><Edit2 size={16} />Edit</button>
                  <button onClick={() => handleDelete(g.id)} className="flex-1 bg-red-100 text-red-700 px-4 py-2 rounded-lg flex items-center justify-center gap-2 hover:bg-red-200"><Trash2 size={16} />Delete</button>
                  <button onClick={() => openLedgerModal(g.id)} className="flex-1 bg-gray-100 text-gray-800 px-4 py-2 rounded-lg">Ledger</button>
                </div>
              </div>
            ))}

            {filtered.length === 0 && (
              <div className="bg-white rounded-lg shadow p-12 text-center text-gray-500">No guides found</div>
            )}
          </div>

              <div className="mt-6 bg-blue-50 rounded-lg p-4 border-l-4 border-blue-600">
                <p>Showing <span className="font-semibold text-blue-600">{filtered.length}</span> of <span className="font-semibold text-blue-600">{guides.length}</span> guides</p>
              </div>
            </div>
          </div>

          {/* Recent Payouts */}
          <div className="mt-8">
            <h3 className="text-lg font-semibold mb-3">Recent Payouts</h3>
            {payouts.length === 0 ? (
              <div className="bg-white rounded-lg shadow p-4 text-gray-600">No payouts recorded yet.</div>
            ) : (
              <div className="space-y-2">
                {payouts.slice().reverse().map(po => (
                  <div key={po.id} className="bg-white rounded-lg shadow p-3 flex justify-between items-center">
                    <div>
                      <div className="font-semibold">{formatLKR(po.amount)}</div>
                      <div className="text-sm text-gray-500">{new Date(po.date).toLocaleString()} • {guides.find(g => g.id === po.guideId)?.name || po.guideId}</div>
                    </div>
                    <div className="text-sm text-gray-500">Entries: {po.entries.length}</div>
                  </div>
                ))}
              </div>
            )}
          </div>

      {/* Ledger Modal */}
      {ledgerModalGuideId && (
        <div className="fixed inset-0 bg-black bg-opacity-40 flex items-start justify-center p-6 z-50 overflow-auto">
          <div className="bg-white rounded-lg w-full max-w-3xl shadow-lg">
            <div className="flex items-center justify-between p-4 border-b">
              <h3 className="text-lg font-semibold">{ledgerModalGuideId === 'ALL' ? 'All Commissions Ledger' : `Ledger for ${guides.find(g => g.id === ledgerModalGuideId)?.name}`}</h3>
              <div className="flex items-center gap-2">
                <button onClick={() => { setLedgerModalGuideId(null); setSelectedLedgerIds(new Set()); }} className="text-gray-500 hover:text-gray-700"><X size={20} /></button>
              </div>
            </div>

            <div className="p-4">
              <div className="mb-4 flex gap-2">
                <button onClick={paySelected} className="px-4 py-2 bg-green-600 text-white rounded">Pay Selected</button>
                <div className="ml-auto text-sm text-gray-600">Selected: {selectedLedgerIds.size}</div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-100 text-left">
                      <th className="p-3">#</th>
                      <th className="p-3">Date</th>
                      <th className="p-3">Guide</th>
                      <th className="p-3">Order</th>
                      <th className="p-3">Sale Amount</th>
                      <th className="p-3">Commission</th>
                      <th className="p-3">Rate</th>
                      <th className="p-3">Paid</th>
                      <th className="p-3">Select</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ledger
                      .filter(l => ledgerModalGuideId === 'ALL' ? true : l.guideId === ledgerModalGuideId)
                      .map((l, idx) => (
                        <tr key={l.id} className="border-b">
                          <td className="p-3 align-top">{idx+1}</td>
                          <td className="p-3 align-top">{l.date}</td>
                          <td className="p-3 align-top">{guides.find(g => g.id === l.guideId)?.name}</td>
                          <td className="p-3 align-top">{l.orderId}</td>
                          <td className="p-3 align-top">{formatLKR(l.saleAmount)}</td>
                          <td className="p-3 align-top">{formatLKR(l.commissionAmount)}</td>
                          <td className="p-3 align-top">{l.rateUsed}%</td>
                          <td className="p-3 align-top">{l.paid ? 'Yes' : 'No'}</td>
                          <td className="p-3 align-top">
                            {!l.paid && (
                              <input type="checkbox" checked={selectedLedgerIds.has(l.id)} onChange={() => toggleSelectLedger(l.id)} />
                            )}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}