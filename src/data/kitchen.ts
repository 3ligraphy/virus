export type Nut = 'c' | 'zinc' | 'iron' | 'protein' | 'a' | 'd' | 'fiber' | 'pro';

export const NUTRIENTS: { id: Nut; name: string; role: string }[] = [
  { id: 'c', name: 'فيتامين C', role: 'يساهم في عمل جهاز المناعة الطبيعي ويحمي الخلايا.' },
  { id: 'zinc', name: 'الزنك', role: 'تحتاجه خلايا المناعة لتنمو وتعمل.' },
  { id: 'iron', name: 'الحديد', role: 'ينقل الأكسجين في الدم ويساهم في وظيفة المناعة.' },
  { id: 'protein', name: 'البروتين', role: 'يبني الأجسام المضادة وأنسجة الجسم.' },
  { id: 'a', name: 'فيتامين A', role: 'يحافظ على الأغشية المبطنة للأنف والرئتين.' },
  { id: 'd', name: 'فيتامين D', role: 'يساهم في عمل المناعة، ومصدره الشمس وبعض الأطعمة.' },
  { id: 'fiber', name: 'الألياف', role: 'تغذّي البكتيريا النافعة في الأمعاء.' },
  { id: 'pro', name: 'البكتيريا النافعة', role: 'تساعد على توازن الأمعاء، وتوجد في الزبادي واللبن.' },
];

export interface Recipe { id: string; name: string; ing: string; nuts: Nut[]; colors: string[]; bowl: string }

export const RECIPES: Recipe[] = [
  { id: 'lentil', name: 'شوربة العدس', ing: 'عدس أحمر، جزر، بصل، كمّون، عصرة ليمون.', nuts: ['protein', 'iron', 'zinc', 'fiber', 'a', 'c'], colors: ['#e8913a', '#f2b544', '#ffe08a'], bowl: '#c9763a' },
  { id: 'salad', name: 'سلطة ملوّنة', ing: 'طماطم، فلفل ألوان، خيار، جرجير، زيت زيتون.', nuts: ['c', 'a', 'fiber'], colors: ['#e63946', '#f4a261', '#2a9d8f', '#8ac926'], bowl: '#e9f5ee' },
  { id: 'fruit', name: 'طبق فواكه', ing: 'برتقال، كيوي، فراولة، جوافة.', nuts: ['c', 'fiber', 'a'], colors: ['#ff9f1c', '#8ac926', '#e63946', '#f7d6e0'], bowl: '#fff3d6' },
  { id: 'fish', name: 'سمك مشوي مع أرز بني', ing: 'سمك (هامور أو سلمون)، أرز بني، ليمون، بقدونس.', nuts: ['protein', 'd', 'zinc', 'fiber'], colors: ['#f4a582', '#d9c7a1', '#6ab04c'], bowl: '#dfe6e9' },
  { id: 'yogurt', name: 'زبادي بالمكسرات والتمر', ing: 'زبادي، لوز، جوز، تمر.', nuts: ['pro', 'protein', 'zinc', 'fiber'], colors: ['#fdfdfd', '#a0522d', '#6f3d1f'], bowl: '#9ad1d4' },
  { id: 'eggs', name: 'عجة البيض بالسبانخ', ing: 'بيض، سبانخ، طماطم، قليل من الجبن.', nuts: ['protein', 'd', 'a', 'iron'], colors: ['#ffd23f', '#2f9e44', '#e63946'], bowl: '#495057' },
];
