import { Component, type ErrorInfo, type ReactNode } from 'react';
import { TaitonNotFoundAnimation } from '../TaitonMotionFeedback';

interface ScreenErrorBoundaryProps {
  children: ReactNode;
  fallbackTitle?: string;
}

interface ScreenErrorBoundaryState {
  hasError: boolean;
}

export class ScreenErrorBoundary extends Component<
  ScreenErrorBoundaryProps,
  ScreenErrorBoundaryState
> {
  state: ScreenErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ScreenErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Error boundary prevents lazy chunk / GPU failures from white-screening the app
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-[#FFFFFF] px-6 text-center text-[#1D1D1F]">
          <TaitonNotFoundAnimation
            title={this.props.fallbackTitle ?? 'View Unavailable'}
            description="An unexpected display interruption occurred. Tap Retry or return Home."
            retryLabel="Reload"
            onRetry={() => {
              this.setState({ hasError: false });
              window.location.reload();
            }}
            onBackHome={() => {
              this.setState({ hasError: false });
              window.location.hash = '';
              window.location.reload();
            }}
            testId="taiton-404-state"
          />
        </div>
      );
    }
    return this.props.children;
  }
}
