# ARCHITECTURE – אפליקציית תזכורות

מסמך זה מבוסס על `PRD.md` (דרישות F01–F06). החלטות ומקורות נבדקו ב־21 בדצמבר 2026. המערכת היא Mobile Web/PWA בעברית, ללא Backend, ללא Database וללא חשבון משתמש.

## 1. Technology Stack שנבחר

| רכיב | טכנולוגיה | תפקיד |
|---|---|---|
| Frontend | React 19 + TypeScript (strict) | ממשק SPA, רכיבים, טפסים וניהול מצב מקומי |
| עיצוב | HTML5 + CSS רגיל | Mobile-first, RTL, Cards, Dialogs והתאמה למגע |
| Build | Vite + npm + Node.js 24 LTS | פיתוח מקומי, ניהול תלויות ויצירת קבצים סטטיים; Node אינו שרת Production |
| State Management | React Hooks (`useState`, `useEffect`) | מצב הרשימה והחלונות, ללא Redux או ספריית Store נוספת |
| אחסון תזכורות | Web Storage API – `localStorage` | אחסון JSON מתמשך בדפדפן בלבד |
| תיאום בין חלונות | Web Locks API + `storage` event | מניעת פעולות מתחרות ועדכון רשימות באותו Origin |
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
- **PWA:** נבחנו Service Worker ידני, Workbox ישיר ו־`vite-plugin-pwa`. התוסף עם `generateSW` מפיק Manifest ו־Service Worker עם precache אוטומטי ומפחית שגיאות בניהול גרסאות. `injectManifest` נדרש בעיקר ללוגיקה מותאמת בתוך ה־Worker; אין צורך בה כאן, שכן התזמון מתרחש בחלון האפליקציה [7].
- **התראות:** Popup בלבד לא נותן מענה לדרישה המותנית להתראת מערכת. Web Push דורש גורם חיצוני ששולח הודעות ומנוגד לאילוץ המקומי. נבחרו Notifications API והתזמון המקומי כפתרון Best Effort, בשילוב מנגנון השלמה בחזרה לאפליקציה [8–12].
- **Hosting:** נבחנו GitHub Pages, Cloudflare Pages ו־Vercel. שלושתם תומכים בפרסום סטטי ופריסה מ־GitHub; GitHub Pages נבחר בהתאם להעדפה ב־PRD המשלים ובשל היעדר צורך בחשבון Hosting נוסף. Vercel Hobby מוגבל לשימוש אישי לא מסחרי; Cloudflare Pages הוא חלופה טובה אם מדיניות GitHub Pages או פרטיות הקוד אינן מתאימות [13–16].
- **תחזוקה ועלויות:** אין עלויות API, שרת רץ או Database. כל חישוב התזכורות מתבצע במכשיר; העומס אינו גדל בצד שרת עם מספר המשתמשים, מלבד תעבורת הקבצים הסטטיים. נועלים גרסאות תלויות תואמות ב־`package-lock.json`, משתמשים בגרסאות Stable בלבד ובודקים את דרישות Node ו־peer dependencies בעת התקנתן. אין צורך בגרסאות ניסיוניות.

### 1.2 מגבלה קריטית: התראות ברקע

PWA אינה אפליקציה Native ואינה מקבלת מנגנון תזמון מקומי מובטח של מערכת ההפעלה. `setTimeout` עשוי להתעכב, והדפדפן עשוי להשהות או לסגור את ה־Page. Service Worker מופעל בתגובה לאירועים ומופסק כאשר אינו נחוץ; אין להשתמש בו כ־Cron או כ־Scheduler קבוע. גם Web Push, אילו היה מותר, לא היה פתרון מקומי מלא ב־Offline. [8–12]

| מצב | התנהגות המימוש |
|---|---|
| האפליקציה בחזית | Popup בהזדמנות הריצה הראשונה במועד או אחריו |
| האפליקציה ברקע וה־Page עדיין רץ | ניסיון להציג System Notification אם קיימת הרשאה ו־Service Worker פעיל |
| האפליקציה ברקע אך הושהתה, המכשיר נעול או האפליקציה נסגרה | אין הבטחת התראה; התזכורת נשארת באחסון עד חזרת האפליקציה לפעילות |
| הרשאה נדחתה או API אינו זמין | Popup בחזרה לחזית; אין מחיקה בגלל עצם חלוף הזמן |
| Offline | אותה לוגיקה מקומית, בכפוף ליכולות המכשיר; אין צורך בשרת או ב־Push subscription |

