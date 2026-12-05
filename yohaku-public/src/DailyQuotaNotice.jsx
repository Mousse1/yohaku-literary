import React from 'react'
import {nearDailyLimit,dailyLimitText} from './dailyLimits'
export default function DailyQuotaNotice({usage}){
 if(!nearDailyLimit(usage))return null
 const labels={submitted:'本文の新規投稿',draft_created:'新規下書き',group_created:'本文なしグループ'}
 return <aside className="notice quota-notice" role="status"><div>{Object.entries(labels).filter(([key])=>Number(usage?.[key])>=90).map(([key,label])=><p key={key}>{label}：本日は残り{Math.max(0,100-Number(usage[key]))}件です。</p>)}<p className="hint">{dailyLimitText}</p></div></aside>
}
