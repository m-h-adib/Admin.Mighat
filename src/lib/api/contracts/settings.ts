import { z } from "zod";
import { date, get, id, language, optionalText, write } from "./common";

const flag = z.boolean().nullable();
const count = z.number().int().min(0).max(2147483647).nullable();
const link = z.url({ protocol: /^https?$/ }).nullable();
const settings = z.strictObject({
  site: z.strictObject({ siteName: optionalText, slogan: optionalText }),
  contact: z.strictObject({
    tel: optionalText,
    email: z.email().nullable(),
    addrress: optionalText,
    responseHours: optionalText,
  }),
  socialNetwork: z.strictObject({
    eitaaUrl: link,
    eitaaIdentifier: optionalText,
    baleUrl: link,
    baleIdentifier: optionalText,
    rubikaUrl: link,
    rubikaIdentifier: optionalText,
    telegramUrl: link,
    telegramIdentifier: optionalText,
    instagramUrl: link,
    instagramIdentifier: optionalText,
    aparatUrl: link,
    aparatIdentifier: optionalText,
  }),
  home: z.strictObject({
    hizamStrip: flag,
    festivalStatistics: flag,
    lastNews: flag,
    participationSteps: flag,
    inviteToSend: flag,
    selectedWorks: flag,
    selectedUsers: flag,
    commonQuestions: flag,
    endStrip: flag,
    numberOfNews: count,
    numberOfSelectedWorks: count,
    autoStatisticsSection: flag,
    workNo: count,
    sectionNo: count,
    priodNo: count,
  }),
  notif: z.strictObject({
    isShowNotificationBar: flag,
    notificationBarText: optionalText,
    notificationBarUrl: link,
    notificationBarUrlTitle: optionalText,
    notificationBarStartDate: date.nullable(),
    notificationBarEndDate: date.nullable(),
  }),
});
export const site = {
  GetSetting: get("/api/Setting/GetSetting", language, settings.strip().nullable()),
  SaveSetting: write("PUT", "/api/Setting/SaveSetting", settings.extend({ languageId: id })),
};
