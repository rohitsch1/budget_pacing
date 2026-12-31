'use no memo';
/**
 * Home-screen widget with today's number.
 * Redrawn whenever the plan or spends change, and by Android about every 30 minutes, which is what moves it on to
 * the next day. Android may delay that while the phone sleeps, so the date is always shown next to the number.
 */
import { FlexWidget, registerWidgetTaskHandler, requestPinWidget, requestWidgetUpdate, TextWidget } from 'react-native-android-widget';

import { dayMonth, dayPlan, parseISODate, todayISO, WEEKDAY_SHORT } from '@/domain/budget';
import { fmt } from '@/domain/money';
import { getState } from '@/store';

const NAME = 'DaysureToday';

function TodayWidget() {
  const s = getState();
  const ready = s.onboarded;
  const plan = ready ? dayPlan(s.profile, s.entries, todayISO()) : null;
  const over = !!plan && plan.left < 0;
  const d = parseISODate(todayISO());
  const number = plan ? fmt(Math.abs(plan.left), s.profile.currency) : 'Daysure';
  const waiting = !!plan && plan.received !== null && plan.remaining <= 0 && !over;
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      accessibilityLabel={plan ? `${over ? 'Over today by' : 'Left today'} ${number}. Opens Daysure` : 'Open Daysure to set up your plan'}
      style={{ height: 'match_parent', width: 'match_parent', backgroundColor: '#0E3C47', borderRadius: 24, padding: 14, flexDirection: 'column', justifyContent: 'space-between' }}>
      <TextWidget text={over ? 'OVER TODAY BY' : 'LEFT TODAY'} maxLines={1} style={{ fontSize: 12, color: '#B7CDD1', fontWeight: '600' }} />
      <TextWidget
        text={number}
        maxLines={1}
        truncate="END"
        style={{ fontSize: number.length <= 5 ? 34 : number.length <= 8 ? 26 : 20, color: over ? '#FF9877' : '#FFFFFF', fontWeight: '700', adjustsFontSizeToFit: true }}
      />
      <TextWidget text={!plan ? 'Tap to set up' : waiting ? 'Waiting for money' : `${WEEKDAY_SHORT[d.getDay()]}, ${dayMonth(d)}`} maxLines={1} style={{ fontSize: 12, color: '#6EE0AE', fontWeight: '500' }} />
    </FlexWidget>
  );
}

export function registerWidget() {
  registerWidgetTaskHandler(async ({ widgetAction, renderWidget }) => {
    if (widgetAction !== 'WIDGET_DELETED') renderWidget(<TodayWidget />);
  });
}

export function updateWidget() {
  requestWidgetUpdate({ widgetName: NAME, renderWidget: () => <TodayWidget /> }).catch(() => {});
}

export const canPinWidget = true;
/** Asks the launcher to place the widget. False when this launcher can't. */
export async function pinWidget(): Promise<boolean> {
  return requestPinWidget({ widgetName: NAME }).then((r) => !!r, () => false);
}
