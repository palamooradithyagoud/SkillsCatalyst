"use client";

import React, { createContext, useContext, useState, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import PricingModal from "@/components/PricingModal";

interface PricingModalContextType {
  isPricingModalOpen: boolean;
  openPricingModal: () => void;
  closePricingModal: () => void;
}

const PricingModalContext = createContext<PricingModalContextType | undefined>(undefined);

export function PricingModalProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [isPricingModalOpen, setIsPricingModalOpen] = useState(false);

  const openPricingModal = useCallback(() => {
    setIsPricingModalOpen(false);
    router.push("/pro");
  }, [router]);

  const closePricingModal = useCallback(() => {
    setIsPricingModalOpen(false);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleLegacyEvent = () => {
      setIsPricingModalOpen(false);
      router.push("/pro");
    };
    window.addEventListener("open-pricing-modal", handleLegacyEvent);
    return () => window.removeEventListener("open-pricing-modal", handleLegacyEvent);
  }, [router]);

  return (
    <PricingModalContext.Provider
      value={{
        isPricingModalOpen,
        openPricingModal,
        closePricingModal,
      }}
    >
      {children}
      <PricingModal
        isOpen={isPricingModalOpen}
        onClose={closePricingModal}
      />
    </PricingModalContext.Provider>
  );
}

export function usePricingModal(): PricingModalContextType {
  const context = useContext(PricingModalContext);
  if (!context) {
    // Graceful fallback if invoked outside provider (e.g. isolated test environments)
    return {
      isPricingModalOpen: false,
      openPricingModal: () => {
        if (typeof window !== "undefined") {
          window.location.assign("/pro");
        }
      },
      closePricingModal: () => {},
    };
  }
  return context;
}
