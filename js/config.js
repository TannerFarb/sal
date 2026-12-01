/*
 * Sal (סל) — site settings. Fill these in to switch features on; leave them empty to switch them off.
 *
 * feedback: a Google Form. Responses go to the form owner's Google account (and an optional Sheet).
 *   formId  - the long ID in the form's link: https://docs.google.com/forms/d/e/<formId>/viewform
 *   fields  - each question's "entry.NNNN" ID, taken from the form's "Get pre-filled link".
 *
 * goatcounter: the site code from goatcounter.com (e.g. "sal-il" for https://sal-il.goatcounter.com).
 *   GoatCounter is free for small non-commercial sites, uses no cookies and stores no personal data.
 */
window.SAL_CONFIG = {
  feedback: {
    formId: '',
    fields: { rating: '', message: '', contact: '', context: '' },
  },
  goatcounter: '',
};
