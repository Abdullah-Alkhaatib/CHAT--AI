import { FormEvent, useEffect, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";

import { registerUser } from "../../services/auth.service";
import { useAuth } from "../../context/AuthContext";

import "./Register.css";

const Register = () => {
    const navigate = useNavigate();
    const { login, isAuthenticated } = useAuth();

    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");

    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (isAuthenticated) {
            navigate("/chat", { replace: true });
        }
    }, [isAuthenticated, navigate]);

    const handleSubmit = async (
        event: FormEvent<HTMLFormElement>
    ) => {
        event.preventDefault();

        setError("");
        setLoading(true);

        try {
            const response = await registerUser({
                name,
                email,
                password,
            });

            const {
                user,
                accessToken,
                refreshToken,
            } = response.data;

            login(
                user,
                accessToken,
                refreshToken
            );

            navigate("/chat");
        } catch (error) {
            const serverMessage = axios.isAxiosError(error)
                ? error.response?.data?.message
                : undefined;

            if (typeof serverMessage === "string" && /already (registered|exists)|email.*(taken|exists)/i.test(serverMessage)) {
                setError("This email is already registered. Please log in or use another email.");
            } else if (typeof serverMessage === "string") {
                setError(serverMessage);
            } else {
                setError("Registration failed. Please try again.");
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="register-page">

            <div className="register-container">

                <div className="register-header">
                    <a href="/" className="register-brand"><span aria-hidden="true">✦</span> AI Chat</a>

                    <h1 className="register-title">
                        Create Account
                    </h1>

                    <p className="register-subtitle">
                        Create your AI Chat account
                    </p>

                </div>

                <form
                    className="register-form"
                    onSubmit={handleSubmit}
                >

                    <div className="register-field">

                        <label className="register-label" htmlFor="register-name">
                            Name
                        </label>

                        <input
                            className="register-input"
                            id="register-name"
                            autoComplete="name"
                            type="text"
                            value={name}
                            onChange={(event) =>
                                setName(event.target.value)
                            }
                            placeholder="Enter your name"
                            required
                        />

                    </div>

                    <div className="register-field">

                        <label className="register-label" htmlFor="register-email">
                            Email
                        </label>

                        <input
                            className="register-input"
                            id="register-email"
                            autoComplete="email"
                            type="email"
                            value={email}
                            onChange={(event) =>
                                setEmail(event.target.value)
                            }
                            placeholder="Enter your email"
                            required
                        />

                    </div>

                    <div className="register-field">

                        <label className="register-label" htmlFor="register-password">
                            Password
                        </label>

                        <input
                            className="register-input"
                            id="register-password"
                            autoComplete="new-password"
                            type="password"
                            value={password}
                            onChange={(event) =>
                                setPassword(event.target.value)
                            }
                            placeholder="Enter your password"
                            required
                        />

                    </div>

                    {error && (
                        <p className="register-error">
                            {error}
                        </p>
                    )}

                    <button
                        className="register-submit-button"
                        type="submit"
                        disabled={loading}
                    >
                        {loading
                            ? "Creating account..."
                            : "Register"}
                    </button>

                </form>

                <div className="register-footer">

                    <span className="register-footer-text">
                        Already have an account?
                    </span>

                    <button
                        className="register-login-button"
                        type="button"
                        onClick={() =>
                            navigate("/login")
                        }
                    >
                        Login
                    </button>

                </div>

            </div>

        </div>
    );
};

export default Register;