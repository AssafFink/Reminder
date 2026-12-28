# ARCHITECTURE – אפליקציית תזכורות

מסמך זה מבוסס על `PRD.md` (דרישות F01–F06). החלטות ומקורות נבדקו ב־21 בדצמבר 2026, והמסמך עודכן ב־28 בדצמבר 2026 (ראה ADRs בסוף). המערכת היא Mobile Web/PWA בעברית, ללא Backend, ללא Database וללא חשבון משתמש.

## 1. Technology Stack שנבחר

| רכיב | טכנולוגיה | תפקיד |
|---|---|---|
| Frontend | React 19 + TypeScript (strict) | ממשק SPA, רכיבים, טפסים וניהול מצב מקומי |
| עיצוב | HTML5 + CSS רגיל | Mobile-first, RTL, Cards, Dialogs והתאמה למגע |
| Build | Vite + npm + Node.js 24 LTS ב־GitHub Actions; במחשב הפיתוח גם Node.js 22 (ADR-6) | פיתוח מקומי, ניהול תלויות ויצירת קבצים סטטיים; Node אינו שרת Production |
| State Management | React Hooks (`useState`, `useEffect`) | מצב הרשימה והחלונות, ללא Redux או ספריית Store נוספת |
| אחסון תזכורות | Web Storage API – `localStorage` | אחסון JSON מתמשך בדפדפן בלבד |
| תיאום בין חלונות | קריאה חוזרת לפני כל שינוי + `storage` event | עדכון רשימות באותו Origin, ללא מנגנון נעילה |
| PWA / Offline | `vite-plugin-pwa` + Workbox (`generateSW`), Web App Manifest, Service Worker, Cache API | התקנה, טעינה ללא אינטרנט וניהול גרסאות קובצי האפליקציה |
| מנגנון תזמון | JavaScript `Date`, `setTimeout`, Page Visibility API ואירועי lifecycle | זיהוי תזכורות שהגיע מועדן, ללא הבטחה לריצה ברקע |
| התראות מערכת | Notifications API + `ServiceWorkerRegistration.showNotification()` | הצגת התראה מקומית כאשר ההרשאה וסביבת הריצה מאפשרות |
| בדיקות | Vitest + React Testing Library + jsdom | בדיקות יחידה ואינטגרציה של לוגיקה וממשק |
| ניהול קוד | Git + GitHub | Repository יחיד, היסטוריית שינויים ו־CI/CD |
| Hosting | GitHub Pages + GitHub Actions | פרסום סטטי ב־HTTPS ופריסה אוטומטית |

### 1.1 נימוקי הבחירה

- **Frontend:** נבחנו React, Vue ו־Vanilla TypeScript. Vanilla הוא פתרון אפשרי ואף קטן יותר, אך React מאפשר רכיבים עצמאיים, ניהול עקבי של טפסים, רשימה וחלונות מתחרים, ובדיקות נוחות. Vue מציע יכולות דומות; React נבחר בזכות היקף האימוץ, התיעוד והדוגמאות הזמינות גם לכלי AI. בסקר Stack Overflow לשנת 2026 שיעור השימוש המדווח ב־React היה 41.5% לעומת 17.2% ב־Vue [1–3]. לא נדרש Next.js, SSR או Router למסך יחיד.
- **Build:** נבחנו Vite, Parcel ו־Rsbuild בהתאם לחלופות בתיעוד React. Vite מתאים ליישום סטטי ולתבנית React/TypeScript, ובעל אינטגרציה ישירה לכלי PWA ול־GitHub Pages [2,4].
- **אחסון:** `sessionStorage` אינו שומר נתונים לאחר סיום ה־session; IndexedDB מספק פעולות אסינכרוניות וטרנזקציות אך מוסיף מודל Database מקומי שאינו נחוץ לכמות קטנה של רשומות. `localStorage` מספיק למוצר, כל עוד גודל הנתונים מוגבל בפועל ומטופלים כשלי אחסון. אין שמירת תזכורות ב־Cache API [5,6].
- **PWA:** נבחנו Service Worker ידני, Workbox ישיר ו־`vite-plugin-pwa`. התוסף עם `generateSW` מפיק Manifest ו־Service Worker עם precache אוטומטי ומפחית שגיאות בניהול גרסאות. הטיפול בלחיצה על התראה מתווסף בקובץ קטן באמצעות `workbox.importScripts`, ולכן אין צורך ב־`injectManifest`; התזמון עצמו מתרחש בחלון האפליקציה [7].
- **התראות:** Popup בלבד לא נותן מענה לדרישה המותנית להתראת מערכת. Web Push דורש גורם חיצוני ששולח הודעות ומנוגד לאילוץ המקומי. נבחרו Notifications API והתזמון המקומי כפתרון Best Effort, בשילוב מנגנון השלמה בחזרה לאפליקציה [8–12].
- **Hosting:** נבחנו GitHub Pages, Cloudflare Pages ו־Vercel. שלושתם תומכים בפרסום סטטי ופריסה מ־GitHub; GitHub Pages נבחר משום שהקוד כבר נמצא ב־GitHub ואין צורך בחשבון Hosting נוסף. Vercel Hobby מוגבל לשימוש אישי לא מסחרי; Cloudflare Pages הוא חלופה טובה אם מדיניות GitHub Pages או פרטיות הקוד אינן מתאימות [13–16].
- **תחזוקה ועלויות:** אין עלויות API, שרת רץ או Database. כל חישוב התזכורות מתבצע במכשיר; העומס אינו גדל בצד שרת עם מספר המשתמשים, מלבד תעבורת הקבצים הסטטיים. נועלים גרסאות תלויות תואמות ב־`package-lock.json`, משתמשים בגרסאות Stable בלבד ובודקים את דרישות Node ו־peer dependencies בעת התקנתן. אין צורך בגרסאות ניסיוניות.

