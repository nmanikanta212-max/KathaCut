import type { VoiceInfo } from './types.ts';

// Curated 75+ global & Indian languages with Microsoft Edge Neural voices.
// Telugu, Hindi, Tamil, Kannada, Malayalam, and English are pinned at the top.
export const CURATED_VOICES: VoiceInfo[] = [
  // Pinned Indian & Primary Global Voices
  { shortName: 'te-IN-MohanNeural', friendlyName: 'Mohan (Natural Telugu Male)', locale: 'te-IN', languageName: 'Telugu', nativeName: 'తెలుగు', gender: 'Male', pinned: true },
  { shortName: 'te-IN-ShrutiNeural', friendlyName: 'Shruti (Natural Telugu Female)', locale: 'te-IN', languageName: 'Telugu', nativeName: 'తెలుగు', gender: 'Female', pinned: true },
  { shortName: 'hi-IN-MadhurNeural', friendlyName: 'Madhur (Hindi Male)', locale: 'hi-IN', languageName: 'Hindi', nativeName: 'हिन्दी', gender: 'Male', pinned: true },
  { shortName: 'hi-IN-SwaraNeural', friendlyName: 'Swara (Hindi Female)', locale: 'hi-IN', languageName: 'Hindi', nativeName: 'हिन्दी', gender: 'Female', pinned: true },
  { shortName: 'ta-IN-ValluvarNeural', friendlyName: 'Valluvar (Tamil Male)', locale: 'ta-IN', languageName: 'Tamil', nativeName: 'தமிழ்', gender: 'Male', pinned: true },
  { shortName: 'ta-IN-PallaviNeural', friendlyName: 'Pallavi (Tamil Female)', locale: 'ta-IN', languageName: 'Tamil', nativeName: 'தமிழ்', gender: 'Female', pinned: true },
  { shortName: 'kn-IN-GaganNeural', friendlyName: 'Gagan (Kannada Male)', locale: 'kn-IN', languageName: 'Kannada', nativeName: 'ಕನ್ನಡ', gender: 'Male', pinned: true },
  { shortName: 'kn-IN-SapnaNeural', friendlyName: 'Sapna (Kannada Female)', locale: 'kn-IN', languageName: 'Kannada', nativeName: 'ಕನ್ನಡ', gender: 'Female', pinned: true },
  { shortName: 'ml-IN-MidhunNeural', friendlyName: 'Midhun (Malayalam Male)', locale: 'ml-IN', languageName: 'Malayalam', nativeName: 'മലയാളം', gender: 'Male', pinned: true },
  { shortName: 'ml-IN-SobhanaNeural', friendlyName: 'Sobhana (Malayalam Female)', locale: 'ml-IN', languageName: 'Malayalam', nativeName: 'മലയാളം', gender: 'Female', pinned: true },
  { shortName: 'en-US-AndrewNeural', friendlyName: 'Andrew (English US Male)', locale: 'en-US', languageName: 'English (US)', nativeName: 'English', gender: 'Male', pinned: true },
  { shortName: 'en-US-AvaNeural', friendlyName: 'Ava (English US Female)', locale: 'en-US', languageName: 'English (US)', nativeName: 'English', gender: 'Female', pinned: true },
  { shortName: 'en-IN-PrabhatNeural', friendlyName: 'Prabhat (Indian English Male)', locale: 'en-IN', languageName: 'English (India)', nativeName: 'English (IN)', gender: 'Male', pinned: true },
  { shortName: 'en-IN-NeerjaNeural', friendlyName: 'Neerja (Indian English Female)', locale: 'en-IN', languageName: 'English (India)', nativeName: 'English (IN)', gender: 'Female', pinned: true },

  // Additional Indian Languages
  { shortName: 'bn-IN-BashkarNeural', friendlyName: 'Bashkar (Bengali Male)', locale: 'bn-IN', languageName: 'Bengali', nativeName: 'বাংলা', gender: 'Male' },
  { shortName: 'bn-IN-TanishaaNeural', friendlyName: 'Tanishaa (Bengali Female)', locale: 'bn-IN', languageName: 'Bengali', nativeName: 'বাংলা', gender: 'Female' },
  { shortName: 'mr-IN-ManoharNeural', friendlyName: 'Manohar (Marathi Male)', locale: 'mr-IN', languageName: 'Marathi', nativeName: 'मराठी', gender: 'Male' },
  { shortName: 'mr-IN-AarohiNeural', friendlyName: 'Aarohi (Marathi Female)', locale: 'mr-IN', languageName: 'Marathi', nativeName: 'मराठी', gender: 'Female' },
  { shortName: 'gu-IN-NiranjanNeural', friendlyName: 'Niranjan (Gujarati Male)', locale: 'gu-IN', languageName: 'Gujarati', nativeName: 'ગુજરાતી', gender: 'Male' },
  { shortName: 'gu-IN-DhwaniNeural', friendlyName: 'Dhwani (Gujarati Female)', locale: 'gu-IN', languageName: 'Gujarati', nativeName: 'ગુજરાતી', gender: 'Female' },
  { shortName: 'ur-IN-SalmanNeural', friendlyName: 'Salman (Urdu Male)', locale: 'ur-IN', languageName: 'Urdu', nativeName: 'اردو', gender: 'Male' },
  { shortName: 'ur-IN-GulNeural', friendlyName: 'Gul (Urdu Female)', locale: 'ur-IN', languageName: 'Urdu', nativeName: 'اردو', gender: 'Female' },
  { shortName: 'ne-NP-SagarNeural', friendlyName: 'Sagar (Nepali Male)', locale: 'ne-NP', languageName: 'Nepali', nativeName: 'नेपाली', gender: 'Male' },
  { shortName: 'si-LK-SameeraNeural', friendlyName: 'Sameera (Sinhala Male)', locale: 'si-LK', languageName: 'Sinhala', nativeName: 'සිංහල', gender: 'Male' },

  // Global Languages (75+ Coverage)
  { shortName: 'en-GB-RyanNeural', friendlyName: 'Ryan (English UK Male)', locale: 'en-GB', languageName: 'English (UK)', nativeName: 'English (UK)', gender: 'Male' },
  { shortName: 'en-GB-SoniaNeural', friendlyName: 'Sonia (English UK Female)', locale: 'en-GB', languageName: 'English (UK)', nativeName: 'English (UK)', gender: 'Female' },
  { shortName: 'en-AU-WilliamNeural', friendlyName: 'William (English AU Male)', locale: 'en-AU', languageName: 'English (AU)', nativeName: 'English (AU)', gender: 'Male' },
  { shortName: 'es-ES-AlvaroNeural', friendlyName: 'Alvaro (Spanish Male)', locale: 'es-ES', languageName: 'Spanish (Spain)', nativeName: 'Español', gender: 'Male' },
  { shortName: 'es-MX-DaliaNeural', friendlyName: 'Dalia (Spanish Mexico Female)', locale: 'es-MX', languageName: 'Spanish (Mexico)', nativeName: 'Español (MX)', gender: 'Female' },
  { shortName: 'fr-FR-HenriNeural', friendlyName: 'Henri (French Male)', locale: 'fr-FR', languageName: 'French', nativeName: 'Français', gender: 'Male' },
  { shortName: 'fr-FR-DeniseNeural', friendlyName: 'Denise (French Female)', locale: 'fr-FR', languageName: 'French', nativeName: 'Français', gender: 'Female' },
  { shortName: 'de-DE-ConradNeural', friendlyName: 'Conrad (German Male)', locale: 'de-DE', languageName: 'German', nativeName: 'Deutsch', gender: 'Male' },
  { shortName: 'de-DE-KatjaNeural', friendlyName: 'Katja (German Female)', locale: 'de-DE', languageName: 'German', nativeName: 'Deutsch', gender: 'Female' },
  { shortName: 'it-IT-DiegoNeural', friendlyName: 'Diego (Italian Male)', locale: 'it-IT', languageName: 'Italian', nativeName: 'Italiano', gender: 'Male' },
  { shortName: 'it-IT-ElsaNeural', friendlyName: 'Elsa (Italian Female)', locale: 'it-IT', languageName: 'Italian', nativeName: 'Italiano', gender: 'Female' },
  { shortName: 'pt-BR-AntonioNeural', friendlyName: 'Antonio (Portuguese BR Male)', locale: 'pt-BR', languageName: 'Portuguese (Brazil)', nativeName: 'Português', gender: 'Male' },
  { shortName: 'pt-PT-RaquelNeural', friendlyName: 'Raquel (Portuguese PT Female)', locale: 'pt-PT', languageName: 'Portuguese (Portugal)', nativeName: 'Português (PT)', gender: 'Female' },
  { shortName: 'ja-JP-KeitaNeural', friendlyName: 'Keita (Japanese Male)', locale: 'ja-JP', languageName: 'Japanese', nativeName: '日本語', gender: 'Male' },
  { shortName: 'ja-JP-NanamiNeural', friendlyName: 'Nanami (Japanese Female)', locale: 'ja-JP', languageName: 'Japanese', nativeName: '日本語', gender: 'Female' },
  { shortName: 'ko-KR-InJoonNeural', friendlyName: 'InJoon (Korean Male)', locale: 'ko-KR', languageName: 'Korean', nativeName: '한국어', gender: 'Male' },
  { shortName: 'ko-KR-SunHiNeural', friendlyName: 'SunHi (Korean Female)', locale: 'ko-KR', languageName: 'Korean', nativeName: '한국어', gender: 'Female' },
  { shortName: 'zh-CN-YunxiNeural', friendlyName: 'Yunxi (Chinese Mandarin Male)', locale: 'zh-CN', languageName: 'Chinese (Mandarin)', nativeName: '中文', gender: 'Male' },
  { shortName: 'zh-CN-XiaoxiaoNeural', friendlyName: 'Xiaoxiao (Chinese Mandarin Female)', locale: 'zh-CN', languageName: 'Chinese (Mandarin)', nativeName: '中文', gender: 'Female' },
  { shortName: 'zh-HK-WanLungNeural', friendlyName: 'WanLung (Cantonese Male)', locale: 'zh-HK', languageName: 'Chinese (Cantonese)', nativeName: '粵語', gender: 'Male' },
  { shortName: 'zh-TW-HsiaoChenNeural', friendlyName: 'HsiaoChen (Chinese Taiwan Female)', locale: 'zh-TW', languageName: 'Chinese (Taiwan)', nativeName: '繁體中文', gender: 'Female' },
  { shortName: 'ar-SA-HamedNeural', friendlyName: 'Hamed (Arabic Male)', locale: 'ar-SA', languageName: 'Arabic', nativeName: 'العربية', gender: 'Male' },
  { shortName: 'ar-EG-SalmaNeural', friendlyName: 'Salma (Arabic Egypt Female)', locale: 'ar-EG', languageName: 'Arabic (Egypt)', nativeName: 'العربية', gender: 'Female' },
  { shortName: 'ru-RU-DmitryNeural', friendlyName: 'Dmitry (Russian Male)', locale: 'ru-RU', languageName: 'Russian', nativeName: 'Русский', gender: 'Male' },
  { shortName: 'ru-RU-SvetlanaNeural', friendlyName: 'Svetlana (Russian Female)', locale: 'ru-RU', languageName: 'Russian', nativeName: 'Русский', gender: 'Female' },
  { shortName: 'tr-TR-AhmetNeural', friendlyName: 'Ahmet (Turkish Male)', locale: 'tr-TR', languageName: 'Turkish', nativeName: 'Türkçe', gender: 'Male' },
  { shortName: 'tr-TR-EmelNeural', friendlyName: 'Emel (Turkish Female)', locale: 'tr-TR', languageName: 'Turkish', nativeName: 'Türkçe', gender: 'Female' },
  { shortName: 'id-ID-ArdiNeural', friendlyName: 'Ardi (Indonesian Male)', locale: 'id-ID', languageName: 'Indonesian', nativeName: 'Bahasa Indonesia', gender: 'Male' },
  { shortName: 'ms-MY-OsmanNeural', friendlyName: 'Osman (Malay Male)', locale: 'ms-MY', languageName: 'Malay', nativeName: 'Bahasa Melayu', gender: 'Male' },
  { shortName: 'th-TH-NiwatNeural', friendlyName: 'Niwat (Thai Male)', locale: 'th-TH', languageName: 'Thai', nativeName: 'ไทย', gender: 'Male' },
  { shortName: 'vi-VN-NamMinhNeural', friendlyName: 'NamMinh (Vietnamese Male)', locale: 'vi-VN', languageName: 'Vietnamese', nativeName: 'Tiếng Việt', gender: 'Male' },
  { shortName: 'fil-PH-AngeloNeural', friendlyName: 'Angelo (Filipino Male)', locale: 'fil-PH', languageName: 'Filipino', nativeName: 'Filipino', gender: 'Male' },
  { shortName: 'nl-NL-MaartenNeural', friendlyName: 'Maarten (Dutch Male)', locale: 'nl-NL', languageName: 'Dutch', nativeName: 'Nederlands', gender: 'Male' },
  { shortName: 'pl-PL-MarekNeural', friendlyName: 'Marek (Polish Male)', locale: 'pl-PL', languageName: 'Polish', nativeName: 'Polski', gender: 'Male' },
  { shortName: 'sv-SE-MattiasNeural', friendlyName: 'Mattias (Swedish Male)', locale: 'sv-SE', languageName: 'Swedish', nativeName: 'Svenska', gender: 'Male' },
  { shortName: 'nb-NO-FinnNeural', friendlyName: 'Finn (Norwegian Male)', locale: 'nb-NO', languageName: 'Norwegian', nativeName: 'Norsk', gender: 'Male' },
  { shortName: 'da-DK-JeppeNeural', friendlyName: 'Jeppe (Danish Male)', locale: 'da-DK', languageName: 'Danish', nativeName: 'Dansk', gender: 'Male' },
  { shortName: 'fi-FI-HarriNeural', friendlyName: 'Harri (Finnish Male)', locale: 'fi-FI', languageName: 'Finnish', nativeName: 'Suomi', gender: 'Male' },
  { shortName: 'el-GR-NestorasNeural', friendlyName: 'Nestoras (Greek Male)', locale: 'el-GR', languageName: 'Greek', nativeName: 'Ελληνικά', gender: 'Male' },
  { shortName: 'he-IL-AvriNeural', friendlyName: 'Avri (Hebrew Male)', locale: 'he-IL', languageName: 'Hebrew', nativeName: 'עברית', gender: 'Male' },
  { shortName: 'uk-UA-OstapNeural', friendlyName: 'Ostap (Ukrainian Male)', locale: 'uk-UA', languageName: 'Ukrainian', nativeName: 'Українська', gender: 'Male' },
  { shortName: 'cs-CZ-AntoninNeural', friendlyName: 'Antonin (Czech Male)', locale: 'cs-CZ', languageName: 'Czech', nativeName: 'Čeština', gender: 'Male' },
  { shortName: 'ro-RO-EmilNeural', friendlyName: 'Emil (Romanian Male)', locale: 'ro-RO', languageName: 'Romanian', nativeName: 'Română', gender: 'Male' },
  { shortName: 'hu-HU-TamasNeural', friendlyName: 'Tamas (Hungarian Male)', locale: 'hu-HU', languageName: 'Hungarian', nativeName: 'Magyar', gender: 'Male' },
  { shortName: 'sk-SK-LukasNeural', friendlyName: 'Lukas (Slovak Male)', locale: 'sk-SK', languageName: 'Slovak', nativeName: 'Slovenčina', gender: 'Male' },
  { shortName: 'bg-BG-BorislavNeural', friendlyName: 'Borislav (Bulgarian Male)', locale: 'bg-BG', languageName: 'Bulgarian', nativeName: 'Български', gender: 'Male' },
  { shortName: 'hr-HR-SreckoNeural', friendlyName: 'Srecko (Croatian Male)', locale: 'hr-HR', languageName: 'Croatian', nativeName: 'Hrvatski', gender: 'Male' },
  { shortName: 'sr-RS-NicholasNeural', friendlyName: 'Nicholas (Serbian Male)', locale: 'sr-RS', languageName: 'Serbian', nativeName: 'Српски', gender: 'Male' },
  { shortName: 'sl-SI-RokNeural', friendlyName: 'Rok (Slovenian Male)', locale: 'sl-SI', languageName: 'Slovenian', nativeName: 'Slovenščina', gender: 'Male' },
  { shortName: 'lt-LT-LeonasNeural', friendlyName: 'Leonas (Lithuanian Male)', locale: 'lt-LT', languageName: 'Lithuanian', nativeName: 'Lietuvių', gender: 'Male' },
  { shortName: 'lv-LV-NilsNeural', friendlyName: 'Nils (Latvian Male)', locale: 'lv-LV', languageName: 'Latvian', nativeName: 'Latviešu', gender: 'Male' },
  { shortName: 'et-EE-KertNeural', friendlyName: 'Kert (Estonian Male)', locale: 'et-EE', languageName: 'Estonian', nativeName: 'Eesti', gender: 'Male' },
  { shortName: 'fa-IR-FaridNeural', friendlyName: 'Farid (Persian Male)', locale: 'fa-IR', languageName: 'Persian', nativeName: 'فارسی', gender: 'Male' },
  { shortName: 'sw-KE-RafikiNeural', friendlyName: 'Rafiki (Swahili Male)', locale: 'sw-KE', languageName: 'Swahili', nativeName: 'Kiswahili', gender: 'Male' },
  { shortName: 'af-ZA-WillemNeural', friendlyName: 'Willem (Afrikaans Male)', locale: 'af-ZA', languageName: 'Afrikaans', nativeName: 'Afrikaans', gender: 'Male' },
  { shortName: 'am-ET-AmehaNeural', friendlyName: 'Ameha (Amharic Male)', locale: 'am-ET', languageName: 'Amharic', nativeName: 'አማርኛ', gender: 'Male' },
  { shortName: 'az-AZ-BabekNeural', friendlyName: 'Babek (Azerbaijani Male)', locale: 'az-AZ', languageName: 'Azerbaijani', nativeName: 'Azərbaycan', gender: 'Male' },
  { shortName: 'ca-ES-EnricNeural', friendlyName: 'Enric (Catalan Male)', locale: 'ca-ES', languageName: 'Catalan', nativeName: 'Català', gender: 'Male' },
  { shortName: 'cy-GB-AledNeural', friendlyName: 'Aled (Welsh Male)', locale: 'cy-GB', languageName: 'Welsh', nativeName: 'Cymraeg', gender: 'Male' },
  { shortName: 'ga-IE-ColmNeural', friendlyName: 'Colm (Irish Male)', locale: 'ga-IE', languageName: 'Irish', nativeName: 'Gaeilge', gender: 'Male' },
  { shortName: 'gl-ES-RoiNeural', friendlyName: 'Roi (Galician Male)', locale: 'gl-ES', languageName: 'Galician', nativeName: 'Galego', gender: 'Male' },
  { shortName: 'is-IS-GunnarNeural', friendlyName: 'Gunnar (Icelandic Male)', locale: 'is-IS', languageName: 'Icelandic', nativeName: 'Íslenska', gender: 'Male' },
  { shortName: 'ka-GE-GiorgiNeural', friendlyName: 'Giorgi (Georgian Male)', locale: 'ka-GE', languageName: 'Georgian', nativeName: 'ქართული', gender: 'Male' },
  { shortName: 'kk-KZ-DauletNeural', friendlyName: 'Daulet (Kazakh Male)', locale: 'kk-KZ', languageName: 'Kazakh', nativeName: 'Қазақша', gender: 'Male' },
  { shortName: 'km-KH-PisethNeural', friendlyName: 'Piseth (Khmer Male)', locale: 'km-KH', languageName: 'Khmer', nativeName: 'ខ្មែរ', gender: 'Male' },
  { shortName: 'lo-LA-ChanthavongNeural', friendlyName: 'Chanthavong (Lao Male)', locale: 'lo-LA', languageName: 'Lao', nativeName: 'ລາວ', gender: 'Male' },
  { shortName: 'mk-MK-AleksandarNeural', friendlyName: 'Aleksandar (Macedonian Male)', locale: 'mk-MK', languageName: 'Macedonian', nativeName: 'Македонски', gender: 'Male' },
  { shortName: 'mn-MN-BataaNeural', friendlyName: 'Bataa (Mongolian Male)', locale: 'mn-MN', languageName: 'Mongolian', nativeName: 'Монгол', gender: 'Male' },
  { shortName: 'my-MM-ThihaNeural', friendlyName: 'Thiha (Burmese Male)', locale: 'my-MM', languageName: 'Burmese', nativeName: 'မြန်မာ', gender: 'Male' },
  { shortName: 'ps-AF-GulNawazNeural', friendlyName: 'GulNawaz (Pashto Male)', locale: 'ps-AF', languageName: 'Pashto', nativeName: 'پښتو', gender: 'Male' },
  { shortName: 'so-SO-MuuseNeural', friendlyName: 'Muuse (Somali Male)', locale: 'so-SO', languageName: 'Somali', nativeName: 'Soomaali', gender: 'Male' },
  { shortName: 'sq-AL-IlirNeural', friendlyName: 'Ilir (Albanian Male)', locale: 'sq-AL', languageName: 'Albanian', nativeName: 'Shqip', gender: 'Male' },
  { shortName: 'uz-UZ-SardorNeural', friendlyName: 'Sardor (Uzbek Male)', locale: 'uz-UZ', languageName: 'Uzbek', nativeName: 'Oʻzbek', gender: 'Male' },
  { shortName: 'zu-ZA-ThembaNeural', friendlyName: 'Themba (Zulu Male)', locale: 'zu-ZA', languageName: 'Zulu', nativeName: 'isiZulu', gender: 'Male' },
  { shortName: 'bs-BA-GoranNeural', friendlyName: 'Goran (Bosnian Male)', locale: 'bs-BA', languageName: 'Bosnian', nativeName: 'Bosanski', gender: 'Male' },
  { shortName: 'mt-MT-JosephNeural', friendlyName: 'Joseph (Maltese Male)', locale: 'mt-MT', languageName: 'Maltese', nativeName: 'Malti', gender: 'Male' },
  { shortName: 'jv-ID-DimasNeural', friendlyName: 'Dimas (Javanese Male)', locale: 'jv-ID', languageName: 'Javanese', nativeName: 'Basa Jawa', gender: 'Male' },
  { shortName: 'su-ID-JajangNeural', friendlyName: 'Jajang (Sundanese Male)', locale: 'su-ID', languageName: 'Sundanese', nativeName: 'Basa Sunda', gender: 'Male' },
];

export function getVoiceByShortName(shortName: string): VoiceInfo {
  const match = CURATED_VOICES.find((v) => v.shortName === shortName);
  return match || CURATED_VOICES[0];
}

export function getFontForLocale(locale: string): string {
  const lower = locale.toLowerCase();
  if (lower.startsWith('te')) return 'Noto Sans Telugu';
  if (lower.startsWith('hi') || lower.startsWith('mr') || lower.startsWith('ne')) return 'Noto Sans Devanagari';
  if (lower.startsWith('ta')) return 'Noto Sans Tamil';
  if (lower.startsWith('kn')) return 'Noto Sans Kannada';
  if (lower.startsWith('ml')) return 'Noto Sans Malayalam';
  return 'Noto Sans';
}

export function isValidVoiceShortName(shortName: string): boolean {
  return /^[a-z]{2,3}-[A-Z]{2}-[A-Za-z0-9]+Neural$/.test(shortName);
}
