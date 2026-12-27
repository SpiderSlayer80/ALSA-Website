// The tickets for today: src/utils/yearLine.js works them out from EVENTS and YEAR_LINE in site.js.
import { EVENTS, YEAR_LINE } from './site';
import { todayISO } from '../utils/dates';
import { tickets } from '../utils/yearLine';

export const TICKETS = tickets(EVENTS, YEAR_LINE, todayISO());
export const NEXT = TICKETS[0];
