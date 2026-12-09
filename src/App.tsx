/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {milkiiHtml} from 'virtual:milkii-app';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

class AppErrorBoundary extends React.Component<
  {children: React.ReactNode},
  ErrorBoundaryState
> {
  constructor(props: {children: React.ReactNode}) {
    super(props);
    this.state = {hasError: false, errorMessage: ''};
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const msg =
      error instanceof Error && error.message
        ? error.message
        : 'Unexpected startup error';
    return {hasError: true, errorMessage: msg};
  }

  componentDidCatch(error: unknown) {
    console.error('MILKII APP ErrorBoundary caught error:', error);
  }

  handleReload = () => {
    this.setState({hasError: false, errorMessage: ''});
    try {
      window.location.reload();
    } catch {
      // Fallback handled by state reset
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0f1a14] text-[#eef3ef] flex items-center justify-center p-6">
          <div className="w-full max-w-[420px] rounded-2xl bg-[#1b221e] border border-[#2e3933] p-6 text-center shadow-2xl">
            <div className="w-12 h-12 mx-auto mb-4 rounded-xl bg-[#1a3527] border border-[#2ca368]/40 flex items-center justify-center text-2xl">
              ⚠️
            </div>
            <h1 className="text-lg font-extrabold text-[#eef3ef] mb-2">
              MILKII APP hit a snag
            </h1>
            <p className="text-sm text-[#9eb0a3] mb-5 leading-relaxed">
              {this.state.errorMessage ||
                'Something went wrong while loading the marketplace.'}
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="w-full py-3 px-4 rounded-xl bg-[#2ca368] hover:bg-[#35b977] text-white font-bold text-sm transition-colors cursor-pointer"
            >
              Reload App
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const THEME_SHELL_BG_CLASSES: Record<string, string> = {
  basic: 'bg-[#0f1a14]',
  midnight_obsidian_gold: 'bg-[#09090B]',
  royal_sapphire_tech: 'bg-[#080E1E]',
  habesha_heritage_dark: 'bg-[#140F0B]',
  clean_daylight_market: 'bg-[#F3F4F6]',
  emerald_velvet_pro: 'bg-[#061614]',
};

export default function App() {
  const [themeId, setThemeId] = React.useState('basic');

  React.useEffect(() => {
    const handleMessage = (ev: MessageEvent) => {
      if (
        ev?.data &&
        typeof ev.data === 'object' &&
        ev.data.type === 'milkii-theme' &&
        typeof ev.data.themeId === 'string' &&
        THEME_SHELL_BG_CLASSES[ev.data.themeId]
      ) {
        setThemeId(ev.data.themeId);
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  const shellBgClass = THEME_SHELL_BG_CLASSES[themeId] || THEME_SHELL_BG_CLASSES.basic;

  return (
    <AppErrorBoundary>
      <div
        className={`min-h-screen flex flex-col items-center transition-colors duration-200 ${shellBgClass}`}
      >
        <div className={`w-full max-w-[560px] flex-1 ${shellBgClass}`}>
          <iframe
            title="MILKII APP"
            srcDoc={milkiiHtml}
            className={`w-full h-screen border-0 block ${shellBgClass}`}
            sandbox="allow-scripts allow-forms allow-same-origin"
          />
        </div>
      </div>
    </AppErrorBoundary>
  );
}
