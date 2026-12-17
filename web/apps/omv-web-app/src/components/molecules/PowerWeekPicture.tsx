// SPDX-License-Identifier: GPL-3.0-or-later
// The Power page's picture (docs/design/redesign-system.md 5): a week strip, Monday to Sunday, each day
// a track from midnight at the top to midnight at the bottom, and each scheduled job that is on as its
// glyph on its day at its time (restart, shut down, standby). Under it the jobs that are on, in words;
// with none the strip is empty and says "Nothing scheduled". A job on a schedule a week cannot show
// (monthly, every few hours) is in the words only. It shows the page's draft, so a job added or
// changed is drawn before it is saved. The picture stands on the page with no frame (foundation 7.2);
// the drawing is decoration, the words under it say what it shows.
import { useTranslation } from "react-i18next";
import { weekdayShortText } from "../../hooks/useSmartWords.ts";
import type { WeekMark, WeekMarks } from "../../system/powerModel.ts";
import { PowerJobGlyph } from "../atoms/PowerJobGlyph.tsx";

const DAYS = [1, 2, 3, 4, 5, 6, 7];

/** How many jobs the words under the strip name before "and N more". */
const NAMED = 3;

const momentOf = (m: WeekMark) =>
  `${String(m.day)}-${String(m.hour)}-${String(m.minute)}`;

/** One mark per day, time and kind; marks of other kinds at the same moment sit side by side. */
function placed(marks: readonly WeekMark[]) {
  const out: { mark: WeekMark; nth: number }[] = [];
  for (const mark of marks) {
    const same = out.filter((p) => momentOf(p.mark) === momentOf(mark));
    if (same.some((p) => p.mark.type === mark.type)) {
      continue;
    }
    out.push({ mark, nth: same.length });
  }
  return out;
}

export function PowerWeekPicture({
  week,
  jobs,
}: {
  week: WeekMarks;
  /** The jobs that are on, in words: "Restart, every Sunday at 03:00". */
  jobs: readonly string[];
}) {
  const { t } = useTranslation();
  const marks = placed(week.marks);
  const busy = new Set(marks.map((p) => p.mark.day));
  const named = jobs.slice(0, NAMED);
  const more = jobs.length - named.length;

  return (
    <figure className="m-0 flex w-full max-w-[24rem] flex-col gap-3">
      <div aria-hidden="true" className="flex items-stretch gap-2.5">
        <div className="flex flex-col justify-between pt-6 pb-0.5 text-end text-caption leading-none text-tertiary-foreground">
          <span>{t("system.power.picture.midnight")}</span>
          <span>{t("system.power.picture.noon")}</span>
          <span>{t("system.power.picture.midnight")}</span>
        </div>
        <div className="grid flex-1 grid-cols-7 gap-1.5">
          {DAYS.map((day) => (
            <div key={day} className="flex min-w-0 flex-col items-center gap-2">
              <span
                className={`text-caption leading-none ${busy.has(day) ? "font-semibold text-foreground" : "font-medium text-muted-foreground"}`}
              >
                {weekdayShortText(day)}
              </span>
              <div className="relative h-32 w-full max-w-8 rounded-full bg-muted-strong">
                <span className="absolute top-1/2 left-1/2 h-px w-2.5 -translate-x-1/2 bg-border-control" />
                {marks
                  .filter((p) => p.mark.day === day)
                  .map(({ mark, nth }) => (
                    <span
                      key={`${String(mark.hour)}-${String(mark.minute)}-${mark.type}`}
                      className="absolute flex size-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-area bg-area-wash text-area shadow-control [&_svg]:size-4 [&_svg]:stroke-[2.25]"
                      // Its place on the day: the time as a share of the day; a job of another kind at
                      // the same moment sits beside it.
                      style={{
                        top: `${String(((mark.hour * 60 + mark.minute) / 1440) * 100)}%`,
                        left: `calc(50% + ${String(nth * 12)}px)`,
                      }}
                    >
                      <PowerJobGlyph type={mark.type} />
                    </span>
                  ))}
              </div>
            </div>
          ))}
        </div>
      </div>
      <figcaption className="flex flex-col gap-0.5 text-sm text-muted-foreground">
        {jobs.length === 0 ? (
          <span>{t("system.power.picture.none")}</span>
        ) : (
          <>
            {named.map((job, i) => (
              <span
                key={`${String(i)}-${job}`}
                dir="auto"
                className="[overflow-wrap:anywhere]"
              >
                {job}
              </span>
            ))}
            {more > 0 ? (
              <span>{t("system.power.picture.more", { count: more })}</span>
            ) : null}
          </>
        )}
      </figcaption>
    </figure>
  );
}
