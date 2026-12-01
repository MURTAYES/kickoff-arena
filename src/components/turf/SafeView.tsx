"use client";

// Crash-proof wrapper: if any view throws during render, React would normally
// unmount the whole tree and leave the user staring at a white void ("clicked
// admin and nothing came up"). This boundary catches it and always offers two
// hard-navigation exits that work without any JavaScript state.

import { Component, type ReactNode } from "react";

type Props = { children: ReactNode };
type State = { error: Error | null };

export default class SafeView extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error) {
    // Surface it in the console so a bug report still has a trail.
    console.error("[KickOff] view crashed:", error);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="min-h-screen bg-[#151616] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-[4px] border border-white/10 bg-[#0C0C0C] p-7 text-center">
            <img src="/logo-badge.png" alt="KickOff Arena logo" className="mx-auto h-12 w-12" />
            <h1 className="fc-display text-xl text-white mt-4">Something glitched</h1>
            <p className="text-sm text-white/60 mt-2 leading-relaxed">
              The page hit an unexpected error. Use a button below — both are plain
              links that fully reload the site.
            </p>
            <div className="mt-6 flex flex-col gap-2.5">
              <a
                href="/"
                className="h-11 rounded-[4px] bg-[#07F468] text-[#0C0C0C] font-extrabold text-sm flex items-center justify-center hover:bg-[#0ab751] transition-colors"
              >
                Open booking site
              </a>
              <a
                href="/owner"
                className="h-11 rounded-[4px] border border-white/15 text-white font-extrabold text-sm flex items-center justify-center hover:bg-white/10 transition-colors"
              >
                Admin portal
              </a>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
