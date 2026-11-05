// Adapted from Vercel next.js/examples/with-supabase at fa8a15d91106.
// MIT license and changes: docs/auth-template.md.

import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
