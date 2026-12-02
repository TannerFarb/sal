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
    // "משוב על סל" (owner: the farbertanner Google account)
    formId: '1FAIpQLScRmjxMYQqExU4nnuY6FHN0_ccRV6E03tmIwRQfn7KYkNH_Bg',
    fields: { rating: 'entry.2000789797', message: 'entry.33321411', contact: 'entry.40593275', context: 'entry.1735693909' },
  },
  goatcounter: 'sal-il',
};
