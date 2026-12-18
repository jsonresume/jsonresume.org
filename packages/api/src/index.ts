import { HttpApi, OpenApi } from 'effect/http-api';
import { AccountApi } from './AccountApi';
import { AnalyticsApi } from './AnalyticsApi';
import { AuthApi } from './AuthApi';
import { CareerApi } from './CareerApi';
import { EditorApi } from './EditorApi';
import { EventsApi } from './EventsApi';
import { FeedbackApi } from './FeedbackApi';
import { EmailSettingsApi } from './EmailSettingsApi';
import { JobDigestApi } from './JobDigestApi';
import { ImportApi } from './ImportApi';
import { ExploreApi, MyListingApi } from './ExploreApi';
import { KeysApi } from './KeysApi';
import { OAuthApi, OAuthConsentApi } from './OAuthApi';
import { AppsDirectoryApi, OAuthAppsApi } from './OAuthAppsApi';
import { OAuthResourceApi } from './OAuthResourceApi';
import { ProposalsApi } from './ProposalsApi';
import { ResumeVersionsApi } from './ResumeVersionsApi';
import { VariantsApi } from './VariantsApi';
import { JobsApi, MyJobsApi } from './JobsApi';
import { CompaniesApi } from './CompaniesApi';
export * from './JobDecisionsApi';
export { JobDocument } from './jobDocument';
export { payInUsdPerYear } from './jobPay';
export { accountProblem } from './modelAccount';
export * from './CompaniesApi';
export { MarkSource, PassReason, passReasonLabels } from './jobMarks';
import { JobDecisionsApi } from './JobDecisionsApi';
export {
  CareerApi,
  CareerEdge,
  CareerGraph,
  CareerMove,
  CareerNode,
  CareerNodeKind,
  CareerView,
  CareerWait,
  PathwayPlan,
  PlanNotFound,
  PlanStep,
  PlanStepKind,
} from './CareerApi';
import { SystemApi } from './SystemApi';
import { V1Api, V1PublicApi } from './V1Api';

export {
  Account,
  AccountApi,
  HiddenField,
  LeaveReason,
  Privacy,
  PrivacyChange,
  ResumeSource,
} from './AccountApi';
export {
  AnalyticsApi,
  AnalyticsRange,
  Breakdown,
  Overview,
  RecentView,
  Totals,
} from './AnalyticsApi';
export {
  AuthApi,
  Email,
  Password,
  PendingGithub,
  UsernameCheck,
} from './AuthApi';
export {
  Authentication,
  CurrentUser,
  SessionUser,
  sessionCookie,
  SIGNED_IN_HINT,
} from './Authentication';
export * from './errors';
export { EditorApi, EditorResume } from './EditorApi';
export { EventsApi, PingEvent, ViewEvent } from './EventsApi';
export * from './FeedbackApi';
export * from './EmailSettingsApi';
export { JobDigestApi } from './JobDigestApi';
export {
  FieldConfidence,
  IMPORT_MAX_BYTES,
  ImportApi,
  ImportFailed,
  ImportKind,
  ImportResult,
  ImportText,
  ImportTooLarge,
  NothingToImport,
  UnsupportedImport,
} from './ImportApi';
export {
  ExploreApi,
  ExploreListing,
  ExploreResults,
  MyListingApi,
  ResumeListing,
} from './ExploreApi';
export { ApiKey, KeysApi, TooManyKeys } from './KeysApi';
export {
  Connection,
  ConsentClient,
  OAuthApi,
  OAuthConsentApi,
  OAuthError,
} from './OAuthApi';
export {
  AppListing,
  AppsDirectoryApi,
  OAuthApp,
  OAuthAppInput,
  OAuthAppsApi,
  WebhookSettings,
} from './OAuthAppsApi';
export {
  CurrentGrant,
  InsufficientScope,
  InvalidToken,
  OAuthBearer,
  OAuthResourceApi,
  ResumeNotSaved,
  UserInfo,
} from './OAuthResourceApi';
export {
  RestoredVersion,
  ResumeVersion,
  ResumeVersionDiff,
  ResumeVersionPage,
  ResumeVersionsApi,
  ResumeVersionSummary,
  VersionActor,
  VersionChange,
} from './ResumeVersionsApi';
export { Health, SystemApi } from './SystemApi';
export { allows, parseScope, SCOPE_NAMES, SCOPES, type Scope } from './scopes';
export {
  ApiKeyAuthentication,
  V1Api,
  V1BadRequest,
  V1Job,
  V1NotFound,
  V1NotYet,
  V1PublicApi,
  V1TooMany,
  V1Unauthorized,
} from './V1Api';
export {
  Direction,
  EmploymentType,
  Job,
  JobBoard,
  JobMark,
  JobMatch,
  JobsApi,
  JobsStatus,
  JobSummary,
  MyJobsApi,
  RemoteScope,
  Seniority,
} from './JobsApi';

import { TrendsApi } from './TrendsApi';
import { MyTrendsApi } from './MyTrendsApi';
export {
  MyTrendsApi,
  SeekingPost,
  SkillMarket,
  SkillsMarket,
} from './MyTrendsApi';
export { SeekerShift, SeekersSince } from './SeekersSince';
export { CountryReach } from './CountryReach';
export { MentionShift, MentionsSince } from './MentionsSince';
export { CountryNotTracked, CountryTrend } from './CountryTrend';
export { HiringMonth, MonthNotTracked } from './HiringMonth';
export { Industries, IndustryShare } from './Industries';
export { IndustryNotTracked, IndustryTrend } from './IndustryTrend';
export {
  HiringTrends,
  MonthTrend,
  PayBand,
  PayStats,
  RemoteMix,
  SkillNotTracked,
  SkillShare,
  SkillSupply,
  SkillTrend,
  TrendsApi,
} from './TrendsApi';

/**
 * The jsonresume.org API. Every endpoint lives under /api. Groups are added
 * here as features move into the new app; the server implements them and
 * clients (HttpApiClient, AtomHttpApi) are derived from this definition.
 */
export class JsonResumeApi extends HttpApi.make('jsonresume')
  .add(SystemApi)
  .add(AuthApi)
  .add(AccountApi)
  .add(ResumeVersionsApi)
  .add(VariantsApi)
  .add(ProposalsApi)
  .add(KeysApi)
  .add(AnalyticsApi)
  .add(EventsApi)
  .add(FeedbackApi)
  .add(EditorApi)
  .add(ImportApi)
  .add(JobsApi)
  .add(MyJobsApi)
  .add(CompaniesApi)
  .add(JobDecisionsApi)
  .add(JobDigestApi)
  .add(EmailSettingsApi)
  .add(CareerApi)
  .add(ExploreApi)
  .add(MyListingApi)
  .add(TrendsApi)
  .add(MyTrendsApi)
  .add(V1Api)
  .add(V1PublicApi)
  .add(OAuthApi)
  .add(OAuthConsentApi)
  .add(OAuthAppsApi)
  .add(AppsDirectoryApi)
  .add(OAuthResourceApi)
  .prefix('/api')
  .annotateMerge(OpenApi.annotations({ title: 'JSON Resume API' })) {}
export { CopilotEvent, CopilotMessage, CopilotRequest } from './PathwaysApi';
export {
  Variant,
  VariantNotFound,
  VariantsApi,
  VariantSummary,
} from './VariantsApi';
export {
  ProposalNotFound,
  ProposalsApi,
  ProposalSummary,
} from './ProposalsApi';
