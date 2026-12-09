/**
 * SAMPLE initiatives (prototype data) used for demonstration only.
 * They are illustrative examples — not real organizations or active,
 * scheduled volunteering opportunities. The interface does not label them;
 * the README explains that all initiative content and statistics are demo data.
 *
 * Text fields are bilingual ({ en, ar }) and resolved with `pick()` from
 * useLanguage(). `category` is a key into translations.categories and
 * `governorate` is an id from data/governorates.js.
 *
 * Dates are rolling: each `date` is a fixed number of days from the day the
 * app is opened (relativeDateKey(offset), local time), so the sample data
 * never goes stale. The offsets are deterministic:
 *   -10        home-repairs (already ended, shows the "Ended" state)
 *     0        vision-screening (takes place today, still open all day)
 *   12 to 96   every other initiative (upcoming)
 * except ramadan-boxes, which is on the next 6 Ramadan (Umm al-Qura calendar,
 * always upcoming), or 75 days ahead where the browser lacks that calendar.
 * Measured from 30 Nov 2026 (the browser tests' fixed "today") the upcoming
 * ones give the dates the sample data was written with.
 */
import { nextRamadanDateKey, relativeDateKey } from '../utils/availability.js'

export const CATEGORIES = ['education', 'environment', 'health', 'community']

