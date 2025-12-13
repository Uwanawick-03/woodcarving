import { useState } from "react";
import { Edit2, Trash2, Search, X, DollarSign, TrendingUp } from "lucide-react";

export default function SalesAssistant() {
  const [assistants, setAssistants] = useState([
    {
      id: "1",
      name: "Michael Brown",
      email: "michael@example.com",
      phone: "+1 555-0301",
      commissionRate: 5,
      bankAccountNumber: "1234567890",
      bankName: "National Bank",
      totalSales: 45000,
      totalCommission: 2250,
      salesCount: 15,
      status: "Active"
    },
    {
      id: "2",
      name: "Sarah Davis",
      email: "sarah@example.com",
      phone: "+1 555-0302",
      commissionRate: 7,
      bankAccountNumber: "0987654321",
      bankName: "Global Bank",
      totalSales: 62000,
      totalCommission: 4340,
      salesCount: 22,
      status: "Active"
    },
    {
      id: "3",
      name: "James Wilson",
      email: "james@example.com",
      phone: "+1 555-0303",
      commissionRate: 5,
      bankAccountNumber: "5555555555",
      bankName: "Community Bank",
      totalSales: 38000,
      totalCommission: 1900,
      salesCount: 12,
      status: "Inactive"
    }
  ]);

  const [searchTerm, setSearchTerm] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    commissionRate: 5,
    bankAccountNumber: "",
    bankName: "",
    status: "Active"
  });

  const statuses = ["Active", "Inactive", "On Leave"];

  // Add or update assistant
  const handleSubmit = (e) => {
    e.preventDefault();
    
    if (!formData.name || !formData.email || !formData.phone) {
      alert("Please fill all required fields");
      return;
    }

    if (formData.commissionRate < 0 || formData.commissionRate > 100) {
      alert("Commission rate must be between 0 and 100");
      return;
    }

    if (editingId) {
      setAssistants(assistants.map(assistant =>
        assistant.id === editingId 
          ? { 
              ...assistant,
              ...formData,
              commissionRate: parseFloat(formData.commissionRate)
            }
          : assistant
      ));
    } else {
      setAssistants([...assistants, {
        ...formData,
        id: `s_${assistants.length + 1}`,
        commissionRate: parseFloat(formData.commissionRate),
        totalSales: 0,
        totalCommission: 0,
        salesCount: 0
      }]);
    }

    resetForm();
  };

  // Edit assistant
  const handleEdit = (assistant) => {
    setEditingId(assistant.id);
    setFormData({
      name: assistant.name,
      email: assistant.email,
      phone: assistant.phone,
      commissionRate: assistant.commissionRate,
      bankAccountNumber: assistant.bankAccountNumber,
      bankName: assistant.bankName,
      status: assistant.status
    });
  };

  // Delete assistant
  const handleDelete = (id) => {
    if (window.confirm("Are you sure you want to delete this sales assistant?")) {
      setAssistants(assistants.filter(assistant => assistant.id !== id));
    }
  };

  // Reset form
  const resetForm = () => {
    setFormData({
      name: "",
      email: "",
      phone: "",
      commissionRate: 5,
      bankAccountNumber: "",
      bankName: "",
      status: "Active"
    });
    setEditingId(null);
  };

  // Filter assistants
  const filteredAssistants = assistants.filter(assistant =>
    assistant.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    assistant.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Calculate statistics
  const totalSalesSum = assistants.reduce((sum, a) => sum + a.totalSales, 0);
  const totalCommissionSum = assistants.reduce((sum, a) => sum + a.totalCommission, 0);
  const activeCount = assistants.filter(a => a.status === "Active").length;

  return (
    <div className="p-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-4xl font-bold text-gray-800 mb-2">Sales Assistant Management</h1>
        <p className="text-gray-600">Manage sales team, track commissions, and monitor performance</p>
      </div>

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
        <div className="bg-white rounded-lg shadow-md p-6 border-l-4 border-blue-600">
          <div className="flex justify-between items-center">
            <div>
              <p className="text-gray-600 text-sm">Total Assistants</p>
              <p className="text-3xl font-bold text-gray-800">{assistants.length}</p>
            </div>
            <div className="text-blue-600 opacity-50">
              <TrendingUp size={32} />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-md p-6 border-l-4 border-green-600">
          <div className="flex justify-between items-center">
            <div>
              <p className="text-gray-600 text-sm">Active</p>
              <p className="text-3xl font-bold text-gray-800">{activeCount}</p>
            </div>
            <div className="text-green-600 opacity-50">
              <TrendingUp size={32} />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-md p-6 border-l-4 border-purple-600">
          <div className="flex justify-between items-center">
            <div>
              <p className="text-gray-600 text-sm">Total Sales</p>
              <p className="text-3xl font-bold text-gray-800">Rs. {(totalSalesSum / 1000).toFixed(1)}K</p>
            </div>
            <div className="text-purple-600 opacity-50">
              <DollarSign size={32} />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-md p-6 border-l-4 border-orange-600">
          <div className="flex justify-between items-center">
            <div>
              <p className="text-gray-600 text-sm">Total Commission</p>
              <p className="text-3xl font-bold text-gray-800">Rs. {(totalCommissionSum / 1000).toFixed(1)}K</p>
            </div>
            <div className="text-orange-600 opacity-50">
              <DollarSign size={32} />
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Form Section */}
        <div className="lg:col-span-1">
          <div className="bg-white rounded-lg shadow-lg p-6">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-bold text-gray-800">
                {editingId ? "Edit Assistant" : "Add New Assistant"}
              </h2>
              {editingId && (
                <button
                  onClick={resetForm}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <X size={24} />
                </button>
              )}
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Name */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Full Name *
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Enter full name"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Email */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Email *
                </label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="Enter email address"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Phone */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Phone *
                </label>
                <input
                  type="tel"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="Enter phone number"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Commission Rate */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Commission Rate (%) *
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.1"
                    value={formData.commissionRate}
                    onChange={(e) => setFormData({ ...formData, commissionRate: e.target.value })}
                    placeholder="Enter commission rate"
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <span className="absolute right-3 top-2 text-gray-500">%</span>
                </div>
              </div>

              {/* Bank Name */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Bank Name
                </label>
                <input
                  type="text"
                  value={formData.bankName}
                  onChange={(e) => setFormData({ ...formData, bankName: e.target.value })}
                  placeholder="Enter bank name"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Bank Account Number */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Bank Account Number
                </label>
                <input
                  type="text"
                  value={formData.bankAccountNumber}
                  onChange={(e) => setFormData({ ...formData, bankAccountNumber: e.target.value })}
                  placeholder="Enter account number"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Status */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Status
                </label>
                <select
                  value={formData.status}
                  onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {statuses.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </div>

              {/* Buttons */}
              <div className="flex gap-2 pt-4">
                <button
                  type="submit"
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-semibold transition-colors"
                >
                  {editingId ? "Update" : "Add"} Assistant
                </button>
                {editingId && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 font-semibold transition-colors"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>

        {/* Assistants List Section */}
        <div className="lg:col-span-2">
          {/* Search Bar */}
          <div className="mb-6 relative">
            <Search className="absolute left-3 top-3 text-gray-400" size={20} />
            <input
              type="text"
              placeholder="Search assistants..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Assistants Cards */}
          <div className="space-y-4">
            {filteredAssistants.length > 0 ? (
              filteredAssistants.map((assistant) => (
                <div key={assistant.id} className="bg-white rounded-lg shadow-md p-6 hover:shadow-lg transition-shadow">
                  {/* Header */}
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <h3 className="text-xl font-bold text-gray-800">{assistant.name}</h3>
                      <p className="text-gray-600 text-sm">{assistant.email}</p>
                    </div>
                    <span
                      className={`px-3 py-1 rounded-full text-sm font-semibold ${
                        assistant.status === "Active"
                          ? "bg-green-100 text-green-800"
                          : assistant.status === "Inactive"
                          ? "bg-red-100 text-red-800"
                          : "bg-yellow-100 text-yellow-800"
                      }`}
                    >
                      {assistant.status}
                    </span>
                  </div>

                  {/* Details Grid */}
                  <div className="grid grid-cols-2 gap-4 mb-4 pb-4 border-b border-gray-200">
                    <div>
                      <p className="text-xs text-gray-500 uppercase tracking-wide">Phone</p>
                      <p className="text-gray-800 font-medium">{assistant.phone}</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500 uppercase tracking-wide">Commission Rate</p>
                      <p className="text-gray-800 font-medium text-lg text-blue-600">{assistant.commissionRate}%</p>
                    </div>
                    <div className="col-span-2">
                      <p className="text-xs text-gray-500 uppercase tracking-wide">Bank Details</p>
                      <p className="text-gray-800 font-medium">{assistant.bankName} - {assistant.bankAccountNumber}</p>
                    </div>
                  </div>

                  {/* Performance Metrics */}
                  <div className="grid grid-cols-3 gap-3 mb-4 pb-4 border-b border-gray-200">
                    <div className="bg-blue-50 rounded-lg p-3 text-center">
                      <p className="text-xs text-gray-600">Sales Count</p>
                      <p className="text-2xl font-bold text-blue-600">{assistant.salesCount}</p>
                    </div>
                    <div className="bg-purple-50 rounded-lg p-3 text-center">
                      <p className="text-xs text-gray-600">Total Sales</p>
                      <p className="text-2xl font-bold text-purple-600">Rs. {(assistant.totalSales / 1000).toFixed(1)}K</p>
                    </div>
                    <div className="bg-orange-50 rounded-lg p-3 text-center">
                      <p className="text-xs text-gray-600">Commission</p>
                      <p className="text-2xl font-bold text-orange-600">Rs. {(assistant.totalCommission / 1000).toFixed(1)}K</p>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleEdit(assistant)}
                      className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-blue-100 text-blue-700 rounded-lg hover:bg-blue-200 font-semibold transition-colors"
                    >
                      <Edit2 size={18} />
                      Edit
                    </button>
                    <button
                      onClick={() => handleDelete(assistant.id)}
                      className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-red-100 text-red-700 rounded-lg hover:bg-red-200 font-semibold transition-colors"
                    >
                      <Trash2 size={18} />
                      Delete
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <div className="bg-white rounded-lg shadow-md p-12 text-center">
                <p className="text-gray-500 text-lg">No sales assistants found</p>
              </div>
            )}
          </div>

          {/* Summary */}
          <div className="mt-6 bg-blue-50 rounded-lg p-4 border-l-4 border-blue-600">
            <p className="text-gray-700">
              Showing <span className="font-semibold text-blue-600">{filteredAssistants.length}</span> of{" "}
              <span className="font-semibold text-blue-600">{assistants.length}</span> sales assistants
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}