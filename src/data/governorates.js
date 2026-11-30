/** The 27 governorates of Egypt, with English and Arabic names. */
export const governorates = [
  { id: 'cairo', en: 'Cairo', ar: 'القاهرة' },
  { id: 'giza', en: 'Giza', ar: 'الجيزة' },
  { id: 'alexandria', en: 'Alexandria', ar: 'الإسكندرية' },
  { id: 'qalyubia', en: 'Qalyubia', ar: 'القليوبية' },
  { id: 'sharqia', en: 'Sharqia', ar: 'الشرقية' },
  { id: 'dakahlia', en: 'Dakahlia', ar: 'الدقهلية' },
  { id: 'gharbia', en: 'Gharbia', ar: 'الغربية' },
  { id: 'monufia', en: 'Monufia', ar: 'المنوفية' },
  { id: 'beheira', en: 'Beheira', ar: 'البحيرة' },
  { id: 'kafr-el-sheikh', en: 'Kafr El Sheikh', ar: 'كفر الشيخ' },
  { id: 'damietta', en: 'Damietta', ar: 'دمياط' },
  { id: 'port-said', en: 'Port Said', ar: 'بورسعيد' },
  { id: 'ismailia', en: 'Ismailia', ar: 'الإسماعيلية' },
  { id: 'suez', en: 'Suez', ar: 'السويس' },
  { id: 'north-sinai', en: 'North Sinai', ar: 'شمال سيناء' },
  { id: 'south-sinai', en: 'South Sinai', ar: 'جنوب سيناء' },
  { id: 'red-sea', en: 'Red Sea', ar: 'البحر الأحمر' },
  { id: 'matrouh', en: 'Matrouh', ar: 'مطروح' },
  { id: 'new-valley', en: 'New Valley', ar: 'الوادي الجديد' },
  { id: 'fayoum', en: 'Fayoum', ar: 'الفيوم' },
  { id: 'beni-suef', en: 'Beni Suef', ar: 'بني سويف' },
  { id: 'minya', en: 'Minya', ar: 'المنيا' },
  { id: 'assiut', en: 'Assiut', ar: 'أسيوط' },
  { id: 'sohag', en: 'Sohag', ar: 'سوهاج' },
  { id: 'qena', en: 'Qena', ar: 'قنا' },
  { id: 'luxor', en: 'Luxor', ar: 'الأقصر' },
  { id: 'aswan', en: 'Aswan', ar: 'أسوان' },
]

const byId = new Map(governorates.map((gov) => [gov.id, gov]))

/** Bilingual name object ({ en, ar }) for a governorate id. */
export function getGovernorate(id) {
  return byId.get(id) ?? { id, en: id, ar: id }
}
