// SPDX-License-Identifier: GPL-3.0-or-later
import {
  TextareaField,
  type TextareaFieldProps,
} from "../textarea-field/textarea-field";

type CodeFieldProps = Omit<
  TextareaFieldProps,
  "mono" | "code" | "aside" | "maxRows"
> & {
  /** The language of the text in words ("YAML", "Shell"), shown beside the label; none for plain text. */
  language?: string;
  /** It grows with its lines up to this many, then scrolls. */
  maxRows?: number;
};

/**
 * A file's text in a form (a compose file, a script, an environment file), edited as it is: the mono
 * face, lines never wrapped so indentation reads, no spelling marks or autocorrect. It starts tall
 * (14 lines) and grows to 32 as lines are added. Its language is named beside the label in words.
 * The text is never highlighted, run or rendered (UI-2): it is a plain textarea.
 */
function CodeField({
  language,
  rows = 14,
  maxRows = 32,
  ...props
}: CodeFieldProps) {
  return (
    <TextareaField
      {...props}
      code
      rows={rows}
      maxRows={maxRows}
      aside={
        language ? (
          <span
            data-slot="code-language"
            className="rounded-sm border border-border px-1.5 font-mono text-xs text-muted-foreground"
          >
            {language}
          </span>
        ) : undefined
      }
    />
  );
}

export { CodeField };
export type { CodeFieldProps };
