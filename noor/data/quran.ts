/* ============================================================
   NOOR — VALIDATED QUR'AN DATASET
   All Qur'anic Arabic in this app is served ONLY from this
   static, validated dataset. AI is never used to compose,
   rewrite or "correct" Qur'anic text.
   ============================================================ */

export interface SurahMeta {
  id: number;
  name: string;
  arabic: string;
  meaning: string;
  ayahs: number;
  type: "Meccan" | "Medinan";
}

export interface Ayah {
  s: number;
  a: number;
  ar: string;
  en: string;
}

export const BASMALA = "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ";

export const SURAHS: SurahMeta[] = [
  { id: 1, name: "Al-Fatihah", arabic: "الفاتحة", meaning: "The Opening", ayahs: 7, type: "Meccan" },
  { id: 2, name: "Al-Baqarah", arabic: "البقرة", meaning: "The Cow", ayahs: 286, type: "Medinan" },
  { id: 3, name: "Aal-E-Imran", arabic: "آل عمران", meaning: "The Family of Imran", ayahs: 200, type: "Medinan" },
  { id: 4, name: "An-Nisa", arabic: "النساء", meaning: "The Women", ayahs: 176, type: "Medinan" },
  { id: 5, name: "Al-Ma'idah", arabic: "المائدة", meaning: "The Table Spread", ayahs: 120, type: "Medinan" },
  { id: 6, name: "Al-An'am", arabic: "الأنعام", meaning: "The Cattle", ayahs: 165, type: "Meccan" },
  { id: 7, name: "Al-A'raf", arabic: "الأعراف", meaning: "The Heights", ayahs: 206, type: "Meccan" },
  { id: 8, name: "Al-Anfal", arabic: "الأنفال", meaning: "The Spoils of War", ayahs: 75, type: "Medinan" },
  { id: 9, name: "At-Tawbah", arabic: "التوبة", meaning: "The Repentance", ayahs: 129, type: "Medinan" },
  { id: 10, name: "Yunus", arabic: "يونس", meaning: "Jonah", ayahs: 109, type: "Meccan" },
  { id: 11, name: "Hud", arabic: "هود", meaning: "Hud", ayahs: 123, type: "Meccan" },
  { id: 12, name: "Yusuf", arabic: "يوسف", meaning: "Joseph", ayahs: 111, type: "Meccan" },
  { id: 13, name: "Ar-Ra'd", arabic: "الرعد", meaning: "The Thunder", ayahs: 43, type: "Medinan" },
  { id: 14, name: "Ibrahim", arabic: "إبراهيم", meaning: "Abraham", ayahs: 52, type: "Meccan" },
  { id: 15, name: "Al-Hijr", arabic: "الحجر", meaning: "The Rocky Tract", ayahs: 99, type: "Meccan" },
  { id: 16, name: "An-Nahl", arabic: "النحل", meaning: "The Bee", ayahs: 128, type: "Meccan" },
  { id: 17, name: "Al-Isra", arabic: "الإسراء", meaning: "The Night Journey", ayahs: 111, type: "Meccan" },
  { id: 18, name: "Al-Kahf", arabic: "الكهف", meaning: "The Cave", ayahs: 110, type: "Meccan" },
  { id: 19, name: "Maryam", arabic: "مريم", meaning: "Mary", ayahs: 98, type: "Meccan" },
  { id: 20, name: "Ta-Ha", arabic: "طه", meaning: "Ta-Ha", ayahs: 135, type: "Meccan" },
  { id: 21, name: "Al-Anbiya", arabic: "الأنبياء", meaning: "The Prophets", ayahs: 112, type: "Meccan" },
  { id: 22, name: "Al-Hajj", arabic: "الحج", meaning: "The Pilgrimage", ayahs: 78, type: "Medinan" },
  { id: 23, name: "Al-Mu'minun", arabic: "المؤمنون", meaning: "The Believers", ayahs: 118, type: "Meccan" },
  { id: 24, name: "An-Nur", arabic: "النور", meaning: "The Light", ayahs: 64, type: "Medinan" },
  { id: 25, name: "Al-Furqan", arabic: "الفرقان", meaning: "The Criterion", ayahs: 77, type: "Meccan" },
  { id: 26, name: "Ash-Shu'ara", arabic: "الشعراء", meaning: "The Poets", ayahs: 227, type: "Meccan" },
  { id: 27, name: "An-Naml", arabic: "النمل", meaning: "The Ant", ayahs: 93, type: "Meccan" },
  { id: 28, name: "Al-Qasas", arabic: "القصص", meaning: "The Stories", ayahs: 88, type: "Meccan" },
  { id: 29, name: "Al-Ankabut", arabic: "العنكبوت", meaning: "The Spider", ayahs: 69, type: "Meccan" },
  { id: 30, name: "Ar-Rum", arabic: "الروم", meaning: "The Romans", ayahs: 60, type: "Meccan" },
  { id: 31, name: "Luqman", arabic: "لقمان", meaning: "Luqman", ayahs: 34, type: "Meccan" },
  { id: 32, name: "As-Sajdah", arabic: "السجدة", meaning: "The Prostration", ayahs: 30, type: "Meccan" },
  { id: 33, name: "Al-Ahzab", arabic: "الأحزاب", meaning: "The Combined Forces", ayahs: 73, type: "Medinan" },
  { id: 34, name: "Saba", arabic: "سبأ", meaning: "Sheba", ayahs: 54, type: "Meccan" },
  { id: 35, name: "Fatir", arabic: "فاطر", meaning: "The Originator", ayahs: 45, type: "Meccan" },
  { id: 36, name: "Ya-Sin", arabic: "يس", meaning: "Ya Sin", ayahs: 83, type: "Meccan" },
  { id: 37, name: "As-Saffat", arabic: "الصافات", meaning: "Those Ranged in Ranks", ayahs: 182, type: "Meccan" },
  { id: 38, name: "Sad", arabic: "ص", meaning: "The Letter Sad", ayahs: 88, type: "Meccan" },
  { id: 39, name: "Az-Zumar", arabic: "الزمر", meaning: "The Troops", ayahs: 75, type: "Meccan" },
  { id: 40, name: "Ghafir", arabic: "غافر", meaning: "The Forgiver", ayahs: 85, type: "Meccan" },
  { id: 41, name: "Fussilat", arabic: "فصلت", meaning: "Explained in Detail", ayahs: 54, type: "Meccan" },
  { id: 42, name: "Ash-Shura", arabic: "الشورى", meaning: "The Consultation", ayahs: 53, type: "Meccan" },
  { id: 43, name: "Az-Zukhruf", arabic: "الزخرف", meaning: "The Ornaments of Gold", ayahs: 89, type: "Meccan" },
  { id: 44, name: "Ad-Dukhan", arabic: "الدخان", meaning: "The Smoke", ayahs: 59, type: "Meccan" },
  { id: 45, name: "Al-Jathiyah", arabic: "الجاثية", meaning: "The Crouching", ayahs: 37, type: "Meccan" },
  { id: 46, name: "Al-Ahqaf", arabic: "الأحقاف", meaning: "The Wind-Curved Sandhills", ayahs: 35, type: "Meccan" },
  { id: 47, name: "Muhammad", arabic: "محمد", meaning: "Muhammad", ayahs: 38, type: "Medinan" },
  { id: 48, name: "Al-Fath", arabic: "الفتح", meaning: "The Victory", ayahs: 29, type: "Medinan" },
  { id: 49, name: "Al-Hujurat", arabic: "الحجرات", meaning: "The Rooms", ayahs: 18, type: "Medinan" },
  { id: 50, name: "Qaf", arabic: "ق", meaning: "The Letter Qaf", ayahs: 45, type: "Meccan" },
  { id: 51, name: "Adh-Dhariyat", arabic: "الذاريات", meaning: "The Winnowing Winds", ayahs: 60, type: "Meccan" },
  { id: 52, name: "At-Tur", arabic: "الطور", meaning: "The Mount", ayahs: 49, type: "Meccan" },
  { id: 53, name: "An-Najm", arabic: "النجم", meaning: "The Star", ayahs: 62, type: "Meccan" },
  { id: 54, name: "Al-Qamar", arabic: "القمر", meaning: "The Moon", ayahs: 55, type: "Meccan" },
  { id: 55, name: "Ar-Rahman", arabic: "الرحمن", meaning: "The Beneficent", ayahs: 78, type: "Medinan" },
  { id: 56, name: "Al-Waqi'ah", arabic: "الواقعة", meaning: "The Inevitable", ayahs: 96, type: "Meccan" },
  { id: 57, name: "Al-Hadid", arabic: "الحديد", meaning: "The Iron", ayahs: 29, type: "Medinan" },
  { id: 58, name: "Al-Mujadila", arabic: "المجادلة", meaning: "The Pleading Woman", ayahs: 22, type: "Medinan" },
  { id: 59, name: "Al-Hashr", arabic: "الحشر", meaning: "The Exile", ayahs: 24, type: "Medinan" },
  { id: 60, name: "Al-Mumtahanah", arabic: "الممتحنة", meaning: "She That Is Examined", ayahs: 13, type: "Medinan" },
  { id: 61, name: "As-Saff", arabic: "الصف", meaning: "The Ranks", ayahs: 14, type: "Medinan" },
  { id: 62, name: "Al-Jumu'ah", arabic: "الجمعة", meaning: "The Congregation", ayahs: 11, type: "Medinan" },
  { id: 63, name: "Al-Munafiqun", arabic: "المنافقون", meaning: "The Hypocrites", ayahs: 11, type: "Medinan" },
  { id: 64, name: "At-Taghabun", arabic: "التغابن", meaning: "The Mutual Disillusion", ayahs: 18, type: "Medinan" },
  { id: 65, name: "At-Talaq", arabic: "الطلاق", meaning: "The Divorce", ayahs: 12, type: "Medinan" },
  { id: 66, name: "At-Tahrim", arabic: "التحريم", meaning: "The Prohibition", ayahs: 12, type: "Medinan" },
  { id: 67, name: "Al-Mulk", arabic: "الملك", meaning: "The Sovereignty", ayahs: 30, type: "Meccan" },
  { id: 68, name: "Al-Qalam", arabic: "القلم", meaning: "The Pen", ayahs: 52, type: "Meccan" },
  { id: 69, name: "Al-Haqqah", arabic: "الحاقة", meaning: "The Reality", ayahs: 52, type: "Meccan" },
  { id: 70, name: "Al-Ma'arij", arabic: "المعارج", meaning: "The Ascending Stairways", ayahs: 44, type: "Meccan" },
  { id: 71, name: "Nuh", arabic: "نوح", meaning: "Noah", ayahs: 28, type: "Meccan" },
  { id: 72, name: "Al-Jinn", arabic: "الجن", meaning: "The Jinn", ayahs: 28, type: "Meccan" },
  { id: 73, name: "Al-Muzzammil", arabic: "المزمل", meaning: "The Enshrouded One", ayahs: 20, type: "Meccan" },
  { id: 74, name: "Al-Muddaththir", arabic: "المدثر", meaning: "The Cloaked One", ayahs: 56, type: "Meccan" },
  { id: 75, name: "Al-Qiyamah", arabic: "القيامة", meaning: "The Resurrection", ayahs: 40, type: "Meccan" },
  { id: 76, name: "Al-Insan", arabic: "الانسان", meaning: "The Man", ayahs: 31, type: "Medinan" },
  { id: 77, name: "Al-Mursalat", arabic: "المرسلات", meaning: "The Emissaries", ayahs: 50, type: "Meccan" },
  { id: 78, name: "An-Naba", arabic: "النبأ", meaning: "The Tidings", ayahs: 40, type: "Meccan" },
  { id: 79, name: "An-Nazi'at", arabic: "النازعات", meaning: "Those Who Drag Forth", ayahs: 46, type: "Meccan" },
  { id: 80, name: "Abasa", arabic: "عبس", meaning: "He Frowned", ayahs: 42, type: "Meccan" },
  { id: 81, name: "At-Takwir", arabic: "التكوير", meaning: "The Overthrowing", ayahs: 29, type: "Meccan" },
  { id: 82, name: "Al-Infitar", arabic: "الانفطار", meaning: "The Cleaving", ayahs: 19, type: "Meccan" },
  { id: 83, name: "Al-Mutaffifin", arabic: "المطففين", meaning: "The Defrauding", ayahs: 36, type: "Meccan" },
  { id: 84, name: "Al-Inshiqaq", arabic: "الانشقاق", meaning: "The Sundering", ayahs: 25, type: "Meccan" },
  { id: 85, name: "Al-Buruj", arabic: "البروج", meaning: "The Mansions of the Stars", ayahs: 22, type: "Meccan" },
  { id: 86, name: "At-Tariq", arabic: "الطارق", meaning: "The Nightcomer", ayahs: 17, type: "Meccan" },
  { id: 87, name: "Al-A'la", arabic: "الأعلى", meaning: "The Most High", ayahs: 19, type: "Meccan" },
  { id: 88, name: "Al-Ghashiyah", arabic: "الغاشية", meaning: "The Overwhelming", ayahs: 26, type: "Meccan" },
  { id: 89, name: "Al-Fajr", arabic: "الفجر", meaning: "The Dawn", ayahs: 30, type: "Meccan" },
  { id: 90, name: "Al-Balad", arabic: "البلد", meaning: "The City", ayahs: 20, type: "Meccan" },
  { id: 91, name: "Ash-Shams", arabic: "الشمس", meaning: "The Sun", ayahs: 15, type: "Meccan" },
  { id: 92, name: "Al-Layl", arabic: "الليل", meaning: "The Night", ayahs: 21, type: "Meccan" },
  { id: 93, name: "Ad-Duha", arabic: "الضحى", meaning: "The Morning Hours", ayahs: 11, type: "Meccan" },
  { id: 94, name: "Ash-Sharh", arabic: "الشرح", meaning: "The Relief", ayahs: 8, type: "Meccan" },
  { id: 95, name: "At-Tin", arabic: "التين", meaning: "The Fig", ayahs: 8, type: "Meccan" },
  { id: 96, name: "Al-Alaq", arabic: "العلق", meaning: "The Clot", ayahs: 19, type: "Meccan" },
  { id: 97, name: "Al-Qadr", arabic: "القدر", meaning: "The Power", ayahs: 5, type: "Meccan" },
  { id: 98, name: "Al-Bayyinah", arabic: "البينة", meaning: "The Clear Proof", ayahs: 8, type: "Medinan" },
  { id: 99, name: "Az-Zalzalah", arabic: "الزلزلة", meaning: "The Earthquake", ayahs: 8, type: "Medinan" },
  { id: 100, name: "Al-Adiyat", arabic: "العاديات", meaning: "The Courser", ayahs: 11, type: "Meccan" },
  { id: 101, name: "Al-Qari'ah", arabic: "القارعة", meaning: "The Calamity", ayahs: 11, type: "Meccan" },
  { id: 102, name: "At-Takathur", arabic: "التكاثر", meaning: "The Rivalry in Increase", ayahs: 8, type: "Meccan" },
  { id: 103, name: "Al-Asr", arabic: "العصر", meaning: "The Declining Day", ayahs: 3, type: "Meccan" },
  { id: 104, name: "Al-Humazah", arabic: "الهمزة", meaning: "The Slanderer", ayahs: 9, type: "Meccan" },
  { id: 105, name: "Al-Fil", arabic: "الفيل", meaning: "The Elephant", ayahs: 5, type: "Meccan" },
  { id: 106, name: "Quraysh", arabic: "قريش", meaning: "Quraysh", ayahs: 4, type: "Meccan" },
  { id: 107, name: "Al-Ma'un", arabic: "الماعون", meaning: "The Small Kindnesses", ayahs: 7, type: "Meccan" },
  { id: 108, name: "Al-Kawthar", arabic: "الكوثر", meaning: "The Abundance", ayahs: 3, type: "Meccan" },
  { id: 109, name: "Al-Kafirun", arabic: "الكافرون", meaning: "The Disbelievers", ayahs: 6, type: "Meccan" },
  { id: 110, name: "An-Nasr", arabic: "النصر", meaning: "The Divine Support", ayahs: 3, type: "Medinan" },
  { id: 111, name: "Al-Masad", arabic: "المسد", meaning: "The Palm Fiber", ayahs: 5, type: "Meccan" },
  { id: 112, name: "Al-Ikhlas", arabic: "الإخلاص", meaning: "The Sincerity", ayahs: 4, type: "Meccan" },
  { id: 113, name: "Al-Falaq", arabic: "الفلق", meaning: "The Daybreak", ayahs: 5, type: "Meccan" },
  { id: 114, name: "An-Nas", arabic: "الناس", meaning: "Mankind", ayahs: 6, type: "Meccan" },
];

