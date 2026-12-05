export const dailyLimits={bodySubmissions:100,bodyDrafts:100,emptyGroups:100,timeZone:'Asia/Tokyo'}
export const dailyLimitText='本文の新規投稿・新規下書き・本文なしグループは、それぞれ1日100件までです。毎日0:00（日本時間）に更新します。通常の再編集は件数に含みません。'
export const nearDailyLimit=usage=>['submitted','draft_created','group_created'].some(key=>Number(usage?.[key])>=90)
