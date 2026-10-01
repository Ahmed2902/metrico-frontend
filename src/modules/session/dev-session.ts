export function devStandaloneAuthEnabled() {
  return process.env.NODE_ENV === "development"
    && process.env.NEXT_PUBLIC_DEV_STANDALONE_AUTH === "true";
}
