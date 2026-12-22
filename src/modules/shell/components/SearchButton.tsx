"use client";

import { useEffect, useState } from "react";

/** Opens the search-and-jump palette. The shortcut shown is the one for this computer. */
export function SearchButton({ onOpen }: { onOpen: () => void }) {
  const [mac, setMac] = useState(false);
  useEffect(() => { setMac(/mac|iphone|ipad/i.test(navigator.platform || navigator.userAgent)); }, []);
  return (
    <button type="button" className="secondary-button mx-search-button" onClick={onOpen} aria-label="Search pages, actions and products" aria-keyshortcuts="Control+K Meta+K">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg><span className="mx-search-label">Search</span><kbd>{mac ? "⌘K" : "Ctrl K"}</kbd>
    </button>
  );
}
