export interface WordTajweedDossier {
  index: number;
  word: string;
  normalized: string;
  transliterationCue?: string;
  primaryRule: string;
  rules: string[];
  focusTipEn: string;
  focusTipRw: string;
  focusTipAr: string;
}

export interface AlignedWordCandidate {
  index: number;
  expected: string;
  spokenToken: string;
  similarity: number;
  preStatus: "matched" | "uncertain" | "missed";
}

const TASHKEEL_AND_MARKS = /[\u064B-\u065F\u0670\u0640\u0610-\u061A\u06D6-\u06ED\u08F0-\u08FF]/g;

export function normalizeArabicText(input: string): string {
  return input
    .normalize("NFC")
    .replace(/[\u200B-\u200F\u2028-\u202F\uFEFF]/g, "")
    .replace(/[.,،؛:!?"'()\[\]{}«»\-–—]/g, " ")
    .replace(TASHKEEL_AND_MARKS, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[^\u0621-\u064A\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function stripMarks(word: string): string {
  return word.replace(TASHKEEL_AND_MARKS, "");
}

function splitTranslitToWords(expectedWords: string[], translit?: string): (string | undefined)[] {
  if (!translit || !translit.trim()) return expectedWords.map(() => undefined);
  const tTokens = translit.trim().split(/\s+/).filter(Boolean);
  if (tTokens.length === 0) return expectedWords.map(() => undefined);
  if (tTokens.length === expectedWords.length) return tTokens;

  // Map proportionally across words if transliteration uses hyphenated/merged tokens
  return expectedWords.map((_, i) => {
    const start = Math.floor((i * tTokens.length) / expectedWords.length);
    const end = Math.max(start + 1, Math.floor(((i + 1) * tTokens.length) / expectedWords.length));
    return tTokens.slice(start, end).join(" ");
  });
}

const SHADDAH = "\u0651";
const SUKOON = "\u0652";
const TANWEEN = /[\u064B\u064C\u064D]/;
const FATHA = "\u064E";
const DAMMA = "\u064F";
const KASRA = "\u0650";
const DAGGER_ALIF = "\u0670";
const MADDAH = "\u0653";

const QALQALAH_LETTERS = new Set(["ق", "ط", "ب", "ج", "د"]);
const TAFKHEEM_LETTERS = new Set(["خ", "ص", "ض", "غ", "ط", "ظ", "ق"]);
const SHAMSIYYAH_LETTERS = new Set(["ت", "ث", "د", "ذ", "ر", "ز", "س", "ش", "ص", "ض", "ط", "ظ", "ل", "ن"]);
const IDGHAM_LETTERS = new Set(["ي", "ر", "م", "ل", "و", "ن"]);
const IZHAR_LETTERS = new Set(["ء", "أ", "إ", "آ", "ه", "ع", "ح", "غ", "خ"]);

export function analyzeExpectedWordTajweed(expectedWords: string[], translit?: string): WordTajweedDossier[] {
  const cues = splitTranslitToWords(expectedWords, translit);
  const lastIdx = expectedWords.length - 1;

  return expectedWords.map((word, index) => {
    const rules: string[] = [];
    const bare = stripMarks(word);
    const nextWord = index < lastIdx ? expectedWords[index + 1] : "";
    const nextBareFirst = stripMarks(nextWord).charAt(0);

    // 1. Ghunnah (Shaddah on Noon or Meem)
    if (word.includes(`ن${SHADDAH}`) || word.includes(`م${SHADDAH}`)) {
      rules.push("Ghunnah (2 counts)");
    }

    // 2. Madd (Elongation)
    if (word.includes(MADDAH) || word.includes("آ")) {
      rules.push("Madd Muttasil / Lazim (4–6 counts)");
    } else if (
      word.includes(DAGGER_ALIF) ||
      word.includes(`${FATHA}ا`) ||
      word.includes(`${DAMMA}و`) ||
      word.includes(`${KASRA}ي`) ||
      bare.includes("ا") ||
      bare.includes("و") ||
      bare.includes("ي")
    ) {
      rules.push("Madd Tabi'i (2 counts)");
    }

    // 3. Shaddah (doubled consonant)
    if (word.includes(SHADDAH) && !rules.some((r) => r.startsWith("Ghunnah"))) {
      rules.push("Shaddah (Doubled letter)");
    }

    // 4. Qalqalah (bouncing letter with sukoon or final stop)
    for (let i = 0; i < word.length; i++) {
      const ch = word[i];
      if (QALQALAH_LETTERS.has(ch)) {
        const nextChar = word[i + 1];
        if (nextChar === SUKOON || (index === lastIdx && i >= word.length - 2)) {
          rules.push("Qalqalah");
          break;
        }
      }
    }

    // 5. Noon Sakinah / Tanween boundary transition
    if (nextBareFirst && (TANWEEN.test(word) || word.endsWith(`ن${SUKOON}`) || bare.endsWith("ن"))) {
      if (TANWEEN.test(word) || word.includes(`ن${SUKOON}`)) {
        if (nextBareFirst === "ب") rules.push("Iqlab");
        else if (IDGHAM_LETTERS.has(nextBareFirst)) rules.push("Idgham");
        else if (IZHAR_LETTERS.has(nextBareFirst)) rules.push("Izhar");
        else rules.push("Ikhfa");
      }
    }

    // 6. Al-Shamsiyyah / Al-Qamariyyah
    if (bare.startsWith("ال") && bare.length >= 3) {
      const sunOrMoon = bare.charAt(2);
      if (SHAMSIYYAH_LETTERS.has(sunOrMoon)) {
        rules.push("Lam Shamsiyyah");
      } else {
        rules.push("Lam Qamariyyah");
      }
    }

    // 7. Tafkheem (heavy letters)
    if ([...bare].some((c) => TAFKHEEM_LETTERS.has(c))) {
      rules.push("Tafkheem");
    }

    // 8. Waqf (ayah ending)
    if (index === lastIdx && expectedWords.length > 1) {
      rules.push("Waqf (Stop)");
    }

    if (rules.length === 0) {
      rules.push("Harakat Clarity");
    }

    const primaryRule = rules[0];
    const tips = buildRuleTip(primaryRule, word);

    return {
      index,
      word,
      normalized: normalizeArabicText(word),
      transliterationCue: cues[index],
      primaryRule,
      rules: Array.from(new Set(rules)).slice(0, 3),
      focusTipEn: tips.en,
      focusTipRw: tips.rw,
      focusTipAr: tips.ar,
    };
  });
}

function buildRuleTip(rule: string, word: string): { en: string; rw: string; ar: string } {
  if (rule.startsWith("Ghunnah")) {
    return {
      en: `Hold the nasal hum in ${word} gently for two full counts.`,
      rw: `Komeza ijwi rinyura mu mazuru muri ${word} amabara abiri arambuye.`,
      ar: `أظهر الغنة في ${word} بمقدار حركتين كاملتين.`,
    };
  }
  if (rule.startsWith("Madd Muttasil") || rule.startsWith("Madd Lazim")) {
    return {
      en: `Stretch the long vowel in ${word} smoothly for 4 to 5 counts.`,
      rw: `Kurura inyajwi ndende muri ${word} buhoro ku mubare w'amabara 4 kugeza kuri 5.`,
      ar: `مدّ حرف المد في ${word} بمقدار ٤ إلى ٥ حركات.`,
    };
  }
  if (rule.startsWith("Madd Tabi'i")) {
    return {
      en: `Keep the natural two-count elongation steady on ${word}.`,
      rw: `Kurura inyajwi y'umwimerere muri ${word} amabara abiri adahindagurika.`,
      ar: `حافظ على المد الطبيعي في ${word} بمقدار حركتين.`,
    };
  }
  if (rule.startsWith("Qalqalah")) {
    return {
      en: `Release the echoing bounce cleanly on the Qalqalah letter in ${word}.`,
      rw: `Garagaza ugutikura kworoheje ku nyuguti ya Qalqalah muri ${word}.`,
      ar: `أظهر القلقلة بوضوح دون تشديد مبالغ فيه في ${word}.`,
    };
  }
  if (rule.startsWith("Shaddah")) {
    return {
      en: `Pause firmly on the doubled letter before releasing the vowel in ${word}.`,
      rw: `Tsindagira neza inyuguti ifite Shaddah muri ${word} mbere yo kuvuga inyajwi.`,
      ar: `شدّد الحرف المضعّف في ${word} بوضوح ثم انتقل للحركة.`,
    };
  }
  if (rule === "Ikhfa" || rule === "Idgham" || rule === "Iqlab" || rule === "Izhar") {
    return {
      en: `Apply ${rule} smoothly as ${word} transitions into the next word.`,
      rw: `Koresha itegeko rya ${rule} neza igihe ${word} yinjira mu ijambo rikurikira.`,
      ar: `طبّق حكم ${rule} بسلاسة عند وصل ${word} بالكلمة التالية.`,
    };
  }
  if (rule === "Tafkheem") {
    return {
      en: `Give the heavy letter in ${word} full mouth resonance without rounding lips.`,
      rw: `Vuga inyuguti iremereye muri ${word} n'ijwi ryuzuye mu kanwa.`,
      ar: `فخّم حرف الاستعلاء في ${word} بملء الفم دون ضم الشفتين.`,
    };
  }
  if (rule === "Lam Shamsiyyah") {
    return {
      en: `Assimilate the silent Lam directly into the doubled sun letter in ${word}.`,
      rw: `Inyuguti ya Lam ntivugwa; ihuza ako kanya n'inyuguti iyikurikira muri ${word}.`,
      ar: `أدغم اللام الشمسية في الحرف المشدد بعدها في ${word}.`,
    };
  }
  if (rule === "Lam Qamariyyah") {
    return {
      en: `Pronounce the clear Lam distinctly before the rest of ${word}.`,
      rw: `Vuga inyuguti ya Lam mu buryo busobanutse muri ${word}.`,
      ar: `أظهر اللام القمرية بوضوح عند نطق ${word}.`,
    };
  }
  if (rule.startsWith("Waqf")) {
    return {
      en: `Settle calmly onto the final sukoon as you conclude ${word}.`,
      rw: `Hagarara utuje ku nyuguti ya nyuma ya ${word} nta guhita uhutiraho.`,
      ar: `قف بسكون متزن على آخر حرف في ${word}.`,
    };
  }
  return {
    en: `Articulate every short vowel and letter cleanly in ${word}.`,
    rw: `Vuga buri nyuguti n'inyajwi ntoya mu buryo busobanutse muri ${word}.`,
    ar: `حقق الحركات والحروف بوضوح في ${word}.`,
  };
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev = new Array<number>(n + 1);
  let curr = new Array<number>(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;
  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    [prev, curr] = [curr, prev];
  }
  return prev[n];
}

export function arabicWordSimilarity(rawA: string, rawB: string): number {
  const a = normalizeArabicText(rawA);
  const b = normalizeArabicText(rawB);
  if (!a || !b) return 0;
  if (a === b) return 1;
  // Ignore leading Alif or Waw differences gently for short-form STT variations
  const noAlifA = a.replace(/^ا+/, "");
  const noAlifB = b.replace(/^ا+/, "");
  if (noAlifA && noAlifA === noAlifB) return 0.96;
  const max = Math.max(a.length, b.length);
  return Math.max(0, 1 - levenshtein(a, b) / max);
}

/**
 * Optimal Needleman-Wunsch sequence alignment between expected Qur'anic words
 * and spoken transcript tokens so skipped/extra words never break downstream alignment.
 */
export function alignTranscriptDP(expectedWords: string[], spokenTranscript: string): AlignedWordCandidate[] {
  const spokenTokens = spokenTranscript.trim().split(/\s+/).filter(Boolean);
  const n = expectedWords.length;
  const m = spokenTokens.length;

  if (m === 0) {
    return expectedWords.map((expected, index) => ({
      index,
      expected,
      spokenToken: "",
      similarity: 0,
      preStatus: "missed",
    }));
  }

  const GAP = -0.35;
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  const trace: ("diag" | "up" | "left")[][] = Array.from({ length: n + 1 }, () =>
    new Array<"diag" | "up" | "left">(m + 1).fill("up")
  );

  for (let i = 1; i <= n; i++) {
    dp[i][0] = dp[i - 1][0] + GAP;
    trace[i][0] = "up";
  }
  for (let j = 1; j <= m; j++) {
    dp[0][j] = dp[0][j - 1] + GAP;
    trace[0][j] = "left";
  }

  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const sim = arabicWordSimilarity(expectedWords[i - 1], spokenTokens[j - 1]);
      const matchScore = sim >= 0.65 ? sim * 1.3 : sim - 0.5;
      const diag = dp[i - 1][j - 1] + matchScore;
      const up = dp[i - 1][j] + GAP;
      const left = dp[i][j - 1] + GAP;

      if (diag >= up && diag >= left) {
        dp[i][j] = diag;
        trace[i][j] = "diag";
      } else if (up >= left) {
        dp[i][j] = up;
        trace[i][j] = "up";
      } else {
        dp[i][j] = left;
        trace[i][j] = "left";
      }
    }
  }

  const aligned: AlignedWordCandidate[] = expectedWords.map((expected, index) => ({
    index,
    expected,
    spokenToken: "",
    similarity: 0,
    preStatus: "missed",
  }));

  let i = n;
  let j = m;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && trace[i][j] === "diag") {
      const exp = expectedWords[i - 1];
      const spk = spokenTokens[j - 1];
      const sim = arabicWordSimilarity(exp, spk);
      if (sim >= 0.45) {
        aligned[i - 1] = {
          index: i - 1,
          expected: exp,
          spokenToken: spk,
          similarity: Math.round(sim * 100) / 100,
          preStatus: sim >= 0.9 ? "matched" : sim >= 0.68 ? "uncertain" : "missed",
        };
      }
      i--;
      j--;
    } else if (i > 0 && (j === 0 || trace[i][j] === "up")) {
      i--;
    } else {
      j--;
    }
  }

  return aligned;
}