export const initiatives = [
  {
    id: 'nile-cleanup',
    featured: true,
    category: 'environment',
    governorate: 'cairo',
    date: relativeDateKey(12),
    durationHours: 4,
    volunteersNeeded: 40,
    title: { en: 'Nile Corniche Clean-Up Day', ar: 'يوم تنظيف كورنيش النيل' },
    summary: {
      en: 'Join neighbours to collect litter and sort recyclables along the Corniche.',
      ar: 'شارك جيرانك في جمع المخلفات وفرز المواد القابلة لإعادة التدوير على الكورنيش.',
    },
    description: {
      en: 'Volunteers work in small teams along a stretch of the Nile Corniche, collecting litter, separating plastic and metal for recycling, and talking with passers-by about keeping the river clean. Gloves, bags and water are provided on the day.',
      ar: 'يعمل المتطوعون في فرق صغيرة على امتداد جزء من كورنيش النيل لجمع المخلفات وفصل البلاستيك والمعادن لإعادة تدويرها، والتحدث مع المارة عن أهمية الحفاظ على نظافة النهر. يتم توفير القفازات والأكياس والمياه في يوم المبادرة.',
    },
  },
  {
    id: 'winter-blankets',
    featured: true,
    category: 'community',
    governorate: 'assiut',
    date: relativeDateKey(19),
    durationHours: 6,
    volunteersNeeded: 25,
    title: { en: 'Warm Winter Blanket Drive', ar: 'حملة بطاطين الشتاء' },
    summary: {
      en: 'Pack and deliver blankets and winter clothes to families in rural villages.',
      ar: 'تجهيز وتوزيع البطاطين والملابس الشتوية على الأسر في القرى.',
    },
    description: {
      en: 'Help sort donated blankets and winter clothing, pack family bundles, and join delivery teams visiting villages where nights get very cold. Volunteers also help keep simple records of what was delivered.',
      ar: 'ساعد في فرز البطاطين والملابس الشتوية المتبرع بها، وتجهيز حزم للأسر، وانضم إلى فرق التوزيع التي تزور القرى التي تشتد فيها برودة الليل. كما يساعد المتطوعون في تسجيل ما تم توزيعه.',
    },
  },
  {
    id: 'reading-corners',
    featured: true,
    category: 'education',
    governorate: 'sharqia',
    date: relativeDateKey(40),
    durationHours: 5,
    volunteersNeeded: 15,
    title: { en: 'Reading Corners for Village Schools', ar: 'أركان القراءة لمدارس القرى' },
    summary: {
      en: 'Build small libraries and run weekend storytelling sessions for children.',
      ar: 'إنشاء مكتبات صغيرة وتنظيم جلسات حكي للأطفال في عطلة نهاية الأسبوع.',
    },
    description: {
      en: 'Volunteers set up shelves, organise donated children’s books by age, decorate a cosy reading corner, and lead storytelling and reading games with primary-school pupils.',
      ar: 'يقوم المتطوعون بتركيب الأرفف وترتيب كتب الأطفال المتبرع بها حسب الفئة العمرية، وتزيين ركن قراءة مريح، وقيادة جلسات حكي وألعاب قراءة مع تلاميذ المرحلة الابتدائية.',
    },
  },
  {
    id: 'health-awareness',
    featured: true,
    category: 'health',
    governorate: 'alexandria',
    date: relativeDateKey(54),
    durationHours: 5,
    volunteersNeeded: 20,
    title: { en: 'Community Health Awareness Day', ar: 'يوم التوعية الصحية المجتمعي' },
    summary: {
      en: 'Support volunteer doctors with registration, guidance and awareness booths.',
      ar: 'ساعد الأطباء المتطوعين في التسجيل والإرشاد وأركان التوعية.',
    },
    description: {
      en: 'Non-medical volunteers welcome visitors, manage registration and queues, and staff awareness booths on healthy nutrition and hygiene, while volunteer doctors run basic check-ups.',
      ar: 'يستقبل المتطوعون من غير المتخصصين الزوار، وينظمون التسجيل والطوابير، ويشرفون على أركان التوعية بالتغذية الصحية والنظافة الشخصية، بينما يجري الأطباء المتطوعون الفحوصات الأساسية.',
    },
  },
  {
    id: 'math-tutoring',
    category: 'education',
    governorate: 'dakahlia',
    date: relativeDateKey(26),
    durationHours: 3,
    volunteersNeeded: 12,
    title: { en: 'Weekend Math Tutoring Circles', ar: 'حلقات تقوية الرياضيات' },
    summary: {
      en: 'Help preparatory-school students strengthen their math skills in small groups.',
      ar: 'ساعد طلاب المرحلة الإعدادية على تقوية مهاراتهم في الرياضيات ضمن مجموعات صغيرة.',
    },
    description: {
      en: 'University students and graduates guide small groups through practice problems, explain difficult concepts patiently, and encourage students who find math challenging.',
      ar: 'يرشد طلاب الجامعات والخريجون مجموعات صغيرة خلال حل التمارين، ويشرحون المفاهيم الصعبة بصبر، ويشجعون الطلاب الذين يجدون صعوبة في الرياضيات.',
    },
  },
  {
    id: 'blood-drive',
    category: 'health',
    governorate: 'gharbia',
    date: relativeDateKey(47),
    durationHours: 4,
    volunteersNeeded: 18,
    title: { en: 'Community Blood Donation Drive', ar: 'حملة التبرع بالدم' },
    summary: {
      en: 'Organise donors, share awareness information and support the medical team.',
      ar: 'نظّم المتبرعين، وانشر معلومات توعوية، وادعم الفريق الطبي.',
    },
    description: {
      en: 'Volunteers welcome donors, explain the donation steps, manage the waiting area and refreshments, and share awareness messages about the importance of regular blood donation.',
      ar: 'يستقبل المتطوعون المتبرعين ويشرحون خطوات التبرع، وينظمون منطقة الانتظار والمشروبات، وينشرون رسائل توعوية حول أهمية التبرع المنتظم بالدم.',
    },
  },
  {
    id: 'tree-planting',
    category: 'environment',
    governorate: 'giza',
    date: relativeDateKey(68),
    durationHours: 4,
    volunteersNeeded: 35,
    title: { en: 'Green Streets Tree Planting', ar: 'زراعة الأشجار في شوارعنا' },
    summary: {
      en: 'Plant shade trees in residential streets and teach residents how to care for them.',
      ar: 'ازرع أشجار الظل في الشوارع السكنية وعلّم السكان كيفية العناية بها.',
    },
    description: {
      en: 'Teams plant young trees, prepare the soil and watering basins, and agree with nearby residents on who will water each tree during its first months.',
      ar: 'تقوم الفرق بزراعة الشتلات وتجهيز التربة وأحواض الري، والاتفاق مع السكان المجاورين على من يتولى ري كل شجرة خلال أشهرها الأولى.',
    },
  },
  {
    id: 'ramadan-boxes',
    category: 'community',
    governorate: 'qena',
    date: nextRamadanDateKey(6) ?? relativeDateKey(75), // 6 Ramadan; fixed fallback without the Islamic calendar
    durationHours: 5,
    volunteersNeeded: 30,
    title: { en: 'Ramadan Food Box Packing', ar: 'تجهيز كراتين رمضان' },
    summary: {
      en: 'Pack food boxes ahead of Ramadan and help deliver them to families in need.',
      ar: 'جهّز كراتين المواد الغذائية قبل رمضان وساعد في توصيلها إلى الأسر المحتاجة.',
    },
    description: {
      en: 'Volunteers form a packing line to fill boxes with staple foods, check each box against a list, and support delivery teams that bring the boxes to families.',
      ar: 'يشكّل المتطوعون خط تعبئة لملء الكراتين بالمواد الغذائية الأساسية، ومراجعة محتوى كل كرتونة وفق قائمة محددة، ودعم فرق التوصيل إلى الأسر.',
    },
  },
  {
    id: 'digital-skills',
    category: 'education',
    governorate: 'minya',
    date: relativeDateKey(82),
    durationHours: 3,
    volunteersNeeded: 10,
    title: { en: 'Digital Skills for Seniors', ar: 'مهارات رقمية لكبار السن' },
    summary: {
      en: 'Teach older adults to use smartphones for calls, messages and e-services.',
      ar: 'علّم كبار السن استخدام الهواتف الذكية للمكالمات والرسائل والخدمات الإلكترونية.',
    },
    description: {
      en: 'In friendly one-to-one sessions, volunteers help older adults make video calls, send voice messages, and stay safe from common online scams.',
      ar: 'في جلسات ودية فردية، يساعد المتطوعون كبار السن على إجراء مكالمات الفيديو وإرسال الرسائل الصوتية، والحماية من عمليات الاحتيال الشائعة على الإنترنت.',
    },
  },
  {
    id: 'beach-cleanup',
    category: 'environment',
    governorate: 'red-sea',
    date: relativeDateKey(96),
    durationHours: 4,
    volunteersNeeded: 30,
    title: { en: 'Red Sea Beach Clean-Up', ar: 'تنظيف شاطئ البحر الأحمر' },
    summary: {
      en: 'Remove plastic waste from the shoreline to help protect coral reefs and marine life.',
      ar: 'إزالة المخلفات البلاستيكية من الشاطئ لحماية الشعاب المرجانية والحياة البحرية.',
    },
    description: {
      en: 'Volunteers clean a public beach, record the types of waste collected, and share simple tips with visitors on reducing single-use plastic near the sea.',
      ar: 'ينظف المتطوعون أحد الشواطئ العامة، ويسجلون أنواع المخلفات التي تم جمعها، ويشاركون الزوار نصائح بسيطة لتقليل البلاستيك أحادي الاستخدام بالقرب من البحر.',
    },
  },
  {
    id: 'vision-screening',
    category: 'health',
    governorate: 'sohag',
    date: relativeDateKey(0), // today
    durationHours: 5,
    volunteersNeeded: 14,
    title: { en: 'Vision Screening for Schoolchildren', ar: 'فحص النظر لأطفال المدارس' },
    summary: {
      en: 'Assist volunteer eye specialists running basic vision checks in primary schools.',
      ar: 'ساعد أطباء العيون المتطوعين في إجراء فحوصات النظر الأساسية بالمدارس الابتدائية.',
    },
    description: {
      en: 'Volunteers organise classes into groups, guide children through the screening stations, and help prepare follow-up notes for parents.',
      ar: 'ينظم المتطوعون الفصول في مجموعات، ويرشدون الأطفال خلال محطات الفحص، ويساعدون في إعداد ملاحظات المتابعة لأولياء الأمور.',
    },
  },
  {
    id: 'home-repairs',
    category: 'community',
    governorate: 'fayoum',
    date: relativeDateKey(-10), // already ended
    durationHours: 6,
    volunteersNeeded: 20,
    title: { en: 'Village Home Repair Week', ar: 'أسبوع ترميم منازل القرية' },
    summary: {
      en: 'Paint walls, fix doors and improve living conditions for families in need.',
      ar: 'طلاء الجدران وإصلاح الأبواب وتحسين ظروف المعيشة للأسر المحتاجة.',
    },
    description: {
      en: 'Under the guidance of skilled volunteers, teams carry out simple repairs: painting, fixing doors and windows, and improving roofs before the summer heat.',
      ar: 'تحت إشراف متطوعين من أصحاب الخبرة، تنفذ الفرق إصلاحات بسيطة مثل الطلاء وإصلاح الأبواب والنوافذ وتحسين الأسقف قبل حرارة الصيف.',
    },
  },
]

export const featuredInitiatives = initiatives.filter((item) => item.featured)

export function getInitiativeById(id) {
  return initiatives.find((item) => item.id === id) ?? null
}

/** Demonstration statistics — clearly labelled as demo values in the UI. */
export const demoStats = [
  { id: 'initiatives', value: 120, suffix: '+', icon: 'sparkles' },
  { id: 'volunteers', value: 3500, suffix: '+', icon: 'users' },
  { id: 'hours', value: 18000, suffix: '+', icon: 'clock' },
  { id: 'governorates', value: 15, suffix: '', icon: 'map' },
]
