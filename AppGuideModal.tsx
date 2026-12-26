import React from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

export type AppGuideProps = {
  visible: boolean;
  onClose: () => void;
  isAr: boolean;
  isDark: boolean;
};

type GuideItem = {
  icon: string;
  labelAr: string;
  labelEn: string;
  descAr: string;
  descEn: string;
};

type GuideSection = {
  titleAr: string;
  titleEn: string;
  items: GuideItem[];
};

const SECTIONS: GuideSection[] = [
  {
    titleAr: 'الشريط العلوي والأزرار العائمة',
    titleEn: 'Top Bar & Floating Buttons',
    items: [
      {
        icon: '🌙',
        labelAr: 'المظهر الليلي / النهاري',
        labelEn: 'Dark / Light Mode',
        descAr: 'يبدّل ألوان التطبيق بين الوضع الداكن المريح ليلاً والوضع الفاتح نهاراً.',
        descEn: 'Switches between dark and light reading themes.',
      },
      {
        icon: '🏆',
        labelAr: 'الإنجازات والأوسمة',
        labelEn: 'Milestones & Badges',
        descAr: 'يعرض الأوسمة (26 وساماً) وعدد الأحاديث المقروءة والكتب المكتملة والتتابع اليومي، مع شرح طريقة الفتح ومشاركة إنجازك كصورة أو نص.',
        descEn: 'Shows 26 badges, reading stats, unlock rules, and shareable achievement cards.',
      },
      {
        icon: '؟',
        labelAr: 'دليل التطبيق (هذه الصفحة)',
        labelEn: 'App Guide (this screen)',
        descAr: 'يفتح شرحاً مبسطاً لوظيفة كل زر وأيقونة في التطبيق.',
        descEn: 'Opens this plain-language guide to every button and icon.',
      },
      {
        icon: '⚙️',
        labelAr: 'الإعدادات',
        labelEn: 'Settings',
        descAr: 'لتغيير حجم الخط والمظهر، ومعاينة شاشة البداية، أو إعادة ضبط الإحصائيات والإعدادات بالكامل.',
        descEn: 'Adjust font size, theme, replay splash preview, or reset all stats and settings.',
      },
      {
        icon: '💬',
        labelAr: 'شارك رأيك',
        labelEn: 'Share Your Opinion',
        descAr: 'زر لإرسال اقتراحاتك أو الإبلاغ عن أي مشكلة في التطبيق (مختلف عن «الدفتر» المخصص لملاحظاتك الشخصية).',
        descEn: 'Send feedback or report an issue about the app (separate from your personal Notebook notes).',
      },
    ],
  },
  {
    titleAr: 'القائمة السفلية (التنقل الرئيسي)',
    titleEn: 'Bottom Navigation Bar',
    items: [
      {
        icon: '📖',
        labelAr: 'المقدمة',
        labelEn: 'Intro',
        descAr: 'بداية التطبيق: سيرة الإمام البخاري (7 بطاقات) وعلوم الحديث ومنهج الصحيح (6 بطاقات) مع شريط متابعة القراءة.',
        descEn: 'Start here: Imam al-Bukhari’s biography (7 cards), Hadith Science (6 cards), and quick resume bar.',
      },
      {
        icon: '🎲',
        labelAr: 'حديث اليوم',
        labelEn: "Today's Hadith",
        descAr: 'يختار في كل ضغطة حديثاً عشوائياً جديداً دون تكرار، ويحفظ رقم ما استعرضته حتى إعادة الضبط.',
        descEn: 'Opens a new random hadith without repeating until you reset.',
      },
      {
        icon: '📚',
        labelAr: 'كتب صحيح البخاري',
        labelEn: 'Books of Saheeh Bukhari',
        descAr: 'تصفّح كتب البخاري الـ 97 كاملة، أو ابحث باسم الكتاب، أو انتقل مباشرة برقم الحديث.',
        descEn: 'Browse all 97 books, filter by title, or jump straight to a hadith number.',
      },
      {
        icon: '👥',
        labelAr: 'الرواة',
        labelEn: 'Narrators',
        descAr: 'إن ضغطت عليه من خارج حديث يعرض نظرة شاملة وتصنيف جميع الرواة حسب الطبقات. وإن كنت داخل حديث يعرض سند ذلك الحديث مباشرة.',
        descEn: 'From outside a hadith: shows the full narrator overview and filters. From inside a hadith: opens its isnad chain.',
      },
    ],
  },
  {
    titleAr: 'داخل صفحة المقدمة',
    titleEn: 'Inside the Intro Page',
    items: [
      {
        icon: '🏛️',
        labelAr: 'سيرة الإمام / علوم الحديث',
        labelEn: 'Imam Story / Hadith Science',
        descAr: 'بدّل بين سيرة الإمام البخاري وشرح منهج كتاب الصحيح. عند الوصول للبطاقة الأخيرة (7/7) في السيرة والسحب أو الضغط على التالي تنتقل تلقائياً إلى علوم الحديث.',
        descEn: 'Switch between the biography and Hadith Science. Swiping or continuing past card 7/7 opens Hadith Science.',
      },
      {
        icon: '▶️',
        labelAr: 'متابعة القراءة',
        labelEn: 'Continue Reading',
        descAr: 'يعيدك مباشرة إلى آخر حديث توقفت عنده في القراءة التسلسلية (مع نسبة تقدمك).',
        descEn: 'Resumes from your last sequential hadith and shows your overall percentage.',
      },
      {
        icon: '🏅',
        labelAr: 'الأوسمة / الكتب',
        labelEn: 'Badges / Books',
        descAr: 'اختصارات سريعة لفتح صفحة الإنجازات أو قائمة كتب صحيح البخاري.',
        descEn: 'Quick shortcuts to Milestones & Badges or the Books list.',
      },
    ],
  },
  {
    titleAr: 'داخل صفحة قراءة الحديث',
    titleEn: 'Inside the Hadith Screen',
    items: [
      {
        icon: '🔗',
        labelAr: 'السند (سلسلة الرواة)',
        labelEn: 'Isnad / Chain Box',
        descAr: 'يظهر أعلى نص الحديث ومفتوحاً افتراضياً لتبدأ القراءة كما في كتب السنة. اضغط على العنوان لإخفائه أو إظهاره.',
        descEn: 'Shown above the matn and open by default. Tap the header bar to hide or show it.',
      },
      {
        icon: '↻',
        labelAr: 'حديث آخر',
        labelEn: 'Another Random Hadith',
        descAr: 'يظهر عند فتح «حديث اليوم» العشوائي ليسحب لك حديثاً جديداً غير مكرر فوراً.',
        descEn: 'Appears in random mode to roll another non-repeating hadith immediately.',
      },
      {
        icon: '🔖',
        labelAr: 'حفظ / محفوظ',
        labelEn: 'Bookmark / Saved',
        descAr: 'يحفظ الحديث الحالي داخل الدفتر للرجوع إليه لاحقاً.',
        descEn: 'Saves the current hadith to your Notebook for quick return.',
      },
      {
        icon: '📚',
        labelAr: 'الدفتر',
        labelEn: 'Notebook',
        descAr: 'يجمع الأحاديث المحفوظة وملاحظاتك وتأملاتك الشخصية مع إمكانية البحث والتعديل.',
        descEn: 'Stores all your bookmarked hadiths and personal notes with search and editing.',
      },
      {
        icon: '🌳',
        labelAr: 'رواة الحديث',
        labelEn: 'Hadith Chain Tree',
        descAr: 'يعرض سلسلة الإسناد مرتبة من الصحابي حتى شيخ البخاري لتضغط على أي راوٍ وتقرأ سيرته.',
        descEn: 'Opens the ordered narrator chain from Companion to Bukhari’s shaykh; tap any narrator for their bio.',
      },
      {
        icon: '🔍',
        labelAr: 'بحث / مشاركة',
        labelEn: 'Search / Share',
        descAr: '«بحث» يجد أي حديث بالكلمة أو الرقم فوراً، و«مشاركة» يصمم بطاقة حديث جاهزة للإرسال.',
        descEn: 'Search finds any hadith by keyword or number; Share creates a share-ready hadith card.',
      },
    ],
  },
  {
    titleAr: 'داخل قسم الرواة',
    titleEn: 'Inside the Narrators Section',
    items: [
      {
        icon: '🟢',
        labelAr: 'رموز الألوان وزر (!)',
        labelEn: 'Color Badges & (!) Guide',
        descAr: 'الأخضر: متفق عليه (البخاري ومسلم) • الأزرق: انفرد به البخاري • الأصفر: عليه ملاحظات نقدية. اضغط (!) لقراءة الشرح الكامل.',
        descEn: 'Green: Agreed upon (Bukhari & Muslim) • Blue: Bukhari only • Yellow: Critiqued notes. Tap (!) for details.',
      },
      {
        icon: '🗂️',
        labelAr: 'بطاقات تصفية الطبقات',
        labelEn: 'Generation Filter Pills',
        descAr: 'تصفّي القائمة إلى الصحابة، التابعين، أتباع التابعين، شيوخ البخاري (القرن ٣)، أو المرجع الموثّق.',
        descEn: 'Filters narrators by Companions, Tabi’in, Taba’ Tabi’in, 3rd-century shaykhs, or verified reference.',
      },
      {
        icon: '📜',
        labelAr: 'سيرة الراوي والخط الزمني',
        labelEn: 'Narrator Bio & Timeline',
        descAr: 'داخل ملف الراوي: «نظرة سريعة» لعرض الاسم والطبقة والوفيات، و«الجرح والتعديل والخط الزمني» لأقوال العلماء ومقارنة أعمار الشيوخ والتلاميذ ومشاركة المخطط.',
        descEn: 'Quick Overview shows name, generation, and dates; Jarh & Timeline shows scholar verdicts, lifespan overlap, and export.',
      },
    ],
  },
  {
    titleAr: 'الإعدادات وإعادة الضبط',
    titleEn: 'Settings & Reset',
    items: [
      {
        icon: '🔄',
        labelAr: 'إعادة ضبط الكل',
        labelEn: 'Reset All Settings & Stats',
        descAr: 'يمسح سجل القراءة والأحاديث العشوائية والأوسمة والتتابع، ويعيد الخط والمظهر، ويعرض شاشة البداية وسيرة الإمام من جديد—مع بقاء ملاحظات الدفتر محفوظة.',
        descEn: 'Clears progress, random history, badges, and streak, restores font/theme, and replays splash & story—keeping Notebook notes intact.',
      },
    ],
  },
];

