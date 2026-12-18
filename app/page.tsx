import React, { Suspense } from 'react';
import KeycraftApp from '@/components/KeycraftApp';

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="w-screen h-screen bg-[#0F1116] flex items-center justify-center text-[#A7A298] font-mono text-sm">
          Loading Keycraft Studio...
        </div>
      }
    >
      <KeycraftApp />
    </Suspense>
  );
}
