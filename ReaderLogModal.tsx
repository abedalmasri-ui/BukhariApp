import React, { useMemo } from 'react';
import {
  Alert,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export type ReaderLogEntry = {
  type: 'hadith' | 'narrator';
  id: number;
  label: string;
  ts: number;
};

type ReaderLogModalProps = {
  visible: boolean;
  onClose: () => void;
  entries: ReaderLogEntry[];
  readCount: number;
  maxHadithId: number;
  isAr: boolean;
  isDark: boolean;
  onSelectEntry: (entry: ReaderLogEntry) => void;
  onClearLog: () => void;
};

const rtlText = (text?: string | null) => (text ? `\u200F${text}\u200F` : '');

const toArabicDigits = (value: string | number) => String(value);

function dayBucket(ts: number, isAr: boolean): string {
  const d = new Date(ts);
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startDay = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((startToday - startDay) / 86400000);
  if (diffDays === 0) return isAr ? 'اليوم' : 'Today';
  if (diffDays === 1) return isAr ? 'أمس' : 'Yesterday';
  const dd = d.getDate();
  const mm = d.getMonth() + 1;
  const yyyy = d.getFullYear();
  return isAr
    ? `${toArabicDigits(yyyy)}/${toArabicDigits(mm)}/${toArabicDigits(dd)}`
    : `${yyyy}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
}

function formatTime(ts: number, isAr: boolean): string {
  const d = new Date(ts);
  let h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, '0');
  const isPm = h >= 12;
  h = h % 12 || 12;
  if (isAr) {
    return `${toArabicDigits(h)}:${toArabicDigits(m)} ${isPm ? 'م' : 'ص'}`;
  }
  return `${h}:${m} ${isPm ? 'PM' : 'AM'}`;
}

export default function ReaderLogModal({
  visible,
  onClose,
  entries,
  readCount,
  maxHadithId,
  isAr,
  isDark,
  onSelectEntry,
  onClearLog,
}: ReaderLogModalProps) {
  const c = isDark
    ? {
        bg: '#141923',
        card: '#1B2230',
        border: '#2C3548',
        text: '#F3F5F8',
        soft: '#C8D0DD',
        muted: '#8E98AD',
        gold: '#C9A227',
        goldSoft: '#292418',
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
        goldSoft: '#F3EAD4',
        danger: '#B91C1C',
        dangerBg: '#FEE2E2',
      };

  const styles = useMemo(() => makeStyles(c), [isDark]);

  const grouped = useMemo(() => {
    const map: { title: string; items: ReaderLogEntry[] }[] = [];
    for (const e of entries) {
      const title = dayBucket(e.ts, isAr);
      let grp = map.find((g) => g.title === title);
      if (!grp) {
        grp = { title, items: [] };
        map.push(grp);
      }
      grp.items.push(e);
    }
    return map;
  }, [entries, isAr]);

  const pct = Math.min(100, Math.round((readCount / Math.max(1, maxHadithId)) * 1000) / 10);

  const confirmClear = () => {
    Alert.alert(
      isAr ? 'مسح سجل القراءة' : 'Clear Reader Log',
      isAr
        ? 'سيُمسح سجل التنقل فقط، ولن يتأثر تقدّم القراءة أو الإشارات المرجعية.'
        : 'Only your navigation history will be cleared. Your reading progress and bookmarks remain safe.',
      [
        { text: isAr ? 'إلغاء' : 'Cancel', style: 'cancel' },
        { text: isAr ? 'مسح السجل' : 'Clear Log', style: 'destructive', onPress: onClearLog },
      ]
    );
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={[styles.header, isAr && styles.rowRtl]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, isAr && styles.rtlText]}>
                {isAr ? rtlText('سجل القراءة') : 'Reader Log'}
              </Text>
              <Text style={[styles.subtitle, isAr && styles.rtlText]}>
                {isAr
                  ? rtlText('محفوظ محلياً على جهازك فقط • آخر 200 خطوة')
                  : 'Stored locally on your device only • Last 200 visits'}
              </Text>
            </View>
            <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
              <Text style={styles.closeText}>✕</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.progressCard}>
            <View style={[styles.progressTop, isAr && styles.rowRtl]}>
              <Text style={[styles.progressLabel, isAr && styles.rtlText]}>
                {isAr
                  ? rtlText(`قرأتَ ${toArabicDigits(readCount)} من ${toArabicDigits(maxHadithId)} حديثاً`)
                  : `Read ${readCount} of ${maxHadithId} hadiths`}
              </Text>
              <Text style={styles.progressPct}>
                {isAr ? `${toArabicDigits(pct)}%` : `${pct}%`}
              </Text>
            </View>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${Math.max(1.5, pct)}%` }]} />
            </View>
          </View>

          <ScrollView style={{ flexShrink: 1 }} showsVerticalScrollIndicator={false}>
            {grouped.length === 0 ? (
              <View style={styles.emptyBox}>
                <Ionicons name="time-outline" size={32} color={c.muted} />
                <Text style={[styles.emptyText, isAr && styles.rtlText]}>
                  {isAr
                    ? rtlText('سيظهر هنا سجل الأحاديث والرواة الذين زرتهم للعودة إليهم بنقرة واحدة.')
                    : 'Hadiths and narrators you open will appear here for one-tap return.'}
                </Text>
              </View>
            ) : (
              grouped.map((g) => (
                <View key={g.title} style={{ marginBottom: 14 }}>
                  <Text style={[styles.dayHeader, isAr && styles.rtlText]}>
                    {isAr ? rtlText(g.title) : g.title}
                  </Text>
                  {g.items.map((item, idx) => (
                    <TouchableOpacity
                      key={`${item.type}-${item.id}-${item.ts}-${idx}`}
                      style={[styles.entryRow, isAr && styles.rowRtl]}
                      onPress={() => onSelectEntry(item)}
                    >
                      <View
                        style={[
                          styles.iconBadge,
                          item.type === 'narrator' && { backgroundColor: c.goldSoft },
                        ]}
                      >
                        <Ionicons
                          name={item.type === 'hadith' ? 'book-outline' : 'person-outline'}
                          size={16}
                          color={c.gold}
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text
                          style={[styles.entryLabel, isAr && styles.rtlText]}
                          numberOfLines={1}
                        >
                          {item.type === 'hadith'
                            ? isAr
                              ? rtlText(`حديث #${toArabicDigits(item.id)}${item.label ? ` — ${item.label}` : ''}`)
                              : `Hadith #${item.id}${item.label ? ` — ${item.label}` : ''}`
                            : isAr
                              ? rtlText(`راوٍ: ${item.label}`)
                              : `Narrator: ${item.label}`}
                        </Text>
                        <Text style={[styles.entryTime, isAr && styles.rtlText]}>
                          {formatTime(item.ts, isAr)}
                        </Text>
                      </View>
                      <Text style={styles.chevron}>{isAr ? '‹' : '›'}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              ))
            )}
          </ScrollView>

          {entries.length > 0 && (
            <TouchableOpacity style={styles.clearBtn} onPress={confirmClear}>
              <Text style={styles.clearBtnText}>
                {isAr ? rtlText('مسح السجل') : 'Clear History'}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </Modal>
  );
}

const makeStyles = (c: Record<string, string>) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.62)',
      justifyContent: 'flex-end',
    },
    sheet: {
      backgroundColor: c.bg,
      borderTopLeftRadius: 22,
      borderTopRightRadius: 22,
      paddingHorizontal: 16,
      paddingTop: 16,
      paddingBottom: Platform.OS === 'ios' ? 28 : 18,
      maxHeight: '85%',
      borderTopWidth: 1,
      borderColor: c.border,
    },
    rowRtl: { flexDirection: 'row-reverse' },
    rtlText: { textAlign: 'right', writingDirection: 'rtl' },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      marginBottom: 12,
    },
    title: { color: c.text, fontSize: 18, fontWeight: '800' },
    subtitle: { color: c.muted, fontSize: 12, marginTop: 2 },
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
    progressCard: {
      backgroundColor: c.card,
      borderRadius: 12,
      padding: 12,
      borderWidth: 1,
      borderColor: c.border,
      marginBottom: 12,
    },
    progressTop: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 6,
    },
    progressLabel: { color: c.text, fontSize: 13, fontWeight: '700' },
    progressPct: { color: c.gold, fontSize: 13, fontWeight: '800' },
    progressTrack: {
      height: 7,
      borderRadius: 4,
      backgroundColor: c.border,
      overflow: 'hidden',
    },
    progressFill: {
      height: '100%',
      backgroundColor: c.gold,
      borderRadius: 4,
    },
    dayHeader: {
      color: c.gold,
      fontSize: 12.5,
      fontWeight: '800',
      marginBottom: 6,
      marginTop: 2,
    },
    entryRow: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: c.card,
      borderRadius: 12,
      padding: 10,
      marginBottom: 6,
      borderWidth: 1,
      borderColor: c.border,
      gap: 10,
    },
    iconBadge: {
      width: 32,
      height: 32,
      borderRadius: 10,
      backgroundColor: c.bg,
      borderWidth: 1,
      borderColor: c.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    entryLabel: { color: c.text, fontSize: 13.5, fontWeight: '600' },
    entryTime: { color: c.muted, fontSize: 11.5, marginTop: 2 },
    chevron: { color: c.muted, fontSize: 18, paddingHorizontal: 2 },
    emptyBox: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 36,
      gap: 10,
    },
    emptyText: {
      color: c.muted,
      fontSize: 13.5,
      textAlign: 'center',
      lineHeight: 21,
      paddingHorizontal: 18,
    },
    clearBtn: {
      marginTop: 10,
      backgroundColor: c.dangerBg,
      borderRadius: 12,
      paddingVertical: 11,
      alignItems: 'center',
      borderWidth: 1,
      borderColor: c.danger,
    },
    clearBtnText: { color: c.danger, fontSize: 13.5, fontWeight: '700' },
  });
