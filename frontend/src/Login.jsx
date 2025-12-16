import React, { useState } from "react";
import { api } from "./services/apiClient";

export default function Login({ onSuccess = () => {} }) {
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const submit = async (e) => {
        e.preventDefault();
        setError("");
        if (!username || !password) {
            setError("Please enter username and password");
            return;
        }
        setLoading(true);
        try { 
            const res = await api.post("/users/login", { username, password });
            setLoading(false);
            onSuccess(res.user);
        } catch (err) {
            setLoading(false);
            setError(err.message || "Invalid credentials");
        }
    };

    return (
        <div className="min-h-screen bg-gray-100 flex items-center justify-center px-4">
            <div className="w-full max-w-md bg-white rounded-xl shadow-md p-6">
                <div className="flex items-center gap-3 mb-4">
                    <div className="w-12 h-12 rounded-lg bg-gray-800 text-white flex items-center justify-center text-xl font-bold">WC</div>
                    <div>
                        <h1 className="text-lg font-semibold text-gray-800">Woodcarving</h1>
                        <div className="text-xs text-gray-500">Sign in to your account</div>
                    </div>
                </div>

                <form onSubmit={submit} className="space-y-4">
                    {error && <div className="text-sm text-red-600">{error}</div>}

                    <div>
                        <label htmlFor="username" className="block text-xs font-medium text-gray-600 mb-1">Username</label>
                        <input
                            id="username"
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            className="w-full px-3 py-2 border border-gray-200 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-300"
                            placeholder="Enter username"
                            autoComplete="username"
                        />
                    </div>

                    <div>
                        <label htmlFor="password" className="block text-xs font-medium text-gray-600 mb-1">Password</label>
                        <input
                            id="password"
                            type="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            className="w-full px-3 py-2 border border-gray-200 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-300"
                            placeholder="Enter password"
                            autoComplete="current-password"
                        />
                    </div>

                    <div className="flex items-center justify-between text-sm">
                        <label className="inline-flex items-center gap-2 text-gray-600">
                            <input type="checkbox" className="form-checkbox h-4 w-4 text-sky-600" />
                            Remember me
                        </label>
                        <a className="text-sky-600 hover:underline" href="#">Forgot?</a>
                    </div>

                    <div>
                        <button
                            type="submit"
                            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-md font-medium"
                            disabled={loading}
                        >
                            {loading ? (
                                <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"></path>
                                </svg>
                            ) : null}
                            <span>{loading ? "Signing in..." : "Sign in"}</span>
                        </button>
                    </div>
                </form>

                <div className="mt-4 text-center text-sm text-gray-500">
                    Don't have an account? <a className="text-sky-600 hover:underline" href="#">Contact admin</a>
                </div>
            </div>
        </div>
    );
}
