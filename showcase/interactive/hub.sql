CREATE TABLE IF NOT EXISTS hub_visitors (v text primary key,last_seen timestamptz not null,device text not null);
CREATE INDEX IF NOT EXISTS hub_last_seen ON hub_visitors(last_seen);
CREATE TABLE IF NOT EXISTS hub_daily (day date,v text,primary key(day,v));
CREATE TABLE IF NOT EXISTS hub_peak (day date primary key,n int not null);
CREATE TABLE IF NOT EXISTS hub_actions (action text,course text,n bigint,primary key(action,course));
CREATE TABLE IF NOT EXISTS hub_feedback (ticket text primary key,stars int,kind text,body text,created timestamptz default now());
CREATE TABLE IF NOT EXISTS hub_sessions (digest text primary key,expires timestamptz,version text);
