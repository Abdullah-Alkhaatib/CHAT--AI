import { useState } from "react";
import { useNavigate } from "react-router-dom";
import "./Home.css";

export default function Home() {
    const navigate = useNavigate();
    const [message, setMessage] = useState("");
    const [showAuthModal, setShowAuthModal] = useState(false);

    const handleSend = (e: React.FormEvent) => {
        e.preventDefault();
        if (!message.trim()) return;

        setShowAuthModal(true);
    };

    return (
        <div className="home-chat-container">
            <aside className="home-sidebar">
                <div className="home-sidebar-top">
                    <h2><span aria-hidden="true">✦</span> AI Chat</h2>
                    <button className="home-new-chat" onClick={() => setShowAuthModal(true)}>
                        + New chat
                    </button>
                </div>
                <div className="home-sidebar-footer">
                    <button className="home-auth-link" onClick={() => navigate("/login")}>
                        Login
                    </button>
                    <button className="home-auth-btn" onClick={() => navigate("/register")}>
                        Sign up
                    </button>
                </div>
            </aside>

            <main className="home-main">
                <header className="home-header">
                    <span className="home-preview-label">Guest workspace</span>
                    <div className="home-header-actions">
                        <button onClick={() => navigate("/login")} className="home-login-top">
                            Login
                        </button>
                    </div>
                </header>

                <div className="home-chat-content">
                    <div className="home-welcome-box">
                        <span className="home-welcome-icon" aria-hidden="true">✦</span>
                        <span className="home-eyebrow">YOUR AI WORKSPACE</span>
                        <h1>What’s on your mind?</h1>
                        <p>Start with a question, a rough idea, or something you’re curious about.</p>
                    </div>

                    <form onSubmit={handleSend} className="home-input-form">
                        <input
                            type="text"
                            aria-label="Message"
                            placeholder="Ask anything…"
                            value={message}
                            onChange={(e) => setMessage(e.target.value)}
                        />
                        <button type="submit" className="home-send-btn" aria-label="Send message" disabled={!message.trim()}>
                            ↑
                        </button>
                    </form>
                    <div className="home-suggestions" aria-label="Prompt suggestions">
                        {['Brainstorm ideas', 'Explain a topic', 'Help me write'].map((prompt) => (
                            <button type="button" key={prompt} onClick={() => setMessage(prompt)}>{prompt} <span aria-hidden="true">↗</span></button>
                        ))}
                    </div>
                    <span className="home-disclaimer">
                        AI can make mistakes. Please verify important info.
                    </span>
                </div>
            </main>

            {showAuthModal && (
                <div className="home-modal-overlay">
                    <div className="home-modal" role="dialog" aria-modal="true" aria-labelledby="home-modal-title" onKeyDown={(event) => { if (event.key === 'Escape') setShowAuthModal(false); }}>
                        <h2 id="home-modal-title">Make this workspace yours</h2>
                        <p>You need to log in or register to start chatting with the AI assistant and save your history.</p>
                        <div className="home-modal-actions">
                            <button
                                className="home-primary-button" autoFocus
                                onClick={() => navigate("/login")}
                            >
                                Login
                            </button>
                            <button
                                className="home-secondary-button"
                                onClick={() => navigate("/register")}
                            >
                                Register
                            </button>
                        </div>
                        <button
                            className="home-close-modal" aria-label="Close dialog"
                            onClick={() => setShowAuthModal(false)}
                        >
                            ✕
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}