"use client";

import { useEffect, useState } from "react";
import { format } from "date-fns";

interface QRCode {
  id: string;
  label: string;
  code: string;
  qrImageUrl: string | null;
  scansCount: number;
  isActive: boolean;
  createdAt: string;
}

export default function QRCodesPage() {
  const [qrCodes, setQrCodes] = useState<QRCode[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [label, setLabel] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function fetchQRCodes() {
    setLoading(true);
    const res = await fetch("/api/v1/admissions/qr-codes");
    if (res.ok) {
      const d = await res.json() as { qrCodes: QRCode[] };
      setQrCodes(d.qrCodes);
    }
    setLoading(false);
  }

  useEffect(() => {
    void fetchQRCodes();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    const res = await fetch("/api/v1/admissions/qr-codes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ label }),
    });
    if (res.ok) {
      setShowModal(false);
      setLabel("");
      await fetchQRCodes();
    } else {
      const d = await res.json() as { error?: string };
      setError(d.error ?? "Failed to create QR code");
    }
    setSaving(false);
  }

  function copyLink(code: string) {
    const url = `${window.location.origin}/apply/${code}`;
    void navigator.clipboard.writeText(url);
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">QR Code Campaigns</h1>
          <p className="text-sm text-gray-500 mt-1">Generate QR codes for admission campaigns</p>
        </div>
        <button
          onClick={() => { setLabel(""); setError(""); setShowModal(true); }}
          className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors"
        >
          + Generate QR Code
        </button>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2].map((i) => <div key={i} className="bg-white border rounded-xl h-24 animate-pulse" />)}
        </div>
      ) : qrCodes.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <p className="text-lg font-medium">No QR codes yet</p>
          <p className="text-sm mt-1">Create a QR code campaign to start collecting inquiries</p>
        </div>
      ) : (
        <div className="bg-white border rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Campaign Name</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Code</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Scans</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Status</th>
                <th className="text-left px-4 py-3 font-medium text-gray-600">Created</th>
                <th className="text-right px-4 py-3 font-medium text-gray-600">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {qrCodes.map((qr) => (
                <tr key={qr.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-foreground">{qr.label}</td>
                  <td className="px-4 py-3 font-mono text-xs text-gray-600">{qr.code}</td>
                  <td className="px-4 py-3">
                    <span className="font-semibold text-foreground">{qr.scansCount}</span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                      qr.isActive ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"
                    }`}>
                      {qr.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-500">
                    {format(new Date(qr.createdAt), "d MMM yyyy")}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {qr.qrImageUrl && (
                      <a
                        href={qr.qrImageUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 hover:text-blue-800 font-medium mr-3"
                      >
                        View QR
                      </a>
                    )}
                    <button
                      onClick={() => copyLink(qr.code)}
                      className="text-gray-600 hover:text-gray-800 font-medium"
                    >
                      Copy Link
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl w-full max-w-md p-6">
            <h2 className="text-lg font-semibold mb-4">Generate New QR Code</h2>
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Campaign Label *
                </label>
                <input
                  required
                  type="text"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="Newspaper Ad March 2025"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <p className="text-xs text-gray-400 mt-1">This label helps you track which campaign each inquiry came from</p>
              </div>
              {error && (
                <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{error}</p>
              )}
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="flex-1 border border-gray-300 text-gray-700 rounded-lg py-2 text-sm font-medium hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 bg-blue-600 text-white rounded-lg py-2 text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
                >
                  {saving ? "Generating..." : "Generate QR Code"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
