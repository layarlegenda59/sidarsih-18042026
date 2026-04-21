"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || "Gagal login");
      }

      window.location.href = "/";
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "100vh", background: "var(--bg)" }}>
      <div className="card animate-in" style={{ width: "100%", maxWidth: "400px", padding: "40px" }}>
        <div style={{ textAlign: "center", marginBottom: "32px" }}>
          <div className="bg-gradient" style={{ width: "48px", height: "48px", borderRadius: "12px", display: "inline-flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: "24px", fontWeight: "bold", marginBottom: "16px" }}>
            S
          </div>
          <h1 style={{ fontSize: "24px", fontWeight: "700" }}>SIDARSIH</h1>
          <p style={{ color: "var(--text-2)", fontSize: "14px" }}>Admin Access</p>
        </div>

        {error && (
          <div style={{ padding: "12px", background: "var(--danger)", color: "#fff", borderRadius: "8px", marginBottom: "20px", fontSize: "14px", textAlign: "center" }}>
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div>
            <label style={{ display: "block", fontSize: "12px", color: "var(--text-3)", marginBottom: "8px", fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="ui-input"
              style={{
                width: "100%", padding: "14px 18px", borderRadius: "14px", background: "rgba(255,255,255,0.02)",
                border: "1px solid var(--border)", color: "#fff", outline: "none", fontSize: '15px'
              }}
            />
          </div>
          <div>
            <label style={{ display: "block", fontSize: "12px", color: "var(--text-3)", marginBottom: "8px", fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="ui-input"
              style={{
                width: "100%", padding: "14px 18px", borderRadius: "14px", background: "rgba(255,255,255,0.02)",
                border: "1px solid var(--border)", color: "#fff", outline: "none", fontSize: '15px'
              }}
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="bg-gradient"
            style={{
              padding: "16px", borderRadius: "16px", color: "#000", fontWeight: "800",
              textAlign: "center", border: "none", cursor: loading ? "not-allowed" : "pointer",
              marginTop: "12px", opacity: loading ? 0.7 : 1, fontSize: '15px',
              boxShadow: '0 10px 20px -5px rgba(0, 242, 254, 0.3)'
            }}
          >
            {loading ? "Authenticating..." : "Sign In to Sidarsih"}
          </button>
        </form>
        
        <style jsx>{`
            .ui-input:focus { border-color: var(--accent-1); background: rgba(255,255,255,0.05); }
        `}</style>
      </div>
    </div>
  );
}