ב־iOS תמיכה בהתראות Web עבור Home Screen Web Apps קיימת החל מ־iOS 16.4, וההרשאה חייבת להתבקש בעקבות פעולה ישירה של המשתמש. אין להסיק מכך שהתראות מקומיות מתוזמנות תמיד נתמכות. יכולת הצגה באמצעות `showNotification` תיבדק בפועל גם ללא Push. [9,10]

אין כאן שינוי ב־PRD: דרישת התראת הרקע כבר הוגדרה כמותנית. אם בעתיד יידרשו התראות מובטחות גם כשהאפליקציה סגורה, יהיה צורך בשינוי אילוצי המוצר ובבחינה של פתרון Native או שירות תזמון חיצוני.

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

ה־Service Worker מטפל בטעינת הקבצים ובתשתית הצגת התראות; אין בו Scheduler ואין לו גישה ל־localStorage. פעולות התזכורות מבוצעות ב־Page בלבד. GitHub Pages אינו מקבל את תוכן התזכורות.

### 2.2 Modules ושכבות לוגיות

| Module | אחריות |
|---|---|
| Presentation | מסך הבית, רשימת Cards, מצב ריק, Popup יצירה, אישור מחיקה ו־Popup תזכורת. מציג State ואינו כותב ישירות לאחסון |
| Reminder Controller | תיאום פעולות יצירה, מחיקה והצגה; Validation, סנכרון State, טיפול בכשלים ותור התראות |
| Domain | טיפוסי נתונים, כללי Validation, חישוב זמן, מיון וקביעת Due Reminders; פונקציות ללא תלות ב־UI |
| Reminder Repository | קריאה וכתיבה של JSON, אימות מבנה, גרסת סכימה, נעילה וטיפול בכשלים |
| Scheduler | ניהול Timer יחיד, בדיקה בהפעלה ובחזרה לפעילות, זיהוי מועדים שהגיעו והעברה ל־Controller |
| Notification Adapter | בדיקת זמינות API, הרשאות, `showNotification`, החזרת תוצאת ניסיון ההצגה |
| PWA Infrastructure | Manifest, רישום Service Worker, precache, עדכון גרסאות ומוכנות Offline |

כיוון התלויות: Presentation פונה ל־Controller; ה־Controller משתמש ב־Domain, Repository ו־Notification Adapter; ה־Scheduler מפעיל בדיקות דרך ה־Controller. ה־Domain עצמאי. אין צורך ב־Microservices, DI Container או Event Bus.

### 2.3 מבנה Frontend

- מסך יחיד עם כותרת "התזכורות שלי", כפתור "הוספת תזכורת", Cards ממוינים לפי מועד ו־"אין לך תזכורות כרגע" כשאין רשומות להצגה.
- Popup יצירה עם "נושא", "תאריך יעד", "שעת יעד", "שמירה" ו־"ביטול". שימוש ב־`input type="date"` וב־`input type="time"` עם דיוק דקות; Validation עסקי נוסף בקוד, ללא הסתמכות על הדפדפן בלבד.
- חלון אישור מחיקה וחלון תזכורת. שימוש ב־HTML `dialog` נגיש או מימוש React מעליו; ניהול Focus, החזרתו לאחר סגירה, תוויות נגישות ושימוש במגע.
- הגדרת `lang="he"`, `dir="rtl"`, CSS logical properties, viewport מותאם לנייד, גלילה וטקסט ארוך בתוך Card. אין צורך ב־UI framework. בוררי תאריך ושעה Native עשויים להשתמש בשפת המכשיר, שאינה בשליטת האפליקציה; כל הטקסט שבשליטתה יהיה בעברית.
- ניהול State מרכזי במסך הראשי; הרשימה נגזרת מהאחסון, ממוינת לפי `dueAt` ו־`id` כשובר שוויון. מצבי טופס זמניים, תור תזכורות ומצבי שגיאה אינם נשמרים כנתוני מוצר.
- אם Popup יצירה או מחיקה פתוח בזמן התראה, התזכורת מקבלת קדימות ללא אובדן הקלט או ההחלטה שטרם נשמרה. יוצג Dialog אחד בכל רגע; תזכורות מרובות יוצגו בזו אחר זו.

### 2.4 Data Model ואחסון

ישות יחידה: `Reminder`. אין קשרים בין ישויות ואין טבלאות.

