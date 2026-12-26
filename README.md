# صحيح البخاري — حديث في كل يوم | Sahih al-Bukhari — Daily Hadith

تطبيق هاتف مفتوح المصدر، مجاني بالكامل وخالٍ من الإعلانات والمشتريات، لاستكشاف **صحيح البخاري** (7,277 حديثاً في 97 كتاباً) مع عرض تفاعلي لأسانيد الرواة وخطوطهم الزمنية وتراجمهم العلمية.

An open-source, completely free, ad-free, and IAP-free mobile application built with Expo & React Native to explore **Sahih al-Bukhari** (7,277 hadiths across 97 books) with interactive narrator (*isnad*) chains, chronological overlap timelines, and scholarly biographies.

---

## المميزات | Features

* **صحيح البخاري كاملاً (بدون إنترنت):** قاعدة بيانات SQLite محلية تضم **7,277 حديثاً** موزعة على **97 كتاباً**، مع فصل دقيق بين **السند** و**المتن**.
* **سلسلة الإسناد والخط الزمني للرواة:** استعراض مرئي لتسلسل كل سند من النبي ﷺ حتى الإمام البخاري، مع **خط زمني يوضح أعمار الرواة وفترات التقاء/تقاطع التلميذ بالشيخ**.
* **تراجم الرواة وتوثيق التواريخ:** قاعدة بيانات تضم **2,015 راوياً** (منهم 1,472 بسنة وفاة موثّقة و315 بسنتَي الميلاد والوفاة) مع أقوال علماء الجرح والتعديل.
* **حديث اليوم والبحث السريع:** تصفح حديث يومي، بحث فوري، وميزة **الدفتر** لحفظ الملاحظات الشخصية.
* **الأوسمة والتقدم:** نظام تحفيزي يضم **26 وساماً** لتتبع رحلة القراءة.
* **بطاقات مشاركة جاهزة:** تصدير الأحاديث والخطوط الزمنية كصور PNG عالية الجودة.
* **الوضع الليلي والنهاري:** واجهة عربية (RTL) مصممة بعناية لتجربة قراءة مريحة على iOS وAndroid.

---

* **Complete Offline Database:** Bundled local SQLite database (`assets/db/bukhari.db`) with **7,277 hadiths** across **97 books**, cleanly separated into **sanad** and **matn**.
* **Interactive Isnad & Timelines:** Visual chain of transmission from the Prophet ﷺ to Imam al-Bukhari, featuring chronological overlap timelines between consecutive narrators.
* **Narrator Biographies:** Profiles for **2,015 narrators** (1,472 with documented death years; 315 with both birth and death years) alongside classical *al-Jarh wa al-Ta'dil* evaluations.
* **Daily Hadith, Search & Notes:** Daily featured hadith, instant search, and a personal notebook (*al-Daftar*).
* **Progress & Share Cards:** 26 reading milestones and clean PNG export for hadiths and isnad timelines.
* **Light & Dark Themes:** Full RTL Arabic interface designed for both iOS and Android.

---

## دقة البيانات والمراجعة | Data Integrity & Audit

خضعت قاعدة البيانات المحلية (`assets/db/bukhari.db`) لمراجعة آلية ويدوية شملت:
* تصحيح فصل السند والمتن في **75 حديثاً** كانت سلاسلها مدمجة في المتن (إضافة إلى **حديث #4**).
* تصحيح **40 حديثاً** متصلاً كانت موسومة خطأً كأحاديث معلّقة (`is_muallaq = 0`)، ليصل إجمالي الأحاديث المعلّقة إلى **219 حديثاً**.
* إزالة **32 مساراً مكرراً خاطئاً** (`path_index > 1`) عبر **6 أحاديث** لا تحتوي على تحويل إسناد (`ح`).
* التحقق من عدم وجود أي تناقض زمني (`death_year_ah <= birth_year_ah` أو عمر يتجاوز 130 عاماً) في بيانات **315 راوياً** مكتملَي التواريخ.

The bundled SQLite database underwent automated and manual verification:
* Fixed *sanad*/*matn* splits for **75 direct-chain hadiths** plus **Hadith #4** while preserving original diacritics.
* Reclassified **40 connected hadiths** incorrectly flagged as `is_muallaq = 1` back to `0` (final count: **219** `is_muallaq = 1` rows).
* Removed **32 false multi-path (`path_index > 1`) records** across **6 hadiths** lacking an authentic *tahwil* (`ح`) marker.
* Verified **0 chronological anomalies** across all **315 narrators** with both `birth_year_ah` and `death_year_ah` recorded.

---

## التشغيل محلياً | Getting Started

```bash
# 1. Install dependencies
npm install

# 2. Type-check
npx tsc --noEmit

# 3. Start Expo development server
npx expo start