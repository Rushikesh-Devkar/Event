import { useState } from 'react';
export const pick = (v: string[], lang: string) => v[Math.max(0, ['mr', 'en', 'hi'].indexOf(lang))];
// each text is [Marathi, English, Hindi]
type Type = { icon: string; theme: string; about: string[]; income: string[]; expense: string[] };
export const TYPES: Record<string, Type> = {
  ganesh: { icon: '🌺', theme: 'from-orange-500 to-red-700',
    about: ['मंडळाची वर्गणी, जाहिराती आणि उत्सवाचा खर्च एकाच खात्यात. कोणाची वर्गणी बाकी आहे ते लगेच कळते.', 'Keep mandal vargani, advertisements and festival spending in one khata, and see whose vargani is pending.', 'मंडल का चंदा, विज्ञापन और उत्सव का खर्च एक खाते में। किसका चंदा बाकी है, तुरंत पता चलता है।'],
    income: ['वर्गणी, जाहिरात, प्रायोजक', 'Vargani, advertisements, sponsors', 'चंदा, विज्ञापन, प्रायोजक'],
    expense: ['मूर्ती, मंडप, सजावट, प्रसाद', 'Idol, pandal, decoration, prasad', 'मूर्ति, पंडाल, सजावट, प्रसाद'] },
  navratri: { icon: '🪔', theme: 'from-pink-600 to-purple-800',
    about: ['नऊ दिवसांच्या गरबा आणि पूजेचा रोजचा हिशोब ठेवा.', 'Track the daily accounts of nine days of garba and puja.', 'नौ दिन के गरबा और पूजा का रोज़ का हिसाब रखें।'],
    income: ['देणगी, प्रवेश पास, प्रायोजक', 'Donations, entry passes, sponsors', 'दान, प्रवेश पास, प्रायोजक'],
    expense: ['देवी सजावट, संगीत, लाईट', 'Decoration, music, lighting', 'सजावट, संगीत, लाइट'] },
  college: { icon: '🎓', theme: 'from-blue-600 to-indigo-900',
    about: ['फेस्ट कमिटीसाठी नोंदणी फी, प्रायोजक आणि स्टेज खर्च स्पष्ट ठेवा.', 'For fest committees: registration fees, sponsors and stage costs, all clear.', 'फेस्ट कमेटी के लिए पंजीकरण शुल्क, प्रायोजक और स्टेज खर्च साफ़ रखें।'],
    income: ['नोंदणी फी, प्रायोजक, स्टॉल', 'Registration fees, sponsors, stalls', 'पंजीकरण शुल्क, प्रायोजक, स्टॉल'],
    expense: ['स्टेज, बक्षिसे, छपाई, जेवण', 'Stage, prizes, printing, food', 'स्टेज, इनाम, छपाई, भोजन'] },
  birthday: { icon: '🎂', theme: 'from-fuchsia-500 to-rose-600',
    about: ['छोट्या पार्टीचे बजेट आणि खर्च सोप्या पद्धतीने ठेवा.', 'A simple way to manage a party budget and spending.', 'पार्टी का बजट और खर्च आसानी से संभालें।'],
    income: ['घरच्यांचा सहभाग', 'Family contributions', 'परिवार का योगदान'],
    expense: ['केक, जेवण, सजावट', 'Cake, food, decoration', 'केक, खाना, सजावट'] },
  wedding: { icon: '💍', theme: 'from-red-600 to-amber-600',
    about: ['प्रत्येक व्हेंडरला किती दिले आणि किती बाकी ते नोंदवा.', 'Record how much each vendor has been paid and what is still due.', 'हर वेंडर को कितना दिया और कितना बाकी है, दर्ज करें।'],
    income: ['कुटुंबाचा सहभाग', 'Family contributions', 'परिवार का योगदान'],
    expense: ['हॉल, जेवण, सजावट, फोटो', 'Venue, catering, decor, photos', 'हॉल, खानपान, सजावट, फोटो'] },
  corporate: { icon: '💼', theme: 'from-slate-600 to-slate-900',
    about: ['कंपनी कार्यक्रमाचे बजेट आणि बिले एकत्र ठेवा.', 'Keep the budget and bills of a company event together.', 'कंपनी आयोजन का बजट और बिल एक साथ रखें।'],
    income: ['कंपनी बजेट, प्रायोजक', 'Company budget, sponsors', 'कंपनी बजट, प्रायोजक'],
    expense: ['ठिकाण, प्रवास, जेवण', 'Venue, travel, food', 'स्थान, यात्रा, भोजन'] },
  cultural: { icon: '🎭', theme: 'from-teal-600 to-cyan-900',
    about: ['नाटक, संगीत व सांस्कृतिक कार्यक्रमांचा हिशोब.', 'Accounts for drama, music and cultural programmes.', 'नाटक, संगीत और सांस्कृतिक कार्यक्रमों का हिसाब।'],
    income: ['तिकीट, देणगी, प्रायोजक', 'Tickets, donations, sponsors', 'टिकट, दान, प्रायोजक'],
    expense: ['सभागृह, कलाकार, ध्वनी', 'Hall, artists, sound', 'हॉल, कलाकार, साउंड'] },
  charity: { icon: '💛', theme: 'from-amber-500 to-green-700',
    about: ['प्रत्येक देणगीची पावती द्या आणि खर्च पारदर्शक ठेवा.', 'Give a receipt for every donation and keep spending transparent.', 'हर दान की रसीद दें और खर्च पारदर्शी रखें।'],
    income: ['देणगी, अनुदान', 'Donations, grants', 'दान, अनुदान'],
    expense: ['मदत साहित्य, वाहतूक', 'Relief material, transport', 'राहत सामग्री, परिवहन'] },
};

// Shows public/types/<key>.jpg when it exists, otherwise a coloured panel.
export function Art({ k, className }: { k: string; className: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className={`relative flex items-center justify-center overflow-hidden bg-gradient-to-br ${TYPES[k].theme} ${className}`}>
      <span aria-hidden className="text-6xl drop-shadow-lg">{TYPES[k].icon}</span>
      {!failed && <img src={`/types/${k}.jpg`} alt="" onError={() => setFailed(true)} className="absolute inset-0 size-full object-cover" />}
    </div>
  );
}