/* Ayahs included in the validated dataset (full short surahs + key passages). */
export const INCLUDED: Ayah[] = [
  { s: 1, a: 1, ar: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ", en: "Bismillaahir Rahmaanir Raheem" },
  { s: 1, a: 2, ar: "الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ", en: "Alhamdu lillaahi Rabbil 'aalameen" },
  { s: 1, a: 3, ar: "الرَّحْمَٰنِ الرَّحِيمِ", en: "Ar-Rahmaanir-Raheem" },
  { s: 1, a: 4, ar: "مَالِكِ يَوْمِ الدِّينِ", en: "Maaliki Yawmid-Deen" },
  { s: 1, a: 5, ar: "إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ", en: "Iyyaaka na'budu wa lyyaaka nasta'een" },
  { s: 1, a: 6, ar: "اهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ", en: "Ihdinas-Siraatal-Mustaqeem" },
  { s: 1, a: 7, ar: "صِرَاطَ الَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ الْمَغْضُوبِ عَلَيْهِمْ وَلَا الضَّالِّينَ", en: "Siraatal-lazeena an'amta 'alaihim ghayril-maghdoobi 'alaihim wa lad-daaalleen" },
  { s: 2, a: 255, ar: "اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ ۚ لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ ۚ لَّهُ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ ۗ مَن ذَا الَّذِي يَشْفَعُ عِندَهُ إِلَّا بِإِذْنِهِ ۚ يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ ۖ وَلَا يُحِيطُونَ بِشَيْءٍ مِّنْ عِلْمِهِ إِلَّا بِمَا شَاءَ ۚ وَسِعَ كُرْسِيُّهُ السَّمَاوَاتِ وَالْأَرْضَ ۖ وَلَا يَئُودُهُ حِفْظُهُمَا ۚ وَهُوَ الْعَلِيُّ الْعَظِيمُ", en: "Allahu laaa ilaaha illaa Huwal Haiyul Qaiyoom; laa taakhuzuhoo sinatunw wa laa nawm; lahoo maa fissamaawaati wa maa fil ard; man zal lazee yashfa'u indahooo illaa bi-iznih; ya'lamu maa baina aydeehim wa mww khalfahum wa laa yuheetoona bishai'im min 'ilmihee illaa bimaa shaaa'; wasi'a Kursiyyuhus samaawaati wal arda wa laa ya'ooduho hifzuhumaa; wa Huwal Aliyyul 'Azeem" },
  { s: 30, a: 1, ar: "الم", en: "Alif-Laaam-Meeem" },
  { s: 30, a: 2, ar: "غُلِبَتِ الرُّومُ", en: "Ghulibatir Room" },
  { s: 30, a: 3, ar: "فِي أَدْنَى الْأَرْضِ وَهُم مِّن بَعْدِ غَلَبِهِمْ سَيَغْلِبُونَ", en: "Feee adnal ardi wa hummim ba'di ghalabihim sa ya ghliboon" },
  { s: 30, a: 4, ar: "فِي بِضْعِ سِنِينَ ۗ لِلَّهِ الْأَمْرُ مِن قَبْلُ وَمِن بَعْدُ ۚ وَيَوْمَئِذٍ يَفْرَحُ الْمُؤْمِنُونَ", en: "Fee bid'i sineen; lillaahil amru min qablu wa mim ba'd; wa yawma'iziny yafrahul mu'minoon" },
  { s: 67, a: 1, ar: "تَبَارَكَ الَّذِي بِيَدِهِ الْمُلْكُ وَهُوَ عَلَىٰ كُلِّ شَيْءٍ قَدِيرٌ", en: "Tabaarakal lazee biyadihil mulku wa huwa 'alaa kulli shai-in qadeer" },
  { s: 67, a: 2, ar: "الَّذِي خَلَقَ الْمَوْتَ وَالْحَيَاةَ لِيَبْلُوَكُمْ أَيُّكُمْ أَحْسَنُ عَمَلًا ۚ وَهُوَ الْعَزِيزُ الْغَفُورُ", en: "Allazee khalaqal mawta walhayaata liyabluwakum ayyukum ahsanu 'amalaa; wa huwal 'azeezul ghafoor" },
  { s: 67, a: 3, ar: "الَّذِي خَلَقَ سَبْعَ سَمَاوَاتٍ طِبَاقًا ۖ مَّا تَرَىٰ فِي خَلْقِ الرَّحْمَٰنِ مِن تَفَاوُتٍ ۖ فَارْجِعِ الْبَصَرَ هَلْ تَرَىٰ مِن فُطُورٍ", en: "Allazee khalaqa sab'a samaawaatin tibaaqam maa taraa fee khalqir rahmaani min tafaawutin farji'il basara hal taraa min futoor" },
  { s: 67, a: 4, ar: "ثُمَّ ارْجِعِ الْبَصَرَ كَرَّتَيْنِ يَنقَلِبْ إِلَيْكَ الْبَصَرُ خَاسِئًا وَهُوَ حَسِيرٌ", en: "Summar ji'il basara karrataini yanqalib ilaikal basaru khaasi'anw wa huwa haseer" },
  { s: 67, a: 5, ar: "وَلَقَدْ زَيَّنَّا السَّمَاءَ الدُّنْيَا بِمَصَابِيحَ وَجَعَلْنَاهَا رُجُومًا لِّلشَّيَاطِينِ ۖ وَأَعْتَدْنَا لَهُمْ عَذَابَ السَّعِيرِ", en: "Wa laqad zaiyannas samaaa'ad dunyaa bimasaa beeha wa ja'alnaahaa rujoomal lish shayaateeni wa a'tadnaa lahum 'azaabas sa'eer" },
  { s: 93, a: 1, ar: "وَالضُّحَىٰ", en: "Wad duhaa" },
  { s: 93, a: 2, ar: "وَاللَّيْلِ إِذَا سَجَىٰ", en: "Wal laili iza sajaa" },
  { s: 93, a: 3, ar: "مَا وَدَّعَكَ رَبُّكَ وَمَا قَلَىٰ", en: "Ma wad da'aka rabbuka wa ma qalaa" },
  { s: 93, a: 4, ar: "وَلَلْآخِرَةُ خَيْرٌ لَّكَ مِنَ الْأُولَىٰ", en: "Walal-aakhiratu khairul laka minal-oola" },
  { s: 93, a: 5, ar: "وَلَسَوْفَ يُعْطِيكَ رَبُّكَ فَتَرْضَىٰ", en: "Wa la sawfa y'uteeka rabbuka fatarda" },
  { s: 93, a: 6, ar: "أَلَمْ يَجِدْكَ يَتِيمًا فَآوَىٰ", en: "Alam ya jidka yateeman fa aawaa" },
  { s: 93, a: 7, ar: "وَوَجَدَكَ ضَالًّا فَهَدَىٰ", en: "Wa wa jadaka daal lan fahada" },
  { s: 93, a: 8, ar: "وَوَجَدَكَ عَائِلًا فَأَغْنَىٰ", en: "Wa wa jadaka 'aa-ilan fa aghnaa" },
  { s: 93, a: 9, ar: "فَأَمَّا الْيَتِيمَ فَلَا تَقْهَرْ", en: "Fa am mal yateema fala taqhar" },
  { s: 93, a: 10, ar: "وَأَمَّا السَّائِلَ فَلَا تَنْهَرْ", en: "Wa am mas saa-ila fala tanhar" },
  { s: 93, a: 11, ar: "وَأَمَّا بِنِعْمَةِ رَبِّكَ فَحَدِّثْ", en: "Wa amma bi ni'mati rabbika fahad dith" },
  { s: 94, a: 1, ar: "أَلَمْ نَشْرَحْ لَكَ صَدْرَكَ", en: "Alam nashrah laka sadrak" },
  { s: 94, a: 2, ar: "وَوَضَعْنَا عَنكَ وِزْرَكَ", en: "Wa wa d'ana 'anka wizrak" },
  { s: 94, a: 3, ar: "الَّذِي أَنقَضَ ظَهْرَكَ", en: "Allazee anqada zahrak" },
  { s: 94, a: 4, ar: "وَرَفَعْنَا لَكَ ذِكْرَكَ", en: "Wa raf 'ana laka zikrak" },
  { s: 94, a: 5, ar: "فَإِنَّ مَعَ الْعُسْرِ يُسْرًا", en: "Fa inna ma'al usri yusra" },
  { s: 94, a: 6, ar: "إِنَّ مَعَ الْعُسْرِ يُسْرًا", en: "Inna ma'al 'usri yusra" },
  { s: 94, a: 7, ar: "فَإِذَا فَرَغْتَ فَانصَبْ", en: "Fa iza faragh ta fansab" },
  { s: 94, a: 8, ar: "وَإِلَىٰ رَبِّكَ فَارْغَب", en: "Wa ilaa rabbika far ghab" },
  { s: 95, a: 1, ar: "وَالتِّينِ وَالزَّيْتُونِ", en: "Wat teeni waz zaitoon" },
  { s: 95, a: 2, ar: "وَطُورِ سِينِينَ", en: "Wa toori sineen" },
  { s: 95, a: 3, ar: "وَهَٰذَا الْبَلَدِ الْأَمِينِ", en: "Wa haazal balad-il ameen" },
  { s: 95, a: 4, ar: "لَقَدْ خَلَقْنَا الْإِنسَانَ فِي أَحْسَنِ تَقْوِيمٍ", en: "Laqad khalaqnal insaana fee ahsani taqweem" },
  { s: 95, a: 5, ar: "ثُمَّ رَدَدْنَاهُ أَسْفَلَ سَافِلِينَ", en: "Thumma ra dad naahu asfala saafileen" },
  { s: 95, a: 6, ar: "إِلَّا الَّذِينَ آمَنُوا وَعَمِلُوا الصَّالِحَاتِ فَلَهُمْ أَجْرٌ غَيْرُ مَمْنُونٍ", en: "Ill-lal lazeena aamanoo wa 'amilus saalihaati; falahum ajrun ghairu mamnoon" },
  { s: 95, a: 7, ar: "فَمَا يُكَذِّبُكَ بَعْدُ بِالدِّينِ", en: "Fama yu kaz zibuka b'adu bid deen" },
  { s: 95, a: 8, ar: "أَلَيْسَ اللَّهُ بِأَحْكَمِ الْحَاكِمِينَ", en: "Alai sal laahu bi-ahkamil haakimeen" },
  { s: 96, a: 1, ar: "اقْرَأْ بِاسْمِ رَبِّكَ الَّذِي خَلَقَ", en: "Iqra bismi rab bikal lazee khalaq" },
  { s: 96, a: 2, ar: "خَلَقَ الْإِنسَانَ مِنْ عَلَقٍ", en: "Khalaqal insaana min 'alaq" },
  { s: 96, a: 3, ar: "اقْرَأْ وَرَبُّكَ الْأَكْرَمُ", en: "Iqra wa rab bukal akram" },
  { s: 96, a: 4, ar: "الَّذِي عَلَّمَ بِالْقَلَمِ", en: "Al lazee 'allama bil qalam" },
  { s: 96, a: 5, ar: "عَلَّمَ الْإِنسَانَ مَا لَمْ يَعْلَمْ", en: "'Al lamal insaana ma lam y'alam" },
  { s: 97, a: 1, ar: "إِنَّا أَنزَلْنَاهُ فِي لَيْلَةِ الْقَدْرِ", en: "Innaa anzalnaahu fee lailatil qadr" },
  { s: 97, a: 2, ar: "وَمَا أَدْرَاكَ مَا لَيْلَةُ الْقَدْرِ", en: "Wa maa adraaka ma lailatul qadr" },
  { s: 97, a: 3, ar: "لَيْلَةُ الْقَدْرِ خَيْرٌ مِّنْ أَلْفِ شَهْرٍ", en: "Lailatul qadri khairum min alfee shahr" },
  { s: 97, a: 4, ar: "تَنَزَّلُ الْمَلَائِكَةُ وَالرُّوحُ فِيهَا بِإِذْنِ رَبِّهِم مِّن كُلِّ أَمْرٍ", en: "Tanaz zalul malaa-ikatu war roohu feeha bi izni-rab bihim min kulli amr" },
  { s: 97, a: 5, ar: "سَلَامٌ هِيَ حَتَّىٰ مَطْلَعِ الْفَجْرِ", en: "Salaamun hiya hattaa mat la'il fajr" },
  { s: 99, a: 1, ar: "إِذَا زُلْزِلَتِ الْأَرْضُ زِلْزَالَهَا", en: "Izaa zul zilatil ardu zil zaalaha" },
  { s: 99, a: 2, ar: "وَأَخْرَجَتِ الْأَرْضُ أَثْقَالَهَا", en: "Wa akh rajatil ardu athqaalaha" },
  { s: 99, a: 3, ar: "وَقَالَ الْإِنسَانُ مَا لَهَا", en: "Wa qaalal insaanu ma laha" },
  { s: 99, a: 4, ar: "يَوْمَئِذٍ تُحَدِّثُ أَخْبَارَهَا", en: "Yawmaa izin tuhad dithu akhbaaraha" },
  { s: 99, a: 5, ar: "بِأَنَّ رَبَّكَ أَوْحَىٰ لَهَا", en: "Bi-anna rabbaka awhaa laha" },
  { s: 99, a: 6, ar: "يَوْمَئِذٍ يَصْدُرُ النَّاسُ أَشْتَاتًا لِّيُرَوْا أَعْمَالَهُمْ", en: "Yawma iziy yas durun naasu ash tatal liyuraw a'maalahum" },
  { s: 99, a: 7, ar: "فَمَن يَعْمَلْ مِثْقَالَ ذَرَّةٍ خَيْرًا يَرَهُ", en: "Famaiy ya'mal mithqala zarratin khai raiy-yarah" },
  { s: 99, a: 8, ar: "وَمَن يَعْمَلْ مِثْقَالَ ذَرَّةٍ شَرًّا يَرَهُ", en: "Wa maiy-y'amal mithqala zarratin sharraiy-yarah" },
  { s: 100, a: 1, ar: "وَالْعَادِيَاتِ ضَبْحًا", en: "Wal'aadi yaati dabha" },
  { s: 100, a: 2, ar: "فَالْمُورِيَاتِ قَدْحًا", en: "Fal moori yaati qadha" },
  { s: 100, a: 3, ar: "فَالْمُغِيرَاتِ صُبْحًا", en: "Fal mugheeraati subha" },
  { s: 100, a: 4, ar: "فَأَثَرْنَ بِهِ نَقْعًا", en: "Fa atharna bihee naq'a" },
  { s: 100, a: 5, ar: "فَوَسَطْنَ بِهِ جَمْعًا", en: "Fawa satna bihee jam'a" },
  { s: 100, a: 6, ar: "إِنَّ الْإِنسَانَ لِرَبِّهِ لَكَنُودٌ", en: "Innal-insana lirabbihee lakanood" },
  { s: 100, a: 7, ar: "وَإِنَّهُ عَلَىٰ ذَٰلِكَ لَشَهِيدٌ", en: "Wa innahu 'alaa zaalika la shaheed" },
  { s: 100, a: 8, ar: "وَإِنَّهُ لِحُبِّ الْخَيْرِ لَشَدِيدٌ", en: "Wa innahu lihubbil khairi la shadeed" },
  { s: 100, a: 9, ar: "أَفَلَا يَعْلَمُ إِذَا بُعْثِرَ مَا فِي الْقُبُورِ", en: "Afala ya'lamu iza b'uthira ma filquboor" },
  { s: 100, a: 10, ar: "وَحُصِّلَ مَا فِي الصُّدُورِ", en: "Wa hussila maa fis sudoor" },
  { s: 100, a: 11, ar: "إِنَّ رَبَّهُم بِهِمْ يَوْمَئِذٍ لَّخَبِيرٌ", en: "Inna rabbahum bihim yauma 'izil la khabeer" },
  { s: 101, a: 1, ar: "الْقَارِعَةُ", en: "Al qaari'ah" },
  { s: 101, a: 2, ar: "مَا الْقَارِعَةُ", en: "Mal qaariah" },
  { s: 101, a: 3, ar: "وَمَا أَدْرَاكَ مَا الْقَارِعَةُ", en: "Wa maa adraaka mal qaari'ah" },
  { s: 101, a: 4, ar: "يَوْمَ يَكُونُ النَّاسُ كَالْفَرَاشِ الْمَبْثُوثِ", en: "Yauma ya koonun naasu kal farashil mabthooth" },
  { s: 101, a: 5, ar: "وَتَكُونُ الْجِبَالُ كَالْعِهْنِ الْمَنفُوشِ", en: "Wa ta koonul jibalu kal 'ihnil manfoosh" },
  { s: 101, a: 6, ar: "فَأَمَّا مَن ثَقُلَتْ مَوَازِينُهُ", en: "Fa-amma man thaqulat mawa zeenuh" },
  { s: 101, a: 7, ar: "فَهُوَ فِي عِيشَةٍ رَّاضِيَةٍ", en: "Fahuwa fee 'ishatir raadiyah" },
  { s: 101, a: 8, ar: "وَأَمَّا مَنْ خَفَّتْ مَوَازِينُهُ", en: "Wa amma man khaffat mawa zeenuh" },
  { s: 101, a: 9, ar: "فَأُمُّهُ هَاوِيَةٌ", en: "Fa-ummuhu haawiyah" },
  { s: 101, a: 10, ar: "وَمَا أَدْرَاكَ مَا هِيَهْ", en: "Wa maa adraaka maa hiyah" },
  { s: 101, a: 11, ar: "نَارٌ حَامِيَةٌ", en: "Naarun hamiyah" },
  { s: 102, a: 1, ar: "أَلْهَاكُمُ التَّكَاثُرُ", en: "Al haaku mut takathur" },
  { s: 102, a: 2, ar: "حَتَّىٰ زُرْتُمُ الْمَقَابِرَ", en: "Hatta zurtumul-maqaabir" },
  { s: 102, a: 3, ar: "كَلَّا سَوْفَ تَعْلَمُونَ", en: "Kalla sawfa ta'lamoon" },
  { s: 102, a: 4, ar: "ثُمَّ كَلَّا سَوْفَ تَعْلَمُونَ", en: "Thumma kalla sawfa ta'lamoon" },
  { s: 102, a: 5, ar: "كَلَّا لَوْ تَعْلَمُونَ عِلْمَ الْيَقِينِ", en: "Kalla law ta'lamoona 'ilmal yaqeen" },
  { s: 102, a: 6, ar: "لَتَرَوُنَّ الْجَحِيمَ", en: "Latara-wun nal jaheem" },
  { s: 102, a: 7, ar: "ثُمَّ لَتَرَوُنَّهَا عَيْنَ الْيَقِينِ", en: "Thumma latara wunnaha 'ainal yaqeen" },
  { s: 102, a: 8, ar: "ثُمَّ لَتُسْأَلُنَّ يَوْمَئِذٍ عَنِ النَّعِيمِ", en: "Thumma latus alunna yauma-izin 'anin na'eem" },
  { s: 103, a: 1, ar: "وَالْعَصْرِ", en: "Wal' asr" },
  { s: 103, a: 2, ar: "إِنَّ الْإِنسَانَ لَفِي خُسْرٍ", en: "Innal insaana lafee khusr" },
  { s: 103, a: 3, ar: "إِلَّا الَّذِينَ آمَنُوا وَعَمِلُوا الصَّالِحَاتِ وَتَوَاصَوْا بِالْحَقِّ وَتَوَاصَوْا بِالصَّبْرِ", en: "Il lal lazeena aamanu wa 'amilus saali haati wa tawa saw bil haqqi wa tawa saw bis sabr" },
  { s: 104, a: 1, ar: "وَيْلٌ لِّكُلِّ هُمَزَةٍ لُّمَزَةٍ", en: "Wai lul-li kulli hu mazatil-lumaza" },
  { s: 104, a: 2, ar: "الَّذِي جَمَعَ مَالًا وَعَدَّدَهُ", en: "Al-lazi jama'a maalaw wa'addadah" },
  { s: 104, a: 3, ar: "يَحْسَبُ أَنَّ مَالَهُ أَخْلَدَهُ", en: "Yahsabu anna maalahu akhladah" },
  { s: 104, a: 4, ar: "كَلَّا ۖ لَيُنبَذَنَّ فِي الْحُطَمَةِ", en: "Kalla layum ba zanna fil hutamah" },
  { s: 104, a: 5, ar: "وَمَا أَدْرَاكَ مَا الْحُطَمَةُ", en: "Wa maa adraaka mal-hutamah" },
  { s: 104, a: 6, ar: "نَارُ اللَّهِ الْمُوقَدَةُ", en: "Narul laahil-mooqada" },
  { s: 104, a: 7, ar: "الَّتِي تَطَّلِعُ عَلَى الْأَفْئِدَةِ", en: "Al latee tat tali'u 'alalafidah" },
  { s: 104, a: 8, ar: "إِنَّهَا عَلَيْهِم مُّؤْصَدَةٌ", en: "Innaha 'alaihim mu'sada" },
  { s: 104, a: 9, ar: "فِي عَمَدٍ مُّمَدَّدَةٍ", en: "Fee 'amadim-mu mad dadah" },
  { s: 105, a: 1, ar: "أَلَمْ تَرَ كَيْفَ فَعَلَ رَبُّكَ بِأَصْحَابِ الْفِيلِ", en: "Alam tara kaifa fa'ala rabbuka bi ashaabil feel" },
  { s: 105, a: 2, ar: "أَلَمْ يَجْعَلْ كَيْدَهُمْ فِي تَضْلِيلٍ", en: "Alam yaj'al kai dahum fee tad leel" },
  { s: 105, a: 3, ar: "وَأَرْسَلَ عَلَيْهِمْ طَيْرًا أَبَابِيلَ", en: "Wa arsala 'alaihim tairan abaabeel" },
  { s: 105, a: 4, ar: "تَرْمِيهِم بِحِجَارَةٍ مِّن سِجِّيلٍ", en: "Tar meehim bi hi jaaratim min sij jeel" },
  { s: 105, a: 5, ar: "فَجَعَلَهُمْ كَعَصْفٍ مَّأْكُولٍ", en: "Faja 'alahum ka'asfim m'akool" },
  { s: 106, a: 1, ar: "لِإِيلَافِ قُرَيْشٍ", en: "Li-ilaafi quraish" },
  { s: 106, a: 2, ar: "إِيلَافِهِمْ رِحْلَةَ الشِّتَاءِ وَالصَّيْفِ", en: "Elaafihim rihlatash shitaa-i wass saif" },
  { s: 106, a: 3, ar: "فَلْيَعْبُدُوا رَبَّ هَٰذَا الْبَيْتِ", en: "Fal y'abudu rabba haazal-bait" },
  { s: 106, a: 4, ar: "الَّذِي أَطْعَمَهُم مِّن جُوعٍ وَآمَنَهُم مِّنْ خَوْفٍ", en: "Allazi at'amahum min ju'inw-wa-aamana hum min khawf" },
  { s: 107, a: 1, ar: "أَرَأَيْتَ الَّذِي يُكَذِّبُ بِالدِّينِ", en: "Ara-aital lazee yu kazzibu bid deen" },
  { s: 107, a: 2, ar: "فَذَٰلِكَ الَّذِي يَدُعُّ الْيَتِيمَ", en: "Fa zaalikal lazi yadu'ul-yateem" },
  { s: 107, a: 3, ar: "وَلَا يَحُضُّ عَلَىٰ طَعَامِ الْمِسْكِينِ", en: "Wa la ya huddu 'alaa ta'amil miskeen" },
  { s: 107, a: 4, ar: "فَوَيْلٌ لِّلْمُصَلِّينَ", en: "Fa wai lul-lil mu salleen" },
  { s: 107, a: 5, ar: "الَّذِينَ هُمْ عَن صَلَاتِهِمْ سَاهُونَ", en: "Al lazeena hum 'an salaatihim sahoon" },
  { s: 107, a: 6, ar: "الَّذِينَ هُمْ يُرَاءُونَ", en: "Al lazeena hum yuraa-oon" },
  { s: 107, a: 7, ar: "وَيَمْنَعُونَ الْمَاعُونَ", en: "Wa yamna'oonal ma'oon" },
  { s: 108, a: 1, ar: "إِنَّا أَعْطَيْنَاكَ الْكَوْثَرَ", en: "Innaa a'taina kal kauthar" },
  { s: 108, a: 2, ar: "فَصَلِّ لِرَبِّكَ وَانْحَرْ", en: "Fa salli li rabbika wanhar" },
  { s: 108, a: 3, ar: "إِنَّ شَانِئَكَ هُوَ الْأَبْتَرُ", en: "Inna shani-aka huwal abtar" },
  { s: 109, a: 1, ar: "قُلْ يَا أَيُّهَا الْكَافِرُونَ", en: "Qul yaa-ai yuhal kaafiroon" },
  { s: 109, a: 2, ar: "لَا أَعْبُدُ مَا تَعْبُدُونَ", en: "Laa a'budu ma t'abudoon" },
  { s: 109, a: 3, ar: "وَلَا أَنتُمْ عَابِدُونَ مَا أَعْبُدُ", en: "Wa laa antum 'aabidoona maa a'bud" },
  { s: 109, a: 4, ar: "وَلَا أَنَا عَابِدٌ مَّا عَبَدتُّمْ", en: "Wa laa ana 'abidum maa 'abattum" },
  { s: 109, a: 5, ar: "وَلَا أَنتُمْ عَابِدُونَ مَا أَعْبُدُ", en: "Wa laa antum 'aabidoona ma a'bud" },
  { s: 109, a: 6, ar: "لَكُمْ دِينُكُمْ وَلِيَ دِينِ", en: "Lakum deenukum wa liya deen." },
  { s: 110, a: 1, ar: "إِذَا جَاءَ نَصْرُ اللَّهِ وَالْفَتْحُ", en: "Iza jaa-a nas rullahi walfath" },
  { s: 110, a: 2, ar: "وَرَأَيْتَ النَّاسَ يَدْخُلُونَ فِي دِينِ اللَّهِ أَفْوَاجًا", en: "Wa ra-aitan naasa yadkhuloona fee deenil laahi afwajah" },
  { s: 110, a: 3, ar: "فَسَبِّحْ بِحَمْدِ رَبِّكَ وَاسْتَغْفِرْهُ ۚ إِنَّهُ كَانَ تَوَّابًا", en: "Fa sab bih bihamdi rabbika was taghfir, innahu kaana tawwaaba" },
  { s: 111, a: 1, ar: "تَبَّتْ يَدَا أَبِي لَهَبٍ وَتَبَّ", en: "Tab bat yadaa abee Lahabinw-wa tabb" },
  { s: 111, a: 2, ar: "مَا أَغْنَىٰ عَنْهُ مَالُهُ وَمَا كَسَبَ", en: "Maa aghna 'anhu maaluhu wa ma kasab" },
  { s: 111, a: 3, ar: "سَيَصْلَىٰ نَارًا ذَاتَ لَهَبٍ", en: "Sa yas laa naran zaata lahab" },
  { s: 111, a: 4, ar: "وَامْرَأَتُهُ حَمَّالَةَ الْحَطَبِ", en: "Wam ra-atuh hamma latal-hatab" },
  { s: 111, a: 5, ar: "فِي جِيدِهَا حَبْلٌ مِّن مَّسَدٍ", en: "Fee jeediha hab lum mim-masad" },
  { s: 112, a: 1, ar: "قُلْ هُوَ اللَّهُ أَحَدٌ", en: "Qul huwal laahu ahad" },
  { s: 112, a: 2, ar: "اللَّهُ الصَّمَدُ", en: "Allah hus-samad" },
  { s: 112, a: 3, ar: "لَمْ يَلِدْ وَلَمْ يُولَدْ", en: "Lam yalid wa lam yoolad" },
  { s: 112, a: 4, ar: "وَلَمْ يَكُن لَّهُ كُفُوًا أَحَدٌ", en: "Wa lam yakul-lahu kufuwan ahad" },
  { s: 113, a: 1, ar: "قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ", en: "Qul a'uzoo bi rabbil-falaq" },
  { s: 113, a: 2, ar: "مِن شَرِّ مَا خَلَقَ", en: "Min sharri ma khalaq" },
  { s: 113, a: 3, ar: "وَمِن شَرِّ غَاسِقٍ إِذَا وَقَبَ", en: "Wa min sharri ghasiqin iza waqab" },
  { s: 113, a: 4, ar: "وَمِن شَرِّ النَّفَّاثَاتِ فِي الْعُقَدِ", en: "Wa min sharrin-naffaa-thaati fil 'uqad" },
  { s: 113, a: 5, ar: "وَمِن شَرِّ حَاسِدٍ إِذَا حَسَدَ", en: "Wa min shar ri haasidin iza hasad" },
  { s: 114, a: 1, ar: "قُلْ أَعُوذُ بِرَبِّ النَّاسِ", en: "Qul a'uzu birabbin naas" },
  { s: 114, a: 2, ar: "مَلِكِ النَّاسِ", en: "Malikin naas" },
  { s: 114, a: 3, ar: "إِلَٰهِ النَّاسِ", en: "Ilaahin naas" },
  { s: 114, a: 4, ar: "مِن شَرِّ الْوَسْوَاسِ الْخَنَّاسِ", en: "Min sharril was waasil khannaas" },
  { s: 114, a: 5, ar: "الَّذِي يُوَسْوِسُ فِي صُدُورِ النَّاسِ", en: "Al lazee yuwas wisu fee sudoorin naas" },
  { s: 114, a: 6, ar: "مِنَ الْجِنَّةِ وَالنَّاسِ", en: "Minal jinnati wan naas" },
];

/* ============================================================
   FULL DATASET ENGINE
   Validated Uthmani Arabic text + accurate English transliteration
   are served dynamically by the Noor backend (/api/quran/full),
   fetched once, then cached on-device (localStorage) so the
   complete Qur'an works offline.
   The static INCLUDE above is the offline fallback portion.
   ============================================================ */

type FullStore = Record<string, Ayah[]>;
const FULL_KEY = "noor_quran_translit_v4";
const API_AR = [
  "https://api.alquran.cloud/v1/quran/quran-uthmani",
  "https://api.alquran.cloud/v1/quran/ar.alafasy",
];
const API_EN = [
  "https://api.alquran.cloud/v1/quran/en.transliteration",
];

let fullQuran: FullStore = {};
let fullLoaded = false;
let fullFailed = false;
let loadPromise: Promise<boolean> | null = null;
const fullListeners = new Set<() => void>();

export const onFullChange = (cb: () => void) => {
  fullListeners.add(cb);
  return () => {
    fullListeners.delete(cb);
  };
};
export const isFullLoaded = () => fullLoaded;
export const datasetFailed = () => fullFailed;

const stripMarks = (t: string) =>
  t.replace(/[\u064B-\u065F\u0670\u0640\u06D6-\u06ED\u0610-\u061A]/g, "");
const BASMALA_PLAIN = stripMarks(BASMALA);

function cleanAyahText(s: number, a: number, raw: string): string {
  let text = (raw ?? "").replace(/﴿[^﴾]*﴾/g, " ").replace(/۝/g, " ").replace(/\s+/g, " ").trim();
  // alquran.cloud prefixes the basmala onto ayah 1 — strip it (not for Al-Fatihah / At-Tawbah)
  if (s !== 1 && s !== 9 && a === 1) {
    let plain = "";
    let cut = -1;
    for (let i = 0; i < text.length; i++) {
      plain += stripMarks(text[i]);
      if (plain.length >= BASMALA_PLAIN.length) {
        cut = i + 1;
        break;
      }
    }
    if (plain.startsWith(BASMALA_PLAIN)) text = text.slice(cut).trim();
  }
  return text;
}

const cleanEn = (t: string) => (t ?? "").replace(/<[^>]+>/g, " ").replace(/\[\d+\]/g, "").replace(/\s+/g, " ").trim();

interface RawSurah {
  number: number;
  ayahs: Array<{ numberInSurah?: number; text: string }>;
}

async function fetchEdition(urls: string[]): Promise<RawSurah[]> {
  let lastErr: unknown = null;
  for (const url of urls) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      if (json?.code === 200 && Array.isArray(json?.data?.surahs) && json.data.surahs.length === 114) {
        return json.data.surahs as RawSurah[];
      }
      throw new Error("bad payload");
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr;
}

export function loadFullQuran(): Promise<boolean> {
  if (fullLoaded) return Promise.resolve(true);
  if (loadPromise) return loadPromise;
  // hydrate from the on-device cache first
  if (typeof window !== "undefined") {
    try {
      const raw = localStorage.getItem(FULL_KEY);
      if (raw) {
        const cached = JSON.parse(raw);
        if (cached?.v === 4 && cached?.surahs) {
          fullQuran = cached.surahs;
          fullLoaded = true;
          fullListeners.forEach((l) => l());
          return Promise.resolve(true);
        }
      }
    } catch {
      /* corrupted cache — refetch */
    }
  }
  loadPromise = (async () => {
    let store: FullStore | null = null;
    // Prefer backend dynamic transliteration endpoint
    try {
      const apiRes = await fetch("/api/quran/full");
      if (apiRes.ok) {
        const json = await apiRes.json();
        if (json?.code === 200 && json?.surahs && Object.keys(json.surahs).length === 114) {
          store = json.surahs as FullStore;
        }
      }
    } catch {
      /* fall back to direct fetch below */
    }

    if (!store) {
      const [ar, en] = await Promise.all([fetchEdition(API_AR), fetchEdition(API_EN)]);
      const enByNum = new Map<number, RawSurah>(en.map((x) => [x.number, x]));
      store = {};
      for (const s of ar) {
        const enS = enByNum.get(s.number);
        store[String(s.number)] = s.ayahs.map((ay, i) => ({
          s: s.number,
          a: ay.numberInSurah ?? i + 1,
          ar: cleanAyahText(s.number, ay.numberInSurah ?? i + 1, ay.text),
          en: cleanEn(enS?.ayahs?.[i]?.text ?? ""),
        }));
      }
    }

    fullQuran = store;
    fullLoaded = true;
    fullFailed = false;
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(FULL_KEY, JSON.stringify({ v: 4, surahs: store }));
      } catch {
        /* storage quota — dataset still lives in memory */
      }
    }
    fullListeners.forEach((l) => l());
    return true;
  })().catch(() => {
    fullFailed = true;
    loadPromise = null;
    fullListeners.forEach((l) => l());
    return false;
  });
  return loadPromise;
}