### 1.2 מגבלה קריטית: התראות ברקע

PWA אינה אפליקציה Native ואינה מקבלת מנגנון תזמון מקומי מובטח של מערכת ההפעלה. `setTimeout` עשוי להתעכב, והדפדפן עשוי להשהות או לסגור את ה־Page. Service Worker מופעל בתגובה לאירועים ומופסק כאשר אינו נחוץ; אין להשתמש בו כ־Cron או כ־Scheduler קבוע. גם Web Push, אילו היה מותר, לא היה פתרון מקומי מלא ב־Offline. [8–12]

| מצב | התנהגות המימוש |
|---|---|
| האפליקציה בחזית | Popup בהזדמנות הריצה הראשונה במועד או אחריו |
| האפליקציה ברקע וה־Page עדיין רץ | ניסיון להציג System Notification אם קיימת הרשאה ו־Service Worker פעיל; התזכורת נשמרת עד "הבנתי" |
| האפליקציה ברקע אך הושהתה, המכשיר נעול או האפליקציה נסגרה | אין הבטחת התראה; התזכורת נשארת באחסון עד חזרת האפליקציה לפעילות |
| הרשאה נדחתה או API אינו זמין | Popup בחזרה לחזית; אין מחיקה בגלל עצם חלוף הזמן |
| Offline | אותה לוגיקה מקומית, בכפוף ליכולות המכשיר; אין צורך בשרת או ב־Push subscription |

ב־iOS תמיכה בהתראות Web עבור Home Screen Web Apps קיימת החל מ־iOS 16.4, וההרשאה חייבת להתבקש בעקבות פעולה ישירה של המשתמש. אין להסיק מכך שהתראות מקומיות מתוזמנות תמיד נתמכות. יכולת הצגה באמצעות `showNotification` תיבדק בפועל גם ללא Push. [9,10]

המגבלה התקבלה במודע והוחלט להישאר ללא שרת (ADR-1). אם בעתיד יידרשו התראות מובטחות גם כשהאפליקציה סגורה, יהיה צורך בשינוי אילוצי המוצר ובבחינה של פתרון Native או שירות תזמון חיצוני.

## 2. ארכיטקטורת המערכת

### 2.1 מבנה כללי

SPA יחיד המורכב מקבצים סטטיים, המוגשים ב־HTTPS מ־GitHub Pages. כל הלוגיקה העסקית מתבצעת בדפדפן. אין REST API, Backend, Authentication, Cloud Database, Object Storage, שירות AI או אינטגרציות חיצוניות בזמן שימוש.

```mermaid
flowchart TD
    GH[GitHub Repository] --> CI[GitHub Actions: test and build]
    CI --> HOST[GitHub Pages: static HTTPS hosting]
    HOST --> SW[Service Worker / Workbox]
    SW <--> CACHE[Cache API: app assets]
    SW --> UI[React SPA]
    UI --> APP[Reminder Controller]
    APP --> STORE[Local Storage Repository]
    STORE <--> LS[localStorage: JSON]
    APP --> SCH[Reminder Scheduler]
    SCH --> APP
    APP --> UI
    APP --> NOTIF[Notification Adapter]
    NOTIF --> SW
    SW --> OS[System Notification]
```

ה־Service Worker מטפל בטעינת הקבצים, בתשתית הצגת התראות ובפתיחת האפליקציה בלחיצה על התראה; אין בו Scheduler ואין לו גישה ל־localStorage. פעולות התזכורות מבוצעות ב־Page בלבד. GitHub Pages אינו מקבל את תוכן התזכורות.

### 2.2 Modules ושכבות לוגיות

| Module | אחריות |
|---|---|
| Presentation | מסך הבית, פס הודעה, רשימת Cards, מצב ריק, Popup יצירה, אישור מחיקה, Popup תזכורת ומסך נתונים פגומים. מציג State ואינו כותב ישירות לאחסון |
| Reminder Controller | תיאום פעולות יצירה, מחיקה והצגה; Validation, סנכרון State, טיפול בכשלים ותור התראות |
| Domain | טיפוסי נתונים, כללי Validation, חישוב זמן, מיון וקביעת Due Reminders; פונקציות ללא תלות ב־UI |
| Reminder Repository | קריאה וכתיבה של JSON, אימות מבנה, גרסת סכימה, איפוס לאחר אישור וטיפול בכשלים |
| Scheduler | ניהול Timer יחיד, בדיקה בהפעלה ובחזרה לפעילות, זיהוי מועדים שהגיעו והעברה ל־Controller |
| Notification Adapter | בדיקת זמינות API, הרשאות, `showNotification`, סגירת התראה לאחר אישור, החזרת תוצאת ניסיון ההצגה |
| PWA Infrastructure | Manifest, רישום Service Worker, precache, עדכון גרסאות ומוכנות Offline |

כיוון התלויות: Presentation פונה ל־Controller; ה־Controller משתמש ב־Domain, Repository ו־Notification Adapter; ה־Scheduler מפעיל בדיקות דרך ה־Controller. ה־Domain עצמאי. אין צורך ב־Microservices, DI Container או Event Bus.

### 2.3 מבנה Frontend

