import { z } from "zod";
import { date, empty, get, id, language, option, optionalText, queryId, write } from "./common";

const priod = z.strictObject({
  title: z.string().trim().min(1),
  artDeadline: date.nullable(),
  articleDeadline: date.nullable(),
  closingDate: date.nullable(),
  languageId: id,
  isActive: z.boolean(),
});
const periodResult = priod.strip().extend({
  id,
  language: z.string(),
  artNo: z.number().nullish(),
  articleNo: z.number().nullish(),
});
const sectionType = z.coerce.number().int().min(1).max(2);
const section = option.extend({
  typeId: sectionType,
  typeTitle: z.string(),
  closeText: optionalText,
  languageId: id,
  language: z.string(),
  isActive: z.boolean(),
});
const limits = z.number().int().min(0).max(2147483647);
const editSubSection = z.strictObject({
  id,
  title: z.string().trim().min(1),
  extentions: optionalText,
  maxSizeAllow: limits,
  maxAttemptAllow: limits,
  maxTimeAllow: limits.nullable(),
  help: optionalText.optional(),
  isActive: z.boolean(),
});
const subsection = editSubSection.omit({ help: true }).strip().extend({
  maxSizeAllow: limits.nullable(),
  maxAttemptAllow: limits.nullable(),
});
export const festival = {
  GetLanguages: get("/api/Language/GetLanguages", empty, z.array(option)),
  GetPriods: get("/api/Priod/GetPriods", language, z.array(periodResult)),
  AddPriod: write("POST", "/api/Priod/AddPriod", priod),
  EditPriod: write("PUT", "/api/Priod/EditPriod", priod.extend({ id })),
  GetSections: get(
    "/api/Section/GetSections",
    language.extend({ Type: sectionType.optional() }),
    z.array(section),
  ),
  GetSubSections: get(
    "/api/Section/GetSubSections",
    language.extend({ SectionId: queryId, SectionType: sectionType }),
    z.array(subsection),
  ),
  ChangeStatusSection: write(
    "PUT",
    "/api/Section/ChangeStatusSection",
    z.strictObject({ id, isActive: z.boolean(), closeText: optionalText }),
  ),
  ChangeStatusSubSection: write(
    "PUT",
    "/api/Section/ChangeStatusSubSection",
    z.strictObject({ SubSectionId: queryId }),
    "query",
  ),
  EditSubSection: write("PUT", "/api/Section/EditSubSection", editSubSection),
};
