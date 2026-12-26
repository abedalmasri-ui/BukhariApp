import React, { useMemo, useRef, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Sharing from 'expo-sharing';
import { captureRef } from 'react-native-view-shot';

export type MilestonesProps = {
  visible: boolean;
  onClose: () => void;
  isAr: boolean;
  isDark: boolean;
  readCount: number;
  totalHadiths: number;
  booksCompleted: number;
  totalBooks: number;
  bookmarkCount: number;
  noteCount: number;
  shareCount: number;
  randomSeenCount: number;
  streakDays: number;
  bestStreak: number;
};

type BadgeDef = {
  id: string;
  cat: 'reading' | 'books' | 'streak' | 'study' | 'share' | 'random';
  icon: string;
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
  unitAr: string;
  unitEn: string;
  target: number;
  current: number;
};

type ShareTarget =
  | { kind: 'overall' }
  | { kind: 'badge'; badge: BadgeDef };

const CAT_LABELS: Record<BadgeDef['cat'], { ar: string; en: string }> = {
  reading: { ar: 'أوسمة القراءة', en: 'Reading Milestones' },
  books: { ar: 'ختم الكتب', en: 'Books Completed' },
  streak: { ar: 'المداومة اليومية', en: 'Daily Streak' },
  study: { ar: 'الدفتر والملاحظات', en: 'Study & Notes' },
  random: { ar: 'استكشاف حديث اليوم', en: 'Random Hadith Discovery' },
  share: { ar: 'نشر العلم', en: 'Sharing Knowledge' },
};

const CAT_ORDER: BadgeDef['cat'][] = ['reading', 'books', 'streak', 'study', 'random', 'share'];

const HOW_TO_UNLOCK = [
  { icon: '📖', ar: 'القراءة: يُحتسب الحديث عند البقاء في صفحته 3 ثوانٍ على الأقل.', en: 'Reading: A hadith counts once you stay on it for at least 3 seconds.' },
  { icon: '📚', ar: 'ختم الكتب: يُفتح الوسام عند قراءة جميع أحاديث الكتاب الواحد.', en: 'Books: Unlocks when every hadith in a chapter/book is read.' },
  { icon: '🔥', ar: 'المداومة: اقرأ حديثاً واحداً على الأقل كل يوم متتالٍ لبناء السلسلة.', en: 'Streaks: Read at least 1 hadith on consecutive calendar days.' },
  { icon: '📝', ar: 'الدفتر: احفظ الأحاديث أو أضف ملاحظاتك الشخصية داخل الدفتر.', en: 'Study: Bookmark hadiths or save personal notes in the Notebook.' },
  { icon: '🎲', ar: 'حديث اليوم: تصفّح أحاديث عشوائية مختلفة دون تكرار.', en: 'Random: Explore unique random hadiths via Today’s Hadith.' },
  { icon: '📤', ar: 'نشر العلم: شارك الأحاديث مع غيرك من داخل شاشة الحديث.', en: 'Sharing: Share hadiths with others from the reading screen.' },
];

const fmtNum = (n: number): string => n.toLocaleString('en-US');

const formatArCount = (n: number, cat: BadgeDef['cat'], badgeId: string): string => {
  if (cat === 'reading' || cat === 'random') {
    if (n === 1) return 'حديث واحد';
    if (n === 2) return 'حديثان';
    const r = n % 100;
    if (r >= 3 && r <= 10) return `${fmtNum(n)} أحاديث`;
    if (r >= 11 && r <= 99) return `${fmtNum(n)} حديثاً`;
    return `${fmtNum(n)} حديث`;
  }
  if (cat === 'books') {
    if (n === 1) return 'كتاب واحد';
    if (n === 2) return 'كتابان';
    const r = n % 100;
    if (r >= 3 && r <= 10) return `${fmtNum(n)} كتب`;
    if (r >= 11 && r <= 99) return `${fmtNum(n)} كتاباً`;
    return `${fmtNum(n)} كتاب`;
  }
  if (cat === 'streak') {
    if (n === 1) return 'يوم واحد';
    if (n === 2) return 'يومان';
    const r = n % 100;
    if (r >= 3 && r <= 10) return `${fmtNum(n)} أيام`;
    if (r >= 11 && r <= 99) return `${fmtNum(n)} يوماً`;
    return `${fmtNum(n)} يوم`;
  }
  if (cat === 'study') {
    if (badgeId === 'n1') return n === 1 ? 'محفوظة واحدة' : `${fmtNum(n)} محفوظات`;
    if (n === 1) return 'ملاحظة واحدة';
    if (n === 2) return 'ملاحظتان';
    const r = n % 100;
    if (r >= 3 && r <= 10) return `${fmtNum(n)} ملاحظات`;
    return `${fmtNum(n)} ملاحظة`;
  }
  if (n === 1) return 'مشاركة واحدة';
  if (n === 2) return 'مشاركتان';
  const r = n % 100;
  if (r >= 3 && r <= 10) return `${fmtNum(n)} مشاركات`;
  return `${fmtNum(n)} مشاركة`;
};

export default function MilestonesModal({
  visible,
  onClose,
  isAr,
  isDark,
  readCount,
  totalHadiths,
  booksCompleted,
  totalBooks,
  bookmarkCount,
  noteCount,
  shareCount,
  randomSeenCount,
  streakDays,
  bestStreak,
}: MilestonesProps) {
  const [showRules, setShowRules] = useState(false);
  const [shareTarget, setShareTarget] = useState<ShareTarget | null>(null);
  const shareCardRef = useRef<any>(null);
  const [sharingImg, setSharingImg] = useState(false);

  const safeTotal = Math.max(1, totalHadiths);
  const safeBooks = Math.max(1, totalBooks);
  const pct = Math.min(100, (readCount / safeTotal) * 100);
  const pctStr = isAr ? `\u200E${pct.toFixed(1)}%\u200E` : `${pct.toFixed(1)}%`;

  const colors = isDark
    ? {
        bg: '#131D1A',
        card: '#1A2824',
        cardLocked: '#15201D',
        border: '#2D473E',
        gold: '#D4A359',
        emerald: '#2E7D5B',
        track: '#0E1614',
        text: '#F5F1E6',
        sub: '#A8B5AF',
        muted: '#6E7F78',
      }
    : {
        bg: '#FAF7F0',
        card: '#FFFFFF',
        cardLocked: '#F3EEE2',
        border: '#DFD5C0',
        gold: '#B68535',
        emerald: '#2E7D5B',
        track: '#E6DEC9',
        text: '#1C2420',
        sub: '#5E6B64',
        muted: '#8E9993',
      };

  const badges = useMemo<BadgeDef[]>(
    () => [
      // Reading
      { id: 'r1', cat: 'reading', icon: '🌱', titleAr: 'البداية المباركة', titleEn: 'First Step', descAr: 'قراءة أول حديث', descEn: 'Read 1 hadith', unitAr: 'حديث', unitEn: 'hadith', target: 1, current: readCount },
      { id: 'r10', cat: 'reading', icon: '📖', titleAr: 'عشرة أحاديث', titleEn: 'Ten Hadiths', descAr: 'قراءة 10 أحاديث', descEn: 'Read 10 hadiths', unitAr: 'أحاديث', unitEn: 'hadiths', target: 10, current: readCount },
      { id: 'r50', cat: 'reading', icon: '🕯️', titleAr: 'طالب علم', titleEn: 'Seeker of Knowledge', descAr: 'قراءة 50 حديثاً', descEn: 'Read 50 hadiths', unitAr: 'حديثاً', unitEn: 'hadiths', target: 50, current: readCount },
      { id: 'r100', cat: 'reading', icon: '✨', titleAr: 'المئة الأولى', titleEn: 'First Hundred', descAr: 'قراءة 100 حديث', descEn: 'Read 100 hadiths', unitAr: 'حديث', unitEn: 'hadiths', target: 100, current: readCount },
      { id: 'r250', cat: 'reading', icon: '📜', titleAr: 'ربع الألف', titleEn: 'Quarter Thousand', descAr: 'قراءة 250 حديثاً', descEn: 'Read 250 hadiths', unitAr: 'حديثاً', unitEn: 'hadiths', target: 250, current: readCount },
      { id: 'r500', cat: 'reading', icon: '🏅', titleAr: 'خمس مئة حديث', titleEn: 'Five Hundred', descAr: 'قراءة 500 حديث', descEn: 'Read 500 hadiths', unitAr: 'حديث', unitEn: 'hadiths', target: 500, current: readCount },
      { id: 'r1000', cat: 'reading', icon: '🌟', titleAr: 'الألفية الأولى', titleEn: 'First Thousand', descAr: 'قراءة 1,000 حديث', descEn: 'Read 1,000 hadiths', unitAr: 'حديث', unitEn: 'hadiths', target: 1000, current: readCount },
      { id: 'r2500', cat: 'reading', icon: '🏛️', titleAr: 'همة عالية', titleEn: 'Dedicated Scholar', descAr: 'قراءة 2,500 حديث', descEn: 'Read 2,500 hadiths', unitAr: 'حديث', unitEn: 'hadiths', target: 2500, current: readCount },
      { id: 'r5000', cat: 'reading', icon: '🌙', titleAr: 'قريب من الختم', titleEn: 'Approaching Khatm', descAr: 'قراءة 5,000 حديث', descEn: 'Read 5,000 hadiths', unitAr: 'حديث', unitEn: 'hadiths', target: 5000, current: readCount },
      { id: 'rAll', cat: 'reading', icon: '👑', titleAr: 'ختم صحيح البخاري', titleEn: 'Khatm al-Bukhari', descAr: `إتمام جميع الأحاديث (${safeTotal})`, descEn: `Complete all ${safeTotal} hadiths`, unitAr: 'حديث', unitEn: 'hadiths', target: safeTotal, current: readCount },

      // Books completed
      { id: 'b1', cat: 'books', icon: '📘', titleAr: 'أول كتاب مكتمل', titleEn: 'First Book Finished', descAr: 'إتمام كتاب واحد كاملاً', descEn: 'Complete 1 full book', unitAr: 'كتاب', unitEn: 'book', target: 1, current: booksCompleted },
      { id: 'b5', cat: 'books', icon: '📚', titleAr: 'خمسة كتب', titleEn: 'Five Books', descAr: 'إتمام 5 كتب كاملة', descEn: 'Complete 5 full books', unitAr: 'كتب', unitEn: 'books', target: 5, current: booksCompleted },
      { id: 'b20', cat: 'books', icon: '🧭', titleAr: 'عشرون كتاباً', titleEn: 'Twenty Books', descAr: 'إتمام 20 كتاباً كاملاً', descEn: 'Complete 20 full books', unitAr: 'كتاباً', unitEn: 'books', target: 20, current: booksCompleted },
      { id: 'b50', cat: 'books', icon: '🏆', titleAr: 'نصف الجامع', titleEn: 'Halfway Through Books', descAr: 'إتمام 50 كتاباً كاملاً', descEn: 'Complete 50 full books', unitAr: 'كتاباً', unitEn: 'books', target: 50, current: booksCompleted },
      { id: 'bAll', cat: 'books', icon: '🕌', titleAr: 'جميع الكتب', titleEn: 'All Books Completed', descAr: `إتمام جميع الكتب (${safeBooks})`, descEn: `Complete all ${safeBooks} books`, unitAr: 'كتاب', unitEn: 'books', target: safeBooks, current: booksCompleted },

      // Streaks
      { id: 's3', cat: 'streak', icon: '🔥', titleAr: 'ثبات 3 أيام', titleEn: '3-Day Streak', descAr: 'القراءة 3 أيام متتالية', descEn: 'Read 3 days in a row', unitAr: 'أيام', unitEn: 'days', target: 3, current: Math.max(streakDays, bestStreak) },
      { id: 's7', cat: 'streak', icon: '📅', titleAr: 'أسبوع متواصل', titleEn: '7-Day Streak', descAr: 'القراءة 7 أيام متتالية', descEn: 'Read 7 days in a row', unitAr: 'أيام', unitEn: 'days', target: 7, current: Math.max(streakDays, bestStreak) },
      { id: 's30', cat: 'streak', icon: '💎', titleAr: 'شهر من النور', titleEn: '30-Day Streak', descAr: 'القراءة 30 يوماً متتالياً', descEn: 'Read 30 days in a row', unitAr: 'يوماً', unitEn: 'days', target: 30, current: Math.max(streakDays, bestStreak) },

      // Study & Notes
      { id: 'n1', cat: 'study', icon: '🔖', titleAr: 'أول محفوظة', titleEn: 'First Bookmark', descAr: 'حفظ أول حديث في الدفتر', descEn: 'Bookmark 1 hadith', unitAr: 'محفوظة', unitEn: 'bookmark', target: 1, current: bookmarkCount },
      { id: 'n5', cat: 'study', icon: '📝', titleAr: 'مدوّن الفوائد', titleEn: 'Note Taker', descAr: 'كتابة 5 ملاحظات شخصية', descEn: 'Write 5 personal notes', unitAr: 'ملاحظات', unitEn: 'notes', target: 5, current: noteCount },
      { id: 'n15', cat: 'study', icon: '🖋️', titleAr: 'باحث متأمل', titleEn: 'Reflective Researcher', descAr: 'كتابة 15 ملاحظة شخصية', descEn: 'Write 15 personal notes', unitAr: 'ملاحظة', unitEn: 'notes', target: 15, current: noteCount },

      // Random Discovery
      { id: 'rd10', cat: 'random', icon: '🎲', titleAr: 'عشر جولات', titleEn: '10 Random Gems', descAr: 'استعراض 10 أحاديث عشوائية مختلفة', descEn: 'Explore 10 unique random hadiths', unitAr: 'أحاديث', unitEn: 'hadiths', target: 10, current: randomSeenCount },
      { id: 'rd50', cat: 'random', icon: '🌠', titleAr: 'مستكشف الحديث', titleEn: 'Hadith Explorer', descAr: 'استعراض 50 حديثاً عشوائياً مختلفاً', descEn: 'Explore 50 unique random hadiths', unitAr: 'حديثاً', unitEn: 'hadiths', target: 50, current: randomSeenCount },

      // Sharing
      { id: 'sh1', cat: 'share', icon: '📤', titleAr: 'مبلّغ عن حديث', titleEn: 'First Share', descAr: 'مشاركة أول حديث', descEn: 'Share 1 hadith', unitAr: 'مشاركة', unitEn: 'share', target: 1, current: shareCount },
      { id: 'sh10', cat: 'share', icon: '🕊️', titleAr: 'ناشر للخير', titleEn: 'Spreading Benefit', descAr: 'مشاركة 10 أحاديث', descEn: 'Share 10 hadiths', unitAr: 'مشاركات', unitEn: 'shares', target: 10, current: shareCount },
      { id: 'sh25', cat: 'share', icon: '🌿', titleAr: 'سفير السنة', titleEn: 'Sunnah Ambassador', descAr: 'مشاركة 25 حديثاً', descEn: 'Share 25 hadiths', unitAr: 'مشاركة', unitEn: 'shares', target: 25, current: shareCount },
    ],
    [readCount, safeTotal, booksCompleted, safeBooks, streakDays, bestStreak, bookmarkCount, noteCount, randomSeenCount, shareCount]
  );

  const unlockedCount = badges.filter((b) => b.current >= b.target).length;

  const buildShareMessage = (target: ShareTarget): string => {
    if (target.kind === 'badge') {
      const b = target.badge;
      return isAr
        ? `${b.icon} حصلتُ على وسام «${b.titleAr}» في رحلتي مع صحيح البخاري!\n(${b.descAr})\n\n📊 إجمالي تقدمي: ${fmtNum(readCount)} من ${fmtNum(safeTotal)} حديثاً (${pctStr}) • الأوسمة: ${unlockedCount}/${badges.length}\n#صحيح_البخاري #السنة_النبوية`
        : `${b.icon} I unlocked the "${b.titleEn}" badge on my Sahih al-Bukhari journey!\n(${b.descEn})\n\nProgress: ${readCount}/${safeTotal} hadiths (${pctStr}) • Badges: ${unlockedCount}/${badges.length}\n#SahihAlBukhari`;
    }
    return isAr
      ? `🏆 إنجازاتي في رحلة قراءة صحيح البخاري:\n• الأحاديث المقروءة: ${fmtNum(readCount)} من ${fmtNum(safeTotal)} (${pctStr})\n• الكتب المكتملة: ${booksCompleted} من ${safeBooks}\n• التتابع اليومي: ${streakDays} يوم (الأفضل: ${bestStreak})\n• الأوسمة المكتسبة: ${unlockedCount}/${badges.length}\n• المشاركات: ${shareCount}\n\n#صحيح_البخاري #السنة_النبوية`
      : `🏆 My Sahih al-Bukhari Reading Milestones:\n• Hadiths read: ${readCount}/${safeTotal} (${pctStr})\n• Books completed: ${booksCompleted}/${safeBooks}\n• Daily streak: ${streakDays}d (Best: ${bestStreak}d)\n• Badges earned: ${unlockedCount}/${badges.length}\n• Shares: ${shareCount}\n\n#SahihAlBukhari`;
  };

  const handleShareText = async () => {
    if (!shareTarget) return;
    try {
      await Share.share({ message: buildShareMessage(shareTarget) });
    } catch {}
  };

  const handleShareImage = async () => {
    if (!shareTarget || !shareCardRef.current || sharingImg) return;
    setSharingImg(true);
    try {
      const uri = await captureRef(shareCardRef.current, { format: 'png', quality: 1 });
      const avail = await Sharing.isAvailableAsync();
      if (avail) {
        await Sharing.shareAsync(uri, {
          mimeType: 'image/png',
          dialogTitle: isAr ? 'مشاركة الإنجاز' : 'Share Achievement',
        });
      } else {
        await handleShareText();
      }
    } catch {
      await handleShareText();
    } finally {
      setSharingImg(false);
    }
  };

  if (!visible) return null;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.bg,
              borderColor: colors.border,
              paddingBottom: Platform.OS === 'ios' ? 30 : 18,
            },
          ]}
        >
          <View style={[styles.headerRow, isAr && styles.rowRtl]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: colors.text }, isAr && styles.rtl]}>
                {isAr ? `🏆 الإنجازات والأوسمة (${unlockedCount}/${badges.length})` : `🏆 Milestones & Badges (${unlockedCount}/${badges.length})`}
              </Text>
              <Text style={[styles.subtitle, { color: colors.sub }, isAr && styles.rtl]}>
                {isAr
                  ? `قراءة ${fmtNum(readCount)} من ${fmtNum(safeTotal)} (${pctStr})`
                  : `Read ${fmtNum(readCount)} of ${fmtNum(safeTotal)} (${pctStr})`}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Text style={[styles.closeText, { color: colors.sub }]}>✕</Text>
            </TouchableOpacity>
          </View>

          {/* Summary KPI Card + Share & Rules buttons */}
          <View style={[styles.summaryCard, { backgroundColor: colors.card, borderColor: colors.gold }]}>
            <View style={[styles.kpiRow, isAr && styles.rowRtl]}>
              <View style={styles.kpiItem}>
                <Text style={[styles.kpiVal, { color: colors.gold }]}>{fmtNum(readCount)}</Text>
                <Text style={[styles.kpiLbl, { color: colors.sub }]}>{isAr ? 'مقروء' : 'Read'}</Text>
              </View>
              <View style={styles.kpiItem}>
                <Text style={[styles.kpiVal, { color: colors.gold }]}>{booksCompleted}</Text>
                <Text style={[styles.kpiLbl, { color: colors.sub }]}>{isAr ? 'كتب مكتملة' : 'Books'}</Text>
              </View>
              <View style={styles.kpiItem}>
                <Text style={[styles.kpiVal, { color: colors.gold }]}>{streakDays}</Text>
                <Text style={[styles.kpiLbl, { color: colors.sub }]}>{isAr ? 'أيام متتالية' : 'Streak'}</Text>
              </View>
              <View style={styles.kpiItem}>
                <Text style={[styles.kpiVal, { color: colors.gold }]}>{shareCount}</Text>
                <Text style={[styles.kpiLbl, { color: colors.sub }]}>{isAr ? 'مشاركة' : 'Shares'}</Text>
              </View>
            </View>

            <View style={[styles.progressTrack, { backgroundColor: colors.track, alignItems: isAr ? 'flex-end' : 'flex-start' }]}>
              <View style={[styles.progressFill, { backgroundColor: colors.gold, width: `${Math.max(readCount > 0 ? 2 : 0, pct)}%` }]} />
            </View>
            <Text style={[styles.streakMeta, { color: colors.sub }, isAr && styles.rtl]}>
              {isAr
                ? `أفضل تتابع: ${bestStreak} يوم • عشوائية مكتشفة: ${randomSeenCount} • ملاحظات الدفتر: ${noteCount}`
                : `Best streak: ${bestStreak}d • Random explored: ${randomSeenCount} • Notes: ${noteCount}`}
            </Text>

            <View style={[styles.actionStrip, isAr && styles.rowRtl]}>
              <TouchableOpacity
                onPress={() => setShareTarget({ kind: 'overall' })}
                style={[styles.summaryPrimaryBtn, { backgroundColor: colors.gold }]}
              >
                <Text style={styles.summaryPrimaryBtnText}>
                  {isAr ? '📤 مشاركة إنجازاتي' : '📤 Share Progress'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setShowRules((v) => !v)}
                style={[styles.summarySecondaryBtn, { borderColor: colors.border, backgroundColor: colors.cardLocked }]}
              >
                <Text style={[styles.summarySecondaryBtnText, { color: colors.text }]}>
                  {isAr
                    ? showRules ? 'إخفاء الشرح ▲' : 'ℹ️ كيف تُفتح؟'
                    : showRules ? 'Hide Rules ▲' : 'ℹ️ How to Unlock'}
                </Text>
              </TouchableOpacity>
            </View>

            {showRules && (
              <View style={[styles.rulesBox, { backgroundColor: colors.cardLocked, borderColor: colors.border }]}>
                {HOW_TO_UNLOCK.map((r, i) => (
                  <Text key={i} style={[styles.ruleLine, { color: colors.sub }, isAr && styles.rtl]}>
                    {`${r.icon} ${isAr ? r.ar : r.en}`}
                  </Text>
                ))}
              </View>
            )}
          </View>

          <ScrollView showsVerticalScrollIndicator={false} style={{ flexShrink: 1 }}>
            {CAT_ORDER.map((cat) => {
              const items = badges.filter((b) => b.cat === cat);
              const catUnlocked = items.filter((b) => b.current >= b.target).length;
              return (
                <View key={cat} style={styles.catBlock}>
                  <View style={[styles.catHeader, isAr && styles.rowRtl]}>
                    <Text style={[styles.catTitle, { color: colors.gold }]}>
                      {isAr ? CAT_LABELS[cat].ar : CAT_LABELS[cat].en}
                    </Text>
                    <Text style={[styles.catCount, { color: colors.sub }]}>
                      {`${catUnlocked}/${items.length}`}
                    </Text>
                  </View>

                  {items.map((b) => {
                    const done = b.current >= b.target;
                    const rem = Math.max(0, b.target - b.current);
                    const bPct = Math.min(100, (b.current / Math.max(1, b.target)) * 100);
                    return (
                      <View
                        key={b.id}
                        style={[
                          styles.badgeCard,
                          isAr && styles.rowRtl,
                          {
                            backgroundColor: done ? colors.card : colors.cardLocked,
                            borderColor: done ? colors.gold : colors.border,
                            opacity: done ? 1 : 0.88,
                          },
                        ]}
                      >
                        <Text style={[styles.badgeIcon, { opacity: done ? 1 : 0.48 }]}>{b.icon}</Text>
                        <View style={{ flex: 1 }}>
                          <View style={[styles.badgeTop, isAr && styles.rowRtl]}>
                            <Text
                              style={[
                                styles.badgeTitle,
                                { color: done ? colors.text : colors.sub },
                                isAr && styles.rtl,
                              ]}
                            >
                              {isAr ? b.titleAr : b.titleEn}
                            </Text>
                            {done ? (
                              <TouchableOpacity
                                onPress={() => setShareTarget({ kind: 'badge', badge: b })}
                                style={[styles.badgeShareChip, { borderColor: colors.gold }]}
                              >
                                <Text style={[styles.badgeShareChipText, { color: colors.gold }]}>
                                  {isAr ? '📤 مشاركة' : '📤 Share'}
                                </Text>
                              </TouchableOpacity>
                            ) : (
                              <Text style={[styles.badgeStatus, { color: colors.muted }]}>
                                {`\u200E${fmtNum(Math.min(b.current, b.target))}/${fmtNum(b.target)}\u200E`}
                              </Text>
                            )}
                          </View>
                          <Text style={[styles.badgeDesc, { color: colors.sub }, isAr && styles.rtl]}>
                            {done
                              ? (isAr ? `✓ مكتمل • ${b.descAr}` : `✓ Earned • ${b.descEn}`)
                              : (isAr
                                ? `الهدف: ${formatArCount(b.target, b.cat, b.id)} • يتبقى لك ${formatArCount(rem, b.cat, b.id)} للفتح`
                                : `Goal: ${fmtNum(b.target)} ${b.unitEn} • ${fmtNum(rem)} ${b.unitEn} to go`)}
                          </Text>
                          {!done && (
                            <View style={[styles.miniTrack, { backgroundColor: colors.track, alignItems: isAr ? 'flex-end' : 'flex-start' }]}>
                              <View style={[styles.miniFill, { backgroundColor: colors.gold, width: `${bPct}%` }]} />
                            </View>
                          )}
                        </View>
                      </View>
                    );
                  })}
                </View>
              );
            })}
          </ScrollView>

          {/* In-modal Share Card Overlay (avoids nested iOS Modal bugs) */}
          {shareTarget && (
            <View style={styles.shareOverlay}>
              <Pressable style={StyleSheet.absoluteFill} onPress={() => setShareTarget(null)} />
              <View style={styles.shareDialogWrap}>
                <View
                  ref={shareCardRef}
                  collapsable={false}
                  style={styles.sharePreviewCard}
                >
                  <Text style={styles.shareBrand}>
                    {isAr ? 'صحيح البخاري' : 'Sahih al-Bukhari'}
                  </Text>
                  <View style={styles.shareDivider} />
                  {shareTarget.kind === 'badge' ? (
                    <>
                      <Text style={styles.shareBigIcon}>{shareTarget.badge.icon}</Text>
                      <Text style={styles.shareCardTitle}>
                        {isAr ? `وسام «${shareTarget.badge.titleAr}»` : shareTarget.badge.titleEn}
                      </Text>
                      <Text style={styles.shareCardSub}>
                        {isAr ? shareTarget.badge.descAr : shareTarget.badge.descEn}
                      </Text>
                    </>
                  ) : (
                    <>
                      <Text style={styles.shareBigIcon}>🏆</Text>
                      <Text style={styles.shareCardTitle}>
                        {isAr ? 'إنجازاتي في قراءة صحيح البخاري' : 'My Sahih al-Bukhari Milestones'}
                      </Text>
                      <Text style={styles.shareCardSub}>
                        {isAr ? `${unlockedCount} من ${badges.length} وساماً مكتسباً` : `${unlockedCount} of ${badges.length} badges earned`}
                      </Text>
                    </>
                  )}

                  <View style={[styles.shareStatRow, isAr && styles.rowRtl]}>
                    <View style={styles.shareStatCell}>
                      <Text style={styles.shareStatNum}>{fmtNum(readCount)}</Text>
                      <Text style={styles.shareStatLbl}>{isAr ? 'مقروء' : 'Read'}</Text>
                    </View>
                    <View style={styles.shareStatCell}>
                      <Text style={styles.shareStatNum}>{booksCompleted}</Text>
                      <Text style={styles.shareStatLbl}>{isAr ? 'كتب' : 'Books'}</Text>
                    </View>
                    <View style={styles.shareStatCell}>
                      <Text style={styles.shareStatNum}>{streakDays}</Text>
                      <Text style={styles.shareStatLbl}>{isAr ? 'أيام' : 'Streak'}</Text>
                    </View>
                    <View style={styles.shareStatCell}>
                      <Text style={styles.shareStatNum}>{pctStr}</Text>
                      <Text style={styles.shareStatLbl}>{isAr ? 'الإنجاز' : 'Done'}</Text>
                    </View>
                  </View>

                  <View style={[styles.shareBarTrack, { alignItems: isAr ? 'flex-end' : 'flex-start' }]}>
                    <View style={[styles.shareBarFill, { width: `${Math.max(readCount > 0 ? 3 : 0, pct)}%` }]} />
                  </View>
                  <Text style={styles.shareHashtag}>
                    {isAr ? '#صحيح_البخاري • #السنة_النبوية' : '#SahihAlBukhari'}
                  </Text>
                </View>

                <View style={styles.shareBtnRow}>
                <TouchableOpacity
                  onPress={handleShareImage}
                  disabled={sharingImg}
                  style={[styles.shareActionBtn, { backgroundColor: colors.gold, opacity: sharingImg ? 0.6 : 1 }]}
                >
                  <Text style={styles.shareActionBtnTextDark}>
                    {sharingImg ? (isAr ? 'جارٍ التجهيز...' : 'Preparing...') : (isAr ? '📤 مشاركة كصورة' : '📤 Share Image')}
                  </Text>
                </TouchableOpacity>
                  <TouchableOpacity
                    onPress={handleShareText}
                    style={[styles.shareActionBtn, { backgroundColor: '#1F312B', borderWidth: 1, borderColor: '#D4A359' }]}
                  >
                    <Text style={styles.shareActionBtnTextLight}>
                      {isAr ? '📝 مشاركة كنص' : '📝 Share Text'}
                    </Text>
                  </TouchableOpacity>
                </View>
                <TouchableOpacity onPress={() => setShareTarget(null)} style={styles.shareCancelBtn}>
                  <Text style={styles.shareCancelText}>{isAr ? 'إغلاق' : 'Close'}</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.62)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1,
    padding: 16,
    maxHeight: '90%',
    overflow: 'hidden',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    gap: 8,
  },
  rowRtl: {
    flexDirection: 'row-reverse',
  },
  rtl: {
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
  },
  subtitle: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  closeBtn: {
    padding: 6,
  },
  closeText: {
    fontSize: 18,
    fontWeight: '700',
  },
  summaryCard: {
    borderWidth: 1.5,
    borderRadius: 14,
    padding: 12,
    marginBottom: 12,
  },
  kpiRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  kpiItem: {
    flex: 1,
    alignItems: 'center',
  },
  kpiVal: {
    fontSize: 18,
    fontWeight: '800',
  },
  kpiLbl: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  progressTrack: {
    height: 7,
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 8,
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  streakMeta: {
    fontSize: 11,
    fontWeight: '600',
  },
  actionStrip: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  summaryPrimaryBtn: {
    flex: 1.2,
    paddingVertical: 9,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryPrimaryBtnText: {
    color: '#12151C',
    fontSize: 12.5,
    fontWeight: '800',
  },
  summarySecondaryBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summarySecondaryBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  rulesBox: {
    marginTop: 10,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    gap: 5,
  },
  ruleLine: {
    fontSize: 11.5,
    lineHeight: 18,
  },
  catBlock: {
    marginBottom: 14,
  },
  catHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 7,
  },
  catTitle: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  catCount: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  badgeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 11,
    paddingVertical: 9,
    marginBottom: 7,
  },
  badgeIcon: {
    fontSize: 22,
  },
  badgeTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  badgeTitle: {
    fontSize: 13,
    fontWeight: '800',
    flexShrink: 1,
  },
  badgeStatus: {
    fontSize: 11,
    fontWeight: '800',
  },
  badgeShareChip: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    borderWidth: 1,
  },
  badgeShareChipText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  badgeDesc: {
    fontSize: 11.5,
    marginTop: 2,
  },
  miniTrack: {
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
    marginTop: 6,
  },
  miniFill: {
    height: '100%',
    borderRadius: 2,
  },
  shareOverlay: {
    position: 'absolute', top: 0, right: 0, bottom: 0, left: 0,
    backgroundColor: 'rgba(6, 10, 14, 0.84)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
  },
  shareDialogWrap: {
    width: '100%',
    maxWidth: 360,
    gap: 10,
  },
  sharePreviewCard: {
    backgroundColor: '#10211B',
    borderColor: '#D4A359',
    borderWidth: 2,
    borderRadius: 18,
    padding: 20,
    alignItems: 'center',
  },
  shareBrand: {
    color: '#F4E4BC',
    fontSize: 16,
    fontWeight: '800',
  },
  shareDivider: {
    width: 64,
    height: 2,
    backgroundColor: '#D4A359',
    opacity: 0.7,
    marginVertical: 10,
    borderRadius: 1,
  },
  shareBigIcon: {
    fontSize: 44,
    marginBottom: 6,
  },
  shareCardTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 4,
  },
  shareCardSub: {
    color: '#C7D3CD',
    fontSize: 12.5,
    textAlign: 'center',
    marginBottom: 14,
  },
  shareStatRow: {
    flexDirection: 'row',
    width: '100%',
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 12,
    paddingVertical: 10,
    marginBottom: 12,
  },
  shareStatCell: {
    flex: 1,
    alignItems: 'center',
  },
  shareStatNum: {
    color: '#F4E4BC',
    fontSize: 15,
    fontWeight: '800',
  },
  shareStatLbl: {
    color: '#A8B5AF',
    fontSize: 10.5,
    fontWeight: '600',
    marginTop: 2,
  },
  shareBarTrack: {
    width: '100%',
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.12)',
    overflow: 'hidden',
    marginBottom: 10,
  },
  shareBarFill: {
    height: '100%',
    backgroundColor: '#D4A359',
    borderRadius: 3,
  },
  shareHashtag: {
    color: '#D4A359',
    fontSize: 11,
    fontWeight: '700',
  },
  shareBtnRow: {
    flexDirection: 'row',
    gap: 8,
  },
  shareActionBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shareActionBtnTextDark: {
    color: '#12151C',
    fontSize: 13,
    fontWeight: '800',
  },
  shareActionBtnTextLight: {
    color: '#F4E4BC',
    fontSize: 13,
    fontWeight: '800',
  },
  shareCancelBtn: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  shareCancelText: {
    color: '#CBD5E1',
    fontSize: 13,
    fontWeight: '700',
  },
});
