// Plain module (no "use client"), so server pages read the real value, not a client reference.
export const googleEnabled = process.env.NEXT_PUBLIC_GOOGLE_AUTH === "1";