| שדה | טיפוס | כללים |
|---|---|---|
| `id` | string | מזהה ייחודי באמצעות `crypto.randomUUID()` |
| `subject` | string | לאחר `trim`, לא ריק, עד 200 תווים |
| `dueAt` | number | Unix timestamp במילישניות, מחושב מתאריך ושעה מקומיים, תקין וסופי |

מבנה JSON תחת מפתח ייעודי, לדוגמה `reminders-pwa:v1` (לא משתמשים ב־`localStorage.clear()`):

```json
{
  "schemaVersion": 1,
  "reminders": [
    {
      "id": "cb26371d-8a4c-4cc7-8b78-6cf76941e130",
      "subject": "להתקשר לרופא",
      "dueAt": 1800000000000
    }
  ]
}
```

- רק תזכורות שטרם הוצגו או נמחקו נשמרות. אין `completed`, היסטוריה או `isNotified` קבועים.
- כל פעולת שינוי קוראת מחדש את הנתונים העדכניים, משנה את הרשומה הרלוונטית ושומרת Snapshot שלם באמצעות `setItem`. רק לאחר הצלחה מתעדכן State. מבנה פגום או גרסת סכימה לא מוכרת לא יידרסו אוטומטית; מוצגת שגיאה והכתיבה נחסמת כדי למנוע אובדן מידע.
- האחסון מופרד לפי Origin ולא לפי נתיב URL. מפתח ו־Web Lock ייחודיים לפרויקט מונעים התנגשות מקרית, אך אינם גבול אבטחה בין יישומים באותו Origin. שינוי דומיין, דפדפן או פרופיל עלול לנתק גישה לנתונים; אין סנכרון בין Safari לבין PWA מותקנת אם מערכת ההפעלה מפרידה את האחסון.
- פעולות יצירה, מחיקה והצגת תזכורת מתואמות דרך Web Lock בלעדי, תוך קריאה חוזרת לפני הפעולה. אין להחזיק נעילה עד שהמשתמש סוגר Popup. בכל חלון קיים גם מנגנון single-flight למניעת הרצה חוזרת. אירוע `storage` מרענן State ומתזמן בדיקה בחלונות אחרים; החלון הכותב מתעדכן ישירות. אם Web Locks אינם זמינים, מצב חלון יחיד בלבד נתמך באופן אמין; אין הבטחת מניעת כפילויות בין חלונות בדפדפן ישן.
- `localStorage` סינכרוני ומוגבל בדרך כלל לכ־5 MiB ל־Origin. אין להניח שהכתיבה תמיד מצליחה. במקרה של `QuotaExceededError`, `SecurityError` או JSON פגום תוצג הודעה בעברית. אין לטעון שהנתונים נשמרו או נמחקו אם הפעולה נכשלה. [5,6,17]

#### החלטה לגבי תאריך ושעה

הנחת מימוש להשלמת פרט שה־PRD השאיר פתוח: מועד הוא רגע מוחלט שנקבע באזור הזמן המקומי בזמן השמירה. לאחר שינוי אזור זמן יוצג אותו רגע לפי אזור הזמן החדש; לא יוזז מועד ההפעלה. שימוש ב־`Intl.DateTimeFormat('he-IL', ...)` ותצוגת 24 שעות. אין להשתמש ב־`toISOString().slice(...)` למילוי שדות מקומיים.

ברירת המחדל היא עכשיו + 5 דקות, בדיוק דקות (עיגול כלפי מעלה לדקה מלאה כדי לא לקצר את המרווח), כולל עדכון התאריך במעבר חצות. בעת שמירה מפרקים את שדות התאריך והשעה לערכים מקומיים, יוצרים `Date` ובודקים התאמה חוזרת לרכיבים כדי לזהות תאריכים לא תקינים ושעות שאינן קיימות במעבר לשעון קיץ. בשעה כפולה במעבר לשעון חורף נבחר המועד המוקדם בהתאם להתנהגות `Date`; אם הוא כבר חלף, נדרש מועד אחר. בדיקת `dueAt > Date.now()` נעשית שוב בתוך פעולת השמירה.

### 2.5 ממשקים פנימיים ו־Data Flow

אין APIs ברשת לצורך התזכורות. הממשקים הבאים הם חוזים לוגיים (לא דרישה לשמות קבצים או Classes):

