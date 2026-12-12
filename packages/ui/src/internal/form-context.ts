"use client";

import { createContext } from "react";

export const FormContext = createContext<{
  errors: ReadonlyMap<string, string>;
  pending: boolean;
  changed: (name: string) => void;
} | null>(null);