- מסך יחיד עם כותרת "התזכורות שלי", כפתור "הוספת תזכורת", Cards ממוינים לפי מועד ו־"אין לך תזכורות כרגע" כשאין רשומות להצגה.
- Popup יצירה הממלא את המסך, עם "נושא", "תאריך יעד", "שעת יעד", "שמירה" ו־"ביטול". שימוש ב־`input type="date"` וב־`input type="time"` עם דיוק דקות; Validation עסקי נוסף בקוד, ללא הסתמכות על הדפדפן בלבד. מראה הבוררים ותבנית הערך בשדות נקבעים בידי המכשיר.
- כפתור "חזרה" של המכשיר סוגר את Popup היצירה או אישור המחיקה בלבד, כמו "ביטול". המימוש באמצעות רשומת History אחת בפתיחת החלון, שמנוקה גם בסגירה רגילה; אין צורך ב־Router.
- חלון אישור מחיקה וחלון תזכורת. שימוש ב־HTML `dialog` נגיש או מימוש React מעליו; ניהול Focus, החזרתו לאחר סגירה, תוויות נגישות ושימוש במגע.
- הגדרת `lang="he"`, `dir="rtl"`, CSS logical properties, viewport מותאם לנייד, גלילה וטקסט ארוך בתוך Card. אין צורך ב־UI framework. בוררי תאריך ושעה Native עשויים להשתמש בשפת המכשיר, שאינה בשליטת האפליקציה; כל הטקסט שבשליטתה יהיה בעברית.
- ניהול State מרכזי במסך הראשי; הרשימה נגזרת מהאחסון, ממוינת לפי `dueAt` ו־`id` כשובר שוויון. מצבי טופס זמניים, תור תזכורות ומצבי שגיאה אינם נשמרים כנתוני מוצר.
- אם Popup יצירה או מחיקה פתוח בזמן התראה, התזכורת מקבלת קדימות ללא אובדן הקלט או ההחלטה שטרם נשמרה. יוצג Dialog אחד בכל רגע; תזכורות מרובות יוצגו בזו אחר זו עם מונה "1 מתוך 3".
- פס הודעה אחד בכל רגע במסך הבית, לפי סדר קדימות: גרסה חדשה, הנחיית התקנה ב־iOS, הצעה לאפשר התראות. דחיית הודעה נשמרת בזיכרון בלבד, והיא עשויה להופיע שוב בפתיחה הבאה.

### 2.4 Data Model ואחסון

ישות יחידה: `Reminder`. אין קשרים בין ישויות ואין טבלאות.

| שדה | טיפוס | כללים |
|---|---|---|
| `id` | string | מזהה ייחודי באמצעות `crypto.randomUUID()` |
| `subject` | string | לאחר `trim`, לא ריק, עד 200 תווים |
| `dueAt` | number | Unix timestamp במילישניות, מחושב מתאריך ושעה מקומיים, תקין וסופי |
| `notifiedAt` | number או `null` | מועד מסירת System Notification; `null` כל עוד לא נמסרה. מונע שליחה חוזרת ואינו מעיד שהמשתמש ראה אותה |

מבנה JSON תחת מפתח ייעודי, לדוגמה `reminders-pwa:v1` (לא משתמשים ב־`localStorage.clear()`):

```json
{
  "schemaVersion": 1,
  "reminders": [
    {
      "id": "cb26371d-8a4c-4cc7-8b78-6cf76941e130",
      "subject": "להתקשר לרופא",
      "dueAt": 1800000000000,
      "notifiedAt": null
    }
  ]
}
```

- נשמרות כל התזכורות שטרם אושרו ב־"הבנתי" או נמחקו ידנית. אין `completed` ואין היסטוריה.
- כל פעולת שינוי קוראת מחדש את הנתונים העדכניים, משנה את הרשומה הרלוונטית ושומרת Snapshot שלם באמצעות `setItem`, ברצף סינכרוני אחד. רק לאחר הצלחה מתעדכן State. מבנה פגום או גרסת סכימה לא מוכרת לא יידרסו אוטומטית: מוצגת הודעה עם כפתור "איפוס התזכורות", והכתיבה נחסמת עד שהמשתמש מאשר את האיפוס. האיפוס מחליף רק את המפתח הייעודי של האפליקציה. שגיאת גישה זמנית לאחסון אינה נחשבת נתונים פגומים ואינה מציעה איפוס.
- האחסון מופרד לפי Origin ולא לפי נתיב URL. מפתח ייחודי לפרויקט מונע התנגשות מקרית, אך אינו גבול אבטחה בין יישומים באותו Origin. שינוי דומיין, דפדפן או פרופיל עלול לנתק גישה לנתונים. ב־iOS אחסון ה־PWA המותקנת נפרד מ־Safari, ונתוני אתר שאינו מותקן עלולים להימחק לאחר כשבוע ללא שימוש; לכן מוצגת הנחיית התקנה לפני יצירת התזכורת הראשונה.
- לאחר השמירה הראשונה מבקשים `navigator.storage.persist()` אם נתמך. סירוב או היעדר תמיכה אינם חוסמים דבר ואינם מוצגים כשגיאה.
- אין שימוש ב־Web Locks (ADR-4). בתוך כל חלון קיים מנגנון single-flight למניעת הרצה חוזרת. אירוע `storage` מרענן State בחלונות אחרים, מתזמן בדיקה וסוגר בהם Popup של תזכורת שכבר אושרה; החלון הכותב מתעדכן ישירות. כששני חלונות פתוחים, הצגה כפולה נדירה מתקבלת.
- `localStorage` סינכרוני ומוגבל בדרך כלל לכ־5 MiB ל־Origin. אין להניח שהכתיבה תמיד מצליחה. במקרה של `QuotaExceededError`, `SecurityError` או JSON פגום תוצג הודעה בעברית. אין לטעון שהנתונים נשמרו או נמחקו אם הפעולה נכשלה. [5,6]

