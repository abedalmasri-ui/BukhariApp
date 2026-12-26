import React, { useEffect, useState } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

const GUIDE_SEEN_KEY = '@bukhari_quick_guide_v1';

type QuickGuideModalProps = {
  isAr: boolean;
  isDark: boolean;
  tab: string;
  showSplash?: boolean;
};

const ITEMS = [
  {
    icon: '📖',
    titleAr: 'القراءة والتنقل بين الأحاديث',
    descAr: 'اسحب يميناً أو يساراً للتنقل بين الأحاديث، وافتح السند الكامل أو اخفِه بضغطة واحدة.',
    titleEn: 'Smooth Reading & Navigation',
    descEn: 'Swipe between hadiths and toggle the full Isnad chain anytime.',
  },
  {
    icon: '🧭',
    titleAr: 'سلاسل الرواة والخط الزمني',
    descAr: 'اضغط على أي راوٍ لاستعراض سيرته، درجته عند العلماء، وتقاطع عمره مع شيوخه وتلاميذه.',
    titleEn: 'Narrators & Lifespan Timelines',
    descEn: 'Tap any narrator to explore their biography, scholarly rank, and teacher-student timeline.',
  },
  {
    icon: '🔖',
    titleAr: 'الحفظ والبحث السريع',
    descAr: 'احفظ الأحاديث المهمة للرجوع إليها لاحقاً، أو ابحث فوراً برقم الحديث أو أي كلمة من متنه.',
    titleEn: 'Bookmarks & Instant Search',
    descEn: 'Save important hadiths for later review or jump instantly by number or keyword.',
  },
  {
    icon: '✎',
    titleAr: 'زر «ملاحظة» للتواصل والتصحيح',
    descAr: 'أثناء قراءة الحديث أو السند، اضغط زر «ملاحظة» لإرسال أي تصحيح أو اقتراح؛ يُرفق التطبيق رقم الصفحة تلقائياً.',
    titleEn: 'Quick Feedback Button',
    descEn: 'While reading a hadith or narrator chain, tap "Feedback" to send notes—the current page is tagged automatically.',
  },
];

export default function QuickGuideModal({
  isAr,
  isDark,
  tab,
  showSplash,
}: QuickGuideModalProps) {
  const [visible, setVisible] = useState(false);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    if (checked || showSplash || tab !== 'today') return;
    let active = true;
    (async () => {
      try {
        const mod = await import('@react-native-async-storage/async-storage');
        const seen = await mod.default.getItem(GUIDE_SEEN_KEY);
        if (active && seen !== '1') {
          setVisible(true);
        }
      } catch {
        if (active) setVisible(true);
      } finally {
        if (active) setChecked(true);
      }
    })();
    return () => {
      active = false;
    };
  }, [tab, showSplash, checked]);

  const dismiss = async () => {
    setVisible(false);
    try {
      const mod = await import('@react-native-async-storage/async-storage');
      await mod.default.setItem(GUIDE_SEEN_KEY, '1');
    } catch {
      // ignore storage errors
    }
  };

  if (!visible) return null;

  const colors = isDark
    ? {
        bg: '#131D1A',
        card: '#1A2824',
        border: '#2D473E',
        gold: '#D4A359',
        text: '#F5F1E6',
        sub: '#A8B5AF',
      }
    : {
        bg: '#FAF7F0',
        card: '#FFFFFF',
        border: '#DFD5C0',
        gold: '#B68535',
        text: '#1C2420',
        sub: '#5E6B64',
      };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={dismiss}>
      <View style={styles.backdrop}>
        <View style={[styles.card, { backgroundColor: colors.bg, borderColor: colors.gold }]}>
          <Text style={[styles.badge, { color: colors.gold }]}>
            {isAr ? 'دليل سريع • يظهر مرة واحدة' : 'Quick Guide • Shown Once'}
          </Text>
          <Text style={[styles.title, { color: colors.text }]}>
            {isAr ? 'أهلاً بك في صحيح البخاري' : 'Welcome to BukhariApp'}
          </Text>

          <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
            {ITEMS.map((item, idx) => (
              <View
                key={idx}
                style={[
                  styles.itemRow,
                  isAr && styles.rowRtl,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
              >
                <Text style={styles.itemIcon}>{item.icon}</Text>
                <View style={styles.itemBody}>
                  <Text style={[styles.itemTitle, { color: colors.gold }, isAr && styles.rtl]}>
                    {isAr ? item.titleAr : item.titleEn}
                  </Text>
                  <Text style={[styles.itemDesc, { color: colors.text }, isAr && styles.rtl]}>
                    {isAr ? item.descAr : item.descEn}
                  </Text>
                </View>
              </View>
            ))}
          </ScrollView>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={dismiss}
            style={[styles.btn, { backgroundColor: colors.gold }]}
          >
            <Text style={styles.btnText}>
              {isAr ? 'فهمت، ابدأ القراءة' : 'Got It, Start Reading'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.68)',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    borderRadius: 20,
    borderWidth: 1.5,
    padding: 20,
    maxHeight: '84%',
  },
  badge: {
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 4,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 14,
  },
  list: {
    marginBottom: 16,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
  },
  rowRtl: {
    flexDirection: 'row-reverse',
  },
  rtl: {
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  itemIcon: {
    fontSize: 20,
    marginTop: 2,
  },
  itemBody: {
    flex: 1,
  },
  itemTitle: {
    fontSize: 14,
    fontWeight: '800',
    marginBottom: 3,
  },
  itemDesc: {
    fontSize: 13,
    lineHeight: 20,
  },
  btn: {
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  btnText: {
    color: '#121A17',
    fontSize: 15,
    fontWeight: '800',
  },
});
