import { Component } from "react";
import type { ReactNode } from "react";
import { report } from "../report.ts";
import { go } from "../route.ts";
import { Loading } from "./Loading.tsx";

/** How soon a second failure means that starting again does not help. */
const SOON = 20_000;
/** Whether to try again without asking. `last` is when it failed before. */
export const worthATry = (now: number, last: number | null): boolean => last === null || now - last > SOON;

/** Without this, a mistake in any screen would leave an empty page. The game starts again by itself, and the server knows where everybody was. If that does not help, it says so and leads home. */
export class Safety extends Component<{ children: ReactNode }, { broken: boolean }> {
  override state = { broken: false };
  private last: number | null = null;
  static getDerivedStateFromError() { return { broken: true }; }
  override componentDidCatch(error: unknown) {
    report("A screen broke down", error);
    const now = performance.now(), again = worthATry(now, this.last);
    this.last = now;
    if (again) this.setState({ broken: false });
  }
  override render() {
    if (!this.state.broken) return this.props.children;
    return <Loading error="That screen stumbled. Your ninja and everything you own are safe." onRetry={() => { go("village"); this.setState({ broken: false }); }} />;
  }
}