#### החלטה לגבי תאריך ושעה

בהתאם ל־PRD, מועד הוא רגע מוחלט שנקבע באזור הזמן המקומי בזמן השמירה. לאחר שינוי אזור זמן יוצג אותו רגע לפי אזור הזמן החדש; לא יוזז מועד ההפעלה. שימוש ב־`Intl.DateTimeFormat('he-IL', ...)` עם יום וחודש בשתי ספרות ותצוגת 24 שעות. אין להשתמש ב־`toISOString().slice(...)` למילוי שדות מקומיים.

ברירת המחדל היא עכשיו + 5 דקות, בדיוק דקות (עיגול כלפי מעלה לדקה מלאה כדי לא לקצר את המרווח), כולל עדכון התאריך במעבר חצות. בעת שמירה מפרקים את שדות התאריך והשעה לערכים מקומיים, יוצרים `Date` ובודקים התאמה חוזרת לרכיבים כדי לזהות תאריכים לא תקינים ושעות שאינן קיימות במעבר לשעון קיץ. בשעה כפולה במעבר לשעון חורף נבחר המועד המוקדם בהתאם להתנהגות `Date`; אם הוא כבר חלף, נדרש מועד אחר. בדיקת `dueAt > Date.now()` נעשית שוב בתוך פעולת השמירה.

### 2.5 ממשקים פנימיים ו־Data Flow

אין APIs ברשת לצורך התזכורות. הממשקים הבאים הם חוזים לוגיים (לא דרישה לשמות קבצים או Classes):

| ממשק | אחריות / חוזה |
|---|---|
| Repository | `list()`, `add(reminder)`, `remove(id)`, `markNotified(id)` ו־`reset()` לאחר אישור; מחזיר הצלחה או שגיאה מפורשת |
| Domain | Validation של נושא ומועד, חישוב ברירת מחדל, מיון וזיהוי `dueAt <= now` |
| Controller | יצירה, מחיקה לאחר אישור, אישור תזכורת ב־"הבנתי", בדיקת Due Reminders, רענון הרשימה וניהול תור |
| Scheduler | `reschedule()`, בדיקה מיידית, הפסקת Timer בעת teardown |
| Notification Adapter | בדיקת capability והרשאה, בקשת הרשאה מפעולת משתמש, `show(reminder)` עם תוצאה `shown` או `unavailable/failed` |

#### פתיחה / חזרה לפעילות

1. רישום Service Worker באופן שאינו חוסם את טעינת הממשק; טעינת הנתונים ובדיקת תקינותם.
2. הצגת מסך הבית ובדיקה מיידית של כל הרשומות שמועדן חלף. סדר התראות: מהישנה לחדשה, עם שובר שוויון קבוע.
3. בחזית, הצגת התזכורות ב־Popup בזו אחר זו. ברקע, ניסיון התראת מערכת רק אם אפשר.
4. לחיצה על "הבנתי" מוחקת את התזכורת, מעדכנת את הרשימה ומציגה את הבאה בתור. הצגה או התראת מערכת לבדן אינן מוחקות.
5. תזמון הבדיקה הבאה לפי התזכורת העתידית הקרובה ביותר.

#### יצירה ומחיקה ידנית

1. פתיחת Popup והצבת ברירות מחדל בזמן פתיחתו; ערכי הטופס נשמרים בזיכרון עד שמירה או ביטול.
2. שמירה: Validation, יצירת מזהה, כתיבה מקומית מתואמת, עדכון הרשימה, סגירת הטופס ותזמון מחדש. כשל משאיר את הטופס פתוח ואת הקלט ללא שינוי. אין שמירה כפולה בעקבות לחיצות רצופות.
3. מחיקה: פתיחת אישור, קריאה חוזרת לפי ID לאחר אישור, מחיקה ועדכון התזמון. אם הרשומה כבר הוסרה על ידי התראה או חלון אחר, הפעולה מסתיימת ללא יצירה מחדש. ביטול אינו משנה נתונים.

### 2.6 Scheduler ומחזור החיים

- Timer יחיד ל־Page; לאחר כל שינוי נתונים, טעינה, חזרה לפעילות או Tick מבטלים Timer ישן ובודקים את המועד הנוכחי מול הרשומות. אין Timer נפרד לכל תזכורת.
- מחשבים השהיה לפי המועד העתידי הקרוב, עם חסם של 30 שניות כאשר קיימות תזכורות, כדי לזהות שינוי שעון בזמן פעילות ולהימנע מחריגה ממגבלת `setTimeout`. כשאין תזכורות אין Timer. לא מניחים שה־Timer יופעל בזמן.
- בדיקה מיידית ב־`visibilitychange` (כולל חזרה ל־visible), `pageshow`, `focus`, בטעינה ראשונית וב־`storage`. בחזרה מ־BFCache מרעננים את הרשומות. ניקוי listeners ו־timers בעת teardown, כולל React Strict Mode.
- `document.visibilityState === 'visible'` משמש לבחירת Popup; בכל מצב אחר מנסים התראת מערכת אם הקוד עדיין רץ. לא מנסים להפעיל Popup בחלון מוסתר ולסמן כאילו הוצג.
- לפני כל הצגה קוראים שוב את הרשומה, בודקים `dueAt <= Date.now()` ומוודאים שלא נמחקה. תזכורות שהתווספו בזמן טיפול בתור ייבדקו במחזור הבא.
- ברקע מטפלים רק ברשומות שבהן `notifiedAt` הוא `null`. במקרה של כשל בהתראה, משאירים את הרשומה וממתינים לשינוי lifecycle או בדיקה מתוזמנת סבירה; אין לולאת retry מיידית. כאשר רק תזכורות שהגיע מועדן ממתינות ברקע, בדיקה חוזרת לכל היותר אחת ל־30 שניות כל עוד הקוד רץ. בחזית מציגים כל רשומה שהגיע מועדה, ללא תלות ב־`notifiedAt`.

