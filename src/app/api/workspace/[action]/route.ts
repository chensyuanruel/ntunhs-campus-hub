import { currentActor, json, failure, checkOrigin, readBody } from '@/lib/http';
import { AppError, rateLimit, type Actor } from '@/lib/security';
import * as learning from '@/lib/learning-actions';
import * as leave from '@/lib/leave-actions';
import * as service from '@/lib/service-actions';
import { reassignReview } from '@/lib/review-management';
import * as account from '@/lib/account-actions';
import { completedMessage } from '@/lib/action-support';

const actions: Record<string, (actor: Actor, input: unknown) => Promise<unknown>> = {
  'learning-resource-save': learning.saveLearningResource,
  'review-reassign': reassignReview,
  'assignment-create': learning.createAssignment,
  'assignment-edit': learning.editAssignment,
  enroll: learning.enrollCourse,
  unenroll: learning.unenrollCourse,
  'submit-assignment': learning.submitAssignment,
  'grade-submission': learning.gradeSubmission,
  'leave-save': leave.saveLeave,
  'leave-submit': leave.submitLeave,
  'leave-cancel': leave.cancelLeave,
  'leave-review': leave.reviewLeave,
  'portfolio-save': service.portfolioSave,
  'portfolio-delete': service.portfolioDelete,
  'event-save': service.eventSave,
  'event-delete': service.eventDelete,
  reserve: service.reserve,
  'reservation-cancel': service.cancelReservation,
  favorite: service.favoriteResource,
  'feedback-create': service.feedbackCreate,
  'feedback-reply': service.feedbackReply,
  'notification-read': service.notificationRead,
  'resource-save': service.resourceSave,
  'venue-save': service.venueSave,
  'preferences-save': service.preferencesSave,
  sync: service.syncLocal,
  'user-save': account.userSave,
  'password-change': account.passwordChange,
  'account-create': account.accountCreate,
  'course-admin': account.courseAdmin,
  'course-create': account.courseCreate,
  'course-import': account.courseImport,
  'teacher-assign': account.assignTeacher,
  'account-delete': account.deleteSelf,
  'completed-save': account.completedSave,
};

export async function POST(
  request: Request,
  {
    params,
  }: {
    params: Promise<{
      action: string;
    }>;
  },
) {
  try {
    checkOrigin(request);
    const actor = await currentActor();
    await rateLimit(`workspace:${actor.id}`, 90);
    const { action } = await params;
    const handler = Object.hasOwn(actions, action) ? actions[action] : undefined;
    if (!handler) throw new AppError(404, 'NOT_FOUND', '找不到這項操作。');
    const result = await handler(actor, await readBody(request));
    const jobStatus =
      action === 'sync' && result && typeof result === 'object' && 'status' in result
        ? result.status
        : undefined;
    const message =
      jobStatus === 'failed'
        ? '本站工作未完成，既有資料保留，可重試。'
        : jobStatus === 'running'
        ? '本站工作仍在處理，請稍後重新載入。'
        : completedMessage;
    return json({ result, message });
  } catch (error) {
    return failure(error);
  }
}