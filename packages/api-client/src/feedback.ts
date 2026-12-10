import { ApiClient } from './client';

/** The feedback card (@repo/feedback): a face, then an optional comment. */
export const feedbackAnswerAtom = ApiClient.mutation('feedback', 'answer');
export const feedbackCommentAtom = ApiClient.mutation('feedback', 'comment');