### 2.7 הצגה, הרשאות ואישור

**Popup:** ה־Dialog מציג את הכותרת "תזכורת", הנושא, המועד המקורי וכפתור "הבנתי". הרשומה נשארת באחסון כל עוד לא נלחץ "הבנתי". הלחיצה מוחקת אותה, וה־Dialog נסגר רק לאחר שהמחיקה הצליחה; אז מוצגת הבאה בתור. Escape, לחיצה מחוץ לחלון או סגירת האפליקציה אינם נחשבים אישור. אם ה־Page נסגר, כל התזכורות שלא אושרו יוצגו בפתיחה הבאה.

**System Notification:** בודקים `Notification` ו־`navigator.serviceWorker`, הרשאת `granted` ו־registration פעיל בתחום האפליקציה. משתמשים ב־`registration.showNotification('תזכורת', { body: subject, tag: id, ... })` עם Icon מקומי ו־RTL במידת התמיכה. לא משתמשים ב־`new Notification()` בנייד. אם ה־Promise הצליח, שומרים `notifiedAt` ולא מוחקים את הרשומה, משום שאין API אמין המאשר שהמשתמש ראה את ההתראה; Focus Mode והגדרות OS יכולים להסתיר אותה. במקרה של דחיית Promise או היעדר הרשאה `notifiedAt` נשאר `null`.

**לחיצה על התראה:** קובץ קטן שנטען ל־Service Worker באמצעות `workbox.importScripts` מאזין ל־`notificationclick`, סוגר את ההתראה, ממקד חלון קיים של האפליקציה או פותח חדש בתחום ה־scope. התזכורת מוצגת בו דרך הבדיקה הרגילה בחזרה לחזית. לאחר "הבנתי" סוגרים התראה שנותרה עם אותו `tag`, אם הדבר נתמך.

**הרשאה:** כאשר קיימת לפחות תזכורת אחת וההרשאה עדיין `default`, מוצג במסך הבית פס הודעה עם "אפשר התראות" ו־"לא עכשיו". בקשת ההרשאה נשלחת רק מתוך לחיצה על "אפשר התראות". "לא עכשיו" מסתיר את הפס עד הפתיחה הבאה. אין בקשה אוטומטית בטעינה, אין בקשות לאחר `denied`, ואין תלות בהרשאה לצורך שמירה. לאחר דחייה מסבירים פעם אחת שהתזכורות יוצגו בפתיחת האפליקציה. ב־iOS שאינו מותקן ה־API אינו זמין, ולכן מוצגת הנחיית ההתקנה במקום.

**אמינות:** תזכורת נמחקת רק באישור המשתמש, ולכן קריסה או סגירה אינן גורמות לאובדן. תזכורת שנמסרה כהתראת מערכת תוצג שוב באפליקציה; זו התנהגות מכוונת. כשל במחיקה לאחר "הבנתי" משאיר את החלון פתוח עם הודעת שגיאה, והמשתמש יכול ללחוץ שוב. אם `markNotified` נכשל לאחר מסירה, זוכרים את המסירה בזיכרון עד סוף ההרצה כדי לא לשלוח שוב.

### 2.8 PWA, Offline ועדכונים

- `vite-plugin-pwa` ב־Vite עם `strategies: 'generateSW'`. Manifest כולל `id` יציב, `name` ו־`short_name` בערך "תזכורות", `lang: 'he'`, `dir: 'rtl'`, `display: 'standalone'`, `start_url`, `scope`, צבע נושא `#1B5E20` וצבע רקע `#FFF9EC`, ו־Icons מקומיים בגודל 192 ו־512 כולל Maskable; Apple touch icon מקומי.
- Workbox precache כולל HTML, JavaScript, CSS, Manifest, Icons וכל נכס הדרוש למסך. אין CDN, פונטים מרוחקים או קריאות רשת עבור לוגיקת המוצר. מגדירים navigation fallback ל־`index.html` בתחום ה־scope בלבד. אין caching של נתוני תזכורות ב־Service Worker.
- טעינה ראשונה מחייבת אינטרנט. האפליקציה מוכנה ל־Offline רק לאחר התקנה מוצלחת של ה־Worker, השלמת precache ויכולת שליטה בטעינה. כשל בהכנה אינו פוגע בשימוש מקומי בזמן שהמסך כבר פתוח, אך אין להכריז על מוכנות Offline.
- Android: התקנה באמצעות מנגנון הדפדפן כאשר תנאיו מתקיימים. iOS: Safari / Add to Home Screen ("הוספה למסך הבית"); כאשר האפליקציה אינה במצב standalone מוצגת הנחיית התקנה בפס ההודעה, לפי DESIGN.md. אין להסתמך על `beforeinstallprompt` ב־iOS. אין צורך בחנות אפליקציות.
- עדכוני אפליקציה: `registerType: 'prompt'` ולא רענון אוטומטי העלול למחוק טופס פתוח. מציגים הודעה בעברית כשגרסה חדשה זמינה; מפעילים עדכון כשהמשתמש מאשר ובזמן שאין טופס לא שמור או הצגת תזכורת בתהליך. Workbox מנקה Cache ישן לאחר הפעלה; אין מחיקת localStorage בעת עדכון. בדיקת מועדים מחדש מיד לאחר reload. סכימה עתידית, אם תשתנה, תעבור המרה מקומית מבוקרת ולא איפוס.

