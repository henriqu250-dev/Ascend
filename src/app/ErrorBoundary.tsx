import { Component, type ErrorInfo, type ReactNode } from "react";
import { describeError, recordError, type ErrorSource } from "./errors.ts";

interface ErrorBoundaryProps {
  children?: ReactNode;
  source: ErrorSource;
  fallback: (error: { message: string; reset: () => void }) => ReactNode;
}

interface ErrorBoundaryState {
  failed: boolean;
  message: string;
}

/** Contém um erro de renderização: o resto do app continua de pé e a tela pode tentar de novo. */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { failed: false, message: "" };

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return { failed: true, message: describeError(error) };
  }

  override componentDidCatch(error: unknown, _info: ErrorInfo): void {
    recordError(error, this.props.source);
  }

  reset = (): void => {
    this.setState({ failed: false, message: "" });
  };

  override render(): ReactNode {
    if (this.state.failed) return this.props.fallback({ message: this.state.message, reset: this.reset });
    return this.props.children;
  }
}
