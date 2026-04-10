"use client";

/**
 * Parent leave application form.
 * Requires LIVE camera photo (no file upload) + digital signature.
 * This is the anti-misuse measure to prevent students from abusing leave.
 */

import { useRef, useState, useEffect, useCallback } from "react";
import SignatureCanvas from "react-signature-canvas";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

const leaveSchema = z.object({
  studentId: z.string().min(1, "Select a child"),
  leaveType: z.enum(["MEDICAL", "CASUAL", "BEREAVEMENT", "OTHER"] as const),
  fromDate: z.string().min(1, "Select from date"),
  toDate: z.string().min(1, "Select to date"),
  reason: z.string().min(10, "Please provide a reason (minimum 10 characters)"),
});

type LeaveFormData = z.infer<typeof leaveSchema>;

interface Child {
  id: string;
  name: string;
  className: string;
}

interface Props {
  children: Child[];
  onSubmit: (data: {
    formData: LeaveFormData;
    photoDataUrl: string;
    signatureDataUrl: string;
  }) => Promise<void>;
}

export default function ParentLeaveForm({ children, onSubmit }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sigCanvasRef = useRef<SignatureCanvas>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [cameraError, setCameraError] = useState("");
  const [capturedPhoto, setCapturedPhoto] = useState<string | null>(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LeaveFormData>({ resolver: zodResolver(leaveSchema) });

  // Start camera on mount
  const startCamera = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: 640, height: 480 },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        setCameraReady(true);
        setCameraError("");
      }
    } catch {
      setCameraError(
        "Camera access denied. Please allow camera access to submit a leave application. " +
          "This is required to verify the identity of the applicant."
      );
    }
  }, []);

  useEffect(() => {
    startCamera();
    return () => {
      // Stop camera on unmount
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [startCamera]);

  function capturePhoto() {
    if (!videoRef.current || !canvasRef.current) return;
    const ctx = canvasRef.current.getContext("2d");
    if (!ctx) return;

    canvasRef.current.width = videoRef.current.videoWidth;
    canvasRef.current.height = videoRef.current.videoHeight;

    // Draw the video frame
    ctx.drawImage(videoRef.current, 0, 0);

    // Burn timestamp overlay
    const now = new Date();
    const timestamp = now.toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
      dateStyle: "medium",
      timeStyle: "medium",
    });
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.fillRect(0, canvasRef.current.height - 30, canvasRef.current.width, 30);
    ctx.fillStyle = "white";
    ctx.font = "14px monospace";
    ctx.fillText(timestamp, 8, canvasRef.current.height - 10);

    setCapturedPhoto(canvasRef.current.toDataURL("image/jpeg", 0.85));

    // Stop camera after capture
    streamRef.current?.getTracks().forEach((t) => t.stop());
    setCameraReady(false);
  }

  function retakePhoto() {
    setCapturedPhoto(null);
    startCamera();
  }

  async function handleFormSubmit(formData: LeaveFormData) {
    if (!capturedPhoto) {
      setSubmitError("Please take your photo before submitting.");
      return;
    }

    if (!sigCanvasRef.current || sigCanvasRef.current.isEmpty()) {
      setSubmitError("Please provide your digital signature before submitting.");
      return;
    }

    const signatureDataUrl = sigCanvasRef.current.toDataURL("image/png");

    setSubmitting(true);
    setSubmitError("");

    try {
      await onSubmit({ formData, photoDataUrl: capturedPhoto, signatureDataUrl });
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Submission failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-6">
      {/* Child Selection */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1.5">Child</label>
        <select
          {...register("studentId")}
          className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        >
          <option value="">Select child</option>
          {children.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} — {c.className}
            </option>
          ))}
        </select>
        {errors.studentId && <p className="text-red-500 text-xs mt-1">{errors.studentId.message}</p>}
      </div>

      {/* Leave Type + Dates */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">Leave Type</label>
          <select
            {...register("leaveType")}
            className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm"
          >
            <option value="MEDICAL">Medical</option>
            <option value="CASUAL">Casual</option>
            <option value="BEREAVEMENT">Bereavement</option>
            <option value="OTHER">Other</option>
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">From Date</label>
          <input
            type="date"
            {...register("fromDate")}
            min={new Date().toISOString().split("T")[0]}
            className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm"
          />
          {errors.fromDate && <p className="text-red-500 text-xs mt-1">{errors.fromDate.message}</p>}
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">To Date</label>
          <input
            type="date"
            {...register("toDate")}
            min={new Date().toISOString().split("T")[0]}
            className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm"
          />
          {errors.toDate && <p className="text-red-500 text-xs mt-1">{errors.toDate.message}</p>}
        </div>
      </div>

      {/* Reason */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1.5">Reason</label>
        <textarea
          {...register("reason")}
          rows={3}
          placeholder="Please explain the reason for leave..."
          className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm resize-none focus:ring-2 focus:ring-blue-500"
        />
        {errors.reason && <p className="text-red-500 text-xs mt-1">{errors.reason.message}</p>}
      </div>

      {/* Live Photo (REQUIRED — no file upload) */}
      <div className="border border-gray-200 rounded-xl p-4">
        <div className="flex items-center gap-2 mb-3">
          <span className="text-lg">📷</span>
          <div>
            <h3 className="text-sm font-semibold text-gray-900">Live Photo (Required)</h3>
            <p className="text-xs text-gray-500">
              A live photo is required to verify identity. File upload is not allowed.
            </p>
          </div>
        </div>

        {cameraError ? (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-red-700">
            {cameraError}
            <button
              type="button"
              onClick={startCamera}
              className="block mt-2 text-xs underline"
            >
              Try again
            </button>
          </div>
        ) : capturedPhoto ? (
          <div className="space-y-3">
            <img src={capturedPhoto} alt="Captured" className="rounded-lg w-full max-w-sm" />
            <button
              type="button"
              onClick={retakePhoto}
              className="text-xs text-blue-600 underline"
            >
              Retake photo
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="rounded-lg w-full max-w-sm bg-gray-100"
            />
            <canvas ref={canvasRef} className="hidden" />
            {cameraReady && (
              <button
                type="button"
                onClick={capturePhoto}
                className="px-4 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700"
              >
                Take Photo
              </button>
            )}
          </div>
        )}
      </div>

      {/* Digital Signature (REQUIRED) */}
      <div className="border border-gray-200 rounded-xl p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className="text-lg">✍️</span>
            <div>
              <h3 className="text-sm font-semibold text-gray-900">Digital Signature (Required)</h3>
              <p className="text-xs text-gray-500">Sign in the box below</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => sigCanvasRef.current?.clear()}
            className="text-xs text-gray-500 hover:text-gray-700 underline"
          >
            Clear
          </button>
        </div>
        <div className="border-2 border-dashed border-gray-300 rounded-lg overflow-hidden">
          <SignatureCanvas
            ref={sigCanvasRef}
            canvasProps={{
              className: "w-full",
              style: { height: 120, background: "#f9fafb", cursor: "crosshair" },
            }}
            penColor="#1d4ed8"
          />
        </div>
      </div>

      {/* Error */}
      {submitError && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3">
          {submitError}
        </div>
      )}

      {/* Submit */}
      <button
        type="submit"
        disabled={submitting || !capturedPhoto}
        className="w-full bg-blue-600 text-white py-3 rounded-xl font-medium text-sm hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      >
        {submitting ? "Submitting leave application..." : "Submit Leave Application"}
      </button>
    </form>
  );
}
