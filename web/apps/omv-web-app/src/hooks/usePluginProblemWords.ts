// SPDX-License-Identifier: GPL-3.0-or-later
// A plugin field's refused value in words (plugin contracts, section 3): the same sentence on a form
// page and in a dialog.
import type { PluginIndexField } from "@atrium-ui/react-api-omv/generated";
import { useTranslation } from "react-i18next";
import type { FieldProblem } from "../plugins/formModel.ts";
import { textOf, type TemplateScope } from "../plugins/template.ts";

export function useProblemWords() {
  const { t, i18n } = useTranslation();
  return (
    field: PluginIndexField,
    problem: FieldProblem,
    scope: TemplateScope,
  ): string => {
    switch (problem.kind) {
      case "required":
        return field.type.endsWith("Select") || field.type === "select"
          ? t("pluginPages.form.problem.requiredChoice")
          : t("pluginPages.form.problem.required");
      case "min":
        return t("pluginPages.form.problem.min", { min: problem.min });
      case "max":
        return t("pluginPages.form.problem.max", { max: problem.max });
      case "minLength":
        return t("pluginPages.form.problem.minLength", { min: problem.min });
      case "maxLength":
        return t("pluginPages.form.problem.maxLength", { max: problem.max });
      case "number":
        return t("pluginPages.form.problem.number");
      case "pattern":
        return t("pluginPages.form.problem.pattern");
      case "patternType": {
        const key = `pluginPages.form.problem.types.${problem.type}`;
        return i18n.exists(key)
          ? t("pluginPages.form.problem.patternType", {
              type: t(key as "pluginPages.form.problem.types.port"),
            })
          : t("pluginPages.form.problem.pattern");
      }
      case "message":
        return (
          textOf(problem.text, scope) || t("pluginPages.form.problem.pattern")
        );
    }
  };
}