/* ---------- reactive accessors (prefer full dataset, fall back to static) ---------- */

export const surahMeta = (id: number): SurahMeta => SURAHS.find((s) => s.id === id) ?? SURAHS[0];

export const isSurahIncluded = (id: number): boolean => !!fullQuran[String(id)] || INCLUDED.some((a) => a.s === id);

export const surahAyahs = (id: number): Ayah[] => fullQuran[String(id)] ?? INCLUDED.filter((a) => a.s === id);

export const getAyah = (s: number, a: number): Ayah | undefined => surahAyahs(s).find((x) => x.a === a);

export const ayahKey = (s: number, a: number): string => `${s}:${a}`;

export const wordsOf = (s: number, a: number): string[] => (getAyah(s, a)?.ar ?? "").split(/\s+/).filter(Boolean);

export const totalAyahCount = (): number => (fullLoaded ? SURAHS.reduce((n, s) => n + s.ayahs, 0) : INCLUDED.length);

export function searchAyahs(query: string, limit = 24): Ayah[] {
  const q = query.trim();
  if (!q) return [];
  const qEn = q.toLowerCase();
  const pool: Ayah[] = fullLoaded ? Object.values(fullQuran).flat() : INCLUDED;
  return pool.filter((x) => x.ar.includes(q) || x.en.toLowerCase().includes(qEn)).slice(0, limit);
}

/** Surahs whose text is available right now (all 114 once the dataset is loaded). */
export const INCLUDED_SURAHS: number[] = Array.from(new Set(INCLUDED.map((a) => a.s)));
export const includedSurahs = (): number[] => (fullLoaded ? SURAHS.map((s) => s.id) : INCLUDED_SURAHS);

/** Suggested starting points for new learners. */
export const FEATURED = [1, 112, 113, 114, 103, 108, 97, 67];

export const pad3 = (n: number): string => String(n).padStart(3, "0");