### 2.9 אבטחה ופרטיות

- אין Authentication או Authorization אפליקטיביים; הגישה מבוססת על גישה למכשיר ולפרופיל הדפדפן. אין לטעון שהנתונים מוצפנים או מוגנים ממשתמש אחר באותו פרופיל.
- HTTPS ב־Production, ללא סודות או API Keys בקוד, ב־Environment Variables או ב־Repository. אין Analytics, שליחת נושאים לשרת, או לוגים המכילים מידע אישי. שירות ה־Hosting רואה בקשות לקבצים סטטיים, לא את התזכורות עצמן.
- נושא מוצג כטקסט באמצעות React; אין `dangerouslySetInnerHTML`, HTML שנוצר מהקלט או `eval`. קלט מאחסון מקומי נבדק כמו קלט חיצוני. אפשר להשתמש ב־CSP באמצעות meta tag מותאם לקבצים המקומיים, ללא scripts חיצוניים; GitHub Pages אינו מאפשר שליטה כללית ב־HTTP response headers.
- התראות מערכת עשויות להציג נושאים במסך נעילה בהתאם להגדרות OS; יש להביא זאת לידיעת המשתמש בעת מתן הרשאה. אין לשמור מידע סודי בהנחה ש־PWA מספקת כספת מוצפנת.
- מחיקת נתוני אתר או פינוי אחסון עלולים לגרום לאובדן נתונים ומוכנות Offline. אין גיבוי או שחזור בענן, בהתאם ל־PRD. [6]

### 2.10 Hosting, GitHub ו־Deployment

- Repository יחיד וציבורי ב־GitHub, `AssafFink/Reminder`, עם `main` כענף Production. GitHub Pages חינמי ל־Repository ציבורי; אם יידרש קוד פרטי, תידרש תוכנית מתאימה. האתר עצמו ציבורי בכל מקרה. אין צורך בדומיין בתשלום. [13]
- GitHub Pages חינמי ל־Repository ציבורי ב־GitHub Free. מגבלות השירות כוללות אתר מפורסם עד 1 GB ומגבלת תעבורה רכה של 100 GB בחודש, וכן מגבלות שימוש ומדיניות שאינן מתאימות ל־SaaS מסחרי. פרויקט סטטי קטן צפוי להיות רחוק ממגבלות הגודל; זו הערכה ולא הבטחת עלות או זמינות. במקרה של שימוש מסחרי יש לבדוק התאמה מחדש. [13]
- הפריסה מוקמת כבר ב־Milestone 1, כדי שניתן יהיה לבדוק כל שלב בטלפון אמיתי ב־HTTPS. ב־Settings → Pages → Source בוחרים GitHub Actions. כתובת Production הצפויה: `https://assaffink.github.io/Reminder/`. מגדירים Vite `base: '/Reminder/'`; Manifest, start URL, scope, Service Worker, icons ו־navigation fallback חייבים להישאר תחת אותו נתיב. לא משתמשים בנתיבי root קשיחים. HTTPS מופעל.
- כל Push ל־`main` מפרסם גרסה חיה, כולל "דחיפה לבדיקה" של Milestone שטרם אושר. הדבר מקובל עד לסיום Milestone 6, משום שהאתר משמש עד אז לבדיקות בלבד.
- Workflow אוטומטי בכל Push ל־`main` (וגם הפעלה ידנית לצורך התאוששות), ובדיקות בלבד ב־Pull Requests. שלב Build: checkout, setup-node (Node 24), `npm ci`, `npm run typecheck`, `npm run test -- --run`, `npm run build`. התוצרים ב־`dist/` בלבד. משתמשים ב־GitHub Actions הרשמיים `configure-pages`, `upload-pages-artifact`, `deploy-pages`, בגרסאות נתמכות. הרשאות מינימליות: `contents: read`, ול־deploy בלבד `pages: write`, `id-token: write`. Deployment דרך Environment `github-pages`, עם concurrency למניעת פריסה מתחרה. כשל בבדיקות או ב־Build מונע פרסום. [4,13,14]
- סביבת Development: `npm install` בהקמה ראשונית, `npm run dev` בשגרה; בדיקת Build Production באמצעות `npm run build` ו־`npm run preview`. localhost הוא Origin נפרד מ־Production. לבדיקה על נייד משתמשים בכתובת HTTPS של האתר או בשרת פיתוח מאובטח; HTTP בכתובת IP מקומית אינו Secure Context. אין צורך ב־Docker, Supabase, Vercel או שירות נוסף. בדיקות Offline והתקנה מבוצעות ב־Build אמיתי ולא בהסתמך על Vite dev server.
- אין פרטי גישה למסדי נתונים, Migrations, Secrets של אפליקציה או שירותי Backend. נתוני פיתוח אינם נתוני Production משום שהם נשמרים ב־Origin ובפרופיל המקומיים. שומרים על כתובת Production יציבה לאורך עדכונים.

### 2.11 תאימות ובדיקות איכות

יעדי הבדיקה המחייבים, בהתאם ל־PRD, הם Android עם Chrome עדכני ו־iOS עם Safari / Home Screen Web App עדכניים. אין התחייבות לכל דפדפן או גרסת OS ישנה שלא נבדקו. iOS 16.4 הוא סף היסטורי לתמיכה ב־Web Push, לא גרסת מינימום מובטחת לכל ה־Stack. יש לבדוק תמיכה בפועל בגרסאות היעד מול Vite וה־APIs. כאשר Notification API אינו זמין, שאר התכונות נשארות פעילות.

