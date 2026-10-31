(() => {
  const LOCALES = {
    en: {
      dir: 'ltr',
      metaTitle: 'Mosque Accountant | MayleSoft',
      metaDescription: 'Mosque Accountant by MayleSoft — ledger, funds, and reports for one mosque on one Windows PC. Data stays on your computer.',
      skip: 'Skip to content',
      brandHome: 'Mosque Accountant home',
      openMenu: 'Open menu',
      closeMenu: 'Close menu',
      navPrimary: 'Primary',
      navFeatures: 'Features',
      navDownload: 'Download',
      navSupport: 'Support',
      navCta: 'Get the app',
      langLabel: 'Language',
      heroIntro: 'Introduction',
      brand: 'Mosque Accountant',
      slogans: [
        'Every gift, held in trust.',
        'A clear ledger for a living mosque.',
        'Quiet books. Exact hands.',
        'Funds that serve the people.'
      ],
      lede: 'Ledger, funds, and printable reports for one mosque on one Windows computer. Built by MayleSoft.',
      downloadWindows: 'Download for Windows',
      ctaMeta: 'Windows 10 / 11 · MayleSoft Installer {version} · 30-day trial',
      previewLabel: 'Product preview',
      mockAria: 'Illustrative ledger overview; not an actual application screenshot',
      mockRail: 'Finance',
      mockOverview: 'Overview',
      mockTx: 'Transactions',
      mockFunds: 'Funds',
      mockReports: 'Reports',
      mockKicker: 'Welcome',
      mockHeading: 'Financial overview',
      mockIncome: 'Total income',
      mockExpense: 'Total expenses',
      mockBalance: 'Net balance',
      mockNote: 'Illustrative figures · Not actual data',
      featuresTitle: 'Books that stay with the mosque.',
      featuresLede: 'One computer. Clear funds. A trail of who saved each entry.',
      feature1Title: 'Ledger and funds',
      feature1Body: 'Record income and expenses across General, Zakat, Community, Building, and any fund you add.',
      feature2Title: 'Reports you can print',
      feature2Body: 'Period and fund charts with hover detail, then open a printable page when you need a clear copy.',
      feature3Title: 'Backup and people',
      feature3Body: 'Admin backup of the books, funds, people, and settings. Sign-in records who saved or updated each row.',
      feature4Title: 'English, Arabic, Somali',
      feature4Body: 'Switch the whole workspace language. Arabic uses a right-to-left layout.',
      downloadTitle: 'Install on this mosque’s computer.',
      downloadBody: 'Use the MayleSoft installer for Windows. The books stay on that PC. Use Backup in Settings to keep a private copy elsewhere.',
      downloadNote: 'A 30-day trial starts automatically. Email kamaaloos@gmail.com with your Install ID for an extension or a forgotten admin password.',
      downloadChecking: 'Checking installer availability…',
      downloadInstaller: 'Download installer',
      downloadExpected: 'Expected file:',
      footerHelp: 'Need help?',
      statusLocalOk: 'Installer verified: {file}{size}.',
      statusMissing: '{file} is not on this host yet. Build it with npm run ship, then place it in landing/downloads.',
      statusFilePreview: 'Local preview: serve over http:// to verify the installer file.',
      statusBlobOk: 'Installer ready: {file}{size}.',
      statusBlobWarn: 'Could not verify the download URL yet.'
    },
    ar: {
      dir: 'rtl',
      metaTitle: 'محاسب المسجد | MayleSoft',
      metaDescription: 'محاسب المسجد من MayleSoft — دفتر وصناديق وتقارير لمسجد واحد على حاسوب ويندوز. البيانات تبقى على حاسوبك.',
      skip: 'تخطَّ إلى المحتوى',
      brandHome: 'الصفحة الرئيسية لمحاسب المسجد',
      openMenu: 'فتح القائمة',
      closeMenu: 'إغلاق القائمة',
      navPrimary: 'أساسي',
      navFeatures: 'الميزات',
      navDownload: 'التنزيل',
      navSupport: 'الدعم',
      navCta: 'احصل على التطبيق',
      langLabel: 'اللغة',
      heroIntro: 'مقدمة',
      brand: 'محاسب المسجد',
      slogans: [
        'كل عطية محفوظة بالأمانة.',
        'دفتر واضح لمسجد حي.',
        'كتب هادئة. أيدٍ دقيقة.',
        'صناديق تخدم الناس.'
      ],
      lede: 'دفتر وصناديق وتقارير قابلة للطباعة لمسجد واحد على حاسوب ويندوز. من تطوير MayleSoft.',
      downloadWindows: 'تنزيل لويندوز',
      ctaMeta: 'ويندوز 10 / 11 · مثبت MayleSoft {version} · تجربة 30 يوماً',
      previewLabel: 'معاينة المنتج',
      mockAria: 'معاينة توضيحية للدفاتر؛ ليست لقطة شاشة حقيقية',
      mockRail: 'المالية',
      mockOverview: 'نظرة عامة',
      mockTx: 'المعاملات',
      mockFunds: 'الصناديق',
      mockReports: 'التقارير',
      mockKicker: 'السلام عليكم',
      mockHeading: 'نظرة مالية عامة',
      mockIncome: 'إجمالي الدخل',
      mockExpense: 'إجمالي المصروفات',
      mockBalance: 'صافي الرصيد',
      mockNote: 'أرقام توضيحية · ليست بيانات حقيقية',
      featuresTitle: 'دفاتر تبقى مع المسجد.',
      featuresLede: 'حاسوب واحد. صناديق واضحة. أثر لمن حفظ كل قيد.',
      feature1Title: 'الدفتر والصناديق',
      feature1Body: 'سجّل الدخل والمصروفات عبر العام والزكاة والمجتمع والبناء وأي صندوق تضيفه.',
      feature2Title: 'تقارير قابلة للطباعة',
      feature2Body: 'رسوم للفترة والصندوق مع تفاصيل عند التمرير، ثم صفحة للطباعة عند الحاجة.',
      feature3Title: 'نسخة احتياطية وأشخاص',
      feature3Body: 'نسخ احتياطي للمدير للدفاتر والصناديق والأشخاص والإعدادات. تسجيل الدخول يسجّل من حفظ أو حدّث كل صف.',
      feature4Title: 'الإنجليزية والعربية والصومالية',
      feature4Body: 'بدّل لغة مساحة العمل بالكامل. العربية تستخدم تخطيطاً من اليمين إلى اليسار.',
      downloadTitle: 'ثبّت على حاسوب هذا المسجد.',
      downloadBody: 'استخدم مثبت MayleSoft لويندوز. تبقى الدفاتر على ذلك الحاسوب. استخدم النسخ الاحتياطي في الإعدادات لحفظ نسخة خاصة في مكان آخر.',
      downloadNote: 'تبدأ تجربة 30 يوماً تلقائياً. راسل kamaaloos@gmail.com بمعرّف التثبيت للتمديد أو نسيان كلمة مرور المدير.',
      downloadChecking: 'جارٍ التحقق من توفر المثبت…',
      downloadInstaller: 'تنزيل المثبت',
      downloadExpected: 'الملف المتوقع:',
      footerHelp: 'تحتاج مساعدة؟',
      statusLocalOk: 'تم التحقق من المثبت: {file}{size}.',
      statusMissing: '{file} غير موجود على هذا المضيف بعد. ابنِه بـ npm run ship ثم ضعه في landing/downloads.',
      statusFilePreview: 'معاينة محلية: قدّم الصفحة عبر http:// للتحقق من ملف المثبت.',
      statusBlobOk: 'المثبت جاهز: {file}{size}.',
      statusBlobWarn: 'تعذر التحقق من رابط التنزيل بعد.'
    },
    so: {
      dir: 'ltr',
      metaTitle: 'Xisaabiye Masjid | MayleSoft',
      metaDescription: 'Xisaabiye Masjid ee MayleSoft — buug-xisaabeed, sanduuqyo, iyo warbixinno hal masjid oo kombuyuutar Windows ah. Xogtu waxay ku hartaa kombuyuutarkaaga.',
      skip: 'U gudub nuxurka',
      brandHome: 'Bogga hore ee Xisaabiye Masjid',
      openMenu: 'Fur liiska',
      closeMenu: 'Xir liiska',
      navPrimary: 'Aasaasiga',
      navFeatures: 'Astaamaha',
      navDownload: 'Soo dejiso',
      navSupport: 'Taageero',
      navCta: 'Hel barnaamijka',
      langLabel: 'Luqadda',
      heroIntro: 'Hordhac',
      brand: 'Xisaabiye Masjid',
      slogans: [
        'Hadiaad kasta, ammaan ahaan loo hayaa.',
        'Buug cad oo masjid nool.',
        'Buugaag deggan. Gacmo sax ah.',
        'Sanduuqyo u adeega dadka.'
      ],
      lede: 'Buug-xisaabeed, sanduuqyo, iyo warbixinno la daabacan karo oo loogu talagalay hal masjid oo kombuyuutar Windows ah. Waxaa sameeyay MayleSoft.',
      downloadWindows: 'Soo deji Windows',
      ctaMeta: 'Windows 10 / 11 · MayleSoft Installer {version} · 30 maalmood tijaabo',
      previewLabel: 'Horudhac alaabta',
      mockAria: 'Horudhac tusaale ah oo buuga; ma aha sawir dhab ah',
      mockRail: 'Maaliyad',
      mockOverview: 'Guudmarka',
      mockTx: 'Macaamilada',
      mockFunds: 'Sanduuqyada',
      mockReports: 'Warbixinada',
      mockKicker: 'Soo dhawoow',
      mockHeading: 'Guudmarka maaliyadda',
      mockIncome: 'Dakhliga wadar ahaan',
      mockExpense: 'Kharashaadka wadar ahaan',
      mockBalance: 'Hadhaaga saafiga ah',
      mockNote: 'Tirooyin tusaale · Xog dhab ah maaha',
      featuresTitle: 'Buugaag ku hadha masjidka.',
      featuresLede: 'Hal kombuyuutar. Sanduuqyo cad. Raad ka mid ah cidda kaydisay gelin kasta.',
      feature1Title: 'Buuga iyo sanduuqyada',
      feature1Body: 'Diiwaangeli dakhliga iyo kharashaadka Guud, Zakat, Bulsho, Dhisid, iyo sanduuq kasta oo aad ku darto.',
      feature2Title: 'Warbixinno la daabacan karo',
      feature2Body: 'Jaantusyada muddada iyo sanduuqa oo leh faahfaahin, kadibna fur bog daabacan markaad u baahato.',
      feature3Title: 'Kayd iyo dad',
      feature3Body: 'Kaydka maamulaha ee buugaagta, sanduuqyada, dadka, iyo dejinta. Gelitaanku wuxuu diiwaangeliyaa cidda kaydisay ama cusbooneysiisay.',
      feature4Title: 'Ingiriisi, Carabi, Soomaali',
      feature4Body: 'Beddel luqadda goobta shaqada oo dhan. Carabigu wuxuu isticmaalaa qaabka midig-ila-bidix.',
      downloadTitle: 'Ku rakib kombuyuutarka masjidkan.',
      downloadBody: 'Isticmaal rakibaha MayleSoft ee Windows. Buugaagtu waxay ku hartaa kombuyuutarkaas. Isticmaal Kaydka Dejinta si aad u haysato nuqul gaar ah meel kale.',
      downloadNote: 'Tijaabo 30 maalmood ayaa si toos ah u bilaabmaysa. U dir email kamaaloos@gmail.com Aqoonsiga rakibaadda si loo kordhiyo ama furaha sirta maamulaha loo soo celiyo.',
      downloadChecking: 'Waa la hubinayaa in rakibaha diyaar yahay…',
      downloadInstaller: 'Soo deji rakibaha',
      downloadExpected: 'Faylka la filayo:',
      footerHelp: 'Ma u baahan tahay caawimo?',
      statusLocalOk: 'Rakibaha waa la xaqiijiyay: {file}{size}.',
      statusMissing: '{file} weli kuma jiro martigeliyahan. Ku samee npm run ship, kadibna geli landing/downloads.',
      statusFilePreview: 'Horudhac maxalli ah: ku soo bandhig http:// si aad u xaqiijiso faylka rakibaha.',
      statusBlobOk: 'Rakibaha waa diyaar: {file}{size}.',
      statusBlobWarn: 'Weli lama xaqiijin URL-ka soo dejinta.'
    }
  };

  let locale = 'en';

  const t = (key, vars = {}) => {
    const pack = LOCALES[locale] || LOCALES.en;
    let text = pack[key] ?? LOCALES.en[key] ?? key;
    if (typeof text !== 'string') return '';
    Object.entries(vars).forEach(([name, value]) => {
      text = text.replaceAll(`{${name}}`, String(value));
    });
    return text;
  };

  const slogans = () => {
    const list = LOCALES[locale]?.slogans;
    return Array.isArray(list) && list.length ? list : LOCALES.en.slogans;
  };

  const apply = (next) => {
    if (!LOCALES[next]) return;
    locale = next;
    const pack = LOCALES[locale];
    document.documentElement.lang = locale;
    document.documentElement.dir = pack.dir;
    document.title = pack.metaTitle;
    const meta = document.querySelector('meta[name="description"]');
    if (meta) meta.setAttribute('content', pack.metaDescription);

    document.querySelectorAll('[data-i18n]').forEach((node) => {
      const key = node.getAttribute('data-i18n');
      if (key) node.textContent = t(key);
    });
    document.querySelectorAll('[data-i18n-aria]').forEach((node) => {
      const key = node.getAttribute('data-i18n-aria');
      if (key) node.setAttribute('aria-label', t(key));
    });
    document.querySelectorAll('.lang-btn').forEach((btn) => {
      btn.setAttribute('aria-pressed', btn.getAttribute('data-lang') === locale ? 'true' : 'false');
    });
    window.dispatchEvent(new CustomEvent('mosque-landing-i18n'));
  };

  window.MOSQUE_I18N = { LOCALES, t, slogans, apply, get locale() { return locale; } };
})();
