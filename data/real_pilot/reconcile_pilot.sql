SELECT
  COUNT(DISTINCT CASE WHEN event_name = 'app_open' THEN anon_id END) AS users_opened,
  COUNT(DISTINCT CASE WHEN event_name = 'signup' THEN anon_id END) AS users_signed_up,
  COUNT(DISTINCT CASE WHEN event_name = 'first_deposit_virtual' THEN anon_id END) AS users_first_deposit,
  COUNT(DISTINCT CASE WHEN event_name = 'streak_continued' THEN anon_id END) AS users_streak_continued
FROM events;

WITH signups AS (
  SELECT anon_id, DATE(timestamp_utc) AS signup_date FROM events WHERE event_name = 'signup'
),
activity AS (
  SELECT DISTINCT anon_id, DATE(timestamp_utc) AS active_date FROM events WHERE event_name IN ('app_open', 'first_deposit_virtual', 'streak_continued')
)
SELECT
  s.signup_date,
  COUNT(DISTINCT s.anon_id) AS cohort_size,
  COUNT(DISTINCT CASE WHEN JULIANDAY(a.active_date) - JULIANDAY(s.signup_date) = 1 THEN s.anon_id END) AS d1_retained,
  COUNT(DISTINCT CASE WHEN JULIANDAY(a.active_date) - JULIANDAY(s.signup_date) = 3 THEN s.anon_id END) AS d3_retained,
  COUNT(DISTINCT CASE WHEN JULIANDAY(a.active_date) - JULIANDAY(s.signup_date) = 7 THEN s.anon_id END) AS d7_retained
FROM signups s
LEFT JOIN activity a ON s.anon_id = a.anon_id
GROUP BY s.signup_date
ORDER BY s.signup_date;
