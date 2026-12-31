import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import FeedbackFab from './FeedbackFab';
import QuickGuideModal from './QuickGuideModal';
import ShareHadithModal from './ShareHadithModal';
import MilestonesModal from './MilestonesModal';
import AppGuideModal from './AppGuideModal'; // wrapupGuide_v1 // all6Updates_v1
import TimelineExportModal, { TimelineExportData } from './TimelineExportModal';
import ScholarNotebookModal, { BookmarkEntry, normalizeBookmarks } from './ScholarNotebookModal';
import ReaderLogModal, { ReaderLogEntry } from './ReaderLogModal';
import SplitReviewModal, { SplitLogEntry, SplitOverride, fingerprintSanad } from './SplitReviewModal';
import NarratorAnalyticsModal, { NarratorAnalyticsRow, NarratorBucketKey } from './NarratorAnalyticsModal';
import {
  ActivityIndicator,
  Dimensions,
  Animated,
  FlatList,
  Image,
  PanResponder,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  Modal,
  Alert,
  AppState,
  BackHandler,
  Easing,
  InputAccessoryView,
  Keyboard,
  Platform,
} from 'react-native';
import { SQLiteProvider, useSQLiteContext } from 'expo-sqlite';
import { Ionicons } from '@expo/vector-icons';
import introStory from './assets/data/intro_story.json';
import methodologyCards from './assets/data/methodology_cards.json';

const METHOD_IMAGES = [
  require('./assets/images/method_1_isnad.jpg'),
  require('./assets/images/method_2_jarh.jpg'),
  require('./assets/images/method_3_meaning.jpg'),
  require('./assets/images/method_4_tarajim.jpg'),
  require('./assets/images/method_5_muttafaq.jpg'),
  require('./assets/images/method_6_muallaqat.jpg'),
];

const STORY_IMG_HEIGHT = Math.round((Dimensions.get('window').width - 42) * (9 / 16));

const STORY_IMAGES = [
  require('./assets/images/story/Bukhari_intro_01.jpeg'),
  require('./assets/images/story/Bukhari_intro_02.jpeg'),
  require('./assets/images/story/Bukhari_intro_03.jpeg'),
  require('./assets/images/story/Bukhari_intro_04.jpeg'),
  require('./assets/images/story/Bukhari_intro_05.jpeg'),
  require('./assets/images/story/Bukhari_intro_06.jpeg'),
  require('./assets/images/story/Bukhari_intro_07.jpeg'),
];




type Hadith = {
  id: number;
  id_in_book: number;
  chapter_id: number;
  chapter_ar?: string;
  chapter_en?: string;
  sanad_ar: string;
  matn_ar: string;
  arabic_full: string;
  english_narrator: string;
  english_text: string;
};

type Narrator = {
  id: number;
  name_ar: string;
  name_en: string;
  grade: string;
  badge: 'both' | 'bukhari_only' | 'critiqued';
  hadith_count?: number;
  birth_hijri?: string;
  death_hijri?: string;
  places_of_stay?: string;
  birth_year_ah?: number | null;
  death_year_ah?: number | null;
  full_name_ar?: string | null;
  kunyah_ar?: string | null;
  laqab_ar?: string | null;
  tabaqa_ar?: string | null;
  living_city_ar?: string | null;
  death_city_ar?: string | null;
  ibn_hajar_rank_ar?: string | null;
  dhahabi_rank_ar?: string | null;
};

type JarhEntry = {
  id: number;
  scholar_ar: string;
  verdict_ar: string;
  source_book?: string | null;
};

type TimelinePeer = {
  id: number;
  name_ar: string;
  role: 'teacher' | 'student';
  birth_year_ah: number | null;
  death_year_ah: number | null;
  shared_hadiths: number;
  teachers?: string;
  students?: string;
};

type ChainNode = {
  id: number;
  position: number;
  raw_name_ar: string;
  path_index?: number;
  narrator_id: number | null;
  name_ar: string | null;
  name_en: string | null;
  grade: string | null;
  badge: 'both' | 'bukhari_only' | 'critiqued' | null;
  birth_year_ah?: number | null;
  death_year_ah?: number | null;
};

type NarratorHadith = {
  id: number;
  id_in_book: number;
  matn_ar: string;
  english_text: string;
  chapter_id: number;
  chapter_ar: string;
  chapter_en: string;
};


type BookChapter = {
  id: number;
  arabic: string;
  english: string;
  hadith_count: number;
  min_id: number;
  max_id: number;
};

type BookHadith = {
  id: number;
  id_in_book: number;
  matn_ar: string;
  english_text: string;
};

type ScholarlyNote = {
  note_ar: string;
  note_en: string;
  context_ar: string;
  context_en: string;
};

const rtlText = (text?: string | null) => (text ? `\u200F${text}\u200F` : '');

const GEN_AR: Record<string, string> = {
  '1': 'الجيل الأول',
  '2': 'الجيل الثاني',
  '3': 'الجيل الثالث',
  '4': 'الجيل الرابع',
  '5': 'الجيل الخامس',
  '6': 'الجيل السادس',
  '7': 'الجيل السابع',
  '8': 'الجيل الثامن',
  '9': 'الجيل التاسع',
  '10': 'الجيل العاشر',
  '11': 'الجيل الحادي عشر',
  '12': 'الجيل الثاني عشر',
};

const formatGrade = (grade?: string | null, isAr?: boolean) => {
  if (!grade) return '';
  if (!isAr) return grade;
  if (/bukhari narrator|verified ref/i.test(grade)) {
    return 'راوٍ في صحيح البخاري (مرجع موثّق)';
  }
  let role = '';
  if (/comp\./i.test(grade)) role = 'صحابي';
  else if (/taba/i.test(grade)) role = 'تابع تابعي';
  else if (/follower|tabi/i.test(grade)) role = 'تابعي';
  else if (/3rd century/i.test(grade)) role = 'القرن الثالث الهجري';
  // Match bracketed generation first so '3rd Century AH [10th generation]' doesn't match '3rd'
  const genMatch =
    grade.match(/\[\s*(\d+)(?:st|nd|rd|th)\s+generation\s*\]/i) ||
    grade.match(/(\d+)(?:st|nd|rd|th)\s+generation/i);
  const gen = genMatch && GEN_AR[genMatch[1]] ? GEN_AR[genMatch[1]] : '';
  let madhhab = '';
  if (/hanbali/i.test(grade)) madhhab = 'حنبلي';
  else if (/maliki/i.test(grade)) madhhab = 'مالكي';
  else if (/hanafi/i.test(grade)) madhhab = 'حنفي';
  else if (/shafi/i.test(grade)) madhhab = 'شافعي';
  const parts = [role ? `(${role})` : '', gen, madhhab ? `(${madhhab})` : ''].filter(Boolean);
  return parts.length > 0 ? parts.join(' ') : 'راوٍ في صحيح البخاري';
};


const PLACES_AR: Record<string, string> = {
  'madinah': 'المدينة المنورة', 'medina': 'المدينة المنورة', 'al-madinah': 'المدينة المنورة',
  'makkah': 'مكة المكرمة', 'mecca': 'مكة المكرمة', 'al-makkah': 'مكة المكرمة',
  'baghdad': 'بغداد', 'kufa': 'الكوفة', 'kufah': 'الكوفة', 'al-kufa': 'الكوفة',
  'basra': 'البصرة', 'basrah': 'البصرة', 'al-basra': 'البصرة',
  'damascus': 'دمشق', 'sham': 'الشام', 'al-sham': 'الشام', 'syria': 'الشام',
  'egypt': 'مصر', 'misr': 'مصر', 'fustat': 'الفسطاط', 'alexandria': 'الإسكندرية',
  'bukhara': 'بخارى', 'samarqand': 'سمرقند', 'samarkand': 'سمرقند', 'khartank': 'خرتنك',
  'khurasan': 'خراسان', 'khorasan': 'خراسان', 'nishapur': 'نيسابور', 'naysabur': 'نيسابور',
  'marw': 'مرو', 'merv': 'مرو', 'balkh': 'بلخ', 'herat': 'هراة',
  'wasit': 'واسط', 'hims': 'حمص', 'homs': 'حمص', 'aleppo': 'حلب',
  'yemen': 'اليمن', 'sanaa': 'صنعاء', "sana'a": 'صنعاء', 'aden': 'عدن',
  'hijaz': 'الحجاز', 'iraq': 'العراق', 'persia': 'فارس', 'fars': 'فارس',
  'rayy': 'الري', 'al-rayy': 'الري', 'isfahan': 'أصفهان', 'isbahan': 'أصفهان',
  'hamadhan': 'همذان', 'qazwin': 'قزوين', 'shiraz': 'شيراز', 'jurjan': 'جرجان',
  'taif': 'الطائف', "ta'if": 'الطائف', 'al-taif': 'الطائف',
  'jerusalem': 'القدس', 'bayt al-maqdis': 'بيت المقدس', 'palestine': 'فلسطين',
  'ramla': 'الرملة', 'asqalan': 'عسقلان', 'gaza': 'غزة', 'jordan': 'الأردن',
  'harran': 'حران', 'mosul': 'الموصل', 'mawsil': 'الموصل', 'jazirah': 'الجزيرة',
  'raqqa': 'الرقة', 'tarsus': 'طرسوس', 'antioch': 'أنطاكية', 'yamamah': 'اليمامة',
  'bahrain': 'البحرين', 'oman': 'عُمان', 'tabuk': 'تبوك', 'khaybar': 'خيبر',
  'badr': 'بدر', 'uhud': 'أحد', 'qayrawan': 'القيروان', 'andalus': 'الأندلس',
  'abbadan': 'عبادان', 'ahwaz': 'الأهواز', 'kerman': 'كرمان', 'sijistan': 'سجستان',
  'tabaristan': 'طبرستان', 'tus': 'طوس', 'nasaf': 'نسف', 'tirmidh': 'ترمذ',
  'farghana': 'فرغانة', 'shash': 'الشاش', 'merv al-rudh': 'مرو الروذ',
  'na': 'غير معروف', 'n/a': 'غير معروف', 'unknown': 'غير معروف',
};