| ממשק | אחריות / חוזה |
|---|---|
| Repository | `list()`, `add(reminder)`, `remove(id)` ופעולת קריאה־שינוי מתואמת; מחזיר הצלחה או שגיאה מפורשת |
| Domain | Validation של נושא ומועד, חישוב ברירת מחדל, מיון וזיהוי `dueAt <= now` |
| Controller | יצירה ומחיקה לאחר אישור, בדיקת Due Reminders, רענון הרשימה וניהול תור |
| Scheduler | `reschedule()`, בדיקה מיידית, הפסקת Timer בעת teardown |
| Notification Adapter | בדיקת capability והרשאה, בקשת הרשאה מפעולת משתמש, `show(reminder)` עם תוצאה `shown` או `unavailable/failed` |

#### פתיחה / חזרה לפעילות

1. רישום Service Worker באופן שאינו חוסם את טעינת הממשק; טעינת הנתונים ובדיקת תקינותם.
2. הצגת מסך הבית ובדיקה מיידית של כל הרשומות שמועדן חלף. סדר התראות: מהישנה לחדשה, עם שובר שוויון קבוע.
3. בחזית, הצגת התזכורות ב־Popup בזו אחר זו. ברקע, ניסיון התראת מערכת רק אם אפשר.
4. לאחר הצגה מוצלחת מחיקה אוטומטית ועדכון הרשימה. כשל אינו גורם למחיקת תזכורת שלא הוצגה.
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
- לפני כל הצגה קוראים שוב את הרשומה תחת נעילה, בודקים `dueAt <= Date.now()` ומוודאים שלא נמחקה. תזכורות שהתווספו בזמן טיפול בתור ייבדקו במחזור הבא.
- במקרה של כשל בהתראה ברקע, משאירים את הרשומה וממתינים לשינוי lifecycle או בדיקה מתוזמנת סבירה; אין לולאת retry מיידית. כאשר רק תזכורות שהגיע מועדן ממתינות ברקע, בדיקה חוזרת לכל היותר אחת ל־30 שניות כל עוד הקוד רץ.

### 2.7 הצגה, הרשאות ומחיקה אוטומטית

**Popup:** מעבירים את נושא התזכורת ל־Dialog, מוודאים שה־Dialog נפתח בפועל כשהמסמך גלוי (אישור מה־UI לאחר commit ופתיחה), ורק אז מסירים את הרשומה מהאחסון. ה־Dialog מחזיק עותק זמני של התוכן עד לסגירתו. אין צורך באישור קריאה למחיקה. התזכורת הבאה מוצגת לאחר סגירת הקודמת. אם ה־Page נסגר לפני פתיחת התזכורת הבאה, הרשומות שטרם הוצגו יישארו.

**System Notification:** בודקים `Notification` ו־`navigator.serviceWorker`, הרשאת `granted` ו־registration פעיל בתחום האפליקציה. משתמשים ב־`registration.showNotification('תזכורת', { body: subject, tag: id, ... })` עם Icon מקומי ו־RTL במידת התמיכה. לא משתמשים ב־`new Notification()` בנייד. אם ה־Promise הצליח, רואים בכך מסירה למנגנון ההתראות ומוחקים את הרשומה. אין API אמין המאשר שהמשתמש באמת ראה את ההתראה; Focus Mode והגדרות OS יכולים להסתיר אותה. במקרה של דחיית Promise או היעדר הרשאה אין מחיקה. אין צורך ב־notification click handler מותאם, שכן ה־PRD אינו מגדיר פעולה בעקבות לחיצה.

**הרשאה:** מציגים הסבר קצר בעברית ומבקשים הרשאה מתוך פעולה ישירה של המשתמש (למשל "אפשר התראות", בעת יצירה ראשונה או מתוך מסך הבית). אין בקשה אוטומטית בטעינה, אין לולאת בקשות לאחר `denied`, ואין תלות בהרשאה לצורך שמירה. ב־iOS מנחים להתקין למסך הבית אם נדרש. במקרה של דחייה מסבירים שתזכורות שהוחמצו יוצגו בפתיחת האפליקציה.

**אמינות:** אין טרנזקציה אטומית בין הצגת התראה חיצונית לבין `localStorage`. אם האפליקציה קורסת לאחר הצגה ולפני מחיקה, ייתכן שתזכורת תוצג שוב. עדיף כפל נדיר על אובדן תזכורת שלא הוצגה. כשל במחיקה לאחר הצגה גורר הודעת שגיאה, שמירת הרשומה וביצוע retry של המחיקה בלבד בזמן שה־Page זוכר את ההצגה; אין להציג שוב באותה הרצה. `tag` זהה מסייע לצמצם כפילויות בהתראות מערכת, אך אינו הבטחת Exactly Once. מקרים אלו אינם מבטלים את דרישת המחיקה האוטומטית בתנאי עבודה תקינים.

