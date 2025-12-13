import React from "react";

const Login = () => {
    return (
        <div className="login-container bg-gray-400 min-h-screen flex flex-col items-center justify-center">
            <h1>Login</h1>
            <form>
                <div>
                    <label htmlFor="username">Username:</label>
                    <input type="text" id="username" name="username" />
                </div>
                <div>
                    <label htmlFor="password">Password:</label>
                    <input type="password" id="password" name="password" />
                </div>
                <button type="submit">Login</button>
            </form>
        </div>
    );
}
export default Login;