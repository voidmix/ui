"use client";

import { createContext, useContext, type ReactNode } from "react";

export type OnboardingConfig = {
  product?: string;
  email?: string;
  logo?: ReactNode;
  layout?: "inset" | "flat";
  onLogout?: () => void;
};

const OnboardingContext = createContext<OnboardingConfig>({
  product: "Lumen",
  email: "alex@northwind.com",
});

export function useOnboardingConfig(props: OnboardingConfig) {
  const parent = useContext(OnboardingContext);
  return {
    product: props.product ?? parent.product,
    email: props.email ?? parent.email,
    logo: props.logo === undefined ? parent.logo : props.logo,
    layout: props.layout ?? parent.layout,
    onLogout: props.onLogout ?? parent.onLogout,
  };
}

export function OnboardingProvider({
  children,
  ...config
}: OnboardingConfig & { children: ReactNode }) {
  return (
    <OnboardingContext.Provider value={useOnboardingConfig(config)}>
      {children}
    </OnboardingContext.Provider>
  );
}