### 2.8 PWA, Offline ועדכונים

- `vite-plugin-pwa` ב־Vite עם `strategies: 'generateSW'`. Manifest כולל `id` יציב, `name`, `short_name` בעברית, `lang: 'he'`, `dir: 'rtl'`, `display: 'standalone'`, `start_url`, `scope`, צבעים שייקבעו בעיצוב ו־Icons מקומיים בגודל 192 ו־512 כולל Maskable; Apple touch icon מקומי.
- Workbox precache כולל HTML, JavaScript, CSS, Manifest, Icons וכל נכס הדרוש למסך. אין CDN, פונטים מרוחקים או קריאות רשת עבור לוגיקת המוצר. מגדירים navigation fallback ל־`index.html` בתחום ה־scope בלבד. אין caching של נתוני תזכורות ב־Service Worker.
- טעינה ראשונה מחייבת אינטרנט. האפליקציה מוכנה ל־Offline רק לאחר התקנה מוצלחת של ה־Worker, השלמת precache ויכולת שליטה בטעינה. כשל בהכנה אינו פוגע בשימוש מקומי בזמן שהמסך כבר פתוח, אך אין להכריז על מוכנות Offline.
- Android: התקנה באמצעות מנגנון הדפדפן כאשר תנאיו מתקיימים. iOS: Safari / Add to Home Screen ("הוספה למסך הבית"). אין להסתמך על `beforeinstallprompt` ב־iOS. אין צורך בחנות אפליקציות.
- עדכוני אפליקציה: `registerType: 'prompt'` ולא רענון אוטומטי העלול למחוק טופס פתוח. מציגים הודעה בעברית כשגרסה חדשה זמינה; מפעילים עדכון כשהמשתמש מאשר ובזמן שאין טופס לא שמור או הצגת תזכורת בתהליך. Workbox מנקה Cache ישן לאחר הפעלה; אין מחיקת localStorage בעת עדכון. בדיקת מועדים מחדש מיד לאחר reload. סכימה עתידית, אם תשתנה, תעבור המרה מקומית מבוקרת ולא איפוס.

### 2.9 אבטחה ופרטיות

- אין Authentication או Authorization אפליקטיביים; הגישה מבוססת על גישה למכשיר ולפרופיל הדפדפן. אין לטעון שהנתונים מוצפנים או מוגנים ממשתמש אחר באותו פרופיל.
- HTTPS ב־Production, ללא סודות או API Keys בקוד, ב־Environment Variables או ב־Repository. אין Analytics, שליחת נושאים לשרת, או לוגים המכילים מידע אישי. שירות ה־Hosting רואה בקשות לקבצים סטטיים, לא את התזכורות עצמן.
- נושא מוצג כטקסט באמצעות React; אין `dangerouslySetInnerHTML`, HTML שנוצר מהקלט או `eval`. קלט מאחסון מקומי נבדק כמו קלט חיצוני. אפשר להשתמש ב־CSP באמצעות meta tag מותאם לקבצים המקומיים, ללא scripts חיצוניים; GitHub Pages אינו מאפשר שליטה כללית ב־HTTP response headers.
- התראות מערכת עשויות להציג נושאים במסך נעילה בהתאם להגדרות OS; יש להביא זאת לידיעת המשתמש בעת מתן הרשאה. אין לשמור מידע סודי בהנחה ש־PWA מספקת כספת מוצפנת.
- מחיקת נתוני אתר או פינוי אחסון עלולים לגרום לאובדן נתונים ומוכנות Offline. אין גיבוי או שחזור בענן, בהתאם ל־PRD. [6]

### 2.10 Hosting, GitHub ו־Deployment

