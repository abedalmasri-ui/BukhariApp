import React, { useEffect, useMemo, useState } from 'react';
import Constants from 'expo-constants';
import {
  Alert,
  Linking,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

const SUPPORT_EMAIL = 'almasridigital.support@gmail.com';
const WINDOW_RADIUS = 16;

export type SplitOverride = {
  hadithId: number;
  tokenIndex: number;
  origFingerprint: string;
  sanad: string;
  matn: string;
  updatedAt: number;
};

export type SplitLogEntry = {
  id: string;
  hadithId: number;
  ts: number;
  beforeSanadEnd: string;
  beforeMatnStart: string;
  afterSanadEnd: string;
  afterMatnStart: string;
  tokenIndex: number;
  reverted?: boolean;
};

export function fingerprintSanad(sanad: string): string {
  const s = sanad || '';
  let hash = 5381;
  for (let i = 0; i < s.length; i++) {
    hash = ((hash << 5) + hash + s.charCodeAt(i)) >>> 0;
  }
  return `${s.length}:${hash.toString(16)}`;
}

type SplitReviewModalProps = {
  visible: boolean;
  onClose: () => void;
  hadithId: number;
  arabicFull: string;
  shippedSanad: string;
  shippedMatn: string;
  activeOverride?: SplitOverride;
  logEntries: SplitLogEntry[];
  isAr: boolean;
  isDark: boolean;
  onSaveOverride: (override: SplitOverride, logEntry: SplitLogEntry) => void;
  onRevertOverride: (hadithId: number) => void;
};

const rtlText = (text?: string | null) => (text ? `\u200F${text}\u200F` : '');

const getAppVersion = () => {
  const v = Constants.nativeAppVersion ?? Constants.expoConfig?.version ?? 'unknown';
  const b =
    Constants.nativeBuildVersion ??
    (Platform.OS === 'android'
      ? Constants.expoConfig?.android?.versionCode
      : Constants.expoConfig?.ios?.buildNumber);
  return b != null && String(b).length > 0 ? `${v} (${b})` : v;
};

function tailWords(text: string, count = 6): string {
  const toks = (text || '').trim().split(/\s+/).filter(Boolean);
  return toks.slice(-count).join(' ');
}

function headWords(text: string, count = 6): string {
  const toks = (text || '').trim().split(/\s+/).filter(Boolean);
  return toks.slice(0, count).join(' ');
}

function hasUnclosedQuote(s: string): boolean {
  const straight = (s.match(/"/g) || []).length % 2 === 1;
  const openAngle = (s.match(/«/g) || []).length;
  const closeAngle = (s.match(/»/g) || []).length;
  const openCurly = (s.match(/“/g) || []).length;
  const closeCurly = (s.match(/”/g) || []).length;
  return straight || openAngle !== closeAngle || openCurly !== closeCurly;
}

function formatDateTime(ts: number, _isAr: boolean): string {
  const d = new Date(ts);
  return d.toLocaleString('en-US', { dateStyle: 'short', timeStyle: 'short' });
}

export default function SplitReviewModal({
  visible,
  onClose,
  hadithId,
  arabicFull,
  shippedSanad,
  shippedMatn,
  activeOverride,
  logEntries,
  isAr,
  isDark,
  onSaveOverride,
  onRevertOverride,
}: SplitReviewModalProps) {
  const [tab, setTab] = useState<'pick' | 'log'>('pick');
  const [showAllTokens, setShowAllTokens] = useState(false);

  const tokens = useMemo(
    () => (arabicFull || '').trim().split(/\s+/).filter(Boolean),
    [arabicFull]
  );

  const defaultIndex = useMemo(() => {
    if (activeOverride && activeOverride.tokenIndex >= 2 && activeOverride.tokenIndex < tokens.length) {
      return activeOverride.tokenIndex;
    }
    const sanadToks = (shippedSanad || '').trim().split(/\s+/).filter(Boolean).length;
    if (sanadToks >= 2 && sanadToks < tokens.length) return sanadToks;
    return Math.min(Math.max(2, Math.floor(tokens.length / 4)), Math.max(2, tokens.length - 1));
  }, [activeOverride, shippedSanad, tokens.length]);

  const [selectedIdx, setSelectedIdx] = useState<number>(defaultIndex);

  useEffect(() => {
    if (visible) {
      setSelectedIdx(defaultIndex);
      setTab('pick');
      setShowAllTokens(false);
    }
  }, [visible, defaultIndex]);

  const c = isDark
    ? {
        bg: '#141923',
        card: '#1B2230',
        border: '#2C3548',
        text: '#F3F5F8',
        soft: '#C8D0DD',
        muted: '#8E98AD',
        gold: '#C9A227',
        goldBg: '#292418',
        sanadBg: '#1D2736',
        matnBg: '#192921',
        danger: '#F87171',
        dangerBg: '#2B1B1D',
      }
    : {
        bg: '#FAF6EE',
        card: '#FFFFFF',
        border: '#DFD5C3',
        text: '#1C1917',
        soft: '#44403C',
        muted: '#78716C',
        gold: '#9A7214',
        goldBg: '#F3EAD4',
        sanadBg: '#EEF2F7',
        matnBg: '#ECF7F0',
        danger: '#B91C1C',
        dangerBg: '#FEE2E2',
      };

  const styles = useMemo(() => makeStyles(c), [isDark]);

  const proposedSanad = useMemo(
    () => tokens.slice(0, selectedIdx).join(' '),
    [tokens, selectedIdx]
  );
  const proposedMatn = useMemo(
    () => tokens.slice(selectedIdx).join(' '),
    [tokens, selectedIdx]
  );

  const beforeSanadEnd = useMemo(
    () => tailWords(activeOverride ? activeOverride.sanad : shippedSanad, 6),
    [activeOverride, shippedSanad]
  );
  const beforeMatnStart = useMemo(
    () => headWords(activeOverride ? activeOverride.matn : shippedMatn, 6),
    [activeOverride, shippedMatn]
  );

  const windowStart = showAllTokens ? 0 : Math.max(0, selectedIdx - WINDOW_RADIUS);
  const windowEnd = showAllTokens ? tokens.length : Math.min(tokens.length, selectedIdx + WINDOW_RADIUS);
  const visibleSlice = tokens.slice(windowStart, windowEnd);

  const validationError = useMemo(() => {
    if (tokens.length < 4) return isAr ? 'هذا النص قصير جداً للفصل.' : 'Text is too short to split.';
    if (selectedIdx < 2) {
      return isAr
        ? 'يجب أن تبقى كلمتان على الأقل في السند.'
        : 'Keep at least two words in the sanad.';
    }
    if (selectedIdx >= tokens.length) {
      return isAr ? 'المتن لا يمكن أن يكون فارغاً.' : 'Matn cannot be empty.';
    }
    if (hasUnclosedQuote(proposedSanad)) {
      return isAr
        ? 'تحذير: موضع الفصل يقطع داخل علامة اقتباس.'
        : 'Warning: boundary splits inside an open quotation.';
    }
    return null;
  }, [tokens.length, selectedIdx, proposedSanad, isAr]);

  const nudge = (delta: number) => {
    setSelectedIdx((prev) => Math.max(2, Math.min(tokens.length - 1, prev + delta)));
  };

  const handleSaveLocal = () => {
    if (validationError) {
      Alert.alert(isAr ? 'تحقق من الموضع' : 'Check Boundary', validationError);
      return;
    }
    const now = Date.now();
    const override: SplitOverride = {
      hadithId,
      tokenIndex: selectedIdx,
      origFingerprint: fingerprintSanad(shippedSanad),
      sanad: proposedSanad,
      matn: proposedMatn,
      updatedAt: now,
    };
    const logEntry: SplitLogEntry = {
      id: `${hadithId}-${now}`,
      hadithId,
      ts: now,
      beforeSanadEnd,
      beforeMatnStart,
      afterSanadEnd: tailWords(proposedSanad, 6),
      afterMatnStart: headWords(proposedMatn, 6),
      tokenIndex: selectedIdx,
    };
    onSaveOverride(override, logEntry);
    onClose();
  };

  const handleSendForReview = async () => {
    if (validationError) {
      Alert.alert(isAr ? 'تحقق من الموضع' : 'Check Boundary', validationError);
      return;
    }
    const subject = `Bukhari App — Split Suggestion for Hadith #${hadithId}`;
    const body = [
      `Hadith ID: #${hadithId}`,
      `Proposed matn start token index: ${selectedIdx}`,
      `App Version: ${getAppVersion()}`,
      `Platform: ${Platform.OS} ${Platform.Version}`,
      `Timestamp: ${new Date().toISOString()}`,
      '',
      '--- Before ---',
      `Sanad end: ...${tailWords(shippedSanad, 8)}`,
      `Matn start: ${headWords(shippedMatn, 8)}...`,
      '',
      '--- After (Suggested) ---',
      `Sanad end: ...${tailWords(proposedSanad, 8)}`,
      `Matn start: ${headWords(proposedMatn, 8)}...`,
    ].join('\n');

    const url = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert(
        isAr ? 'تعذر فتح البريد' : 'Could Not Open Mail',
        isAr ? 'يرجى التأكد من إعداد تطبيق بريد على جهازك.' : 'Please configure a mail app on your device.'
      );
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={[styles.header, isAr && styles.rowRtl]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, isAr && styles.rtlText]}>
                {isAr ? rtlText(`اقتراح موضع الفصل — حديث #${hadithId}`) : `Suggest Split — Hadith #${hadithId}`}
              </Text>
              <Text style={[styles.subtitle, isAr && styles.rtlText]}>
                {isAr
                  ? rtlText('هذا الفصل آلي فقط — لن يتغير لفظ الحديث.')
                  : 'Automatic segmentation only — no letters of the hadith are altered.'}
              </Text>
            </View>
            <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
              <Text style={styles.closeText}>✕</Text>
            </TouchableOpacity>
          </View>

          <View style={[styles.segRow, isAr && styles.rowRtl]}>
            <TouchableOpacity
              style={[styles.segBtn, tab === 'pick' && styles.segActive]}
              onPress={() => setTab('pick')}
            >
              <Text style={[styles.segText, tab === 'pick' && styles.segTextActive]}>
                {isAr ? 'تحديد الموضع' : 'Pick Boundary'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.segBtn, tab === 'log' && styles.segActive]}
              onPress={() => setTab('log')}
            >
              <Text style={[styles.segText, tab === 'log' && styles.segTextActive]}>
                {isAr ? `سجل اقتراحات الفصل (${logEntries.length})` : `Change Log (${logEntries.length})`}
              </Text>
            </TouchableOpacity>
          </View>

          {tab === 'pick' ? (
            <ScrollView style={{ flexShrink: 1 }} showsVerticalScrollIndicator={false}>
              {/* 1. Compact 2-step guide + visual example */}
              <View style={styles.guideBox}>
                <Text style={[styles.guideStep, isAr && styles.rtlText]}>
                  {isAr
                    ? rtlText('1. اضغط على أول كلمة يبدأ عندها المتن (أو حرّك الفاصل بالأزرار).')
                    : '1. Tap the first word of the matn (or nudge with the buttons).'}
                </Text>
                <Text style={[styles.guideStep, isAr && styles.rtlText]}>
                  {isAr
                    ? rtlText('2. راجع المقارنة (قبل / بعد) ثم احفظ على جهازك أو أرسل للمراجعة.')
                    : '2. Check Before / After below, then save locally or send for review.'}
                </Text>
                <Text style={[styles.guideExample, isAr && styles.rtlText]}>
                  {isAr
                    ? rtlText('مثال: ...عَنْ عُمَرَ قَالَ  │  إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ...')
                    : 'Example: ...narrated Umar:  │  Actions are by intentions...'}
                </Text>
              </View>

              {/* 2. Compact stacked BEFORE / AFTER preview */}
              <View style={styles.compareCard}>
                <Text style={[styles.compareLabel, isAr && styles.rtlText]}>
                  {isAr ? rtlText('قبل (الحالي)') : 'Before (Current)'}
                </Text>
                <Text style={[styles.compareLine, isAr && styles.rtlText]}>
                  <Text style={{ color: c.muted }}>...{beforeSanadEnd} </Text>
                  <Text style={{ color: c.gold, fontWeight: '900' }}>│</Text>
                  <Text style={{ color: c.text }}> {beforeMatnStart}...</Text>
                </Text>
                <View style={styles.compareDivider} />
                <Text style={[styles.compareLabel, isAr && styles.rtlText]}>
                  {isAr ? rtlText('بعد (اقتراحك)') : 'After (Your Proposal)'}
                </Text>
                <Text style={[styles.compareLine, isAr && styles.rtlText]}>
                  <Text style={{ color: c.muted }}>...{tailWords(proposedSanad, 6)} </Text>
                  <Text style={{ color: c.gold, fontWeight: '900' }}>│</Text>
                  <Text style={{ color: c.text }}> {headWords(proposedMatn, 6)}...</Text>
                </Text>
              </View>

              {/* 3. Nudge bar */}
              <View style={[styles.nudgeRow, isAr && styles.rowRtl]}>
                <TouchableOpacity style={styles.nudgeBtn} onPress={() => nudge(-1)}>
                  <Text style={styles.nudgeText}>{isAr ? '« كلمة للسند' : '← Word to Sanad'}</Text>
                </TouchableOpacity>
                <Text style={styles.legendText}>
                  {isAr ? `كلمة ${selectedIdx} / ${tokens.length}` : `${selectedIdx} / ${tokens.length}`}
                </Text>
                <TouchableOpacity style={styles.nudgeBtn} onPress={() => nudge(1)}>
                  <Text style={styles.nudgeText}>{isAr ? 'كلمة للمتن »' : 'Word to Matn →'}</Text>
                </TouchableOpacity>
              </View>

              {/* 4. Windowed word picker with visible gold divider │ */}
              <View style={styles.tokenWrap}>
                {windowStart > 0 && <Text style={styles.ellipsisChip}>...</Text>}
                {visibleSlice.map((tok, offset) => {
                  const idx = windowStart + offset;
                  const inSanad = idx < selectedIdx;
                  const isLastSanad = idx === selectedIdx - 1;
                  const isFirstMatn = idx === selectedIdx;
                  return (
                    <React.Fragment key={`${idx}-${tok}`}>
                      {isFirstMatn && (
                        <View style={styles.goldBar}>
                          <Text style={styles.goldBarText}>│</Text>
                        </View>
                      )}
                      <TouchableOpacity
                        onPress={() => setSelectedIdx(idx)}
                        style={[
                          styles.tokenPill,
                          inSanad ? styles.tokenSanad : styles.tokenMatn,
                          (isLastSanad || isFirstMatn) && styles.tokenBoundary,
                          isFirstMatn && styles.tokenSelected,
                        ]}
                      >
                        <Text
                          style={[
                            styles.tokenText,
                            isFirstMatn && { color: '#FFF', fontWeight: '800' },
                          ]}
                        >
                          {tok}
                        </Text>
                      </TouchableOpacity>
                    </React.Fragment>
                  );
                })}
                {windowEnd < tokens.length && <Text style={styles.ellipsisChip}>...</Text>}
              </View>

              {tokens.length > WINDOW_RADIUS * 2 && (
                <TouchableOpacity
                  style={styles.expandToggle}
                  onPress={() => setShowAllTokens((v) => !v)}
                >
                  <Text style={styles.expandToggleText}>
                    {showAllTokens
                      ? (isAr ? rtlText('عرض الكلمات القريبة من الفاصل فقط') : 'Show window around divider only')
                      : (isAr ? rtlText(`عرض النص كاملاً (${tokens.length} كلمة)`) : `Show full text (${tokens.length} words)`)}
                  </Text>
                </TouchableOpacity>
              )}

              {!!validationError && (
                <View style={styles.warnBox}>
                  <Text style={[styles.warnText, isAr && styles.rtlText]}>{rtlText(validationError)}</Text>
                </View>
              )}

              <View style={[styles.btnRow, isAr && styles.rowRtl]}>
                <TouchableOpacity style={styles.primaryBtn} onPress={handleSaveLocal}>
                  <Text style={styles.primaryBtnText}>
                    {isAr ? 'حفظ على هذا الجهاز' : 'Save Locally'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.secondaryBtn} onPress={handleSendForReview}>
                  <Text style={styles.secondaryBtnText}>
                    {isAr ? 'إرسال للمراجعة' : 'Send for Review'}
                  </Text>
                </TouchableOpacity>
              </View>

              {!!activeOverride && (
                <TouchableOpacity
                  style={styles.revertBtn}
                  onPress={() => {
                    onRevertOverride(hadithId);
                    onClose();
                  }}
                >
                  <Text style={styles.revertBtnText}>
                    {isAr ? rtlText('تراجع — إعادة الفصل الأصلي') : 'Revert to Original Split'}
                  </Text>
                </TouchableOpacity>
              )}
            </ScrollView>
          ) : (
            <ScrollView style={{ flexShrink: 1 }} showsVerticalScrollIndicator={false}>
              {logEntries.length === 0 ? (
                <Text style={[styles.emptyLog, isAr && styles.rtlText]}>
                  {isAr
                    ? rtlText('لا توجد اقتراحات فصل محفوظة بعد.')
                    : 'No split suggestions saved yet.'}
                </Text>
              ) : (
                logEntries.map((entry) => (
                  <View key={entry.id} style={styles.logCard}>
                    <View style={[styles.logHeader, isAr && styles.rowRtl]}>
                      <Text style={styles.logTitle}>
                        {isAr ? rtlText(`حديث #${entry.hadithId}`) : `Hadith #${entry.hadithId}`}
                      </Text>
                      <Text style={styles.logDate}>{formatDateTime(entry.ts, isAr)}</Text>
                    </View>
                    <Text style={[styles.logLine, isAr && styles.rtlText]}>
                      {isAr
                        ? rtlText(`قبل: ...${entry.beforeSanadEnd} │ ${entry.beforeMatnStart}...`)
                        : `Before: ...${entry.beforeSanadEnd} │ ${entry.beforeMatnStart}...`}
                    </Text>
                    <Text style={[styles.logLine, isAr && styles.rtlText]}>
                      {isAr
                        ? rtlText(`بعد: ...${entry.afterSanadEnd} │ ${entry.afterMatnStart}...`)
                        : `After: ...${entry.afterSanadEnd} │ ${entry.afterMatnStart}...`}
                    </Text>
                    {entry.reverted ? (
                      <Text style={[styles.revertedTag, isAr && styles.rtlText]}>
                        {isAr ? 'تم التراجع' : 'Reverted'}
                      </Text>
                    ) : (
                      <TouchableOpacity
                        style={[styles.miniRevertBtn, isAr && { alignSelf: 'flex-end' }]}
                        onPress={() => onRevertOverride(entry.hadithId)}
                      >
                        <Text style={styles.miniRevertText}>{isAr ? 'تراجع' : 'Revert'}</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                ))
              )}
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}

const makeStyles = (c: Record<string, string>) =>
  StyleSheet.create({
    backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.66)', justifyContent: 'flex-end' },
    sheet: {
      backgroundColor: c.bg,
      borderTopLeftRadius: 22,
      borderTopRightRadius: 22,
      paddingHorizontal: 16,
      paddingTop: 16,
      paddingBottom: Platform.OS === 'ios' ? 28 : 18,
      maxHeight: '92%',
      borderTopWidth: 1,
      borderColor: c.border,
    },
    rowRtl: { flexDirection: 'row-reverse' },
    rtlText: { textAlign: 'right', writingDirection: 'rtl' },
    header: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 10 },
    title: { color: c.text, fontSize: 16.5, fontWeight: '800' },
    subtitle: { color: c.muted, fontSize: 12, marginTop: 3, lineHeight: 18 },
    closeBtn: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: c.card,
      borderWidth: 1,
      borderColor: c.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    closeText: { color: c.text, fontSize: 15, fontWeight: '700' },
    segRow: { flexDirection: 'row', gap: 8, marginBottom: 10 },
    segBtn: {
      flex: 1,
      backgroundColor: c.card,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 10,
      paddingVertical: 8,
      alignItems: 'center',
    },
    segActive: { borderColor: c.gold, backgroundColor: c.goldBg },
    segText: { color: c.soft, fontSize: 12.5, fontWeight: '700' },
    segTextActive: { color: c.gold },
    guideBox: {
      backgroundColor: c.goldBg,
      borderWidth: 1,
      borderColor: c.gold,
      borderRadius: 12,
      padding: 10,
      marginBottom: 10,
      gap: 4,
    },
    guideStep: { color: c.text, fontSize: 12.5, fontWeight: '600', lineHeight: 19 },
    guideExample: { color: c.gold, fontSize: 12, fontWeight: '700', marginTop: 2 },
    compareCard: {
      backgroundColor: c.card,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 12,
      padding: 10,
      marginBottom: 10,
    },
    compareLabel: { color: c.gold, fontSize: 11.5, fontWeight: '800', marginBottom: 3 },
    compareLine: { fontSize: 13.5, lineHeight: 21 },
    compareDivider: { height: 1, backgroundColor: c.border, marginVertical: 8 },
    nudgeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 8,
      gap: 8,
    },
    nudgeBtn: {
      backgroundColor: c.card,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 10,
      paddingHorizontal: 10,
      paddingVertical: 6,
    },
    nudgeText: { color: c.text, fontSize: 12, fontWeight: '700' },
    legendText: { color: c.muted, fontSize: 11.5, fontWeight: '700' },
    tokenWrap: {
      flexDirection: 'row-reverse',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: 6,
      backgroundColor: c.card,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: c.border,
      padding: 10,
      marginBottom: 6,
    },
    ellipsisChip: { color: c.muted, fontSize: 14, fontWeight: '700', paddingHorizontal: 4 },
    goldBar: { paddingHorizontal: 2, justifyContent: 'center', alignItems: 'center' },
    goldBarText: { color: c.gold, fontSize: 22, fontWeight: '900', lineHeight: 24 },
    tokenPill: { paddingHorizontal: 8, paddingVertical: 5, borderRadius: 8, borderWidth: 1 },
    tokenSanad: { backgroundColor: c.sanadBg, borderColor: c.border },
    tokenMatn: { backgroundColor: c.matnBg, borderColor: c.border },
    tokenBoundary: { borderColor: c.gold, borderWidth: 1.5 },
    tokenSelected: { backgroundColor: c.gold, borderColor: c.gold },
    tokenText: { color: c.text, fontSize: 15 },
    expandToggle: { alignItems: 'center', paddingVertical: 6, marginBottom: 6 },
    expandToggleText: { color: c.gold, fontSize: 12, fontWeight: '700' },
    warnBox: {
      backgroundColor: c.dangerBg,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: c.danger,
      padding: 8,
      marginBottom: 10,
    },
    warnText: { color: c.danger, fontSize: 12.5, fontWeight: '600' },
    btnRow: { flexDirection: 'row', gap: 8, marginTop: 4, marginBottom: 8 },
    primaryBtn: {
      flex: 1,
      backgroundColor: '#B45309',
      borderRadius: 12,
      paddingVertical: 12,
      alignItems: 'center',
    },
    primaryBtnText: { color: '#FFF', fontSize: 13.5, fontWeight: '700' },
    secondaryBtn: {
      flex: 1,
      backgroundColor: c.card,
      borderWidth: 1,
      borderColor: c.gold,
      borderRadius: 12,
      paddingVertical: 12,
      alignItems: 'center',
    },
    secondaryBtnText: { color: c.gold, fontSize: 13.5, fontWeight: '700' },
    revertBtn: {
      backgroundColor: c.dangerBg,
      borderWidth: 1,
      borderColor: c.danger,
      borderRadius: 12,
      paddingVertical: 10,
      alignItems: 'center',
      marginBottom: 10,
    },
    revertBtnText: { color: c.danger, fontSize: 13, fontWeight: '700' },
    emptyLog: { color: c.muted, fontSize: 13.5, textAlign: 'center', paddingVertical: 30 },
    logCard: {
      backgroundColor: c.card,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: c.border,
      padding: 10,
      marginBottom: 8,
    },
    logHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 4,
    },
    logTitle: { color: c.gold, fontSize: 13, fontWeight: '800' },
    logDate: { color: c.muted, fontSize: 11.5 },
    logLine: { color: c.soft, fontSize: 12.5, lineHeight: 19 },
    revertedTag: { color: c.muted, fontSize: 11.5, fontWeight: '700', marginTop: 4 },
    miniRevertBtn: {
      marginTop: 6,
      backgroundColor: c.dangerBg,
      borderWidth: 1,
      borderColor: c.danger,
      borderRadius: 8,
      paddingHorizontal: 10,
      paddingVertical: 4,
      alignSelf: 'flex-start',
    },
    miniRevertText: { color: c.danger, fontSize: 12, fontWeight: '700' },
  });
