import type { DraftErrors } from './domain/draft'

const INVALID_DATE_TIME = 'יש לבחור תאריך ושעה תקינים'

export const SUBJECT_ERRORS: Record<NonNullable<DraftErrors['subject']>, string> = {
  empty: 'יש להזין נושא',
  'too-long': 'הנושא יכול להכיל עד 200 תווים',
}

export const DATE_ERRORS: Record<NonNullable<DraftErrors['date']>, string> = {
  missing: INVALID_DATE_TIME,
}

export const TIME_ERRORS: Record<NonNullable<DraftErrors['time']>, string> = {
  missing: INVALID_DATE_TIME,
  invalid: INVALID_DATE_TIME,
  past: 'יש לבחור מועד עתידי',
}

export const SAVE_FAILED = 'השמירה נכשלה. נסו שוב'
export const DELETE_FAILED = 'המחיקה נכשלה. נסו שוב'
export const STORAGE_UNAVAILABLE = 'לא ניתן לגשת לתזכורות השמורות במכשיר'
export const STORAGE_CORRUPT = 'לא ניתן לקרוא את התזכורות השמורות'

export const UPDATE_READY = 'גרסה חדשה זמינה'
export const INSTALL_ON_IPHONE =
  "כדי שהתזכורות יישמרו, הוסיפו את האפליקציה למסך הבית לפני שתיצרו תזכורות: לחצו על כפתור השיתוף ובחרו 'הוספה למסך הבית'"
export const NOTIFICATIONS_OFFER =
  'רוצים לקבל התראות גם כשהאפליקציה ברקע? נושא התזכורת עשוי להופיע במסך הנעילה'
export const NOTIFICATIONS_OFF =
  'ההתראות כבויות. תזכורות שהגיע זמנן יוצגו כשתפתחו את האפליקציה'