export default function AppGuideModal({ visible, onClose, isAr, isDark }: AppGuideProps) {
  if (!visible) return null;

  const colors = isDark
    ? {
        bg: '#131D1A',
        card: '#1A2824',
        chip: '#243831',
        border: '#2D473E',
        gold: '#D4A359',
        text: '#F5F1E6',
        sub: '#B2C0BA',
        onGold: '#12151C',
      }
    : {
        bg: '#FAF7F0',
        card: '#FFFFFF',
        chip: '#F0EAE0',
        border: '#DFD5C0',
        gold: '#9A7214',
        text: '#1C2420',
        sub: '#4E5B54',
        onGold: '#FFFFFF',
      };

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
              paddingBottom: Platform.OS === 'ios' ? 28 : 16,
            },
          ]}
        >
          <View style={[styles.headerRow, isAr && styles.rowRtl]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: colors.text }, isAr && styles.rtl]}>
                {isAr ? '📖 دليل أزرار التطبيق' : '📖 App Button Guide'}
              </Text>
              <Text style={[styles.subtitle, { color: colors.sub }, isAr && styles.rtl]}>
                {isAr
                  ? 'شرح مبسط وسريع لوظيفة كل زر ورمز داخل صحيح البخاري'
                  : 'A simple overview of what every button and icon does'}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Text style={[styles.closeText, { color: colors.sub }]}>✕</Text>
            </TouchableOpacity>
          </View>

          <View
            style={[
              styles.tipBanner,
              { backgroundColor: colors.card, borderColor: colors.gold },
            ]}
          >
            <Text style={[styles.tipText, { color: colors.text }, isAr && styles.rtl]}>
              {isAr
                ? '💡 للتمييز السريع: زر «الدفتر» لحفظ الأحاديث وملاحظاتك الشخصية، بينما زر «شارك رأيك» لإرسال اقتراحاتك حول التطبيق.'
                : '💡 Quick tip: "Notebook" stores your bookmarks and personal notes; "Share Your Opinion" sends feedback about the app.'}
            </Text>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} style={{ flexShrink: 1 }}>
            {SECTIONS.map((sec, sIdx) => (
              <View key={sIdx} style={styles.sectionBlock}>
                <Text style={[styles.sectionTitle, { color: colors.gold }, isAr && styles.rtl]}>
                  {isAr ? sec.titleAr : sec.titleEn}
                </Text>
                <View
                  style={[
                    styles.sectionCard,
                    { backgroundColor: colors.card, borderColor: colors.border },
                  ]}
                >
                  {sec.items.map((item, iIdx) => (
                    <View
                      key={iIdx}
                      style={[
                        styles.itemRow,
                        isAr && styles.rowRtl,
                        iIdx < sec.items.length - 1 && {
                          borderBottomWidth: 1,
                          borderBottomColor: colors.border,
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.iconBox,
                          { backgroundColor: colors.chip, borderColor: isDark ? '#3F6356' : '#CBBFA6' },
                        ]}
                      >
                        <Text style={[styles.iconText, { color: colors.gold }]}>{item.icon}</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.itemLabel, { color: colors.text }, isAr && styles.rtl]}>
                          {isAr ? item.labelAr : item.labelEn}
                        </Text>
                        <Text style={[styles.itemDesc, { color: colors.sub }, isAr && styles.rtl]}>
                          {isAr ? item.descAr : item.descEn}
                        </Text>
                      </View>
                    </View>
                  ))}
                </View>
              </View>
            ))}
          </ScrollView>

          <TouchableOpacity
            onPress={onClose}
            style={[styles.doneBtn, { backgroundColor: colors.gold }]}
          >
            <Text style={[styles.doneBtnText, { color: colors.onGold }]}>
              {isAr ? 'فهمت، إغلاق الدليل' : 'Got it, Close Guide'}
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
    backgroundColor: 'rgba(0,0,0,0.62)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1,
    padding: 16,
    maxHeight: '90%',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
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
    marginTop: 2,
  },
  closeBtn: {
    padding: 6,
  },
  closeText: {
    fontSize: 18,
    fontWeight: '700',
  },
  tipBanner: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 12,
  },
  tipText: {
    fontSize: 12,
    lineHeight: 19,
    fontWeight: '600',
  },
  sectionBlock: {
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    marginBottom: 6,
  },
  sectionCard: {
    borderWidth: 1,
    borderRadius: 14,
    overflow: 'hidden',
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  iconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  iconText: {
    fontSize: 18,
    fontWeight: '800',
  },
  itemLabel: {
    fontSize: 13.5,
    fontWeight: '800',
    marginBottom: 2,
  },
  itemDesc: {
    fontSize: 12,
    lineHeight: 18.5,
  },
  doneBtn: {
    marginTop: 10,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  doneBtnText: {
    fontSize: 14,
    fontWeight: '800',
  },
});
