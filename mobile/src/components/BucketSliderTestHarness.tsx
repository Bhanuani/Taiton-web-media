import { useState } from 'react';
import { TruckSlideConfirmSlider } from './TruckSlideConfirmSlider';

interface BucketSliderTestHarnessProps {
  onExit: () => void;
}

/**
 * Isolated test-only harness mounted strictly on `#__bucket_slider_test` for verifying
 * TruckSlideConfirmSlider drag physics, wheel rotation, threshold, spring-back, and mocked
 * confirmation UI without touching shopEnquiryStore or calling any WhatsApp/backend API.
 */
export function BucketSliderTestHarness({ onExit }: BucketSliderTestHarnessProps) {
  const [qty, setQty] = useState(2);
  const [mockSubmitting, setMockSubmitting] = useState(false);
  const [mockResult, setMockResult] = useState<string | null>(null);
  const [confirmCount, setConfirmCount] = useState(0);

  const handleMockConfirm = async () => {
    if (!import.meta.env.DEV) return;
    setMockSubmitting(true);
    await new Promise((r) => window.setTimeout(r, 40));
    setConfirmCount((c) => c + 1);
    setMockResult('Mock confirmation complete — no real order created.');
    setMockSubmitting(false);
  };

  if (!import.meta.env.DEV) {
    return null;
  }

  return (
    <div
      data-testid="bucket-slider-test-harness"
      className="flex min-h-screen flex-col justify-between bg-[#F5FAFF] p-5 text-[#172B3A]"
    >
      <div className="mx-auto w-full max-w-md space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="font-display text-lg font-semibold text-[#14367D]">
            Isolated Slider Test Harness
          </h1>
          <button
            type="button"
            data-testid="slider-harness-exit"
            onClick={onExit}
            className="rounded-lg border border-[#D5E8F5] bg-white px-3 py-1.5 text-xs font-semibold text-[#14367D]"
          >
            Exit
          </button>
        </div>

        <div className="rounded-2xl border border-[#D5E8F5] bg-white p-4 shadow-sm">
          <p className="text-sm font-semibold">MOCK-TPF-1 (Isolated Test Item)</p>
          <p className="mt-0.5 text-xs text-[#476277]">Quantity: {qty}</p>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              onClick={() => setQty((q) => Math.max(1, q - 1))}
              className="rounded border border-[#D5E8F5] px-2.5 py-1 text-xs"
            >
              -
            </button>
            <button
              type="button"
              onClick={() => setQty((q) => q + 1)}
              className="rounded border border-[#D5E8F5] px-2.5 py-1 text-xs"
            >
              +
            </button>
          </div>
        </div>

        {mockResult && (
          <div
            role="status"
            data-testid="slider-harness-mock-status"
            className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-900"
          >
            {mockResult} (Mock count: {confirmCount})
          </div>
        )}
      </div>

      <div className="mx-auto w-full max-w-md pb-6">
        <TruckSlideConfirmSlider
          label="Slide to Confirm"
          confirmingLabel="Mock Confirming..."
          submitting={mockSubmitting}
          onConfirm={handleMockConfirm}
          transparentHandle
          testId="mock-bucket-slide-confirm"
        />
      </div>
    </div>
  );
}