בדיקות אוטומטיות באמצעות Vitest, Fake Timers ו־React Testing Library; Mock מפורש של אחסון, זמן, הרשאה ו־Service Worker (jsdom אינו מדמה מערכת הפעלה ניידת):

| דרישת PRD | כיסוי נדרש |
|---|---|
| F01 | מיון, מצב ריק, נושא ארוך, עדכון Cards |
| F02 | נושא ריק/רווחים/מעל 200 תווים, מעבר חצות, תאריך לא תקין, מועד שחלף בזמן מילוי, כפילות מועדים, ביטול, כפתור "חזרה", כשל שמירה |
| F03 | אישור וביטול מחיקה, מחיקה במקביל לבדיקה, כשל אחסון |
| F04 | תזמון, דילוג זמן, תזכורות מרובות ומונה, חזרה לחזית, הצלחה/כשל בהתראה, מחיקה רק לאחר "הבנתי", סגירה ללא אישור, התראת מערכת אחת לכל היותר, לחיצה על התראה, הרשאה נדחתה |
| F05 | רענון, שחזור רשימה, JSON פגום ואיפוס באישור, quota, עדכון חלון נוסף באמצעות `storage`, שמירת נתונים בעדכון |
| F06 | Manifest, scope ו־precache, פתיחה מחדש ללא רשת, הנחיית התקנה ב־iOS, התקנה ועדכון ללא אובדן נתונים |

נדרשות בנוסף בדיקות קבלה ידניות במכשירי Android ו־iOS אמיתיים: התקנה, פתיחה ב־Offline לאחר הכנה, הצגת Popup, ניסיון התראת מערכת ללא רשת, מעבר לרקע ונעילת מסך, סגירה מלאה ופתיחה לאחר מועד, הרשאה נדחתה, תזכורות מרובות ועדכון גרסה. יש לתעד אילו תרחישי רקע הצליחו בפועל בכל מכשיר, ולא להציג הצלחה בבדיקת Mock כהוכחה לתמיכה ב־OS. אי־הצגת התראה ברקע אינה כשלעצמה כשל אם המכשיר השהה את הריצה והמנגנון מציג אותה בחזרה, בהתאם ל־PRD.

## 3. מקורות להחלטות הטכנולוגיות

מקורות רשמיים שנבדקו במסגרת המחקר, לצד סקר אימוץ תעשייתי. הקישורים משמשים גם אסמכתאות למימוש.

