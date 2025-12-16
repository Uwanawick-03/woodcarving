import { useEffect, useState } from "react";
import { X, Edit2, Trash2, Plus, Search } from "lucide-react";
import { api } from "./services/apiClient";
import { messageBox } from "./MessageBoxProvider";

export default function User({ currentUser }) {
  const [users, setUsers] = useState([]);

  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    username: "",
    password: "",
    role: "Staff",
    status: "Active",
  });

  const roles = ["Admin", "Manager", "Staff", "Supervisor"];
  const statuses = ["Active", "Inactive"];

  const [userPermissions, setUserPermissions] = useState({
    canView: true,
    canAdd: true,
    canEdit: true,
    canDelete: true,
  });

  // Load effective permissions for the logged-in role from backend RolePermission
  useEffect(() => {
    const role = currentUser?.role;
    if (!role) return;

    const loadPerms = async () => {
      try {
        const data = await api.get(`/permissions/${role}`);
        if (data?.permissionsJson) {
          const obj = JSON.parse(data.permissionsJson);
          const arr = obj["User Management"] || [true, true, true, true];
          setUserPermissions({
            canView: !!arr[0],
            canAdd: !!arr[1],
            canEdit: !!arr[2],
            canDelete: !!arr[3],
          });
        }
      } catch (err) {
        console.error("Failed to load role permissions", err);
      }
    };

    loadPerms();
  }, [currentUser]);

  useEffect(() => {
    loadUsers();
  }, []);

  const loadUsers = async () => {
    try {
      const data = await api.get("/users");
      setUsers(data);
    } catch (err) {
      console.error("Failed to load users", err);
      alert("Failed to load users from server");
    }
  };

  // Add new user
  const handleAdd = () => {
    if (!userPermissions.canAdd) {
      alert("You do not have permission to add users.");
      return;
    }
    setEditingId(null);
    setFormData({ name: "", email: "", username: "", password: "", role: "Staff", status: "Active" });
    setShowModal(true);
  };

  // Edit user
  const handleEdit = (user) => {
    if (!userPermissions.canEdit) {
      alert("You do not have permission to edit users.");
      return;
    }
    setEditingId(user.id);
    setFormData({ ...user, password: "" });
    setShowModal(true);
  };

  // Delete user
  const handleDelete = async (id) => {
    if (!userPermissions.canDelete) {
      alert("You do not have permission to delete users.");
      return;
    }
    const confirmed = await messageBox.confirm({ title: "Delete User", message: "Are you sure you want to delete this user?" });
    if (!confirmed) return;
    try {
      await api.delete(`/users/${id}`);
      setUsers(users.filter((user) => user.id !== id));
    } catch (err) {
      console.error("Delete failed", err);
      alert("Unable to delete user");
    }
  };

  // Save user
  const handleSave = async () => {
    const creating = !editingId;
    if (creating && !userPermissions.canAdd) {
      alert("You do not have permission to add users.");
      return;
    }
    if (!creating && !userPermissions.canEdit) {
      alert("You do not have permission to edit users.");
      return;
    }
    if (!formData.name || !formData.email || (!editingId && (!formData.username || !formData.password))) {
      alert("Please fill all required fields");
      return;
    }

    try {
      if (editingId) {
        const payload = { ...formData, id: editingId };
        if (!payload.password) delete payload.password;
        const updated = await api.put(`/users/${editingId}`, payload);
        setUsers(users.map((user) => (user.id === editingId ? updated : user)));
      } else {
        const created = await api.post("/users", formData);
        setUsers([...users, created]);
      }
      setShowModal(false);
      setFormData({ name: "", email: "", username: "", password: "", role: "Staff", status: "Active" });
    } catch (err) {
      console.error("Save failed", err);
      alert(err.message || "Unable to save user");
    }
  };

  // Filter users
  const filteredUsers = users.filter(
    (user) =>
      user.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="p-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-4xl font-bold text-gray-800 mb-2">User Management</h1>
        <p className="text-gray-600">Manage staff members, assign roles, and control access</p>
      </div>

      {/* Controls */}
      <div className="flex flex-col md:flex-row gap-4 mb-8 justify-between items-center">
        {/* Search Bar */}
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-3 text-gray-400" size={20} />
          <input
            type="text"
            placeholder="Search users by name or email..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {/* Add User Button (hidden if role cannot add) */}
        {userPermissions.canAdd && (
          <button
            onClick={handleAdd}
            className="flex items-center gap-2 bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition-colors duration-200 font-semibold"
          >
            <Plus size={20} />
            Add User
          </button>
        )}
      </div>

      {/* Users Table */}
      <div className="bg-white rounded-lg shadow-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-gray-100 border-b">
                <th className="px-6 py-4 text-left text-sm font-semibold text-gray-700">Name</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-gray-700">Email</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-gray-700">Role</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-gray-700">Status</th>
                <th className="px-6 py-4 text-center text-sm font-semibold text-gray-700">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredUsers.length > 0 ? (
                filteredUsers.map((user) => (
                  <tr key={user.id} className="border-b hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-4 text-gray-800 font-medium">{user.name}</td>
                    <td className="px-6 py-4 text-gray-600">{user.email}</td>
                    <td className="px-6 py-4">
                      <span className="inline-block px-3 py-1 bg-blue-100 text-blue-800 rounded-full text-sm font-semibold">
                        {user.role}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`inline-block px-3 py-1 rounded-full text-sm font-semibold ${
                          user.status === "Active"
                            ? "bg-green-100 text-green-800"
                            : "bg-red-100 text-red-800"
                        }`}
                      >
                        {user.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <div className="flex gap-2 justify-center">
                        {userPermissions.canEdit && (
                          <button
                            onClick={() => handleEdit(user)}
                            className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                            title="Edit user"
                          >
                            <Edit2 size={18} />
                          </button>
                        )}
                        {userPermissions.canDelete && (
                          <button
                            onClick={() => handleDelete(user.id)}
                            className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            title="Delete user"
                          >
                            <Trash2 size={18} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="5" className="px-6 py-12 text-center text-gray-500">
                    No users found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* User Count */}
      <div className="mt-4 text-sm text-gray-600">
        Showing <span className="font-semibold">{filteredUsers.length}</span> of{" "}
        <span className="font-semibold">{users.length}</span> users
      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full">
            {/* Modal Header */}
            <div className="flex justify-between items-center p-6 border-b">
              <h2 className="text-xl font-bold text-gray-800">
                {editingId ? "Edit User" : "Add New User"}
              </h2>
              <button
                onClick={() => setShowModal(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X size={24} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-4">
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

              {/* Username (required for backend) */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Username {editingId ? "" : "*"}
                </label>
                <input
                  type="text"
                  value={formData.username}
                  onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                  placeholder="Enter username"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Password (required for new users) */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Password {editingId ? "(leave blank to keep current)" : "*"}
                </label>
                <input
                  type="password"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  placeholder={editingId ? "Leave blank to keep existing password" : "Enter password"}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Role */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Role
                </label>
                <select
                  value={formData.role}
                  onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {roles.map((role) => (
                    <option key={role} value={role}>
                      {role}
                    </option>
                  ))}
                </select>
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
            </div>

            {/* Modal Footer */}
            <div className="flex gap-3 p-6 border-t bg-gray-50">
              <button
                onClick={() => setShowModal(false)}
                className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 font-semibold transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-semibold transition-colors"
              >
                {editingId ? "Update" : "Add"} User
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}