import { categoryIds, type CategoryId } from "@/types/domain";
import { managerPermissions } from "@/lib/admin/permissions";
import { scoreFields, weightedScore } from "@/lib/admin/scoring";
import { provinces } from "@/lib/admin/seed/provinces";
import { type AdminDb } from "@/lib/admin/store";
import {
  type ArtCategoryConfig,
  type ID,
  type JudgeAssignment,
  type JudgingForm,
  type Participant,
  type SubmissionKind,
} from "@/lib/admin/types";

const DAY = 86_400_000;

const categoryRules: Record<
  CategoryId,
  Pick<ArtCategoryConfig, "formats" | "maxSizeMb" | "maxDurationMin" | "maxPerParticipant">
> = {
  photo: { formats: ["jpg", "png"], maxSizeMb: 10, maxPerParticipant: 5 },
  film: { formats: ["mp4", "mov"], maxSizeMb: 500, maxDurationMin: 5, maxPerParticipant: 2 },
  podcast: { formats: ["mp3", "m4a"], maxSizeMb: 60, maxDurationMin: 15, maxPerParticipant: 2 },
  note: { formats: ["docx", "pdf"], maxSizeMb: 5, maxPerParticipant: 3 },
  poem: { formats: ["docx", "pdf"], maxSizeMb: 5, maxPerParticipant: 3 },
  calligraphy: { formats: ["jpg", "png", "tif"], maxSizeMb: 20, maxPerParticipant: 3 },
  painting: { formats: ["jpg", "png", "tif"], maxSizeMb: 20, maxPerParticipant: 3 },
};

const topics = [
  ["t1", "حج؛ نمونه‌ای از پیوند عبادت فردی و مسئولیت اجتماعی"],
  ["t2", "حج و همگرایی امت اسلامی"],
  ["t3", "اسرار و معارف مناسک حج"],
  ["t4", "حج در قرآن و روایات"],
  ["t5", "تجربه زیسته زائران و آموزش حج"],
] as const;

const judgingForms: Omit<JudgingForm, "updatedAt">[] = [
  {
    id: "f-art",
    name: "فرم داوری آثار هنری",
    kind: "art",
    isDefault: true,
    sections: [],
    fields: [
      { id: "c1", type: "score", title: "خلاقیت و نوآوری", weight: 30, max: 10 },
      { id: "c2", type: "score", title: "کیفیت فنی و هنری", weight: 30, max: 10 },
      { id: "c3", type: "score", title: "ارتباط با مضامین حج", weight: 25, max: 10 },
      { id: "c4", type: "score", title: "تأثیرگذاری و پیام", weight: 15, max: 10 },
      {
        id: "q1",
        type: "yesno",
        title: "اثر اصیل است و پیش‌تر در جای دیگری برگزیده نشده است",
        required: true,
      },
      {
        id: "q2",
        type: "choice",
        title: "پیشنهاد داور",
        required: false,
        options: ["شایسته رتبه", "شایسته تقدیر", "قابل قبول", "ضعیف"],
      },
    ],
  },
  {
    id: "f-av",
    name: "فرم داوری فیلم و پادکست",
    kind: "art",
    isDefault: false,
    sections: ["film", "podcast"],
    fields: [
      { id: "v1", type: "score", title: "ایده و روایت", weight: 25, max: 10 },
      {
        id: "v2",
        type: "score",
        title: "کیفیت تصویر و صدا",
        hint: "برای پادکست، فقط کیفیت صدا را در نظر بگیرید.",
        weight: 25,
        max: 10,
      },
      { id: "v3", type: "score", title: "تدوین و ریتم", weight: 20, max: 10 },
      { id: "v4", type: "score", title: "ارتباط با مضامین حج", weight: 20, max: 10 },
      { id: "v5", type: "score", title: "تأثیرگذاری", weight: 10, max: 10 },
      { id: "v6", type: "yesno", title: "مدت اثر در محدوده مجاز است", required: true },
    ],
  },
  {
    id: "f-science",
    name: "فرم داوری مقالات",
    kind: "science",
    isDefault: true,
    sections: [],
    fields: [
      { id: "s1", type: "score", title: "نوآوری و اصالت", weight: 25, max: 10 },
      { id: "s2", type: "score", title: "روش‌شناسی پژوهش", weight: 25, max: 10 },
      { id: "s3", type: "score", title: "استناد و منابع", weight: 20, max: 10 },
      { id: "s4", type: "score", title: "ساختار و نگارش", weight: 15, max: 10 },
      { id: "s5", type: "score", title: "ارتباط با محور", weight: 15, max: 10 },
      {
        id: "s6",
        type: "choice",
        title: "پیشنهاد داور",
        required: true,
        options: ["پذیرش", "پذیرش با اصلاحات جزئی", "نیازمند بازنویسی", "رد"],
      },
      {
        id: "s7",
        type: "text",
        title: "اصلاحات پیشنهادی برای نویسنده",
        hint: "اگر مقاله پذیرفته شود، این متن به نویسنده اعلام می‌شود.",
        required: false,
      },
    ],
  },
];