1. [Stack Overflow Developer Survey 2026 – Technology](https://survey.stackoverflow.co/2026/technology/data)
2. [React – Build a React App from Scratch](https://react.dev/learn/build-a-react-app-from-scratch) · [React – TypeScript](https://react.dev/learn/typescript)
3. [Vue – Introduction](https://vuejs.org/guide/introduction)
4. [Vite – Getting Started](https://vite.dev/guide/) · [Deploying a Static Site](https://vite.dev/guide/static-deploy)
5. [MDN – Web Storage API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Storage_API) · [localStorage](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage)
6. [MDN – Storage quotas and eviction criteria](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria)
7. [Vite PWA – Workbox strategies](https://vite-pwa-org.netlify.app/workbox/) · [generateSW](https://vite-pwa-org.netlify.app/workbox/generate-sw) · [Prompt for Update](https://vite-pwa-org.netlify.app/guide/prompt-for-update)
8. [MDN – setTimeout and inactive tabs](https://developer.mozilla.org/en-US/docs/Web/API/Window/setTimeout) · [ServiceWorkerGlobalScope lifecycle](https://developer.mozilla.org/en-US/docs/Web/API/ServiceWorkerGlobalScope)
9. [WebKit – Web Push for Web Apps on iOS and iPadOS](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/)
10. [MDN – Using the Notifications API](https://developer.mozilla.org/en-US/docs/Web/API/Notifications_API/Using_the_Notifications_API) · [showNotification](https://developer.mozilla.org/en-US/docs/Web/API/ServiceWorkerRegistration/showNotification)
11. [MDN – Push API](https://developer.mozilla.org/en-US/docs/Web/API/Push_API)
12. [MDN – Notification.requestPermission](https://developer.mozilla.org/en-US/docs/Web/API/Notification/requestPermission_static)
13. [GitHub Docs – GitHub Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) · [Creating a GitHub Pages site](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site)
14. [GitHub Docs – Deploying your website automatically](https://docs.github.com/en/get-started/start-your-journey/deploying-your-website-automatically)
15. [Cloudflare Pages – Git integration](https://developers.cloudflare.com/pages/configuration/git-integration/) · [Limits](https://developers.cloudflare.com/pages/platform/limits/)
16. [Vercel – Pricing](https://vercel.com/pricing) · [Hobby Plan](https://vercel.com/docs/plans/hobby)

## החלטות מרכזיות (ADRs)

### ADR-1: ללא שרת התראות
- **הקשר:** PWA ללא שרת אינה יכולה להבטיח התראה כשהאפליקציה סגורה או הטלפון נעול.
- **החלטה:** נשארים ללא שרת, ומסבירים למשתמש את המגבלה בתוך האפליקציה.
- **השלכות:** פשטות, פרטיות ואפס עלויות. תזכורת עשויה להופיע רק בפתיחה הבאה.

### ADR-2: מחיקת תזכורת רק לאחר "הבנתי"
- **הקשר:** מחיקה מיד עם ההצגה עלולה לאבד תזכורת שהמשתמש לא ראה.
- **החלטה:** רק לחיצה על "הבנתי" מוחקת תזכורת שהגיע מועדה. התראת מערכת מסומנת ב־`notifiedAt` ואינה מוחקת.
- **השלכות:** אין אובדן שקט. תזכורת עשויה להופיע גם כהתראת מערכת וגם באפליקציה.

### ADR-3: טיפול בלחיצה על התראת מערכת
- **הקשר:** ללא טיפול, לחיצה על התראה עלולה לא לפתוח את האפליקציה.
- **החלטה:** קובץ `notificationclick` קטן נטען באמצעות `workbox.importScripts`, תוך שמירה על `generateSW`.
- **השלכות:** לחיצה מביאה את המשתמש לתזכורת. נוסף קובץ קטן אחד לתחזוקה.

### ADR-4: ללא Web Locks
- **הקשר:** פתיחת האפליקציה בכמה חלונות בטלפון היא נדירה, ונעילה מוסיפה מורכבות ובדיקות.
- **החלטה:** מסתפקים בקריאה חוזרת לפני כל שינוי, כתיבה סינכרונית ואירוע `storage`.
- **השלכות:** קוד פשוט יותר. בשני חלונות פתוחים ייתכן כפל הצגה נדיר.

### ADR-5: פריסה כבר ב־Milestone 1
- **הקשר:** התקנה והתראות נבדקות באופן אמין רק בטלפון אמיתי וב־HTTPS.
- **החלטה:** GitHub Pages והפריסה האוטומטית מוקמים בסוף Milestone 1.
- **השלכות:** סיכונים מתגלים מוקדם. גרסאות ביניים נגישות בכתובת ציבורית.

### ADR-6: Node.js 22 במחשב הפיתוח
- **הקשר:** במחשב הפיתוח מותקן Node.js 22.16, ואילו הארכיטקטורה הגדירה Node.js 24. מבין הכלים המרכזיים שנבדקו, רק jsdom בגרסאותיו האחרונות אינו תומך בגרסה המותקנת.
- **החלטה:** מפתחים במחשב עם Node.js 22 ועם jsdom 29. הבדיקות והבנייה ב־GitHub Actions נשארות על Node.js 24.
- **השלכות:** אין צורך בהתקנה כעת, והאפליקציה עצמה אינה מושפעת. ייתכן הבדל נדיר בין המחשב ל־GitHub; במקרה כזה הפרסום נחסם. מומלץ לשדרג ל־Node.js 24 עד סיום התמיכה בגרסה 22, הצפוי באפריל 2027.

### ADR-7: סגירת חלונות במסלול אחד דרך היסטוריית הדפדפן
- **הקשר:** כפתור "חזרה" של המכשיר צריך לסגור רק את החלון הפתוח. סגירה בכמה דרכים שונות עלולה להשאיר רשומת History מיותרת או להוציא את המשתמש מהאפליקציה.
- **החלטה:** פתיחת חלון מוסיפה רשומת History אחת. כל סגירה (שמירה, ביטול, חץ, Escape או "חזרה") מבצעת `history.back()` פעם אחת, והחלון נסגר רק באירוע `popstate`.
- **השלכות:** התנהגות אחידה בכל דרכי הסגירה, ללא Router. חלון נוסף בעתיד צריך להשתמש באותו Hook, ‏`useDialogHistory`.

### ADR-8: חלון התזכורת ללא רשומת היסטוריה
- **הקשר:** חלון התזכורת נפתח ללא פעולת משתמש, ודפדפנים עשויים לדלג על רשומת History שנוספה כך. בנוסף, "חזרה" אינה אמורה לאשר תזכורת.
- **החלטה:** חריג ל־ADR-7: חלון התזכורת אינו מוסיף רשומת History ואינו נסגר ב"חזרה". אם יש מתחתיו חלון פתוח, `useDialogHistory` משחזר את הרשומה שלו והוא נשאר פתוח.
- **השלכות:** "חזרה" אינה מוחקת תזכורת ואינה מאבדת קלט. במסך הבית היא עשויה לצאת מהאפליקציה, והתזכורת תוצג בפתיחה הבאה.

### ADR-9: השהיית חלון פתוח בזמן הצגת תזכורת
- **הקשר:** תזכורת מקבלת קדימות על חלון פתוח, אך מותר להציג Dialog אחד בכל רגע ואסור לאבד קלט.
- **החלטה:** החלון הפתוח מוסתר אך נשאר בזיכרון (`suspended` ב־`Dialog`), ומוצג שוב לאחר "הבנתי". חריג: אישור מחיקה של התזכורת המוצגת עצמה נסגר.
- **השלכות:** הקלט, השגיאות וה־Focus נשמרים. כל חלון חדש בעתיד צריך לקבל `suspended`.

### ADR-10: רישום Service Worker בקוד קטן משלנו
- **הקשר:** קוד הרישום המוכן של `vite-plugin-pwa` מרענן כל חלון שבו הופיעה הודעת העדכון ברגע שהגרסה מתחלפת, גם אם פתוח בו טופס. בנוסף, הוא אינו מרענן חלון שנפתח לפני ההתקנה הראשונה.
- **החלטה:** התוסף מייצר את ה־Manifest ואת ה־Service Worker. הרישום, זיהוי העדכון והרענון נמצאים ב־`src/pwa/serviceWorker.ts` וב־`useAppUpdate`.
- **השלכות:** הרענון מתבצע רק בחלון שאישר ורק כשאין חלון פתוח. לאחר סגירה מלאה הדפדפן עשוי להפעיל גרסה ממתינה ללא אישור נוסף. אם הדפדפן מתעכב בהפעלה, נשארים בגרסה הקיימת וההודעה חוזרת בפתיחה הבאה.
