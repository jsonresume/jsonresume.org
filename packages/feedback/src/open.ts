/**
 * Opening the card on request: a "Feedback" link anywhere calls
 * openFeedback(), and any page opened at #feedback (a link in an email, say)
 * opens it too. Asked for, it skips the rules about when to ask. No React,
 * no Effect: the site's footer imports it.
 */
export const OPEN_FEEDBACK = 'jsonresume:feedback';
export const FEEDBACK_HASH = '#feedback';

export const openFeedback = () => {
  window.dispatchEvent(new Event(OPEN_FEEDBACK));
};