const pilgrimNames = {
  female: ["فاطمه", "مریم", "معصومه", "سمیه", "لیلا", "نرجس"],
  male: ["محمد", "علی", "حسین", "رضا", "مهدی", "حمید"],
};
const pilgrimFamilies = ["حسینی", "رضایی", "موسوی", "کریمی", "جعفری", "صادقی", "کاظمی", "نوری"];

export function createPilgrim(id: ID, nationalId: string): Participant {
  const seed = [...nationalId].reduce((sum, digit) => (sum * 31 + Number(digit)) % 100_003, 7);
  const gender = seed % 2 ? "female" : "male";
  const pick = <T>(list: readonly T[], salt: number) => list[(seed + salt) % list.length]!;
  return {
    id,
    firstName: pick(pilgrimNames[gender], 0),
    lastName: pick(pilgrimFamilies, 3),
    nationalId,
    phone: `0912${String(seed).padStart(7, "0").slice(-7)}`,
    caravanNo: String(10_000 + (seed % 89_999)),
    province: pick(provinces, 5),
    gender,
    birthYear: 1340 + (seed % 40),
    registeredAt: new Date().toISOString(),
  };
}

export function createSeed(): AdminDb {
  const now = Date.now();
  const ago = (days: number) => new Date(now - days * DAY).toISOString();
  const scored = (
    kind: SubmissionKind,
    sheets: [judgeId: ID, scores: number[]][],
    days: number,
  ): { assignments: JudgeAssignment[]; score: number } => {
    const form = judgingForms.find((item) => item.kind === kind && item.isDefault)!;
    const criteria = scoreFields(form.fields);
    const assignments = sheets.map(([judgeId, values]) => {
      const scores = Object.fromEntries(
        criteria.map((criterion, index) => [criterion.id, values[index] ?? 0]),
      );
      return {
        judgeId,
        assignedAt: ago(days + 9),
        formId: form.id,
        scores,
        total: weightedScore(form.fields, scores),
        scoredAt: ago(days),
      };
    });
    const score = Math.round(
      assignments.reduce((sum, item) => sum + item.total, 0) / assignments.length,
    );
    return { assignments, score };
  };

  return {
    festival: {
      currentEditionId: "3",
      editions: [
        {
          id: "3",
          number: 3,
          title: { fa: "دوره سوم", en: "Third edition" },
          worksDeadline: "2026-11-08T23:59:00+03:30",
          papersDeadline: "2026-11-22T23:59:00+03:30",
          closingDate: "2027-01-20T10:00:00+03:30",
        },
        {
          id: "2",
          number: 2,
          title: { fa: "دوره دوم", en: "Second edition" },
          worksDeadline: "2025-10-15T23:59:00+03:30",
          papersDeadline: "2025-10-30T23:59:00+03:30",
          closingDate: "2026-01-14T10:00:00+03:30",
        },
      ],
      categories: categoryIds.map((id) => ({
        id,
        enabled: true,
        ...categoryRules[id],
        guide: { fa: "" },
      })),
      topics: topics.map(([id, title]) => ({ id, title: { fa: title }, enabled: true })),
      intake: {
        art: {
          open: true,
          closedMessage: {
            fa: "مهلت ارسال آثار هنری به پایان رسیده است.",
            en: "Art submissions are closed.",
          },
        },
        science: {
          open: true,
          closedMessage: {
            fa: "مهلت ارسال مقالات به پایان رسیده است.",
            en: "Paper submissions are closed.",
          },
        },
      },
    },
    judgingForms: judgingForms.map((form) => ({
      ...form,
      sections: [...form.sections],
      fields: form.fields.map((field) => ({ ...field })),
      updatedAt: ago(20),
    })),
    timers: [
      {
        id: "tm1",
        name: "مهلت ارسال آثار هنری — دوره سوم",
        label: { fa: "تا پایان مهلت ارسال آثار", en: "Until submissions close" },
        editionId: "3",
        scope: "art",
        startsAt: ago(30),
        endsAt: "2026-11-08T23:59:00+03:30",
        active: true,
        updatedAt: ago(3),
      },
    ],
    participants: [
      {
        id: "p1",
        firstName: "زهرا",
        lastName: "محمدی",
        nationalId: "0012345679",
        phone: "09121112233",
        caravanNo: "21458",
        province: "تهران",
        gender: "female",
        birthYear: 1362,
        registeredAt: ago(12),
      },
    ],
    submissions: [
      {
        id: "a3-1",
        code: "A3-00001",
        kind: "art",
        editionId: "3",
        category: "photo",
        title: "طواف در باران",
        summary:
          "روایت زهرا محمدی از شب‌های مسجدالحرام؛ این عکس در سفر حج سال گذشته و در کنار همسفران کاروان ۲۱۴۵۸ ثبت شده است.",
        file: { name: "work-1.jpg", type: "image", size: 4_300_000 },
        participantId: "p1",
        submittedAt: ago(3),
        status: "judging",
        assignments: [{ judgeId: "u2", assignedAt: ago(2) }],
      },
      {
        id: "s3-1",
        code: "S3-0001",
        kind: "science",
        editionId: "3",
        category: "t1",
        title: "زیارت و مسئولیت اجتماعی در تجربه زائران ایرانی",
        summary:
          "این پژوهش با روش توصیفی‌ـ‌تحلیلی و با تکیه بر منابع قرآنی و روایی، کارکردهای اجتماعی سفر حج را در زندگی زائران بررسی می‌کند.",
        file: { name: "paper-1.pdf", type: "document", size: 1_250_000 },
        participantId: "p1",
        submittedAt: ago(10),
        status: "pending",
        assignments: [],
      },
      {
        id: "a3-2",
        code: "A3-00002",
        kind: "art",
        editionId: "3",
        category: "painting",
        title: "میقات در غروب",
        summary:
          "نقاشی رنگ‌روغن از لحظه احرام در مسجد شجره؛ نور غروب بر جامه‌های سپید زائران و سکوتی که پیش از لبیک می‌نشیند.",
        file: { name: "miqat-sunset.jpg", type: "image", size: 6_200_000 },
        participantId: "p1",
        submittedAt: ago(18),
        status: "judged",
        ...scored("art", [["u2", [8, 7, 9, 8]]], 4),
      },
      {
        id: "a3-3",
        code: "A3-00003",
        kind: "art",
        editionId: "3",
        category: "film",
        title: "سفر سپید",
        summary:
          "فیلم کوتاهی از روزهای مدینه تا مکه، ساخته‌شده با گوشی همراه و روایت صوتی خود زائر.",
        file: { name: "safar-sepid.mov", type: "video", size: 612_000_000 },
        participantId: "p1",
        submittedAt: ago(15),
        status: "rejected",
        rejectReason: "عدم رعایت مشخصات فایل",
        assignments: [],
      },
      {
        id: "a3-4",
        code: "A3-00004",
        kind: "art",
        editionId: "3",
        category: "photo",
        title: "دست‌های رو به آسمان",
        summary: "عکسی از دعای عرفه؛ دست‌هایی که در غبار عصر عرفات به سوی آسمان بلند شده‌اند.",
        file: { name: "arafat-hands.jpg", type: "image", size: 5_100_000 },
        participantId: "p1",
        submittedAt: ago(1),
        status: "pending",
        assignments: [],
      },
      {
        id: "a2-1",
        code: "A2-00041",
        kind: "art",
        editionId: "2",
        category: "calligraphy",
        title: "لبیک اللهم لبیک",
        summary:
          "قطعه‌ای به خط ثلث با مرکب طلایی بر زمینه سبز؛ ذکر تلبیه در ترکیبی دایره‌وار که گرداگرد کعبه را تداعی می‌کند.",
        file: { name: "labbayk.tif", type: "image", size: 14_800_000 },
        participantId: "p1",
        submittedAt: ago(410),
        status: "selected",
        rank: 2,
        ...scored(
          "art",
          [
            ["u2", [9, 9, 8, 8]],
            ["u1", [8, 9, 9, 8]],
          ],
          330,
        ),
      },
      {
        id: "a2-2",
        code: "A2-00042",
        kind: "art",
        editionId: "2",
        category: "photo",
        title: "سایه‌های منا",
        summary:
          "عکسی سیاه‌وسفید از خیمه‌های منا در نیمروز؛ سایه‌هایی که زائران زیرشان آرام گرفته‌اند.",
        file: { name: "mina-shadows.jpg", type: "image", size: 7_400_000 },
        participantId: "p1",
        submittedAt: ago(405),
        status: "judged",
        ...scored(
          "art",
          [
            ["u2", [7, 8, 7, 7]],
            ["u1", [8, 7, 8, 7]],
          ],
          335,
        ),
      },
      {
        id: "s2-1",
        code: "S2-0007",
        kind: "science",
        editionId: "2",
        category: "t4",
        title: "جلوه‌های حج در آیات قرآن کریم",
        summary:
          "مقاله با بررسی آیات مرتبط با حج، پیوند مناسک را با مفاهیم توحید، هجرت و برادری در قرآن نشان می‌دهد.",
        file: { name: "hajj-quran.pdf", type: "document", size: 2_100_000 },
        participantId: "p1",
        submittedAt: ago(380),
        status: "judged",
        ...scored("science", [["u1", [7, 6, 7, 8, 7]]], 320),
      },
    ],
    news: [
      {
        id: "n1",
        slug: "third-miqat-festival",
        title: {
          fa: "فراخوان سومین جشنواره فرهنگی هنری «میقات»",
          en: "Call for the third Miqat Cultural and Art Festival",
        },
        excerpt: {
          fa: "سومین جشنواره میقات در هفت بخش هنری و یک بخش علمی برگزار می‌شود.",
          en: "The third Miqat festival runs in seven art categories and a science section.",
        },
        body: {
          fa: "سومین جشنواره میقات در هفت بخش هنری و یک بخش علمی برگزار می‌شود.\n\nزائران حج تمتع می‌توانند آثار خود را از طریق پنل شرکت‌کنندگان ارسال کنند.",
          en: "The third Miqat festival runs in seven art categories and a science section.\n\nPilgrims can submit their works through the participant panel.",
        },
        tone: "pine",
        published: true,
        publishAt: ago(20),
        authorId: "u1",
        updatedAt: ago(20),
      },
      {
        id: "n2",
        slug: "paper-deadline-extended",
        title: {
          fa: "مهلت ارسال مقالات علمی تمدید شد",
          en: "The paper deadline has been extended",
        },
        excerpt: {
          fa: "پژوهشگران می‌توانند مقالات خود را تا اول آذر در پنل شرکت‌کنندگان ثبت کنند.",
          en: "Researchers can submit their papers through the participant panel until 22 November.",
        },
        body: {
          fa: "پژوهشگران می‌توانند مقالات خود را تا اول آذر در پنل شرکت‌کنندگان ثبت کنند.",
          en: "Researchers can submit their papers through the participant panel until 22 November.",
        },
        tone: "indigo",
        published: true,
        publishAt: ago(4),
        authorId: "u1",
        updatedAt: ago(4),
      },
      {
        id: "n3",
        slug: "second-edition-winners",
        title: {
          fa: "برگزیدگان دومین جشنواره میقات معرفی شدند",
          en: "Winners of the second Miqat festival announced",
        },
        excerpt: {
          fa: "آیین اختتامیه دوره دوم با معرفی برگزیدگان هفت بخش هنری و بخش علمی برگزار شد.",
          en: "The closing ceremony of the second edition named the winners of all sections.",
        },
        body: {
          fa: "آیین اختتامیه دوره دوم با معرفی برگزیدگان هفت بخش هنری و بخش علمی برگزار شد.",
          en: "The closing ceremony of the second edition named the winners of all sections.",
        },
        tone: "umber",
        published: true,
        publishAt: "2026-01-14T18:00:00+03:30",
        authorId: "u1",
        updatedAt: "2026-01-14T18:00:00+03:30",
      },
    ],
    winners: [
      {
        id: "w1",
        editionId: "3",
        kind: "art",
        category: "photo",
        rank: 1,
        title: { fa: "سپیده‌دم عرفات" },
        name: { fa: "مهدی کریمی" },
        province: { fa: "اصفهان" },
        featured: true,
      },
      {
        id: "w2",
        editionId: "2",
        kind: "art",
        category: "calligraphy",
        rank: 1,
        title: { fa: "سوره حمد" },
        name: { fa: "محمدرضا طاهری" },
        province: { fa: "قم" },
        featured: true,
      },
      {
        id: "w3",
        editionId: "2",
        kind: "art",
        category: "calligraphy",
        rank: 2,
        title: { fa: "لبیک اللهم لبیک" },
        name: { fa: "زهرا محمدی" },
        province: { fa: "تهران" },
        featured: false,
        submissionId: "a2-1",
      },
      {
        id: "w4",
        editionId: "2",
        kind: "art",
        category: "photo",
        rank: 1,
        title: { fa: "سپیده در مشعر" },
        name: { fa: "فاطمه نوری" },
        province: { fa: "خراسان رضوی" },
        featured: true,
      },
      {
        id: "w5",
        editionId: "2",
        kind: "art",
        category: "poem",
        rank: 1,
        title: { fa: "غزل احرام" },
        name: { fa: "حمید کاظمی" },
        province: { fa: "فارس" },
        featured: false,
      },
      {
        id: "w6",
        editionId: "2",
        kind: "science",
        category: "t2",
        rank: 1,
        title: { fa: "حج و همبستگی جهان اسلام در اندیشه معاصر" },
        name: { fa: "علی اکبری" },
        province: { fa: "اصفهان" },
        featured: false,
      },
    ],
    comments: [
      {
        id: "c1",
        work: { id: "1", title: "طواف در باران", category: "photo" },
        author: "مریم صادقی",
        text: "عکس بسیار تأثیرگذاری است؛ حال‌وهوای مسجدالحرام را به‌خوبی منتقل می‌کند.",
        date: ago(0.2),
        state: "pending",
      },
    ],
    inbox: [
      {
        id: "m1",
        name: "حسین رضایی",
        reply: "09131234567",
        message: "سلام، آیا می‌توان یک اثر را در دو بخش مختلف جشنواره فرستاد؟",
        receivedAt: ago(0.5),
        state: "new",
      },
    ],
    site: {
      identity: {
        name: { fa: "جشنواره فرهنگی هنری میقات", en: "Miqat Cultural and Art Festival" },
        tagline: { fa: "روایت زائران از سفر معنوی حج", en: "Pilgrims’ stories of the Hajj" },
      },
      contact: {
        phone: "",
        email: "",
        address: { fa: "", en: "" },
        hours: { fa: "", en: "" },
      },
      channels: {
        eitaa: { url: "https://eitaa.com/", handle: "" },
        bale: { url: "https://ble.ir/", handle: "" },
        rubika: { url: "", handle: "" },
        telegram: { url: "", handle: "" },
        instagram: { url: "", handle: "" },
        aparat: { url: "", handle: "" },
      },
      home: {
        sections: {
          hero: true,
          hizam: true,
          stats: true,
          news: true,
          steps: true,
          submit: true,
          works: true,
          winners: true,
          faq: true,
          cta: true,
        },
        newsCount: 6,
        worksCount: 8,
        stats: { mode: "manual", works: 1700, categories: 7, editions: 2 },
      },
      banner: {
        enabled: false,
        text: {
          fa: "مهلت ارسال مقالات علمی تا اول آذر تمدید شد.",
          en: "The paper deadline has been extended to 22 November.",
        },
        link: "/news/third-miqat-festival",
        linkLabel: { fa: "جزئیات", en: "Details" },
      },
    },
    users: [
      {
        id: "u1",
        name: "سیدعلی حسینی",
        nationalId: "1234567891",
        phone: "09121234567",
        email: "admin@miqat.ir",
        permissions: [...managerPermissions],
        scope: { categories: [], topics: [] },
        createdAt: ago(200),
      },
      {
        id: "u2",
        name: "نرگس احمدی",
        nationalId: "0087654326",
        phone: "09351234567",
        email: "",
        permissions: ["art.view", "art.judge"],
        scope: { categories: ["photo", "painting"], topics: [] },
        createdAt: ago(60),
      },
    ],
    media: new Map(),
  };
}
