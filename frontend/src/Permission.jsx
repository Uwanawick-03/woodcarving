import { useEffect, useState } from "react";
import { Save, RotateCcw, CheckCircle2, Circle } from "lucide-react";
import { api } from "./services/apiClient";

export default function Permission() {
  const roles = ["Admin", "Manager", "Staff"];

  const permissionCategories = [
    {
      category: "User Management",
      permissions: ["View Users", "Add Users", "Edit Users", "Delete Users"]
    },
    {
      category: "Permission Management",
      permissions: ["View Permissions", "Edit Permissions", "Assign Permissions"]
    },
    {
      category: "Supplier Management",
      permissions: ["View Suppliers", "Add Suppliers", "Edit Suppliers", "Delete Suppliers"]
    },
    {
      category: "Customer Management",
      permissions: ["View Customers", "Add Customers", "Edit Customers", "Delete Customers"]
    },
    {
      category: "Sales Assistant Management",
      permissions: ["View Assistants", "Add Assistants", "Edit Assistants", "Delete Assistants"]
    },
    {
      category: "Guide Management",
      permissions: ["View Guides", "Add Guides", "Edit Guides", "Delete Guides"]
    },
    {
      category: "Item Management",
      permissions: ["View Items", "Add Items", "Edit Items", "Delete Items"]
    },
    {
      category: "Purchase Order",
      permissions: ["View Orders", "Create Orders", "Edit Orders", "Delete Orders", "Approve Orders"]
    },
    {
      category: "GRN",
      permissions: ["View GRN", "Create GRN", "Edit GRN", "Delete GRN"]
    },
    {
      category: "Sales Order",
      permissions: ["View Sales Orders", "Create Orders", "Edit Orders", "Delete Orders", "Approve Orders"]
    },
    {
      category: "Invoice",
      permissions: ["View Invoices", "Create Invoices", "Edit Invoices", "Delete Invoices"]
    },
    {
      category: "Returns & Adjustments",
      permissions: ["View Returns", "Create Returns", "Edit Returns", "Approve Returns", "Stock Adjustment"]
    },
    {
      category: "Reports",
      permissions: ["View Stock Reports", "View Sales Reports", "View Commission Reports", "Export Reports"]
    }
  ];

  // Initial permissions state
  const [permissions, setPermissions] = useState({
    Admin: {
      "User Management": [true, true, true, true],
      "Permission Management": [true, true, true],
      "Supplier Management": [true, true, true, true],
      "Customer Management": [true, true, true, true],
      "Sales Assistant Management": [true, true, true, true],
      "Guide Management": [true, true, true, true],
      "Item Management": [true, true, true, true],
      "Purchase Order": [true, true, true, true, true],
      "GRN": [true, true, true, true],
      "Sales Order": [true, true, true, true, true],
      "Invoice": [true, true, true, true],
      "Returns & Adjustments": [true, true, true, true, true],
      "Reports": [true, true, true, true]
    },
    Manager: {
      "User Management": [true, false, true, false],
      "Permission Management": [true, false, false],
      "Supplier Management": [true, true, true, false],
      "Customer Management": [true, true, true, false],
      "Sales Assistant Management": [true, true, true, false],
      "Guide Management": [true, true, true, false],
      "Item Management": [true, true, true, false],
      "Purchase Order": [true, true, true, false, true],
      "GRN": [true, true, true, false],
      "Sales Order": [true, true, true, false, true],
      "Invoice": [true, true, true, false],
      "Returns & Adjustments": [true, true, false, true, true],
      "Reports": [true, true, true, true]
    },
    Staff: {
      "User Management": [true, false, false, false],
      "Permission Management": [true, false, false],
      "Supplier Management": [true, false, false, false],
      "Customer Management": [true, false, false, false],
      "Sales Assistant Management": [true, false, false, false],
      "Guide Management": [true, false, false, false],
      "Item Management": [true, false, false, false],
      "Purchase Order": [true, false, false, false, false],
      "GRN": [true, false, false, false],
      "Sales Order": [true, false, false, false, false],
      "Invoice": [true, false, false, false],
      "Returns & Adjustments": [true, false, false, false, false],
      "Reports": [true, false, false, false]
    }
  });

  const [selectedRole, setSelectedRole] = useState("Admin");
  const [isSaved, setIsSaved] = useState(false);

  useEffect(() => {
    loadRole(selectedRole);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedRole]);

  const loadRole = async (role) => {
    try {
      const saved = await api.get(`/permissions/${role}`);
      if (saved?.permissionsJson) {
        setPermissions(prev => ({
          ...prev,
          [role]: JSON.parse(saved.permissionsJson)
        }));
      }
    } catch (err) {
      // When no saved permissions exist, keep defaults without blocking UI.
      if (err?.message && !err.message.includes("404")) {
        console.error("Failed to load permissions", err);
      }
    }
  };

  // Toggle permission
  const togglePermission = (category, permissionIndex) => {
    setPermissions(prev => ({
      ...prev,
      [selectedRole]: {
        ...prev[selectedRole],
        [category]: prev[selectedRole][category].map((perm, idx) =>
          idx === permissionIndex ? !perm : perm
        )
      }
    }));
    setIsSaved(false);
  };

  // Grant all permissions for a category
  const grantAllCategory = (category) => {
    setPermissions(prev => ({
      ...prev,
      [selectedRole]: {
        ...prev[selectedRole],
        [category]: prev[selectedRole][category].map(() => true)
      }
    }));
    setIsSaved(false);
  };

  // Revoke all permissions for a category
  const revokeAllCategory = (category) => {
    setPermissions(prev => ({
      ...prev,
      [selectedRole]: {
        ...prev[selectedRole],
        [category]: prev[selectedRole][category].map(() => false)
      }
    }));
    setIsSaved(false);
  };

  // Grant all permissions for role
  const grantAll = () => {
    const allGranted = {};
    permissionCategories.forEach(cat => {
      allGranted[cat.category] = cat.permissions.map(() => true);
    });
    setPermissions(prev => ({
      ...prev,
      [selectedRole]: allGranted
    }));
    setIsSaved(false);
  };

  // Revoke all permissions for role
  const revokeAll = () => {
    const allRevoked = {};
    permissionCategories.forEach(cat => {
      allRevoked[cat.category] = cat.permissions.map(() => false);
    });
    setPermissions(prev => ({
      ...prev,
      [selectedRole]: allRevoked
    }));
    setIsSaved(false);
  };

  // Save permissions
  const handleSave = async () => {
    try {
      await api.post("/permissions", {
        role: selectedRole,
        permissionsJson: JSON.stringify(permissions[selectedRole])
      });
      setIsSaved(true);
      setTimeout(() => setIsSaved(false), 3000);
    } catch (err) {
      console.error("Failed to save permissions", err);
      alert(err.message || "Unable to save permissions");
    }
  };

  // Count granted permissions
  const countGranted = (role) => {
    let count = 0;
    permissionCategories.forEach(cat => {
      count += permissions[role][cat.category].filter(p => p).length;
    });
    return count;
  };

  return (
    <div className="p-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-4xl font-bold text-gray-800 mb-2">Permission Management</h1>
        <p className="text-gray-600">Manage role-based permissions and access control</p>
      </div>

      {/* Role Selector */}
      <div className="mb-8 flex gap-4 flex-wrap">
        {roles.map(role => (
          <button
            key={role}
            onClick={() => setSelectedRole(role)}
            className={`px-6 py-3 rounded-lg font-semibold transition-colors ${
              selectedRole === role
                ? "bg-blue-600 text-white shadow-lg"
                : "bg-white text-gray-700 border-2 border-gray-300 hover:border-blue-500"
            }`}
          >
            {role}
            <span className="ml-2 text-sm opacity-75">
              ({countGranted(role)} permissions)
            </span>
          </button>
        ))}
      </div>

      {/* Quick Actions */}
      <div className="mb-8 bg-white rounded-lg shadow-md p-4 flex gap-3">
        <button
          onClick={grantAll}
          className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors text-sm font-semibold"
        >
          Grant All
        </button>
        <button
          onClick={revokeAll}
          className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors text-sm font-semibold"
        >
          Revoke All
        </button>
        <button
          onClick={handleSave}
          className="ml-auto px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-semibold flex items-center gap-2"
        >
          <Save size={18} />
          Save Changes
        </button>
      </div>

      {/* Save Notification */}
      {isSaved && (
        <div className="mb-8 bg-green-100 border border-green-400 text-green-700 px-6 py-3 rounded-lg flex items-center gap-2">
          <CheckCircle2 size={20} />
          <span>Permissions saved successfully!</span>
        </div>
      )}

      {/* Permissions Grid */}
      <div className="space-y-4">
        {permissionCategories.map((category) => {
          const categoryPermissions = permissions[selectedRole][category.category];
          const grantedCount = categoryPermissions.filter(p => p).length;

          return (
            <div key={category.category} className="bg-white rounded-lg shadow-md overflow-hidden">
              {/* Category Header */}
              <div className="bg-gray-50 px-6 py-4 border-b flex justify-between items-center">
                <div>
                  <h3 className="text-lg font-bold text-gray-800">{category.category}</h3>
                  <p className="text-sm text-gray-600">
                    {grantedCount} of {category.permissions.length} permissions granted
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => grantAllCategory(category.category)}
                    className="px-3 py-1 bg-green-100 text-green-700 rounded text-sm hover:bg-green-200 transition-colors font-semibold"
                  >
                    Grant All
                  </button>
                  <button
                    onClick={() => revokeAllCategory(category.category)}
                    className="px-3 py-1 bg-red-100 text-red-700 rounded text-sm hover:bg-red-200 transition-colors font-semibold"
                  >
                    Revoke All
                  </button>
                </div>
              </div>

              {/* Permissions List */}
              <div className="p-6">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {category.permissions.map((perm, index) => (
                    <div
                      key={index}
                      onClick={() => togglePermission(category.category, index)}
                      className={`p-4 rounded-lg border-2 cursor-pointer transition-all ${
                        categoryPermissions[index]
                          ? "border-blue-500 bg-blue-50"
                          : "border-gray-300 bg-gray-50 hover:border-gray-400"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        {categoryPermissions[index] ? (
                          <CheckCircle2 className="text-blue-600" size={24} />
                        ) : (
                          <Circle className="text-gray-400" size={24} />
                        )}
                        <span className={`font-medium ${
                          categoryPermissions[index] ? "text-gray-800" : "text-gray-600"
                        }`}>
                          {perm}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Summary */}
      <div className="mt-8 bg-blue-50 rounded-lg p-6 border-l-4 border-blue-600">
        <h3 className="text-lg font-semibold text-gray-800 mb-4">Permission Summary for {selectedRole}</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {permissionCategories.map(cat => {
            const granted = permissions[selectedRole][cat.category].filter(p => p).length;
            return (
              <div key={cat.category} className="bg-white rounded p-3">
                <p className="text-sm font-semibold text-gray-700">{cat.category}</p>
                <p className="text-2xl font-bold text-blue-600">{granted}/{cat.permissions.length}</p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}