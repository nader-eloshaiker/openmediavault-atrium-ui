// SPDX-License-Identifier: GPL-3.0-or-later
// One region of a page that failed while drawing: that region says so and offers to try again, and
// the rest of the page still draws (issue #186: a dashboard that drew nothing at all). The failure's
// name and message go to the console, so a report can carry them; never its stack (UI-9).
import { Button } from "@atrium-ui/react-ui-components";
import { Component, type ErrorInfo, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { logDrawFailure } from "../../errors/logDrawFailure.ts";

interface Props {
  /** What failed, in the console line ("dashboard map"). Development words, not the interface's. */
  readonly name: string;
  readonly children: ReactNode;
}

interface State {
  readonly failed: boolean;
}

export class SectionBoundary extends Component<Props, State> {
  override state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  override componentDidCatch(error: unknown, _info: ErrorInfo) {
    logDrawFailure(this.props.name, error);
  }

  override render() {
    if (!this.state.failed) {
      return this.props.children;
    }
    return <SectionFailed onRetry={() => this.setState({ failed: false })} />;
  }
}

function SectionFailed({ onRetry }: { readonly onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <div
      role="status"
      className="flex flex-wrap items-center gap-x-4 gap-y-2 text-body text-muted-foreground"
    >
      <p>{t("sectionError.title")}</p>
      <Button variant="neutral" size="sm" onClick={onRetry}>
        {t("sectionError.retry")}
      </Button>
    </div>
  );
}