- Repository יחיד ב־GitHub, עם `main` כענף Production. ההנחה לצורך Hosting חינמי היא Repository ציבורי לשימוש אישי/לימודי; אם נדרש קוד פרטי, GitHub Pages דורש תוכנית מתאימה. האתר עצמו ציבורי גם אם ה־Repository פרטי. אין צורך בדומיין בתשלום. [13]
- GitHub Pages חינמי ל־Repository ציבורי ב־GitHub Free. מגבלות השירות כוללות אתר מפורסם עד 1 GB ומגבלת תעבורה רכה של 100 GB בחודש, וכן מגבלות שימוש ומדיניות שאינן מתאימות ל־SaaS מסחרי. פרויקט סטטי קטן צפוי להיות רחוק ממגבלות הגודל; זו הערכה ולא הבטחת עלות או זמינות. במקרה של שימוש מסחרי יש לבדוק התאמה מחדש. [13]
- ב־Settings → Pages → Source בוחרים GitHub Actions. כתובת Production טיפוסית: `https://USERNAME.github.io/REPOSITORY/`. מגדירים Vite `base: '/REPOSITORY/'` בהתאם לשם בפועל; Manifest, start URL, scope, Service Worker, icons ו־navigation fallback חייבים להישאר תחת אותו נתיב. לא משתמשים בנתיבי root קשיחים. HTTPS מופעל.
- Workflow אוטומטי בכל Push ל־`main` (וגם הפעלה ידנית לצורך התאוששות), ובדיקות בלבד ב־Pull Requests. שלב Build: checkout, setup-node (Node 24), `npm ci`, `npm run typecheck`, `npm run test -- --run`, `npm run build`. התוצרים ב־`dist/` בלבד. משתמשים ב־GitHub Actions הרשמיים `configure-pages`, `upload-pages-artifact`, `deploy-pages`, בגרסאות נתמכות. הרשאות מינימליות: `contents: read`, ול־deploy בלבד `pages: write`, `id-token: write`. Deployment דרך Environment `github-pages`, עם concurrency למניעת פריסה מתחרה. כשל בבדיקות או ב־Build מונע פרסום. [4,13,14]
- סביבת Development: `npm install` בהקמה ראשונית, `npm run dev` בשגרה; בדיקת Build Production באמצעות `npm run build` ו־`npm run preview`. localhost הוא Origin נפרד מ־Production. לבדיקה על נייד משתמשים בכתובת HTTPS של האתר או בשרת פיתוח מאובטח; HTTP בכתובת IP מקומית אינו Secure Context. אין צורך ב־Docker, Supabase, Vercel או שירות נוסף. בדיקות Offline והתקנה מבוצעות ב־Build אמיתי ולא בהסתמך על Vite dev server.
- אין פרטי גישה למסדי נתונים, Migrations, Secrets של אפליקציה או שירותי Backend. נתוני פיתוח אינם נתוני Production משום שהם נשמרים ב־Origin ובפרופיל המקומיים. שומרים על כתובת Production יציבה לאורך עדכונים.

### 2.11 תאימות ובדיקות איכות

החלטת תאימות טכנית: Android עם Chrome עדכני ו־iOS עם Safari / Home Screen Web App עדכניים הם יעדי הבדיקה המחייבים. אין התחייבות לכל דפדפן או גרסת OS ישנה שלא נבדקו. iOS 16.4 הוא סף היסטורי לתמיכה ב־Web Push, לא גרסת מינימום מובטחת לכל ה־Stack. יש לבדוק תמיכה בפועל בגרסאות היעד מול Vite וה־APIs. כאשר Notification API אינו זמין, שאר התכונות נשארות פעילות.

בדיקות אוטומטיות באמצעות Vitest, Fake Timers ו־React Testing Library; Mock מפורש של אחסון, זמן, הרשאה, Web Locks ו־Service Worker (jsdom אינו מדמה מערכת הפעלה ניידת):

| דרישת PRD | כיסוי נדרש |
|---|---|
| F01 | מיון, מצב ריק, נושא ארוך, עדכון Cards |
| F02 | נושא ריק/רווחים/מעל 200 תווים, מעבר חצות, תאריך לא תקין, מועד שחלף בזמן מילוי, כפילות מועדים, ביטול, כשל שמירה |
| F03 | אישור וביטול מחיקה, מחיקה במקביל לבדיקה, כשל אחסון |
| F04 | תזמון, דילוג זמן, תזכורות מרובות, חזרה לחזית, הצלחה/כשל בהתראה, מחיקה רק לאחר הצגה, הרשאה נדחתה, מניעת כפילות רגילה |
| F05 | רענון, שחזור רשימה, JSON פגום, quota, שני חלונות, שמירת נתונים בעדכון |
| F06 | Manifest, scope ו־precache, פתיחה מחדש ללא רשת, התקנה ועדכון ללא אובדן נתונים |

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
17. [MDN – Web Locks API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Locks_API)
