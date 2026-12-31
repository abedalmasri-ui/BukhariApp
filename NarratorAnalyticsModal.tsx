import React, { useMemo } from 'react';
import {
  Modal,
  Platform,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export type NarratorBucketKey = 'all' | 'b1' | 'b2_5' | 'b6_20' | 'b21_100' | 'b100p';

export type NarratorAnalyticsRow = {
  id: number;
  name_ar: string;
  name_en?: string;
  grade?: string;
  hadith_count: number;
};

type NarratorAnalyticsModalProps = {
  visible: boolean;
  onClose: () => void;
  rows: NarratorAnalyticsRow[];
  activeBucket: NarratorBucketKey;
  onSelectBucket: (bucket: NarratorBucketKey) => void;
  onOpenNarrator: (id: number) => void;
  isAr: boolean;
  isDark: boolean;
};

const rtlText = (text?: string | null) => (text ? `\u200F${text}\u200F` : '');

const BUCKET_DEFS: Array<{
  key: Exclude<NarratorBucketKey, 'all'>;
  labelAr: string;
  labelEn: string;
  color: string;
  match: (cnt: number) => boolean;
}> = [
  { key: 'b100p', labelAr: '100+ حديث', labelEn: '100+ hadiths', color: '#C9A227', match: (n) => n > 100 },
  { key: 'b21_100', labelAr: '21 – 100 حديث', labelEn: '21–100 hadiths', color: '#2F855A', match: (n) => n >= 21 && n <= 100 },
  { key: 'b6_20', labelAr: '6 – 20 حديثاً', labelEn: '6–20 hadiths', color: '#2B6CB0', match: (n) => n >= 6 && n <= 20 },
  { key: 'b2_5', labelAr: '2 – 5 أحاديث', labelEn: '2–5 hadiths', color: '#805AD5', match: (n) => n >= 2 && n <= 5 },
  { key: 'b1', labelAr: 'حديث واحد', labelEn: '1 hadith', color: '#718096', match: (n) => n === 1 },
];

export default function NarratorAnalyticsModal({
  visible,
  onClose,
  rows,
  activeBucket,
  onSelectBucket,
  onOpenNarrator,
  isAr,
  isDark,
}: NarratorAnalyticsModalProps) {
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
      };

  const styles = useMemo(() => makeStyles(c), [isDark]);

  const total = rows.length;

  const buckets = useMemo(
    () =>
      BUCKET_DEFS.map((b) => {
        const count = rows.filter((r) => b.match(r.hadith_count)).length;
        const pct = total > 0 ? Math.round((count / total) * 1000) / 10 : 0;
        return { ...b, count, pct };
      }),
    [rows, total]
  );

  const top10 = useMemo(
    () => [...rows].sort((a, b) => b.hadith_count - a.hadith_count).slice(0, 10),
    [rows]
  );

  const generations = useMemo(() => {
    const groups = [
      { key: 'comp', labelAr: 'الصحابة', labelEn: 'Companions', count: 0, color: '#2F855A' },
      { key: 'tabiin', labelAr: 'التابعون', labelEn: 'Tabi‘in', count: 0, color: '#2B6CB0' },
      { key: 'taba', labelAr: 'تابعو التابعين', labelEn: 'Taba‘ Tabi‘in', count: 0, color: '#C9A227' },
      { key: 'third', labelAr: 'القرن الثالث الهجري', labelEn: '3rd Century AH', count: 0, color: '#805AD5' },
      { key: 'other', labelAr: 'أخرى / مرجع موثّق', labelEn: 'Other / Ref', count: 0, color: '#718096' },
    ];
    for (const r of rows) {
      const g = r.grade || '';
      if (r.id >= 900000) groups[4].count += 1;
      else if (/^Comp\./i.test(g)) groups[0].count += 1;
      else if (/Taba'\s*Tabi'/i.test(g)) groups[2].count += 1;
      else if (/Tabi'/i.test(g)) groups[1].count += 1;
      else if (/3rd Century/i.test(g)) groups[3].count += 1;
      else groups[4].count += 1;
    }
    return groups;
  }, [rows]);

  const handleShareSummary = async () => {
    const lines = [
      isAr ? 'إحصائيات رواة صحيح البخاري' : 'Sahih al-Bukhari Narrator Analytics',
      isAr ? `إجمالي الرواة المرتبطين: ${total}` : `Total linked narrators: ${total}`,
      '',
      ...buckets.map((b) =>
        isAr
          ? `• ${b.labelAr}: ${b.count} راوٍ (${b.pct}%)`
          : `• ${b.labelEn}: ${b.count} (${b.pct}%)`
      ),
      '',
      isAr ? 'أكثر 10 رواة روايةً:' : 'Top 10 Most-Narrated:',
      ...top10.map((n, i) => `${i + 1}. ${n.name_ar} — ${n.hadith_count}`),
    ];
    try {
      await Share.share({ message: lines.join('\n') });
    } catch {}
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={[styles.header, isAr && styles.rowRtl]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, isAr && styles.rtlText]}>
                {isAr ? rtlText('إحصائيات الرواة') : 'Narrator Analytics'}
              </Text>
              <Text style={[styles.subtitle, isAr && styles.rtlText]}>
                {isAr
                  ? rtlText(`تحليل ${total} راوٍ مرتبط بأحاديث صحيح البخاري • اضغط أي فئة للتصفية`)
                  : `Breakdown of ${total} linked narrators • Tap any bucket to filter`}
              </Text>
            </View>
            <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
              <Text style={styles.closeText}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={{ flexShrink: 1 }} showsVerticalScrollIndicator={false}>
            {/* 1. Count Buckets Horizontal Bar Chart */}
            <View style={styles.card}>
              <Text style={[styles.sectionTitle, isAr && styles.rtlText]}>
                {isAr ? rtlText('توزيع الرواة حسب عدد الأحاديث') : 'Distribution by Hadith Count'}
              </Text>
              {buckets.map((b) => {
                const isActive = activeBucket === b.key;
                return (
                  <TouchableOpacity
                    key={b.key}
                    style={[styles.barItem, isActive && styles.barItemActive]}
                    onPress={() => {
                      onSelectBucket(isActive ? 'all' : b.key);
                      onClose();
                    }}
                  >
                    <View style={[styles.barTop, isAr && styles.rowRtl]}>
                      <Text style={[styles.barLabel, isAr && styles.rtlText]}>
                        {isAr ? rtlText(b.labelAr) : b.labelEn}
                      </Text>
                      <Text style={styles.barValue}>
                        {b.count} ({b.pct}%)
                      </Text>
                    </View>
                    <View style={styles.barTrack}>
                      <View
                        style={[
                          styles.barFill,
                          {
                            backgroundColor: b.color,
                            width: `${Math.max(2, Math.min(100, b.pct))}%`,
                          },
                        ]}
                      />
                    </View>
                  </TouchableOpacity>
                );
              })}
              {activeBucket !== 'all' && (
                <TouchableOpacity
                  style={styles.resetFilterBtn}
                  onPress={() => {
                    onSelectBucket('all');
                    onClose();
                  }}
                >
                  <Text style={styles.resetFilterText}>
                    {isAr ? rtlText('إظهار كل الرواة') : 'Show All Narrators'}
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            {/* 2. Generation Breakdown */}
            <View style={styles.card}>
              <Text style={[styles.sectionTitle, isAr && styles.rtlText]}>
                {isAr ? rtlText('التوزيع حسب الطبقة والجيل') : 'By Generation / Tabaqa'}
              </Text>
              {generations.map((g) => {
                const pct = total > 0 ? Math.round((g.count / total) * 1000) / 10 : 0;
                return (
                  <View key={g.key} style={{ marginBottom: 8 }}>
                    <View style={[styles.barTop, isAr && styles.rowRtl]}>
                      <Text style={[styles.barLabel, isAr && styles.rtlText]}>
                        {isAr ? rtlText(g.labelAr) : g.labelEn}
                      </Text>
                      <Text style={styles.barValue}>
                        {g.count} ({pct}%)
                      </Text>
                    </View>
                    <View style={styles.barTrack}>
                      <View
                        style={[
                          styles.barFill,
                          { backgroundColor: g.color, width: `${Math.max(2, Math.min(100, pct))}%` },
                        ]}
                      />
                    </View>
                  </View>
                );
              })}
            </View>

            {/* 3. Top 10 Most Narrated */}
            <View style={styles.card}>
              <Text style={[styles.sectionTitle, isAr && styles.rtlText]}>
                {isAr ? rtlText('المكثرون — أكثر 10 رواة روايةً') : 'Top 10 Most-Narrated'}
              </Text>
              {top10.map((n, idx) => (
                <TouchableOpacity
                  key={n.id}
                  style={[styles.topRow, isAr && styles.rowRtl]}
                  onPress={() => {
                    onClose();
                    onOpenNarrator(n.id);
                  }}
                >
                  <View style={styles.rankBadge}>
                    <Text style={styles.rankText}>{idx + 1}</Text>
                  </View>
                  <Text style={[styles.topName, isAr && styles.rtlText]} numberOfLines={1}>
                    {rtlText(n.name_ar || n.name_en || '')}
                  </Text>
                  <Text style={styles.topCount}>
                    {n.hadith_count} {isAr ? 'حديث' : ''}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>

          <TouchableOpacity style={styles.shareBtn} onPress={handleShareSummary}>
            <Ionicons name="share-outline" size={16} color="#FFF" />
            <Text style={styles.shareBtnText}>
              {isAr ? 'مشاركة ملخص الإحصائيات' : 'Share Analytics Summary'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const makeStyles = (c: Record<string, string>) =>
  StyleSheet.create({
    backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.62)', justifyContent: 'flex-end' },
    sheet: {
      backgroundColor: c.bg,
      borderTopLeftRadius: 22,
      borderTopRightRadius: 22,
      paddingHorizontal: 16,
      paddingTop: 16,
      paddingBottom: Platform.OS === 'ios' ? 28 : 18,
      maxHeight: '88%',
      borderTopWidth: 1,
      borderColor: c.border,
    },
    rowRtl: { flexDirection: 'row-reverse' },
    rtlText: { textAlign: 'right', writingDirection: 'rtl' },
    header: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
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
    card: {
      backgroundColor: c.card,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: c.border,
      padding: 12,
      marginBottom: 10,
    },
    sectionTitle: { color: c.gold, fontSize: 13.5, fontWeight: '800', marginBottom: 10 },
    barItem: {
      paddingVertical: 5,
      paddingHorizontal: 6,
      borderRadius: 8,
      marginBottom: 4,
    },
    barItemActive: { backgroundColor: c.goldSoft, borderWidth: 1, borderColor: c.gold },
    barTop: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 4,
    },
    barLabel: { color: c.text, fontSize: 12.5, fontWeight: '700' },
    barValue: { color: c.soft, fontSize: 12, fontWeight: '700' },
    barTrack: { height: 8, borderRadius: 4, backgroundColor: c.border, overflow: 'hidden' },
    barFill: { height: '100%', borderRadius: 4 },
    resetFilterBtn: {
      marginTop: 6,
      alignItems: 'center',
      paddingVertical: 6,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: c.gold,
    },
    resetFilterText: { color: c.gold, fontSize: 12, fontWeight: '700' },
    topRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingVertical: 7,
      borderBottomWidth: 1,
      borderBottomColor: c.border,
    },
    rankBadge: {
      width: 22,
      height: 22,
      borderRadius: 11,
      backgroundColor: c.goldSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    rankText: { color: c.gold, fontSize: 11.5, fontWeight: '800' },
    topName: { flex: 1, color: c.text, fontSize: 13, fontWeight: '600' },
    topCount: { color: c.gold, fontSize: 12, fontWeight: '800' },
    shareBtn: {
      marginTop: 10,
      backgroundColor: '#B45309',
      borderRadius: 12,
      paddingVertical: 12,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
    },
    shareBtnText: { color: '#FFF', fontSize: 13.5, fontWeight: '700' },
  });