const formatHijri = (text?: string | null, isAr?: boolean) => {
  if (!text) return '—';
  if (!isAr) return text;
  let out = text
    .replace(/\bAH\b/gi, 'هـ')
    .replace(/\bBH\b/gi, 'ق.هـ')
    .replace(/\bBefore Hijra\b/gi, 'قبل الهجرة')
    .replace(/\bc\.\s*/gi, 'نحو ')
    .replace(/\bUnknown\b/gi, 'غير معروف')
    .replace(/\bN\/A\b/gi, 'غير معروف')
    .replace(/\bYears\b/gi, 'عاماً')
    .replace(/\bYear\b/gi, 'عام')
    .replace(/\bLegacy\b/gi, 'الإرث')
    .replace(/\bToday\b/gi, 'اليوم')
    .replace(/\bPresent\b/gi, 'الحاضر')
    .replace(/\bForever\b/gi, 'إلى اليوم')
    .replace(/\bDeath\b/gi, 'الوفاة')
    .replace(/\bBirth\b/gi, 'الميلاد')
    .replace(/\bJourney\b/gi, 'الرحلة')
    .replace(/\bTravels\b/gi, 'الرحلات')
    .replace(/\bMethod\b/gi, 'المنهج')
    .replace(/\bCompilation\b/gi, 'التصنيف')
    .replace(/\bFinal\b/gi, 'الختام')
    .replace(/\bCenturies\b/gi, 'قرون')
    .replace(/\bCentury\b/gi, 'قرن')
    .replace(/\band\b/gi, 'و')
    .replace(/\bto\b/gi, 'إلى');
  for (const [en, ar] of Object.entries(PLACES_AR)) {
    if (en.length >= 4) {
      out = out.replace(new RegExp(`\\b${en.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'gi'), ar);
    }
  }
  return out;
};


const EXTRA_PLACES_AR: Record<string, string> = {
  medina: 'المدينة المنورة',
  medinah: 'المدينة المنورة',
  madina: 'المدينة المنورة',
  makkah: 'مكة المكرمة',
  mecca: 'مكة المكرمة',
  basra: 'البصرة',
  kufa: 'الكوفة',
  kufah: 'الكوفة',
  hijaz: 'الحجاز',
  baghdad: 'بغداد',
  hamadan: 'همذان',
  wasit: 'واسط',
  syria: 'الشام',
  damascus: 'دمشق',
  egypt: 'مصر',
  ray: 'الري',
  "ray'": 'الري',
  hims: 'حمص',
  merv: 'مرو',
  nisapur: 'نيسابور',
  hiran: 'حران',
  bulkh: 'بلخ',
  abyssinia: 'الحبشة',
  yamama: 'اليمامة',
  asbahan: 'أصبهان',
  yemen: 'اليمن',
  jazira: 'الجزيرة',
  alexandria: 'الإسكندرية',
  khurasan: 'خراسان',
  "sana'": 'صنعاء',
  sana: 'صنعاء',
  iraq: 'العراق',
  "nisa'": 'نسا',
  nisa: 'نسا',
  bukhara: 'بخارى',
  rabathah: 'الربذة',
  sarat: 'السراة',
  africa: 'إفريقية',
  "ta'if": 'الطائف',
  taif: 'الطائف',
  ramla: 'الرملة',
  tirmidh: 'ترمذ',
  khuwarzam: 'خوارزم',
  raqqa: 'الرقة',
  musal: 'الموصل',
  kirman: 'كرمان',
  bakhalan: 'بغلان',
  qaysariyya: 'قيسارية',
  bahrain: 'البحرين',
};
const formatPlaces = (text?: string | null, isAr?: boolean) => {
  if (!text) return '';
  if (!isAr) return text;
  const skipTokens = new Set(['na', 'n/a', 'unknown', 'none', '-', '—']);
  return text
    .split(/[,،;/]+/)
    .map((part) => {
      const clean = part.trim();
      if (!clean) return '';
      const low = clean.toLowerCase();
      if (skipTokens.has(low)) return '';
      const key = low.replace(/^al-/, '').replace(/^the\s+/, '');
      const mapped =
        EXTRA_PLACES_AR[low] ||
        EXTRA_PLACES_AR[key] ||
        PLACES_AR[low] ||
        PLACES_AR[key];
      if (mapped) return mapped;
      const converted = formatHijri(clean, true);
      // Never leak raw English place tokens into Arabic UI
      return /[A-Za-z]/.test(converted) ? '' : converted;
    })
    .filter(Boolean)
    .join('، ');
};

const badgeIcon = (badge?: string | null) => {
  if (badge === 'both') return '🟢';
  if (badge === 'critiqued') return '🟡';
  if (badge === 'bukhari_only') return '🔵';
  return '⚪';
};

const BADGE_INFO = [
  {
    key: 'both' as const,
    icon: '🟢',
    title_ar: 'البخاري ومسلم',
    title_en: 'Bukhari & Muslim',
    desc_ar: 'رواة اتفق الإمامان البخاري ومسلم على التخريج لهم في صحيحيهما.',
    desc_en: 'Narrators agreed upon and included by both Imam al-Bukhari and Imam Muslim.',
  },
  {
    key: 'bukhari_only' as const,
    icon: '🔵',
    title_ar: 'البخاري فقط',
    title_en: 'Bukhari Only',
    desc_ar: 'رواة انفرد الإمام البخاري بالتخريج لهم وفق شروطه الدقيقة.',
    desc_en: 'Narrators included by Imam al-Bukhari under his strict criteria (not in Muslim).',
  },
  {
    key: 'critiqued' as const,
    icon: '🟡',
    title_ar: 'ملاحظات نقدية',
    title_en: 'Scholarly Notes',
    desc_ar: 'رواة ذُكر فيهم كلام نقدي، وبيّن العلماء وجه تخريج البخاري لهم (في المتابعات أو عن شيوخ معينين).',
    desc_en: 'Narrators with documented scholarly discussion, with context on why al-Bukhari cited them.',
  },
];

function MainApp() {
  const db = useSQLiteContext();
  const lang = 'ar' as const;
  const [tab, setTab] = useState<'story' | 'today' | 'books' | 'narrators'>('story');
  const [hideSplashForever, setHideSplashForever] = useState<boolean>(false);
  const [showSplash, setShowSplash] = useState<boolean>(false);
  const [splashChecked, setSplashChecked] = useState<boolean>(false);
  const [splashSettled, setSplashSettled] = useState<boolean>(false);
  const splashFinalOpacity = useRef(new Animated.Value(0)).current;
  const SPLASH_PREF_KEY = '@bukhari_splash_seen_once_v2';
  const STORY_DONE_KEY = '@bukhari_story_done_v1';
  const RANDOM_SEEN_KEY = '@bukhari_random_seen_v1';
  const STREAK_KEY = '@bukhari_streak_v1';
  const SHARE_COUNT_KEY = '@bukhari_share_count_v1';
  const memorySplashPref = React.useRef<boolean>(false);
  const readSplashPref = async (): Promise<boolean> => {
    try {
      const mod = await import('@react-native-async-storage/async-storage');
      const val = await mod.default.getItem(SPLASH_PREF_KEY);
      return val === '1';
    } catch {
      return memorySplashPref.current;
    }
  };
  const writeSplashPref = async (hide: boolean): Promise<void> => {
    memorySplashPref.current = hide;
    try {
      const mod = await import('@react-native-async-storage/async-storage');
      await mod.default.setItem(SPLASH_PREF_KEY, hide ? '1' : '0');
    } catch {
      // Fallback kept in memory for this session
    }
  };
  const markStoryOnboardingDone = async (): Promise<void> => {
    try {
      const mod = await import('@react-native-async-storage/async-storage');
      await mod.default.setItem(STORY_DONE_KEY, '1');
    } catch {}
  };
  const [showMilestones, setShowMilestones] = useState<boolean>(false);
  const [showFeedback, setShowFeedback] = useState(false);
  const [showAppGuide, setShowAppGuide] = useState<boolean>(false);
  const [randomSeenIds, setRandomSeenIds] = useState<number[]>([]);
  const randomSeenSetRef = useRef<Set<number>>(new Set());
  const [hadithSource, setHadithSource] = useState<'sequential' | 'random'>('sequential');
  const [seqHadithId, setSeqHadithId] = useState<number>(1);
  const seqHadithIdRef = useRef<number>(1);
  const [shareCount, setShareCount] = useState<number>(0);
  const [streakDays, setStreakDays] = useState<number>(0);
  const [bestStreak, setBestStreak] = useState<number>(0);
  const [chapterHadithMap, setChapterHadithMap] = useState<Record<number, number[]>>({});
  const [narratorFromHadith, setNarratorFromHadith] = useState<boolean>(false);
  const [genGroupFilter, setGenGroupFilter] = useState<'all' | 'comp' | 'tabiin' | 'taba' | 'third' | 'ref'>('all');
  const [narrStats, setNarrStats] = useState<{
    totalDb: number;
    activeTotal: number;
    comp: number;
    tabiin: number;
    taba: number;
    third: number;
    refOnly: number;
    both: number;
    bukhariOnly: number;
    critiqued: number;
  } | null>(null);
  const swipeStartX = React.useRef<number>(0);
  const splashDismissedRef = React.useRef<boolean>(false);
  const splashPostLoadTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(() => {
    let active = true;
    readSplashPref().then(async (seen) => {
      if (!active) return;
      if (!seen) {
        // First launch (or right after full reset): play splash ONCE, then suppress future opens
        setHideSplashForever(true);
        await writeSplashPref(true);
        setShowSplash(true);
      } else {
        setHideSplashForever(true);
      }
      setSplashChecked(true);
    });
    return () => {
      active = false;
    };
  }, []);

  const TAB_ORDER: Array<'story' | 'today' | 'books' | 'narrators'> = [
    'story',
    'today',
    'books',
    'narrators',
  ];

  const handleSwipeEnd = (_endX: number) => {
    // Cross-section tab swiping disabled; keep swiping scoped to each section.
  };
  const [storyMode, setStoryMode] = useState<'bio' | 'method'>('bio');
  const [methodIndex, setMethodIndex] = useState(0);

  // Story state
  const [cardIndex, setCardIndex] = useState(0);
  const storyFade = useRef(new Animated.Value(1)).current;
  const storySlide = useRef(new Animated.Value(0)).current;
  const methodFade = useRef(new Animated.Value(1)).current;
  const methodSlide = useRef(new Animated.Value(0)).current;

  const [showSettings, setShowSettings] = useState<boolean>(false);
  const [fontSizeKey, setFontSizeKey] = useState<'sm' | 'md' | 'lg'>('md');
  const fontScaleMap = { sm: 18, md: 21, lg: 25 } as const;

  const PROGRESS_KEY = '@bukhari_reading_progress_v1';
  const BOOKMARKS_KEY = '@bukhari_bookmarks_v1';
  const [bookmarks, setBookmarks] = useState<BookmarkEntry[]>([]);
  const [notebookEditTarget, setNotebookEditTarget] = useState<number | null>(null);
  const [showBookmarksModal, setShowBookmarksModal] = useState<boolean>(false);
  const [showReaderLog, setShowReaderLog] = useState<boolean>(false);
  const [showSplitReview, setShowSplitReview] = useState<boolean>(false);
  const [showNarratorAnalytics, setShowNarratorAnalytics] = useState<boolean>(false);
  const [narratorAnalyticsRows, setNarratorAnalyticsRows] = useState<NarratorAnalyticsRow[]>([]);
  const [countBucket, setCountBucket] = useState<NarratorBucketKey>('all');
  const [readerLog, setReaderLog] = useState<ReaderLogEntry[]>([]);
  const [splitOverrides, setSplitOverrides] = useState<Record<number, SplitOverride>>({});
  const [splitLog, setSplitLog] = useState<SplitLogEntry[]>([]);
  const READER_LOG_KEY = '@bukhari_reader_log_v1';
  const SPLIT_OVERRIDES_KEY = '@bukhari_split_overrides_v1';
  const SPLIT_LOG_KEY = '@bukhari_split_log_v1';

  useEffect(() => {
    (async () => {
      try {
        const mod = await import('@react-native-async-storage/async-storage');
        const [rawLog, rawOv, rawSplitLog] = await Promise.all([
          mod.default.getItem(READER_LOG_KEY),
          mod.default.getItem(SPLIT_OVERRIDES_KEY),
          mod.default.getItem(SPLIT_LOG_KEY),
        ]);
        if (rawLog) {
          const parsed = JSON.parse(rawLog);
          if (Array.isArray(parsed)) setReaderLog(parsed);
        }
        if (rawOv) {
          const parsed = JSON.parse(rawOv);
          if (parsed && typeof parsed === 'object') setSplitOverrides(parsed);
        }
        if (rawSplitLog) {
          const parsed = JSON.parse(rawSplitLog);
          if (Array.isArray(parsed)) setSplitLog(parsed);
        }
      } catch {}
    })();
  }, []);

  const recordReaderLog = (entry: Omit<ReaderLogEntry, 'ts'>) => {
    setReaderLog((prev) => {
      const now = Date.now();
      let next: ReaderLogEntry[];
      if (prev.length > 0 && prev[0].type === entry.type && prev[0].id === entry.id) {
        next = [{ ...prev[0], label: entry.label || prev[0].label, ts: now }, ...prev.slice(1)];
      } else {
        next = [{ ...entry, ts: now }, ...prev].slice(0, 200);
      }
      import('@react-native-async-storage/async-storage')
        .then((mod) => mod.default.setItem(READER_LOG_KEY, JSON.stringify(next)))
        .catch(() => {});
      return next;
    });
  };

  const clearReaderLog = async () => {
    setReaderLog([]);
    try {
      const mod = await import('@react-native-async-storage/async-storage');
      await mod.default.removeItem(READER_LOG_KEY);
    } catch {}
  };

  const saveSplitOverride = async (override: SplitOverride, logEntry: SplitLogEntry) => {
    const nextOv = { ...splitOverrides, [override.hadithId]: override };
    const nextLog = [logEntry, ...splitLog].slice(0, 200);
    setSplitOverrides(nextOv);
    setSplitLog(nextLog);
    try {
      const mod = await import('@react-native-async-storage/async-storage');
      await Promise.all([
        mod.default.setItem(SPLIT_OVERRIDES_KEY, JSON.stringify(nextOv)),
        mod.default.setItem(SPLIT_LOG_KEY, JSON.stringify(nextLog)),
      ]);
    } catch {}
  };

  const revertSplitOverride = async (targetHadithId: number) => {
    const nextOv = { ...splitOverrides };
    delete nextOv[targetHadithId];
    const nextLog = splitLog.map((e) =>
      e.hadithId === targetHadithId ? { ...e, reverted: true } : e
    );
    setSplitOverrides(nextOv);
    setSplitLog(nextLog);
    try {
      const mod = await import('@react-native-async-storage/async-storage');
      await Promise.all([
        mod.default.setItem(SPLIT_OVERRIDES_KEY, JSON.stringify(nextOv)),
        mod.default.setItem(SPLIT_LOG_KEY, JSON.stringify(nextLog)),
      ]);
    } catch {}
  };
  const [showShareModal, setShowShareModal] = useState<boolean>(false);
  const [timelineExport, setTimelineExport] = useState<TimelineExportData | null>(null);
  const [showQuickSearchModal, setShowQuickSearchModal] = useState<boolean>(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  const [hadithId, setHadithId] = useState(1);
  useEffect(() => {
    if (!showQuickSearchModal) {
      setKeyboardHeight(0);
      return;
    }
    const showEvt = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvt = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const s1 = Keyboard.addListener(showEvt, (e) => {
      setKeyboardHeight(e.endCoordinates?.height || 0);
    });
    const s2 = Keyboard.addListener(hideEvt, () => {
      setKeyboardHeight(0);
    });
    return () => {
      s1.remove();
      s2.remove();
    };
  }, [showQuickSearchModal]);
  const [quickQuery, setQuickQuery] = useState<string>('');
  const [quickMode, setQuickMode] = useState<'text' | 'number' | 'narrator'>('text');
  const [quickResults, setQuickResults] = useState<{ id_in_book: number; chapter_ar?: string; matn_ar?: string; arabic_full?: string }[]>([]);
  const [quickHasMore, setQuickHasMore] = useState<boolean>(false);
  const [quickOutOfRange, setQuickOutOfRange] = useState<boolean>(false);
  const [quickSearching, setQuickSearching] = useState<boolean>(false);

  useEffect(() => {
    (async () => {
      try {
        const mod = await import('@react-native-async-storage/async-storage');
        const raw = await mod.default.getItem(BOOKMARKS_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) setBookmarks(normalizeBookmarks(parsed));
        }
      } catch {}
    })();
  }, []);

  const isCurrentBookmarked = bookmarks.some((b) => b.id === hadithId);

  const persistBookmarks = async (next: BookmarkEntry[]) => {
    setBookmarks(next);
    try {
      const mod = await import('@react-native-async-storage/async-storage');
      await mod.default.setItem(BOOKMARKS_KEY, JSON.stringify(next));
    } catch {}
  };

  const saveBookmarkEntry = async (entry: BookmarkEntry) => {
    const idx = bookmarks.findIndex((b) => b.id === entry.id);
    const next =
      idx >= 0
        ? bookmarks.map((b) => (b.id === entry.id ? entry : b))
        : [entry, ...bookmarks];
    await persistBookmarks(next);
  };

  const removeBookmark = async (idToRemove: number) => {
    const next = bookmarks.filter((b) => b.id !== idToRemove);
    await persistBookmarks(next);
  };

  const toggleBookmark = async () => {
    if (!hadith) return;
    const existing = bookmarks.find((b) => b.id === hadith.id_in_book);
    if (existing) {
      const hasMeta =
        Boolean((existing.note || '').trim()) ||
        Boolean(existing.tags && existing.tags.length > 0);
      if (hasMeta) {
        Alert.alert(
          isAr ? `حديث #${existing.id} مرتبط بملاحظة` : `Hadith #${existing.id} has a note`,
          isAr
            ? 'هل تريد فتح الدفتر لتعديل ملاحظتك أم حذف الحديث مع ملاحظته؟'
            : 'Open the notebook to edit your note, or remove the bookmark and its note?',
          [
            { text: isAr ? 'إلغاء' : 'Cancel', style: 'cancel' },
            {
              text: isAr ? 'فتح الدفتر' : 'Open Note',
              onPress: () => {
                setNotebookEditTarget(existing.id);
                setShowBookmarksModal(true);
              },
            },
            {
              text: isAr ? 'حذف' : 'Delete',
              style: 'destructive',
              onPress: () => removeBookmark(existing.id),
            },
          ]
        );
        return;
      }
      await removeBookmark(existing.id);
      return;
    }
    const now = Date.now();
    await saveBookmarkEntry({
      id: hadith.id_in_book,
      chapter: (isAr ? hadith.chapter_ar : hadith.chapter_en) || hadith.chapter_ar || '',
      snippet: (
        isAr ? hadith.matn_ar || hadith.arabic_full : hadith.english_text || hadith.matn_ar
      ).slice(0, 140),
      note: '',
      tags: [],
      savedAt: now,
      updatedAt: now,
    });
  };

  const normalizeDigits = (str: string) =>
    str
      .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
      .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
      .trim();

  const normalizeArabic = (str: string) =>
    str
      .replace(/[\u064B-\u065F\u0670\u0640\u06D6-\u06ED]/g, '')
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ؤ/g, 'و')
      .replace(/ئ/g, 'ي')
      .replace(/ى/g, 'ي')
      .replace(/ة/g, 'ه')
      .toLowerCase();

  const searchIndexCache = (globalThis as any).__bukhariSearchIndex as
    | Array<{ id_in_book: number; chapter_ar?: string; matn_ar?: string; arabic_full?: string; matnNorm: string; fullNorm: string }>
    | undefined;

  const openNarratorSearchHandoff = (rawQuery?: string) => {
    const q = (rawQuery ?? quickQuery).trim();
    Keyboard.dismiss();
    setShowQuickSearchModal(false);
    setNarratorView('all');
    setNarratorFromHadith(false);
    setSearch(q);
    setTab('narrators');
  };

  const runQuickSearch = async (text: string, modeOverride?: 'text' | 'number' | 'narrator') => {
    const mode = modeOverride ?? quickMode;
    setQuickQuery(text);
    setQuickOutOfRange(false);
    setQuickHasMore(false);
    const cleaned = normalizeDigits(text);
    if (mode === 'narrator') {
      setQuickResults([]);
      setQuickSearching(false);
      return;
    }
    if (!db || cleaned.length < 1) {
      setQuickResults([]);
      return;
    }
    if (mode === 'number' || /^\d+$/.test(cleaned)) {
      if (!/^\d+$/.test(cleaned)) {
        setQuickResults([]);
        return;
      }
      const num = parseInt(cleaned, 10);
      if (num >= 1 && num <= maxHadithId) {
        setQuickSearching(true);
        try {
          const exact = await db.getAllAsync<{ id_in_book: number; chapter_ar?: string; matn_ar?: string; arabic_full?: string }>(
            `SELECT h.id_in_book, c.arabic AS chapter_ar, h.matn_ar, h.arabic_full
             FROM hadiths h
             LEFT JOIN chapters c ON c.id = h.chapter_id
             WHERE h.id_in_book = ?
             LIMIT 1`,
            [num]
          );
          setQuickResults(exact || []);
        } catch {
          setQuickResults([]);
        }
        setQuickSearching(false);
      } else {
        setQuickResults([]);
        setQuickOutOfRange(true);
      }
      return;
    }
    if (cleaned.length < 2) {
      setQuickResults([]);
      return;
    }
    setQuickSearching(true);
    try {
      let index = searchIndexCache || (globalThis as any).__bukhariSearchIndex;
      if (!index || (index.length > 0 && typeof index[0].matnNorm !== 'string')) {
        const allRows = await db.getAllAsync<{ id_in_book: number; chapter_ar?: string; matn_ar?: string; arabic_full?: string }>(
          `SELECT h.id_in_book, c.arabic AS chapter_ar, h.matn_ar, h.arabic_full
           FROM hadiths h
           LEFT JOIN chapters c ON c.id = h.chapter_id`
        );
        index = (allRows || []).map((r) => ({
          ...r,
          matnNorm: normalizeArabic(`${r.matn_ar || ''} ${r.chapter_ar || ''}`),
          fullNorm: normalizeArabic(`${r.arabic_full || ''} ${r.chapter_ar || ''}`),
        }));
        (globalThis as any).__bukhariSearchIndex = index;
      }
      const tokens = normalizeArabic(cleaned).split(/\s+/).filter(Boolean);
      const matnHits: Array<{ id_in_book: number; chapter_ar?: string; matn_ar?: string; arabic_full?: string }> = [];
      const sanadHits: Array<{ id_in_book: number; chapter_ar?: string; matn_ar?: string; arabic_full?: string }> = [];
      let totalHits = 0;
      for (let i = 0; i < index.length; i++) {
        const row = index[i];
        if (tokens.every((t) => row.matnNorm.includes(t))) {
          totalHits += 1;
          if (matnHits.length < 30) matnHits.push(row);
        } else if (tokens.every((t) => row.fullNorm.includes(t))) {
          totalHits += 1;
          if (matnHits.length + sanadHits.length < 30) sanadHits.push(row);
        }
      }
      setQuickResults([...matnHits, ...sanadHits].slice(0, 30));
      setQuickHasMore(totalHits > 30);
    } catch {
      setQuickResults([]);
      setQuickHasMore(false);
    }
    setQuickSearching(false);
  };

  const handleQuickSubmit = () => {
    if (quickMode === 'narrator') {
      openNarratorSearchHandoff();
      return;
    }
    const cleaned = normalizeDigits(quickQuery);
    if (/^\d+$/.test(cleaned)) {
      const num = parseInt(cleaned, 10);
      if (num >= 1 && num <= maxHadithId) {
        Keyboard.dismiss();
        setHadithSource('sequential');
        setSeqHadithId(num);
        setHadithId(num);
        setShowQuickSearchModal(false);
        setSelectedBook(null);
        setTab('today');
        return;
      }
      setQuickOutOfRange(true);
      return;
    }
    Keyboard.dismiss();
  };

  const [readIds, setReadIds] = useState<number[]>([]);
  const [totalSeconds, setTotalSeconds] = useState<number>(0);
  const [progressLoaded, setProgressLoaded] = useState<boolean>(false);
  const totalSecondsRef = useRef<number>(0);
  const readIdsRef = useRef<number[]>([]);
  const hadithIdRef = useRef<number>(1);
  const isAppActiveRef = useRef<boolean>(true);

  useEffect(() => {
    totalSecondsRef.current = totalSeconds;
  }, [totalSeconds]);

  useEffect(() => {
    readIdsRef.current = readIds;
  }, [readIds]);

  useEffect(() => {
    hadithIdRef.current = hadithId;
  }, [hadithId]);

  useEffect(() => {
    randomSeenSetRef.current = new Set(randomSeenIds);
  }, [randomSeenIds]);

  useEffect(() => {
    seqHadithIdRef.current = seqHadithId;
  }, [seqHadithId]);

  const refreshShareCount = async () => {
    try {
      const mod = await import('@react-native-async-storage/async-storage');
      const raw = await mod.default.getItem(SHARE_COUNT_KEY);
      const n = parseInt(raw || '0', 10);
      if (!isNaN(n) && n >= 0) setShareCount(n);
    } catch {}
  };

  const todayDateStr = () => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  const recordStreakDay = async () => {
    try {
      const mod = await import('@react-native-async-storage/async-storage');
      const today = todayDateStr();
      const raw = await mod.default.getItem(STREAK_KEY);
      let prev = { lastDate: '', current: 0, best: 0 };
      if (raw) {
        const p = JSON.parse(raw);
        prev = {
          lastDate: typeof p.lastDate === 'string' ? p.lastDate : '',
          current: typeof p.current === 'number' ? p.current : 0,
          best: typeof p.best === 'number' ? p.best : 0,
        };
      }
      if (prev.lastDate === today) {
        setStreakDays(prev.current);
        setBestStreak(prev.best);
        return;
      }
      const yest = new Date();
      yest.setDate(yest.getDate() - 1);
      const yestStr = `${yest.getFullYear()}-${String(yest.getMonth() + 1).padStart(2, '0')}-${String(yest.getDate()).padStart(2, '0')}`;
      const nextCur = prev.lastDate === yestStr ? prev.current + 1 : 1;
      const nextBest = Math.max(prev.best, nextCur);
      setStreakDays(nextCur);
      setBestStreak(nextBest);
      await mod.default.setItem(
        STREAK_KEY,
        JSON.stringify({ lastDate: today, current: nextCur, best: nextBest })
      );
    } catch {}
  };

  const saveProgressNow = async (
    nextLastId?: number,
    nextReadIds?: number[],
    nextSeconds?: number
  ) => {
    try {
      const mod = await import('@react-native-async-storage/async-storage');
      const payload = {
        lastHadithId: nextLastId ?? seqHadithIdRef.current ?? hadithIdRef.current,
        readIds: nextReadIds ?? readIdsRef.current,
        totalSeconds: nextSeconds ?? totalSecondsRef.current,
      };
      await mod.default.setItem(PROGRESS_KEY, JSON.stringify(payload));
    } catch {}
  };

  useEffect(() => {
    (async () => {
      try {
        const mod = await import('@react-native-async-storage/async-storage');
        const raw = await mod.default.getItem(PROGRESS_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (typeof parsed.lastHadithId === 'number' && parsed.lastHadithId >= 1) {
            setHadithId(parsed.lastHadithId);
            setSeqHadithId(parsed.lastHadithId);
            seqHadithIdRef.current = parsed.lastHadithId;
          }
          if (Array.isArray(parsed.readIds)) setReadIds(parsed.readIds);
          if (typeof parsed.totalSeconds === 'number') setTotalSeconds(parsed.totalSeconds);
        }
        const savedFont = await mod.default.getItem('@bukhari_font_size_v1');
        if (savedFont === 'sm' || savedFont === 'md' || savedFont === 'lg') {
          setFontSizeKey(savedFont);
        }
        const rRaw = await mod.default.getItem(RANDOM_SEEN_KEY);
        if (rRaw) {
          const arr = JSON.parse(rRaw);
          if (Array.isArray(arr)) {
            const clean = arr.filter((x: any) => typeof x === 'number' && x >= 1);
            setRandomSeenIds(clean);
            randomSeenSetRef.current = new Set(clean);
          }
        }
        const stRaw = await mod.default.getItem(STREAK_KEY);
        if (stRaw) {
          const p = JSON.parse(stRaw);
          const cur = typeof p.current === 'number' ? p.current : 0;
          const best = typeof p.best === 'number' ? p.best : 0;
          setStreakDays(cur);
          setBestStreak(best);
        }
        await refreshShareCount();
      } catch {}
      setProgressLoaded(true);
    })();
  }, []);

  useEffect(() => {
    if (!showShareModal) {
      refreshShareCount();
    }
  }, [showShareModal]);

  useEffect(() => {
    if (showMilestones) {
      refreshShareCount();
    }
  }, [showMilestones]);

  useEffect(() => {
    // Load chapter->hadith map for completed-book milestones + live narrator overview counts
    (async () => {
      try {
        const chRows = await db.getAllAsync<{ chapter_id: number; id_in_book: number }>(
          'SELECT chapter_id, id_in_book FROM hadiths ORDER BY chapter_id ASC, id_in_book ASC'
        );
        const cmap: Record<number, number[]> = {};
        for (const r of chRows) {
          if (!cmap[r.chapter_id]) cmap[r.chapter_id] = [];
          cmap[r.chapter_id].push(r.id_in_book);
        }
        setChapterHadithMap(cmap);
      } catch {}
      try {
        const totalRow = await db.getFirstAsync<{ cnt: number }>('SELECT COUNT(*) as cnt FROM narrators');
        const activeRow = await db.getFirstAsync<{ cnt: number }>(
          'SELECT COUNT(DISTINCT narrator_id) as cnt FROM hadith_narrators'
        );
        const grpRows = await db.getAllAsync<{ grp: string; cnt: number }>(
          `SELECT
             CASE
               WHEN n.id >= 900000 THEN 'ref'
               WHEN n.grade LIKE 'Comp.%' THEN 'comp'
               WHEN n.grade LIKE '%Taba'' Tabi''%' THEN 'taba'
               WHEN n.grade LIKE '%Tabi''%' THEN 'tabiin'
               WHEN n.grade LIKE '3rd Century%' THEN 'third'
               ELSE 'ref'
             END AS grp,
             COUNT(DISTINCT n.id) AS cnt
           FROM narrators n
           JOIN hadith_narrators hn ON hn.narrator_id = n.id
           GROUP BY grp`
        );
        const badgeRows = await db.getAllAsync<{ badge: string; cnt: number }>(
          `SELECT n.badge, COUNT(DISTINCT n.id) AS cnt
           FROM narrators n
           JOIN hadith_narrators hn ON hn.narrator_id = n.id
           GROUP BY n.badge`
        );
        const g: Record<string, number> = {};
        for (const r of grpRows) g[r.grp] = r.cnt;
        const b: Record<string, number> = {};
        for (const r of badgeRows) b[r.badge] = r.cnt;
        setNarrStats({
          totalDb: totalRow?.cnt || 0,
          activeTotal: activeRow?.cnt || 0,
          comp: g.comp || 0,
          tabiin: g.tabiin || 0,
          taba: g.taba || 0,
          third: g.third || 0,
          refOnly: g.ref || 0,
          both: b.both || 0,
          bukhariOnly: b.bukhari_only || 0,
          critiqued: b.critiqued || 0,
        });
      } catch {}
    })();
  }, []);

  const booksCompleted = useMemo(() => {
    const readSet = new Set(readIds);
    let done = 0;
    for (const key of Object.keys(chapterHadithMap)) {
      const list = chapterHadithMap[Number(key)];
      if (list && list.length > 0 && list.every((id) => readSet.has(id))) {
        done += 1;
      }
    }
    return done;
  }, [readIds, chapterHadithMap]);

  const noteCount = useMemo(
    () =>
      bookmarks.filter((b: any) => String(b?.note ?? b?.memo ?? '').trim().length > 0).length,
    [bookmarks]
  );

  const openRandomHadith = async () => {
    const limit = Math.max(1, maxHadithId || 7277);
    const seen = randomSeenSetRef.current;
    if (seen.size >= limit) {
      Alert.alert(
        'ما شاء الله',
        `لقد استعرضت جميع الأحاديث العشوائية (${limit}/${limit}) دون تكرار. يمكنك إعادة الضبط من الإعدادات للبدء من جديد.`
      );
      return;
    }
    let picked = 1;
    if (seen.size < limit * 0.75) {
      let tries = 0;
      do {
        picked = Math.floor(Math.random() * limit) + 1;
        tries += 1;
      } while (seen.has(picked) && tries < 100);
      if (seen.has(picked)) {
        const pool: number[] = [];
        for (let i = 1; i <= limit; i++) if (!seen.has(i)) pool.push(i);
        picked = pool[Math.floor(Math.random() * pool.length)];
      }
    } else {
      const pool: number[] = [];
      for (let i = 1; i <= limit; i++) if (!seen.has(i)) pool.push(i);
      picked = pool[Math.floor(Math.random() * pool.length)];
    }
    const nextSeen = [...seen, picked];
    randomSeenSetRef.current = new Set(nextSeen);
    setRandomSeenIds(nextSeen);
    try {
      const mod = await import('@react-native-async-storage/async-storage');
      await mod.default.setItem(RANDOM_SEEN_KEY, JSON.stringify(nextSeen));
    } catch {}
    setSelectedNarrator(null);
    setShowBadgeGuide(false);
    setSelectedBook(null);
    setHadithSource('random');
    setHadithId(picked);
    setTab('today');
  };

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      const active = state === 'active';
      if (!active && isAppActiveRef.current) {
        saveProgressNow();
      }
      isAppActiveRef.current = active;
    });
    const tick = setInterval(() => {
      if (isAppActiveRef.current) {
        setTotalSeconds((s) => {
          const next = s + 1;
          if (next % 15 === 0) saveProgressNow(undefined, undefined, next);
          return next;
        });
      }
    }, 1000);
    return () => {
      sub.remove();
      clearInterval(tick);
      saveProgressNow();
    };
  }, []);

  useEffect(() => {
    if (!progressLoaded || tab !== 'today' || !hadithId) return;
    if (hadithSource === 'sequential') {
      setSeqHadithId(hadithId);
      seqHadithIdRef.current = hadithId;
      saveProgressNow(hadithId);
    }
    const dwell = setTimeout(() => {
      recordStreakDay();
      setReadIds((prev) => {
        if (prev.includes(hadithId)) return prev;
        const next = [...prev, hadithId];
        saveProgressNow(seqHadithIdRef.current, next);
        return next;
      });
    }, 3000);
    return () => clearTimeout(dwell);
  }, [tab, hadithId, progressLoaded, hadithSource]);

  const updateFontSize = async (next: 'sm' | 'md' | 'lg') => {
    setFontSizeKey(next);
    try {
      const mod = await import('@react-native-async-storage/async-storage');
      await mod.default.setItem('@bukhari_font_size_v1', next);
    } catch {}
  };

  const confirmResetProgress = () => {
    Alert.alert(
      'إعادة ضبط الإعدادات والإحصائيات',
      'سيتم مسح سجل القراءة والأحاديث العشوائية والأوسمة والتتابع وإعادة الخط والمظهر وإظهار شاشة البداية وسيرة الإمام من جديد (مع الحفاظ على ملاحظات الدفتر). هل تريد المتابعة؟',
      [
        { text: 'إلغاء', style: 'cancel' },
        {
          text: 'إعادة الضبط',
          style: 'destructive',
          onPress: async () => {
            setShowSettings(false);
            setShowMilestones(false);
            setReadIds([]);
            setTotalSeconds(0);
            setHadithId(1);
            setSeqHadithId(1);
            seqHadithIdRef.current = 1;
            setHadithSource('sequential');
            setRandomSeenIds([]);
            randomSeenSetRef.current = new Set();
            setShareCount(0);
            setStreakDays(0);
            setBestStreak(0);
            setFontSizeKey('md');
            setThemeMode('dark');
            setStoryMode('bio');
            setCardIndex(0);
            setMethodIndex(0);
            setTab('story');
            setSelectedNarrator(null);
            setSelectedBook(null);
            setHideSplashForever(true);
            try {
              const mod = await import('@react-native-async-storage/async-storage');
              await mod.default.multiRemove([
                PROGRESS_KEY,
                RANDOM_SEEN_KEY,
                STREAK_KEY,
                SHARE_COUNT_KEY,
                STORY_DONE_KEY,
                '@bukhari_font_size_v1',
                '@bukhari_theme_mode_v1',
              ]);
              await mod.default.setItem(SPLASH_PREF_KEY, '1');
            } catch {}
            await saveProgressNow(1, [], 0);
            splashDismissedRef.current = false;
            splashFinalOpacity.setValue(0);
            setSplashSettled(false);
            setShowSplash(true);
          },
        },
      ]
    );
  };

  const formatDurationAr = (secs: number) => {
    const hrs = Math.floor(secs / 3600);
    const mins = Math.floor((secs % 3600) / 60);
    const rem = secs % 60;
    if (hrs > 0) return `${hrs} س ${mins} د`;
    if (mins > 0) return `${mins} د ${rem} ث`;
    return `${rem} ث`;
  };

  useEffect(() => {
    methodFade.setValue(0.45);
    methodSlide.setValue(18);
    Animated.parallel([
      Animated.timing(methodFade, {
        toValue: 1,
        duration: 280,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(methodSlide, {
        toValue: 0,
        duration: 280,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [methodIndex]);

  useEffect(() => {
    storyFade.setValue(0.45);
    storySlide.setValue(18);
    Animated.parallel([
      Animated.timing(storyFade, {
        toValue: 1,
        duration: 280,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(storySlide, {
        toValue: 0,
        duration: 280,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [cardIndex]);

  // Books & Chapters Index state
  const [books, setBooks] = useState<BookChapter[]>([]);
  const [bookSearch, setBookSearch] = useState('');
  const [selectedBook, setSelectedBook] = useState<BookChapter | null>(null);
  const [bookHadiths, setBookHadiths] = useState<BookHadith[]>([]);


  // Daily Hadith state
  const [hadith, setHadith] = useState<Hadith | null>(null);
  const [maxHadithId, setMaxHadithId] = useState(7277);
  const [showSanad, setShowSanad] = useState(true);

  // Narrators tab state
  const [narratorView, setNarratorView] = useState<'chain' | 'all'>('chain');
  const [chainNodes, setChainNodes] = useState<ChainNode[]>([]);
  const [narrators, setNarrators] = useState<Narrator[]>([]);
  const [badgeFilter, setBadgeFilter] = useState<string>('all');
  const [search, setSearch] = useState('');

  // Color Coding Guide & Explorer state
  const [showBadgeGuide, setShowBadgeGuide] = useState(false);
  const [guideBadge, setGuideBadge] = useState<'both' | 'bukhari_only' | 'critiqued'>('both');
  const [guideNarrators, setGuideNarrators] = useState<Narrator[]>([]);
  const [badgeCounts, setBadgeCounts] = useState<Record<string, number>>({});

  // Selected Narrator Biography & Hadiths state
  const [selectedNarrator, setSelectedNarrator] = useState<Narrator | null>(null);
  const [narratorTab, setNarratorTab] = useState<'overview' | 'deep'>('overview');
  const [themeMode, setThemeMode] = useState<'dark' | 'light'>('dark');
  const isDark = themeMode === 'dark';
  styles = useMemo(() => createStyles(isDark), [isDark]);

  React.useEffect(() => {
    (async () => {
      try {
        const mod = await import('@react-native-async-storage/async-storage');
        const saved = await mod.default.getItem('@bukhari_theme_mode_v1');
        if (saved === 'light' || saved === 'dark') setThemeMode(saved);
      } catch {}
    })();
  }, []);

  const toggleThemeMode = async () => {
    const next: 'dark' | 'light' = isDark ? 'light' : 'dark';
    setThemeMode(next);
    try {
      const mod = await import('@react-native-async-storage/async-storage');
      await mod.default.setItem('@bukhari_theme_mode_v1', next);
    } catch {}
  };
  const palette = isDark ? { bg:'#0E1218', surface:'#161C26', surfaceAlt:'#1E2633', border:'#2B3546', text:'#F3F4F6', muted:'#9CA3AF', timelineBox:'#FAF8F5', timelineBorder:'#E5DFD5', jarhCard:'#1B2230', jarhScholar:'#FDBA74', jarhVerdict:'#E5E7EB', rankBg:'#132A1C', rankBorder:'#265336', rankText:'#86EFAC' } : { bg:'#F7F5F0', surface:'#FFFFFF', surfaceAlt:'#EFECE6', border:'#DDD6C9', text:'#111827', muted:'#4B5563', timelineBox:'#FFFFFF', timelineBorder:'#DDD6C9', jarhCard:'#FAF8F5', jarhScholar:'#7C2D12', jarhVerdict:'#1F2937', rankBg:'#E8F5E9', rankBorder:'#C8E6C9', rankText:'#1B5E20' };
  const [narratorJarh, setNarratorJarh] = useState<JarhEntry[]>([]);
  const [timelinePeers, setTimelinePeers] = useState<TimelinePeer[]>([]);

  const fmtHijri = (yr?: number | null) => {
    if (yr === null || yr === undefined) return '—';
    return yr < 0 ? `${Math.abs(yr)} ق.هـ` : `${yr} هـ`;
  };
  const [narratorNote, setNarratorNote] = useState<ScholarlyNote | null>(null);
  const [narratorHadiths, setNarratorHadiths] = useState<NarratorHadith[]>([]);
  const [hadithGroupMode, setHadithGroupMode] = useState<'all' | 'topic'>('all');
  const [selectedTopicId, setSelectedTopicId] = useState<number | null>(null);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const onBackPress = () => {
      if (showSplash) { setShowSplash(false); return true; }
      if (showQuickSearchModal) { Keyboard.dismiss(); setShowQuickSearchModal(false); return true; }
      if (showSettings) { setShowSettings(false); return true; }
      if (showBookmarksModal) { setShowBookmarksModal(false); setNotebookEditTarget(null); return true; }
      if (showReaderLog) { setShowReaderLog(false); return true; }
      if (showSplitReview) { setShowSplitReview(false); return true; }
      if (showNarratorAnalytics) { setShowNarratorAnalytics(false); return true; }
      if (showShareModal) { setShowShareModal(false); return true; }
      if (timelineExport) { setTimelineExport(null); return true; }
      if (showMilestones) { setShowMilestones(false); return true; }
      if (showAppGuide) { setShowAppGuide(false); return true; }
      if (tab === 'narrators') {
        if (selectedNarrator) {
          if (hadithGroupMode === 'topic' && selectedTopicId !== null) {
            setSelectedTopicId(null);
          } else {
            setSelectedNarrator(null);
          }
          return true;
        }
        if (showBadgeGuide) { setShowBadgeGuide(false); return true; }
        if (narratorFromHadith || narratorView === 'chain') {
          setTab('today');
          return true;
        }
        setTab('story');
        return true;
      }
      if (tab === 'books') {
        if (selectedBook) { setSelectedBook(null); return true; }
        setTab('story');
        return true;
      }
      if (tab === 'today') {
        setTab('story');
        return true;
      }
      return false;
    };
    const sub = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => sub.remove();
  }, [
    tab,
    selectedNarrator,
    hadithGroupMode,
    selectedTopicId,
    showBadgeGuide,
    narratorFromHadith,
    narratorView,
    selectedBook,
    showSplash,
    showQuickSearchModal,
    showSettings,
    showBookmarksModal,
    showReaderLog,
    showSplitReview,
    showNarratorAnalytics,
    showShareModal,
    timelineExport,
    showMilestones,
    showAppGuide,
  ]);

  const isAr = true;
  const currentCard = introStory[cardIndex];
  const isFirstStory = cardIndex === 0;
  const isLastStory = cardIndex === introStory.length - 1;

  const goHome = () => {
    setSelectedNarrator(null);
    setShowBadgeGuide(false);
    setSelectedTopicId(null);
    setSelectedBook(null);
    setTab('today');
  };

  const storyPanResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gesture) =>
          Math.abs(gesture.dx) > 15 && Math.abs(gesture.dx) > Math.abs(gesture.dy),
        onPanResponderRelease: (_, gesture) => {
          if (Math.abs(gesture.dx) < 40) return;
          const swipedRight = gesture.dx > 0;
          const goNext = isAr ? swipedRight : !swipedRight;
          if (goNext) {
            if (cardIndex < introStory.length - 1) {
              setCardIndex((i) => i + 1);
            } else {
              setStoryMode('method');
              setMethodIndex(0);
              markStoryOnboardingDone();
            }
          }
          if (!goNext && cardIndex > 0) setCardIndex((i) => i - 1);
        },
      }),
    [isAr, cardIndex]
  );

  const methodPanResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gesture) =>
          Math.abs(gesture.dx) > 15 && Math.abs(gesture.dx) > Math.abs(gesture.dy),
        onPanResponderRelease: (_, gesture) => {
          if (Math.abs(gesture.dx) < 40) return;
          const swipedRight = gesture.dx > 0;
          const goNext = isAr ? swipedRight : !swipedRight;
          if (goNext && methodIndex < methodologyCards.length - 1) setMethodIndex((i) => i + 1);
          if (!goNext && methodIndex > 0) setMethodIndex((i) => i - 1);
        },
      }),
    [isAr, methodIndex]
  );

  const hadithPanResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gesture) =>
          Math.abs(gesture.dx) > 18 && Math.abs(gesture.dx) > Math.abs(gesture.dy),
        onPanResponderRelease: (_, gesture) => {
          if (Math.abs(gesture.dx) < 45) return;
          const swipedRight = gesture.dx > 0;
          const goNext = isAr ? swipedRight : !swipedRight;
          if (goNext && hadithId < maxHadithId) {
            setHadithId((id) => id + 1);
          }
          if (!goNext && hadithId > 1) {
            setHadithId((id) => Math.max(1, id - 1));
          }
        },
      }),
    [isAr, hadithId, maxHadithId]
  );

  const narratorPanResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gesture) =>
          Math.abs(gesture.dx) > 18 && Math.abs(gesture.dx) > Math.abs(gesture.dy),
        onPanResponderRelease: (_, gesture) => {
          if (Math.abs(gesture.dx) < 45) return;
          const swipedRight = gesture.dx > 0;
          const goDeep = isAr ? swipedRight : !swipedRight;
          if (goDeep && narratorTab === 'overview') setNarratorTab('deep');
          if (!goDeep && narratorTab === 'deep') setNarratorTab('overview');
        },
      }),
    [isAr, narratorTab]
  );

  useEffect(() => {
    db.getFirstAsync<{ maxId: number }>('SELECT MAX(id_in_book) as maxId FROM hadiths').then(
      (res) => {
        if (res?.maxId) setMaxHadithId(res.maxId);
      }
    );
    db.getAllAsync<{ badge: string; cnt: number }>(
      'SELECT badge, COUNT(*) as cnt FROM narrators GROUP BY badge'
    ).then((rows) => {
      const map: Record<string, number> = {};
      for (const r of rows) map[r.badge] = r.cnt;
      setBadgeCounts(map);
    });
  }, []);

  useEffect(() => {
    loadHadith(hadithId);
  }, [hadithId]);

  useEffect(() => {
    if (tab === 'narrators' && narratorView === 'all' && !selectedNarrator && !showBadgeGuide) {
      loadNarrators();
    }
  }, [tab, narratorView, badgeFilter, genGroupFilter, countBucket, search, selectedNarrator, showBadgeGuide]);

  useEffect(() => {
    if (showBadgeGuide && !selectedNarrator) {
      loadGuideNarrators(guideBadge);
    }
  }, [showBadgeGuide, guideBadge, selectedNarrator]);

  
  useEffect(() => {
    if (tab === 'books' && books.length === 0) {
      db.getAllAsync<BookChapter>(
        `SELECT c.id, c.arabic, c.english,
                COUNT(h.id) as hadith_count,
                MIN(h.id_in_book) as min_id,
                MAX(h.id_in_book) as max_id
         FROM chapters c
         JOIN hadiths h ON h.chapter_id = c.id
         GROUP BY c.id
         ORDER BY c.id ASC`
      ).then(setBooks);
    }
  }, [tab]);

  async function openBook(book: BookChapter) {
    const rows = await db.getAllAsync<BookHadith>(
      `SELECT id, id_in_book, matn_ar
       FROM hadiths
       WHERE chapter_id = ?
       ORDER BY id_in_book ASC`,
      [book.id]
    );
    setSelectedBook(book);
    setBookHadiths(rows);
  }

  const filteredBooks = useMemo(() => {
    const raw = normalizeDigits(bookSearch);
    if (!raw) return books;
    const normQ = normalizeArabic(raw);
    return books.filter(
      (b) =>
        (b.arabic && normalizeArabic(b.arabic).includes(normQ)) ||
        (b.english && b.english.toLowerCase().includes(raw.toLowerCase())) ||
        String(b.id) === raw
    );
  }, [books, bookSearch]);

  async function loadHadith(id: number) {
    const row = await db.getFirstAsync<Hadith>(
      `SELECT h.id, h.id_in_book, h.chapter_id, c.arabic as chapter_ar,
              h.sanad_ar, h.matn_ar, h.arabic_full
       FROM hadiths h
       LEFT JOIN chapters c ON h.chapter_id = c.id
       WHERE h.id_in_book = ? LIMIT 1`,
      [id]
    );
    if (row) {
      setHadith(row);
      recordReaderLog({
        type: 'hadith',
        id: row.id_in_book,
        label: row.chapter_ar || '',
      });
      const chain = await db.getAllAsync<ChainNode>(
        `SELECT hn.id, hn.position, hn.raw_name_ar, hn.narrator_id, hn.path_index,
                n.name_ar, n.grade, n.badge, n.birth_year_ah, n.death_year_ah
         FROM hadith_narrators hn
         LEFT JOIN narrators n ON hn.narrator_id = n.id
         WHERE hn.hadith_id = ?
         ORDER BY hn.path_index ASC, hn.position ASC`,
        [row.id]
      );
      setChainNodes(chain);
    }
  }

  async function loadNarrators() {
    let query = `
      SELECT n.id, n.name_ar, n.grade, n.badge,
             COUNT(DISTINCT hn.hadith_id) as hadith_count
      FROM narrators n
      LEFT JOIN hadith_narrators hn ON n.id = hn.narrator_id
      WHERE 1=1
    `;
    const params: any[] = [];
    if (badgeFilter !== 'all') {
      query += ' AND n.badge = ?';
      params.push(badgeFilter);
    }
    if (genGroupFilter === 'comp') {
      query += " AND n.id < 900000 AND n.grade LIKE 'Comp.%'";
    } else if (genGroupFilter === 'tabiin') {
      query += " AND n.id < 900000 AND n.grade LIKE '%Tabi''%' AND n.grade NOT LIKE '%Taba'' Tabi''%'";
    } else if (genGroupFilter === 'taba') {
      query += " AND n.id < 900000 AND n.grade LIKE '%Taba'' Tabi''%'";
    } else if (genGroupFilter === 'third') {
      query += " AND n.id < 900000 AND n.grade LIKE '3rd Century%'";
    } else if (genGroupFilter === 'ref') {
      query += " AND n.id >= 900000";
    }
    if (search.trim()) {
      query += ' AND (n.name_ar LIKE ? OR n.name_en LIKE ?)';
      params.push(`%${search.trim()}%`, `%${search.trim()}%`);
    }
    const havingClauses: string[] = [];
    if (!search.trim()) havingClauses.push('hadith_count > 0');
    if (countBucket === 'b1') havingClauses.push('hadith_count = 1');
    else if (countBucket === 'b2_5') havingClauses.push('hadith_count BETWEEN 2 AND 5');
    else if (countBucket === 'b6_20') havingClauses.push('hadith_count BETWEEN 6 AND 20');
    else if (countBucket === 'b21_100') havingClauses.push('hadith_count BETWEEN 21 AND 100');
    else if (countBucket === 'b100p') havingClauses.push('hadith_count > 100');
    query += havingClauses.length > 0
      ? ` GROUP BY n.id HAVING ${havingClauses.join(' AND ')} ORDER BY hadith_count DESC`
      : ' GROUP BY n.id ORDER BY hadith_count DESC';
    const rows = await db.getAllAsync<Narrator>(query, params);
    setNarrators(rows);
  }

  async function loadGuideNarrators(badge: 'both' | 'bukhari_only' | 'critiqued') {
    const rows = await db.getAllAsync<Narrator>(
      `SELECT n.id, n.name_ar, n.grade, n.badge,
              COUNT(DISTINCT hn.hadith_id) as hadith_count
       FROM narrators n
       LEFT JOIN hadith_narrators hn ON n.id = hn.narrator_id
       WHERE n.badge = ?
       GROUP BY n.id
       HAVING hadith_count > 0
       ORDER BY hadith_count DESC`,
      [badge]
    );
    setGuideNarrators(rows);
  }

  async function openNarratorProfile(narratorId: number) {
    const bio = await db.getFirstAsync<Narrator>(
      'SELECT id, name_ar, grade, badge, birth_hijri, death_hijri, places_of_stay, teachers, students, birth_year_ah, death_year_ah, full_name_ar, kunyah_ar, laqab_ar, tabaqa_ar, living_city_ar, death_city_ar, ibn_hajar_rank_ar, dhahabi_rank_ar FROM narrators WHERE id = ?',
      [narratorId]
    );
    if (!bio) return;
    recordReaderLog({
      type: 'narrator',
      id: bio.id,
      label: bio.name_ar || bio.name_en || '',
    });

    const note = await db.getFirstAsync<ScholarlyNote>(
      'SELECT note_ar, context_ar FROM scholarly_notes WHERE narrator_id = ? LIMIT 1',
      [narratorId]
    );

    const hRows = await db.getAllAsync<NarratorHadith>(
      `SELECT DISTINCT h.id, h.id_in_book, h.matn_ar,
              h.chapter_id, c.arabic as chapter_ar
       FROM hadith_narrators hn
       JOIN hadiths h ON hn.hadith_id = h.id
       LEFT JOIN chapters c ON h.chapter_id = c.id
       WHERE hn.narrator_id = ?
       ORDER BY h.id_in_book ASC`,
      [narratorId]
    );

    const jarhRows = await db.getAllAsync<JarhEntry>(
      'SELECT id, scholar_ar, verdict_ar, source_book FROM narrator_jarh_tadil WHERE narrator_id = ? ORDER BY id ASC',
      [narratorId]
    );

    const teacherRowsRaw = await db.getAllAsync<TimelinePeer>(
      `SELECT n.id, n.name_ar, 'teacher' as role, n.birth_year_ah, n.death_year_ah, COUNT(DISTINCT hn1.hadith_id) as shared_hadiths
       FROM hadith_narrators hn1
       JOIN hadith_narrators hn2
         ON hn1.hadith_id = hn2.hadith_id
        AND hn1.path_index = hn2.path_index
        AND hn2.position = hn1.position - 1
       JOIN narrators n ON n.id = hn2.narrator_id
       WHERE hn1.narrator_id = ? AND n.id != ? AND (n.death_year_ah IS NOT NULL OR n.birth_year_ah IS NOT NULL)
       GROUP BY n.id
       ORDER BY shared_hadiths DESC
       LIMIT 25`,
      [narratorId, narratorId]
    );

    const studentRowsRaw = await db.getAllAsync<TimelinePeer>(
      `SELECT n.id, n.name_ar, 'student' as role, n.birth_year_ah, n.death_year_ah, COUNT(DISTINCT hn1.hadith_id) as shared_hadiths
       FROM hadith_narrators hn1
       JOIN hadith_narrators hn2
         ON hn1.hadith_id = hn2.hadith_id
        AND hn1.path_index = hn2.path_index
        AND hn2.position = hn1.position + 1
       JOIN narrators n ON n.id = hn2.narrator_id
       WHERE hn1.narrator_id = ? AND n.id != ? AND (n.death_year_ah IS NOT NULL OR n.birth_year_ah IS NOT NULL)
       GROUP BY n.id
       ORDER BY shared_hadiths DESC
       LIMIT 25`,
      [narratorId, narratorId]
    );

    const bStart = bio?.birth_year_ah ?? (bio?.death_year_ah != null ? bio.death_year_ah - 65 : null);
    const bEnd = bio?.death_year_ah ?? (bio?.birth_year_ah != null ? bio.birth_year_ah + 65 : null);

    const isPlausiblePeer = (p: TimelinePeer, role: 'teacher' | 'student') => {
      if (bStart == null || bEnd == null) return true;
      const pStart = p.birth_year_ah ?? (p.death_year_ah != null ? p.death_year_ah - 65 : null);
      const pEnd = p.death_year_ah ?? (p.birth_year_ah != null ? p.birth_year_ah + 65 : null);
      if (pStart == null || pEnd == null) return false;
      const overlap = Math.min(bEnd, pEnd) - Math.max(bStart, pStart);
      if (overlap < 3) return false;
      if (role === 'teacher') {
        // Teacher must not be born more than 20 years after the narrator and must have lived while narrator was at least 3
        return pStart <= bStart + 20 && pEnd >= bStart + 3;
      }
      // Student must not have died before the narrator was 5 and must have been born at least 3 years before narrator died
      return pStart <= bEnd - 3 && pEnd >= bEnd - 25;
    };

    const teacherRows = (teacherRowsRaw || []).filter((p) => isPlausiblePeer(p, 'teacher')).slice(0, 6);
    const studentRows = (studentRowsRaw || []).filter((p) => isPlausiblePeer(p, 'student')).slice(0, 6);

    setNarratorJarh(jarhRows);
    setTimelinePeers([...teacherRows, ...studentRows]);
    setNarratorTab('overview');
    setSelectedNarrator(bio);
    setNarratorNote(note || null);
    setNarratorHadiths(hRows);
    setHadithGroupMode('all');
    setSelectedTopicId(null);
  }

  const topicsForNarrator = useMemo(() => {
    const map = new Map<number, { id: number; ar: string; en: string; count: number }>();
    for (const h of narratorHadiths) {
      const existing = map.get(h.chapter_id);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(h.chapter_id, {
          id: h.chapter_id,
          ar: h.chapter_ar || 'غير مصنف',
          en: h.chapter_en || 'Uncategorized',
          count: 1,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [narratorHadiths]);

  const displayedNarratorHadiths = useMemo(() => {
    if (hadithGroupMode === 'topic' && selectedTopicId !== null) {
      return narratorHadiths.filter((h) => h.chapter_id === selectedTopicId);
    }
    return narratorHadiths;
  }, [narratorHadiths, hadithGroupMode, selectedTopicId]);

  if (!splashChecked) {
    return <View style={{ flex: 1, backgroundColor: isDark ? '#12151C' : '#FAF7F0' }} />;
  }


  return (
    <SafeAreaProvider><SafeAreaView style={styles.container} edges={["top","bottom"]}>
      <Modal visible={showSplash} transparent animationType="none" onRequestClose={() => setShowSplash(false)}>
        <TouchableOpacity
          activeOpacity={1}
          onPress={() => { splashDismissedRef.current = true; if (splashPostLoadTimer.current) clearTimeout(splashPostLoadTimer.current); setShowSplash(false); }}
          style={{ flex: 1, backgroundColor: '#070A0F', justifyContent: 'center', alignItems: 'center', padding: 24 }}
        >
          <View style={{ width: '100%', height: 340, borderRadius: 18, overflow: 'hidden', position: 'relative' }}>
            <Image
              source={require('./assets/splash.gif')}
              style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: 340 }}
              resizeMode="contain"
              onLoadEnd={() => {
                if (splashDismissedRef.current) return;
                if (splashPostLoadTimer.current) clearTimeout(splashPostLoadTimer.current);
                splashPostLoadTimer.current = setTimeout(() => {
                  if (!splashDismissedRef.current) {
                    setSplashSettled(true);
                    Animated.timing(splashFinalOpacity, {
                      toValue: 1,
                      duration: 350,
                      useNativeDriver: true,
                    }).start();
                  }
                }, 2780);
              }}
              onError={() => {
                if (splashDismissedRef.current) return;
                splashDismissedRef.current = true;
                setShowSplash(false);
              }}
            />
            <Animated.Image
              source={require('./assets/splash_final.png')}
              style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: 340, opacity: splashFinalOpacity }}
              resizeMode="contain"
            />
          </View>
          <Text style={{ color: '#FDE68A', fontSize: 16, fontWeight: '700', marginTop: 16, textAlign: 'center', writingDirection: 'rtl' }}>
            {rtlText('يَرْفَعِ اللَّهُ الَّذِينَ آمَنُوا مِنكُمْ وَالَّذِينَ أُوتُوا الْعِلْمَ دَرَجَاتٍ')}
          </Text>
          <Text style={{ color: '#9CA3AF', fontSize: 12, marginTop: 10 }}>
            {rtlText('اضغط للتخطي')}
          </Text>
        
          <View style={{ flexDirection: 'row', gap: 12, marginTop: 18, alignItems: 'center' }}>
            <TouchableOpacity
              onPress={() => { splashDismissedRef.current = true; if (splashPostLoadTimer.current) clearTimeout(splashPostLoadTimer.current); setShowSplash(false); }}
              style={{
                paddingHorizontal: 16,
                paddingVertical: 9,
                borderRadius: 999,
                backgroundColor: 'rgba(255,255,255,0.12)',
                borderWidth: 1,
                borderColor: 'rgba(253,230,138,0.45)',
              }}
            >
              <Text style={{ color: '#FDE68A', fontSize: 13, fontWeight: '700' }}>
                {typeof rtlText === 'function' ? rtlText('تخطي') : 'تخطي'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={async () => {
                setHideSplashForever(true);
                setShowSplash(false);
                await writeSplashPref(true);
              }}
              style={{
                paddingHorizontal: 16,
                paddingVertical: 9,
                borderRadius: 999,
                backgroundColor: 'rgba(15,23,42,0.85)',
                borderWidth: 1,
                borderColor: '#64748B',
              }}
            >
              <Text style={{ color: '#E2E8F0', fontSize: 13, fontWeight: '600' }}>
                {typeof rtlText === 'function' ? rtlText('عدم الإظهار مرة أخرى') : 'عدم الإظهار مرة أخرى'}
              </Text>
            </TouchableOpacity>
          </View>
        
          <View
            style={{
              width: '100%',
              marginTop: 14,
              padding: 14,
              borderRadius: 14,
              backgroundColor: 'rgba(22, 28, 38, 0.92)',
              borderWidth: 1,
              borderColor: splashSettled ? '#FDE68A' : 'rgba(212, 160, 23, 0.35)',
            }}
          >
            <Text style={{ color: '#FDE68A', fontSize: 13, fontWeight: '700', textAlign: 'right', writingDirection: 'rtl' }}>
              {typeof rtlText === 'function' ? rtlText('دليل سريع للتطبيق') : 'دليل سريع للتطبيق'}
            </Text>
            <Text style={{ color: '#E5E7EB', fontSize: 12, marginTop: 6, textAlign: 'right', writingDirection: 'rtl', lineHeight: 20 }}>
              {typeof rtlText === 'function'
                ? rtlText('• اسحب داخل كل قسم للتنقل بين تفاصيله دون تغيير التبويب الرئيسي.\n• اضغط على أي راوٍ لعرض الجرح والتعديل والخط الزمني.\n• بدّل الوضع الليلي/النهاري أو شاشة البداية من الخيارات في أي وقت.')
                : '• اسحب داخل كل قسم للتنقل بين تفاصيله دون تغيير التبويب الرئيسي.\n• اضغط على أي راوٍ لعرض الجرح والتعديل والخط الزمني.\n• بدّل الوضع الليلي/النهاري أو شاشة البداية من الخيارات في أي وقت.'}
            </Text>
            <TouchableOpacity
              onPress={() => {
                splashDismissedRef.current = true;
                if (splashPostLoadTimer.current) clearTimeout(splashPostLoadTimer.current);
                setShowSplash(false);
              }}
              style={{
                marginTop: 12,
                paddingVertical: 12,
                borderRadius: 12,
                backgroundColor: '#D4A017',
                alignItems: 'center',
                shadowColor: '#FDE68A',
                shadowOpacity: splashSettled ? 0.65 : 0.2,
                shadowRadius: 10,
              }}
            >
              <Text style={{ color: '#0E1218', fontSize: 15, fontWeight: '800' }}>
                {typeof rtlText === 'function' ? rtlText('متابعة إلى التطبيق') : 'متابعة إلى التطبيق'}
              </Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Top Bar: Language Toggle on Left, Centered Title, Clear Right Corner */}
      <View style={styles.header}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
          <TouchableOpacity
          style={[styles.themeBtn, { width: 38 }]}
          onPress={toggleThemeMode}
          accessibilityLabel="تبديل الوضع الليلي والنهاري"
        >
          <Text style={styles.themeBtnText}>{isDark ? '☀️' : '🌙'}</Text>
        </TouchableOpacity>
          {/* headerMilestonesBtn_v1 */}
          <TouchableOpacity
            style={[styles.themeBtn, { width: 38 }]}
            onPress={() => setShowMilestones(true)}
            accessibilityLabel={isAr ? 'الإنجازات والأوسمة' : 'Milestones and Badges'}
          >
            <Text style={styles.themeBtnText}>🏆</Text>
          </TouchableOpacity>
          {/* headerAppGuideBtn_v1 */}
          <TouchableOpacity
            style={[styles.themeBtn, { width: 38 }]}
            onPress={() => setShowAppGuide(true)}
            accessibilityLabel={isAr ? 'دليل التطبيق' : 'App Guide'}
          >
            <Text style={[styles.themeBtnText, { fontSize: 16, fontWeight: '800' }]}>
              {isAr ? '؟' : '?'}
            </Text>
          </TouchableOpacity>
          {/* headerFeedbackBtn_v1 */}
          <TouchableOpacity style={[styles.themeBtn, { width: 38 }]} onPress={() => setShowFeedback(true)} accessibilityLabel={isAr ? "شارك رأيك" : "Share Feedback"}>
            <Text style={styles.themeBtnText}>💬</Text>
          </TouchableOpacity>
        </View>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {rtlText('صحيح البخاري')}
        </Text>
        <TouchableOpacity
          style={styles.langBtn}
          onPress={() => setShowSettings(true)}
          accessibilityLabel="الإعدادات"
        >
          <Text style={[styles.langBtnText, { fontSize: 17 }]}>⚙️</Text>
        </TouchableOpacity>
      </View>

      {/* SCREEN 1: INTRO STORY & METHODOLOGY */}
      {tab === 'story' && (
        <View style={{ flex: 1 }}>
          <View style={[styles.storyToggleRow, isAr && styles.rowRtl]}>
            <TouchableOpacity
              style={[styles.storyToggleBtn, storyMode === 'bio' && styles.storyToggleActive]}
              onPress={() => setStoryMode('bio')}
            >
              <Text style={[styles.storyToggleText, storyMode === 'bio' && styles.storyToggleTextActive]}>
                {rtlText('📖 سيرة الإمام')}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.storyToggleBtn, storyMode === 'method' && styles.storyToggleActive]}
              onPress={() => setStoryMode('method')}
            >
              <Text style={[styles.storyToggleText, storyMode === 'method' && styles.storyToggleTextActive]}>
                {isAr ? rtlText('🏛️ علوم الحديث') : '🏛️ Hadith Science'}
              </Text>
            </TouchableOpacity>
          </View>

          {storyMode === 'method' ? (
            <View style={{ flex: 1 }}>
              <ScrollView contentContainerStyle={styles.storyWrap} {...methodPanResponder.panHandlers}>
                <Animated.View style={[styles.storyCard, { opacity: methodFade, transform: [{ translateX: methodSlide }] }]}>
                  <View style={styles.storyImage}>
                    {METHOD_IMAGES.map((img, idx) => (
                      <Image
                        key={idx}
                        source={img}
                        style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: STORY_IMG_HEIGHT, opacity: idx === methodIndex ? 1 : 0 }}
                        resizeMode="cover"
                      />
                    ))}
                  </View>
                  <View style={styles.storyCardBody}>
                    <Text style={styles.hijriTag}>
                      {rtlText(methodologyCards[methodIndex].tag_ar)}
                    </Text>
                    <Text style={[styles.storyTitle, styles.rtl]}>
                      {rtlText(methodologyCards[methodIndex].title_ar)}
                    </Text>
                    <Text style={[styles.storyBody, styles.rtl]}>
                      {rtlText(methodologyCards[methodIndex].body_ar)}
                    </Text>
                    <View style={[styles.slideControls, styles.rowRtl]}>
                      <TouchableOpacity
                        disabled={methodIndex === 0}
                        onPress={() => setMethodIndex((i) => Math.max(0, i - 1))}
                        style={[styles.slideArrowBtn, methodIndex === 0 && styles.slideArrowDisabled]}
                      >
                        <Text style={styles.slideArrowText}>›</Text>
                      </TouchableOpacity>
                      <View style={[styles.slideDots, styles.rowRtl]}>
                        {methodologyCards.map((_, idx) => (
                          <TouchableOpacity
                            key={idx}
                            onPress={() => setMethodIndex(idx)}
                            style={[styles.slideDot, idx === methodIndex && styles.slideDotActive]}
                          />
                        ))}
                      </View>
                      <TouchableOpacity
                        disabled={methodIndex === methodologyCards.length - 1}
                        onPress={() => setMethodIndex((i) => Math.min(methodologyCards.length - 1, i + 1))}
                        style={[styles.slideArrowBtn, methodIndex === methodologyCards.length - 1 && styles.slideArrowDisabled]}
                      >
                        <Text style={styles.slideArrowText}>‹</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </Animated.View>
              </ScrollView>
            </View>
          ) : currentCard ? (
        <View style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={styles.storyWrap}
          {...storyPanResponder.panHandlers}
        >
          <Animated.View style={[styles.storyCard, { opacity: storyFade, transform: [{ translateX: storySlide }] }]}>
            <View style={styles.storyImage}>
              {STORY_IMAGES.map((img, idx) => (
                <Image
                  key={idx}
                  source={img}
                  style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: STORY_IMG_HEIGHT, opacity: idx === cardIndex ? 1 : 0 }}
                  resizeMode="cover"
                  fadeDuration={0}
                />
              ))}
            </View>
            <View style={styles.storyCardBody}>
            <Text style={styles.hijriTag}>
              {isAr ? rtlText(`${formatHijri(currentCard.hijri_year, true)} • ${cardIndex + 1}/${introStory.length}`) : `${currentCard.hijri_year} • ${cardIndex + 1}/${introStory.length}`}
            </Text>
            <Text style={[styles.storyTitle, isAr && styles.rtl]}>
              {isAr ? rtlText(currentCard.title_ar) : currentCard.title_en}
            </Text>
            <Text style={[styles.storyBody, isAr && styles.rtl]}>
              {isAr ? rtlText(currentCard.body_ar) : currentCard.body_en}
            </Text>

            <View style={[styles.slideControls, styles.rowRtl]}>
                <TouchableOpacity
                  disabled={isFirstStory}
                  onPress={() => setCardIndex((i) => Math.max(0, i - 1))}
                  style={[styles.slideArrowBtn, isFirstStory && styles.slideArrowDisabled]}
                >
                  <Text style={styles.slideArrowText}>›</Text>
                </TouchableOpacity>
                <View style={[styles.slideDots, styles.rowRtl]}>
                  {introStory.map((_, idx) => (
                    <TouchableOpacity
                      key={idx}
                      onPress={() => setCardIndex(idx)}
                      style={[styles.slideDot, idx === cardIndex && styles.slideDotActive]}
                    />
                  ))}
                </View>
                <TouchableOpacity
                  onPress={() => {
                    if (isLastStory) {
                      setStoryMode('method');
                      setMethodIndex(0);
                      markStoryOnboardingDone();
                    } else {
                      setCardIndex((i) => Math.min(introStory.length - 1, i + 1));
                    }
                  }}
                  style={[
                    styles.slideArrowBtn,
                    isLastStory && { backgroundColor: isDark ? '#C9A227' : '#9A7214', borderColor: isDark ? '#C9A227' : '#9A7214' },
                  ]}
                >
                  <Text style={[styles.slideArrowText, isLastStory && { color: isDark ? '#12151C' : '#FFFFFF' }]}>‹</Text>
                </TouchableOpacity>
              </View>
            </View>
          </Animated.View>
        </ScrollView>
        </View>
          ) : null}
        
          {/* introResumeBar_v1: Always-visible bottom resume & Books bar on Intro page */}
          <View
            style={{
              paddingHorizontal: 14,
              paddingTop: 9,
              paddingBottom: 10,
              borderTopWidth: 1,
              borderTopColor: isDark ? '#263344' : '#DFD5C0',
              backgroundColor: isDark ? '#161A23' : '#FAF7F0',
              gap: 8,
            }}
          >
            <Text
              numberOfLines={1}
              style={[
                {
                  fontSize: 12,
                  fontWeight: '700',
                  color: isDark ? '#D6DBE5' : '#4A5550',
                  textAlign: isAr ? 'right' : 'left',
                },
                isAr && styles.rtl,
              ]}
            >
              {readIds.length > 0 || hadithId > 1
                ? isAr
                  ? rtlText(`آخر حديث: #${seqHadithId || hadithId} • تقدّمك ${readIds.length}/7277 (\u200E${((Math.min(readIds.length, 7277) / 7277) * 100).toFixed(1)}%\u200E)`)
                  : `Last read: Hadith #${hadithId} • ${readIds.length}/7277 (${((Math.min(readIds.length, 7277) / 7277) * 100).toFixed(1)}%)`
                : isAr
                ? rtlText('ابدأ قراءة صحيح البخاري (7277 حديثاً)')
                : 'Start reading Sahih al-Bukhari (7277 hadiths)'}
            </Text>
            <View style={[{ flexDirection: 'row', gap: 8 }, isAr && styles.rowRtl]}>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => {
                if (storyMode === 'bio' && isLastStory) {
                  setStoryMode('method');
                  setMethodIndex(0);
                  markStoryOnboardingDone();
                } else {
                  setHadithSource('sequential');
                  setHadithId(seqHadithId || hadithId);
                  setTab('today');
                }
              }}
                style={{
                  flex: 1.4,
                  backgroundColor: '#C9A227',
                  borderRadius: 12,
                  paddingVertical: 11,
                  paddingHorizontal: 10,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text
                  numberOfLines={1}
                  style={{ color: '#12151C', fontSize: 13.5, fontWeight: '800' }}
                >
                  {readIds.length > 0 || hadithId > 1
                    ? isAr
                      ? rtlText('متابعة القراءة ←')
                      : 'Continue Reading →'
                    : isAr
                    ? rtlText('ابدأ القراءة الآن ←')
                    : 'Start Reading →'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => {
            setSelectedNarrator(null);
            setShowBadgeGuide(false);
            setSelectedBook(null);
            setTab('books');
          }}
                style={{
                  flex: 1,
                  backgroundColor: isDark ? '#232834' : '#FFFFFF',
                  borderWidth: 1.5,
                  borderColor: '#C9A227',
                  borderRadius: 12,
                  paddingVertical: 11,
                  paddingHorizontal: 10,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text
                  numberOfLines={1}
                  style={{
                    color: isDark ? '#F5F1E6' : '#1C2420',
                    fontSize: 13.5,
                    fontWeight: '800',
                  }}
                >
                  {isAr ? rtlText('📚 الكتب') : '📚 Books'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => setShowMilestones(true)}
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 11,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: isDark ? '#C9A227' : '#9A7214',
                  backgroundColor: isDark ? '#252116' : '#F4EBD2',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text style={{ color: isDark ? '#F4E4BC' : '#6E4E0A', fontSize: 13, fontWeight: '800' }}>
                  {isAr ? '🏆 الأوسمة' : '🏆 Badges'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}

      {/* SCREEN 2: DAILY HADITH (with Sticky Bottom Prev/Next Bar) */}
      {tab === 'today' && hadith && (
        <View style={{ flex: 1 }}>
          {/* Overall Hadith Progress Bar / Random Hadith Mode Header */}
          <View style={styles.overallProgressWrap}>
            {hadithSource === 'random' ? (
              <>
                <View style={[styles.overallProgressTop, styles.rowRtl]}>
                  <Text style={styles.overallProgressLabel}>
                    {rtlText(`🎲 حديث اليوم العشوائي • #${hadithId} (${randomSeenIds.length}/${maxHadithId})`)}
                  </Text>
                  <View style={{ flexDirection: isAr ? 'row-reverse' : 'row', alignItems: 'center', gap: 6 }}>
                    <TouchableOpacity
                      onPress={openRandomHadith}
                      style={{
                        backgroundColor: isDark ? '#292418' : '#EFE5CC',
                        borderWidth: 1,
                        borderColor: isDark ? '#C9A227' : '#9A7214',
                        paddingHorizontal: 10,
                        paddingVertical: 3,
                        borderRadius: 12,
                      }}
                    >
                      <Text style={{ color: isDark ? '#F4E4BC' : '#6E4E0A', fontSize: 11.5, fontWeight: '800' }}>
                        {isAr ? 'حديث آخر ↻' : 'Another ↻'}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => setShowReaderLog(true)}
                      style={{
                        flexDirection: isAr ? 'row-reverse' : 'row',
                        alignItems: 'center',
                        gap: 4,
                        backgroundColor: isDark ? '#292418' : '#EFE5CC',
                        borderWidth: 1,
                        borderColor: isDark ? '#C9A227' : '#9A7214',
                        paddingHorizontal: 9,
                        paddingVertical: 3,
                        borderRadius: 12,
                      }}
                    >
                      <Ionicons name="time-outline" size={13} color={isDark ? '#F4E4BC' : '#6E4E0A'} />
                      <Text style={{ color: isDark ? '#F4E4BC' : '#6E4E0A', fontSize: 11.5, fontWeight: '800' }}>
                        {isAr ? 'السجل' : 'Log'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
                <View style={styles.overallProgressTrack}>
                  <View
                    style={[
                      styles.overallProgressFill,
                      { width: `${Math.max(2, Math.min(100, (randomSeenIds.length / Math.max(1, maxHadithId)) * 100))}%` },
                    ]}
                  />
                </View>
              </>
            ) : (
              <>
                <View style={[styles.overallProgressTop, styles.rowRtl]}>
                  <Text style={styles.overallProgressLabel}>
                    {rtlText(`التقدم العام: حديث ${hadithId} من ${maxHadithId}`)}
                  </Text>
                  <View style={{ flexDirection: isAr ? 'row-reverse' : 'row', alignItems: 'center', gap: 8 }}>
                    <Text style={styles.overallProgressPct}>
                      {((hadithId / Math.max(1, maxHadithId)) * 100).toFixed(1)}%
                    </Text>
                    <TouchableOpacity
                      onPress={() => setShowReaderLog(true)}
                      style={{
                        flexDirection: isAr ? 'row-reverse' : 'row',
                        alignItems: 'center',
                        gap: 4,
                        backgroundColor: isDark ? '#292418' : '#EFE5CC',
                        borderWidth: 1,
                        borderColor: isDark ? '#C9A227' : '#9A7214',
                        paddingHorizontal: 9,
                        paddingVertical: 3,
                        borderRadius: 12,
                      }}
                    >
                      <Ionicons name="time-outline" size={13} color={isDark ? '#F4E4BC' : '#6E4E0A'} />
                      <Text style={{ color: isDark ? '#F4E4BC' : '#6E4E0A', fontSize: 11.5, fontWeight: '800' }}>
                        {isAr ? 'السجل' : 'Log'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
                <View style={styles.overallProgressTrack}>
                  <View
                    style={[
                      styles.overallProgressFill,
                      { width: `${Math.max(2, Math.min(100, (hadithId / Math.max(1, maxHadithId)) * 100))}%` },
                    ]}
                  />
                </View>
              </>
            )}
          </View>

          <ScrollView contentContainerStyle={styles.content} {...hadithPanResponder.panHandlers}>
            <View style={styles.hadithCard}>
              {!!(isAr ? hadith.chapter_ar : hadith.chapter_en) && (
                <View style={styles.chapterBanner}>
                  <Text style={[styles.chapterBannerText, isAr && styles.rtl]}>
                    {isAr ? rtlText(hadith.chapter_ar) : hadith.chapter_en}
                  </Text>
                </View>
              )}
              <Text style={[styles.hadithNum, isAr && styles.rtl]}>
                {isAr ? rtlText(`حديث رقم ${hadith.id_in_book}`) : `Hadith #${hadith.id_in_book}`}
              </Text>

              {/* sanadAboveMatn_v1 */}
              {isAr ? (
                (() => {
                  const candidateOv = splitOverrides[hadith.id_in_book];
                  const activeOv =
                    candidateOv && candidateOv.origFingerprint === fingerprintSanad(hadith.sanad_ar || '')
                      ? candidateOv
                      : undefined;
                  const shownSanad = activeOv ? activeOv.sanad : hadith.sanad_ar;
                  const shownMatn = activeOv ? activeOv.matn : (hadith.matn_ar || hadith.arabic_full);
                  return (
                    <>
                      {!!activeOv && (
                        <View
                          style={{
                            backgroundColor: isDark ? '#292418' : '#F3EAD4',
                            borderColor: isDark ? '#C9A227' : '#9A7214',
                            borderWidth: 1,
                            borderRadius: 8,
                            paddingHorizontal: 10,
                            paddingVertical: 5,
                            marginBottom: 10,
                          }}
                        >
                          <Text style={[styles.rtl, { color: isDark ? '#F4E4BC' : '#6E4E0A', fontSize: 11.5, fontWeight: '700' }]}>
                            {rtlText('عرض محلي لاقتراح الفصل — النص الأصلي محفوظ')}
                          </Text>
                        </View>
                      )}
                      {!!shownSanad && (
                        <View style={{ marginBottom: 14 }}>
                          <TouchableOpacity
                            style={[styles.sanadToggle, { marginTop: 0, marginBottom: showSanad ? 6 : 0 }]}
                            onPress={() => setShowSanad(!showSanad)}
                          >
                            <Text style={styles.sanadToggleText}>
                              {showSanad ? 'السند (سلسلة الرواة) • إخفاء ▲' : 'عرض السند (سلسلة الرواة) ▼'}
                            </Text>
                          </TouchableOpacity>
                          {showSanad && (
                            <>
                              <Text style={[styles.sanadBox, styles.rtl, { marginTop: 0, marginBottom: 10 }]}>
                                {rtlText(shownSanad)}
                              </Text>
                              <View style={{ height: 1, backgroundColor: 'rgba(201, 162, 39, 0.28)' }} />
                            </>
                          )}
                        </View>
                      )}
                      <Text style={[styles.matnAr, styles.rtl, { fontSize: fontScaleMap[fontSizeKey], lineHeight: Math.round(fontScaleMap[fontSizeKey] * 1.7) }]}>
                        {rtlText(shownMatn)}
                      </Text>
                    </>
                  );
                })()
              ) : (
                <>
                  {!!hadith.english_narrator && (
                    <View style={{ marginBottom: 12 }}>
                      <TouchableOpacity
                        style={[styles.sanadToggle, { marginTop: 0, marginBottom: showSanad ? 6 : 0 }]}
                        onPress={() => setShowSanad(!showSanad)}
                      >
                        <Text style={styles.sanadToggleText}>
                          {showSanad ? 'Narrator Chain (Isnad) • Hide ▲' : 'Show Narrator Chain (Isnad) ▼'}
                        </Text>
                      </TouchableOpacity>
                      {showSanad && (
                        <>
                          <Text style={[styles.engNarrator, { marginBottom: 8 }]}>
                            {hadith.english_narrator}
                          </Text>
                          <View style={{ height: 1, backgroundColor: 'rgba(201, 162, 39, 0.28)' }} />
                        </>
                      )}
                    </View>
                  )}
                  <Text style={styles.matnEn}>{hadith.english_text}</Text>
                </>
              )}
            </View>
          </ScrollView>

          {/* Quick Hadith Reading Action Bar */}
          <View style={[styles.readingActionBar, styles.rowRtl]}>
            <TouchableOpacity
              style={[styles.readingActionBtn, isCurrentBookmarked && styles.readingActionBtnActive]}
              onPress={toggleBookmark}
            >
              <Text style={[styles.readingActionText, isCurrentBookmarked && styles.readingActionTextActive]}>
                {isCurrentBookmarked ? '⭐ محفوظ' : '🔖 حفظ'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.readingActionBtn}
              onPress={() => setShowBookmarksModal(true)}
            >
              <Text style={styles.readingActionText}>
                {isAr ? `📚 الدفتر${bookmarks.length > 0 ? ` (${bookmarks.length})` : ''}` : `📚 Notes${bookmarks.length > 0 ? ` (${bookmarks.length})` : ''}`}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.readingActionBtn}
              onPress={() => {
                setSelectedNarrator(null); setNarratorFromHadith(true); setNarratorView('chain'); setTab('narrators');
              }}
            >
              <Text style={styles.readingActionText}>🔗 رواة الحديث</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.readingActionBtn}
              onPress={() => setShowQuickSearchModal(true)}
            >
              <Text style={styles.readingActionText}>🔍 بحث</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.readingActionBtn}
              onPress={() => {
                if (hadith) setShowShareModal(true);
              }}
            >
              <Text style={styles.readingActionText}>{isAr ? '📤 مشاركة' : '📤 Share'}</Text>
            </TouchableOpacity>
          </View>

          {/* Sticky Prev / Next Footer */}
          <View style={[styles.stickyFooter, isAr && styles.rowRtl]}>
            {hadithId > 1 ? (
              <TouchableOpacity
                style={styles.navBtn}
                onPress={() => {
                  setHadithId((id) => Math.max(1, id - 1));
                }}
              >
                <Text style={styles.navBtnText}>{isAr ? 'السابق →' : '← Previous'}</Text>
              </TouchableOpacity>
            ) : (
              <View style={styles.navSpacer} />
            )}

            <Text style={styles.stickyCounter}>
              #{hadithId} / {maxHadithId}
            </Text>

            {hadithId < maxHadithId ? (
              <TouchableOpacity
                style={styles.navBtn}
                onPress={() => {
                  setHadithId((id) => id + 1);
                }}
              >
                <Text style={styles.navBtnText}>
                  {isAr ? '← الحديث التالي' : 'Next Hadith →'}
                </Text>
              </TouchableOpacity>
            ) : (
              <View style={styles.navSpacer} />
            )}
          </View>
        </View>
      )}

      {/* SCREEN 3: NARRATORS */}
      
      {/* SCREEN: BOOKS & CHAPTERS INDEX */}
      {tab === 'books' && (
        <View style={{ flex: 1 }}>
          {selectedBook ? (
            <View style={{ flex: 1 }}>
              <View style={[styles.stickyActionBar, isAr && styles.rowRtl]}>
                <TouchableOpacity style={styles.backBtn} onPress={() => setSelectedBook(null)}>
                  <Text style={styles.backBtnText}>{isAr ? 'الكتب →' : '← Books'}</Text>
                </TouchableOpacity>
                <Text style={styles.stickyTitle} numberOfLines={1}>
                  {isAr ? rtlText(selectedBook.arabic) : selectedBook.english}
                </Text>
                <TouchableOpacity style={styles.homeBtn} onPress={goHome}>
                  <Text style={styles.homeBtnText}>{isAr ? 'الرئيسية' : 'Home'}</Text>
                </TouchableOpacity>
              </View>
              <FlatList
                data={bookHadiths}
                keyExtractor={(item) => String(item.id)}
                contentContainerStyle={{ padding: 16, paddingBottom: 24 }}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={styles.miniHadithCard}
                    onPress={() => {
                      setHadithId(item.id_in_book);
                      setSelectedBook(null);
                      setTab('today');
                    }}
                  >
                    <Text style={[styles.miniHadithNum, isAr && styles.rtl]}>
                      {isAr ? rtlText(`حديث رقم ${item.id_in_book}`) : `Hadith #${item.id_in_book}`}
                    </Text>
                    <Text numberOfLines={3} style={[styles.miniHadithText, isAr && styles.rtl]}>
                      {isAr ? rtlText(item.matn_ar) : item.english_text}
                    </Text>
                  </TouchableOpacity>
                )}
              />
            </View>
          ) : (
            <View style={{ flex: 1, paddingHorizontal: 16, paddingTop: 10 }}>
              <TouchableOpacity
                style={[
                  styles.searchInput,
                  {
                    flexDirection: isAr ? 'row-reverse' : 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    borderWidth: 1,
                    borderColor: '#B45309',
                    gap: 8,
                  },
                ]}
                onPress={() => setShowQuickSearchModal(true)}
              >
                <Text
                  style={[
                    { color: '#B45309', fontWeight: '600', flex: 1 },
                    isAr && { textAlign: 'right', writingDirection: 'rtl' },
                  ]}
                  numberOfLines={1}
                >
                  {isAr ? rtlText('ابحث في الأحاديث أو برقم الحديث...') : 'Search hadiths or jump by number...'}
                </Text>
                <Ionicons name="search-outline" size={18} color="#B45309" />
              </TouchableOpacity>
              <TextInput
                style={[
                  styles.searchInput,
                  {
                    paddingVertical: 8,
                    paddingHorizontal: 10,
                    fontSize: 13.5,
                    backgroundColor: 'transparent',
                    borderColor: isDark ? '#2E3646' : '#E2D9C8',
                    marginBottom: 8,
                    textAlign: isAr ? 'right' : 'left',
                    writingDirection: isAr ? 'rtl' : 'ltr',
                  },
                ]}
                placeholder={isAr ? 'تصفية الكتب...' : 'Filter books...'}
                placeholderTextColor={isDark ? '#8E98AD' : '#78716C'}
                value={bookSearch}
                onChangeText={setBookSearch}
                inputAccessoryViewID={Platform.OS === 'ios' ? 'bukhariMainKbBar' : undefined}
              />
              <FlatList
                data={filteredBooks}
                keyExtractor={(item) => String(item.id)}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{ paddingBottom: 20 }}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={[styles.bookCard, isAr && styles.rowRtl]}
                    onPress={() => { Keyboard.dismiss(); openBook(item); }}
                  >
                    <View style={styles.bookNumBadge}>
                      <Text style={styles.bookNumText}>{item.id}</Text>
                    </View>
                    <View style={{ flex: 1, marginHorizontal: 10 }}>
                      <Text style={[styles.bookTitle, isAr && styles.rtl]}>
                        {isAr ? rtlText(item.arabic) : item.english}
                      </Text>
                      <Text style={[styles.bookMeta, isAr && styles.rtl]}>
                        {isAr
                          ? rtlText(`${item.hadith_count} حديث • (${item.min_id} - ${item.max_id})`)
                          : `${item.hadith_count} Hadiths • (#${item.min_id}–#${item.max_id})`}
                      </Text>
                    </View>
                    <Text style={styles.tapHint}>{isAr ? '‹' : '›'}</Text>
                  </TouchableOpacity>
                )}
              />
            </View>
          )}
        </View>
      )}

      {tab === 'narrators' && (
        <View style={{ flex: 1 }}>
          {(narratorFromHadith || narratorView === 'chain') && (
            <View style={[styles.backToHadithBar, styles.rowRtl]}>
              <TouchableOpacity
                style={styles.backToHadithBtn}
                onPress={() => {
                  setSelectedNarrator(null);
                  setTab('today');
                }}
              >
                <Text style={styles.backToHadithText}>
                  {rtlText(`← العودة إلى الحديث #${hadithId}`)}
                </Text>
              </TouchableOpacity>
            </View>
          )}
          {selectedNarrator ? (
            /* NARRATOR BIOGRAPHY & HADITHS VIEW (with Sticky Top Back & Home Bar) */
            <View style={{ flex: 1 }}>
              <View style={[styles.stickyActionBar, isAr && styles.rowRtl]}>
                <TouchableOpacity
                  style={styles.backBtn}
                  onPress={() => {
                    if (hadithGroupMode === 'topic' && selectedTopicId !== null) {
                      setSelectedTopicId(null);
                    } else {
                      setSelectedNarrator(null);
                    }
                  }}
                >
                  <Text style={styles.backBtnText}>
                    {hadithGroupMode === 'topic' && selectedTopicId !== null
                      ? isAr
                        ? 'المواضيع →'
                        : '← Topics'
                      : isAr
                      ? 'العودة →'
                      : '← Back'}
                  </Text>
                </TouchableOpacity>

                <Text style={styles.stickyTitle} numberOfLines={1}>
                  {isAr ? 'سيرة الراوي' : 'Narrator Bio'}
                </Text>

                <TouchableOpacity style={styles.homeBtn} onPress={goHome}>
                  <Text style={styles.homeBtnText}>{isAr ? 'الرئيسية' : 'Home'}</Text>
                </TouchableOpacity>
              </View>

              <ScrollView {...narratorPanResponder.panHandlers} contentContainerStyle={styles.content}>
                <View style={styles.bioCard}>
                  <Text style={[styles.bioName, styles.rtl]}>
                    {badgeIcon(selectedNarrator.badge)}{' '}
                    {rtlText(selectedNarrator.name_ar || selectedNarrator.name_en)}
                  </Text>

                  <View style={[styles.segmentRow, styles.rowRtl, { marginTop: 10, marginBottom: 12 }]}>
                    <TouchableOpacity
                      style={[styles.segmentBtn, narratorTab === 'overview' && styles.segmentActive]}
                      onPress={() => setNarratorTab('overview')}
                    >
                      <Text style={[styles.segmentText, narratorTab === 'overview' && styles.segmentTextActive]}>
                        {rtlText('نظرة سريعة')}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.segmentBtn, narratorTab === 'deep' && styles.segmentActive]}
                      onPress={() => setNarratorTab('deep')}
                    >
                      <Text style={[styles.segmentText, narratorTab === 'deep' && styles.segmentTextActive]}>
                        {rtlText(`الجرح والتعديل والخط الزمني (${narratorJarh.length})`)}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {narratorTab === 'overview' ? (
                    <View>
                      {!!selectedNarrator.full_name_ar && selectedNarrator.full_name_ar !== selectedNarrator.name_ar && (
                        <Text style={[styles.bioMeta, styles.rtl]}>
                          {rtlText(`الاسم الكامل: ${selectedNarrator.full_name_ar}`)}
                        </Text>
                      )}
{!!selectedNarrator.kunyah_ar && (
                        <Text style={[styles.bioMeta, styles.rtl]}>
                          {rtlText(`الكنية: ${selectedNarrator.kunyah_ar}`)}
                        </Text>
                      )}
                      {(selectedNarrator.tabaqa_ar || selectedNarrator.grade) && (
                        <Text style={[styles.bioMeta, styles.rtl]}>
                          {rtlText(`الطبقة: ${selectedNarrator.tabaqa_ar || formatGrade(selectedNarrator.grade || '', true)}`)}
                        </Text>
                      )}
                      {(selectedNarrator.birth_year_ah != null || selectedNarrator.death_year_ah != null) && (
                        <Text style={[styles.bioMeta, styles.rtl]}>
                          {rtlText(`الميلاد / الوفاة: ${fmtHijri(selectedNarrator.birth_year_ah)} — ${fmtHijri(selectedNarrator.death_year_ah)}`)}
                        </Text>
                      )}
                      {(() => {
                        const placeLabel =
                          (selectedNarrator.living_city_ar || '').trim() ||
                          formatPlaces(selectedNarrator.places_of_stay || '', true);
                        if (!placeLabel) return null;
                        return (
                          <Text style={[styles.bioMeta, styles.rtl]}>
                            {rtlText(`الإقامة: ${placeLabel}`)}
                          </Text>
                        );
                      })()}
                      {!!selectedNarrator.ibn_hajar_rank_ar && (
                        <View style={styles.rankPill}>
                          <Text style={[styles.rankPillText, styles.rtl]}>
                            {rtlText(`رتبة ابن حجر: ${selectedNarrator.ibn_hajar_rank_ar}`)}
                          </Text>
                        </View>
                      )}
                      {narratorNote && (
                        <View style={styles.noteBox}>
                          <Text style={[styles.noteTitle, styles.rtl]}>{rtlText('🟡 ملاحظة نقدية')}</Text>
                          <Text style={[styles.noteText, styles.rtl]}>{rtlText(narratorNote.note_ar)}</Text>
                          <Text style={[styles.noteContext, styles.rtl]}>{rtlText(narratorNote.context_ar)}</Text>
                        </View>
                      )}
                    </View>
                  ) : (
                    <View>
                      {/* Lifespan Overlap Timeline Chart */}
                      {(() => {
                        const selfStart = selectedNarrator.birth_year_ah ?? (selectedNarrator.death_year_ah != null ? selectedNarrator.death_year_ah - 65 : null);
                        const selfEnd = selectedNarrator.death_year_ah ?? (selectedNarrator.birth_year_ah != null ? selectedNarrator.birth_year_ah + 65 : null);
                        if (selfStart == null || selfEnd == null || timelinePeers.length === 0) {
                          return (
                            <Text style={[styles.bioMeta, styles.rtl]}>
                              {rtlText('لا تتوفر تواريخ كافية لرسم الخط الزمني لهذا الراوي.')}
                            </Text>
                          );
                        }
                        const selfItem = {
                          id: selectedNarrator.id,
                          name_ar: selectedNarrator.name_ar || selectedNarrator.name_en,
                          role: 'self' as const,
                          start: selfStart,
                          end: selfEnd,
                          approx: selectedNarrator.birth_year_ah == null,
                          shared: 0,
                        };
                        const mappedPeers = timelinePeers.map((p) => {
                          const st = p.birth_year_ah ?? (p.death_year_ah != null ? p.death_year_ah - 65 : selfStart);
                          const en = p.death_year_ah ?? (p.birth_year_ah != null ? p.birth_year_ah + 65 : selfEnd);
                          return {
                            id: p.id,
                            name_ar: p.name_ar,
                            role: p.role,
                            start: st,
                            end: en,
                            approx: p.birth_year_ah == null,
                            shared: p.shared_hadiths,
                          };
                        });
                        // Strictly chronological (earliest -> latest): Sheikhs -> Narrator -> Students
                        const teachersSorted = mappedPeers
                          .filter((p) => p.role === 'teacher')
                          .sort((a, b) => a.start - b.start || a.end - b.end);
                        const studentsSorted = mappedPeers
                          .filter((p) => p.role === 'student')
                          .sort((a, b) => a.start - b.start || a.end - b.end);
                        const items = [...teachersSorted, selfItem, ...studentsSorted];

                        const minY = Math.min(...items.map((x) => x.start)) - 5;
                        const maxY = Math.max(...items.map((x) => x.end)) + 5;
                        const span = Math.max(10, maxY - minY);
                        const pct = (y: number) => `${Math.max(0, Math.min(100, ((y - minY) / span) * 100))}%`;
                        const wPct = (a: number, b: number) => `${Math.max(3, Math.min(100, ((b - a) / span) * 100))}%`;

                        return (
                          <View style={styles.timelineBox}>
                            <View style={{ flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                              <Text style={[styles.timelineTitle, styles.rtl, { flex: 1, marginBottom: 0 }]}>
                                {rtlText('الخط الزمني الشامل للراوي (الشيوخ ← الراوي ← التلاميذ)')}
                              </Text>
                              <TouchableOpacity
                                onPress={() =>
                                  setTimelineExport({
                                    kind: 'narrator',
                                    title: isAr
                                      ? `الخط الزمني للراوي: ${selfItem.name_ar}`
                                      : `Narrator Timeline: ${selfItem.name_ar}`,
                                    subtitle: `${fmtHijri(selfStart)} — ${fmtHijri(selfEnd)}`,
                                    minY,
                                    maxY,
                                    selfBandStart: selfStart,
                                    selfBandEnd: selfEnd,
                                    items: items.map((it) => {
                                      const countLabel =
                                        it.shared === 1
                                          ? 'حديث واحد'
                                          : it.shared === 2
                                          ? 'حديثان'
                                          : `${it.shared} أحاديث`;
                                      const roleTag =
                                        it.role === 'self'
                                          ? isAr ? 'الراوي' : 'Narrator'
                                          : it.role === 'teacher'
                                          ? isAr ? `شيخه • ${countLabel}` : `Teacher • ${it.shared}`
                                          : isAr ? `تلميذه • ${countLabel}` : `Student • ${it.shared}`;
                                      const ovStart = it.role === 'self' ? null : Math.max(it.start, selfStart);
                                      const ovEnd = it.role === 'self' ? null : Math.min(it.end, selfEnd);
                                      const hasOv = ovStart != null && ovEnd != null && ovEnd > ovStart;
                                      return {
                                        id: it.id,
                                        roleTag,
                                        name: it.name_ar,
                                        role: it.role,
                                        start: it.start,
                                        end: it.end,
                                        hasDates: true,
                                        approx: it.approx,
                                        ovStart: hasOv ? ovStart : null,
                                        ovEnd: hasOv ? ovEnd : null,
                                        ovLabel: hasOv
                                          ? isAr
                                            ? `تقاطع ~${Math.round(ovEnd! - ovStart!)} سنة`
                                            : `Overlap ~${Math.round(ovEnd! - ovStart!)}y`
                                          : undefined,
                                      };
                                    }),
                                  })
                                }
                                style={{
                                  backgroundColor: 'rgba(201, 162, 39, 0.16)',
                                  borderWidth: 1,
                                  borderColor: '#C9A227',
                                  borderRadius: 14,
                                  paddingHorizontal: 10,
                                  paddingVertical: 5,
                                }}
                              >
                                <Text style={{ color: '#C9A227', fontSize: 11, fontWeight: '800' }}>
                                  {isAr ? '📤 تصدير كصورة' : '📤 PNG'}
                                </Text>
                              </TouchableOpacity>
                            </View>
                            <View style={{ backgroundColor: 'rgba(27, 94, 32, 0.12)', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, marginBottom: 8, borderRightWidth: 3, borderRightColor: '#1B5E20' }}>
                              <Text style={[styles.bioMeta, styles.rtl, { color: '#163826', fontWeight: '700', flexShrink: 1, flexWrap: 'wrap', textAlign: 'center' }]}>
                          {rtlText(
                            `الراوي المختار: ${selectedNarrator.name_ar} (${
                              selectedNarrator.birth_year_ah != null ? `${selectedNarrator.birth_year_ah} هـ` : `~${selfStart} هـ*`
                            } — ${
                              selectedNarrator.death_year_ah != null ? `${selectedNarrator.death_year_ah} هـ` : `~${selfEnd} هـ*`
                            })${
                              selectedNarrator.birth_year_ah == null || selectedNarrator.death_year_ah == null
                                ? '  •  *تاريخ تقديري (65 سنة)'
                                : ''
                            }`
                          )}
                        </Text>
                            </View>
                            <View style={[styles.timelineLegendRow, styles.rowRtl]}>
                              <View style={styles.timelineLegendItem}>
                                <View style={[styles.timelineLegendDot, { backgroundColor: '#B45309' }]} />
                                <Text style={styles.timelineLegendText}>شيخه</Text>
                              </View>
                              <View style={styles.timelineLegendItem}>
                                <View style={[styles.timelineLegendDot, { backgroundColor: '#1B5E20' }]} />
                                <Text style={styles.timelineLegendText}>الراوي</Text>
                              </View>
                              <View style={styles.timelineLegendItem}>
                                <View style={[styles.timelineLegendDot, { backgroundColor: '#1D4ED8' }]} />
                                <Text style={styles.timelineLegendText}>تلميذه</Text>
                              </View>
                              <View style={styles.timelineLegendItem}>
                                <View style={[styles.timelineLegendDot, { backgroundColor: '#F59E0B', borderWidth: 1, borderColor: '#B45309' }]} />
                                <Text style={styles.timelineLegendText}>تقاطع مع الراوي</Text>
                              </View>
                            </View>
                            <View style={styles.timelineAxis}>
                              <Text style={styles.timelineAxisText}>{fmtHijri(Math.round(minY))}</Text>
                              <Text style={styles.timelineAxisText}>{fmtHijri(Math.round((minY + maxY) / 2))}</Text>
                              <Text style={styles.timelineAxisText}>{fmtHijri(Math.round(maxY))}</Text>
                            </View>
                            {items.map((it) => {
                              const barColor = it.role === 'self' ? '#1B5E20' : it.role === 'teacher' ? '#B45309' : '#1D4ED8';
                              const countLabel = it.shared === 1 ? 'حديث واحد' : it.shared === 2 ? 'حديثان' : `${it.shared} أحاديث`;
                              const tag = it.role === 'self' ? 'الراوي' : it.role === 'teacher' ? `شيخه • ${countLabel}` : `تلميذه • ${countLabel}`;
                              const ovStart = it.role === 'self' ? null : Math.max(it.start, selfStart);
                              const ovEnd = it.role === 'self' ? null : Math.min(it.end, selfEnd);
                              const hasOverlap = ovStart != null && ovEnd != null && ovEnd > ovStart;
                              const overlapYears = hasOverlap ? Math.round(ovEnd! - ovStart!) : 0;

                              return (
                                <TouchableOpacity
                                  key={`${it.role}-${it.id}`}
                                  disabled={it.role === 'self'}
                                  onPress={() => openNarratorProfile(it.id)}
                                  style={[styles.timelineRow, it.role === 'self' && { backgroundColor: 'rgba(27, 94, 32, 0.08)', borderRadius: 8, paddingHorizontal: 6, paddingVertical: 4 }]}
                                >
                                  <View style={styles.timelineLabelRow}>
                                    <Text style={styles.timelineRoleTag}>{tag}</Text>
                                    <Text style={[styles.timelineName, styles.rtl]} numberOfLines={1}>
                                      {rtlText(it.name_ar)}
                                    </Text>
                                  </View>
                                  <View style={styles.timelineTrack}>
                                    <View
                                      style={{
                                        position: 'absolute',
                                        top: 0,
                                        bottom: 0,
                                        left: pct(selfStart) as any,
                                        width: wPct(selfStart, selfEnd) as any,
                                        backgroundColor: 'rgba(27, 94, 32, 0.12)',
                                      }}
                                    />
                                    <View
                                      style={[
                                        styles.timelineBar,
                                        {
                                          left: pct(it.start) as any,
                                          width: wPct(it.start, it.end) as any,
                                          backgroundColor: barColor,
                                          opacity: it.approx ? 0.72 : 1,
                                        },
                                      ]}
                                    />
                                    {hasOverlap && (
                                      <View
                                        style={{
                                          position: 'absolute',
                                          top: 0,
                                          bottom: 0,
                                          left: pct(ovStart!) as any,
                                          width: wPct(ovStart!, ovEnd!) as any,
                                          backgroundColor: 'rgba(245, 158, 11, 0.58)',
                                          borderLeftWidth: 1.5,
                                          borderRightWidth: 1.5,
                                          borderColor: '#D97706',
                                          borderRadius: 3,
                                        }}
                                      />
                                    )}
                                  </View>
                                  <View style={[styles.timelineMetaFoot, styles.rowRtl]}>
                                    <Text style={styles.timelineYears}>
                                      {`${it.approx ? '~' : ''}${fmtHijri(it.start)} ← ${fmtHijri(it.end)}`}
                                    </Text>
                                    {hasOverlap && (
                                      <Text style={styles.timelineOverlapBadge}>
                                        {rtlText(`تقاطع مع الراوي: ~${overlapYears} سنة`)}
                                      </Text>
                                    )}
                                  </View>
                                </TouchableOpacity>
                              );
                            })}
                          </View>
                        );
                      })()}

                      {/* Al-Jarh wa al-Ta'dil Cards */}
                      <Text style={[styles.timelineTitle, styles.rtl, { marginTop: 14, color: isDark ? '#F3F4F6' : '#111827' }]}>
                        {rtlText('أقوال علماء الجرح والتعديل')}
                      </Text>
                      {narratorJarh.length === 0 ? (
                        <Text style={[styles.bioMeta, styles.rtl]}>
                          {rtlText('لا توجد أقوال مسجلة إضافية لهذا الراوي.')}
                        </Text>
                      ) : (
                        narratorJarh.map((j) => (
                          <View key={j.id} style={styles.jarhCard}>
                            <Text style={[styles.jarhScholar, styles.rtl]}>
                              {rtlText(j.scholar_ar)}
                              {j.source_book ? `  •  ${j.source_book}` : ''}
                            </Text>
                            <Text style={[styles.jarhVerdict, styles.rtl]}>{rtlText(j.verdict_ar)}</Text>
                          </View>
                        ))
                      )}
                    </View>
                  )}
                </View>

                <Text style={[styles.sectionHeader, isAr && styles.rtl]}>
                  {narratorHadiths.length === 0
                    ? (isAr ? rtlText('أحاديث هذا الراوي') : 'Hadiths Linked')
                    : isAr
                      ? rtlText(`أحاديث هذا الراوي (${narratorHadiths.length})`)
                      : `Hadiths Narrated (${narratorHadiths.length})`}
                </Text>

                {narratorHadiths.length === 0 ? (
                  <View style={styles.noteBox}>
                    <Text style={[styles.noteText, isAr && styles.rtl]}>
                      {isAr
                        ? rtlText('لا توجد أحاديث مربوطة بهذا السجل في التطبيق بعد.')
                        : 'No hadiths are linked to this record in the app yet.'}
                    </Text>
                  </View>
                ) : (
                <>
                <View style={[styles.segmentRow, isAr && styles.rowRtl]}>
                  <TouchableOpacity
                    style={[styles.segmentBtn, hadithGroupMode === 'all' && styles.segmentActive]}
                    onPress={() => {
                      setHadithGroupMode('all');
                      setSelectedTopicId(null);
                    }}
                  >
                    <Text style={styles.segmentText}>{isAr ? 'الكل' : 'View All'}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.segmentBtn, hadithGroupMode === 'topic' && styles.segmentActive]}
                    onPress={() => setHadithGroupMode('topic')}
                  >
                    <Text style={styles.segmentText}>{isAr ? 'حسب الموضوع' : 'By Topic'}</Text>
                  </TouchableOpacity>
                </View>

                {hadithGroupMode === 'topic' && selectedTopicId === null ? (
                  topicsForNarrator.map((t) => (
                    <TouchableOpacity
                      key={t.id}
                      style={[styles.topicRow, isAr && styles.rowRtl]}
                      onPress={() => setSelectedTopicId(t.id)}
                    >
                      <Text style={[styles.topicTitle, isAr && styles.rtl]}>
                        {isAr ? rtlText(t.ar) : t.en}
                      </Text>
                      <View style={styles.countBadge}>
                        <Text style={styles.countBadgeText}>{t.count}</Text>
                      </View>
                    </TouchableOpacity>
                  ))
                ) : (
                  displayedNarratorHadiths.slice(0, 50).map((h) => (
                    <TouchableOpacity
                      key={h.id}
                      style={styles.miniHadithCard}
                      onPress={() => {
                        setHadithId(h.id_in_book);
                        setSelectedNarrator(null);
                        setShowBadgeGuide(false);
                        setTab('today');
                      }}
                    >
                      <Text style={[styles.miniHadithNum, isAr && styles.rtl]}>
                        {isAr
                          ? rtlText(`حديث #${h.id_in_book} • ${h.chapter_ar || ''}`)
                          : `Hadith #${h.id_in_book} • ${h.chapter_en || ''}`}
                      </Text>
                      <Text numberOfLines={3} style={[styles.miniHadithText, isAr && styles.rtl]}>
                        {isAr ? rtlText(h.matn_ar) : h.english_text}
                      </Text>
                    </TouchableOpacity>
                  ))
                )}
                </>
                )}
              </ScrollView>
            </View>
          ) : showBadgeGuide ? (
            /* COLOR CODING GUIDE (with Sticky Top Back & Home Bar) */
            <View style={{ flex: 1 }}>
              <View style={[styles.stickyActionBar, isAr && styles.rowRtl]}>
                <TouchableOpacity
                  style={styles.backBtn}
                  onPress={() => setShowBadgeGuide(false)}
                >
                  <Text style={styles.backBtnText}>{isAr ? 'العودة →' : '← Back'}</Text>
                </TouchableOpacity>

                <Text style={styles.stickyTitle} numberOfLines={1}>
                  {isAr ? 'دليل الألوان والرواة' : 'Color Guide'}
                </Text>

                <TouchableOpacity style={styles.homeBtn} onPress={goHome}>
                  <Text style={styles.homeBtnText}>{isAr ? 'الرئيسية' : 'Home'}</Text>
                </TouchableOpacity>
              </View>

              <View style={{ flex: 1, paddingHorizontal: 16, paddingTop: 10 }}>
                {BADGE_INFO.map((b) => {
                  const active = guideBadge === b.key;
                  return (
                    <TouchableOpacity
                      key={b.key}
                      style={[styles.guideCard, active && styles.guideCardActive]}
                      onPress={() => setGuideBadge(b.key)}
                    >
                      <View style={[styles.guideCardHeader, isAr && styles.rowRtl]}>
                        <Text style={styles.guideCardTitle}>
                          {b.icon} {isAr ? b.title_ar : b.title_en}
                        </Text>
                        <View style={styles.countBadge}>
                          <Text style={styles.countBadgeText}>
                            {badgeCounts[b.key] || 0} {isAr ? 'راوٍ' : 'narrators'}
                          </Text>
                        </View>
                      </View>
                      <Text style={[styles.guideCardDesc, isAr && styles.rtl]}>
                        {isAr ? rtlText(b.desc_ar) : b.desc_en}
                      </Text>
                    </TouchableOpacity>
                  );
                })}

                <FlatList
                  data={guideNarrators}
                  keyExtractor={(item) => String(item.id)}
                  contentContainerStyle={{ paddingTop: 6, paddingBottom: 20 }}
                  renderItem={({ item }) => (
                    <TouchableOpacity
                      style={[styles.narratorCard, styles.narratorRow, isAr && styles.rowRtl]}
                      onPress={() => openNarratorProfile(item.id)}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.narratorName, isAr && styles.rtl]}>
                          {badgeIcon(item.badge)}{' '}
                          {isAr ? rtlText(item.name_ar || item.name_en) : item.name_en}
                        </Text>
                        <Text style={[styles.narratorMeta, isAr && styles.rtl]}>
                          {rtlText(formatGrade(item.grade, isAr))}
                        </Text>
                      </View>
                      <View style={styles.hadithCountPill}>
                        <Text style={styles.hadithCountText}>
                          {(item.hadith_count || 0) > 0
                            ? `${item.hadith_count} ${isAr ? 'حديث' : 'Hadiths'}`
                            : (isAr ? 'بلا ربط' : 'Unlinked')}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  )}
                />
              </View>
            </View>
          ) : (
            /* MAIN NARRATORS VIEW: CHAIN TREE vs ALL NARRATORS */
            <View style={{ flex: 1, paddingHorizontal: 16, paddingTop: 10 }}>
              <View style={[styles.segmentRow, isAr && styles.rowRtl]}>
                <TouchableOpacity
                  style={[styles.segmentBtn, narratorView === 'chain' && styles.segmentActive]}
                  onPress={() => setNarratorView('chain')}
                >
                  <Text style={styles.segmentText}>
                    {isAr ? `سند حديث #${hadithId}` : `Hadith #${hadithId} Chain`}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.segmentBtn, narratorView === 'all' && styles.segmentActive]}
                  onPress={() => setNarratorView('all')}
                >
                  <Text style={styles.segmentText}>{isAr ? 'كل الرواة' : 'All Narrators'}</Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={[styles.legendBar, isAr && styles.rowRtl]}
                onPress={() => setShowBadgeGuide(true)}
              >
                <Text style={styles.legendText}>
                  {isAr
                    ? '🟢 البخاري ومسلم   🔵 البخاري فقط   🟡 ملاحظة'
                    : '🟢 Both   🔵 Bukhari Only   🟡 Note'}
                </Text>
                <View style={styles.infoBtn}>
                  <Text style={styles.infoBtnText}>!</Text>
                </View>
              </TouchableOpacity>

              {narratorView === 'chain' ? (
                <ScrollView contentContainerStyle={styles.treeWrap}>
                  {!!(hadith && (isAr ? hadith.chapter_ar : hadith.chapter_en)) && (
                    <Text style={styles.chainChapterTitle}>
                      {isAr ? rtlText(hadith.chapter_ar) : hadith.chapter_en}
                    </Text>
                  )}
                  <View style={styles.prophetNode}>
                    <Text style={styles.prophetText}>
                      {isAr ? 'النبي محمد ﷺ' : 'Prophet Muhammad ﷺ'}
                    </Text>
                  </View>

                  {(() => {
                    const perPath: Record<number, number> = {};
                    const cleanChain = chainNodes.filter((n) => {
                      if (!n.narrator_id) return false;
                      const nm = (n.name_ar || '').trim();
                      if (!nm || (nm.split(/\s+/).length === 1 && nm.length <= 4)) return false;
                      const p = n.path_index || 1;
                      perPath[p] = (perPath[p] || 0) + 1;
                      return perPath[p] <= 9;
                    });
                    if (cleanChain.length === 0) {
                      return (
                        <Text style={styles.emptyChain}>
                          {rtlText('لا يوجد سند مفصّل لهذا الحديث (قد يكون من المعلّقات).')}
                        </Text>
                      );
                    }

                    // Group cleanChain by transfer branch (path_index) for sequential 1 -> N lifespan staircase
                    const branchMap: Record<number, typeof cleanChain> = {};
                    cleanChain.forEach((n) => {
                      const p = n.path_index || 1;
                      if (!branchMap[p]) branchMap[p] = [];
                      branchMap[p].push(n);
                    });
                    const branches = Object.keys(branchMap)
                      .map(Number)
                      .sort((a, b) => a - b)
                      .map((p) => ({ pathIdx: p, nodes: branchMap[p] }));

                    return (
                      <>
                        {cleanChain.map((node, idx) => {
                          const isTahwilSwitch =
                            idx > 0 &&
                            (node.path_index || 1) !== (cleanChain[idx - 1].path_index || 1);
                          return (
                            <View key={node.id} style={styles.treeBranch}>
                              {isTahwilSwitch && (
                                <View style={styles.tahwilBadge}>
                                  <Text style={styles.tahwilText}>
                                    {rtlText('ح — تحويل الإسناد (مسار آخر)')}
                                  </Text>
                                </View>
                              )}
                              <View style={styles.treeLine} />
                              <Text style={styles.treeArrow}>▼</Text>
                              <TouchableOpacity
                                style={styles.chainCard}
                                onPress={() => openNarratorProfile(node.narrator_id!)}
                              >
                                <View style={[styles.chainCardRow, styles.rowRtl]}>
                                  <Text style={styles.chainBadge}>{badgeIcon(node.badge)}</Text>
                                  <View style={{ flex: 1 }}>
                                    <Text style={[styles.chainName, styles.rtl]}>
                                      {rtlText(node.name_ar || node.raw_name_ar)}
                                    </Text>
                                    {!!node.grade && (
                                      <Text style={[styles.chainGrade, styles.rtl]}>
                                        {rtlText(formatGrade(node.grade, true))}
                                      </Text>
                                    )}
                                  </View>
                                  <Text style={styles.tapHint}>السيرة ‹</Text>
                                </View>
                              </TouchableOpacity>
                            </View>
                          );
                        })}

                        {/* Hadith-Specific Sequential Chain Timeline (1 -> N with consecutive overlap shading) */}
                        {branches.map((br) => {
                          const rows = br.nodes.map((n, i) => {
                            const hasDates = n.birth_year_ah != null || n.death_year_ah != null;
                            const st = n.birth_year_ah ?? (n.death_year_ah != null ? n.death_year_ah - 65 : null);
                            const en = n.death_year_ah ?? (n.birth_year_ah != null ? n.birth_year_ah + 65 : null);
                            return {
                              id: n.id,
                              narratorId: n.narrator_id!,
                              step: i + 1,
                              name: n.name_ar || n.raw_name_ar,
                              start: st,
                              end: en,
                              hasDates,
                              approx: n.birth_year_ah == null && hasDates,
                            };
                          });
                          const dated = rows.filter((r) => r.hasDates && r.start != null && r.end != null);
                          if (dated.length < 2) return null;
                          const minY = Math.min(...dated.map((r) => r.start!)) - 5;
                          const maxY = Math.max(...dated.map((r) => r.end!)) + 5;
                          const span = Math.max(10, maxY - minY);
                          const pct = (y: number) => `${Math.max(0, Math.min(100, ((y - minY) / span) * 100))}%`;
                          const wPct = (a: number, b: number) => `${Math.max(3, Math.min(100, ((b - a) / span) * 100))}%`;

                          return (
                            <View key={`chain-tl-${br.pathIdx}`} style={[styles.timelineBox, { marginTop: 18, width: '100%' }]}>
                              <View style={{ flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                                <Text style={[styles.timelineTitle, styles.rtl, { flex: 1, marginBottom: 0 }]}>
                                  {rtlText(
                                    branches.length > 1
                                      ? `الخط الزمني لسند حديث #${hadithId} — المسار ${br.pathIdx} (${rows.length} رواة)`
                                      : `الخط الزمني لسند حديث #${hadithId} (${rows.length} رواة)`
                                  )}
                                </Text>
                                <TouchableOpacity
                                  onPress={() =>
                                    setTimelineExport({
                                      kind: 'chain',
                                      title: isAr
                                        ? branches.length > 1
                                          ? `الخط الزمني لسند حديث #${hadithId} — المسار ${br.pathIdx}`
                                          : `الخط الزمني لسند حديث #${hadithId}`
                                        : branches.length > 1
                                        ? `Hadith #${hadithId} Chain — Path ${br.pathIdx}`
                                        : `Hadith #${hadithId} Chain Timeline`,
                                      subtitle: (isAr ? hadith?.chapter_ar : hadith?.chapter_en) || undefined,
                                      minY,
                                      maxY,
                                      items: rows.map((r, idx) => {
                                        const nextR = idx < rows.length - 1 ? rows[idx + 1] : null;
                                        const canOv = r.hasDates && nextR != null && nextR.hasDates;
                                        const ovStart = canOv ? Math.max(r.start!, nextR!.start!) : null;
                                        const ovEnd = canOv ? Math.min(r.end!, nextR!.end!) : null;
                                        const hasOv = ovStart != null && ovEnd != null && ovEnd > ovStart;
                                        return {
                                          id: r.id,
                                          roleTag: `#${r.step}`,
                                          name: r.name,
                                          role: 'chain' as const,
                                          start: r.start,
                                          end: r.end,
                                          hasDates: r.hasDates,
                                          approx: r.approx,
                                          ovStart: hasOv ? ovStart : null,
                                          ovEnd: hasOv ? ovEnd : null,
                                          ovLabel: hasOv
                                            ? isAr
                                              ? `تقاطع مع #${nextR!.step}: ~${Math.round(ovEnd! - ovStart!)} سنة`
                                              : `With #${nextR!.step}: ~${Math.round(ovEnd! - ovStart!)}y`
                                            : undefined,
                                        };
                                      }),
                                    })
                                  }
                                  style={{
                                    backgroundColor: 'rgba(201, 162, 39, 0.16)',
                                    borderWidth: 1,
                                    borderColor: '#C9A227',
                                    borderRadius: 14,
                                    paddingHorizontal: 10,
                                    paddingVertical: 5,
                                  }}
                                >
                                  <Text style={{ color: '#C9A227', fontSize: 11, fontWeight: '800' }}>
                                    {isAr ? '📤 تصدير كصورة' : '📤 PNG'}
                                  </Text>
                                </TouchableOpacity>
                              </View>
                              <View style={[styles.timelineLegendRow, styles.rowRtl]}>
                                <View style={styles.timelineLegendItem}>
                                  <View style={[styles.timelineLegendDot, { backgroundColor: '#1B5E20' }]} />
                                  <Text style={styles.timelineLegendText}>عمر الراوي</Text>
                                </View>
                                <View style={styles.timelineLegendItem}>
                                  <View style={[styles.timelineLegendDot, { backgroundColor: '#F59E0B', borderWidth: 1, borderColor: '#B45309' }]} />
                                  <Text style={styles.timelineLegendText}>تقاطع مع الراوي التالي في السند</Text>
                                </View>
                              </View>
                              <View style={styles.timelineAxis}>
                                <Text style={styles.timelineAxisText}>{fmtHijri(Math.round(minY))}</Text>
                                <Text style={styles.timelineAxisText}>{fmtHijri(Math.round((minY + maxY) / 2))}</Text>
                                <Text style={styles.timelineAxisText}>{fmtHijri(Math.round(maxY))}</Text>
                              </View>
                              {rows.map((r, idx) => {
                                const nextR = idx < rows.length - 1 ? rows[idx + 1] : null;
                                const canOv = r.hasDates && nextR != null && nextR.hasDates;
                                const ovStart = canOv ? Math.max(r.start!, nextR!.start!) : null;
                                const ovEnd = canOv ? Math.min(r.end!, nextR!.end!) : null;
                                const hasOv = ovStart != null && ovEnd != null && ovEnd > ovStart;
                                const ovYears = hasOv ? Math.round(ovEnd! - ovStart!) : 0;

                                return (
                                  <TouchableOpacity
                                    key={`ctl-${r.id}`}
                                    onPress={() => openNarratorProfile(r.narratorId)}
                                    style={styles.timelineRow}
                                  >
                                    <View style={styles.timelineLabelRow}>
                                      <Text style={styles.timelineRoleTag}>{`#${r.step}`}</Text>
                                      <Text style={[styles.timelineName, styles.rtl]} numberOfLines={1}>
                                        {rtlText(r.name)}
                                      </Text>
                                    </View>
                                    {r.hasDates ? (
                                      <>
                                        <View style={styles.timelineTrack}>
                                          <View
                                            style={[
                                              styles.timelineBar,
                                              {
                                                left: pct(r.start!) as any,
                                                width: wPct(r.start!, r.end!) as any,
                                                backgroundColor: '#1B5E20',
                                                opacity: r.approx ? 0.72 : 1,
                                              },
                                            ]}
                                          />
                                          {hasOv && (
                                            <View
                                              style={{
                                                position: 'absolute',
                                                top: 0,
                                                bottom: 0,
                                                left: pct(ovStart!) as any,
                                                width: wPct(ovStart!, ovEnd!) as any,
                                                backgroundColor: 'rgba(245, 158, 11, 0.65)',
                                                borderLeftWidth: 1.5,
                                                borderRightWidth: 1.5,
                                                borderColor: '#D97706',
                                                borderRadius: 3,
                                              }}
                                            />
                                          )}
                                        </View>
                                        <View style={[styles.timelineMetaFoot, styles.rowRtl]}>
                                          <Text style={styles.timelineYears}>
                                            {`${r.approx ? '~' : ''}${fmtHijri(r.start!)} ← ${fmtHijri(r.end!)}`}
                                          </Text>
                                          {hasOv && (
                                            <Text style={styles.timelineOverlapBadge}>
                                              {rtlText(`تقاطع مع #${r.step + 1}: ~${ovYears} سنة`)}
                                            </Text>
                                          )}
                                        </View>
                                      </>
                                    ) : (
                                      <Text style={styles.timelineYears}>تواريخ الولادة والوفاة غير مسجلة</Text>
                                    )}
                                  </TouchableOpacity>
                                );
                              })}
                            </View>
                          );
                        })}
                      </>
                    );
                  })()}

                  <View style={styles.treeBranch}>
                    <View style={styles.treeLine} />
                    <Text style={styles.treeArrow}>▼</Text>
                    <View style={styles.bukhariNode}>
                      <Text style={styles.bukhariText}>
                        {isAr ? 'الإمام البخاري (رحمه الله)' : 'Imam al-Bukhari'}
                      </Text>
                    </View>
                  </View>
                </ScrollView>
              ) : (
                <View style={{ flex: 1 }}>
                  {narrStats && (
                <View
                  style={{
                    backgroundColor: isDark ? '#1B202B' : '#FCF9F2',
                    borderRadius: 14,
                    padding: 13,
                    marginBottom: 12,
                    borderWidth: 1,
                    borderColor: isDark ? '#C9A227' : '#9A7214',
                  }}
                >
                  <Text
                    style={[
                      { color: isDark ? '#F4E4BC' : '#6E4E0A', fontSize: 15, fontWeight: '800', marginBottom: 4 },
                      isAr && styles.rtl,
                    ]}
                  >
                    {isAr
                      ? rtlText(`رواة صحيح البخاري: ${narrStats.activeTotal.toLocaleString()} راوٍ في الأسانيد`)
                      : `Sahih al-Bukhari Narrators: ${narrStats.activeTotal.toLocaleString()} in Chains`}
                  </Text>
                  <Text
                    style={[
                      { color: isDark ? '#B8C2D6' : '#44403C', fontSize: 12, lineHeight: 19, marginBottom: 10 },
                      isAr && styles.rtl,
                    ]}
                  >
                    {isAr
                      ? rtlText(
                          `إجمالي السجلات في قاعدة البيانات: ${narrStats.totalDb.toLocaleString()} (متفق عليه ${narrStats.both} • انفرد به البخاري ${narrStats.bukhariOnly} • عليهم ملاحظات ${narrStats.critiqued}). اضغط على أي طبقة لتصفية القائمة:`
                        )
                      : `Total DB records: ${narrStats.totalDb.toLocaleString()} (Agreed upon ${narrStats.both} • Bukhari only ${narrStats.bukhariOnly} • Critiqued ${narrStats.critiqued}). Tap a group to filter:`}
                  </Text>
                  <View style={{ flexDirection: isAr ? 'row-reverse' : 'row', flexWrap: 'wrap', gap: 6 }}>
                    {([
                      { key: 'all', labelAr: 'الكل', labelEn: 'All', cnt: narrStats.activeTotal },
                      { key: 'comp', labelAr: 'الصحابة', labelEn: 'Companions', cnt: narrStats.comp },
                      { key: 'tabiin', labelAr: 'التابعون', labelEn: 'Tabi’in', cnt: narrStats.tabiin },
                      { key: 'taba', labelAr: 'أتباع التابعين', labelEn: 'Taba’ Tabi’in', cnt: narrStats.taba },
                      { key: 'third', labelAr: 'شيوخ البخاري (القرن 3)', labelEn: '3rd Century Shaykhs', cnt: narrStats.third },
                      { key: 'ref', labelAr: 'مرجع موثّق', labelEn: 'Verified Ref', cnt: narrStats.refOnly },
                    ] as const).map((g) => {
                      const active = genGroupFilter === g.key;
                      return (
                        <TouchableOpacity
                          key={g.key}
                          onPress={() => setGenGroupFilter(g.key)}
                          style={{
                            paddingHorizontal: 10,
                            paddingVertical: 6,
                            borderRadius: 12,
                            borderWidth: 1,
                            borderColor: active ? (isDark ? '#C9A227' : '#9A7214') : (isDark ? '#2E3646' : '#D5CBB8'),
                            backgroundColor: active ? (isDark ? '#292418' : '#EFE5CC') : (isDark ? '#141820' : '#EFE9DC'),
                            flexDirection: isAr ? 'row-reverse' : 'row',
                            alignItems: 'center',
                            gap: 5,
                          }}
                        >
                          <Text style={{ color: active ? (isDark ? '#F4E4BC' : '#6E4E0A') : (isDark ? '#E2E7F0' : '#292524'), fontSize: 11.5, fontWeight: '700' }}>
                            {isAr ? g.labelAr : g.labelEn}
                          </Text>
                          <Text style={{ color: isDark ? '#C9A227' : '#9A7214', fontSize: 11.5, fontWeight: '800' }}>
                            {g.cnt}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              )}
              <View style={{ flexDirection: isAr ? 'row-reverse' : 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <TouchableOpacity
                  onPress={async () => {
                    const allRows = await db.getAllAsync<NarratorAnalyticsRow>(
                      `SELECT n.id, n.name_ar, n.name_en, n.grade, COUNT(DISTINCT hn.hadith_id) AS hadith_count
                       FROM narrators n
                       JOIN hadith_narrators hn ON n.id = hn.narrator_id
                       GROUP BY n.id
                       HAVING hadith_count > 0
                       ORDER BY hadith_count DESC`
                    );
                    setNarratorAnalyticsRows(allRows);
                    setShowNarratorAnalytics(true);
                  }}
                  style={{
                    flexDirection: isAr ? 'row-reverse' : 'row',
                    alignItems: 'center',
                    gap: 5,
                    backgroundColor: isDark ? '#292418' : '#EFE5CC',
                    borderWidth: 1,
                    borderColor: isDark ? '#C9A227' : '#9A7214',
                    paddingHorizontal: 11,
                    paddingVertical: 7,
                    borderRadius: 12,
                  }}
                >
                  <Ionicons name="bar-chart-outline" size={14} color={isDark ? '#F4E4BC' : '#6E4E0A'} />
                  <Text style={{ color: isDark ? '#F4E4BC' : '#6E4E0A', fontSize: 12, fontWeight: '800' }}>
                    {isAr ? 'إحصائيات الرواة' : 'Analytics'}
                  </Text>
                </TouchableOpacity>
                {countBucket !== 'all' && (
                  <TouchableOpacity
                    onPress={() => setCountBucket('all')}
                    style={{
                      paddingHorizontal: 10,
                      paddingVertical: 7,
                      borderRadius: 12,
                      borderWidth: 1,
                      borderColor: '#B45309',
                    }}
                  >
                    <Text style={{ color: '#B45309', fontSize: 11.5, fontWeight: '700' }}>
                      {isAr ? 'إزالة تصفية العدد ✕' : 'Clear count filter ✕'}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
              <TextInput
                    style={[styles.searchInput, isAr && styles.rtl]}
                    placeholder={isAr ? 'ابحث عن راوٍ...' : 'Search narrator...'}
                    placeholderTextColor="#888"
                    value={search}
                    onChangeText={setSearch}
                inputAccessoryViewID={Platform.OS === 'ios' ? 'bukhariMainKbBar' : undefined}
                  />
                  <View style={[styles.filterRow, isAr && styles.rowRtl]}>
                    {[
                      { key: 'all', label: isAr ? 'الكل' : 'All' },
                      { key: 'both', label: isAr ? '🟢 البخاري ومسلم' : '🟢 Bukhari & Muslim' },
                      { key: 'bukhari_only', label: isAr ? '🔵 البخاري فقط' : '🔵 Bukhari Only' },
                      { key: 'critiqued', label: isAr ? '🟡 ملاحظات نقدية' : '🟡 Notes' },
                    ].map((f) => (
                      <TouchableOpacity
                        key={f.key}
                        style={[styles.pill, badgeFilter === f.key && styles.pillActive]}
                        onPress={() => setBadgeFilter(f.key)}
                      >
                        <Text style={styles.pillText}>{f.label}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  <FlatList
                    data={narrators}
                    keyExtractor={(item) => String(item.id)}
                    renderItem={({ item }) => (
                      <TouchableOpacity
                        style={[styles.narratorCard, styles.narratorRow, isAr && styles.rowRtl]}
                        onPress={() => openNarratorProfile(item.id)}
                      >
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.narratorName, isAr && styles.rtl]}>
                            {badgeIcon(item.badge)}{' '}
                            {isAr ? rtlText(item.name_ar || item.name_en) : item.name_en}
                          </Text>
                          <Text style={[styles.narratorMeta, isAr && styles.rtl]}>
                            {rtlText(formatGrade(item.grade, isAr))}
                          </Text>
                        </View>
                        <View style={styles.hadithCountPill}>
                          <Text style={styles.hadithCountText}>
                            {(item.hadith_count || 0) > 0
                              ? `${item.hadith_count} ${isAr ? 'حديث' : 'Hadiths'}`
                              : (isAr ? 'بلا ربط' : 'Unlinked')}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    )}
                  />
                </View>
              )}
            </View>
          )}
        </View>
      )}

      {/* Bottom Tabs */}
      <View style={[styles.tabBar, isAr && styles.rowRtl]}>
        <TouchableOpacity
          onPress={() => {
            setSelectedNarrator(null);
            setShowBadgeGuide(false);
            setTab('story');
          }}
          style={styles.tabItem}
        >
          <Text style={[styles.tabText, tab === 'story' && styles.tabActive]}>
            المقدمة
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={openRandomHadith}
          style={styles.tabItem}
        >
          <Text style={[styles.tabText, tab === 'today' && styles.tabActive]}>
            {isAr ? 'حديث اليوم' : 'Today'}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => {
            setSelectedNarrator(null);
            setShowBadgeGuide(false);
            setSelectedBook(null);
            setTab('books');
          }}
          style={styles.tabItem}
        >
          <Text style={[styles.tabText, tab === 'books' && styles.tabActive]}>{isAr ? 'الكتب' : 'Books'}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => {
            const cameFromHadith = tab === 'today' && !!hadith;
            setSelectedNarrator(null);
            setShowBadgeGuide(false);
            setNarratorFromHadith(cameFromHadith);
            setNarratorView(cameFromHadith ? 'chain' : 'all');
            setTab('narrators');
          }}
          style={styles.tabItem}
        >
          <Text style={[styles.tabText, tab === 'narrators' && styles.tabActive]}>
            {isAr ? 'الرواة' : 'Narrators'}
          </Text>
        </TouchableOpacity>
      </View>
    
      {/* SETTINGS & READING PROGRESS MODAL */}
      <Modal
        visible={showSettings}
        animationType="slide"
        transparent
        onRequestClose={() => setShowSettings(false)}
      >
        <View style={styles.settingsBackdrop}>
          <View style={styles.settingsSheet}>
            <View style={[styles.settingsHeader, styles.rowRtl]}>
              <Text style={styles.settingsTitle}>{rtlText('الإعدادات ومتابعة القراءة')}</Text>
              <TouchableOpacity style={styles.settingsCloseBtn} onPress={() => setShowSettings(false)}>
                <Text style={styles.settingsCloseText}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={styles.settingsCard}>
                <Text style={[styles.settingsSectionTitle, styles.rtl]}>
                  {rtlText('📊 تقدم القراءة')}
                </Text>
                <View style={styles.progressTrack}>
                  <View
                    style={[
                      styles.progressFill,
                      { width: `${Math.min(100, Math.round((readIds.length / Math.max(1, maxHadithId)) * 100))}%` },
                    ]}
                  />
                </View>
                <View style={[styles.statsGrid, styles.rowRtl]}>
                  <View style={styles.statTile}>
                    <Text style={styles.statValue}>#{hadithId}</Text>
                    <Text style={styles.statLabel}>{rtlText('آخر حديث')}</Text>
                  </View>
                  <View style={styles.statTile}>
                    <Text style={styles.statValue}>{readIds.length}</Text>
                    <Text style={styles.statLabel}>{rtlText('أحاديث مقروءة')}</Text>
                  </View>
                  <View style={styles.statTile}>
                    <Text style={styles.statValue}>{formatDurationAr(totalSeconds)}</Text>
                    <Text style={styles.statLabel}>{rtlText('وقت القراءة')}</Text>
                  </View>
                </View>
                <View style={[styles.settingsActionRow, styles.rowRtl]}>
                  <TouchableOpacity
                    style={styles.settingsPrimaryBtn}
                    onPress={() => {
                      setShowSettings(false);
                      setTab('today');
                    }}
                  >
                    <Text style={styles.settingsPrimaryBtnText}>{rtlText('متابعة القراءة')}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.settingsDangerBtn} onPress={confirmResetProgress}>
                    <Text style={styles.settingsDangerBtnText}>{rtlText('إعادة ضبط الكل')}</Text>
                  </TouchableOpacity>
                </View>
                <TouchableOpacity
                  style={[styles.settingsSecondaryBtn, { marginTop: 10, borderColor: isDark ? '#C9A227' : '#9A7214' }]}
                  onPress={() => {
                    setShowSettings(false);
                    setShowMilestones(true);
                  }}
                >
                  <Text style={styles.settingsSecondaryBtnText}>
                    {rtlText(`🏆 عرض الإنجازات والأوسمة (${readIds.length}/${maxHadithId})`)}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.settingsSecondaryBtn, { marginTop: 8 }]}
                  onPress={() => {
                    setShowSettings(false);
                    setShowReaderLog(true);
                  }}
                >
                  <Text style={styles.settingsSecondaryBtnText}>
                    {isAr ? rtlText(`سجل القراءة (${readerLog.length})`) : `Reader Log (${readerLog.length})`}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.settingsSecondaryBtn, { marginTop: 8 }]}
                  onPress={() => {
                    setShowSettings(false);
                    setShowAppGuide(true);
                  }}
                >
                  <Text style={styles.settingsSecondaryBtnText}>
                    {isAr ? rtlText('📖 دليل أزرار التطبيق (شرح مبسّط)') : '📖 App Guide (What Every Button Does)'}
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={styles.settingsCard}>
                <Text style={[styles.settingsSectionTitle, styles.rtl]}>
                  {isAr ? rtlText('أدوات المراجعة') : 'Review Tools'}
                </Text>
                <TouchableOpacity
                  style={styles.settingsSecondaryBtn}
                  onPress={() => {
                    setShowSettings(false);
                    setShowSplitReview(true);
                  }}
                >
                  <Text style={styles.settingsSecondaryBtnText}>
                    {isAr
                      ? rtlText(`اقتراح موضع الفصل — حديث #${hadithId}`)
                      : `Suggest Split — Hadith #${hadithId}`}
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={styles.settingsCard}>
                <Text style={[styles.settingsSectionTitle, styles.rtl]}>
                  {rtlText('🎨 المظهر وحجم الخط')}
                </Text>
                <View style={[styles.settingsRow, styles.rowRtl]}>
                  <Text style={styles.settingsRowLabel}>{rtlText('الوضع الحالي')}</Text>
                  <TouchableOpacity style={styles.settingsPillBtn} onPress={toggleThemeMode}>
                    <Text style={styles.settingsPillText}>
                      {isDark ? '🌙 الوضع الليلي' : '☀️ الوضع النهاري'}
                    </Text>
                  </TouchableOpacity>
                </View>
                <Text style={[styles.settingsRowLabel, styles.rtl, { marginTop: 12, marginBottom: 8 }]}>
                  {rtlText('حجم خط الحديث')}
                </Text>
                <View style={[styles.fontPickerRow, styles.rowRtl]}>
                  {([
                    { key: 'sm', label: 'صغير' },
                    { key: 'md', label: 'متوسط' },
                    { key: 'lg', label: 'كبير' },
                  ] as const).map((opt) => (
                    <TouchableOpacity
                      key={opt.key}
                      onPress={() => updateFontSize(opt.key)}
                      style={[
                        styles.fontPickerBtn,
                        fontSizeKey === opt.key && styles.fontPickerBtnActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.fontPickerText,
                          fontSizeKey === opt.key && styles.fontPickerTextActive,
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              <View style={styles.settingsCard}>
                <Text style={[styles.settingsSectionTitle, styles.rtl]}>
                  {rtlText('🎬 شاشة البداية')}
                </Text>
                <View style={[styles.settingsRow, styles.rowRtl]}>
                  <Text style={styles.settingsRowLabel}>{rtlText('تظهر مرة واحدة عند أول فتح أو بعد إعادة الضبط')}</Text>
                  <TouchableOpacity
                    style={styles.settingsPillBtn}
                    onPress={async () => {
                      const nextHide = !hideSplashForever;
                      setHideSplashForever(nextHide);
                      await writeSplashPref(nextHide);
                    }}
                  >
                    <Text style={styles.settingsPillText}>
                      {hideSplashForever ? 'متوقف' : 'مفعل'}
                    </Text>
                  </TouchableOpacity>
                </View>
                <TouchableOpacity
                  style={[styles.settingsSecondaryBtn, { marginTop: 10 }]}
                  onPress={() => {
                    setShowSettings(false);
                    splashDismissedRef.current = false;
                    splashFinalOpacity.setValue(0);
                    setSplashSettled(false);
                    setShowSplash(true);
                  }}
                >
                  <Text style={styles.settingsSecondaryBtnText}>{rtlText('معاينة شاشة البداية الآن')}</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

    
      {/* SCHOLAR NOTEBOOK MODAL */}
      <ScholarNotebookModal
        visible={showBookmarksModal}
        onClose={() => {
          setShowBookmarksModal(false);
          setNotebookEditTarget(null);
        }}
        bookmarks={bookmarks}
        activeHadith={
          hadith
            ? {
                id: hadith.id_in_book,
                chapter: (isAr ? hadith.chapter_ar : hadith.chapter_en) || hadith.chapter_ar || '',
                snippet: (
                  isAr
                    ? hadith.matn_ar || hadith.arabic_full
                    : hadith.english_text || hadith.matn_ar
                ).slice(0, 140),
              }
            : null
        }
        initialEditId={notebookEditTarget}
        onClearInitialEdit={() => setNotebookEditTarget(null)}
        onSaveEntry={saveBookmarkEntry}
        onDeleteEntry={removeBookmark}
        onJumpToHadith={(id) => {
          setHadithId(id);
          setTab('today');
        }}
        isAr={isAr}
        isDark={isDark}
      />

      {/* QUICK HADITH SEARCH & JUMP MODAL */}
      <Modal
        visible={showQuickSearchModal}
        animationType="fade"
        transparent
        onRequestClose={() => { Keyboard.dismiss(); setShowQuickSearchModal(false); }}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: 'rgba(0,0,0,0.62)',
            justifyContent: 'flex-start',
            paddingTop: Platform.OS === 'ios' ? 54 : 24,
            paddingHorizontal: 12,
            paddingBottom: keyboardHeight > 0 ? keyboardHeight + 10 : 24,
          }}
        >
          <View
            style={[
              styles.settingsSheet,
              {
                borderRadius: 20,
                maxHeight: '100%',
                flexShrink: 1,
                borderWidth: 1,
              },
            ]}
          >
            <View style={[styles.settingsHeader, isAr && styles.rowRtl]}>
              <Text style={styles.settingsTitle}>
                {isAr ? rtlText('بحث سريع في الأحاديث') : 'Quick Search'}
              </Text>
              <TouchableOpacity
                style={styles.settingsCloseBtn}
                onPress={() => { Keyboard.dismiss(); setShowQuickSearchModal(false); }}
              >
                <Text style={styles.settingsCloseText}>✕</Text>
              </TouchableOpacity>
            </View>
            <View style={{ flexDirection: isAr ? 'row-reverse' : 'row', gap: 6, marginBottom: 8 }}>
              {([
                { key: 'text' as const, labelAr: 'النص', labelEn: 'Text' },
                { key: 'number' as const, labelAr: 'الرقم', labelEn: 'Number' },
                { key: 'narrator' as const, labelAr: 'الراوي', labelEn: 'Narrator' },
              ]).map((m) => {
                const active = quickMode === m.key;
                return (
                  <TouchableOpacity
                    key={m.key}
                    style={[styles.pill, active && styles.pillActive]}
                    onPress={() => {
                      setQuickMode(m.key);
                      runQuickSearch(quickQuery, m.key);
                    }}
                  >
                    <Text style={[styles.pillText, active && { color: isDark ? '#F4E4BC' : '#6E4E0A', fontWeight: '700' }]}>
                      {isAr ? m.labelAr : m.labelEn}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <View style={{ flexDirection: isAr ? 'row-reverse' : 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <TextInput
                style={[
                  styles.searchInput,
                  {
                    flex: 1,
                    marginBottom: 0,
                    textAlign: isAr ? 'right' : 'left',
                    writingDirection: isAr ? 'rtl' : 'ltr',
                  },
                ]}
                value={quickQuery}
                onChangeText={(t) => runQuickSearch(t)}
                keyboardType={quickMode === 'number' ? 'number-pad' : 'default'}
                placeholder={
                  quickMode === 'number'
                    ? (isAr ? `رقم الحديث (\u200E1–${maxHadithId}\u200E)` : `Hadith # (1–${maxHadithId})`)
                    : quickMode === 'narrator'
                      ? (isAr ? 'اسم الراوي...' : 'Narrator name...')
                      : (isAr ? 'اكتب كلمة من الحديث...' : 'Type a word from the hadith...')
                }
                placeholderTextColor={isDark ? '#8E98AD' : '#78716C'}
                returnKeyType="search"
                onSubmitEditing={handleQuickSubmit}
                inputAccessoryViewID={Platform.OS === 'ios' ? 'bukhariModalKbBar' : undefined}
                autoFocus
              />
              <TouchableOpacity
                onPress={() => Keyboard.dismiss()}
                style={{ paddingHorizontal: 12, paddingVertical: 11, borderRadius: 10, backgroundColor: '#B45309' }}
              >
                <Text style={{ color: '#FFF', fontWeight: '700', fontSize: 13 }}>
                  {isAr ? '⌄ إخفاء' : 'Hide'}
                </Text>
              </TouchableOpacity>
            </View>
            {quickMode === 'narrator' ? (
              <TouchableOpacity
                style={[
                  styles.miniHadithCard,
                  {
                    borderColor: '#B45309',
                    flexDirection: isAr ? 'row-reverse' : 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                  },
                ]}
                onPress={() => openNarratorSearchHandoff()}
              >
                <Text
                  style={[
                    { color: '#B45309', fontWeight: '700', flex: 1 },
                    isAr && { textAlign: 'right', writingDirection: 'rtl' },
                  ]}
                >
                  {quickQuery.trim()
                    ? (isAr ? rtlText(`ابحث عن «${quickQuery.trim()}» في قسم الرواة`) : `Search "${quickQuery.trim()}" in Narrators`)
                    : (isAr ? rtlText('انتقل إلى البحث في قسم الرواة') : 'Open Narrators search')}
                </Text>
                <Ionicons name="search-outline" size={18} color="#B45309" />
              </TouchableOpacity>
            ) : quickSearching ? (
              <Text style={[styles.narratorMeta, { textAlign: 'center', paddingVertical: 16 }]}>
                {isAr ? rtlText('جاري البحث...') : 'Searching...'}
              </Text>
            ) : quickOutOfRange ? (
              <Text style={[styles.narratorMeta, { textAlign: 'center', paddingVertical: 16 }]}>
                {isAr ? rtlText(`لا يوجد حديث بهذا الرقم. الأحاديث من 1 إلى ${maxHadithId}.`) : `No hadith with that number. Range is 1–${maxHadithId}.`}
              </Text>
            ) : quickQuery.trim().length > 0 && quickMode === 'text' && !/^\d+$/.test(normalizeDigits(quickQuery)) && normalizeDigits(quickQuery).length < 2 ? (
              <Text style={[styles.narratorMeta, { textAlign: 'center', paddingVertical: 16 }]}>
                {isAr ? rtlText('اكتب حرفين على الأقل.') : 'Type at least 2 characters.'}
              </Text>
            ) : quickQuery.trim().length > 0 && quickResults.length === 0 ? (
              <Text style={[styles.narratorMeta, { textAlign: 'center', paddingVertical: 16 }]}>
                {isAr ? rtlText('لا توجد نتائج مطابقة.') : 'No matching results.'}
              </Text>
            ) : (
              <ScrollView
                showsVerticalScrollIndicator={false}
                keyboardDismissMode="on-drag"
                keyboardShouldPersistTaps="handled"
                style={{ flexShrink: 1 }}
              >
                {quickResults.map((item) => (
                  <TouchableOpacity
                    key={item.id_in_book}
                    style={styles.miniHadithCard}
                    onPress={() => {
                      Keyboard.dismiss();
                      setHadithId(item.id_in_book);
                      setShowQuickSearchModal(false);
                      setTab('today');
                    }}
                  >
                    <Text style={[styles.miniHadithNum, isAr && styles.rtl]}>
                      {isAr
                        ? rtlText(`حديث رقم ${item.id_in_book}${item.chapter_ar ? ` — ${item.chapter_ar}` : ''}`)
                        : `Hadith #${item.id_in_book}${item.chapter_ar ? ` — ${item.chapter_ar}` : ''}`}
                    </Text>
                    <Text style={[styles.miniHadithText, isAr && styles.rtl]} numberOfLines={2}>
                      {isAr ? rtlText(item.matn_ar || item.arabic_full || '') : (item.matn_ar || item.arabic_full || '')}
                    </Text>
                  </TouchableOpacity>
                ))}
                {quickHasMore && (
                  <Text style={[styles.narratorMeta, { textAlign: 'center', paddingVertical: 10 }]}>
                    {isAr ? rtlText('عرض أول 30 نتيجة.') : 'Showing first 30 results.'}
                  </Text>
                )}
              </ScrollView>
            )}
          </View>
          {Platform.OS === 'ios' && (
            <InputAccessoryView nativeID="bukhariModalKbBar">
              <View
                style={{
                  backgroundColor: isDark ? '#1E2430' : '#F3F4F6',
                  borderTopWidth: 1,
                  borderColor: isDark ? '#333C4D' : '#D1D5DB',
                  paddingHorizontal: 14,
                  paddingVertical: 8,
                  flexDirection: 'row',
                  justifyContent: 'flex-end',
                }}
              >
                <TouchableOpacity
                  onPress={() => Keyboard.dismiss()}
                  style={{ paddingHorizontal: 14, paddingVertical: 6, borderRadius: 8, backgroundColor: '#B45309' }}
                >
                  <Text style={{ color: '#FFF', fontWeight: '700', fontSize: 13 }}>⌄ إخفاء لوحة المفاتيح</Text>
                </TouchableOpacity>
              </View>
            </InputAccessoryView>
          )}
        </View>
      </Modal>

          {Platform.OS === 'ios' && (
        <InputAccessoryView nativeID="bukhariMainKbBar">
          <View
            style={{
              backgroundColor: isDark ? '#1E2430' : '#F3F4F6',
              borderTopWidth: 1,
              borderColor: isDark ? '#333C4D' : '#D1D5DB',
              paddingHorizontal: 14,
              paddingVertical: 8,
              flexDirection: 'row',
              justifyContent: 'flex-end',
            }}
          >
            <TouchableOpacity
              onPress={() => Keyboard.dismiss()}
              style={{ paddingHorizontal: 14, paddingVertical: 6, borderRadius: 8, backgroundColor: '#B45309' }}
            >
              <Text style={{ color: '#FFF', fontWeight: '700', fontSize: 13 }}>⌄ إخفاء لوحة المفاتيح</Text>
            </TouchableOpacity>
          </View>
        </InputAccessoryView>
      )}

    
      <FeedbackFab
        hideFab={true}
        externalOpen={showFeedback}
        onExternalClose={() => setShowFeedback(false)}
        isAr={isAr}
        isDark={isDark}
        tab={tab}
        showSplash={showSplash || showMilestones || showAppGuide}
        hadithId={hadithId}
        hadithChapter={(hadith as any)?.chapter_ar || (hadith as any)?.chapter_en || null}
        selectedNarrator={selectedNarrator}
        narratorView={narratorView}
      />
      <QuickGuideModal
        isAr={isAr}
        isDark={isDark}
        tab={tab}
        showSplash={showSplash || showMilestones || showAppGuide}
      />
      <ShareHadithModal
        visible={showShareModal}
        onClose={() => setShowShareModal(false)}
        hadith={hadith}
        isAr={isAr}
        isDark={isDark}
      />
      <TimelineExportModal
        data={timelineExport}
        onClose={() => setTimelineExport(null)}
        isAr={isAr}
        isDark={isDark}
        fmtHijri={fmtHijri}
      />
      <MilestonesModal
        visible={showMilestones}
        onClose={() => setShowMilestones(false)}
        isAr={isAr}
        isDark={isDark}
        readCount={readIds.length}
        totalHadiths={maxHadithId || 7277}
        booksCompleted={booksCompleted}
        totalBooks={Object.keys(chapterHadithMap).length || 97}
        bookmarkCount={bookmarks.length}
        noteCount={noteCount}
        shareCount={shareCount}
        randomSeenCount={randomSeenIds.length}
        streakDays={streakDays}
        bestStreak={bestStreak}
      />
      <ReaderLogModal
        visible={showReaderLog}
        onClose={() => setShowReaderLog(false)}
        entries={readerLog}
        readCount={readIds.length}
        maxHadithId={maxHadithId}
        isAr={isAr}
        isDark={isDark}
        onSelectEntry={(entry) => {
          setShowReaderLog(false);
          if (entry.type === 'hadith') {
            setHadithSource('sequential');
            setSeqHadithId(entry.id);
            setHadithId(entry.id);
            setSelectedBook(null);
            setSelectedNarrator(null);
            setTab('today');
          } else {
            setTab('narrators');
            setNarratorView('all');
            setNarratorFromHadith(false);
            openNarratorProfile(entry.id);
          }
        }}
        onClearLog={clearReaderLog}
      />

      {!!hadith && (
        <SplitReviewModal
          visible={showSplitReview}
          onClose={() => setShowSplitReview(false)}
          hadithId={hadith.id_in_book}
          arabicFull={hadith.arabic_full}
          shippedSanad={hadith.sanad_ar || ''}
          shippedMatn={hadith.matn_ar || hadith.arabic_full}
          activeOverride={
            splitOverrides[hadith.id_in_book] &&
            splitOverrides[hadith.id_in_book].origFingerprint === fingerprintSanad(hadith.sanad_ar || '')
              ? splitOverrides[hadith.id_in_book]
              : undefined
          }
          logEntries={splitLog}
          isAr={isAr}
          isDark={isDark}
          onSaveOverride={saveSplitOverride}
          onRevertOverride={revertSplitOverride}
        />
      )}

      <NarratorAnalyticsModal
        visible={showNarratorAnalytics}
        onClose={() => setShowNarratorAnalytics(false)}
        rows={narratorAnalyticsRows}
        activeBucket={countBucket}
        onSelectBucket={(b) => setCountBucket(b)}
        onOpenNarrator={(id) => {
          setTab('narrators');
          setNarratorView('all');
          setNarratorFromHadith(false);
          openNarratorProfile(id);
        }}
        isAr={isAr}
        isDark={isDark}
      />

      <AppGuideModal
        visible={showAppGuide}
        onClose={() => setShowAppGuide(false)}
        isAr={isAr}
        isDark={isDark}
      />
</SafeAreaView></SafeAreaProvider>
  );
}

export default function App() {
  return (
    <Suspense
      fallback={
        <View style={styles.loading}>
          <ActivityIndicator size="large" color="#C9A227" />
          <Text style={{ color: '#fff', marginTop: 12 }}>جارٍ تحميل صحيح البخاري...</Text>
        </View>
      }
    >
      <SQLiteProvider
        databaseName="bukhari_v26.db"
        assetSource={{ assetId: require('./assets/db/bukhari.db'), forceOverwrite: true }}
      >
        <MainApp />
      </SQLiteProvider>
    </Suspense>
  );
}

const createStyles = (isDark: boolean) => {
  const c = isDark
    ? {
        bg: '#12151C',
        bar: '#161A23',
        card: '#1B202B',
        surfaceAlt: '#232834',
        btnBg: '#252C3B',
        border: '#2E3646',
        borderSubtle: '#232834',
        borderSoft: '#262D3B',
        text: '#FFFFFF',
        textBody: '#D6DBE5',
        textSoft: '#E2E7F0',
        textMeta: '#B8C2D6',
        textMuted: '#8E98AD',
        sanadText: '#A9B4C9',
        sanadBg: '#141820',
        gold: '#C9A227',
        goldBright: '#D4AF37',
        goldText: '#F4E4BC',
        onGold: '#12151C',
        tahwilBg: '#2A2212',
        tahwilText: '#F5D061',
        prophetBg: '#2B2412',
        bukhariBg: '#1B2538',
        bukhariBorder: '#4A6FA5',
        bukhariText: '#D6E4FF',
        noteBg: '#262115',
        pillActiveBg: '#292418',
        guideActiveBg: '#252116',
        legendBg: '#171C26',
        rankBg: '#142B1E',
        rankBorder: '#27593B',
        rankText: '#86EFAC',
        timelineBg: '#171C26',
        timelineBorder: '#2B3445',
        timelineTrack: '#2A3344',
        jarhBg: '#1F2634',
        jarhScholar: '#FDBA74',
      }
    : {
        bg: '#F3EFE6',
        bar: '#ECE6DA',
        card: '#FCF9F2',
        surfaceAlt: '#E6DEC8',
        btnBg: '#E4DCCB',
        border: '#D5CBB8',
        borderSubtle: '#DDD4C3',
        borderSoft: '#DED5C5',
        text: '#1C1917',
        textBody: '#292524',
        textSoft: '#292524',
        textMeta: '#44403C',
        textMuted: '#6B655D',
        sanadText: '#44403C',
        sanadBg: '#EFE9DC',
        gold: '#9A7214',
        goldBright: '#9A7214',
        goldText: '#6E4E0A',
        onGold: '#FFFFFF',
        tahwilBg: '#F4EBD2',
        tahwilText: '#78550B',
        prophetBg: '#F4EBD2',
        bukhariBg: '#E4ECF7',
        bukhariBorder: '#4A6FA5',
        bukhariText: '#1E3A5F',
        noteBg: '#F6EFE0',
        pillActiveBg: '#EFE5CC',
        guideActiveBg: '#F4EBD2',
        legendBg: '#ECE5D6',
        rankBg: '#E6F4EA',
        rankBorder: '#B7DFC2',
        rankText: '#1B5E20',
        timelineBg: '#FAF6EE',
        timelineBorder: '#DDD3C0',
        timelineTrack: '#DFD6C5',
        jarhBg: '#F7F2E8',
        jarhScholar: '#8C3210',
      };

  return StyleSheet.create({
    container: { flex: 1, backgroundColor: c.bg },
    loading: { flex: 1, backgroundColor: c.bg, justifyContent: 'center', alignItems: 'center' },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, backgroundColor: c.bar, borderBottomWidth: 1, borderBottomColor: c.borderSubtle },
    headerTitle: { color: c.goldText, fontSize: 18, fontWeight: '700', textAlign: 'center', flex: 1 },
    headerSpacer: { width: 52 },
    langBtn: { backgroundColor: c.surfaceAlt, width: 52, paddingVertical: 6, borderRadius: 8, alignItems: 'center', borderWidth: 1, borderColor: c.border },
    langBtnText: { color: c.goldText, fontWeight: '700' },
    stickyActionBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10, backgroundColor: c.bar, borderBottomWidth: 1, borderBottomColor: c.borderSubtle },
    stickyTitle: { color: c.goldText, fontSize: 15, fontWeight: '700', flex: 1, textAlign: 'center' },
    stickyFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10, backgroundColor: c.bar, borderTopWidth: 1, borderTopColor: c.borderSubtle },
    stickyCounter: { color: c.textMuted, fontSize: 13, fontWeight: '600' },
    homeBtn: { backgroundColor: c.btnBg, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8 },
    homeBtnText: { color: c.gold, fontWeight: '700', fontSize: 13 },
    storyToggleRow: { flexDirection: 'row', gap: 12, paddingHorizontal: 18, paddingTop: 14, paddingBottom: 6 },
    storyToggleBtn: { flex: 1, paddingVertical: 14, paddingHorizontal: 10, borderRadius: 14, backgroundColor: c.card, borderWidth: 1.5, borderColor: c.border, alignItems: 'center', shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 4, elevation: 2 },
    storyToggleActive: { backgroundColor: c.goldBright, borderColor: c.goldBright },
    storyToggleText: { color: c.text, fontSize: 16, fontWeight: '700' },
    storyToggleTextActive: { color: c.onGold, fontSize: 16, fontWeight: '800' },
    tahwilBadge: { backgroundColor: c.tahwilBg, borderWidth: 1, borderColor: c.goldBright, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 6, marginVertical: 10 },
    tahwilText: { color: c.tahwilText, fontSize: 13, fontWeight: '700', textAlign: 'center' },
    storyWrap: { flexGrow: 1, justifyContent: 'center', padding: 20 },
    storyCard: { backgroundColor: c.card, borderRadius: 20, overflow: 'hidden', borderWidth: 1, borderColor: c.border },
    storyImage: { width: '100%', height: STORY_IMG_HEIGHT, backgroundColor: c.bg, position: 'relative', overflow: 'hidden' },
    storyCardBody: { padding: 22 },
    hijriTag: { color: c.gold, fontSize: 13, fontWeight: '700', marginBottom: 12, textAlign: 'center' },
    storyTitle: { color: c.text, fontSize: 24, fontWeight: '700', marginBottom: 14 },
    storyBody: { color: c.textBody, fontSize: 17, lineHeight: 33, marginBottom: 24 },
    storyNav: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 },
    navBtn: { backgroundColor: c.btnBg, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10, minWidth: 90, alignItems: 'center' },
    navSpacer: { minWidth: 90 },
    navBtnText: { color: c.goldText, fontWeight: '600' },
    ctaBtn: { backgroundColor: c.gold },
    ctaBtnText: { color: c.onGold, fontWeight: '700' },
    swipeHint: { color: c.textMuted, fontSize: 13 },
    content: { padding: 16 },
    hadithCard: { backgroundColor: c.card, borderRadius: 18, padding: 20, borderWidth: 1, borderColor: c.border },
    chapterBanner: { backgroundColor: c.surfaceAlt, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, marginBottom: 12, borderWidth: 1, borderColor: c.border },
    chapterBannerText: { color: c.goldText, fontSize: 14, fontWeight: '700' },
    chainChapterTitle: { color: c.gold, fontSize: 13, fontWeight: '700', textAlign: 'center', marginBottom: 12, paddingHorizontal: 10 },
    hadithNum: { color: c.gold, fontWeight: '700', marginBottom: 12 },
    matnAr: { color: c.text, fontSize: 20, lineHeight: 34, marginBottom: 16 },
    matnEn: { color: c.textSoft, fontSize: 16, lineHeight: 26, marginBottom: 16 },
    engNarrator: { color: c.gold, fontSize: 14, fontStyle: 'italic', marginBottom: 8 },
    sanadToggle: { backgroundColor: c.btnBg, padding: 10, borderRadius: 10, alignItems: 'center', marginBottom: 10 },
    sanadToggleText: { color: c.goldText, fontWeight: '600' },
    sanadBox: { color: c.sanadText, fontSize: 15, lineHeight: 26, backgroundColor: c.sanadBg, padding: 12, borderRadius: 10, marginBottom: 12 },
    segmentRow: { flexDirection: 'row', backgroundColor: c.card, borderRadius: 12, padding: 4, marginBottom: 10, borderWidth: 1, borderColor: c.border },
    segmentBtn: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 8 },
    segmentActive: { backgroundColor: c.gold },
    segmentText: { color: c.text, fontWeight: '700', fontSize: 13 },
    segmentTextActive: { color: c.onGold, fontWeight: '700', fontSize: 13 },
    legendBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: c.legendBg, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, marginBottom: 12, borderWidth: 1, borderColor: c.borderSoft },
    legendText: { color: c.textMeta, fontSize: 11.5, fontWeight: '600' },
    infoBtn: { width: 22, height: 22, borderRadius: 11, backgroundColor: c.gold, justifyContent: 'center', alignItems: 'center' },
    infoBtnText: { color: c.onGold, fontWeight: '900', fontSize: 13 },
    guideCard: { backgroundColor: c.card, borderRadius: 12, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: c.border },
    guideCardActive: { borderColor: c.gold, backgroundColor: c.guideActiveBg },
    guideCardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
    guideCardTitle: { color: c.text, fontSize: 14, fontWeight: '700' },
    guideCardDesc: { color: c.sanadText, fontSize: 12, lineHeight: 18 },
    treeWrap: { paddingBottom: 30, alignItems: 'center' },
    prophetNode: { backgroundColor: c.prophetBg, borderColor: c.gold, borderWidth: 1.5, paddingHorizontal: 22, paddingVertical: 12, borderRadius: 24 },
    prophetText: { color: c.goldText, fontSize: 17, fontWeight: '700' },
    treeBranch: { alignItems: 'center', width: '100%' },
    treeLine: { width: 2, height: 18, backgroundColor: c.gold, opacity: 0.6 },
    treeArrow: { color: c.gold, fontSize: 10, marginTop: -3, marginBottom: 2 },
    chainCard: { width: '100%', backgroundColor: c.card, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: c.border },
    chainCardUnmatched: { opacity: 0.75, borderStyle: 'dashed' },
    chainCardRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    chainBadge: { fontSize: 16 },
    chainName: { color: c.text, fontSize: 16, fontWeight: '600' },
    chainGrade: { color: c.textMuted, fontSize: 12, marginTop: 2 },
    tapHint: { color: c.gold, fontSize: 12, fontWeight: '600' },
    bukhariNode: { backgroundColor: c.bukhariBg, borderColor: c.bukhariBorder, borderWidth: 1.5, paddingHorizontal: 22, paddingVertical: 10, borderRadius: 20 },
    bukhariText: { color: c.bukhariText, fontSize: 15, fontWeight: '700' },
    emptyChain: { color: c.textMuted, textAlign: 'center', marginVertical: 20 },
    backBtn: { backgroundColor: c.btnBg, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8 },
    backBtnText: { color: c.goldText, fontWeight: '600', fontSize: 13 },
    bioCard: { backgroundColor: c.card, borderRadius: 16, padding: 18, borderWidth: 1, borderColor: c.border, marginBottom: 14 },
    bioName: { color: c.text, fontSize: 20, fontWeight: '700', marginBottom: 6 },
    bioSubName: { color: c.gold, fontSize: 15, marginBottom: 8 },
    bioMeta: { color: c.textMeta, fontSize: 14, marginTop: 4 },
    noteBox: { backgroundColor: c.noteBg, borderColor: c.gold, borderWidth: 1, borderRadius: 12, padding: 12, marginTop: 12 },
    noteTitle: { color: c.goldText, fontWeight: '700', marginBottom: 4 },
    noteText: { color: c.textSoft, fontSize: 14, lineHeight: 22 },
    noteContext: { color: c.sanadText, fontSize: 13, marginTop: 6, fontStyle: 'italic' },
    sectionHeader: { color: c.goldText, fontSize: 16, fontWeight: '700', marginBottom: 10 },
    topicRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: c.card, padding: 14, borderRadius: 12, marginBottom: 8, borderWidth: 1, borderColor: c.borderSoft },
    topicTitle: { color: c.text, fontSize: 15, fontWeight: '600', flex: 1 },
    countBadge: { backgroundColor: c.btnBg, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
    countBadgeText: { color: c.gold, fontWeight: '700', fontSize: 12 },
    hadithCountPill: { backgroundColor: c.surfaceAlt, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, marginHorizontal: 6 },
    hadithCountText: { color: c.goldText, fontSize: 12, fontWeight: '700' },
    miniHadithCard: { backgroundColor: c.card, padding: 14, borderRadius: 12, marginBottom: 10, borderWidth: 1, borderColor: c.borderSoft },
    miniHadithNum: { color: c.gold, fontSize: 12, fontWeight: '700', marginBottom: 6 },
    miniHadithText: { color: c.textBody, fontSize: 14, lineHeight: 22 },
    searchInput: { backgroundColor: c.card, color: c.text, padding: 12, borderRadius: 10, marginBottom: 10, borderWidth: 1, borderColor: c.border },
    filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 },
    pill: { backgroundColor: c.card, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 16, borderWidth: 1, borderColor: c.border },
    pillActive: { borderColor: c.gold, backgroundColor: c.pillActiveBg },
    pillText: { color: c.textSoft, fontSize: 12 },
    narratorCard: { backgroundColor: c.card, padding: 14, borderRadius: 12, marginBottom: 8, borderWidth: 1, borderColor: c.borderSoft },
    narratorRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    narratorName: { color: c.text, fontSize: 15, fontWeight: '600', marginBottom: 4 },
    narratorMeta: { color: c.textMuted, fontSize: 12 },
    tabBar: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: c.borderSubtle, backgroundColor: c.bar, paddingVertical: 12 },
    tabItem: { flex: 1, alignItems: 'center' },
    tabText: { color: c.textMuted, fontWeight: '600' },
    tabActive: { color: c.gold },
    jumpRow: { flexDirection: 'row', gap: 8, marginBottom: 10 },
    jumpInput: { flex: 1, backgroundColor: c.card, color: c.text, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 10, borderWidth: 1, borderColor: c.border },
    jumpBtn: { backgroundColor: c.gold, paddingHorizontal: 16, justifyContent: 'center', borderRadius: 10 },
    jumpBtnText: { color: c.onGold, fontWeight: '700', fontSize: 13 },
    bookCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: c.card, padding: 14, borderRadius: 12, marginBottom: 8, borderWidth: 1, borderColor: c.borderSoft },
    bookNumBadge: { width: 34, height: 34, borderRadius: 17, backgroundColor: c.surfaceAlt, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: c.border },
    bookNumText: { color: c.gold, fontWeight: '700', fontSize: 13 },
    bookTitle: { color: c.text, fontSize: 15, fontWeight: '600', marginBottom: 4 },
    bookMeta: { color: c.textMuted, fontSize: 12 },
    rtl: { textAlign: 'right', writingDirection: 'rtl', width: '100%' },
    rowRtl: { flexDirection: 'row-reverse' },
    rankPill: { marginTop: 8, padding: 10, borderRadius: 10, backgroundColor: c.rankBg, borderWidth: 1, borderColor: c.rankBorder },
    rankPillText: { fontSize: 14, color: c.rankText, fontWeight: '600', lineHeight: 22 },
    timelineBox: { marginTop: 4, padding: 12, borderRadius: 12, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E5E7EB' },
    timelineTitle: { fontSize: 15, fontWeight: '700', color: '#111827', marginBottom: 8 },
    timelineAxis: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8, paddingBottom: 4, borderBottomWidth: 1, borderBottomColor: '#E5E7EB' },
    timelineAxisText: { fontSize: 11, color: '#4B5563', fontWeight: '600' },
    timelineRow: { marginBottom: 10 },
    timelineLabelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 3 },
    timelineRoleTag: { fontSize: 11, color: '#374151', fontWeight: '700' },
    timelineName: { fontSize: 13, fontWeight: '700', color: '#111827', flex: 1, marginLeft: 8 },
    timelineTrack: { height: 11, borderRadius: 6, backgroundColor: '#E5E7EB', overflow: 'hidden', position: 'relative' },
    timelineBar: { position: 'absolute', top: 0, bottom: 0, borderRadius: 5 },
    timelineYears: { fontSize: 10, color: '#4B5563', fontWeight: '600', marginTop: 2, textAlign: 'right' },
    jarhCard: { marginTop: 8, padding: 10, borderRadius: 10, backgroundColor: c.jarhBg, borderWidth: 1, borderColor: c.border },
    jarhScholar: { fontSize: 13, fontWeight: '700', color: c.jarhScholar, marginBottom: 4 },
    jarhVerdict: { fontSize: 14, color: c.textBody, lineHeight: 22 },
    slideControls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10, paddingTop: 8 },
    slideArrowBtn: { width: 42, height: 42, borderRadius: 21, backgroundColor: c.btnBg, borderWidth: 1, borderColor: c.border, justifyContent: 'center', alignItems: 'center' },
    slideArrowDisabled: { opacity: 0.28 },
    slideArrowText: { color: c.goldText, fontSize: 26, fontWeight: '700', lineHeight: 28 },
    slideDots: { flexDirection: 'row', alignItems: 'center', gap: 7 },
    slideDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: c.border },
    slideDotActive: { width: 24, height: 8, borderRadius: 4, backgroundColor: c.gold },
    stickyStartBar: { paddingHorizontal: 18, paddingVertical: 12, backgroundColor: c.bar, borderTopWidth: 1, borderTopColor: c.borderSubtle },
    stickyStartBtn: { backgroundColor: c.gold, paddingVertical: 14, borderRadius: 14, alignItems: 'center', shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 6, elevation: 3 },
    stickyStartBtnText: { color: c.onGold, fontSize: 16, fontWeight: '800' },
    settingsBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.62)', justifyContent: 'flex-end' },
    settingsSheet: { backgroundColor: c.bg, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: '85%', borderTopWidth: 1, borderColor: c.border },
    settingsHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
    settingsTitle: { color: c.goldText, fontSize: 19, fontWeight: '800' },
    settingsCloseBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: c.btnBg, justifyContent: 'center', alignItems: 'center' },
    settingsCloseText: { color: c.text, fontSize: 16, fontWeight: '700' },
    settingsCard: { backgroundColor: c.card, borderRadius: 16, padding: 16, marginBottom: 14, borderWidth: 1, borderColor: c.border },
    settingsSectionTitle: { color: c.gold, fontSize: 15, fontWeight: '800', marginBottom: 12 },
    progressTrack: { height: 10, borderRadius: 5, backgroundColor: c.surfaceAlt, overflow: 'hidden', marginBottom: 14 },
    progressFill: { height: '100%', backgroundColor: c.gold, borderRadius: 5 },
    statsGrid: { flexDirection: 'row', gap: 8, marginBottom: 14 },
    statTile: { flex: 1, backgroundColor: c.surfaceAlt, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 6, alignItems: 'center', borderWidth: 1, borderColor: c.border },
    statValue: { color: c.text, fontSize: 16, fontWeight: '800', marginBottom: 2 },
    statLabel: { color: c.textMuted, fontSize: 11, fontWeight: '600' },
    settingsActionRow: { flexDirection: 'row', gap: 10 },
    settingsPrimaryBtn: { flex: 2, backgroundColor: c.gold, paddingVertical: 11, borderRadius: 10, alignItems: 'center' },
    settingsPrimaryBtnText: { color: c.onGold, fontSize: 14, fontWeight: '800' },
    settingsDangerBtn: { flex: 1, backgroundColor: c.btnBg, paddingVertical: 11, borderRadius: 10, alignItems: 'center', borderWidth: 1, borderColor: '#DC2626' },
    settingsDangerBtnText: { color: '#EF4444', fontSize: 13, fontWeight: '700' },
    settingsRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    settingsRowLabel: { color: c.textBody, fontSize: 14, fontWeight: '600' },
    settingsPillBtn: { backgroundColor: c.btnBg, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: c.border },
    settingsPillText: { color: c.goldText, fontSize: 13, fontWeight: '700' },
    fontPickerRow: { flexDirection: 'row', gap: 8 },
    fontPickerBtn: { flex: 1, paddingVertical: 9, borderRadius: 10, backgroundColor: c.surfaceAlt, alignItems: 'center', borderWidth: 1, borderColor: c.border },
    fontPickerBtnActive: { backgroundColor: c.gold, borderColor: c.gold },
    fontPickerText: { color: c.text, fontSize: 13, fontWeight: '700' },
    fontPickerTextActive: { color: c.onGold, fontSize: 13, fontWeight: '800' },
    settingsSecondaryBtn: { backgroundColor: c.surfaceAlt, paddingVertical: 11, borderRadius: 10, alignItems: 'center', borderWidth: 1, borderColor: c.border },
    settingsSecondaryBtnText: { color: c.goldText, fontSize: 13, fontWeight: '700' },
    themeBtn: { backgroundColor: isDark ? '#232834' : '#1E293B', width: 48, paddingVertical: 6, borderRadius: 10, alignItems: 'center', borderWidth: 1.5, borderColor: isDark ? '#C9A227' : '#9A7214' },
    themeBtnText: { fontSize: 17, color: '#FDE68A' },
    overallProgressWrap: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 8, backgroundColor: c.bar, borderBottomWidth: 1, borderBottomColor: c.borderSubtle },
    overallProgressTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
    overallProgressLabel: { color: c.textMeta, fontSize: 12, fontWeight: '700' },
    overallProgressPct: { color: c.gold, fontSize: 12, fontWeight: '800' },
    overallProgressTrack: { height: 6, borderRadius: 3, backgroundColor: c.surfaceAlt, overflow: 'hidden' },
    overallProgressFill: { height: '100%', backgroundColor: c.gold, borderRadius: 3 },
    readingActionBar: { flexWrap: 'wrap', rowGap: 6, flexDirection: 'row', gap: 6, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: c.bar, borderTopWidth: 1, borderTopColor: c.borderSubtle },
    readingActionBtn: { flex: 1, paddingVertical: 8, paddingHorizontal: 4, borderRadius: 10, backgroundColor: c.card, borderWidth: 1, borderColor: c.border, alignItems: 'center', justifyContent: 'center' },
    readingActionBtnActive: { backgroundColor: c.gold, borderColor: c.gold },
    readingActionText: { color: c.text, fontSize: 11.5, fontWeight: '700' },
    readingActionTextActive: { color: c.onGold, fontSize: 11.5, fontWeight: '800' },
    bookmarkItemCard: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: c.card, padding: 12, borderRadius: 12, marginBottom: 10, borderWidth: 1, borderColor: c.border },
    bookmarkRemoveBtn: { width: 28, height: 28, borderRadius: 14, backgroundColor: c.surfaceAlt, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: c.border },
    bookmarkRemoveText: { color: '#EF4444', fontSize: 13, fontWeight: '800' },
    backToHadithBar: { flexDirection: 'row', justifyContent: 'flex-start', paddingHorizontal: 14, paddingTop: 8, paddingBottom: 4, backgroundColor: c.bg },
    backToHadithBtn: { backgroundColor: c.card, borderWidth: 1, borderColor: c.gold, paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20 },
    backToHadithText: { color: c.goldText, fontSize: 13, fontWeight: '800' },
    timelineLegendRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 8 },
    timelineLegendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    timelineLegendDot: { width: 10, height: 10, borderRadius: 5 },
    timelineLegendText: { fontSize: 11, color: '#4B5563', fontWeight: '600' },
    timelineMetaFoot: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 2 },
    timelineOverlapBadge: { fontSize: 11, color: '#B45309', fontWeight: '700' },
  });
};
let styles = createStyles(true);

export const IMAM_BUKHARI_VERSE_TASHKEEL =
  'يَرْفَعِ اللَّهُ الَّذِينَ آمَنُوا مِنكُمْ وَالَّذِينَ أُوتُوا الْعِلْمَ دَرَجَاتٍ';
export const IMAM_BUKHARI_STORY_INTRO_TASHKEEL =
  'وُلِدَ الإِمَامُ مُحَمَّدُ بْنُ إِسْمَاعِيلَ الْبُخَارِيُّ رَحِمَهُ اللَّهُ فِي بُخَارَى، وَارْتَحَلَ فِي طَلَبِ الْعِلْمِ وَالْحَدِيثِ حَتَّى صَنَّفَ «الصَّحِيحَ».';
