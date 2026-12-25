import { LocalNames } from 'src/app/common/services/states.service';

export interface StateSuggestion {
  code: string;
  name: string;
  /** The state's own languages; English and Hindi are in every state. */
  languages: string[];
  names: LocalNames;
}

const s = (code: string, name: string, hi: string, languages: string[] = [], names: LocalNames = {}): StateSuggestion => ({
  code,
  name,
  languages,
  names: { ...names, hi },
});

/** States and union territories, to fill in the form. The Owner can change everything before saving. */
export const INDIAN_STATES: StateSuggestion[] = [
  s('AN', 'Andaman and Nicobar Islands', 'अंडमान और निकोबार द्वीपसमूह'),
  s('AP', 'Andhra Pradesh', 'आंध्र प्रदेश', ['te'], { te: 'ఆంధ్ర ప్రదేశ్' }),
  s('AR', 'Arunachal Pradesh', 'अरुणाचल प्रदेश'),
  s('AS', 'Assam', 'असम', ['as'], { as: 'অসম' }),
  s('BR', 'Bihar', 'बिहार'),
  s('CH', 'Chandigarh', 'चंडीगढ़', ['pa'], { pa: 'ਚੰਡੀਗੜ੍ਹ' }),
  s('CG', 'Chhattisgarh', 'छत्तीसगढ़'),
  s('DH', 'Dadra and Nagar Haveli and Daman and Diu', 'दादरा और नगर हवेली और दमन और दीव', ['gu'], {
    gu: 'દાદરા અને નગર હવેલી અને દમણ અને દીવ',
  }),
  s('DL', 'Delhi', 'दिल्ली'),
  s('GA', 'Goa', 'गोवा', ['kok', 'mr'], { kok: 'गोंय', mr: 'गोवा' }),
  s('GJ', 'Gujarat', 'गुजरात', ['gu'], { gu: 'ગુજરાત' }),
  s('HR', 'Haryana', 'हरियाणा'),
  s('HP', 'Himachal Pradesh', 'हिमाचल प्रदेश'),
  s('JK', 'Jammu and Kashmir', 'जम्मू और कश्मीर', ['ur', 'ks'], { ur: 'جموں و کشمیر' }),
  s('JH', 'Jharkhand', 'झारखंड'),
  s('KA', 'Karnataka', 'कर्नाटक', ['kn'], { kn: 'ಕರ್ನಾಟಕ' }),
  s('KL', 'Kerala', 'केरल', ['ml'], { ml: 'കേരളം' }),
  s('LA', 'Ladakh', 'लद्दाख'),
  s('LD', 'Lakshadweep', 'लक्षद्वीप', ['ml'], { ml: 'ലക്ഷദ്വീപ്' }),
  s('MP', 'Madhya Pradesh', 'मध्य प्रदेश'),
  s('MH', 'Maharashtra', 'महाराष्ट्र', ['mr'], { mr: 'महाराष्ट्र' }),
  s('MN', 'Manipur', 'मणिपुर', ['mni'], { mni: 'মণিপুর' }),
  s('ML', 'Meghalaya', 'मेघालय'),
  s('MZ', 'Mizoram', 'मिज़ोरम'),
  s('NL', 'Nagaland', 'नागालैंड'),
  s('OD', 'Odisha', 'ओडिशा', ['or'], { or: 'ଓଡ଼ିଶା' }),
  s('PY', 'Puducherry', 'पुडुचेरी', ['ta'], { ta: 'புதுச்சேரி' }),
  s('PB', 'Punjab', 'पंजाब', ['pa'], { pa: 'ਪੰਜਾਬ' }),
  s('RJ', 'Rajasthan', 'राजस्थान'),
  s('SK', 'Sikkim', 'सिक्किम', ['ne'], { ne: 'सिक्किम' }),
  s('TN', 'Tamil Nadu', 'तमिलनाडु', ['ta'], { ta: 'தமிழ்நாடு' }),
  s('TS', 'Telangana', 'तेलंगाना', ['te', 'ur'], { te: 'తెలంగాణ', ur: 'تلنگانہ' }),
  s('TR', 'Tripura', 'त्रिपुरा', ['bn'], { bn: 'ত্রিপুরা' }),
  s('UP', 'Uttar Pradesh', 'उत्तर प्रदेश'),
  s('UK', 'Uttarakhand', 'उत्तराखंड'),
  s('WB', 'West Bengal', 'पश्चिम बंगाल', ['bn'], { bn: 'পশ্চিমবঙ্গ' }),
];
